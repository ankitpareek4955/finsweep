const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const INR_WHOLE_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatINR(amount: number, showDecimals = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const normalized = Math.abs(safe) < 0.005 ? 0 : safe;
  return showDecimals
    ? INR_FORMATTER.format(normalized)
    : INR_WHOLE_FORMATTER.format(normalized);
}

export function formatINRSigned(amount: number, showDecimals = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) < 0.005) {
    return formatINR(0, showDecimals);
  }
  const prefix = safe > 0 ? '+' : '−';
  return `${prefix}${formatINR(Math.abs(safe), showDecimals)}`;
}

export function formatINRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '−' : '';
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(abs >= 100000000 ? 0 : 1)}Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(abs >= 1000000 ? 0 : 1)}L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function normalizeTwoDigitYear(yy: number): number {
  if (yy >= 100) return yy;
  return yy >= 70 ? 1900 + yy : 2000 + yy;
}

export function excelSerialToIsoDate(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 30000 || serial > 80000) {
    return null;
  }
  // Excel epoch: 1899-12-30 UTC (accounts for Excel 1900 leap year bug).
  // Small epsilon avoids off-by-one shifts on timezone-rounded serials (e.g. .99988).
  const utcDays = Math.floor(serial + 0.01);
  const ms = Date.UTC(1899, 11, 30) + utcDays * 86400000;
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth() + 1;
  const d = dt.getUTCDate();
  return isValidCalendarDate(y, m, d) ? toIsoDate(y, m, d) : null;
}

/**
 * Parses Indian and common statement date formats into strict YYYY-MM-DD.
 * Handles DD/MM/YYYY, DD-MM-YYYY, DD/MM/YY, DD MMM YYYY, MMM DD, YYYY, YYYY-MM-DD,
 * Excel serial numbers, and Date objects.
 */
export function parseStatementDate(input: unknown): string | null {
  if (input === null || input === undefined) return null;

  if (typeof input === 'number') {
    return excelSerialToIsoDate(input);
  }

  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    const y = input.getFullYear();
    const m = input.getMonth() + 1;
    const d = input.getDate();
    return isValidCalendarDate(y, m, d) ? toIsoDate(y, m, d) : null;
  }

  const raw = String(input).trim();
  if (!raw) return null;

  // Numeric Excel serial string (e.g., "45678" or "45678.5")
  if (/^\d{5}(\.\d+)?$/.test(raw)) {
    const num = Number(raw);
    const fromSerial = excelSerialToIsoDate(num);
    if (fromSerial) return fromSerial;
  }

  // Strip trailing timestamps (e.g., "14/03/2026 10:45:22 AM" or "T00:00:00Z")
  const cleaned = raw
    .replace(/[,\s]+at\s+\d{1,2}:\d{2}(\s*[ap]m)?$/i, '')
    .replace(/[T\s]+\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?(\s*[ap]m)?(Z|[+-]\d{2}:?\d{2})?$/i, '')
    .replace(/\./g, ' ')
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 1. YYYY-MM-DD or YYYY/MM/DD
  let m = cleaned.match(/^(\d{4})[-/ ](\d{1,2})[-/ ](\d{1,2})$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (isValidCalendarDate(year, month, day)) {
      return toIsoDate(year, month, day);
    }
  }

  // 2. DD/MM/YYYY, DD-MM-YYYY, DD/MM/YY, DD-MM-YY (Indian DD-first convention)
  m = cleaned.match(/^(\d{1,2})[-/\s](\d{1,2})[-/\s](\d{2,4})$/);
  if (m) {
    let day = Number(m[1]);
    let month = Number(m[2]);
    const year = normalizeTwoDigitYear(Number(m[3]));
    if (month > 12 && day <= 12) {
      // Fallback if source genuinely used MM/DD/YYYY (e.g., 03/25/2026)
      const tmp = day;
      day = month;
      month = tmp;
    }
    if (isValidCalendarDate(year, month, day)) {
      return toIsoDate(year, month, day);
    }
  }

  // 3. DD MMM YYYY or DD-MMM-YYYY or DD MMM YY (e.g., "05 Jan 2026", "5-Aug-26")
  m = cleaned.match(/^(\d{1,2})[-/\s]+([a-zA-Z]{3,9})[-/\s]+(\d{2,4})$/);
  if (m) {
    const day = Number(m[1]);
    const monthKey = m[2]!.toLowerCase();
    const month = MONTH_MAP[monthKey];
    const year = normalizeTwoDigitYear(Number(m[3]));
    if (month && isValidCalendarDate(year, month, day)) {
      return toIsoDate(year, month, day);
    }
  }

  // 4. MMM DD YYYY (PhonePe PDF format: "Jan 12, 2026" -> cleaned to "Jan 12 2026")
  m = cleaned.match(/^([a-zA-Z]{3,9})[-/\s]+(\d{1,2})[-/\s]+(\d{2,4})$/);
  if (m) {
    const monthKey = m[1]!.toLowerCase();
    const month = MONTH_MAP[monthKey];
    const day = Number(m[2]);
    const year = normalizeTwoDigitYear(Number(m[3]));
    if (month && isValidCalendarDate(year, month, day)) {
      return toIsoDate(year, month, day);
    }
  }

  // 5. Try finding embedded date pattern in slightly noisy strings (e.g. "05/01/2026 (Txn)")
  const embeddedNumeric = raw.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/);
  if (embeddedNumeric && embeddedNumeric[0] !== cleaned) {
    return parseStatementDate(embeddedNumeric[0]);
  }
  const embeddedAlpha = raw.match(
    /\b(\d{1,2}[-\s]+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[-\s]+\d{2,4})\b/i,
  );
  if (embeddedAlpha && embeddedAlpha[0] !== cleaned) {
    return parseStatementDate(embeddedAlpha[0]);
  }
  const embeddedMonthFirst = raw.match(
    /\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b/i,
  );
  if (embeddedMonthFirst && embeddedMonthFirst[0] !== cleaned) {
    return parseStatementDate(embeddedMonthFirst[0]);
  }

  return null;
}

export function formatDisplayDate(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const monthName = SHORT_MONTHS[monthIdx];
  if (!monthName) return isoDate;
  return `${String(day).padStart(2, '0')} ${monthName} ${year}`;
}

export function formatMonthLabel(monthKey: string): string {
  const m = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey;
  const yearShort = m[1]!.slice(2);
  const monthIdx = Number(m[2]) - 1;
  const monthName = SHORT_MONTHS[monthIdx];
  if (!monthName) return monthKey;
  return `${monthName} '${yearShort}`;
}

export function isoDateToDayNumber(isoDate: string): number {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 0;
  return Math.floor(
    Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000,
  );
}

export function getDayDiff(isoA: string, isoB: string): number {
  return isoDateToDayNumber(isoA) - isoDateToDayNumber(isoB);
}

export function getLocalTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function shiftIsoDate(isoDate: string, daysDelta: number): string {
  const ms = (isoDateToDayNumber(isoDate) + daysDelta) * 86400000;
  const dt = new Date(ms);
  return toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export interface ParsedAmount {
  value: number;
  indicator?: 'DR' | 'CR';
}

/**
 * Parses currency strings like "₹1,25,000.50", "Rs. 450 Dr", "(1,200.00)",
 * "-₹500", "INR 2,000 Cr", "−350.00", etc.
 */
export function parseCurrencyAmount(input: unknown): ParsedAmount | null {
  if (input === null || input === undefined) return null;

  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null;
    return { value: Math.round(input * 100) / 100 };
  }

  let s = String(input).trim();
  if (!s) return null;
  if (/^[-—–]+$/.test(s) || /^nil$/i.test(s) || /^na$/i.test(s) || /^n\/a$/i.test(s)) {
    return { value: 0 };
  }

  let indicator: 'DR' | 'CR' | undefined;
  let isNegative = false;

  // Accounting parentheses e.g. "(1,250.00)"
  if (/^\(.*\)$/.test(s)) {
    isNegative = true;
    s = s.slice(1, -1).trim();
  }

  // Trailing/leading DR/CR or Debit/Credit marker
  const drMatch = s.match(/(?:^|\s|\d)(dr\.?|debit)(?:\s|$)/i);
  const crMatch = s.match(/(?:^|\s|\d)(cr\.?|credit)(?:\s|$)/i);
  if (drMatch && !crMatch) {
    indicator = 'DR';
  } else if (crMatch && !drMatch) {
    indicator = 'CR';
  }

  // Normalize unicode minus and remove currency symbols & DR/CR markers
  s = s
    .replace(/[−–—]/g, '-')
    .replace(/₹|Rs\.?|INR|\/-/gi, '')
    .replace(/\b(?:dr\.?|cr\.?|debit|credit)\b/gi, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '')
    .trim();

  if (s.startsWith('-')) {
    isNegative = true;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }

  if (!s) return null;
  if (!/^\d+(\.\d+)?$/.test(s)) {
    // Try extracting numeric portion carefully
    const numMatch = s.match(/^(\d+(?:\.\d+)?)$/);
    if (!numMatch) return null;
    s = numMatch[1]!;
  }

  const parsed = Number(s);
  if (!Number.isFinite(parsed)) return null;

  const value = Math.round((isNegative ? -parsed : parsed) * 100) / 100;
  return { value, indicator };
}

export function normalizeTypeIndicator(input: unknown): 'DR' | 'CR' | null {
  if (input === null || input === undefined) return null;
  const s = String(input).trim().toLowerCase();
  if (!s) return null;

  if (
    s === 'dr' ||
    s === 'dr.' ||
    s === 'd' ||
    s === 'debit' ||
    s === 'debited' ||
    s === 'paid' ||
    s === 'out' ||
    s === 'outflow' ||
    s === 'withdrawal' ||
    s === 'withdraw' ||
    s === 'expense' ||
    s === 'spent' ||
    s.includes('debit') ||
    s.includes('withdraw') ||
    s.includes('paid')
  ) {
    return 'DR';
  }

  if (
    s === 'cr' ||
    s === 'cr.' ||
    s === 'c' ||
    s === 'credit' ||
    s === 'credited' ||
    s === 'received' ||
    s === 'in' ||
    s === 'inflow' ||
    s === 'deposit' ||
    s === 'income' ||
    s === 'refund' ||
    s.includes('credit') ||
    s.includes('deposit') ||
    s.includes('received')
  ) {
    return 'CR';
  }

  return null;
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
