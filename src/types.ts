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

export interface ClassifiedTransaction extends RawTransaction {
  status: TransactionStatus;
  autoDetectedSelfTransfer: boolean;
  matchTypes: MatchType[];
  matchReasons: string[];
  mirrorPartnerId?: string;
  mirrorPartnerSource?: AccountSource;
  mirrorPartnerFileName?: string;
  mirrorDayDiff?: number;
  isManualOverride: boolean;
  manualOverride?: ManualOverrideValue;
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
