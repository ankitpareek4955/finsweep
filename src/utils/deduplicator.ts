import {
  ACCOUNT_SOURCE_SHORT,
  type AccountBreakdownRow,
  ACCOUNT_SOURCE_ORDER,
  ACCOUNT_SOURCE_LABELS,
  type ClassifiedTransaction,
  type DashboardKPIStats,
  type ManualOverrideValue,
  type MatchType,
  type MonthlyChartDatum,
  type RawTransaction,
  type SelfTransferProfile,
  type StatementFile,
} from '../types';
import {
  formatMonthLabel,
  getDayDiff,
  roundCurrency,
} from './formatters';
import {
  categorizeTransaction,
  detectDuplicateCharges,
  detectRecurringBills,
  extractMerchantName,
} from './categorizer';

export const DEFAULT_SELF_TRANSFER_KEYWORDS: string[] = [
  'self transfer',
  'wallet load',
  'top up',
  'add money',
  'slice payment',
  'cc bill',
];

export const DEFAULT_PROFILE: SelfTransferProfile = {
  name: '',
  phones: [],
  upiIds: [],
  keywords: [...DEFAULT_SELF_TRANSFER_KEYWORDS],
  mirrorWindowDays: 2,
};

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[-_/.:,;()[\]{}|\\@]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesPhrase(rawLower: string, normalizedText: string, phrase: string): boolean {
  const cleanPhrase = normalizeText(phrase);
  if (!cleanPhrase) return false;

  // Word-boundary match on punctuation-normalized string
  const boundaryRe = new RegExp(`(?:^|\\s)${escapeRegex(cleanPhrase)}(?:\\s|$)`);
  if (boundaryRe.test(normalizedText)) {
    return true;
  }

  // Also check compact form for multi-word terms (e.g. "top up" matching "TOPUP",
  // "self transfer" matching "SELFTRANSFER", "Aarav Sharma" matching "aaravsharma@ybl")
  if (cleanPhrase.includes(' ')) {
    const compactPhrase = cleanPhrase.replace(/\s+/g, '');
    if (compactPhrase.length >= 5) {
      const compactText = rawLower.replace(/[^a-z0-9]+/g, '');
      if (compactText.includes(compactPhrase)) {
        return true;
      }
    }
  }

  return false;
}

function normalizePhone(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) return null;
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

interface MirrorCandidate {
  debit: RawTransaction;
  credit: RawTransaction;
  absDayDiff: number;
  dayDiff: number; // creditDay - debitDay (usually 0, +1, or +2)
  crossSource: boolean;
}

/**
 * Classifies transactions using:
 * 1. User profile & keyword matching (own name, phones, UPI IDs, transfer keywords)
 * 2. Cross-statement ±N-day mirror matching (same rupee amount debit in A <-> credit in B)
 * 3. Manual user overrides (always take highest precedence)
 */
export function classifyTransactions(
  transactions: RawTransaction[],
  profile: SelfTransferProfile,
  manualOverrides: Record<string, ManualOverrideValue>,
): ClassifiedTransaction[] {
  const matchMap = new Map<
    string,
    {
      matchTypes: Set<MatchType>;
      matchReasons: string[];
      mirrorPartnerId?: string;
      mirrorPartnerSource?: RawTransaction['source'];
      mirrorPartnerFileName?: string;
      mirrorDayDiff?: number;
    }
  >();

  const getEntry = (id: string) => {
    let entry = matchMap.get(id);
    if (!entry) {
      entry = { matchTypes: new Set<MatchType>(), matchReasons: [] };
      matchMap.set(id, entry);
    }
    return entry;
  };

  // Pre-process rules once for speed
  const nameAliases = profile.name
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);

  const normalizedPhones = profile.phones
    .map((p) => ({ raw: p.trim(), digits: normalizePhone(p) }))
    .filter((p): p is { raw: string; digits: string } => p.digits !== null);

  const normalizedUpis = profile.upiIds
    .map((u) => u.trim().toLowerCase())
    .filter((u) => u.length >= 4);

  const normalizedKeywords = profile.keywords
    .map((k) => k.trim())
    .filter((k) => k.length >= 2);

  // 1. Keyword & Profile Matching
  for (const txn of transactions) {
    const rawLower = txn.description.toLowerCase();
    const normDesc = normalizeText(txn.description);
    const entry = getEntry(txn.id);

    for (const alias of nameAliases) {
      if (matchesPhrase(rawLower, normDesc, alias)) {
        entry.matchTypes.add('profile-name');
        entry.matchReasons.push(`Own name: "${alias}"`);
        break;
      }
    }

    for (const phone of normalizedPhones) {
      const phoneRe = new RegExp(`(?<!\\d)(?:91|0)?${escapeRegex(phone.digits)}(?!\\d)`);
      if (phoneRe.test(txn.description.replace(/[\s-]+/g, ''))) {
        entry.matchTypes.add('profile-phone');
        entry.matchReasons.push(`Own phone: ${phone.digits}`);
        break;
      }
    }

    for (const upi of normalizedUpis) {
      if (rawLower.includes(upi)) {
        entry.matchTypes.add('profile-upi');
        entry.matchReasons.push(`Own UPI: ${upi}`);
        break;
      }
    }

    for (const kw of normalizedKeywords) {
      if (matchesPhrase(rawLower, normDesc, kw)) {
        entry.matchTypes.add('keyword');
        entry.matchReasons.push(`Keyword: "${kw}"`);
        break;
      }
    }
  }

  // 2. Cross-Statement Mirror Matching (±windowDays)
  const windowDays = Math.max(0, Math.min(7, Math.floor(profile.mirrorWindowDays)));
  const debitsByPaise = new Map<number, RawTransaction[]>();
  const creditsByPaise = new Map<number, RawTransaction[]>();

  for (const txn of transactions) {
    if (txn.debit > 0 && txn.credit === 0) {
      const key = Math.round(txn.debit * 100);
      if (key > 0) {
        const list = debitsByPaise.get(key) ?? [];
        list.push(txn);
        debitsByPaise.set(key, list);
      }
    } else if (txn.credit > 0 && txn.debit === 0) {
      const key = Math.round(txn.credit * 100);
      if (key > 0) {
        const list = creditsByPaise.get(key) ?? [];
        list.push(txn);
        creditsByPaise.set(key, list);
      }
    }
  }

  const usedDebits = new Set<string>();
  const usedCredits = new Set<string>();

  for (const [paiseKey, debits] of debitsByPaise.entries()) {
    const credits = creditsByPaise.get(paiseKey);
    if (!credits || credits.length === 0) continue;

    // Also allow ±1 paisa rounding tolerance? Check exact paise first; typical Indian bank/UPI txns are exact.
    const candidates: MirrorCandidate[] = [];

    for (const d of debits) {
      for (const c of credits) {
        if (d.id === c.id) continue;
        // Must be from different statement files OR different account sources
        if (d.fileId === c.fileId && d.source === c.source) continue;

        const dayDiff = getDayDiff(c.date, d.date);
        const absDayDiff = Math.abs(dayDiff);
        if (absDayDiff > windowDays) continue;

        candidates.push({
          debit: d,
          credit: c,
          absDayDiff,
          dayDiff,
          crossSource: d.source !== c.source,
        });
      }
    }

    candidates.sort((a, b) => {
      if (a.crossSource !== b.crossSource) return a.crossSource ? -1 : 1;
      if (a.absDayDiff !== b.absDayDiff) return a.absDayDiff - b.absDayDiff;
      // Prefer debit occurring before or same day as credit (0 or +1/+2)
      const aForward = a.dayDiff >= 0 ? 0 : 1;
      const bForward = b.dayDiff >= 0 ? 0 : 1;
      if (aForward !== bForward) return aForward - bForward;
      const idCmp = a.debit.id.localeCompare(b.debit.id);
      return idCmp !== 0 ? idCmp : a.credit.id.localeCompare(b.credit.id);
    });

    for (const cand of candidates) {
      if (usedDebits.has(cand.debit.id) || usedCredits.has(cand.credit.id)) {
        continue;
      }
      usedDebits.add(cand.debit.id);
      usedCredits.add(cand.credit.id);

      const dEntry = getEntry(cand.debit.id);
      const cEntry = getEntry(cand.credit.id);

      const dSourceLabel = ACCOUNT_SOURCE_SHORT[cand.credit.source];
      const cSourceLabel = ACCOUNT_SOURCE_SHORT[cand.debit.source];
      const dayLabel =
        cand.absDayDiff === 0
          ? 'same day'
          : `${cand.absDayDiff} day${cand.absDayDiff === 1 ? '' : 's'} ${
              cand.dayDiff > 0 ? 'later' : 'earlier'
            }`;

      dEntry.matchTypes.add('mirror');
      dEntry.matchReasons.push(`Mirror credit in ${dSourceLabel} (${dayLabel})`);
      dEntry.mirrorPartnerId = cand.credit.id;
      dEntry.mirrorPartnerSource = cand.credit.source;
      dEntry.mirrorPartnerFileName = cand.credit.fileName;
      dEntry.mirrorDayDiff = cand.absDayDiff;

      cEntry.matchTypes.add('mirror');
      cEntry.matchReasons.push(`Mirror debit in ${cSourceLabel} (${dayLabel})`);
      cEntry.mirrorPartnerId = cand.debit.id;
      cEntry.mirrorPartnerSource = cand.debit.source;
      cEntry.mirrorPartnerFileName = cand.debit.fileName;
      cEntry.mirrorDayDiff = cand.absDayDiff;
    }
  }

  // 3. Finalize classification with manual overrides, category & merchant
  const classified: ClassifiedTransaction[] = transactions.map((txn) => {
    const entry = getEntry(txn.id);
    const autoDetectedSelfTransfer = entry.matchTypes.size > 0;
    const override = manualOverrides[txn.id];
    const isManualOverride = override !== undefined;

    const isSelfTransfer =
      override === 'self-transfer'
        ? true
        : override === 'include'
          ? false
          : autoDetectedSelfTransfer;

    const matchTypes = Array.from(entry.matchTypes);
    const matchReasons = [...entry.matchReasons];

    if (isManualOverride) {
      matchTypes.push('manual');
      matchReasons.unshift(
        override === 'self-transfer'
          ? 'Manually marked as Self-Transfer'
          : 'Manually included as regular txn',
      );
    }

    const defaultStatus = txn.credit > txn.debit ? 'income' : 'expense';
    const merchant = extractMerchantName(txn.description);
    const category = txn.categoryHint ?? categorizeTransaction(txn.description);

    return {
      ...txn,
      status: isSelfTransfer ? 'self-transfer' : defaultStatus,
      category,
      merchant,
      autoDetectedSelfTransfer,
      matchTypes,
      matchReasons,
      mirrorPartnerId: entry.mirrorPartnerId,
      mirrorPartnerSource: entry.mirrorPartnerSource,
      mirrorPartnerFileName: entry.mirrorPartnerFileName,
      mirrorDayDiff: entry.mirrorDayDiff,
      isManualOverride,
      manualOverride: override,
      isPotentialDuplicate: false,
      isRecurring: false,
    };
  });

  // 4. Mark potential duplicate charges (same merchant + exact amount within 24h)
  const dupAlerts = detectDuplicateCharges(classified);
  const dupPartnerMap = new Map<string, string>();
  for (const alert of dupAlerts) {
    dupPartnerMap.set(alert.txnIdA, alert.txnIdB);
    dupPartnerMap.set(alert.txnIdB, alert.txnIdA);
  }

  // 5. Mark recurring bills & subscriptions
  const recurringBills = detectRecurringBills(classified);
  const recurringMerchants = new Set(
    recurringBills.map((r) => r.merchant.toLowerCase()),
  );

  return classified.map((txn) => {
    const partnerId = dupPartnerMap.get(txn.id);
    const isRecurring =
      txn.status === 'expense' &&
      recurringMerchants.has(txn.merchant.toLowerCase());
    if (!partnerId && !isRecurring) return txn;
    return {
      ...txn,
      isPotentialDuplicate: Boolean(partnerId),
      duplicatePartnerId: partnerId,
      isRecurring,
    };
  });
}

export function computeDashboardKPIs(
  transactions: ClassifiedTransaction[],
  excludeSelfTransfers: boolean,
): DashboardKPIStats {
  let rawTotalCredit = 0;
  let rawTotalDebit = 0;
  let excludedCredit = 0;
  let excludedDebit = 0;
  let excludedCount = 0;
  let keywordMatchCount = 0;
  let manualOverrideCount = 0;
  let activeTransactionCount = 0;

  const mirrorPairsSeen = new Set<string>();
  const activeIds = new Set(transactions.map((t) => t.id));

  for (const txn of transactions) {
    rawTotalCredit += txn.credit;
    rawTotalDebit += txn.debit;

    if (txn.isManualOverride) {
      manualOverrideCount += 1;
    }

    if (txn.status === 'self-transfer') {
      excludedCount += 1;
      excludedCredit += txn.credit;
      excludedDebit += txn.debit;

      if (
        txn.matchTypes.some(
          (m) =>
            m === 'keyword' ||
            m === 'profile-name' ||
            m === 'profile-phone' ||
            m === 'profile-upi',
        )
      ) {
        keywordMatchCount += 1;
      }

      if (txn.mirrorPartnerId && activeIds.has(txn.mirrorPartnerId)) {
        const pairKey = [txn.id, txn.mirrorPartnerId].sort().join('::');
        mirrorPairsSeen.add(pairKey);
      }
    } else {
      activeTransactionCount += 1;
    }
  }

  const totalCredit = excludeSelfTransfers
    ? rawTotalCredit - excludedCredit
    : rawTotalCredit;
  const totalDebit = excludeSelfTransfers
    ? rawTotalDebit - excludedDebit
    : rawTotalDebit;

  return {
    totalCredit: roundCurrency(totalCredit),
    totalDebit: roundCurrency(totalDebit),
    netCashFlow: roundCurrency(totalCredit - totalDebit),
    rawTotalCredit: roundCurrency(rawTotalCredit),
    rawTotalDebit: roundCurrency(rawTotalDebit),
    excludedDebit: roundCurrency(excludedDebit),
    excludedCredit: roundCurrency(excludedCredit),
    excludedTotal: roundCurrency(excludedCredit + excludedDebit),
    excludedCount,
    mirrorPairCount: mirrorPairsSeen.size,
    keywordMatchCount,
    manualOverrideCount,
    activeTransactionCount: excludeSelfTransfers
      ? activeTransactionCount
      : transactions.length,
    totalTransactionCount: transactions.length,
  };
}

export function computeMonthlySeries(
  transactions: ClassifiedTransaction[],
  excludeSelfTransfers: boolean,
): MonthlyChartDatum[] {
  const buckets = new Map<
    string,
    { credit: number; debit: number; excluded: number }
  >();

  for (const txn of transactions) {
    const monthKey = txn.date.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(monthKey)) continue;

    let b = buckets.get(monthKey);
    if (!b) {
      b = { credit: 0, debit: 0, excluded: 0 };
      buckets.set(monthKey, b);
    }

    if (txn.status === 'self-transfer') {
      b.excluded += txn.credit + txn.debit;
      if (!excludeSelfTransfers) {
        b.credit += txn.credit;
        b.debit += txn.debit;
      }
    } else {
      b.credit += txn.credit;
      b.debit += txn.debit;
    }
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, v]) => ({
      monthKey,
      label: formatMonthLabel(monthKey),
      credit: roundCurrency(v.credit),
      debit: roundCurrency(v.debit),
      net: roundCurrency(v.credit - v.debit),
      excluded: roundCurrency(v.excluded),
    }));
}

export function computeAccountBreakdown(
  transactions: ClassifiedTransaction[],
  files: StatementFile[],
  excludeSelfTransfers: boolean,
): AccountBreakdownRow[] {
  const rowsMap = new Map<AccountBreakdownRow['source'], AccountBreakdownRow>();

  for (const source of ACCOUNT_SOURCE_ORDER) {
    const fileCount = files.filter((f) => f.source === source && f.status === 'parsed').length;
    rowsMap.set(source, {
      source,
      label: ACCOUNT_SOURCE_LABELS[source],
      fileCount,
      transactionCount: 0,
      credit: 0,
      debit: 0,
      net: 0,
      transferCount: 0,
      transferVolume: 0,
    });
  }

  for (const txn of transactions) {
    const row = rowsMap.get(txn.source);
    if (!row) continue;

    row.transactionCount += 1;
    if (txn.status === 'self-transfer') {
      row.transferCount += 1;
      row.transferVolume += txn.credit + txn.debit;
      if (!excludeSelfTransfers) {
        row.credit += txn.credit;
        row.debit += txn.debit;
      }
    } else {
      row.credit += txn.credit;
      row.debit += txn.debit;
    }
  }

  return ACCOUNT_SOURCE_ORDER.map((source) => {
    const r = rowsMap.get(source)!;
    return {
      ...r,
      credit: roundCurrency(r.credit),
      debit: roundCurrency(r.debit),
      net: roundCurrency(r.credit - r.debit),
      transferVolume: roundCurrency(r.transferVolume),
    };
  }).filter((r) => r.fileCount > 0 || r.transactionCount > 0);
}
