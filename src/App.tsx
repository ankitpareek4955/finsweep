import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Database,
  Download,
  Filter,
  Lock,
  RotateCcw,
  Trash2,
  X,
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
  computeCashflowMetrics,
  computeCategoryBreakdown,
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
import {
  buildAutoCapturedRecords,
  drainPendingCaptures,
  isDuplicateCapturedPayment,
  parsePaymentNotification,
  subscribeToAutoCaptures,
  type AutoCapturedPayment,
} from './utils/autoCapture';
import { formatINR, getLocalTodayIso, shiftIsoDate } from './utils/formatters';
import {
  applyManualMapping,
  exportTransactionsToCsv,
  parseStatementFile,
} from './utils/parsers';
import { aggregatePayees, normalizePayeeName } from './utils/payeeAggregator';
import { buildSampleDataset } from './utils/sampleData';
import { AnalyticsView } from './components/AnalyticsView';
import { ColumnMapperModal } from './components/ColumnMapperModal';
import { DashboardHome } from './components/DashboardHome';
import { DashboardKPIs } from './components/DashboardKPIs';
import { LinkPayView, type NewLinkedPaymentInput } from './components/LinkPayView';
import { MobileShell } from './components/MobileShell';
import type { MobileTheme } from './components/MobileViews';
import { PayeeDrawer } from './components/PayeeDrawer';
import { PayeesView } from './components/PayeesView';
import { PrintReport } from './components/PrintReport';
import { SelfTransferConfig } from './components/SelfTransferConfig';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { TransactionTable } from './components/TransactionTable';
import { UploadZone } from './components/UploadZone';

const ACTIVE_DESK_KEY = 'finsweep_active_desk';
const MOBILE_THEME_KEY = 'finsweep_mobile_theme';
const DESK_STORAGE_KEYS: Record<DeskMode, { data: string; profile: string }> = {
  real: { data: 'finsweep_real_data_v1', profile: 'finsweep_real_profile_v1' },
  demo: { data: 'finsweep_demo_data_v1', profile: 'finsweep_demo_profile_v1' },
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
      return { ...fresh, profile: parseProfileJson(rawProfile, fresh.profile) };
    }

    const fallback = mode === 'demo' ? createFreshDemoDesk() : createEmptyRealDesk();
    if (!rawData) {
      return { ...fallback, profile: parseProfileJson(rawProfile, fallback.profile) };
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

function serializeDesk(mode: DeskMode, desk: DeskState): number {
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
    if (maxDate < shiftIsoDate(today, -30)) anchor = maxDate;
  }

  if (preset === 'last-30') return { start: shiftIsoDate(anchor, -29), end: anchor };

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
      return localStorage.getItem(ACTIVE_DESK_KEY) === 'demo' ? 'demo' : 'real';
    } catch {
      return 'real';
    }
  });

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
  const [mobileTheme, setMobileTheme] = useState<MobileTheme>(() => {
    try {
      return localStorage.getItem(MOBILE_THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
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
  const [autoToast, setAutoToast] = useState<{
    message: string;
    kind: 'success' | 'info' | 'warning';
  } | null>(null);
  const urlAutoLogHandledRef = useRef(false);
  const realTxnsRef = useRef<RawTransaction[]>(desks.real.rawTransactions);
  realTxnsRef.current = desks.real.rawTransactions;

  const showAutoToast = useCallback(
    (message: string, kind: 'success' | 'info' | 'warning' = 'success') => {
      setAutoToast({ message, kind });
      window.setTimeout(() => {
        setAutoToast((curr) => (curr?.message === message ? null : curr));
      }, 6000);
    },
    [],
  );

  /**
   * Commits an auto-captured payment strictly into Real Desk with ±2-minute deduplication.
   */
  const ingestAutoCapturedPayment = useCallback(
    (payment: AutoCapturedPayment, switchToReal = false): boolean => {
      if (isDuplicateCapturedPayment(realTxnsRef.current, payment)) {
        showAutoToast(
          `Duplicate skipped: ${formatINR(payment.amount, false)} (${payment.payee}) within 2 min`,
          'info',
        );
        return false;
      }

      setDesks((prev) => {
        const real = prev.real;
        if (isDuplicateCapturedPayment(real.rawTransactions, payment)) {
          return prev;
        }
        const { transaction, nextFiles } = buildAutoCapturedRecords(
          payment,
          real.files,
        );
        realTxnsRef.current = [transaction, ...real.rawTransactions];
        return {
          ...prev,
          real: {
            ...real,
            files: nextFiles,
            rawTransactions: [transaction, ...real.rawTransactions],
          },
        };
      });

      if (switchToReal) setDeskMode('real');
      const dirWord = payment.type === 'credit' ? 'from' : 'to';
      showAutoToast(
        `Auto-logged ${formatINR(payment.amount, false)} ${dirWord} ${payment.payee}`,
        'success',
      );
      return true;
    },
    [showAutoToast],
  );

  // ?autoLog= / ?sms= URL Receiver (for MacroDroid / Tasker / Shortcuts)
  useEffect(() => {
    if (urlAutoLogHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const rawParam = params.get('autoLog') ?? params.get('sms');
    if (!rawParam) return;
    urlAutoLogHandledRef.current = true;

    const sourcePkg = params.get('source') ?? params.get('pkg') ?? '';
    let decoded = rawParam;
    try {
      // Handle occasional double-encoded MacroDroid strings gracefully
      if (/%[0-9A-Fa-f]{2}/.test(decoded)) {
        decoded = decodeURIComponent(decoded);
      }
    } catch {
      decoded = rawParam;
    }

    const parsed = parsePaymentNotification(decoded, sourcePkg);
    if (parsed) {
      ingestAutoCapturedPayment(parsed, true);
    } else {
      showAutoToast('Could not parse payment amount/verb from ?autoLog= text.', 'warning');
    }

    // Clean query params without reloading
    params.delete('autoLog');
    params.delete('sms');
    params.delete('source');
    params.delete('pkg');
    const remaining = params.toString();
    const cleanUrl = `${window.location.pathname}${remaining ? `?${remaining}` : ''}${window.location.hash}`;
    window.history.replaceState({}, document.title, cleanUrl);
  }, [ingestAutoCapturedPayment, showAutoToast]);

  // Capacitor Android native NotificationListenerService bridge (no-op in browser)
  useEffect(() => {
    let cleanup: () => void = () => {};
    let active = true;

    drainPendingCaptures().then((pending) => {
      if (!active || pending.length === 0) return;
      for (const payment of pending) {
        ingestAutoCapturedPayment(payment, false);
      }
    });

    subscribeToAutoCaptures((payment) => {
      if (!active) return;
      ingestAutoCapturedPayment(payment, false);
    }).then((unsub) => {
      if (active) {
        cleanup = unsub;
      } else {
        unsub();
      }
    });

    return () => {
      active = false;
      cleanup();
    };
  }, [ingestAutoCapturedPayment]);

  const activeDesk = desks[deskMode];
  const { files, rawTransactions, manualOverrides, profile } = activeDesk;
  const sheetsByFileId = sheetsByDesk[deskMode];
  const mapperFileId = mapperQueue[0] ?? null;

  useEffect(() => {
    document.documentElement.dataset.mobileTheme = mobileTheme;
    try {
      localStorage.setItem(MOBILE_THEME_KEY, mobileTheme);
    } catch {
      // ignore
    }
  }, [mobileTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_DESK_KEY, deskMode);
    } catch {
      // ignore
    }
  }, [deskMode]);

  useEffect(() => {
    try {
      const bytes = serializeDesk('real', desks.real);
      setStorageBytesByDesk((prev) => (prev.real === bytes ? prev : { ...prev, real: bytes }));
    } catch {
      // ignore
    }
  }, [desks.real]);

  useEffect(() => {
    try {
      const bytes = serializeDesk('demo', desks.demo);
      setStorageBytesByDesk((prev) => (prev.demo === bytes ? prev : { ...prev, demo: bytes }));
    } catch {
      // ignore
    }
  }, [desks.demo]);

  const updateActiveDesk = useCallback(
    (updater: (curr: DeskState) => DeskState) => {
      setDesks((prev) => ({ ...prev, [deskMode]: updater(prev[deskMode]) }));
    },
    [deskMode],
  );

  const resetFilters = () => {
    setSelectedSources([]);
    setSelectedCategory('all');
    setSearchQuery('');
    setDatePreset('full-year');
    setCustomStart('');
    setCustomEnd('');
    setExcludeSelfTransfers(true);
  };

  const handleSwitchDesk = (nextMode: DeskMode) => {
    if (nextMode === deskMode) return;
    setDeskMode(nextMode);
    resetFilters();
    setActivePayeeKey(null);
    setMapperQueue([]);
    setLinkPayPrefill(null);
  };

  const activeDateRange = useMemo(() => {
    if (datePreset === 'custom') return { start: customStart, end: customEnd };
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
      if (selectedSources.length > 0 && !selectedSources.includes(txn.source)) return false;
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

  // Handlers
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
      const next = { ...prev[deskMode] };
      delete next[fileId];
      return { ...prev, [deskMode]: next };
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

  const handleLogLinkedPayment = (payment: NewLinkedPaymentInput) => {
    const virtualFileId = `linked-pay-${payment.source}`;
    const virtualFileName = `Linked Payments (${ACCOUNT_SOURCE_LABELS[payment.source]})`;
    const prefix = payment.type === 'credit' ? 'UPI/CR' : 'UPI/DR';
    const descParts = [prefix, payment.payeeName];
    if (payment.upiId) descParts.push(payment.upiId);
    if (payment.note && payment.note !== payment.payeeName) descParts.push(payment.note);

    const newTxn: RawTransaction = {
      id: `lp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fileId: virtualFileId,
      fileName: virtualFileName,
      source: payment.source,
      date: payment.date,
      description: descParts.join('/'),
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

  const handleResetDemoSandbox = () => {
    setDesks((prev) => ({ ...prev, demo: createFreshDemoDesk() }));
    setSheetsByDesk((prev) => ({ ...prev, demo: {} }));
    setActivePayeeKey(null);
    resetFilters();
  };

  const handleClearRealDesk = () => {
    setDesks((prev) => ({ ...prev, real: createEmptyRealDesk() }));
    setSheetsByDesk((prev) => ({ ...prev, real: {} }));
    setActivePayeeKey(null);
    resetFilters();
    setMapperQueue([]);
  };

  const handleSelectSingleAccount = (src: AccountSource | 'all') => {
    setSelectedSources(src === 'all' ? [] : [src]);
  };

  const handleToggleAccountPill = (source: AccountSource | 'all') => {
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
    <div className="min-h-screen md:bg-[#0B0B0C] md:text-white">
      {/* Native Groww-Inspired Mobile Shell (< md, locked max-w-md, zero horizontal overflow) */}
      <MobileShell
        mobileTheme={mobileTheme}
        onToggleMobileTheme={() =>
          setMobileTheme((t) => (t === 'light' ? 'dark' : 'light'))
        }
        activeView={activeView}
        onSelectView={setActiveView}
        deskMode={deskMode}
        onSwitchDesk={handleSwitchDesk}
        hasData={hasData}
        files={files}
        isParsing={isParsing}
        stats={kpiStats}
        monthlySeries={monthlySeries}
        categorySummaries={categorySummaries}
        cashflowMetrics={cashflowMetrics}
        recurringBills={recurringBills}
        duplicateAlerts={duplicateAlerts}
        transactions={dateAndSourceFiltered}
        classifiedAll={classifiedAll}
        payees={payees}
        allPayees={allPayees}
        selectedSources={selectedSources}
        onSelectAccount={handleSelectSingleAccount}
        excludeSelfTransfers={excludeSelfTransfers}
        onToggleExcludeSelfTransfers={setExcludeSelfTransfers}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        profile={profile}
        storageBytes={storageBytes}
        linkPayPrefill={linkPayPrefill}
        onClearPrefill={handleClearPrefill}
        onSelectPayee={(key) => setActivePayeeKey(key)}
        onOpenPayeeByName={(name) =>
          setActivePayeeKey(normalizePayeeName(name).toLowerCase())
        }
        onQuickPayTo={(prefill) => {
          setLinkPayPrefill(prefill);
          setActiveView('linkpay');
        }}
        onLogPayment={handleLogLinkedPayment}
        onFilesSelected={handleFilesSelected}
        onChangeFileSource={handleChangeFileSource}
        onRemoveFile={handleRemoveFile}
        onOpenMapper={(id) =>
          setMapperQueue((prev) => [id, ...prev.filter((e) => e !== id)])
        }
        onToggleRowTransfer={handleToggleSelfTransfer}
        onExcludeDuplicate={handleExcludeDuplicate}
        onChangeProfile={handleChangeProfile}
        onResetDemo={handleResetDemoSandbox}
        onClearReal={handleClearRealDesk}
        onPrintReport={() => window.print()}
        autoToast={autoToast}
        onDismissToast={() => setAutoToast(null)}
      />

      {/* Desktop Ultra-Matte Black Dashboard (md+) */}
      <div className="hidden min-h-screen bg-[#0B0B0C] text-white md:block">
      <TopBar
        activeView={activeView}
        deskMode={deskMode}
        onSwitchDesk={handleSwitchDesk}
        onOpenLinkPay={() => setActiveView('linkpay')}
        onGoHome={() => setActiveView('home')}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        hasData={hasData}
        stats={kpiStats}
        duplicateAlerts={duplicateAlerts}
        recurringBills={recurringBills}
        profile={profile}
        onOpenRules={() => setActiveView('rules')}
        onInspectDuplicates={() => setActiveView('analytics')}
      />

      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        onQuickAdd={() => setActiveView('linkpay')}
        statementCount={files.length}
        payeeCount={payees.length}
        alertCount={duplicateAlerts.length}
      />

      <main className="no-print mx-auto max-w-[1460px] px-4 py-6 pb-24 sm:px-6 md:pb-10 md:pl-[96px] lg:pr-8">
        {/* Global Auto-Capture Toast */}
        {autoToast && (
          <div
            role="status"
            className={`mb-5 flex items-center justify-between gap-3 rounded-2xl border px-5 py-3 text-xs font-semibold ${
              autoToast.kind === 'success'
                ? 'border-[#A3F055]/45 bg-[#141416] text-[#A3F055]'
                : autoToast.kind === 'warning'
                  ? 'border-[#FF9F2E]/45 bg-[#141416] text-[#FF9F2E]'
                  : 'border-[#3A3A42] bg-[#141416] text-white'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{autoToast.message}</span>
            </span>
            <button
              type="button"
              onClick={() => setAutoToast(null)}
              className="rounded-full p-1 text-[#8E8E93] hover:text-white"
              aria-label="Dismiss toast"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {/* Sub-view filter bar for Ledger & Analytics */}
        {hasData && (activeView === 'ledger' || activeView === 'analytics') && (
          <section className="matte-card mb-5 flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#A3F055]" />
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
                      ? 'border-white bg-white text-[#0B0B0C]'
                      : 'border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] hover:text-white'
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
                  className="font-money rounded-full border border-[#26262A] bg-[#0B0B0C] px-2.5 py-1 text-[11px] text-white outline-none focus:border-[#A3F055]"
                />
                <span className="text-[#8E8E93]">–</span>
                <input
                  type="date"
                  value={activeDateRange.end}
                  onChange={(e) => handleCustomDateChange('end', e.target.value)}
                  aria-label="End date"
                  className="font-money rounded-full border border-[#26262A] bg-[#0B0B0C] px-2.5 py-1 text-[11px] text-white outline-none focus:border-[#A3F055]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 shrink-0 text-[#FF9F2E]" />
              <button
                type="button"
                onClick={() => handleToggleAccountPill('all')}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  selectedSources.length === 0
                    ? 'border-white bg-white text-[#0B0B0C]'
                    : 'border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] hover:text-white'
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
                    onClick={() => handleToggleAccountPill(src)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'border-[#A3F055] bg-[#A3F055] text-[#0B0B0C]'
                        : 'border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] hover:text-white'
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
                  aria-label="Filter category"
                  className="matte-pill rounded-full px-3 py-1 text-[11px] font-semibold text-white outline-none focus:border-[#A3F055]"
                >
                  <option value="all" className="bg-[#141416]">
                    All Categories
                  </option>
                  {ALL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-[#141416]">
                      {cat}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => setExcludeSelfTransfers((v) => !v)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  excludeSelfTransfers
                    ? 'bg-[#A3F055] text-[#0B0B0C]'
                    : 'bg-[#FF9F2E] text-[#0B0B0C]'
                }`}
              >
                {excludeSelfTransfers ? 'True Expense Mode' : 'Raw Totals'}
              </button>
            </div>
          </section>
        )}

        {/* HOME — Exact Nixtio Matte Minimalist Dashboard */}
        {activeView === 'home' && (
          <DashboardHome
            deskMode={deskMode}
            hasData={hasData}
            stats={kpiStats}
            transactions={dateAndSourceFiltered}
            allDeskTransactions={classifiedAll}
            monthlySeries={monthlySeries}
            accountBreakdown={accountBreakdown}
            payees={payees}
            activeDateRange={activeDateRange}
            datePreset={datePreset}
            selectedSources={selectedSources}
            excludeSelfTransfers={excludeSelfTransfers}
            onSelectDatePreset={handleSelectPreset}
            onSelectAccount={handleSelectSingleAccount}
            onToggleExcludeSelfTransfers={setExcludeSelfTransfers}
            onResetFilters={resetFilters}
            onSelectPayee={(key) => setActivePayeeKey(key)}
            onOpenStatements={() => setActiveView('statements')}
            onOpenLinkPay={() => setActiveView('linkpay')}
            onSwitchToDemo={() => handleSwitchDesk('demo')}
          />
        )}

        {/* PAYEES */}
        {activeView === 'payees' && (
          <PayeesView
            payees={payees}
            onSelectPayee={(key) => setActivePayeeKey(key)}
            onQuickAddPayment={() => setActiveView('linkpay')}
          />
        )}

        {/* LINK PAY */}
        {activeView === 'linkpay' && (
          <LinkPayView
            deskMode={deskMode}
            existingPayees={allPayees}
            prefill={linkPayPrefill}
            onClearPrefill={handleClearPrefill}
            onLogPayment={handleLogLinkedPayment}
            onOpenPayee={(name) => setActivePayeeKey(normalizePayeeName(name).toLowerCase())}
          />
        )}

        {/* STATEMENTS */}
        {activeView === 'statements' && (
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-3xl text-white">STATEMENTS</h1>
              <p className="text-xs text-[#8E8E93]">
                Importing strictly into {deskMode === 'real' ? 'REAL DESK' : 'DEMO DESK'}
              </p>
            </div>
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

        {/* LEDGER */}
        {activeView === 'ledger' && (
          <div className="space-y-5">
            {!hasData ? (
              <div className="matte-card flex flex-col items-center justify-center px-6 py-16 text-center">
                <h2 className="font-display text-xl text-white">
                  NO TRANSACTIONS IN {deskMode === 'real' ? 'REAL DESK' : 'DEMO DESK'}
                </h2>
                <p className="mt-1 max-w-sm text-xs text-[#8E8E93]">
                  Upload CSV/XLSX/PDF statements, log a payment via Link Pay, or switch to
                  Demo Desk.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveView('statements')}
                    className="rounded-full bg-[#A3F055] px-5 py-2 text-xs font-bold text-[#0B0B0C]"
                  >
                    Upload Statements
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('linkpay')}
                    className="rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-5 py-2 text-xs font-semibold text-white"
                  >
                    Link Payment
                  </button>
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

        {/* ANALYTICS */}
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

        {/* RULES & STORAGE */}
        {activeView === 'rules' && (
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-3xl text-white">RULES &amp; STORAGE</h1>
              <p className="text-xs text-[#8E8E93]">
                Isolated deduplication &amp; local persistence settings for{' '}
                {deskMode === 'real' ? 'Real Desk' : 'Demo Desk'}
              </p>
            </div>

            <SelfTransferConfig
              profile={profile}
              stats={kpiStats}
              onChangeProfile={handleChangeProfile}
              defaultOpen={true}
            />

            <section className="matte-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0B0B0C]">
                    <Database className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg text-white">
                      {deskMode === 'real'
                        ? 'REAL DESK STORAGE (finsweep_real_*)'
                        : 'DEMO DESK STORAGE (finsweep_demo_*)'}
                    </h3>
                    <p className="mt-0.5 max-w-xl text-xs text-[#8E8E93]">
                      Currently using{' '}
                      <strong className="font-money text-white">
                        {(storageBytes / 1024).toFixed(1)} KB
                      </strong>{' '}
                      inside browser localStorage. Real and Demo desks never mix.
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
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-4 py-2 text-xs font-semibold text-white hover:border-white disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Backup CSV
                  </button>

                  {deskMode === 'demo' ? (
                    <button
                      type="button"
                      onClick={handleResetDemoSandbox}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FF9F2E] px-4 py-2 text-xs font-bold text-[#0B0B0C]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Demo Sandbox
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!hasData && files.length === 0}
                      onClick={handleClearRealDesk}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FF9F2E] px-4 py-2 text-xs font-bold text-[#0B0B0C] disabled:opacity-40"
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

        <footer className="pt-8 text-center text-[11px] text-[#5C5C64]">
          <p className="inline-flex items-center gap-1.5">
            <Lock className="h-3 w-3 text-[#A3F055]" />
            100% Local Processing — Your statements never leave your browser.
          </p>
        </footer>
      </main>
      </div>

      {activePayee && (
        <PayeeDrawer
          payee={activePayee}
          mobileTheme={mobileTheme}
          onClose={() => setActivePayeeKey(null)}
          onRecordPayment={(prefill) => {
            setActivePayeeKey(null);
            setLinkPayPrefill(prefill);
            setActiveView('linkpay');
          }}
        />
      )}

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
