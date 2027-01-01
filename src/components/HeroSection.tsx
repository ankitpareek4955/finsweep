import React, { useMemo, useState } from 'react';
import { ArrowUpRight, ShieldCheck, Sparkles, UploadCloud } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ClassifiedTransaction, DashboardKPIStats, DeskMode } from '../types';
import {
  formatDisplayDate,
  formatINR,
  formatINRCompact,
  formatINRSigned,
  formatMonthLabel,
  shiftIsoDate,
} from '../utils/formatters';

type HeroTimeframe = '1M' | '3M' | '6M' | '1Y' | 'ALL';

interface HeroSectionProps {
  deskMode: DeskMode;
  hasData: boolean;
  stats: DashboardKPIStats;
  transactions: ClassifiedTransaction[];
  activeDateRange: { start: string; end: string };
  excludeSelfTransfers: boolean;
  onUploadClick: () => void;
  onOpenLinkPay: () => void;
  onSwitchToDemo: () => void;
}

interface DualChartPoint {
  key: string;
  label: string;
  credit: number;
  debit: number;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: { payload?: DualChartPoint }[];
}

const HeroTooltip: React.FC<CustomTooltipProps> = ({ active, label, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="min-w-[180px] rounded-xl border border-white/15 bg-[#191625]/95 p-3 text-xs shadow-2xl backdrop-blur-md">
      <p className="mb-2 font-semibold text-white">{label}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-[#c084fc] shadow-[0_0_8px_#c084fc]" />
            Credit
          </span>
          <span className="font-money font-semibold text-[#d8b4fe]">
            {formatINR(pt.credit, false)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-[#22d3ee] shadow-[0_0_8px_#22d3ee]" />
            Debit
          </span>
          <span className="font-money font-semibold text-[#67e8f9]">
            {formatINR(pt.debit, false)}
          </span>
        </div>
      </div>
    </div>
  );
};

export const HeroSection: React.FC<HeroSectionProps> = ({
  deskMode,
  hasData,
  stats,
  transactions,
  activeDateRange,
  excludeSelfTransfers,
  onUploadClick,
  onOpenLinkPay,
  onSwitchToDemo,
}) => {
  const [timeframe, setTimeframe] = useState<HeroTimeframe>('ALL');

  const chartSeries = useMemo<DualChartPoint[]>(() => {
    const eligible = transactions.filter(
      (t) => !excludeSelfTransfers || t.status !== 'self-transfer',
    );
    if (eligible.length === 0) return [];

    let maxDate = eligible[0]!.date;
    for (const t of eligible) {
      if (t.date > maxDate) maxDate = t.date;
    }

    let cutoff = '';
    if (timeframe === '1M') cutoff = shiftIsoDate(maxDate, -30);
    else if (timeframe === '3M') cutoff = shiftIsoDate(maxDate, -90);
    else if (timeframe === '6M') cutoff = shiftIsoDate(maxDate, -180);
    else if (timeframe === '1Y') cutoff = shiftIsoDate(maxDate, -365);

    const scoped = cutoff ? eligible.filter((t) => t.date >= cutoff) : eligible;
    const useDaily = timeframe === '1M';
    const buckets = new Map<string, { credit: number; debit: number }>();

    for (const t of scoped) {
      const key = useDaily ? t.date : t.date.slice(0, 7);
      const b = buckets.get(key) ?? { credit: 0, debit: 0 };
      b.credit += t.credit;
      b.debit += t.debit;
      buckets.set(key, b);
    }

    const sorted = Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, v]) => ({
        key,
        label: useDaily ? formatDisplayDate(key).slice(0, 6) : formatMonthLabel(key),
        credit: Math.round(v.credit),
        debit: Math.round(v.debit),
      }));

    if (sorted.length === 1) {
      return [{ key: 'prev', label: 'Start', credit: 0, debit: 0 }, sorted[0]!];
    }
    return sorted;
  }, [transactions, excludeSelfTransfers, timeframe]);

  const savingsRate =
    stats.totalCredit > 0
      ? ((stats.netCashFlow / stats.totalCredit) * 100).toFixed(1)
      : null;

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Left: Vibrant Purple-to-Indigo Gradient Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#9333ea] via-[#6366f1] to-[#3730a3] p-6 shadow-[0_20px_50px_-20px_rgba(147,51,234,0.65)] lg:col-span-5">
        {/* Radial gloss highlights */}
        <div className="pointer-events-none absolute -top-20 -left-12 h-52 w-52 rounded-full bg-[#e879f9]/35 blur-3xl" />
        <div className="pointer-events-none absolute -right-12 -bottom-20 h-56 w-56 rounded-full bg-[#22d3ee]/30 blur-3xl" />

        {/* Floating 3D-style abstract shapes */}
        <svg
          viewBox="0 0 220 220"
          className="pointer-events-none absolute -right-6 -bottom-6 h-48 w-48 opacity-85 sm:h-52 sm:w-52"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="orb1" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#f5d0fe" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#c084fc" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#581c87" stopOpacity="0.25" />
            </radialGradient>
            <radialGradient id="orb2" cx="30%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#cffafe" stopOpacity="0.9" />
              <stop offset="60%" stopColor="#22d3ee" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.2" />
            </radialGradient>
          </defs>
          <circle cx="135" cy="115" r="54" fill="url(#orb1)" />
          <ellipse
            cx="135"
            cy="118"
            rx="78"
            ry="20"
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="2.5"
            transform="rotate(-18 135 118)"
          />
          <circle cx="72" cy="158" r="24" fill="url(#orb2)" />
          <rect
            x="148"
            y="38"
            width="36"
            height="36"
            rx="10"
            fill="rgba(255,255,255,0.16)"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="1.5"
            transform="rotate(22 166 56)"
          />
          <circle cx="185" cy="155" r="9" fill="#fde68a" fillOpacity="0.85" />
        </svg>

        <div className="relative z-10 flex h-full flex-col justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm ${
                  deskMode === 'real'
                    ? 'border-emerald-300/40 bg-emerald-500/25 text-emerald-100'
                    : 'border-fuchsia-300/40 bg-white/15 text-white'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    deskMode === 'real'
                      ? 'bg-emerald-300 shadow-[0_0_8px_#6ee7b7]'
                      : 'bg-fuchsia-200 shadow-[0_0_8px_#f5d0fe]'
                  }`}
                />
                {deskMode === 'real' ? 'LIVE REAL DATA' : 'SANDBOX DEMO'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-medium text-indigo-100 backdrop-blur-sm">
                <ShieldCheck className="h-3 w-3" />
                100% Local
              </span>
            </div>

            <h2 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-[26px] sm:leading-tight">
              Your Financial Pulse
            </h2>

            {hasData ? (
              <div className="mt-3 space-y-1">
                <p className="text-xs font-medium text-indigo-100/90">
                  Net Cash Flow ({excludeSelfTransfers ? 'True Expense Mode' : 'Raw Mode'})
                </p>
                <p className="font-money text-3xl font-bold tracking-tight text-white">
                  {formatINRSigned(stats.netCashFlow, false)}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] text-indigo-100/90">
                  {savingsRate !== null && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 font-semibold text-white">
                      {savingsRate}% saved
                    </span>
                  )}
                  <span className="font-money">
                    {stats.excludedCount} self-transfers removed
                  </span>
                </div>
                {activeDateRange.start && activeDateRange.end && (
                  <p className="pt-0.5 text-[10px] font-medium text-indigo-100/75">
                    {formatDisplayDate(activeDateRange.start)} –{' '}
                    {formatDisplayDate(activeDateRange.end)}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2.5 max-w-xs text-xs leading-relaxed text-indigo-100/90">
                Real Desk starts clean with zero mock entries. Upload Bank, PhonePe, or Slice
                statements, log a live payment, or explore the isolated Demo Desk.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {hasData ? (
              <>
                <button
                  type="button"
                  onClick={onUploadClick}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#4c1d95] shadow-lg transition hover:scale-[1.02] hover:bg-indigo-50 active:scale-[0.98]"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  Upload Statement
                </button>
                <button
                  type="button"
                  onClick={onOpenLinkPay}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  Link Payment
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onUploadClick}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#4c1d95] shadow-lg transition hover:scale-[1.02] hover:bg-indigo-50"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  Upload Statement
                </button>
                <button
                  type="button"
                  onClick={onSwitchToDemo}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Explore Demo Desk
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right: Glowing Dual-Line Credit vs Debit Trend Chart */}
      <div className="glass-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Credit vs. Debit Trend</h3>
            <div className="mt-1 flex items-center gap-4 text-[11px] font-medium text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#c084fc] shadow-[0_0_8px_#c084fc]" />
                Credit ({formatINRCompact(stats.totalCredit)})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#22d3ee] shadow-[0_0_8px_#22d3ee]" />
                Debit ({formatINRCompact(stats.totalDebit)})
              </span>
            </div>
          </div>

          {/* Timeframe Pill Toggles */}
          <div className="inline-flex items-center gap-0.5 rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
            {(['1M', '3M', '6M', '1Y', 'ALL'] as HeroTimeframe[]).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide transition ${
                  timeframe === tf
                    ? 'bg-gradient-to-r from-[#a855f7] to-[#6366f1] text-white shadow-[0_0_12px_-2px_rgba(168,85,247,0.75)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        <div className="h-[225px] w-full">
          {chartSeries.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-white/10 text-center text-xs text-slate-400">
              <p>No transactions in {deskMode === 'real' ? 'Real Desk' : 'Demo Desk'} yet.</p>
              <button
                type="button"
                onClick={deskMode === 'real' ? onSwitchToDemo : onUploadClick}
                className="mt-2 font-semibold text-[#c084fc] hover:text-white"
              >
                {deskMode === 'real'
                  ? 'Switch to Demo Desk to preview charts →'
                  : 'Upload statements to get started →'}
              </button>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartSeries}
                margin={{ top: 10, right: 12, left: -4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="creditGlowFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a855f7" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#a855f7" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="debitGlowFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.0} />
                  </linearGradient>
                  <filter id="glowPurple" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter id="glowCyan" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(255,255,255,0.06)"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) => formatINRCompact(v)}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip content={<HeroTooltip />} />
                <Area
                  type="monotone"
                  dataKey="credit"
                  stroke="#c084fc"
                  strokeWidth={2.5}
                  fill="url(#creditGlowFill)"
                  dot={false}
                  activeDot={{ r: 5, fill: '#c084fc', stroke: '#fff', strokeWidth: 2 }}
                  style={{ filter: 'url(#glowPurple)' }}
                />
                <Area
                  type="monotone"
                  dataKey="debit"
                  stroke="#22d3ee"
                  strokeWidth={2.5}
                  fill="url(#debitGlowFill)"
                  dot={false}
                  activeDot={{ r: 5, fill: '#22d3ee', stroke: '#fff', strokeWidth: 2 }}
                  style={{ filter: 'url(#glowCyan)' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
};
