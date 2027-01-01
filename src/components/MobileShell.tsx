import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  Home,
  Moon,
  ReceiptText,
  Search,
  Sun,
  UploadCloud,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ACCOUNT_SOURCE_SHORT,
  type AccountSource,
  type AppView,
  type CashflowMetrics,
  type CategorySummary,
  type ClassifiedTransaction,
  type DashboardKPIStats,
  type DeskMode,
  type DuplicateAlert,
  type MonthlyChartDatum,
  type PayeeSummary,
  type QuickPayPrefill,
  type RecurringBill,
  type SelfTransferProfile,
  type StatementFile,
} from '../types';
import {
  formatDisplayDate,
  formatINR,
  formatINRCompact,
} from '../utils/formatters';
import { exportTransactionsToCsv } from '../utils/parsers';
import type { NewLinkedPaymentInput } from './LinkPayView';
import {
  MobileAnalyticsTab,
  MobileLedgerTab,
  MobileLinkPayTab,
  MobilePayeeRow,
  MobilePayeesTab,
  MobileRulesTab,
  MobileStatementsTab,
  getMobilePalette,
  type MobileTheme,
} from './MobileViews';

interface MobileShellProps {
  mobileTheme: MobileTheme;
  onToggleMobileTheme: () => void;
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  deskMode: DeskMode;
  onSwitchDesk: (mode: DeskMode) => void;
  hasData: boolean;
  files: StatementFile[];
  isParsing: boolean;
  stats: DashboardKPIStats;
  monthlySeries: MonthlyChartDatum[];
  categorySummaries: CategorySummary[];
  cashflowMetrics: CashflowMetrics;
  recurringBills: RecurringBill[];
  duplicateAlerts: DuplicateAlert[];
  transactions: ClassifiedTransaction[];
  classifiedAll: ClassifiedTransaction[];
  payees: PayeeSummary[];
  allPayees: PayeeSummary[];
  selectedSources: AccountSource[];
  onSelectAccount: (src: AccountSource | 'all') => void;
  excludeSelfTransfers: boolean;
  onToggleExcludeSelfTransfers: (next: boolean) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  profile: SelfTransferProfile;
  storageBytes: number;
  linkPayPrefill: QuickPayPrefill | null;
  onClearPrefill: () => void;
  onSelectPayee: (key: string) => void;
  onOpenPayeeByName: (name: string) => void;
  onQuickPayTo: (prefill: QuickPayPrefill) => void;
  onLogPayment: (p: NewLinkedPaymentInput) => void;
  onFilesSelected: (files: File[], overrideSource?: AccountSource) => void;
  onChangeFileSource: (fileId: string, source: AccountSource) => void;
  onRemoveFile: (fileId: string) => void;
  onOpenMapper: (fileId: string) => void;
  onToggleRowTransfer: (txn: ClassifiedTransaction) => void;
  onExcludeDuplicate: (txnId: string) => void;
  onChangeProfile: (next: SelfTransferProfile) => void;
  onResetDemo: () => void;
  onClearReal: () => void;
  onPrintReport: () => void;
  autoToast: { message: string; kind: 'success' | 'info' | 'warning' } | null;
  onDismissToast: () => void;
}

const UNDERLINE_TABS: { id: AppView; label: string }[] = [
  { id: 'home', label: 'Overview' },
  { id: 'payees', label: 'Payees' },
  { id: 'statements', label: 'Statements' },
  { id: 'ledger', label: 'Ledger' },
  { id: 'analytics', label: 'Analytics' },
];

const BOTTOM_TABS: {
  id: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'payees', label: 'Payees', icon: Users },
  { id: 'linkpay', label: 'Link Pay', icon: Zap },
  { id: 'statements', label: 'Files', icon: UploadCloud },
  { id: 'ledger', label: 'Ledger', icon: ReceiptText },
];

function getInitials(name: string): string {
  const parts = name
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return 'A';
  return parts[0]![0]!.toUpperCase();
}

export const MobileShell: React.FC<MobileShellProps> = (props) => {
  const {
    mobileTheme,
    onToggleMobileTheme,
    activeView,
    onSelectView,
    deskMode,
    onSwitchDesk,
    hasData,
    stats,
    monthlySeries,
    transactions,
    payees,
    selectedSources,
    onSelectAccount,
    excludeSelfTransfers,
    onToggleExcludeSelfTransfers,
    searchQuery,
    onSearchChange,
    profile,
    autoToast,
    onDismissToast,
  } = props;

  const pal = getMobilePalette(mobileTheme);
  const [searchOpen, setSearchOpen] = useState(false);

  const creditPct = useMemo(() => {
    if (monthlySeries.length >= 2) {
      const last = monthlySeries[monthlySeries.length - 1]!.credit;
      const prior = monthlySeries[monthlySeries.length - 2]!.credit;
      if (prior > 0) return ((last - prior) / prior) * 100;
    }
    return stats.totalCredit > 0 ? 100 : 0;
  }, [monthlySeries, stats.totalCredit]);

  const debitPct = useMemo(() => {
    if (monthlySeries.length >= 2) {
      const last = monthlySeries[monthlySeries.length - 1]!.debit;
      const prior = monthlySeries[monthlySeries.length - 2]!.debit;
      if (prior > 0) return ((last - prior) / prior) * 100;
    }
    return stats.totalCredit > 0
      ? (stats.totalDebit / stats.totalCredit) * 100
      : 0;
  }, [monthlySeries, stats.totalDebit, stats.totalCredit]);

  const activeSourcePill: AccountSource | 'all' =
    selectedSources.length === 1 ? selectedSources[0]! : 'all';

  const recentTxns = useMemo(
    () => [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [transactions],
  );

  return (
    <div
      className={`no-print mx-auto min-h-screen w-full max-w-md overflow-x-hidden pb-[76px] md:hidden ${pal.bg} ${pal.text}`}
    >
      {/* 1. Compact Top Header Bar (56px height + Android safe-area) */}
      <header
        className={`pt-safe sticky top-0 z-30 border-b ${pal.border} ${pal.bg}`}
      >
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          {/* Left: Circular Logo Badge + Active Desk Dropdown Toggle */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectView('home')}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#00B386] text-[11px] font-extrabold text-white"
              aria-label="FinSweep Home"
            >
              FS
            </button>

            <div className="relative flex min-w-0 items-center">
              <select
                value={deskMode}
                onChange={(e) => onSwitchDesk(e.target.value as DeskMode)}
                aria-label="Switch desk"
                className={`appearance-none bg-transparent pr-5 text-[16px] font-bold tracking-tight outline-none ${pal.text}`}
              >
                <option value="real" className={pal.isDark ? 'bg-[#181B22]' : 'bg-white'}>
                  Real Desk
                </option>
                <option value="demo" className={pal.isDark ? 'bg-[#181B22]' : 'bg-white'}>
                  Demo Desk
                </option>
              </select>
              <ChevronDown
                className={`pointer-events-none absolute right-0 h-4 w-4 ${pal.muted}`}
              />
            </div>
          </div>

          {/* Right: Search + Quick Desk Switch + Theme + User Avatar */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search"
              className={`flex h-8 w-8 items-center justify-center rounded-full ${pal.muted}`}
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => onSwitchDesk(deskMode === 'real' ? 'demo' : 'real')}
              title={`Switch to ${deskMode === 'real' ? 'Demo' : 'Real'} Desk`}
              aria-label="Toggle Real and Demo desk"
              className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                deskMode === 'real'
                  ? 'border-[#00B386]/40 text-[#00B386]'
                  : 'border-[#EB5B3C]/40 text-[#EB5B3C]'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleMobileTheme}
              aria-label={mobileTheme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className={`flex h-8 w-8 items-center justify-center rounded-full ${pal.muted}`}
            >
              {mobileTheme === 'light' ? (
                <Moon className="h-[17px] w-[17px]" />
              ) : (
                <Sun className="h-[17px] w-[17px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectView('rules')}
              aria-label="Rules and profile"
              className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold ${pal.border} ${pal.surface} ${pal.text}`}
            >
              {getInitials(profile.name)}
            </button>
          </div>
        </div>

        {/* Inline expandable search bar */}
        {searchOpen && (
          <div className="px-4 pb-3">
            <div className="relative">
              <Search
                className={`pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 ${pal.muted}`}
              />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search payees, merchants, UPI…"
                className={`w-full rounded-xl border py-2 pr-8 pl-8 text-xs outline-none focus:border-[#00B386] ${pal.border} ${pal.inputBg} ${pal.text}`}
              />
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setSearchOpen(false);
                }}
                className={`absolute top-1/2 right-2.5 -translate-y-1/2 ${pal.muted}`}
                aria-label="Close search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Auto-capture toast */}
      {autoToast && (
        <div
          role="status"
          className={`mx-4 mt-3 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
            autoToast.kind === 'success'
              ? 'border-[#00B386]/40 bg-[#00B386]/10 text-[#00B386]'
              : 'border-[#EB5B3C]/40 bg-[#EB5B3C]/10 text-[#EB5B3C]'
          }`}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{autoToast.message}</span>
          </span>
          <button type="button" onClick={onDismissToast} aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 2. 2-Card Summary Ticker Row (Groww NIFTY 50 / Crude Oil Mini style) */}
      <div className="grid grid-cols-2 gap-2.5 px-4 pt-3 pb-2">
        <div className={`min-w-0 rounded-xl border p-3 ${pal.border} ${pal.bg}`}>
          <div className="flex items-center justify-between gap-1">
            <span className={`truncate text-[11px] font-medium ${pal.muted}`}>
              Total Credit
            </span>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#00B386]" />
          </div>
          <p className={`font-money mt-1 truncate text-[15px] font-bold ${pal.text}`}>
            {formatINR(stats.totalCredit, false)}
          </p>
          <div className="mt-1 flex items-center gap-1">
            <span className="font-money inline-flex rounded bg-[#00B386]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#00B386]">
              {creditPct >= 0 ? '+' : ''}
              {creditPct.toFixed(1)}%
            </span>
            <span className={`truncate text-[10px] ${pal.muted}`}>Inflow</span>
          </div>
        </div>

        <div className={`min-w-0 rounded-xl border p-3 ${pal.border} ${pal.bg}`}>
          <div className="flex items-center justify-between gap-1">
            <span className={`truncate text-[11px] font-medium ${pal.muted}`}>
              Total Debit
            </span>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#EB5B3C]" />
          </div>
          <p className={`font-money mt-1 truncate text-[15px] font-bold ${pal.text}`}>
            {formatINR(stats.totalDebit, false)}
          </p>
          <div className="mt-1 flex items-center gap-1">
            <span className="font-money inline-flex rounded bg-[#EB5B3C]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#EB5B3C]">
              −{Math.abs(debitPct).toFixed(1)}%
            </span>
            <span className={`truncate text-[10px] ${pal.muted}`}>Outflow</span>
          </div>
        </div>
      </div>

      {/* 3. Horizontal Underline Sub-Tabs (Scrollable, Slim) */}
      <div className={`no-scrollbar flex overflow-x-auto border-b px-4 ${pal.border}`}>
        {UNDERLINE_TABS.map((tab) => {
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectView(tab.id)}
              className={`shrink-0 border-b-2 px-3.5 py-2.5 text-[13px] font-semibold transition ${
                active
                  ? `border-[#00B386] ${pal.text}`
                  : `border-transparent ${pal.muted}`
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {activeView === 'home' && (
        <div className="pb-4">
          {/* Section heading + Mode toggle */}
          <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2.5">
            <h2 className={`text-[15px] font-bold ${pal.text}`}>
              Top Payees &amp; Spends
            </h2>
            <button
              type="button"
              onClick={() => onToggleExcludeSelfTransfers(!excludeSelfTransfers)}
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                excludeSelfTransfers
                  ? 'bg-[#00B386]/12 text-[#00B386]'
                  : 'bg-[#EB5B3C]/12 text-[#EB5B3C]'
              }`}
            >
              {excludeSelfTransfers ? 'True Expense' : 'Raw Mode'}
            </button>
          </div>

          {/* 4. Filter Pill Row (All / Bank / PhonePe / Slice) */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'bank', label: 'Bank' },
                { id: 'phonepe', label: 'PhonePe' },
                { id: 'slice', label: 'Slice' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => onSelectAccount(pill.id)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  activeSourcePill === pill.id
                    ? `border-[#00B386] bg-[#00B386]/10 text-[#00B386]`
                    : pal.pillIdle
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Empty state for clean Real Desk */}
          {!hasData ? (
            <div className={`mx-4 rounded-xl border p-5 text-center ${pal.border} ${pal.surface}`}>
              <p className={`text-sm font-bold ${pal.text}`}>
                {deskMode === 'real' ? 'Real Desk is Clean' : 'Demo Desk Empty'}
              </p>
              <p className={`mt-1 text-xs ${pal.muted}`}>
                Import Bank, PhonePe, or Slice statements or log a quick UPI payment.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectView('statements')}
                  className="rounded-xl bg-[#00B386] px-4 py-2 text-xs font-bold text-white"
                >
                  Upload Files
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchDesk('demo')}
                  className={`rounded-xl border px-4 py-2 text-xs font-semibold ${pal.border} ${pal.bg} ${pal.text}`}
                >
                  Try Demo
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 5. High-Density Groww-Style Payee List Rows */}
              <div className={`border-y ${pal.border} divide-y ${pal.divide}`}>
                {payees.slice(0, 8).map((p) => (
                  <MobilePayeeRow
                    key={p.key}
                    payee={p}
                    pal={pal}
                    onSelect={() => props.onSelectPayee(p.key)}
                    onQuickPay={() =>
                      props.onQuickPayTo({
                        type: 'debit',
                        payeeName: p.name,
                        upiId: p.upiId ?? '',
                        source: p.sources[0] ?? 'phonepe',
                        category: p.category,
                      })
                    }
                  />
                ))}
              </div>

              {payees.length > 8 && (
                <div className="px-4 py-2.5 text-center">
                  <button
                    type="button"
                    onClick={() => onSelectView('payees')}
                    className="text-xs font-semibold text-[#00B386]"
                  >
                    View all {payees.length} payees →
                  </button>
                </div>
              )}

              {/* Compact Recent Activity */}
              <div className="mt-2">
                <div className="flex items-center justify-between px-4 py-2.5">
                  <h3 className={`text-[14px] font-bold ${pal.text}`}>
                    Recent Transactions
                  </h3>
                  <button
                    type="button"
                    onClick={() => onSelectView('ledger')}
                    className="text-xs font-semibold text-[#00B386]"
                  >
                    See all
                  </button>
                </div>
                <div className={`border-y ${pal.border} divide-y ${pal.divide}`}>
                  {recentTxns.map((txn) => (
                    <div
                      key={txn.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className={`truncate text-[13px] font-medium ${pal.text}`}>
                          {txn.merchant}
                        </p>
                        <p className={`truncate text-[11px] ${pal.muted}`}>
                          {formatDisplayDate(txn.date)} · {ACCOUNT_SOURCE_SHORT[txn.source]}
                          {txn.status === 'self-transfer' ? ' · Self-Transfer' : ''}
                        </p>
                      </div>
                      <span
                        className={`font-money shrink-0 text-[13px] font-semibold ${
                          txn.credit > 0 ? 'text-[#00B386]' : 'text-[#EB5B3C]'
                        }`}
                      >
                        {txn.credit > 0
                          ? `+${formatINRCompact(txn.credit)}`
                          : `−${formatINRCompact(txn.debit)}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeView === 'payees' && (
        <MobilePayeesTab
          payees={payees}
          pal={pal}
          onSelectPayee={props.onSelectPayee}
          onQuickPay={props.onQuickPayTo}
        />
      )}

      {activeView === 'linkpay' && (
        <MobileLinkPayTab
          deskMode={deskMode}
          pal={pal}
          existingPayees={props.allPayees}
          prefill={props.linkPayPrefill}
          onClearPrefill={props.onClearPrefill}
          onLogPayment={props.onLogPayment}
          onOpenPayee={props.onOpenPayeeByName}
        />
      )}

      {activeView === 'statements' && (
        <MobileStatementsTab
          files={props.files}
          isParsing={props.isParsing}
          pal={pal}
          onFilesSelected={props.onFilesSelected}
          onChangeFileSource={props.onChangeFileSource}
          onRemoveFile={props.onRemoveFile}
          onOpenMapper={props.onOpenMapper}
          onTryDemo={() => onSwitchDesk('demo')}
        />
      )}

      {activeView === 'ledger' && (
        <MobileLedgerTab
          transactions={transactions}
          pal={pal}
          excludeSelfTransfers={excludeSelfTransfers}
          onToggleExclude={onToggleExcludeSelfTransfers}
          onToggleRowTransfer={props.onToggleRowTransfer}
          onPrintReport={props.onPrintReport}
        />
      )}

      {activeView === 'analytics' && (
        <MobileAnalyticsTab
          pal={pal}
          stats={stats}
          cashflowMetrics={props.cashflowMetrics}
          monthlySeries={monthlySeries}
          categorySummaries={props.categorySummaries}
          recurringBills={props.recurringBills}
          duplicateAlerts={props.duplicateAlerts}
          onExcludeDuplicate={props.onExcludeDuplicate}
          onPrintReport={props.onPrintReport}
        />
      )}

      {activeView === 'rules' && (
        <MobileRulesTab
          deskMode={deskMode}
          pal={pal}
          profile={profile}
          storageBytes={props.storageBytes}
          hasData={hasData}
          onChangeProfile={props.onChangeProfile}
          onExportBackup={() =>
            exportTransactionsToCsv(props.classifiedAll, `finsweep-${deskMode}-backup`)
          }
          onResetDemo={props.onResetDemo}
          onClearReal={props.onClearReal}
        />
      )}

      {/* 6. Slim Native Bottom Navigation Bar (60px height + Android safe-area) */}
      <nav
        className={`pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t ${pal.border} ${pal.bg}`}
        aria-label="Mobile navigation"
      >
        <div className="grid h-[60px] grid-cols-5">
          {BOTTOM_TABS.map(({ id, label, icon: Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectView(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
                  active ? 'text-[#00B386]' : pal.muted
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`}
                />
                <span className="leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
