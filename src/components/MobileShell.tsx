import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  Home,
  ReceiptText,
  Search,
  UploadCloud,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ACCOUNT_SOURCE_SHORT,
  type AccountBreakdownRow,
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
  formatINRSigned,
  shiftIsoDate,
} from '../utils/formatters';
import { exportTransactionsToCsv } from '../utils/parsers';
import { AppLogo } from './AppLogo';
import type { NewLinkedPaymentInput } from './LinkPayView';
import {
  MobileAnalyticsTab,
  MobileLedgerTab,
  MobileLinkPayTab,
  MobilePayeeRow,
  MobilePayeesTab,
  MobileRulesTab,
  MobileStatementsTab,
} from './MobileViews';

interface MobileShellProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  deskMode: DeskMode;
  onSwitchDesk: (mode: DeskMode) => void;
  hasData: boolean;
  files: StatementFile[];
  isParsing: boolean;
  stats: DashboardKPIStats;
  monthlySeries: MonthlyChartDatum[];
  accountBreakdown: AccountBreakdownRow[];
  categorySummaries: CategorySummary[];
  cashflowMetrics: CashflowMetrics;
  recurringBills: RecurringBill[];
  duplicateAlerts: DuplicateAlert[];
  transactions: ClassifiedTransaction[];
  classifiedAll: ClassifiedTransaction[];
  payees: PayeeSummary[];
  allPayees: PayeeSummary[];
  activeDateRange: { start: string; end: string };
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
  if (parts.length === 0) return 'FS';
  return parts[0]![0]!.toUpperCase();
}

export const MobileShell: React.FC<MobileShellProps> = (props) => {
  const {
    activeView,
    onSelectView,
    deskMode,
    onSwitchDesk,
    hasData,
    stats,
    monthlySeries,
    accountBreakdown,
    transactions,
    payees,
    activeDateRange,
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

  const [searchOpen, setSearchOpen] = useState(false);

  const creditPct = useMemo(() => {
    if (monthlySeries.length >= 2) {
      const last = monthlySeries[monthlySeries.length - 1]!.credit;
      const prior = monthlySeries[monthlySeries.length - 2]!.credit;
      if (prior > 0) return ((last - prior) / prior) * 100;
    }
    return null;
  }, [monthlySeries]);

  // Compact 56-dot matrix (14 cols × 4 rows) fitted cleanly to 390px mobile width
  const dotMatrix = useMemo(() => {
    const total = 56;
    const anchor = activeDateRange.end || new Date().toISOString().slice(0, 10);
    const byDay = new Map<string, { debit: number; credit: number }>();
    let maxDebit = 0;

    for (const t of transactions) {
      if (excludeSelfTransfers && t.status === 'self-transfer') continue;
      const e = byDay.get(t.date) ?? { debit: 0, credit: 0 };
      e.debit += t.debit;
      e.credit += t.credit;
      byDay.set(t.date, e);
      if (e.debit > maxDebit) maxDebit = e.debit;
    }

    return Array.from({ length: total }, (_, idx) => {
      const date = shiftIsoDate(anchor, -(total - 1 - idx));
      const d = byDay.get(date);
      if (!d || (d.debit === 0 && d.credit === 0)) {
        return { date, color: '#242428', title: `${date}: Idle` };
      }
      if (d.credit > d.debit) {
        return {
          date,
          color: '#A3F055',
          title: `${date}: +${formatINRCompact(d.credit)}`,
        };
      }
      if (maxDebit > 0 && d.debit / maxDebit >= 0.65) {
        return {
          date,
          color: '#FFFFFF',
          title: `${date}: ${formatINRCompact(d.debit)} peak`,
        };
      }
      return {
        date,
        color: '#FF9F2E',
        title: `${date}: ${formatINRCompact(d.debit)}`,
      };
    });
  }, [transactions, activeDateRange.end, excludeSelfTransfers]);

  // Compact 4-column Vertical Pill / Capsule Chart scaled to fit 390px with zero clipping
  const capsuleCols = useMemo(() => {
    const sources: AccountSource[] = ['bank', 'phonepe', 'slice', 'other'];
    const map = new Map(accountBreakdown.map((r) => [r.source, r]));
    const rows = sources.map((src) => {
      const r = map.get(src);
      const cr = r?.credit ?? 0;
      const dr = r?.debit ?? 0;
      const xf = r?.transferCount ?? 0;
      return {
        key: src,
        label: ACCOUNT_SOURCE_SHORT[src],
        cr,
        dr,
        xf,
        total: cr + dr + xf * 1000,
      };
    });
    const maxTotal = Math.max(...rows.map((r) => r.total), 1);
    return { rows, maxTotal };
  }, [accountBreakdown]);

  const activeSourcePill: AccountSource | 'all' =
    selectedSources.length === 1 ? selectedSources[0]! : 'all';

  const recentTxns = useMemo(
    () => [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    [transactions],
  );

  return (
    <div className="no-print mx-auto min-h-screen w-full max-w-md overflow-x-hidden bg-[#0B0B0C] pb-20 text-white md:hidden">
      {/* Compact 56px Top Header Bar */}
      <header className="pt-safe sticky top-0 z-30 border-b border-[#1E1E22] bg-[#0B0B0C]">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectView('home')}
              aria-label="FinSweep Home"
              className="shrink-0"
            >
              <AppLogo size={32} className="rounded-lg" />
            </button>

            <div className="relative flex min-w-0 items-center">
              <select
                value={deskMode}
                onChange={(e) => onSwitchDesk(e.target.value as DeskMode)}
                aria-label="Switch desk"
                className="font-display appearance-none bg-transparent pr-5 text-[18px] tracking-wide text-white outline-none"
              >
                <option value="real" className="bg-[#141416]">
                  REAL DESK
                </option>
                <option value="demo" className="bg-[#141416]">
                  DEMO DESK
                </option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-0 h-4 w-4 text-[#8E8E93]" />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#222226] bg-[#141416] text-[#8E8E93] hover:text-white"
            >
              <Search className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onSwitchDesk(deskMode === 'real' ? 'demo' : 'real')}
              title={`Switch to ${deskMode === 'real' ? 'Demo' : 'Real'} Desk`}
              aria-label="Toggle Real and Demo desk"
              className={`flex h-8 w-8 items-center justify-center rounded-full border bg-[#141416] ${
                deskMode === 'real'
                  ? 'border-[#A3F055]/45 text-[#A3F055]'
                  : 'border-[#FF9F2E]/45 text-[#FF9F2E]'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onSelectView('rules')}
              aria-label="Rules and profile"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#222226] bg-[#141416] text-[11px] font-bold text-white"
            >
              {getInitials(profile.name)}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="px-4 pb-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8E8E93]" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search payees, merchants, UPI…"
                className="w-full rounded-full border border-[#26262A] bg-[#141416] py-2 pr-8 pl-8 text-xs text-white outline-none placeholder:text-[#8E8E93] focus:border-[#A3F055]"
              />
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setSearchOpen(false);
                }}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-[#8E8E93]"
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
          className={`mx-4 mt-3 flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
            autoToast.kind === 'success'
              ? 'border-[#A3F055]/45 bg-[#141416] text-[#A3F055]'
              : 'border-[#FF9F2E]/45 bg-[#141416] text-[#FF9F2E]'
          }`}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="truncate">{autoToast.message}</span>
          </span>
          <button type="button" onClick={onDismissToast} aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 2-Column Side-by-Side Credit & Debit Summary */}
      <div className="grid grid-cols-2 gap-2.5 px-4 pt-3 pb-2">
        <div className="min-w-0 rounded-2xl border border-[#222226] bg-[#141416] p-3.5">
          <div className="flex items-center justify-between gap-1">
            <span className="font-display truncate text-[11px] tracking-wider text-[#8E8E93]">
              TOTAL CREDIT
            </span>
            <span className="text-[10px] text-[#A3F055]">▲</span>
          </div>
          <p className="font-money mt-1.5 truncate text-[17px] font-bold text-white">
            {formatINRCompact(stats.totalCredit)}
          </p>
          <p className="font-money mt-0.5 truncate text-[10px] text-[#A3F055]">
            {creditPct !== null
              ? `${creditPct >= 0 ? '+' : ''}${creditPct.toFixed(1)}% vs prev`
              : formatINR(stats.totalCredit, false)}
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-[#222226] bg-[#141416] p-3.5">
          <div className="flex items-center justify-between gap-1">
            <span className="font-display truncate text-[11px] tracking-wider text-[#8E8E93]">
              TOTAL DEBIT
            </span>
            <span className="text-[10px] text-[#FF9F2E]">▼</span>
          </div>
          <p className="font-money mt-1.5 truncate text-[17px] font-bold text-white">
            {formatINRCompact(stats.totalDebit)}
          </p>
          <p className="font-money mt-0.5 truncate text-[10px] text-[#FF9F2E]">
            Net {formatINRSigned(stats.netCashFlow, false)}
          </p>
        </div>
      </div>

      {/* Scrollable Underline Sub-Tabs */}
      <div className="no-scrollbar flex overflow-x-auto border-b border-[#1E1E22] px-4">
        {UNDERLINE_TABS.map((tab) => {
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectView(tab.id)}
              className={`shrink-0 border-b-2 px-3 py-2.5 text-[12px] font-semibold transition ${
                active
                  ? 'border-[#A3F055] text-white'
                  : 'border-transparent text-[#8E8E93]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* HOME OVERVIEW */}
      {activeView === 'home' && (
        <div className="space-y-3.5 px-4 pt-3.5 pb-4">
          {!hasData ? (
            <div className="rounded-2xl border border-dashed border-[#2E2E35] bg-[#141416] p-5 text-center">
              <p className="font-display text-lg text-white">
                {deskMode === 'real' ? 'REAL DESK IS CLEAN' : 'DEMO DESK EMPTY'}
              </p>
              <p className="mt-1 text-xs text-[#8E8E93]">
                Upload Bank, PhonePe, or Slice statements or log a quick payment.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectView('statements')}
                  className="rounded-full bg-[#A3F055] px-4 py-2 text-xs font-bold text-[#0B0B0C]"
                >
                  Upload Files
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchDesk('demo')}
                  className="rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-4 py-2 text-xs font-semibold text-white"
                >
                  Open Demo
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Compact Dot-Matrix Spend Intensity Card (fits 390px cleanly) */}
              <div className="rounded-2xl border border-[#222226] bg-[#141416] p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="font-display text-xs tracking-wider text-[#8E8E93]">
                    DAILY SPEND INTENSITY
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleExcludeSelfTransfers(!excludeSelfTransfers)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      excludeSelfTransfers
                        ? 'bg-[#A3F055]/15 text-[#A3F055]'
                        : 'bg-[#FF9F2E]/15 text-[#FF9F2E]'
                    }`}
                  >
                    {excludeSelfTransfers ? 'True Mode' : 'Raw Mode'}
                  </button>
                </div>

                <div className="grid grid-cols-14 gap-1" role="img" aria-label="Spend dot matrix">
                  {dotMatrix.map((d) => (
                    <span
                      key={d.date}
                      title={d.title}
                      className="aspect-square w-full rounded-full"
                      style={{ backgroundColor: d.color }}
                    />
                  ))}
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[10px] text-[#8E8E93]">
                  <span>Last 56 days</span>
                  <span className="inline-flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#A3F055]" />
                      In
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FF9F2E]" />
                      Out
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      Peak
                    </span>
                  </span>
                </div>
              </div>

              {/* Compact Vertical Pill / Capsule Account Chart (fits 390px cleanly, zero scroll) */}
              <div className="rounded-2xl border border-[#222226] bg-[#141416] p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="font-display text-xs tracking-wider text-[#8E8E93]">
                    WALLET BREAKDOWN
                  </span>
                  <span className="font-money text-[11px] font-bold text-white">
                    Net {formatINRSigned(stats.netCashFlow, false)}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {capsuleCols.rows.map((col) => {
                    const segs = [
                      { color: '#A3F055', val: col.cr, text: col.cr > 0 ? formatINRCompact(col.cr) : '0' },
                      { color: '#FFFFFF', val: col.xf * 1000, text: `${col.xf}xf` },
                      { color: '#FF9F2E', val: col.dr, text: col.dr > 0 ? formatINRCompact(col.dr) : '0' },
                    ];
                    return (
                      <div key={col.key} className="flex min-w-0 flex-col items-center gap-1.5">
                        <div className="flex h-[132px] w-full flex-col justify-end gap-1 rounded-2xl bg-[#1B1B1F] p-1">
                          {segs.map((seg, idx) => {
                            const hPx =
                              seg.val > 0
                                ? Math.max(24, Math.min(48, Math.round((seg.val / capsuleCols.maxTotal) * 72)))
                                : 22;
                            return (
                              <React.Fragment key={idx}>
                                <div
                                  className="flex w-full items-center justify-center rounded-full px-0.5 text-[9px] font-bold"
                                  style={{
                                    backgroundColor: seg.val > 0 ? seg.color : '#26262A',
                                    color: seg.val > 0 ? '#0B0B0C' : '#8E8E93',
                                    height: `${hPx}px`,
                                  }}
                                >
                                  <span className="font-money truncate">{seg.text}</span>
                                </div>
                                {idx < segs.length - 1 && (
                                  <div className="flex justify-center">
                                    <span className="h-0.5 w-0.5 rounded-full bg-[#3A3A40]" />
                                  </div>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>
                        <span className="truncate text-[10px] font-semibold text-[#8E8E93]">
                          {col.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Filter Pill Row + Top Payees List */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="font-display text-sm tracking-wider text-white">
                    TOP PAYEES &amp; SPENDS
                  </h2>
                  <button
                    type="button"
                    onClick={() => onSelectView('payees')}
                    className="text-[11px] font-semibold text-[#A3F055]"
                  >
                    View all →
                  </button>
                </div>

                <div className="no-scrollbar mb-2.5 flex gap-1.5 overflow-x-auto">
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
                      className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                        activeSourcePill === pill.id
                          ? 'border-[#A3F055] bg-[#A3F055]/12 text-[#A3F055]'
                          : 'border-[#26262A] bg-[#141416] text-[#8E8E93]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                <div className="overflow-hidden rounded-2xl border border-[#222226] bg-[#141416] divide-y divide-[#1F1F24]">
                  {payees.slice(0, 6).map((p) => (
                    <MobilePayeeRow
                      key={p.key}
                      payee={p}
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
              </div>

              {/* Compact Recent Transactions */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-display text-sm tracking-wider text-white">
                    RECENT ACTIVITY
                  </h3>
                  <button
                    type="button"
                    onClick={() => onSelectView('ledger')}
                    className="text-[11px] font-semibold text-[#A3F055]"
                  >
                    Ledger →
                  </button>
                </div>
                <div className="overflow-hidden rounded-2xl border border-[#222226] bg-[#141416] divide-y divide-[#1F1F24]">
                  {recentTxns.map((txn) => (
                    <div
                      key={txn.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-white">
                          {txn.merchant}
                        </p>
                        <p className="truncate text-[11px] text-[#8E8E93]">
                          {formatDisplayDate(txn.date)} · {ACCOUNT_SOURCE_SHORT[txn.source]}
                        </p>
                      </div>
                      <span
                        className={`font-money shrink-0 text-[13px] font-bold ${
                          txn.credit > 0 ? 'text-[#A3F055]' : 'text-[#FF9F2E]'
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
          onSelectPayee={props.onSelectPayee}
          onQuickPay={props.onQuickPayTo}
        />
      )}

      {activeView === 'linkpay' && (
        <MobileLinkPayTab
          deskMode={deskMode}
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
          excludeSelfTransfers={excludeSelfTransfers}
          onToggleExclude={onToggleExcludeSelfTransfers}
          onToggleRowTransfer={props.onToggleRowTransfer}
          onPrintReport={props.onPrintReport}
        />
      )}

      {activeView === 'analytics' && (
        <MobileAnalyticsTab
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

      {/* Slim 60px Bottom Nav Bar — crisp Lime #A3F055 active text/icon (no bulky box) */}
      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-[#1E1E22] bg-[#0B0B0C]"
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
                  active ? 'text-[#A3F055]' : 'text-[#8E8E93]'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                <span className="leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
