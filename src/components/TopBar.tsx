import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  CalendarClock,
  Search,
  X,
} from 'lucide-react';
import type {
  AppView,
  DashboardKPIStats,
  DeskMode,
  DuplicateAlert,
  RecurringBill,
  SelfTransferProfile,
} from '../types';
import { formatDisplayDate, formatINR } from '../utils/formatters';

interface TopBarProps {
  activeView: AppView;
  deskMode: DeskMode;
  onSwitchDesk: (mode: DeskMode) => void;
  realTxnCount: number;
  demoTxnCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeDateRange: { start: string; end: string };
  hasData: boolean;
  stats: DashboardKPIStats;
  duplicateAlerts: DuplicateAlert[];
  recurringBills: RecurringBill[];
  profile: SelfTransferProfile;
  onOpenRules: () => void;
  onInspectDuplicates: () => void;
}

const VIEW_TITLES: Record<AppView, { title: string; subtitle: string }> = {
  home: {
    title: 'Financial Pulse',
    subtitle: 'Multi-account command center',
  },
  payees: {
    title: 'Payees & Contacts',
    subtitle: 'Auto-generated icon cards for every person & merchant',
  },
  linkpay: {
    title: 'Link Payment',
    subtitle: 'Instant payment log, UPI deep-link & SMS paste parser',
  },
  statements: {
    title: 'Statements',
    subtitle: 'Import & auto-map CSV, XLSX, XLS, and PDF files',
  },
  ledger: {
    title: 'Transaction Ledger',
    subtitle: 'Inspect, filter, override & export normalized entries',
  },
  analytics: {
    title: 'Analytics & Insights',
    subtitle: 'Categories, recurring bills, cashflow metrics & duplicate checks',
  },
  rules: {
    title: 'Rules & Storage',
    subtitle: 'Self-transfer identity matching & desk isolation',
  },
};

function getInitials(name: string): string {
  const parts = name
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return 'FS';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  deskMode,
  onSwitchDesk,
  realTxnCount,
  demoTxnCount,
  searchQuery,
  onSearchChange,
  activeDateRange,
  hasData,
  stats,
  duplicateAlerts,
  recurringBills,
  profile,
  onOpenRules,
  onInspectDuplicates,
}) => {
  const [insightsOpen, setInsightsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setInsightsOpen(false);
      }
    };
    if (insightsOpen) {
      document.addEventListener('mousedown', onOutside);
    }
    return () => document.removeEventListener('mousedown', onOutside);
  }, [insightsOpen]);

  const meta = VIEW_TITLES[activeView];
  const notificationCount = duplicateAlerts.length + (stats.excludedCount > 0 ? 1 : 0);
  const badgeNumber =
    duplicateAlerts.length > 0 ? duplicateAlerts.length : stats.excludedCount;

  return (
    <header className="no-print sticky top-0 z-30 border-b border-white/[0.06] bg-[#13111c]/82 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Title + Subtitle */}
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1 className="truncate text-base font-bold tracking-tight text-white sm:text-lg">
              {meta.title}
            </h1>
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide lg:inline-flex ${
                deskMode === 'real'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-purple-500/35 bg-purple-500/15 text-purple-200'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  deskMode === 'real' ? 'bg-emerald-400' : 'bg-purple-400'
                }`}
              />
              {deskMode === 'real' ? 'REAL DESK' : 'DEMO DESK'}
            </span>
          </div>
          <p className="truncate text-[11px] text-slate-400">
            {hasData && activeDateRange.start && activeDateRange.end
              ? `${meta.subtitle} · ${formatDisplayDate(activeDateRange.start)} – ${formatDisplayDate(activeDateRange.end)}`
              : meta.subtitle}
          </p>
        </div>

        {/* Center/Right Controls: Desk Switcher Pill + Pill Search + Bell + Profile */}
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2.5 lg:flex-initial">
          {/* Sleek Desk Switcher Pill */}
          <div
            role="group"
            aria-label="Workspace desk switcher"
            className="inline-flex shrink-0 items-center rounded-full border border-white/[0.1] bg-[#1e1b29]/90 p-0.5 shadow-inner backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => onSwitchDesk('real')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                deskMode === 'real'
                  ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_-4px_rgba(16,185,129,0.65)]'
                  : 'border border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  deskMode === 'real'
                    ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                    : 'bg-emerald-500/50'
                }`}
              />
              Real Desk
              <span className="font-money hidden rounded-full bg-black/25 px-1.5 py-0.2 text-[9px] text-emerald-100/90 sm:inline">
                {realTxnCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchDesk('demo')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                deskMode === 'demo'
                  ? 'border border-purple-500/45 bg-purple-500/25 text-purple-100 shadow-[0_0_16px_-4px_rgba(168,85,247,0.75)]'
                  : 'border border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  deskMode === 'demo'
                    ? 'bg-purple-400 shadow-[0_0_8px_#c084fc]'
                    : 'bg-purple-500/50'
                }`}
              />
              Demo Desk
              <span className="font-money hidden rounded-full bg-black/25 px-1.5 py-0.2 text-[9px] text-purple-100/90 sm:inline">
                {demoTxnCount}
              </span>
            </button>
          </div>

          {/* Pill Search Bar */}
          <div className="relative hidden w-56 sm:block lg:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search merchants, payees…"
              aria-label="Global transaction search"
              className="w-full rounded-full border border-white/[0.09] bg-white/[0.05] py-1.5 pr-8 pl-9 text-xs text-slate-100 outline-none backdrop-blur-md transition placeholder:text-slate-400/80 focus:border-[#a855f7]/60 focus:bg-white/[0.08]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:text-white"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Insights Bell */}
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setInsightsOpen((v) => !v)}
              aria-label="Open insights and alerts"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.09] bg-white/[0.05] text-slate-300 transition hover:border-[#c084fc]/50 hover:text-white"
            >
              <Bell className="h-4 w-4" />
              {hasData && notificationCount > 0 && (
                <span
                  className={`absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white ${
                    duplicateAlerts.length > 0 ? 'bg-[#fb7185]' : 'bg-[#a855f7]'
                  }`}
                >
                  {badgeNumber > 99 ? '99+' : badgeNumber}
                </span>
              )}
            </button>

            {insightsOpen && (
              <div className="glass-card absolute right-0 mt-2.5 w-[310px] overflow-hidden rounded-2xl border border-white/[0.12] bg-[#1a1726]/95 p-0 shadow-2xl sm:w-[350px]">
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                  <div>
                    <h3 className="text-xs font-semibold text-white">
                      {deskMode === 'real' ? 'Real Desk Insights' : 'Demo Desk Insights'}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Live anomalies, duplicates &amp; transfer alerts
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInsightsOpen(false)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.07] hover:text-white"
                    aria-label="Close insights"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="max-h-[360px] space-y-2.5 overflow-y-auto p-3">
                  {!hasData ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No data in this desk yet. Upload a statement or switch to Demo Desk.
                    </p>
                  ) : (
                    <>
                      <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3">
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Potential Duplicate Charges
                          </span>
                          <span className="font-money rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                            {duplicateAlerts.length}
                          </span>
                        </div>
                        {duplicateAlerts.length === 0 ? (
                          <p className="text-[11px] text-rose-200/70">
                            No identical merchant charges found within 24 hours.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {duplicateAlerts.slice(0, 3).map((d) => (
                              <div
                                key={d.id}
                                className="flex items-center justify-between gap-2 rounded-lg bg-black/20 px-2.5 py-1.5 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-white">
                                    {d.merchant}
                                  </p>
                                  <p className="text-[10px] text-rose-200/70">
                                    {formatDisplayDate(d.dateA)}
                                    {d.dayDiff === 0 ? ' (same day)' : ' (+1 day)'}
                                  </p>
                                </div>
                                <span className="font-money shrink-0 font-semibold text-rose-300">
                                  {formatINR(d.amount, false)}
                                </span>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                setInsightsOpen(false);
                                onInspectDuplicates();
                              }}
                              className="mt-1 text-[11px] font-semibold text-rose-300 hover:text-rose-200"
                            >
                              Inspect in Analytics →
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl border border-violet-500/25 bg-violet-500/10 p-3">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300">
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                            Self-Transfers Deduplicated
                          </span>
                          <span className="font-money rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                            {stats.excludedCount}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300">
                          <span className="font-money font-semibold text-white">
                            {formatINR(stats.excludedTotal, false)}
                          </span>{' '}
                          across {stats.mirrorPairCount} mirror pair
                          {stats.mirrorPairCount === 1 ? '' : 's'}.
                        </p>
                      </div>

                      <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-3">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                            <CalendarClock className="h-3.5 w-3.5" />
                            Recurring Bills Detected
                          </span>
                          <span className="font-money rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                            {recurringBills.length}
                          </span>
                        </div>
                        {recurringBills.length > 0 && (
                          <p className="text-[11px] text-slate-300">
                            {recurringBills
                              .slice(0, 3)
                              .map((r) => r.merchant)
                              .join(', ')}
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Badge */}
          <button
            type="button"
            onClick={onOpenRules}
            title={profile.name ? `Profile: ${profile.name}` : 'Configure My Profile'}
            aria-label="Open profile and rules"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#c084fc]/40 bg-gradient-to-br from-[#a855f7]/35 to-[#6366f1]/35 text-xs font-bold text-white shadow-[0_0_16px_-4px_rgba(168,85,247,0.6)] transition hover:border-[#c084fc]"
          >
            {getInitials(profile.name)}
          </button>
        </div>
      </div>
    </header>
  );
};
