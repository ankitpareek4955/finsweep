import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  CalendarClock,
  Link2,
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
  onOpenLinkPay: () => void;
  onGoHome: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  hasData: boolean;
  stats: DashboardKPIStats;
  duplicateAlerts: DuplicateAlert[];
  recurringBills: RecurringBill[];
  profile: SelfTransferProfile;
  onOpenRules: () => void;
  onInspectDuplicates: () => void;
}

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
  onOpenLinkPay,
  onGoHome,
  searchQuery,
  onSearchChange,
  hasData,
  stats,
  duplicateAlerts,
  recurringBills,
  profile,
  onOpenRules,
  onInspectDuplicates,
}) => {
  const [searchOpen, setSearchOpen] = useState(Boolean(searchQuery));
  const [insightsOpen, setInsightsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (searchQuery) setSearchOpen(true);
  }, [searchQuery]);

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

  const badgeCount = duplicateAlerts.length + (stats.excludedCount > 0 ? 1 : 0);
  const badgeDisplay =
    duplicateAlerts.length > 0 ? duplicateAlerts.length : stats.excludedCount;

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#1D1D21] bg-[#0B0B0C]">
      <div className="mx-auto flex max-w-[1460px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Left: Circular White Logo Badge (FS) + FINSWEEP Wordmark */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 focus:outline-none"
          aria-label="FinSweep Home"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-black tracking-tight text-[#0B0B0C]">
            FS
          </span>
          <span className="font-display text-lg tracking-wider text-white">
            FINSWEEP
          </span>
        </button>

        {/* Center: Floating Dark Pills */}
        <div className="order-3 flex w-full flex-wrap items-center justify-start gap-2 sm:order-2 sm:w-auto sm:justify-center">
          {/* Real Desk Pill */}
          <button
            type="button"
            onClick={() => onSwitchDesk('real')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              deskMode === 'real'
                ? 'border border-white bg-[#1A1A1D] text-white'
                : 'border border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] hover:border-[#3A3A42] hover:text-white'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                deskMode === 'real' ? 'bg-[#A3F055]' : 'bg-[#3A3A42]'
              }`}
            />
            Real Desk
          </button>

          {/* Demo Desk Pill */}
          <button
            type="button"
            onClick={() => onSwitchDesk('demo')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              deskMode === 'demo'
                ? 'border border-white bg-[#1A1A1D] text-white'
                : 'border border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] hover:border-[#3A3A42] hover:text-white'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                deskMode === 'demo' ? 'bg-[#FF9F2E]' : 'bg-[#3A3A42]'
              }`}
            />
            Demo Desk
          </button>

          {/* Link Payment Pill */}
          <button
            type="button"
            onClick={onOpenLinkPay}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
              activeView === 'linkpay'
                ? 'border border-[#A3F055] bg-[#A3F055] text-[#0B0B0C]'
                : 'border border-[#26262A] bg-[#1A1A1D] text-white hover:border-[#A3F055]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Link Payment
          </button>

          {/* Circular Magnifying Glass Search Button / Expandable Pill */}
          {searchOpen ? (
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#8E8E93]" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search merchant, payee…"
                aria-label="Search transactions"
                className="w-44 rounded-full border border-[#3A3A42] bg-[#1A1A1D] py-1.5 pr-8 pl-8 text-xs text-white outline-none placeholder:text-[#8E8E93] focus:border-[#A3F055] sm:w-56"
              />
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setSearchOpen(false);
                }}
                className="absolute right-2.5 text-[#8E8E93] hover:text-white"
                aria-label="Close search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open search"
              title="Search"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] transition hover:border-white hover:text-white"
            >
              <Search className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Right: Notification Bell + User Avatar */}
        <div className="order-2 flex items-center gap-2.5 sm:order-3">
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setInsightsOpen((v) => !v)}
              aria-label="Notifications and alerts"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#26262A] bg-[#1A1A1D] text-white transition hover:border-[#3A3A42]"
            >
              <Bell className="h-4 w-4" />
              {hasData && badgeCount > 0 && (
                <span
                  className={`font-money absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-[#0B0B0C] ${
                    duplicateAlerts.length > 0 ? 'bg-[#FF9F2E]' : 'bg-[#A3F055]'
                  }`}
                >
                  {badgeDisplay > 99 ? '99+' : badgeDisplay}
                </span>
              )}
            </button>

            {insightsOpen && (
              <div className="matte-card absolute right-0 mt-2.5 w-[310px] overflow-hidden border border-[#2C2C32] bg-[#141416] p-0 shadow-2xl sm:w-[340px]">
                <div className="flex items-center justify-between border-b border-[#222226] px-4 py-3">
                  <div>
                    <h3 className="font-display text-sm tracking-wide text-white">
                      {deskMode === 'real' ? 'REAL DESK ALERTS' : 'DEMO DESK ALERTS'}
                    </h3>
                    <p className="text-[11px] text-[#8E8E93]">
                      Duplicates, transfers &amp; recurring bills
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInsightsOpen(false)}
                    className="rounded-full p-1 text-[#8E8E93] hover:bg-[#1E1E22] hover:text-white"
                    aria-label="Close alerts"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="max-h-[340px] space-y-2.5 overflow-y-auto p-3.5">
                  {!hasData ? (
                    <p className="py-6 text-center text-xs text-[#8E8E93]">
                      No transactions in this desk yet.
                    </p>
                  ) : (
                    <>
                      {/* Duplicate Alerts */}
                      <div className="rounded-2xl border border-[#FF9F2E]/30 bg-[#FF9F2E]/[0.07] p-3">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF9F2E]">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Duplicate Charges (24h)
                          </span>
                          <span className="font-money rounded-full bg-[#FF9F2E] px-2 py-0.5 text-[10px] font-bold text-[#0B0B0C]">
                            {duplicateAlerts.length}
                          </span>
                        </div>
                        {duplicateAlerts.length === 0 ? (
                          <p className="text-[11px] text-[#8E8E93]">No duplicates found.</p>
                        ) : (
                          <div className="mt-2 space-y-1.5">
                            {duplicateAlerts.slice(0, 3).map((d) => (
                              <div
                                key={d.id}
                                className="flex items-center justify-between gap-2 rounded-xl bg-[#0B0B0C] px-2.5 py-1.5 text-[11px]"
                              >
                                <span className="truncate font-medium text-white">
                                  {d.merchant} · {formatDisplayDate(d.dateA)}
                                </span>
                                <span className="font-money shrink-0 font-bold text-[#FF9F2E]">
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
                              className="mt-1 text-[11px] font-semibold text-[#FF9F2E] hover:underline"
                            >
                              Inspect in Analytics →
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Self-Transfers */}
                      <div className="rounded-2xl border border-[#A3F055]/25 bg-[#A3F055]/[0.06] p-3">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3F055]">
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                            Self-Transfers Flagged
                          </span>
                          <span className="font-money rounded-full bg-[#A3F055] px-2 py-0.5 text-[10px] font-bold text-[#0B0B0C]">
                            {stats.excludedCount}
                          </span>
                        </div>
                        <p className="font-money text-[11px] text-[#C7C7CC]">
                          {formatINR(stats.excludedTotal, false)} · {stats.mirrorPairCount} mirror
                          pairs
                        </p>
                      </div>

                      {/* Recurring */}
                      <div className="rounded-2xl border border-[#26262A] bg-[#1A1A1D] p-3">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                            <CalendarClock className="h-3.5 w-3.5 text-[#8E8E93]" />
                            Recurring Bills
                          </span>
                          <span className="font-money rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#0B0B0C]">
                            {recurringBills.length}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8E8E93]">
                          {recurringBills.length > 0
                            ? recurringBills
                                .slice(0, 3)
                                .map((r) => r.merchant)
                                .join(', ')
                            : 'Need 2+ months to detect patterns.'}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenRules}
            title={profile.name ? `Profile: ${profile.name}` : 'Rules & Profile'}
            aria-label="Profile and rules"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#26262A] bg-[#1A1A1D] text-xs font-bold text-white transition hover:border-white"
          >
            {getInitials(profile.name)}
          </button>
        </div>
      </div>
    </header>
  );
};
