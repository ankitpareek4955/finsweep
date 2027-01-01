import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type {
  AccountSource,
  RawTransaction,
  SpendingCategory,
  StatementFile,
} from '../types';
import { categorizeTransaction } from './categorizer';
import {
  getLocalTodayIso,
  parseCurrencyAmount,
  parseStatementDate,
  roundCurrency,
} from './formatters';
import { extractUpiId, normalizePayeeName } from './payeeAggregator';

export type AutoCaptureSourceLabel = 'PhonePe' | 'Slice' | 'Bank' | 'Other';

export interface AutoCapturedPayment {
  type: 'debit' | 'credit';
  amount: number;
  payee: string;
  upiId?: string;
  source: AutoCaptureSourceLabel;
  accountSource: AccountSource;
  category: SpendingCategory;
  timestamp: string; // Full ISO timestamp
  date: string; // YYYY-MM-DD
  rawText: string;
  sourcePackage: string;
}

export interface AutoCapturePermissionStatus {
  isNative: boolean;
  granted: boolean;
}

interface RawNativeNotificationPayload {
  text: string;
  packageName: string;
  timestamp?: number;
}

interface FinSweepAutoCapturePlugin {
  getPermissionStatus(): Promise<{ granted: boolean }>;
  openNotificationSettings(): Promise<void>;
  drainPendingNotifications(): Promise<{
    items: RawNativeNotificationPayload[];
  }>;
  addListener(
    eventName: 'paymentNotification',
    listenerFunc: (payload: RawNativeNotificationPayload) => void,
  ): Promise<PluginListenerHandle>;
}

const NativeAutoCapture = registerPlugin<FinSweepAutoCapturePlugin>(
  'FinSweepAutoCapture',
);

export const AUTO_CAPTURE_DEDUP_WINDOW_MS = 2 * 60 * 1000; // ±2 minutes

// Skip promotional banners, OTPs, reminders, and non-transaction alerts
const IGNORE_NOTIFICATION_RE =
  /\b(otp|one\s*time\s*password|verification\s*code|do\s*not\s*share|cashback\s+up\s+to|win\s+up\s+to|offer\s+expires|flat\s+\d+%|voucher|coupon|scratch\s*card|statement\s+is\s+ready|e-statement|kyc|login\s+alert|password\s+changed|due\s+in\s+\d+\s+days|pay\s+your\s+bill\s+before|reminder|pre-approved\s+loan|apply\s+now)\b/i;

function resolveSource(
  rawText: string,
  sourcePackage: string,
): { source: AutoCaptureSourceLabel; accountSource: AccountSource } {
  const pkg = sourcePackage.toLowerCase();
  const text = rawText.toLowerCase();

  if (pkg.includes('phonepe') || /\bphonepe|phone\s*pe\b/.test(text)) {
    return { source: 'PhonePe', accountSource: 'phonepe' };
  }
  if (pkg.includes('slice') || pkg.includes('indwin.c3.shareapp') || /\bslice\b/.test(text)) {
    return { source: 'Slice', accountSource: 'slice' };
  }
  if (
    pkg.includes('hdfc') ||
    pkg.includes('icici') ||
    pkg.includes('sbi') ||
    pkg.includes('axis') ||
    pkg.includes('kotak') ||
    pkg.includes('idfc') ||
    pkg.includes('indusind') ||
    pkg.includes('pnb') ||
    pkg.includes('bob') ||
    pkg.includes('messaging') ||
    pkg.includes('mms') ||
    pkg.includes('sms') ||
    /\b(a\/c|acct|account|neft|imps|rtgs|avl\s*bal|hdfc|icici|sbi|axis|kotak|idfc|indusind)\b/.test(
      text,
    )
  ) {
    return { source: 'Bank', accountSource: 'bank' };
  }
  if (
    pkg.includes('paisa') || // GPay: com.google.android.apps.nbu.paisa.user
    pkg.includes('gpay') ||
    pkg.includes('paytm') ||
    pkg.includes('amazon') ||
    /\b(gpay|google\s*pay|paytm|amazon\s*pay|bhim)\b/.test(text)
  ) {
    return { source: 'Other', accountSource: 'other' };
  }
  return { source: 'Other', accountSource: 'other' };
}

/**
 * Parses real-time payment notifications and bank/PhonePe/GPay/Slice SMS alerts
 * into a structured FinSweep payment object ready for Real Desk insertion.
 */
export function parsePaymentNotification(
  rawText: string,
  sourcePackage = '',
  timestampMs?: number,
): AutoCapturedPayment | null {
  const text = rawText.replace(/\s+/g, ' ').trim();
  if (!text || text.length < 6) return null;

  // Reject OTPs, offers, reminders, statements
  if (IGNORE_NOTIFICATION_RE.test(text)) {
    return null;
  }

  // Detect Debit vs Credit
  const hasCredit =
    /\b(credited|credit|received|deposited|refund|refunded|cashback\s+received|sent\s+you|paid\s+you|added\s+to\s+your)\b/i.test(
      text,
    );
  const hasDebit =
    /\b(debited|debit|paid|you\s+paid|spent|sent\s+to|withdrawn|purchase|charged|payment\s+of|txn\s+of|transfer\s+to)\b/i.test(
      text,
    );

  // Require at least one clear transaction verb
  if (!hasCredit && !hasDebit) {
    return null;
  }

  // "Rahul sent you ₹500" -> Credit; "Paid ₹450 to Swiggy" -> Debit
  const isCredit =
    /\b(sent\s+you|paid\s+you|received|credited|deposited|refund(?:ed)?)\b/i.test(text) &&
    !/\b(you\s+paid|you\s+sent|debited|spent|withdrawn)\b/i.test(text);
  const type: 'debit' | 'credit' = isCredit || (hasCredit && !hasDebit) ? 'credit' : 'debit';

  // Extract amount (handles Rs., Rs, INR, ₹, Indian commas)
  let amount: number | null = null;
  const prefixed = text.match(/(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (prefixed?.[1]) {
    const parsed = parseCurrencyAmount(prefixed[1]);
    if (parsed && parsed.value > 0) amount = roundCurrency(Math.abs(parsed.value));
  }
  if (amount === null) {
    const afterVerb = text.match(
      /(?:debited|credited|paid|spent|sent|received|amount|txn\s+of|payment\s+of)\s+(?:by\s+|of\s+)?([\d,]+(?:\.\d{1,2})?)/i,
    );
    if (afterVerb?.[1]) {
      const parsed = parseCurrencyAmount(afterVerb[1]);
      if (parsed && parsed.value > 0) amount = roundCurrency(Math.abs(parsed.value));
    }
  }
  if (amount === null || amount <= 0) return null;

  // Extract Date & ISO timestamp
  const baseDateObj = timestampMs ? new Date(timestampMs) : new Date();
  let date = getLocalTodayIso();
  if (timestampMs && !Number.isNaN(baseDateObj.getTime())) {
    date = `${baseDateObj.getFullYear()}-${String(baseDateObj.getMonth() + 1).padStart(
      2,
      '0',
    )}-${String(baseDateObj.getDate()).padStart(2, '0')}`;
  }

  const datePatterns = [
    /\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/,
    /\b(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{2,4})\b/i,
    /\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b/i,
    /\b(\d{4}-\d{2}-\d{2})\b/,
  ];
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

  // Extract UPI ID and Payee
  const upiId = extractUpiId(text);
  let rawPayee = '';

  // Handle "<Name> sent you ₹500" / "<Name> paid you ₹500"
  const sentYouMatch = text.match(
    /^([a-zA-Z0-9 .&_-]{2,36}?)\s+(?:sent|paid)\s+you\b/i,
  );
  if (sentYouMatch?.[1]) {
    rawPayee = sentYouMatch[1].trim();
  }

  if (!rawPayee) {
    const patterns = [
      /(?:to\s+vpa|vpa)\s+([a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+)/i,
      /(?:paid\s+to|sent\s+to|transfer\s+to|to)\s+([a-zA-Z0-9 .&_-]{2,36}?)(?:\s+(?:via|on|using|from|ref|upi|avl|bal|is|for|thru|through|\(|[.,;])|$)/i,
      /(?:at)\s+([a-zA-Z0-9 .&_-]{2,36}?)(?:\s+(?:via|on|using|from|ref|upi|avl|bal|\(|[.,;])|$)/i,
      /(?:received\s+from|from|by)\s+([a-zA-Z0-9 .&_-]{2,36}?)(?:\s+(?:via|on|using|to|ref|upi|avl|bal|\(|[.,;])|$)/i,
    ];
    for (const pat of patterns) {
      const m = text.match(pat);
      if (m?.[1]) {
        const cand = m[1].trim();
        if (!/^(?:a\/c|acct|account|your|xx|\*+|upi|bank|card|rs|inr)/i.test(cand)) {
          rawPayee = cand;
          break;
        }
      }
    }
  }

  if ((!rawPayee || rawPayee.includes('@')) && upiId) {
    rawPayee = (upiId.split('@')[0] ?? upiId).replace(/[._-]+/g, ' ');
  }

  const payee = rawPayee ? normalizePayeeName(rawPayee) : 'Unknown Payee';
  const { source, accountSource } = resolveSource(text, sourcePackage);
  const category = categorizeTransaction(`${payee} ${text}`);

  return {
    type,
    amount,
    payee,
    upiId,
    source,
    accountSource,
    category,
    timestamp: baseDateObj.toISOString(),
    date,
    rawText: text,
    sourcePackage,
  };
}

/**
 * Checks whether an equivalent payment (same rupee amount, same normalized payee,
 * same direction) already exists in Real Desk within ±2 minutes.
 */
export function isDuplicateCapturedPayment(
  existing: RawTransaction[],
  candidate: AutoCapturedPayment,
): boolean {
  const candidateMs = new Date(candidate.timestamp).getTime();
  const candidatePaise = Math.round(candidate.amount * 100);
  const candidatePayee = candidate.payee.toLowerCase();

  for (const txn of existing) {
    const txnPaise = Math.round(
      (candidate.type === 'debit' ? txn.debit : txn.credit) * 100,
    );
    if (txnPaise !== candidatePaise) continue;

    const txnPayee = normalizePayeeName(txn.description).toLowerCase();
    if (txnPayee !== candidatePayee) continue;

    if (typeof txn.capturedAt === 'number' && Number.isFinite(candidateMs)) {
      if (Math.abs(candidateMs - txn.capturedAt) <= AUTO_CAPTURE_DEDUP_WINDOW_MS) {
        return true;
      }
    }
  }

  return false;
}

export function buildAutoCapturedRecords(
  payment: AutoCapturedPayment,
  existingFiles: StatementFile[],
): { transaction: RawTransaction; nextFiles: StatementFile[] } {
  const capturedMs = new Date(payment.timestamp).getTime();
  const safeMs = Number.isFinite(capturedMs) ? capturedMs : Date.now();
  const virtualFileId = `autocap-${payment.accountSource}`;
  const virtualFileName = `Auto-Captured (${payment.source})`;

  const prefix = payment.type === 'credit' ? 'UPI/CR' : 'UPI/DR';
  const parts = [prefix, payment.payee];
  if (payment.upiId) parts.push(payment.upiId);
  parts.push(payment.source);
  const description = parts.join('/');

  const transaction: RawTransaction = {
    id: `ac-${safeMs}-${Math.random().toString(36).slice(2, 7)}`,
    fileId: virtualFileId,
    fileName: virtualFileName,
    source: payment.accountSource,
    date: payment.date,
    description,
    debit: payment.type === 'debit' ? payment.amount : 0,
    credit: payment.type === 'credit' ? payment.amount : 0,
    originalRowIndex: safeMs,
    rawDateText: payment.date,
    categoryHint: payment.category,
    capturedAt: safeMs,
  };

  const existingFile = existingFiles.find((f) => f.id === virtualFileId);
  const nextFiles: StatementFile[] = existingFile
    ? existingFiles.map((f) =>
        f.id === virtualFileId
          ? { ...f, transactionCount: f.transactionCount + 1 }
          : f,
      )
    : [
        ...existingFiles,
        {
          id: virtualFileId,
          name: virtualFileName,
          size: 0,
          fileType: 'csv',
          source: payment.accountSource,
          uploadedAt: safeMs,
          status: 'parsed',
          transactionCount: 1,
          parseMethod: 'manual',
        },
      ];

  return { transaction, nextFiles };
}

export function isNativeAndroidApp(): boolean {
  return Capacitor.isNativePlatform();
}

export async function getAutoCaptureStatus(): Promise<AutoCapturePermissionStatus> {
  if (!Capacitor.isNativePlatform()) {
    return { isNative: false, granted: false };
  }
  try {
    const res = await NativeAutoCapture.getPermissionStatus();
    return { isNative: true, granted: Boolean(res?.granted) };
  } catch {
    return { isNative: true, granted: false };
  }
}

export async function openNotificationAccessSettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await NativeAutoCapture.openNotificationSettings();
  } catch {
    // ignore if unavailable
  }
}

export async function drainPendingCaptures(): Promise<AutoCapturedPayment[]> {
  if (!Capacitor.isNativePlatform()) return [];
  try {
    const res = await NativeAutoCapture.drainPendingNotifications();
    const out: AutoCapturedPayment[] = [];
    for (const item of res?.items ?? []) {
      const parsed = parsePaymentNotification(
        item.text,
        item.packageName,
        item.timestamp,
      );
      if (parsed) out.push(parsed);
    }
    return out;
  } catch {
    return [];
  }
}

export async function subscribeToAutoCaptures(
  onPayment: (payment: AutoCapturedPayment) => void,
): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }
  try {
    const handle = await NativeAutoCapture.addListener(
      'paymentNotification',
      (payload) => {
        const parsed = parsePaymentNotification(
          payload.text,
          payload.packageName,
          payload.timestamp,
        );
        if (parsed) onPayment(parsed);
      },
    );
    return () => {
      handle.remove().catch(() => {});
    };
  } catch {
    return () => {};
  }
}
