import type { AccountSource, SpendingCategory } from '../types';
import { categorizeTransaction } from './categorizer';
import { getLocalTodayIso, parseCurrencyAmount, parseStatementDate } from './formatters';
import { extractUpiId, normalizePayeeName } from './payeeAggregator';

export interface ParsedSmsPayment {
  type: 'debit' | 'credit';
  amount: number;
  payeeName: string;
  upiId?: string;
  source: AccountSource;
  date: string;
  category: SpendingCategory;
  note: string;
  confidence: 'high' | 'medium' | 'low';
}

export const SAMPLE_SMS_EXAMPLES = [
  {
    label: 'Swiggy Debit SMS',
    text: 'Debited Rs 450 from A/c XX1234 to VPA zomato@ybl on 01/01/2027. UPI Ref 7012938471.',
  },
  {
    label: 'PhonePe Payment',
    text: 'Paid ₹680.00 to Blue Tokai Coffee via PhonePe on 01 Jan 2027.',
  },
  {
    label: 'Credit Received SMS',
    text: 'INR 2,500.00 credited to your HDFC Bank A/c XX4821 from Rahul Verma (rahul.v@okicici) on 31-12-2026.',
  },
  {
    label: 'Slice Card Spend',
    text: 'You spent Rs. 2,499 at MYNTRA on your slice card on 28/12/2026.',
  },
];

function detectSourceFromSms(text: string): AccountSource {
  const lower = text.toLowerCase();
  if (/phonepe|phone\s*pe/.test(lower)) return 'phonepe';
  if (/\bslice\b/.test(lower)) return 'slice';
  if (/paytm|gpay|google\s*pay|amazon\s*pay|cash/.test(lower)) return 'other';
  return 'bank';
}

/**
 * Parses common Indian Bank, PhonePe, and Slice debit/credit SMS or notification text
 * into a ready-to-log transaction payload.
 */
export function parseSmsNotification(rawText: string): ParsedSmsPayment | null {
  const text = rawText.replace(/\s+/g, ' ').trim();
  if (!text || text.length < 6) return null;

  // 1. Detect Debit vs Credit
  const isCredit =
    /\b(credited|credit|received|deposited|refund|cashback|got\s+rs|got\s+₹)\b/i.test(text);
  const isDebit =
    /\b(debited|debit|paid|spent|sent|withdrawn|purchase|charged)\b/i.test(text);
  const type: 'debit' | 'credit' = isCredit && !isDebit ? 'credit' : 'debit';

  // 2. Extract Amount (prefer ₹ / Rs / INR prefixed number)
  let amount: number | null = null;
  const currencyMatch = text.match(
    /(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/i,
  );
  if (currencyMatch?.[1]) {
    const parsed = parseCurrencyAmount(currencyMatch[1]);
    if (parsed && parsed.value > 0) amount = Math.abs(parsed.value);
  }
  if (amount === null) {
    const fallbackMatch = text.match(
      /(?:debited|credited|paid|spent|sent|amount)\s+(?:by\s+)?([\d,]+(?:\.\d{1,2})?)/i,
    );
    if (fallbackMatch?.[1]) {
      const parsed = parseCurrencyAmount(fallbackMatch[1]);
      if (parsed && parsed.value > 0) amount = Math.abs(parsed.value);
    }
  }
  if (amount === null) return null;

  // 3. Extract Date (default to today)
  const datePatterns = [
    /\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/,
    /\b(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{2,4})\b/i,
    /\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b/i,
    /\b(\d{4}-\d{2}-\d{2})\b/,
  ];
  let date = getLocalTodayIso();
  for (const pat of datePatterns) {
    const m = text.match(pat);
    if (m?.[1]) {
      const parsedDate = parseStatementDate(m[1]);
      if (parsedDate) {
        date = parsedDate;
        break;
      }
    }
  }

  // 4. Extract UPI ID & Payee
  const upiId = extractUpiId(text);
  let rawPayee = '';

  const patterns = [
    /(?:to\s+vpa|vpa)\s+([a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+)/i,
    /(?:paid\s+to|sent\s+to|to)\s+([a-zA-Z0-9 .&_-]{2,36}?)(?:\s+(?:via|on|using|from|ref|upi|avl|bal|is|for|\(|[.,;])|$)/i,
    /(?:at)\s+([a-zA-Z0-9 .&_-]{2,36}?)(?:\s+(?:via|on|using|from|ref|upi|avl|bal|\(|[.,;])|$)/i,
    /(?:received\s+from|from|by)\s+([a-zA-Z0-9 .&_-]{2,36}?)(?:\s+(?:via|on|using|to|ref|upi|avl|bal|\(|[.,;])|$)/i,
  ];

  for (const pat of patterns) {
    const m = text.match(pat);
    if (m?.[1]) {
      const candidate = m[1].trim();
      // Skip account fragments like "A/c XX1234" or "your HDFC"
      if (!/^(?:a\/c|acct|account|your|xx|\*+)/i.test(candidate)) {
        rawPayee = candidate;
        break;
      }
    }
  }

  // If payee is a raw VPA like zomato@ybl, derive clean name before @
  if ((!rawPayee || rawPayee.includes('@')) && upiId) {
    const localPart = upiId.split('@')[0] ?? upiId;
    rawPayee = localPart.replace(/[._-]+/g, ' ');
  }

  const payeeName = rawPayee ? normalizePayeeName(rawPayee) : 'Quick Payment';
  const source = detectSourceFromSms(text);
  const category = categorizeTransaction(`${payeeName} ${text}`);

  const confidence: ParsedSmsPayment['confidence'] =
    amount > 0 && rawPayee
      ? 'high'
      : amount > 0 && (isDebit || isCredit)
        ? 'medium'
        : 'low';

  return {
    type,
    amount,
    payeeName,
    upiId,
    source,
    date,
    category,
    note: text.slice(0, 120),
    confidence,
  };
}
