import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Database,
  Download,
  Filter,
  Lock,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ACCOUNT_SOURCE_LABELS,
  ACCOUNT_SOURCE_SHORT,
  type AccountSource,
  type AppView,
  type ClassifiedTransaction,
  type ColumnMapping,
  type DatePreset,
  type DeskMode,
  type ManualOverrideValue,
  type QuickPayPrefill,
  type RawTableData,
  type RawTransaction,
  type SelfTransferProfile,
  type SpendingCategory,
  type StatementFile,
} from './types';
import {
  ALL_CATEGORIES,
  computeAccountCardSummaries,
  computeCashflowMetrics,
  computeCategoryBreakdown,
  computeTopMerchants,
  detectDuplicateCharges,
  detectRecurringBills,
} from './utils/categorizer';
import {
  DEFAULT_PROFILE,
  classifyTransactions,
  computeAccountBreakdown,
  computeDashboardKPIs,
  computeMonthlySeries,
} from './utils/deduplicator';
import { getLocalTodayIso, shiftIsoDate } from './utils/formatters';
import {
  applyManualMapping,
  exportTransactionsToCsv,
  parseStatementFile,
} from './utils/parsers';
import { aggregatePayees, normalizePayeeName } from './utils/payeeAggregator';
import { buildSampleDataset } from './utils/sampleData';
import { AccountSparklines } from './components/AccountSparklines';
import { AnalyticsView } from './components/AnalyticsView';
import { BentoGrid } from './components/BentoGrid';
import { ColumnMapperModal } from './components/ColumnMapperModal';
import { DashboardKPIs } from './components/DashboardKPIs';
import { HeroSection } from './components/HeroSection';
import { LinkPayView, type NewLinkedPaymentInput } from './components/LinkPayView';
import { PayeeDrawer } from './components/PayeeDrawer';
import { PayeesView, QuickPayeesRow } from './components/PayeesView';
import { PrintReport } from './components/PrintReport';
import { SelfTransferConfig } from './components/SelfTransferConfig';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { TransactionTable } from './components/TransactionTable';
import { UploadZone } from './components/UploadZone';

// Strictly isolated localStorage keys per desk
const ACTIVE_DESK_KEY = 'finsweep_active_desk';
const DESK_STORAGE_KEYS: Record<DeskMode, { data: string; profile: string }> = {
  real: {
    data: 'finsweep_real_data_v1',
    profile: 'finsweep_real_profile_v1',
  },
  demo: {
    data: 'finsweep_demo_data_v1',
    profile: 'finsweep_demo_profile_v1',
  },
};

const AVAILABLE_ACCOUNT_FILTERS: AccountSource[] = ['bank', 'phonepe', 'slice', 'other'];

interface DeskState {
  files: StatementFile[];
  rawTransactions: RawTransaction[];
  manualOverrides: Record<string, ManualOverrideValue>;
  profile: SelfTransferProfile;
}

function parseProfileJson(raw: string | null, fallback: SelfTransferProfile): SelfTransferProfile {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<SelfTransferProfile>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : fallback.name,
      phones: Array.isArray(parsed.phones) ? parsed.phones.map(String) : [...fallback.phones],
      upiIds: Array.isArray(parsed.upiIds) ? parsed.upiIds.map(String) : [...fallback.upiIds],
      keywords: Array.isArray(parsed.keywords)
        ? parsed.keywords.map(String)
        : [...fallback.keywords],
      mirrorWindowDays:
        typeof parsed.mirrorWindowDays === 'number' &&
        Number.isFinite(parsed.mirrorWindowDays)
          ? parsed.mirrorWindowDays
          : fallback.mirrorWindowDays,
    };
  } catch {
    return fallback;
  }
}

function createFreshDemoDesk(): DeskState {
  const sample = buildSampleDataset();
  return {
    files: sample.files,
    rawTransactions: sample.transactions,
    manualOverrides: {},
    profile: sample.profile,
  };
}

function createEmptyRealDesk(): DeskState {
  return {
    files: [],
    rawTransactions: [],
    manualOverrides: {},
    profile: {
      ...DEFAULT_PROFILE,
      phones: [],
      upiIds: [],
      keywords: [...DEFAULT_PROFILE.keywords],
    },
  };
}

function loadDeskState(mode: DeskMode): DeskState {
  const keys = DESK_STORAGE_KEYS[mode];
  try {
    const rawData = localStorage.getItem(keys.data);
    const rawProfile = localStorage.getItem(keys.profile);

    if (mode === 'demo' && !rawData) {
      const fresh = createFreshDemoDesk();
      return {
        ...fresh,
        profile: parseProfileJson(rawProfile, fresh.profile),
      };
    }

    const fallback = mode === 'demo' ? createFreshDemoDesk() : createEmptyRealDesk();
    if (!rawData) {
      return {
        ...fallback,
        profile: parseProfileJson(rawProfile, fallback.profile),
      };
    }

    const parsed = JSON.parse(rawData) as Partial<{
      files: StatementFile[];
      rawTransactions: RawTransaction[];
      manualOverrides: Record<string, ManualOverrideValue>;
    }>;

    return {
      files: Array.isArray(parsed.files) ? parsed.files : [],
      rawTransactions: Array.isArray(parsed.rawTransactions) ? parsed.rawTransactions : [],
      manualOverrides:
        parsed.manualOverrides && typeof parsed.manualOverrides === 'object'
          ? parsed.manualOverrides
          : {},
      profile: parseProfileJson(rawProfile, fallback.profile),
    };
  } catch {
    return mode === 'demo' ? createFreshDemoDesk() : createEmptyRealDesk();
  }
}

function serializeDeskSize(mode: DeskMode, desk: DeskState): number {
  const keys = DESK_STORAGE_KEYS[mode];
  const compactFiles: StatementFile[] = desk.files.map((f) => ({
    ...f,
    rawTable: undefined,
  }));
  const dataPayload = JSON.stringify({
    files: compactFiles,
    rawTransactions: desk.rawTransactions,
    manualOverrides: desk.manualOverrides,
  });
  const profilePayload = JSON.stringify(desk.profile);
  localStorage.setItem(keys.data, dataPayload);
  localStorage.setItem(keys.profile, profilePayload);
  return dataPayload.length + profilePayload.length;
}

function computePresetDates(
  preset: Exclude<DatePreset, 'custom'>,
  transactions: RawTransaction[],
): { start: string; end: string } {
  const today = getLocalTodayIso();

  if (preset === 'full-year') {
    if (transactions.length === 0) {
      return { start: shiftIsoDate(today, -365), end: today };
    }
    let minDate = transactions[0]!.date;
    let maxDate = transactions[0]!.date;
    for (const t of transactions) {
      if (t.date < minDate) minDate = t.date;
      if (t.date > maxDate) maxDate = t.date;
    }
    return { start: minDate, end: maxDate };
  }

  let anchor = today;
  if (transactions.length > 0) {
    let maxDate = transactions[0]!.date;
    for (const t of transactions) {
      if (t.date > maxDate) maxDate = t.date;
    }
    if (maxDate < shiftIsoDate(today, -30)) {
      anchor = maxDate;
    }
  }

  if (preset === 'last-30') {
    return { start: shiftIsoDate(anchor, -29), end: anchor };
  }

  const [yearStr, monthStr] = anchor.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);

  if (preset === 'this-month') {
    return { start: `${yearStr}-${monthStr}-01`, end: anchor };
  }

  const quarterStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
  return {
    start: `${year}-${String(quarterStartMonth).padStart(2, '0')}-01`,
    end: anchor,
  };
}

export function App() {
  const [deskMode, setDeskMode] = useState<DeskMode>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_DESK_KEY);
      return saved === 'demo' ? 'demo' : 'real';
    } catch {
      return 'real';
    }
  });

  // Separate isolated state buckets per desk — zero cross-contamination possible
  const [desks, setDesks] = useState<Record<DeskMode, DeskState>>(() => ({
    real: loadDeskState('real'),
    demo: loadDeskState('demo'),
  }));

  const [sheetsByDesk, setSheetsByDesk] = useState<
    Record<
      DeskMode,
      Record<string, { sheetNames: string[]; tables: Record<number, RawTableData> }>
    >
  >({ real: {}, demo: {} });

  const [storageBytesByDesk, setStorageBytesByDesk] = useState<Record<DeskMode, number>>({
    real: 0,
    demo: 0,
  });

  const [activeView, setActiveView] = useState<AppView>('home');
  const [isParsing, setIsParsing] = useState(false);
  const [excludeSelfTransfers, setExcludeSelfTransfers] = useState(true);

  const [datePreset, setDatePreset] = useState<DatePreset>('full-year');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [selectedSources, setSelectedSources] = useState<AccountSource[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<SpendingCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [mapperQueue, setMapperQueue] = useState<string[]>([]);
  const [activePayeeKey, setActivePayeeKey] = useState<string | null>(null);
  const [linkPayPrefill, setLinkPayPrefill] = useState<QuickPayPrefill | null>(null);

  const activeDesk = desks[deskMode];
  const { files, rawTransactions, manualOverrides, profile } = activeDesk;
  const sheetsByFileId = sheetsByDesk[deskMode];
  const mapperFileId = mapperQueue[0] ?? null;

  // Persist active desk preference
  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_DESK_KEY, deskMode);
    } catch {
      // ignore
    }
  }, [deskMode]);

  // Strictly isolated persistence for Real Desk
  useEffect(() => {
    try {
      const bytes = serializeDeskSize('real', desks.real);
      setStorageBytesByDesk((prev) => (prev.real === bytes ? prev : { ...prev, real: bytes }));
    } catch {
      // ignore quota errors
    }
  }, [desks.real]);

  // Strictly isolated persistence for Demo Desk
  useEffect(() => {
    try {
      const bytes = serializeDeskSize('demo', desks.demo);
      setStorageBytesByDesk((prev) => (prev.demo === bytes ? prev : { ...prev, demo: bytes }));
    } catch {
      // ignore quota errors
    }
  }, [desks.demo]);

  const updateActiveDesk = useCallback(
    (updater: (curr: DeskState) => DeskState) => {
      setDesks((prev) => ({
        ...prev,
        [deskMode]: updater(prev[deskMode]),
      }));
    },
    [deskMode],
  );

  const handleSwitchDesk = (nextMode: DeskMode) => {
    if (nextMode === deskMode) return;
    setDeskMode(nextMode);
    setSelectedSources([]);
    setSelectedCategory('all');
    setSearchQuery('');
    setDatePreset('full-year');
    setCustomStart('');
    setCustomEnd('');
    setActivePayeeKey(null);
    setMapperQueue([]);
    setLinkPayPrefill(null);
  };

  const activeDateRange = useMemo(() => {
    if (datePreset === 'custom') {
      return { start: customStart, end: customEnd };
    }
    return computePresetDates(datePreset, rawTransactions);
  }, [datePreset, customStart, customEnd, rawTransactions]);

  const handleSelectPreset = (preset: Exclude<DatePreset, 'custom'>) => {
    const range = computePresetDates(preset, rawTransactions);
    setDatePreset(preset);
    setCustomStart(range.start);
    setCustomEnd(range.end);
  };

  const handleCustomDateChange = (kind: 'start' | 'end', value: string) => {
    const current = activeDateRange;
    if (kind === 'start') {
      setCustomStart(value);
      if (datePreset !== 'custom') setCustomEnd(current.end);
    } else {
      setCustomEnd(value);
      if (datePreset !== 'custom') setCustomStart(current.start);
    }
    setDatePreset('custom');
  };

  // Deduplicate & enrich across all transactions in the active desk only
  const classifiedAll = useMemo(
    () => classifyTransactions(rawTransactions, profile, manualOverrides),
    [rawTransactions, profile, manualOverrides],
  );

  const dateAndSourceFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const { start, end } = activeDateRange;

    return classifiedAll.filter((txn) => {
      if (start && txn.date < start) return false;
      if (end && txn.date > end) return false;
      if (selectedSources.length > 0 && !selectedSources.includes(txn.source)) {
        return false;
      }
      if (q) {
        const hay =
          `${txn.description} ${txn.merchant} ${txn.category} ${txn.fileName} ${ACCOUNT_SOURCE_SHORT[txn.source]} ${txn.matchReasons.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [classifiedAll, activeDateRange, selectedSources, searchQuery]);

  const ledgerFiltered = useMemo(() => {
    if (selectedCategory === 'all') return dateAndSourceFiltered;
    return dateAndSourceFiltered.filter((t) => t.category === selectedCategory);
  }, [dateAndSourceFiltered, selectedCategory]);

  const kpiStats = useMemo(
    () => computeDashboardKPIs(dateAndSourceFiltered, excludeSelfTransfers),
    [dateAndSourceFiltered, excludeSelfTransfers],
  );

  const monthlySeries = useMemo(
    () => computeMonthlySeries(dateAndSourceFiltered, excludeSelfTransfers),
    [dateAndSourceFiltered, excludeSelfTransfers],
  );

  const accountBreakdown = useMemo(
    () => computeAccountBreakdown(dateAndSourceFiltered, files, excludeSelfTransfers),
    [dateAndSourceFiltered, files, excludeSelfTransfers],
  );

  const accountCards = useMemo(
    () =>
      computeAccountCardSummaries(
        classifiedAll,
        files,
        activeDateRange,
        excludeSelfTransfers,
      ),
    [classifiedAll, files, activeDateRange, excludeSelfTransfers],
  );

  const topMerchants = useMemo(
    () => computeTopMerchants(dateAndSourceFiltered, excludeSelfTransfers, 6),
    [dateAndSourceFiltered, excludeSelfTransfers],
  );

  const categorySummaries = useMemo(
    () => computeCategoryBreakdown(dateAndSourceFiltered, excludeSelfTransfers),
    [dateAndSourceFiltered, excludeSelfTransfers],
  );

  const cashflowMetrics = useMemo(
    () =>
      computeCashflowMetrics(
        dateAndSourceFiltered,
        excludeSelfTransfers,
        activeDateRange,
      ),
    [dateAndSourceFiltered, excludeSelfTransfers, activeDateRange],
  );

  const duplicateAlerts = useMemo(
    () => detectDuplicateCharges(dateAndSourceFiltered),
    [dateAndSourceFiltered],
  );

  const recurringBills = useMemo(
    () => detectRecurringBills(dateAndSourceFiltered),
    [dateAndSourceFiltered],
  );

  const payees = useMemo(
    () => aggregatePayees(dateAndSourceFiltered, excludeSelfTransfers),
    [dateAndSourceFiltered, excludeSelfTransfers],
  );

  // Full-desk payee list (used for Link Pay autocomplete and drawer lookup right after logging)
  const allPayees = useMemo(
    () => aggregatePayees(classifiedAll, excludeSelfTransfers),
    [classifiedAll, excludeSelfTransfers],
  );

  const activePayee = useMemo(
    () =>
      activePayeeKey
        ? allPayees.find((p) => p.key === activePayeeKey) ??
          payees.find((p) => p.key === activePayeeKey) ??
          null
        : null,
    [activePayeeKey, allPayees, payees],
  );

  // Statement import handlers (always scoped to active desk)
  const handleFilesSelected = async (
    selectedFiles: File[],
    overrideSource?: AccountSource,
  ) => {
    const targetDesk = deskMode;
    setIsParsing(true);
    try {
      const results = await Promise.all(
        selectedFiles.map((f) => parseStatementFile(f, overrideSource)),
      );

      const newStatements = results.map((r) => r.statement);
      const newTxns = results.flatMap((r) => r.transactions);
      const newSheets: Record<
        string,
        { sheetNames: string[]; tables: Record<number, RawTableData> }
      > = {};
      const needMappingIds: string[] = [];

      for (const r of results) {
        if (r.allSheetsData) newSheets[r.statement.id] = r.allSheetsData;
        if (r.statement.status === 'needs-mapping' && r.statement.rawTable) {
          needMappingIds.push(r.statement.id);
        }
      }

      setDesks((prev) => ({
        ...prev,
        [targetDesk]: {
          ...prev[targetDesk],
          files: [...prev[targetDesk].files, ...newStatements],
          rawTransactions: [...prev[targetDesk].rawTransactions, ...newTxns],
        },
      }));

      if (Object.keys(newSheets).length > 0) {
        setSheetsByDesk((prev) => ({
          ...prev,
          [targetDesk]: { ...prev[targetDesk], ...newSheets },
        }));
      }
      if (needMappingIds.length > 0) {
        setMapperQueue((prev) => {
          const existing = new Set(prev);
          return [...prev, ...needMappingIds.filter((id) => !existing.has(id))];
        });
      }
    } finally {
      setIsParsing(false);
    }
  };

  const handleChangeFileSource = (fileId: string, source: AccountSource) => {
    updateActiveDesk((curr) => ({
      ...curr,
      files: curr.files.map((f) => (f.id === fileId ? { ...f, source } : f)),
      rawTransactions: curr.rawTransactions.map((t) =>
        t.fileId === fileId ? { ...t, source } : t,
      ),
    }));
  };

  const handleRemoveFile = (fileId: string) => {
    updateActiveDesk((curr) => ({
      ...curr,
      files: curr.files.filter((f) => f.id !== fileId),
      rawTransactions: curr.rawTransactions.filter((t) => t.fileId !== fileId),
    }));
    setSheetsByDesk((prev) => {
      const nextDeskSheets = { ...prev[deskMode] };
      delete nextDeskSheets[fileId];
      return { ...prev, [deskMode]: nextDeskSheets };
    });
    setMapperQueue((prev) => prev.filter((id) => id !== fileId));
  };

  const advanceMapperQueue = () => setMapperQueue((prev) => prev.slice(1));

  const handleApplyMapping = (table: RawTableData, mapping: ColumnMapping) => {
    if (!mapperFileId) return;
    const stmt = files.find((f) => f.id === mapperFileId);
    if (!stmt) return;

    const { statement: updatedStmt, transactions: updatedTxns } = applyManualMapping(
      stmt,
      table,
      mapping,
    );

    updateActiveDesk((curr) => ({
      ...curr,
      files: curr.files.map((f) => (f.id === mapperFileId ? updatedStmt : f)),
      rawTransactions: [
        ...curr.rawTransactions.filter((t) => t.fileId !== mapperFileId),
        ...updatedTxns,
      ],
    }));
    advanceMapperQueue();
  };

  // Log instant / UPI / SMS-parsed payment strictly into the active desk
  const handleLogLinkedPayment = (payment: NewLinkedPaymentInput) => {
    const virtualFileId = `linked-pay-${payment.source}`;
    const virtualFileName = `Linked Payments (${ACCOUNT_SOURCE_LABELS[payment.source]})`;
    const prefix = payment.type === 'credit' ? 'UPI/CR' : 'UPI/DR';
    const descParts = [prefix, payment.payeeName];
    if (payment.upiId) descParts.push(payment.upiId);
    if (payment.note && payment.note !== payment.payeeName) {
      descParts.push(payment.note);
    }
    const description = descParts.join('/');

    const newTxn: RawTransaction = {
      id: `lp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fileId: virtualFileId,
      fileName: virtualFileName,
      source: payment.source,
      date: payment.date,
      description,
      debit: payment.type === 'debit' ? payment.amount : 0,
      credit: payment.type === 'credit' ? payment.amount : 0,
      originalRowIndex: Date.now(),
      rawDateText: payment.date,
      categoryHint: payment.category,
    };

    updateActiveDesk((curr) => {
      const existingFile = curr.files.find((f) => f.id === virtualFileId);
      const nextFiles: StatementFile[] = existingFile
        ? curr.files.map((f) =>
            f.id === virtualFileId
              ? { ...f, transactionCount: f.transactionCount + 1 }
              : f,
          )
        : [
            ...curr.files,
            {
              id: virtualFileId,
              name: virtualFileName,
              size: 0,
              fileType: 'csv',
              source: payment.source,
              uploadedAt: Date.now(),
              status: 'parsed',
              transactionCount: 1,
              parseMethod: 'manual',
            },
          ];

      return {
        ...curr,
        files: nextFiles,
        rawTransactions: [newTxn, ...curr.rawTransactions],
      };
    });
  };

  // Explicit Demo/Real reset actions (never affect the opposite desk!)
  const handleResetDemoSandbox = () => {
    setDesks((prev) => ({ ...prev, demo: createFreshDemoDesk() }));
    setSheetsByDesk((prev) => ({ ...prev, demo: {} }));
    setActivePayeeKey(null);
    setSelectedSources([]);
    setSelectedCategory('all');
    setSearchQuery('');
    setDatePreset('full-year');
  };

  const handleClearRealDesk = () => {
    setDesks((prev) => ({ ...prev, real: createEmptyRealDesk() }));
    setSheetsByDesk((prev) => ({ ...prev, real: {} }));
    setActivePayeeKey(null);
    setSelectedSources([]);
    setSelectedCategory('all');
    setSearchQuery('');
    setMapperQueue([]);
  };

  const handleToggleAccountFilter = (source: AccountSource | 'all') => {
    if (source === 'all') {
      setSelectedSources([]);
      return;
    }
    setSelectedSources((prev) =>
      prev.includes(source) ? prev.filter((s) => s !== source) : [...prev, source],
    );
  };

  const handleToggleSelfTransfer = (txn: ClassifiedTransaction) => {
    const nextOverride: ManualOverrideValue =
      txn.status === 'self-transfer' ? 'include' : 'self-transfer';
    updateActiveDesk((curr) => ({
      ...curr,
      manualOverrides: { ...curr.manualOverrides, [txn.id]: nextOverride },
    }));
  };

  const handleResetOverride = (txnId: string) => {
    updateActiveDesk((curr) => {
      const next = { ...curr.manualOverrides };
      delete next[txnId];
      return { ...curr, manualOverrides: next };
    });
  };

  const handleExcludeDuplicate = (txnId: string) => {
    updateActiveDesk((curr) => ({
      ...curr,
      manualOverrides: { ...curr.manualOverrides, [txnId]: 'self-transfer' },
    }));
  };

  const handleChangeProfile = (nextProfile: SelfTransferProfile) => {
    updateActiveDesk((curr) => ({ ...curr, profile: nextProfile }));
  };

  const handleClearPrefill = useCallback(() => setLinkPayPrefill(null), []);

  const mapperStatement = mapperFileId
    ? files.find((f) => f.id === mapperFileId) ?? null
    : null;

  const hasData = rawTransactions.length > 0;
  const storageBytes = storageBytesByDesk[deskMode];

  return (
    <div className="min-h-screen text-slate-100">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        statementCount={files.length}
        payeeCount={payees.length}
        alertCount={duplicateAlerts.length}
        hasData={hasData}
        onPrintReport={() => window.print()}
      />

      {/* Main Content Shell offset by 68px slim sidebar on md+ */}
      <div className="min-h-screen pb-20 md:pb-8 md:pl-[68px]">
        <TopBar
          activeView={activeView}
          deskMode={deskMode}
          onSwitchDesk={handleSwitchDesk}
          realTxnCount={desks.real.rawTransactions.length}
          demoTxnCount={desks.demo.rawTransactions.length}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          activeDateRange={activeDateRange}
          hasData={hasData}
          stats={kpiStats}
          duplicateAlerts={duplicateAlerts}
          recurringBills={recurringBills}
          profile={profile}
          onOpenRules={() => setActiveView('rules')}
          onInspectDuplicates={() => setActiveView('analytics')}
        />

        <main className="no-print mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6 lg:px-8">
          {/* Shared Compact Filter Bar (Ledger & Analytics) */}
          {hasData && (activeView === 'ledger' || activeView === 'analytics') && (
            <section className="glass-card flex flex-col gap-3 rounded-2xl p-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#c084fc]" />
                {(
                  [
                    { key: 'full-year', label: 'Full Year' },
                    { key: 'last-30', label: 'Last 30 Days' },
                    { key: 'this-quarter', label: 'This Quarter' },
                    { key: 'this-month', label: 'This Month' },
                  ] as { key: Exclude<DatePreset, 'custom'>; label: string }[]
                ).map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => handleSelectPreset(p.key)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                      datePreset === p.key
                        ? 'border-[#c084fc]/60 bg-[#a855f7]/25 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}

                <div className="flex items-center gap-1.5 text-xs">
                  <input
                    type="date"
                    value={activeDateRange.start}
                    onChange={(e) => handleCustomDateChange('start', e.target.value)}
                    aria-label="Start date"
                    className="font-money rounded-full border border-white/10 bg-[#171422] px-2.5 py-1 text-[11px] text-slate-200 outline-none focus:border-[#a855f7]"
                  />
                  <span className="text-slate-500">–</span>
                  <input
                    type="date"
                    value={activeDateRange.end}
                    onChange={(e) => handleCustomDateChange('end', e.target.value)}
                    aria-label="End date"
                    className="font-money rounded-full border border-white/10 bg-[#171422] px-2.5 py-1 text-[11px] text-slate-200 outline-none focus:border-[#a855f7]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 shrink-0 text-[#22d3ee]" />
                <button
                  type="button"
                  onClick={() => handleToggleAccountFilter('all')}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    selectedSources.length === 0
                      ? 'border-white/30 bg-white/15 text-white'
                      : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
                  }`}
                >
                  All Accounts
                </button>
                {AVAILABLE_ACCOUNT_FILTERS.map((src) => {
                  const active = selectedSources.includes(src);
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => handleToggleAccountFilter(src)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'border-[#22d3ee]/60 bg-cyan-500/20 text-cyan-100'
                          : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
                      }`}
                    >
                      {ACCOUNT_SOURCE_SHORT[src]}
                    </button>
                  );
                })}

                {activeView === 'ledger' && (
                  <select
                    value={selectedCategory}
                    onChange={(e) =>
                      setSelectedCategory(e.target.value as SpendingCategory | 'all')
                    }
                    aria-label="Filter by spending category"
                    className="rounded-full border border-white/10 bg-[#171422] px-3 py-1 text-[11px] font-semibold text-slate-200 outline-none focus:border-[#a855f7]"
                  >
                    <option value="all">All Categories</option>
                    {ALL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => setExcludeSelfTransfers((v) => !v)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                    excludeSelfTransfers
                      ? 'border-[#c084fc]/60 bg-[#a855f7]/25 text-purple-100'
                      : 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  {excludeSelfTransfers ? 'True Expense Mode' : 'Raw Totals'}
                </button>
              </div>
            </section>
          )}

          {/* VIEW 1: HOME */}
          {activeView === 'home' && (
            <div className="space-y-5">
              <HeroSection
                deskMode={deskMode}
                hasData={hasData}
                stats={kpiStats}
                transactions={dateAndSourceFiltered}
                activeDateRange={activeDateRange}
                excludeSelfTransfers={excludeSelfTransfers}
                onUploadClick={() => setActiveView('statements')}
                onOpenLinkPay={() => setActiveView('linkpay')}
                onSwitchToDemo={() => handleSwitchDesk('demo')}
              />

              <AccountSparklines
                cards={accountCards}
                selectedSources={selectedSources}
                onSelectSource={handleToggleAccountFilter}
              />

              <QuickPayeesRow
                payees={payees}
                onSelectPayee={(key) => setActivePayeeKey(key)}
                onViewAll={() => setActiveView('payees')}
                onQuickPay={() => setActiveView('linkpay')}
              />

              <BentoGrid
                monthlySeries={monthlySeries}
                stats={kpiStats}
                profile={profile}
                excludeSelfTransfers={excludeSelfTransfers}
                topMerchants={topMerchants}
                categorySummaries={categorySummaries}
                onToggleExcludeSelfTransfers={setExcludeSelfTransfers}
                onChangeProfile={handleChangeProfile}
                onSearchMerchant={(merchant) => {
                  setSearchQuery(merchant);
                  setActiveView('ledger');
                }}
              />
            </div>
          )}

          {/* VIEW 2: PAYEES */}
          {activeView === 'payees' && (
            <PayeesView
              payees={payees}
              onSelectPayee={(key) => setActivePayeeKey(key)}
              onQuickAddPayment={() => setActiveView('linkpay')}
            />
          )}

          {/* VIEW 3: LINK PAY */}
          {activeView === 'linkpay' && (
            <LinkPayView
              deskMode={deskMode}
              existingPayees={allPayees}
              prefill={linkPayPrefill}
              onClearPrefill={handleClearPrefill}
              onLogPayment={handleLogLinkedPayment}
              onOpenPayee={(name) => {
                const key = normalizePayeeName(name).toLowerCase();
                setActivePayeeKey(key);
              }}
            />
          )}

          {/* VIEW 4: STATEMENTS */}
          {activeView === 'statements' && (
            <div className="space-y-5">
              <UploadZone
                files={files}
                isParsing={isParsing}
                onFilesSelected={handleFilesSelected}
                onChangeFileSource={handleChangeFileSource}
                onRemoveFile={handleRemoveFile}
                onOpenMapper={(id) =>
                  setMapperQueue((prev) => [id, ...prev.filter((e) => e !== id)])
                }
                onLoadSampleData={() => handleSwitchDesk('demo')}
              />

              {hasData && (
                <DashboardKPIs
                  stats={kpiStats}
                  excludeSelfTransfers={excludeSelfTransfers}
                />
              )}
            </div>
          )}

          {/* VIEW 5: LEDGER */}
          {activeView === 'ledger' && (
            <div className="space-y-5">
              {!hasData ? (
                <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-16 text-center">
                  <Sparkles className="mb-3 h-7 w-7 text-[#c084fc]" />
                  <h2 className="text-base font-semibold text-white">
                    No transactions in {deskMode === 'real' ? 'Real Desk' : 'Demo Desk'}
                  </h2>
                  <p className="mt-1 max-w-sm text-xs text-slate-400">
                    Upload your real statements, record a quick payment via Link Pay, or switch
                    to the isolated Demo Desk to explore mock data.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveView('statements')}
                      className="glow-violet rounded-full bg-gradient-to-r from-[#a855f7] to-[#6366f1] px-4 py-2 text-xs font-bold text-white"
                    >
                      Upload Statements
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView('linkpay')}
                      className="rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Log Payment
                    </button>
                    {deskMode === 'real' && (
                      <button
                        type="button"
                        onClick={() => handleSwitchDesk('demo')}
                        className="rounded-full border border-purple-500/40 bg-purple-500/15 px-4 py-2 text-xs font-semibold text-purple-200"
                      >
                        Try Demo Desk
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <DashboardKPIs
                    stats={kpiStats}
                    excludeSelfTransfers={excludeSelfTransfers}
                  />
                  <TransactionTable
                    transactions={ledgerFiltered}
                    onToggleSelfTransfer={handleToggleSelfTransfer}
                    onResetOverride={handleResetOverride}
                    excludeSelfTransfers={excludeSelfTransfers}
                    onPrintReport={() => window.print()}
                  />
                </>
              )}
            </div>
          )}

          {/* VIEW 6: ANALYTICS */}
          {activeView === 'analytics' && (
            <AnalyticsView
              stats={kpiStats}
              cashflowMetrics={cashflowMetrics}
              monthlySeries={monthlySeries}
              categorySummaries={categorySummaries}
              accountBreakdown={accountBreakdown}
              recurringBills={recurringBills}
              duplicateAlerts={duplicateAlerts}
              excludeSelfTransfers={excludeSelfTransfers}
              onFilterCategoryInLedger={(cat) => {
                setSelectedCategory(cat);
                setActiveView('ledger');
              }}
              onExcludeDuplicateTxn={handleExcludeDuplicate}
              onPrintReport={() => window.print()}
            />
          )}

          {/* VIEW 7: RULES & STORAGE */}
          {activeView === 'rules' && (
            <div className="space-y-5">
              <SelfTransferConfig
                profile={profile}
                stats={kpiStats}
                onChangeProfile={handleChangeProfile}
                defaultOpen={true}
              />

              <section className="glass-card rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                      <Database className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Isolated Desk Storage (
                        {deskMode === 'real' ? 'Real Desk' : 'Demo Desk'})
                      </h3>
                      <p className="mt-0.5 max-w-xl text-xs text-slate-400">
                        {deskMode === 'real' ? (
                          <>
                            Real data is stored strictly under{' '}
                            <code className="text-emerald-300">finsweep_real_*</code> (~
                            {(storageBytes / 1024).toFixed(1)} KB used). Demo transactions can
                            never mix with your real statements.
                          </>
                        ) : (
                          <>
                            Sandbox data is stored strictly under{' '}
                            <code className="text-purple-300">finsweep_demo_*</code> (~
                            {(storageBytes / 1024).toFixed(1)} KB used). Resetting the sandbox
                            never affects your Real Desk.
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!hasData}
                      onClick={() =>
                        exportTransactionsToCsv(classifiedAll, `finsweep-${deskMode}-backup`)
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white transition hover:border-[#22d3ee]/50 disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5 text-[#22d3ee]" />
                      Export Backup CSV
                    </button>

                    {deskMode === 'demo' ? (
                      <button
                        type="button"
                        onClick={handleResetDemoSandbox}
                        className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/40 bg-purple-500/20 px-4 py-2 text-xs font-semibold text-purple-100 transition hover:bg-purple-500/35"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset Demo Sandbox
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!hasData && files.length === 0}
                        onClick={handleClearRealDesk}
                        className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Clear Real Desk Data
                      </button>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}

          <footer className="pt-2 text-center text-[11px] text-slate-500">
            <p className="inline-flex items-center gap-1.5">
              <Lock className="h-3 w-3 text-emerald-400/80" />
              100% Local Processing — Your statements never leave your browser.
            </p>
          </footer>
        </main>
      </div>

      {/* Payee Slide-Over Detail Drawer */}
      {activePayee && (
        <PayeeDrawer
          payee={activePayee}
          onClose={() => setActivePayeeKey(null)}
          onRecordPayment={(prefill) => {
            setActivePayeeKey(null);
            setLinkPayPrefill(prefill);
            setActiveView('linkpay');
          }}
        />
      )}

      {/* Printable Report */}
      <PrintReport
        activeDateRange={activeDateRange}
        excludeSelfTransfers={excludeSelfTransfers}
        stats={kpiStats}
        cashflowMetrics={cashflowMetrics}
        accountBreakdown={accountBreakdown}
        categorySummaries={categorySummaries}
        recurringBills={recurringBills}
        duplicateAlerts={duplicateAlerts}
      />

      {/* Column Mapper Modal */}
      {mapperStatement && mapperStatement.rawTable && (
        <ColumnMapperModal
          statement={mapperStatement}
          allSheets={sheetsByFileId[mapperStatement.id]}
          onApply={handleApplyMapping}
          onClose={advanceMapperQueue}
        />
      )}
    </div>
  );
}

export default App;
