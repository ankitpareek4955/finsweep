import type {
  AccountSource,
  ClassifiedTransaction,
  PayeeSummary,
  SpendingCategory,
  SparklinePoint,
} from '../types';
import { categorizeTransaction, extractMerchantName } from './categorizer';
import { roundCurrency } from './formatters';

const AVATAR_GRADIENTS: [string, string][] = [
  ['#a855f7', '#6366f1'], // violet -> indigo
  ['#06b6d4', '#3b82f6'], // cyan -> blue
  ['#ec4899', '#8b5cf6'], // pink -> violet
  ['#10b981', '#14b8a6'], // emerald -> teal
  ['#f97316', '#fb7185'], // orange -> coral
  ['#8b5cf6', '#22d3ee'], // purple -> cyan
  ['#f59e0b', '#ef4444'], // amber -> red
  ['#6366f1', '#ec4899'], // indigo -> pink
  ['#14b8a6', '#06b6d4'], // teal -> cyan
  ['#c084fc', '#4f46e5'], // lavender -> indigo
];

const BRAND_EMOJIS: { pattern: RegExp; emoji: string }[] = [
  { pattern: /swiggy|zomato|mcdonald|kfc|domino|pizza|biryani|burger/i, emoji: '🍔' },
  { pattern: /starbucks|blue\s*tokai|third\s*wave|coffee|cafe/i, emoji: '☕' },
  { pattern: /blinkit|zepto|bigbasket|dmart|grocer|instamart/i, emoji: '🛒' },
  { pattern: /uber|ola\b|rapido|cab/i, emoji: '🚕' },
  { pattern: /indigo|air\s*india|flight|makemytrip/i, emoji: '✈️' },
  { pattern: /metro|irctc|train|redbus/i, emoji: '🚆' },
  { pattern: /hpcl|indianoil|bpcl|shell|petrol|fuel/i, emoji: '⛽' },
  { pattern: /airbnb|resort|hotel|homestay/i, emoji: '🏨' },
  { pattern: /netflix|prime|hotstar|bookmyshow|imax|concert/i, emoji: '🎬' },
  { pattern: /spotify|youtube/i, emoji: '🎧' },
  { pattern: /apple|icloud|croma|electronics/i, emoji: '💻' },
  { pattern: /amazon|flipkart|myntra|zara|nike|uniqlo|fabindia|nykaa|ajio/i, emoji: '🛍️' },
  { pattern: /ikea|pepperfry|decor/i, emoji: '🪑' },
  { pattern: /decathlon|cult\.?fit|gym/i, emoji: '🏋️' },
  { pattern: /airtel|jio|bsnl|wifi|fiber|broadband|recharge/i, emoji: '📶' },
  { pattern: /bescom|electricity|power|gas|water/i, emoji: '⚡' },
  { pattern: /house\s*rent|rent|landlord|urban\s*company/i, emoji: '🏠' },
  { pattern: /zerodha|groww|sip|mutual|nifty|dividend|infosys|salary|interest/i, emoji: '📈' },
  { pattern: /apollo|medplus|pharmeasy|pharmacy|hospital|clinic|medical/i, emoji: '💊' },
  { pattern: /fastag|toll/i, emoji: '🛣️' },
  { pattern: /lenskart/i, emoji: '👓' },
];

const KNOWN_MERCHANT_HINT_RE =
  /\b(swiggy|zomato|blinkit|zepto|bigbasket|dmart|amazon|flipkart|myntra|nykaa|ikea|croma|decathlon|nike|zara|uniqlo|fabindia|pepperfry|lenskart|netflix|spotify|youtube|apple|icloud|airtel|jio|bescom|zerodha|groww|uber|ola|rapido|indigo|makemytrip|airbnb|hpcl|indianoil|bpcl|metro|fastag|starbucks|third\s*wave|blue\s*tokai|bookmyshow|cult\.?fit|apollo|medplus|pharmeasy|urban\s*company|toit|social|burma|rameshwaram|mtr|infosys|rent|landlord|prestige|interest|cashback|dividend|slice|phonepe|paytm|gpay|hdfc|icici|sbi|axis|kotak|cafe|restaurant|bakery|sweets|hotel|resort|homestay|pharmacy|store|mall|airlines|fuel|petrol|bill|broadband|fiber|recharge|ltd|pvt|corp|inc)\b/i;

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function extractUpiId(description: string): string | undefined {
  const match = description.match(
    /\b([a-zA-Z0-9._-]{2,}@(?:ybl|ibl|axl|okhdfcbank|okaxis|okicici|oksbi|paytm|upi|apl|sbi|hdfcbank|icici|kotak|slice|freecharge|airtel|jupiteraxis|fbl|indus|rbl))\b/i,
  );
  return match ? match[1]!.toLowerCase() : undefined;
}

export function normalizePayeeName(description: string): string {
  // Check known brand aliases first (e.g. Swiggy, Netflix, Amazon, Zerodha, House Rent)
  const candidate = extractMerchantName(description);
  if (candidate && candidate !== 'Transaction' && KNOWN_MERCHANT_HINT_RE.test(candidate)) {
    return candidate;
  }

  // Handle slash-delimited Indian UPI/IMPS/PhonePe narrations cleanly so trailing notes
  // like "UPI/DR/Rahul Verma/rahul.v@okicici/Dinner Split" always resolve to "Rahul Verma"
  if (/^(?:upi|imps|neft|rtgs|phonepe|gpay|paytm)\//i.test(description)) {
    const segments = description
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);

    const meaningful = segments.find((seg) => {
      const lower = seg.toLowerCase();
      if (
        /^(?:upi|dr|cr|imps|neft|rtgs|pos|nach|ach|phonepe|gpay|paytm|p2p|p2m|pay|payment|transfer|ref|txn|utr|bill|order|self)$/.test(
          lower,
        )
      ) {
        return false;
      }
      if (seg.includes('@')) return false;
      if (/^(?:xx|x{2,}|\*{2,})\d+$/i.test(seg)) return false;
      if (/^\d{4,}$/.test(seg)) return false;
      if (/^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\s*\d{0,4}$/i.test(seg)) {
        return false;
      }
      return /[a-zA-Z]{2,}/.test(seg);
    });

    if (meaningful) {
      const words = meaningful.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3);
      return words
        .map((w) =>
          w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
        )
        .join(' ');
    }
  }

  // General stripping for space-delimited descriptions
  const stripped = description
    .replace(/^(?:upi\/dr|upi\/cr|upi|imps|neft\s*cr|neft|rtgs|pos|nach|ach|phonepe|gpay|paytm)[/\s:-]+/i, '')
    .replace(/\b(?:paid\s+to|received\s+from|payment\s+to|sent\s+to|transfer\s+to|from)\s+/i, '')
    .replace(/\b[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\b/g, '')
    .replace(/\b(?:xx|x{2,}|\*{2,})\d{2,6}\b/gi, '')
    .replace(/\b(?:ref|txn|utr|order|vpa|a\/c|acct|id)[/:\s#-]*[a-z0-9-]*\b/gi, '')
    .replace(/\b\d{6,}\b/g, '')
    .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\s*\d{0,4}\b/gi, '')
    .replace(/[/|_]+/g, ' ')
    .replace(/[-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!stripped) return candidate || 'Unknown Payee';

  const words = stripped.split(' ').slice(0, 3);
  return words
    .map((w) =>
      w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
    )
    .join(' ');
}

function getInitials(name: string): string {
  const parts = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

function findEmoji(name: string): string | undefined {
  for (const b of BRAND_EMOJIS) {
    if (b.pattern.test(name)) return b.emoji;
  }
  return undefined;
}

export function isLikelyPerson(name: string, category: SpendingCategory, description = ''): boolean {
  if (category === 'Transfers to Friends') return true;
  if (KNOWN_MERCHANT_HINT_RE.test(name) || KNOWN_MERCHANT_HINT_RE.test(description)) {
    return false;
  }
  if (findEmoji(name)) return false;
  const words = name.trim().split(/\s+/);
  return words.length >= 1 && words.length <= 3 && /^[a-zA-Z\s.]+$/.test(name);
}

export function getPayeeAvatarStyle(name: string): {
  initials: string;
  gradientFrom: string;
  gradientTo: string;
  emoji?: string;
} {
  const h = hashString(name.toLowerCase());
  const pair = AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length]!;
  return {
    initials: getInitials(name),
    gradientFrom: pair[0],
    gradientTo: pair[1],
    emoji: findEmoji(name),
  };
}

export function aggregatePayees(
  transactions: ClassifiedTransaction[],
  excludeSelfTransfers: boolean,
): PayeeSummary[] {
  const map = new Map<
    string,
    {
      name: string;
      upiId?: string;
      txns: ClassifiedTransaction[];
      categoryCounts: Map<SpendingCategory, number>;
      sources: Set<AccountSource>;
      totalPaid: number;
      totalReceived: number;
      lastDate: string;
      byMonth: Map<string, number>;
    }
  >();

  for (const txn of transactions) {
    if (excludeSelfTransfers && txn.status === 'self-transfer') continue;

    const name = normalizePayeeName(txn.description);
    const key = name.toLowerCase();
    const upi = extractUpiId(txn.description);
    const cat = txn.category || categorizeTransaction(txn.description);

    let entry = map.get(key);
    if (!entry) {
      entry = {
        name,
        upiId: upi,
        txns: [],
        categoryCounts: new Map(),
        sources: new Set(),
        totalPaid: 0,
        totalReceived: 0,
        lastDate: txn.date,
        byMonth: new Map(),
      };
      map.set(key, entry);
    }

    if (!entry.upiId && upi) entry.upiId = upi;
    entry.txns.push(txn);
    entry.sources.add(txn.source);
    entry.categoryCounts.set(cat, (entry.categoryCounts.get(cat) ?? 0) + 1);
    entry.totalPaid += txn.debit;
    entry.totalReceived += txn.credit;
    if (txn.date > entry.lastDate) entry.lastDate = txn.date;

    const month = txn.date.slice(0, 7);
    entry.byMonth.set(month, (entry.byMonth.get(month) ?? 0) + txn.debit + txn.credit);
  }

  return Array.from(map.entries())
    .map(([key, entry]) => {
      let dominantCat: SpendingCategory = 'Other';
      let topCount = -1;
      for (const [cat, cnt] of entry.categoryCounts.entries()) {
        if (cnt > topCount) {
          topCount = cnt;
          dominantCat = cat;
        }
      }

      const paid = roundCurrency(entry.totalPaid);
      const received = roundCurrency(entry.totalReceived);
      const net = roundCurrency(received - paid);
      const balanceLabel: PayeeSummary['balanceLabel'] =
        net > 0.01 ? 'You Got' : net < -0.01 ? 'You Gave' : 'Settled';

      const sampleDesc = entry.txns[0]?.description ?? '';
      const person = isLikelyPerson(entry.name, dominantCat, sampleDesc);
      const avatar = getPayeeAvatarStyle(entry.name);

      const rawSparkline: SparklinePoint[] = Array.from(entry.byMonth.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([label, value]) => ({ label, value: roundCurrency(value) }));

      const sparkline =
        rawSparkline.length === 1
          ? [{ label: 'start', value: 0 }, rawSparkline[0]!]
          : rawSparkline;

      const sortedTxns = [...entry.txns].sort((a, b) => b.date.localeCompare(a.date));

      return {
        key,
        name: entry.name,
        upiId: entry.upiId,
        isPerson: person,
        category: dominantCat,
        emoji: person ? undefined : avatar.emoji,
        initials: avatar.initials,
        gradientFrom: avatar.gradientFrom,
        gradientTo: avatar.gradientTo,
        txnCount: entry.txns.length,
        totalPaid: paid,
        totalReceived: received,
        netBalance: net,
        balanceLabel,
        lastDate: entry.lastDate,
        sources: Array.from(entry.sources),
        sparkline,
        transactions: sortedTxns,
      };
    })
    .sort((a, b) => b.totalPaid + b.totalReceived - (a.totalPaid + a.totalReceived));
}
