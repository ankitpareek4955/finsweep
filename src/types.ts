export type AccountSource = 'bank' | 'phonepe' | 'slice' | 'other';

export const ACCOUNT_SOURCE_ORDER: AccountSource[] = [
  'bank',
  'phonepe',
  'slice',
  'other',
];

export const ACCOUNT_SOURCE_LABELS: Record<AccountSource, string> = {
  bank: 'Bank Account',
  phonepe: 'PhonePe Wallet',
  slice: 'Slice',
  other: 'Other Wallet',
};

export const ACCOUNT_SOURCE_SHORT: Record<AccountSource, string> = {
  bank: 'Bank',
  phonepe: 'PhonePe',
  slice: 'Slice',
  other: 'Other',
};

export type StatementFileType = 'csv' | 'xlsx' | 'xls' | 'pdf';

export interface ColumnMapping {
  headerRowIndex: number;
  mode: 'split' | 'single';
  dateCol: number;
  descriptionCol: number;
  debitCol: number;
  creditCol: number;
  amountCol: number;
  typeCol: number;
}

export interface RawTableData {
  rows: string[][];
  rawRows?: unknown[][];
  sheetNames?: string[];
  activeSheetIndex?: number;
  fileType: StatementFileType;
}

export interface StatementFile {
  id: string;
  name: string;
  size: number;
  fileType: StatementFileType;
  source: AccountSource;
  uploadedAt: number;
  status: 'parsed' | 'needs-mapping' | 'error';
  errorMessage?: string;
  warningMessage?: string;
  transactionCount: number;
  mapping?: ColumnMapping;
  rawTable?: RawTableData;
  parseMethod?: 'auto' | 'manual' | 'pdf-heuristic' | 'demo';
  needsManualReview?: boolean;
}

export interface RawTransaction {
  id: string;
  fileId: string;
  fileName: string;
  source: AccountSource;
  date: string; // YYYY-MM-DD
  description: string;
  debit: number;
  credit: number;
  originalRowIndex: number;
  rawDateText?: string;
  categoryHint?: SpendingCategory;
  capturedAt?: number; // epoch ms for ±2-minute auto-capture deduplication
}

export type TransactionStatus = 'expense' | 'income' | 'self-transfer';

export type MatchType =
  | 'keyword'
  | 'profile-name'
  | 'profile-phone'
  | 'profile-upi'
  | 'mirror'
  | 'manual';

export type ManualOverrideValue = 'include' | 'self-transfer';

export type SpendingCategory =
  | 'Food & Dining'
  | 'Travel & Fuel'
  | 'Shopping'
  | 'Bills & Recharge'
  | 'Subscriptions'
  | 'Rent & Housing'
  | 'Investments'
  | 'Health & Fitness'
  | 'Transfers to Friends'
  | 'Other';

export type DeskMode = 'real' | 'demo';

export type AppView =
  | 'home'
  | 'payees'
  | 'linkpay'
  | 'statements'
  | 'ledger'
  | 'analytics'
  | 'rules';

export interface ClassifiedTransaction extends RawTransaction {
  status: TransactionStatus;
  category: SpendingCategory;
  merchant: string;
  autoDetectedSelfTransfer: boolean;
  matchTypes: MatchType[];
  matchReasons: string[];
  mirrorPartnerId?: string;
  mirrorPartnerSource?: AccountSource;
  mirrorPartnerFileName?: string;
  mirrorDayDiff?: number;
  isManualOverride: boolean;
  manualOverride?: ManualOverrideValue;
  isPotentialDuplicate: boolean;
  duplicatePartnerId?: string;
  isRecurring: boolean;
}

export interface SelfTransferProfile {
  name: string;
  phones: string[];
  upiIds: string[];
  keywords: string[];
  mirrorWindowDays: number;
}

export type DatePreset =
  | 'full-year'
  | 'last-30'
  | 'this-quarter'
  | 'this-month'
  | 'custom';

export interface DashboardKPIStats {
  totalCredit: number;
  totalDebit: number;
  netCashFlow: number;
  rawTotalCredit: number;
  rawTotalDebit: number;
  excludedDebit: number;
  excludedCredit: number;
  excludedTotal: number;
  excludedCount: number;
  mirrorPairCount: number;
  keywordMatchCount: number;
  manualOverrideCount: number;
  activeTransactionCount: number;
  totalTransactionCount: number;
}

export interface MonthlyChartDatum {
  monthKey: string; // YYYY-MM
  label: string; // e.g., Jan '26
  credit: number;
  debit: number;
  net: number;
  excluded: number;
}

export interface AccountBreakdownRow {
  source: AccountSource;
  label: string;
  fileCount: number;
  transactionCount: number;
  credit: number;
  debit: number;
  net: number;
  transferCount: number;
  transferVolume: number;
}

export interface ParseFileResult {
  statement: StatementFile;
  transactions: RawTransaction[];
  allSheetsData?: {
    sheetNames: string[];
    tables: Record<number, RawTableData>;
  };
}

export interface DuplicateAlert {
  id: string;
  merchant: string;
  amount: number;
  dateA: string;
  dateB: string;
  txnIdA: string;
  txnIdB: string;
  sourceA: AccountSource;
  sourceB: AccountSource;
  dayDiff: number;
}

export interface RecurringBill {
  merchant: string;
  category: SpendingCategory;
  averageAmount: number;
  occurrences: number;
  monthsCount: number;
  lastDate: string;
  nextExpectedDate: string;
  source: AccountSource;
}

export interface MerchantSummary {
  merchant: string;
  category: SpendingCategory;
  amount: number;
  count: number;
  sharePct: number;
  trendPct: number | null; // vs first half of active window
}

export interface CategorySummary {
  category: SpendingCategory;
  amount: number;
  count: number;
  sharePct: number;
  color: string;
}

export interface CashflowMetrics {
  savingsRate: number | null;
  dailyAverageSpend: number;
  spanDays: number;
  highestSpendDay: {
    date: string;
    amount: number;
    topMerchant: string;
  } | null;
}

export interface SparklinePoint {
  label: string;
  value: number;
}

export interface AccountCardSummary {
  key: AccountSource | 'all';
  label: string;
  fileCount: number;
  txnCount: number;
  credit: number;
  debit: number;
  net: number;
  transferCount: number;
  changePct: number | null; // vs previous equal-length period
  sparkline: SparklinePoint[];
}

export interface PayeeSummary {
  key: string;
  name: string;
  upiId?: string;
  isPerson: boolean;
  category: SpendingCategory;
  emoji?: string;
  initials: string;
  gradientFrom: string;
  gradientTo: string;
  txnCount: number;
  totalPaid: number;
  totalReceived: number;
  netBalance: number; // totalReceived - totalPaid
  balanceLabel: 'You Got' | 'You Gave' | 'Settled';
  lastDate: string;
  sources: AccountSource[];
  sparkline: SparklinePoint[];
  transactions: ClassifiedTransaction[];
}

export interface QuickPayPrefill {
  type?: 'debit' | 'credit';
  payeeName?: string;
  upiId?: string;
  amount?: string;
  source?: AccountSource;
  category?: SpendingCategory;
  note?: string;
}
