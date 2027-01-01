import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Filter,
  Lock,
  Moon,
  Search,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACCOUNT_SOURCE_SHORT,
  type AccountSource,
  type ClassifiedTransaction,
  type ColumnMapping,
  type DatePreset,
  type ManualOverrideValue,
  type RawTableData,
  type RawTransaction,
  type SelfTransferProfile,
  type StatementFile,
} from './types';
import {
  DEFAULT_PROFILE,
  classifyTransactions,
  computeAccountBreakdown,
  computeDashboardKPIs,
  computeMonthlySeries,
} from './utils/deduplicator';
import { getLocalTodayIso, shiftIsoDate } from './utils/formatters';
import { applyManualMapping, parseStatementFile } from './utils/parsers';
import { buildSampleDataset } from './utils/sampleData';
import { ColumnMapperModal } from './components/ColumnMapperModal';
import { DashboardKPIs } from './components/DashboardKPIs';
import { SelfTransferConfig } from './components/SelfTransferConfig';
import { TransactionTable } from './components/TransactionTable';
import { UploadZone } from './components/UploadZone';

const PROFILE_STORAGE_KEY = 'finsweep.profile.v1';
const THEME_STORAGE_KEY = 'finsweep.theme.v1';

const AVAILABLE_ACCOUNT_FILTERS: AccountSource[] = ['bank', 'phonepe', 'slice', 'other'];

function loadSavedProfile(): SelfTransferProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<SelfTransferProfile>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      phones: Array.isArray(parsed.phones) ? parsed.phones.map(String) : [],
      upiIds: Array.isArray(parsed.upiIds) ? parsed.upiIds.map(String) : [],
      keywords: Array.isArray(parsed.keywords)
        ? parsed.keywords.map(String)
        : [...DEFAULT_PROFILE.keywords],
      mirrorWindowDays:
        typeof parsed.mirrorWindowDays === 'number' &&
        Number.isFinite(parsed.mirrorWindowDays)
          ? parsed.mirrorWindowDays
          : 2,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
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

  // Anchor relative presets to today when data overlaps today/recent range,
  // otherwise anchor to the latest transaction date so historical statements still work cleanly.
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
    const start = `${yearStr}-${monthStr}-01`;
    return { start, end: anchor };
  }

  // this-quarter
  const quarterStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
  const start = `${year}-${String(quarterStartMonth).padStart(2, '0')}-01`;
  return { start, end: anchor };
}

export function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [files, setFiles] = useState<StatementFile[]>([]);
  const [sheetsByFileId, setSheetsByFileId] = useState<
    Record<string, { sheetNames: string[]; tables: Record<number, RawTableData> }>
  >({});
  const [rawTransactions, setRawTransactions] = useState<RawTransaction[]>([]);
  const [isParsing, setIsParsing] = useState(false);

  const [profile, setProfile] = useState<SelfTransferProfile>(loadSavedProfile);
  const [manualOverrides, setManualOverrides] = useState<
    Record<string, ManualOverrideValue>
  >({});
  const [excludeSelfTransfers, setExcludeSelfTransfers] = useState(true);

  const [datePreset, setDatePreset] = useState<DatePreset>('full-year');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [selectedSources, setSelectedSources] = useState<AccountSource[]>([]); // empty = All Accounts
  const [searchQuery, setSearchQuery] = useState('');

  const [mapperQueue, setMapperQueue] = useState<string[]>([]);
  const mapperFileId = mapperQueue[0] ?? null;

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage quota errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore storage quota errors
    }
  }, [profile]);

  // Compute effective start & end dates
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

  // Run self-transfer deduplication across ALL loaded transactions so mirror matches
  // across statements work even when inspecting a single account filter or narrow date window!
  const classifiedAll = useMemo(() => {
    return classifyTransactions(rawTransactions, profile, manualOverrides);
  }, [rawTransactions, profile, manualOverrides]);

  // Apply date range, account filter, and search query
  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const { start, end } = activeDateRange;

    return classifiedAll.filter((txn) => {
      if (start && txn.date < start) return false;
      if (end && txn.date > end) return false;
      if (selectedSources.length > 0 && !selectedSources.includes(txn.source)) {
        return false;
      }
      if (q) {
        const haystack =
          `${txn.description} ${txn.fileName} ${ACCOUNT_SOURCE_SHORT[txn.source]} ${txn.matchReasons.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [classifiedAll, activeDateRange, selectedSources, searchQuery]);

  const kpiStats = useMemo(
    () => computeDashboardKPIs(filteredTransactions, excludeSelfTransfers),
    [filteredTransactions, excludeSelfTransfers],
  );

  const monthlySeries = useMemo(
    () => computeMonthlySeries(filteredTransactions, excludeSelfTransfers),
    [filteredTransactions, excludeSelfTransfers],
  );

  const accountBreakdown = useMemo(
    () => computeAccountBreakdown(filteredTransactions, files, excludeSelfTransfers),
    [filteredTransactions, files, excludeSelfTransfers],
  );

  // Handlers
  const handleFilesSelected = async (
    selectedFiles: File[],
    overrideSource?: AccountSource,
  ) => {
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
        if (r.allSheetsData) {
          newSheets[r.statement.id] = r.allSheetsData;
        }
        if (r.statement.status === 'needs-mapping' && r.statement.rawTable) {
          needMappingIds.push(r.statement.id);
        }
      }

      setFiles((prev) => [...prev, ...newStatements]);
      setRawTransactions((prev) => [...prev, ...newTxns]);
      if (Object.keys(newSheets).length > 0) {
        setSheetsByFileId((prev) => ({ ...prev, ...newSheets }));
      }
      if (needMappingIds.length > 0) {
        setMapperQueue((prev) => {
          const existing = new Set(prev);
          const additions = needMappingIds.filter((id) => !existing.has(id));
          return [...prev, ...additions];
        });
      }

      if (datePreset !== 'custom') {
        const merged = [...rawTransactions, ...newTxns];
        const nextRange = computePresetDates(datePreset, merged);
        setCustomStart(nextRange.start);
        setCustomEnd(nextRange.end);
      }
    } finally {
      setIsParsing(false);
    }
  };

  const handleChangeFileSource = (fileId: string, source: AccountSource) => {
    setFiles((prev) => prev.map((f) => (f.id === fileId ? { ...f, source } : f)));
    setRawTransactions((prev) =>
      prev.map((t) => (t.fileId === fileId ? { ...t, source } : t)),
    );
  };

  const handleRemoveFile = (fileId: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
    setRawTransactions((prev) => prev.filter((t) => t.fileId !== fileId));
    setSheetsByFileId((prev) => {
      const next = { ...prev };
      delete next[fileId];
      return next;
    });
    setMapperQueue((prev) => prev.filter((id) => id !== fileId));
  };

  const advanceMapperQueue = () => {
    setMapperQueue((prev) => prev.slice(1));
  };

  const handleApplyMapping = (table: RawTableData, mapping: ColumnMapping) => {
    if (!mapperFileId) return;
    const stmt = files.find((f) => f.id === mapperFileId);
    if (!stmt) return;

    const { statement: updatedStmt, transactions: updatedTxns } = applyManualMapping(
      stmt,
      table,
      mapping,
    );

    setFiles((prev) => prev.map((f) => (f.id === mapperFileId ? updatedStmt : f)));
    setRawTransactions((prev) => [
      ...prev.filter((t) => t.fileId !== mapperFileId),
      ...updatedTxns,
    ]);
    advanceMapperQueue();
  };

  const handleLoadSampleData = () => {
    const sample = buildSampleDataset();
    setFiles(sample.files);
    setRawTransactions(sample.transactions);
    setSheetsByFileId({});
    setManualOverrides({});
    setProfile((prev) => {
      // Populate demo identity if user hasn't configured their own yet, while keeping custom keywords merged
      const mergedKeywords = Array.from(
        new Set([...sample.profile.keywords, ...prev.keywords]),
      );
      return {
        name: prev.name.trim() ? prev.name : sample.profile.name,
        phones: prev.phones.length > 0 ? prev.phones : sample.profile.phones,
        upiIds: prev.upiIds.length > 0 ? prev.upiIds : sample.profile.upiIds,
        keywords: mergedKeywords,
        mirrorWindowDays: prev.mirrorWindowDays,
      };
    });
    setSelectedSources([]);
    setSearchQuery('');
    setExcludeSelfTransfers(true);
    setDatePreset('full-year');
    const range = computePresetDates('full-year', sample.transactions);
    setCustomStart(range.start);
    setCustomEnd(range.end);
  };

  const handleClearAll = () => {
    setFiles([]);
    setRawTransactions([]);
    setSheetsByFileId({});
    setManualOverrides({});
    setSelectedSources([]);
    setSearchQuery('');
    setMapperQueue([]);
  };

  const handleToggleAccountFilter = (source: AccountSource | 'all') => {
    if (source === 'all') {
      setSelectedSources([]);
      return;
    }
    setSelectedSources((prev) => {
      if (prev.includes(source)) {
        return prev.filter((s) => s !== source);
      }
      return [...prev, source];
    });
  };

  const handleToggleSelfTransfer = (txn: ClassifiedTransaction) => {
    const nextOverride: ManualOverrideValue =
      txn.status === 'self-transfer' ? 'include' : 'self-transfer';
    setManualOverrides((prev) => ({
      ...prev,
      [txn.id]: nextOverride,
    }));
  };

  const handleResetOverride = (txnId: string) => {
    setManualOverrides((prev) => {
      const next = { ...prev };
      delete next[txnId];
      return next;
    });
  };

  const mapperStatement = mapperFileId
    ? files.find((f) => f.id === mapperFileId) ?? null
    : null;

  const hasData = rawTransactions.length > 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-[#090d16] dark:text-slate-100">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#090d16]/85">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 7h12" />
                <path d="M13 4l3 3-3 3" />
                <path d="M20 17H8" />
                <path d="M11 14l-3 3 3 3" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  FinSweep
                </h1>
                <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 md:inline-flex md:items-center md:gap-1 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <Lock className="h-2.5 w-2.5" />
                  100% Local Processing — Your statements never leave your browser.
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Indian Bank, PhonePe &amp; Slice expense analyzer with self-transfer deduplication
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSampleData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-800/70 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/70"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Load Sample Data</span>
              <span className="sm:hidden">Sample</span>
            </button>

            {files.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-rose-900 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                title="Clear all uploaded statements"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile privacy badge */}
        <div className="border-t border-emerald-200/60 bg-emerald-50/70 px-4 py-1.5 text-center md:hidden dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
            <Lock className="h-2.5 w-2.5 shrink-0" />
            100% Local Processing — Your statements never leave your browser.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
        {/* Upload Dropzone */}
        <UploadZone
          files={files}
          isParsing={isParsing}
          onFilesSelected={handleFilesSelected}
          onChangeFileSource={handleChangeFileSource}
          onRemoveFile={handleRemoveFile}
          onOpenMapper={(id) =>
            setMapperQueue((prev) => [id, ...prev.filter((existing) => existing !== id)])
          }
          onLoadSampleData={handleLoadSampleData}
        />

        {/* Self-Transfer Profile Config */}
        <SelfTransferConfig
          profile={profile}
          stats={kpiStats}
          onChangeProfile={setProfile}
          defaultOpen={!hasData}
        />

        {/* Filter & Mode Toolbar */}
        {hasData && (
          <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900/70">
            {/* Row 1: Expense Mode Toggle + Search */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Segmented mode toggle */}
              <div
                className="inline-flex w-full flex-col gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 sm:w-auto sm:flex-row dark:border-slate-700/80 dark:bg-slate-950"
                role="group"
                aria-label="Self-transfer calculation mode"
              >
                <button
                  type="button"
                  onClick={() => setExcludeSelfTransfers(true)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    excludeSelfTransfers
                      ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-800 dark:text-indigo-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  Exclude Self-Transfers (True Expense Mode)
                </button>
                <button
                  type="button"
                  onClick={() => setExcludeSelfTransfers(false)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    !excludeSelfTransfers
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  Raw Statement Totals
                </button>
              </div>

              {/* Search */}
              <div className="relative w-full lg:w-80">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search merchant, narration, UPI…"
                  aria-label="Search transactions"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-8 pl-9 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Row 2: Date Presets + Custom Picker + Account Filter Pills */}
            <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 xl:flex-row xl:items-center xl:justify-between dark:border-slate-800/80">
              {/* Date controls */}
              <div className="flex flex-wrap items-center gap-2">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <div className="flex flex-wrap items-center gap-1">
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
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        datePreset === p.key
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500/80 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  <input
                    type="date"
                    value={activeDateRange.start}
                    onChange={(e) => handleCustomDateChange('start', e.target.value)}
                    aria-label="Start date"
                    className="font-money rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  />
                  <span className="text-slate-400">to</span>
                  <input
                    type="date"
                    value={activeDateRange.end}
                    onChange={(e) => handleCustomDateChange('end', e.target.value)}
                    aria-label="End date"
                    className="font-money rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  />
                </div>
              </div>

              {/* Account Multi-select Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <button
                  type="button"
                  onClick={() => handleToggleAccountFilter('all')}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    selectedSources.length === 0
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  All Accounts
                </button>
                {AVAILABLE_ACCOUNT_FILTERS.filter(
                  (src) =>
                    src !== 'other' ||
                    files.some((f) => f.source === 'other') ||
                    selectedSources.includes('other'),
                ).map((src) => {
                  const active = selectedSources.includes(src);
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => handleToggleAccountFilter(src)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {ACCOUNT_SOURCE_SHORT[src]}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Executive Dashboard KPIs + Charts + Ledger */}
        {hasData && (
          <>
            <DashboardKPIs
              stats={kpiStats}
              monthlySeries={monthlySeries}
              accountBreakdown={accountBreakdown}
              excludeSelfTransfers={excludeSelfTransfers}
              isDark={isDark}
            />

            <TransactionTable
              transactions={filteredTransactions}
              onToggleSelfTransfer={handleToggleSelfTransfer}
              onResetOverride={handleResetOverride}
              excludeSelfTransfers={excludeSelfTransfers}
            />
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-8 border-t border-slate-200/70 py-5 text-center text-[11px] text-slate-400 dark:border-slate-800/70 dark:text-slate-500">
        <p className="inline-flex items-center gap-1.5">
          <Lock className="h-3 w-3" />
          FinSweep runs 100% client-side using SheetJS &amp; PDF.js — zero uploads, zero tracking, zero external servers.
        </p>
      </footer>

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
