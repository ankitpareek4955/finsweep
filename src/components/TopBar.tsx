import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  CalendarClock,
  Lock,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AppView,
  DashboardKPIStats,
  DuplicateAlert,
  RecurringBill,
  SelfTransferProfile,
} from '../types';
import { formatDisplayDate, formatINR } from '../utils/formatters';

interface TopBarProps {
  activeView: AppView;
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
  onLoadSampleData: () => void;
}

const VIEW_TITLES: Record<AppView, { title: string; subtitle: string }> = {
  home: {
    title: 'Financial Pulse',
    subtitle: 'Private multi-account command center',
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
    subtitle: 'Self-transfer identity matching & browser persistence',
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
  onLoadSampleData,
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
    <header className="no-print sticky top-0 z-30 border-b border-white/[0.06] bg-[#13111c]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Title + Date Chip */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-xl">
                {meta.title}
              </h1>
              <span className="hidden items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 lg:inline-flex">
                <Lock className="h-2.5 w-2.5" />
                100% Local
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">
              {hasData && activeDateRange.start && activeDateRange.end
                ? `${meta.subtitle} · ${formatDisplayDate(activeDateRange.start)} – ${formatDisplayDate(activeDateRange.end)}`
                : meta.subtitle}
            </p>
          </div>
        </div>

        {/* Right Controls: Pill Search + Bell + Profile */}
        <div className="flex flex-1 items-center justify-end gap-2.5 sm:flex-initial">
          {/* Pill Search Bar */}
          <div className="relative w-full max-w-[260px] sm:w-64 lg:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search merchants, UPI, categories…"
              aria-label="Global transaction search"
              className="w-full rounded-full border border-white/[0.09] bg-white/[0.05] py-2 pr-8 pl-9 text-xs text-slate-100 outline-none backdrop-blur-md transition placeholder:text-slate-400/80 focus:border-[#a855f7]/60 focus:bg-white/[0.08] focus:ring-2 focus:ring-[#a855f7]/25"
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

          {/* Sample quick-button when empty */}
          {!hasData && (
            <button
              type="button"
              onClick={onLoadSampleData}
              className="hidden items-center gap-1.5 rounded-full bg-gradient-to-r from-[#a855f7] to-[#6366f1] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_20px_-4px_rgba(168,85,247,0.65)] transition hover:brightness-110 sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load Sample
            </button>
          )}

          {/* Insights Bell Popover */}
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
                  className={`absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white shadow-sm ${
                    duplicateAlerts.length > 0 ? 'bg-[#fb7185]' : 'bg-[#a855f7]'
                  }`}
                >
                  {badgeNumber > 99 ? '99+' : badgeNumber}
                </span>
              )}
            </button>

            {insightsOpen && (
              <div className="glass-card absolute right-0 mt-2.5 w-[320px] overflow-hidden rounded-2xl border border-white/[0.12] bg-[#1a1726]/95 p-0 shadow-2xl sm:w-[360px]">
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                  <div>
                    <h3 className="text-xs font-semibold text-white">FinSweep Insights</h3>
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

                <div className="max-h-[380px] space-y-2.5 overflow-y-auto p-3">
                  {!hasData ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      Upload statements or load sample data to unlock automatic insights.
                    </p>
                  ) : (
                    <>
                      {/* Duplicate charge alerts */}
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

                      {/* Self-transfers summary */}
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
                          {stats.mirrorPairCount === 1 ? '' : 's'} and {stats.keywordMatchCount}{' '}
                          keyword matches.
                        </p>
                      </div>

                      {/* Recurring bills summary */}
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
                        {recurringBills.length === 0 ? (
                          <p className="text-[11px] text-cyan-200/70">
                            Upload 2+ months to spot monthly bills &amp; subscriptions.
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-300">
                            Top:{' '}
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
