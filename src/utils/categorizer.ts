import {
  ACCOUNT_SOURCE_LABELS,
  type AccountCardSummary,
  type AccountSource,
  type CashflowMetrics,
  type CategorySummary,
  type ClassifiedTransaction,
  type DuplicateAlert,
  type MerchantSummary,
  type RecurringBill,
  type SpendingCategory,
  type StatementFile,
} from '../types';
import { getDayDiff, isoDateToDayNumber, roundCurrency, shiftIsoDate } from './formatters';

export interface CategoryMeta {
  color: string;
  badgeClass: string;
}

export const CATEGORY_META: Record<SpendingCategory, CategoryMeta> = {
  'Food & Dining': {
    color: '#c084fc',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  'Travel & Fuel': {
    color: '#22d3ee',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  },
  Shopping: {
    color: '#fb7185',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  'Bills & Recharge': {
    color: '#f59e0b',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  Subscriptions: {
    color: '#818cf8',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  'Rent & Housing': {
    color: '#f472b6',
    badgeClass: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
  },
  Investments: {
    color: '#34d399',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  'Health & Fitness': {
    color: '#2dd4bf',
    badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  },
  'Transfers to Friends': {
    color: '#a78bfa',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  Other: {
    color: '#94a3b8',
    badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  },
};

export const ALL_CATEGORIES: SpendingCategory[] = [
  'Food & Dining',
  'Travel & Fuel',
  'Shopping',
  'Bills & Recharge',
  'Subscriptions',
  'Rent & Housing',
  'Investments',
  'Health & Fitness',
  'Transfers to Friends',
  'Other',
];

const CATEGORY_RULES: { category: SpendingCategory; pattern: RegExp }[] = [
  {
    category: 'Subscriptions',
    pattern:
      /\b(netflix|spotify|youtube\s*premium|apple\.com\/bill|icloud|amazon\s*prime|hotstar|disney|sonyliv|zee5|chatgpt|openai|google\s*one|adobe|notion|subscription|membership)\b/i,
  },
  {
    category: 'Food & Dining',
    pattern:
      /\b(swiggy|zomato|starbucks|blue\s*tokai|third\s*wave|coffee|cafe|restaurant|dineout|dining|toit|social|burma|mtr|mcdonald|kfc|domino|pizza|sweet|bakery|blinkit|instamart|zepto|bigbasket|dmart|grocer(?:y|ies)|food|biryani|burger|tea)\b/i,
  },
  {
    category: 'Travel & Fuel',
    pattern:
      /\b(uber|ola|rapido|irctc|indigo|air\s*india|vistara|akasa|flight|metro|fastag|toll|hpcl|indianoil|indian\s*oil|bpcl|shell|petrol|fuel|diesel|makemytrip|airbnb|resort|homestay|hotel|redbus|train|cab|airport|goa|coorg|pondicherry)\b/i,
  },
  {
    category: 'Shopping',
    pattern:
      /\b(amazon|flipkart|myntra|nykaa|ikea|croma|decathlon|zara|nike|uniqlo|lenskart|pepperfry|fabindia|ajio|meesho|reliance\s*digital|footwear|apparel|fashion|electronics|kurtas|speaker|decor|shopping|store|mall)\b/i,
  },
  {
    category: 'Bills & Recharge',
    pattern:
      /\b(airtel|jio|bsnl|vodafone|vi\s+postpaid|electricity|bescom|msedcl|tata\s*power|broadband|wifi|wi-fi|fiber|recharge|prepaid|postpaid|gas|water\s*bill|dth|tatasky|utility)\b/i,
  },
  {
    category: 'Rent & Housing',
    pattern:
      /\b(rent|landlord|prestige\s*apts|society|maintenance|urban\s*company|nobroker|brokerage|house\s*clean)\b/i,
  },
  {
    category: 'Investments',
    pattern:
      /\b(zerodha|groww|kuvera|upstox|coin|sip|mutual\s*fund|nifty|index\s*fund|nps|ppf|elss|smallcase|etf)\b/i,
  },
  {
    category: 'Health & Fitness',
    pattern:
      /\b(apollo|medplus|pharmeasy|1mg|pharmacy|hospital|clinic|cult\s*fit|gym|fitness|doctor|health|medical|dental|checkup)\b/i,
  },
  {
    category: 'Transfers to Friends',
    pattern:
      /\b(friend|splitwise|split|sent\s*to|p2p|gift|family|mom|dad|brother|sister|roommate|reimbursement)\b/i,
  },
];

export function categorizeTransaction(description: string): SpendingCategory {
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(description)) {
      return rule.category;
    }
  }
  // Heuristic for peer UPI payments with no merchant keywords
  if (/\bpaid\s+to\s+[a-z]+\s+[a-z]+\b/i.test(description) || /\bupi\/p2p\b/i.test(description)) {
    return 'Transfers to Friends';
  }
  return 'Other';
}

const KNOWN_MERCHANT_ALIASES: { pattern: RegExp; name: string }[] = [
  { pattern: /swiggy\s*instamart/i, name: 'Swiggy Instamart' },
  { pattern: /swiggy\s*dineout/i, name: 'Swiggy Dineout' },
  { pattern: /swiggy/i, name: 'Swiggy' },
  { pattern: /zomato/i, name: 'Zomato' },
  { pattern: /blinkit/i, name: 'Blinkit' },
  { pattern: /zepto/i, name: 'Zepto' },
  { pattern: /bigbasket/i, name: 'BigBasket' },
  { pattern: /dmart/i, name: 'DMart' },
  { pattern: /amazon\s*prime/i, name: 'Amazon Prime' },
  { pattern: /amazon/i, name: 'Amazon' },
  { pattern: /flipkart/i, name: 'Flipkart' },
  { pattern: /myntra/i, name: 'Myntra' },
  { pattern: /nykaa/i, name: 'Nykaa' },
  { pattern: /ikea/i, name: 'IKEA' },
  { pattern: /croma/i, name: 'Croma' },
  { pattern: /decathlon/i, name: 'Decathlon' },
  { pattern: /nike/i, name: 'Nike' },
  { pattern: /zara/i, name: 'Zara' },
  { pattern: /uniqlo/i, name: 'Uniqlo' },
  { pattern: /fabindia/i, name: 'Fabindia' },
  { pattern: /pepperfry/i, name: 'Pepperfry' },
  { pattern: /lenskart/i, name: 'Lenskart' },
  { pattern: /netflix/i, name: 'Netflix' },
  { pattern: /spotify/i, name: 'Spotify' },
  { pattern: /youtube\s*premium/i, name: 'YouTube Premium' },
  { pattern: /apple\.com\/bill|icloud/i, name: 'Apple iCloud' },
  { pattern: /airtel/i, name: 'Airtel Fiber' },
  { pattern: /jio/i, name: 'Jio Recharge' },
  { pattern: /bescom/i, name: 'BESCOM Electricity' },
  { pattern: /zerodha/i, name: 'Zerodha SIP' },
  { pattern: /rent|prestige\s*apts/i, name: 'House Rent' },
  { pattern: /uber/i, name: 'Uber' },
  { pattern: /ola\b/i, name: 'Ola' },
  { pattern: /rapido/i, name: 'Rapido' },
  { pattern: /indigo/i, name: 'IndiGo Airlines' },
  { pattern: /makemytrip/i, name: 'MakeMyTrip' },
  { pattern: /airbnb/i, name: 'Airbnb' },
  { pattern: /hpcl/i, name: 'HPCL Fuel' },
  { pattern: /indianoil|indian\s*oil/i, name: 'IndianOil Fuel' },
  { pattern: /bpcl/i, name: 'BPCL Fuel' },
  { pattern: /namma\s*metro|metro\s*recharge/i, name: 'Namma Metro' },
  { pattern: /fastag/i, name: 'FASTag Recharge' },
  { pattern: /starbucks/i, name: 'Starbucks' },
  { pattern: /third\s*wave/i, name: 'Third Wave Coffee' },
  { pattern: /blue\s*tokai/i, name: 'Blue Tokai Coffee' },
  { pattern: /bookmyshow/i, name: 'BookMyShow' },
  { pattern: /cult\s*fit/i, name: 'Cult.fit Gym' },
  { pattern: /apollo\s*pharmacy/i, name: 'Apollo Pharmacy' },
  { pattern: /medplus/i, name: 'MedPlus' },
  { pattern: /pharmeasy/i, name: 'PharmEasy' },
  { pattern: /urban\s*company/i, name: 'Urban Company' },
  { pattern: /toit/i, name: 'Toit Brewpub' },
  { pattern: /social\s*church/i, name: 'Social' },
  { pattern: /burma\s*burma/i, name: 'Burma Burma' },
  { pattern: /rameshwaram/i, name: 'Rameshwaram Cafe' },
  { pattern: /mtr\s*restaurant/i, name: 'MTR Restaurant' },
  { pattern: /infosys/i, name: 'Infosys Salary' },
];

function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function extractMerchantName(description: string): string {
  for (const alias of KNOWN_MERCHANT_ALIASES) {
    if (alias.pattern.test(description)) {
      return alias.name;
    }
  }

  let cleaned = description
    .replace(/^(?:upi|imps|neft|rtgs|pos|nach|ach|paid\s+to|received\s+from|payment\s+to)[/\s:-]+/i, '')
    .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\s*\d{0,4}\b/gi, '')
    .replace(/\b(?:ref|txn|utr|bill|order|id)[/:\s#-]*[a-z0-9-]+\b/gi, '')
    .replace(/\b\d{6,}\b/g, '')
    .replace(/[/|_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length > 26) {
    cleaned = cleaned.split(' ').slice(0, 3).join(' ');
  }

  return cleaned ? toTitleCase(cleaned) : 'Transaction';
}

/**
 * Detects potential accidental duplicate debits:
 * same normalized merchant + exact same rupee amount within 24 hours (<= 1 calendar day).
 */
export function detectDuplicateCharges(
  transactions: ClassifiedTransaction[],
): DuplicateAlert[] {
  const candidates = transactions.filter(
    (t) => t.status === 'expense' && t.debit > 0,
  );
  const buckets = new Map<string, ClassifiedTransaction[]>();

  for (const txn of candidates) {
    const key = `${txn.merchant.toLowerCase()}::${Math.round(txn.debit * 100)}`;
    const list = buckets.get(key) ?? [];
    list.push(txn);
    buckets.set(key, list);
  }

  const alerts: DuplicateAlert[] = [];
  const used = new Set<string>();

  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));

    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i]!;
      if (used.has(a.id)) continue;
      for (let j = i + 1; j < sorted.length; j++) {
        const b = sorted[j]!;
        if (used.has(b.id)) continue;
        const diff = Math.abs(getDayDiff(b.date, a.date));
        if (diff <= 1) {
          used.add(a.id);
          used.add(b.id);
          alerts.push({
            id: `dup-${a.id}-${b.id}`,
            merchant: a.merchant,
            amount: a.debit,
            dateA: a.date,
            dateB: b.date,
            txnIdA: a.id,
            txnIdB: b.id,
            sourceA: a.source,
            sourceB: b.source,
            dayDiff: diff,
          });
          break;
        }
      }
    }
  }

  return alerts.sort((a, b) => b.dateB.localeCompare(a.dateB));
}

const RECURRING_EXCLUDE_CATEGORIES = new Set<SpendingCategory>([
  'Food & Dining',
  'Travel & Fuel',
  'Shopping',
  'Other',
]);

/**
 * Detects recurring monthly debits (same merchant appearing across >= 2 distinct months
 * with a consistent amount pattern or subscription/bill/rent/investment category).
 */
export function detectRecurringBills(
  transactions: ClassifiedTransaction[],
): RecurringBill[] {
  const expenses = transactions.filter((t) => t.status === 'expense' && t.debit > 0);
  const byMerchant = new Map<string, ClassifiedTransaction[]>();

  for (const txn of expenses) {
    const key = txn.merchant.toLowerCase();
    const list = byMerchant.get(key) ?? [];
    list.push(txn);
    byMerchant.set(key, list);
  }

  const recurring: RecurringBill[] = [];

  for (const list of byMerchant.values()) {
    const months = new Set(list.map((t) => t.date.slice(0, 7)));
    if (months.size < 2) continue;

    const sample = list[0]!;
    const amounts = list.map((t) => t.debit);
    const avg = amounts.reduce((s, v) => s + v, 0) / amounts.length;
    const min = Math.min(...amounts);
    const max = Math.max(...amounts);

    // For variable categories (e.g. Swiggy), require nearly identical exact amounts & >= 3 months
    const isConsistent = avg > 0 && (max - min) / avg <= 0.12;
    const isLikelyBillCategory = !RECURRING_EXCLUDE_CATEGORIES.has(sample.category);

    if (
      (isLikelyBillCategory && months.size >= 2 && (max - min) / Math.max(avg, 1) <= 0.45) ||
      (isConsistent && months.size >= 3)
    ) {
      const sortedDates = list.map((t) => t.date).sort();
      const lastDate = sortedDates[sortedDates.length - 1]!;
      const nextExpectedDate = shiftIsoDate(lastDate, 30);

      recurring.push({
        merchant: sample.merchant,
        category: sample.category,
        averageAmount: roundCurrency(avg),
        occurrences: list.length,
        monthsCount: months.size,
        lastDate,
        nextExpectedDate,
        source: sample.source,
      });
    }
  }

  return recurring.sort((a, b) => b.averageAmount - a.averageAmount);
}

export function computeTopMerchants(
  transactions: ClassifiedTransaction[],
  excludeSelfTransfers: boolean,
  limit = 6,
): MerchantSummary[] {
  const debits = transactions.filter(
    (t) => t.debit > 0 && (!excludeSelfTransfers || t.status !== 'self-transfer'),
  );
  if (debits.length === 0) return [];

  const totalSpend = debits.reduce((s, t) => s + t.debit, 0);
  const dates = debits.map((t) => t.date).sort();
  const minDay = isoDateToDayNumber(dates[0]!);
  const maxDay = isoDateToDayNumber(dates[dates.length - 1]!);
  const midDay = minDay + Math.floor((maxDay - minDay) / 2);

  const map = new Map<
    string,
    {
      merchant: string;
      category: SpendingCategory;
      amount: number;
      count: number;
      firstHalf: number;
      secondHalf: number;
    }
  >();

  for (const txn of debits) {
    const key = txn.merchant.toLowerCase();
    let entry = map.get(key);
    if (!entry) {
      entry = {
        merchant: txn.merchant,
        category: txn.category,
        amount: 0,
        count: 0,
        firstHalf: 0,
        secondHalf: 0,
      };
      map.set(key, entry);
    }
    entry.amount += txn.debit;
    entry.count += 1;
    if (maxDay - minDay >= 14) {
      if (isoDateToDayNumber(txn.date) <= midDay) {
        entry.firstHalf += txn.debit;
      } else {
        entry.secondHalf += txn.debit;
      }
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit)
    .map((m) => ({
      merchant: m.merchant,
      category: m.category,
      amount: roundCurrency(m.amount),
      count: m.count,
      sharePct: totalSpend > 0 ? roundCurrency((m.amount / totalSpend) * 100) : 0,
      trendPct:
        m.firstHalf > 0 && m.secondHalf >= 0
          ? roundCurrency(((m.secondHalf - m.firstHalf) / m.firstHalf) * 100)
          : null,
    }));
}

export function computeCategoryBreakdown(
  transactions: ClassifiedTransaction[],
  excludeSelfTransfers: boolean,
): CategorySummary[] {
  const debits = transactions.filter(
    (t) => t.debit > 0 && (!excludeSelfTransfers || t.status !== 'self-transfer'),
  );
  const totalSpend = debits.reduce((s, t) => s + t.debit, 0);
  const map = new Map<SpendingCategory, { amount: number; count: number }>();

  for (const txn of debits) {
    const entry = map.get(txn.category) ?? { amount: 0, count: 0 };
    entry.amount += txn.debit;
    entry.count += 1;
    map.set(txn.category, entry);
  }

  return Array.from(map.entries())
    .sort(([, a], [, b]) => b.amount - a.amount)
    .map(([category, v]) => ({
      category,
      amount: roundCurrency(v.amount),
      count: v.count,
      sharePct: totalSpend > 0 ? roundCurrency((v.amount / totalSpend) * 100) : 0,
      color: CATEGORY_META[category].color,
    }));
}

export function computeCashflowMetrics(
  transactions: ClassifiedTransaction[],
  excludeSelfTransfers: boolean,
  activeDateRange: { start: string; end: string },
): CashflowMetrics {
  let credit = 0;
  let debit = 0;
  const byDay = new Map<string, { total: number; merchants: Map<string, number> }>();

  for (const txn of transactions) {
    if (excludeSelfTransfers && txn.status === 'self-transfer') continue;
    credit += txn.credit;
    debit += txn.debit;

    if (txn.debit > 0) {
      let dayEntry = byDay.get(txn.date);
      if (!dayEntry) {
        dayEntry = { total: 0, merchants: new Map() };
        byDay.set(txn.date, dayEntry);
      }
      dayEntry.total += txn.debit;
      dayEntry.merchants.set(
        txn.merchant,
        (dayEntry.merchants.get(txn.merchant) ?? 0) + txn.debit,
      );
    }
  }

  const savingsRate =
    credit > 0 ? roundCurrency(((credit - debit) / credit) * 100) : null;

  let spanDays = 1;
  if (activeDateRange.start && activeDateRange.end) {
    spanDays = Math.max(1, getDayDiff(activeDateRange.end, activeDateRange.start) + 1);
  } else if (transactions.length > 0) {
    const dates = transactions.map((t) => t.date).sort();
    spanDays = Math.max(1, getDayDiff(dates[dates.length - 1]!, dates[0]!) + 1);
  }

  let highestSpendDay: CashflowMetrics['highestSpendDay'] = null;
  for (const [date, entry] of byDay.entries()) {
    if (!highestSpendDay || entry.total > highestSpendDay.amount) {
      let topMerchant = 'Multiple';
      let topVal = -1;
      for (const [m, v] of entry.merchants.entries()) {
        if (v > topVal) {
          topVal = v;
          topMerchant = m;
        }
      }
      highestSpendDay = {
        date,
        amount: roundCurrency(entry.total),
        topMerchant,
      };
    }
  }

  return {
    savingsRate,
    dailyAverageSpend: roundCurrency(debit / spanDays),
    spanDays,
    highestSpendDay,
  };
}

export function computeAccountCardSummaries(
  allClassified: ClassifiedTransaction[],
  files: StatementFile[],
  activeDateRange: { start: string; end: string },
  excludeSelfTransfers: boolean,
): AccountCardSummary[] {
  const { start, end } = activeDateRange;
  const spanDays =
    start && end ? Math.max(1, getDayDiff(end, start) + 1) : 30;
  const prevEnd = start ? shiftIsoDate(start, -1) : '';
  const prevStart = prevEnd ? shiftIsoDate(prevEnd, -(spanDays - 1)) : '';

  const keys: (AccountSource | 'all')[] = ['all', 'bank', 'phonepe', 'slice', 'other'];

  const labelMap: Record<AccountSource | 'all', string> = {
    all: 'Total Combined',
    bank: 'Savings Bank',
    phonepe: ACCOUNT_SOURCE_LABELS.phonepe,
    slice: ACCOUNT_SOURCE_LABELS.slice,
    other: 'Other Wallets',
  };

  return keys.map((key) => {
    const inSource = (t: ClassifiedTransaction) =>
      key === 'all' ? true : t.source === key;

    const currentTxns = allClassified.filter((t) => {
      if (!inSource(t)) return false;
      if (start && t.date < start) return false;
      if (end && t.date > end) return false;
      return true;
    });

    const prevTxns =
      prevStart && prevEnd
        ? allClassified.filter((t) => {
            if (!inSource(t)) return false;
            return t.date >= prevStart && t.date <= prevEnd;
          })
        : [];

    let credit = 0;
    let debit = 0;
    let transferCount = 0;
    const byMonth = new Map<string, number>();

    for (const t of currentTxns) {
      if (t.status === 'self-transfer') {
        transferCount += 1;
        if (excludeSelfTransfers) continue;
      }
      credit += t.credit;
      debit += t.debit;
      const month = t.date.slice(0, 7);
      // Sparkline shows monthly net for combined/bank, monthly spend outflow for wallets/Slice
      const val = key === 'bank' || key === 'all' ? t.credit - t.debit : t.debit;
      byMonth.set(month, (byMonth.get(month) ?? 0) + val);
    }

    let prevMetric = 0;
    for (const t of prevTxns) {
      if (excludeSelfTransfers && t.status === 'self-transfer') continue;
      prevMetric += key === 'bank' || key === 'all' ? t.credit - t.debit : t.debit;
    }

    const currMetric = key === 'bank' || key === 'all' ? credit - debit : debit;
    let changePct: number | null = null;
    if (prevTxns.length > 0 && Math.abs(prevMetric) > 0.01) {
      changePct = roundCurrency(
        ((currMetric - prevMetric) / Math.abs(prevMetric)) * 100,
      );
    } else if (byMonth.size >= 2) {
      // Fall back to latest month vs previous month inside active range so full-year view still has meaningful trend %!
      const sortedVals = Array.from(byMonth.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, v]) => v);
      const last = sortedVals[sortedVals.length - 1]!;
      const prior = sortedVals[sortedVals.length - 2]!;
      if (Math.abs(prior) > 0.01) {
        changePct = roundCurrency(((last - prior) / Math.abs(prior)) * 100);
      }
    }

    const sparkline = Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([monthKey, value]) => ({
        label: monthKey,
        value: roundCurrency(value),
      }));

    // Ensure Recharts AreaChart always renders a smooth line even with 1 month of data
    const finalSparkline =
      sparkline.length === 1
        ? [{ label: `${sparkline[0]!.label}-start`, value: 0 }, sparkline[0]!]
        : sparkline.length === 0
          ? [
              { label: 'a', value: 0 },
              { label: 'b', value: 0 },
            ]
          : sparkline;

    const fileCount = files.filter(
      (f) => (key === 'all' ? true : f.source === key) && f.status === 'parsed',
    ).length;

    return {
      key,
      label: labelMap[key],
      fileCount,
      txnCount: currentTxns.length,
      credit: roundCurrency(credit),
      debit: roundCurrency(debit),
      net: roundCurrency(credit - debit),
      transferCount,
      changePct,
      sparkline: finalSparkline,
    };
  });
}
