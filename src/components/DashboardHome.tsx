import React, { useMemo, useState } from 'react';
import { RotateCcw, UploadCloud, Zap } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  ACCOUNT_SOURCE_SHORT,
  type AccountBreakdownRow,
  type AccountSource,
  type ClassifiedTransaction,
  type DashboardKPIStats,
  type DatePreset,
  type DeskMode,
  type MonthlyChartDatum,
  type PayeeSummary,
} from '../types';
import {
  formatDisplayDate,
  formatINR,
  formatINRCompact,
  formatINRSigned,
  getDayDiff,
  shiftIsoDate,
} from '../utils/formatters';
import { PayeeAvatar } from './PayeesView';

interface DashboardHomeProps {
  deskMode: DeskMode;
  hasData: boolean;
  stats: DashboardKPIStats;
  transactions: ClassifiedTransaction[];
  allDeskTransactions: ClassifiedTransaction[];
  monthlySeries: MonthlyChartDatum[];
  accountBreakdown: AccountBreakdownRow[];
  payees: PayeeSummary[];
  activeDateRange: { start: string; end: string };
  datePreset: DatePreset;
  selectedSources: AccountSource[];
  excludeSelfTransfers: boolean;
  onSelectDatePreset: (preset: Exclude<DatePreset, 'custom'>) => void;
  onSelectAccount: (src: AccountSource | 'all') => void;
  onToggleExcludeSelfTransfers: (exclude: boolean) => void;
  onResetFilters: () => void;
  onSelectPayee: (key: string) => void;
  onOpenStatements: () => void;
  onOpenLinkPay: () => void;
  onSwitchToDemo: () => void;
}

interface SparkPoint {
  label: string;
  credit: number;
  debit: number;
}

interface SparkTooltipProps {
  active?: boolean;
  payload?: { payload?: SparkPoint }[];
}

const MiniLineTooltip: React.FC<SparkTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;
  return (
    <div className="rounded-xl border border-[#2E2E35] bg-[#141416] px-3 py-2 text-[11px]">
      <p className="mb-1 font-semibold text-white">{pt.label}</p>
      <p className="font-money text-[#A3F055]">Cr {formatINRCompact(pt.credit)}</p>
      <p className="font-money text-[#FF9F2E]">Dr {formatINRCompact(pt.debit)}</p>
    </div>
  );
};

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  deskMode,
  hasData,
  stats,
  transactions,
  allDeskTransactions,
  monthlySeries,
  accountBreakdown,
  payees,
  activeDateRange,
  datePreset,
  selectedSources,
  excludeSelfTransfers,
  onSelectDatePreset,
  onSelectAccount,
  onToggleExcludeSelfTransfers,
  onResetFilters,
  onSelectPayee,
  onOpenStatements,
  onOpenLinkPay,
  onSwitchToDemo,
}) => {
  const [capsuleMode, setCapsuleMode] = useState<'account' | 'month'>('account');
  const [timelineMode, setTimelineMode] = useState<'payees' | 'recent'>('payees');

  // Compute Credit Growth % (latest vs prior equal-length period OR latest month vs prior month)
  const creditGrowthPct = useMemo<number | null>(() => {
    if (monthlySeries.length >= 2) {
      const last = monthlySeries[monthlySeries.length - 1]!.credit;
      const prior = monthlySeries[monthlySeries.length - 2]!.credit;
      if (prior > 0) return Math.round(((last - prior) / prior) * 1000) / 10;
    }
    const { start, end } = activeDateRange;
    if (start && end && allDeskTransactions.length > 0) {
      const span = Math.max(1, getDayDiff(end, start) + 1);
      const prevEnd = shiftIsoDate(start, -1);
      const prevStart = shiftIsoDate(prevEnd, -(span - 1));
      let prevCr = 0;
      for (const t of allDeskTransactions) {
        if (excludeSelfTransfers && t.status === 'self-transfer') continue;
        if (t.date >= prevStart && t.date <= prevEnd) prevCr += t.credit;
      }
      if (prevCr > 0) return Math.round(((stats.totalCredit - prevCr) / prevCr) * 1000) / 10;
    }
    return null;
  }, [monthlySeries, activeDateRange, allDeskTransactions, excludeSelfTransfers, stats.totalCredit]);

  // Minimal dual-line sparkline points
  const sparkData = useMemo<SparkPoint[]>(() => {
    if (monthlySeries.length === 0) {
      return [
        { label: '—', credit: 0, debit: 0 },
        { label: '—', credit: 0, debit: 0 },
      ];
    }
    if (monthlySeries.length === 1) {
      return [
        { label: 'Start', credit: 0, debit: 0 },
        {
          label: monthlySeries[0]!.label,
          credit: monthlySeries[0]!.credit,
          debit: monthlySeries[0]!.debit,
        },
      ];
    }
    return monthlySeries.map((m) => ({
      label: m.label,
      credit: m.credit,
      debit: m.debit,
    }));
  }, [monthlySeries]);

  // Signature Dot-Matrix Visualization (70 circles: 14 cols × 5 rows representing recent 70 days)
  const dotMatrix = useMemo(() => {
    const totalDots = 70;
    const anchor = activeDateRange.end || new Date().toISOString().slice(0, 10);
    const byDay = new Map<string, { debit: number; credit: number }>();
    let maxDebit = 0;

    for (const t of transactions) {
      if (excludeSelfTransfers && t.status === 'self-transfer') continue;
      const entry = byDay.get(t.date) ?? { debit: 0, credit: 0 };
      entry.debit += t.debit;
      entry.credit += t.credit;
      byDay.set(t.date, entry);
      if (entry.debit > maxDebit) maxDebit = entry.debit;
    }

    return Array.from({ length: totalDots }, (_, idx) => {
      const date = shiftIsoDate(anchor, -(totalDots - 1 - idx));
      const d = byDay.get(date);
      if (!d || (d.debit === 0 && d.credit === 0)) {
        return { date, color: '#242428', title: `${date}: No activity` };
      }
      if (d.credit > d.debit) {
        return {
          date,
          color: '#A3F055',
          title: `${date}: +${formatINR(d.credit, false)} inflow`,
        };
      }
      const ratio = maxDebit > 0 ? d.debit / maxDebit : 0;
      if (ratio >= 0.65) {
        return {
          date,
          color: '#FFFFFF',
          title: `${date}: ${formatINR(d.debit, false)} peak debit`,
        };
      }
      return {
        date,
        color: '#FF9F2E',
        title: `${date}: ${formatINR(d.debit, false)} debit`,
      };
    });
  }, [transactions, activeDateRange.end, excludeSelfTransfers]);

  // Signature Vertical Pill / Capsule Stacked Chart data
  const capsuleColumns = useMemo(() => {
    if (capsuleMode === 'account') {
      const activeSources: AccountSource[] = ['bank', 'phonepe', 'slice', 'other'];
      const map = new Map(accountBreakdown.map((r) => [r.source, r]));
      return activeSources.map((src) => {
        const row = map.get(src);
        const cr = row?.credit ?? 0;
        const dr = row?.debit ?? 0;
        const xf = row?.transferCount ?? 0;
        const crCount = transactions.filter(
          (t) =>
            t.source === src &&
            t.credit > 0 &&
            (!excludeSelfTransfers || t.status !== 'self-transfer'),
        ).length;
        const drCount = transactions.filter(
          (t) =>
            t.source === src &&
            t.debit > 0 &&
            (!excludeSelfTransfers || t.status !== 'self-transfer'),
        ).length;
        return {
          key: src,
          label: ACCOUNT_SOURCE_SHORT[src],
          segments: [
            { color: '#A3F055', text: cr > 0 ? formatINRCompact(cr) : `${crCount}`, val: cr },
            { color: '#FFFFFF', text: `${xf} xf`, val: xf * 1000 },
            { color: '#FF9F2E', text: dr > 0 ? formatINRCompact(dr) : `${drCount}`, val: dr },
          ],
          totalRaw: cr + dr + xf * 1000,
        };
      });
    }

    // Monthly mode (up to last 8 months for crisp spacing)
    const slice = monthlySeries.slice(-8);
    return slice.map((m) => ({
      key: m.monthKey,
      label: m.label.split(' ')[0] ?? m.label,
      segments: [
        { color: '#A3F055', text: m.credit > 0 ? formatINRCompact(m.credit) : '—', val: m.credit },
        { color: '#FFFFFF', text: m.excluded > 0 ? formatINRCompact(m.excluded) : '0', val: m.excluded },
        { color: '#FF9F2E', text: m.debit > 0 ? formatINRCompact(m.debit) : '—', val: m.debit },
      ],
      totalRaw: m.credit + m.debit + m.excluded,
    }));
  }, [capsuleMode, accountBreakdown, monthlySeries, transactions, excludeSelfTransfers]);

  // Tall Right Timeline Card entries
  const timelineRows = useMemo(() => {
    if (timelineMode === 'payees') {
      const top = payees.slice(0, 7);
      const maxVal = Math.max(...top.map((p) => Math.max(p.totalPaid, p.totalReceived)), 1);
      return top.map((p, idx) => {
        const dominant = Math.max(p.totalPaid, p.totalReceived);
        const isCredit = p.totalReceived > p.totalPaid;
        const isMajor = !isCredit && dominant >= maxVal * 0.45 && idx < 2;
        const bg = isCredit ? '#A3F055' : isMajor ? '#FFFFFF' : '#FF9F2E';
        const shortDate = p.lastDate
          ? `${p.lastDate.slice(8, 10)}.${p.lastDate.slice(5, 7)}`
          : '—';
        const widthPct = Math.max(46, Math.min(96, (dominant / maxVal) * 88 + 12));
        const offsetPct = (idx % 3) * 4;
        return {
          id: p.key,
          payeeKey: p.key,
          yLabel: shortDate,
          avatar: p,
          barText: `${p.name} · ${formatINRCompact(dominant)}`,
          bg,
          widthPct: Math.min(widthPct, 100 - offsetPct),
          offsetPct,
          amount: dominant,
        };
      });
    }

    // Recent dates mode (latest 8 entries including self-transfers so user sees all 3 colors!)
    const recent = [...transactions]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8);
    const maxVal = Math.max(...recent.map((t) => Math.max(t.debit, t.credit)), 1);
    return recent.map((t, idx) => {
      const amount = t.credit > 0 ? t.credit : t.debit;
      const isTransfer = t.status === 'self-transfer';
      const isCredit = t.credit > 0 && !isTransfer;
      const bg = isTransfer ? '#A3F055' : isCredit ? '#FFFFFF' : '#FF9F2E';
      const matchedPayee = payees.find((p) => p.name.toLowerCase() === t.merchant.toLowerCase());
      const shortDate = `${t.date.slice(8, 10)}.${t.date.slice(5, 7)}`;
      const widthPct = Math.max(46, Math.min(94, (amount / maxVal) * 78 + 20));
      const offsetPct = (idx % 3) * 5;
      return {
        id: t.id,
        payeeKey: matchedPayee?.key ?? null,
        yLabel: shortDate,
        avatar: matchedPayee ?? {
          name: t.merchant,
          emoji: undefined,
          initials: t.merchant.slice(0, 2).toUpperCase(),
          gradientFrom: '#141416',
          gradientTo: '#141416',
        },
        barText: `${t.merchant} · ${formatINRCompact(amount)}`,
        bg,
        widthPct: Math.min(widthPct, 100 - offsetPct),
        offsetPct,
        amount,
      };
    });
  }, [timelineMode, payees, transactions]);

  const timelineTotal = useMemo(
    () => timelineRows.reduce((s, r) => s + r.amount, 0),
    [timelineRows],
  );

  const singleAccountValue = selectedSources.length === 1 ? selectedSources[0]! : 'all';

  return (
    <div className="space-y-5">
      {/* Header Row: Bold Uppercase Desk Title + 3 Filter Dropdown Pills + Reset Icon */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl leading-none tracking-tight text-white sm:text-4xl">
            {deskMode === 'real' ? 'REAL DESK' : 'DEMO DESK'}
          </h1>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
              deskMode === 'real'
                ? 'border-[#A3F055]/40 bg-[#A3F055]/10 text-[#A3F055]'
                : 'border-[#FF9F2E]/40 bg-[#FF9F2E]/10 text-[#FF9F2E]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                deskMode === 'real' ? 'bg-[#A3F055]' : 'bg-[#FF9F2E]'
              }`}
            />
            {deskMode === 'real' ? 'LIVE REAL DATA' : 'SANDBOX DEMO'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Dropdown Pill */}
          <select
            value={datePreset === 'custom' ? 'full-year' : datePreset}
            onChange={(e) =>
              onSelectDatePreset(e.target.value as Exclude<DatePreset, 'custom'>)
            }
            aria-label="Date range filter"
            className="matte-pill rounded-full px-3.5 py-2 text-xs font-medium text-white outline-none transition hover:border-[#3A3A42] focus:border-[#A3F055]"
          >
            <option value="full-year" className="bg-[#141416]">
              Date: Full Year
            </option>
            <option value="last-30" className="bg-[#141416]">
              Date: Last 30 Days
            </option>
            <option value="this-quarter" className="bg-[#141416]">
              Date: This Quarter
            </option>
            <option value="this-month" className="bg-[#141416]">
              Date: This Month
            </option>
          </select>

          {/* Account Dropdown Pill */}
          <select
            value={singleAccountValue}
            onChange={(e) =>
              onSelectAccount(e.target.value as AccountSource | 'all')
            }
            aria-label="Account source filter"
            className="matte-pill rounded-full px-3.5 py-2 text-xs font-medium text-white outline-none transition hover:border-[#3A3A42] focus:border-[#A3F055]"
          >
            <option value="all" className="bg-[#141416]">
              Account: All
            </option>
            <option value="bank" className="bg-[#141416]">
              Account: Bank
            </option>
            <option value="phonepe" className="bg-[#141416]">
              Account: PhonePe
            </option>
            <option value="slice" className="bg-[#141416]">
              Account: Slice
            </option>
            <option value="other" className="bg-[#141416]">
              Account: Other
            </option>
          </select>

          {/* Mode Dropdown Pill */}
          <select
            value={excludeSelfTransfers ? 'true-expense' : 'raw'}
            onChange={(e) =>
              onToggleExcludeSelfTransfers(e.target.value === 'true-expense')
            }
            aria-label="Self-transfer mode"
            className="matte-pill rounded-full px-3.5 py-2 text-xs font-medium text-white outline-none transition hover:border-[#3A3A42] focus:border-[#A3F055]"
          >
            <option value="true-expense" className="bg-[#141416]">
              Mode: Exclude Self-Transfers
            </option>
            <option value="raw" className="bg-[#141416]">
              Mode: Raw Totals
            </option>
          </select>

          {/* Reset Filters Circular Button */}
          <button
            type="button"
            onClick={onResetFilters}
            title="Reset all filters"
            aria-label="Reset filters"
            className="matte-pill flex h-9 w-9 items-center justify-center rounded-full text-[#8E8E93] transition hover:border-white hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Empty Real Desk Quick Action Strip */}
      {!hasData && (
        <div className="matte-card flex flex-wrap items-center justify-between gap-4 border-dashed border-[#2F2F36] px-6 py-5">
          <div>
            <p className="font-display text-base text-white">
              REAL DESK IS CLEAN &amp; READY
            </p>
            <p className="mt-0.5 text-xs text-[#8E8E93]">
              Drop Bank, PhonePe, or Slice statements (CSV/XLSX/PDF), log a UPI/SMS payment,
              or switch to Demo Desk to explore sample analytics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenStatements}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#A3F055] px-4 py-2 text-xs font-bold text-[#0B0B0C] transition hover:brightness-110"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Upload Statement
            </button>
            <button
              type="button"
              onClick={onOpenLinkPay}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-4 py-2 text-xs font-semibold text-white hover:border-white"
            >
              <Zap className="h-3.5 w-3.5 text-[#FF9F2E]" />
              Link Payment
            </button>
            <button
              type="button"
              onClick={onSwitchToDemo}
              className="rounded-full border border-[#FF9F2E]/40 bg-[#FF9F2E]/10 px-4 py-2 text-xs font-semibold text-[#FF9F2E] hover:bg-[#FF9F2E]/20"
            >
              Open Demo Desk →
            </button>
          </div>
        </div>
      )}

      {/* Exact Nixtio Reference 2-Column Main Grid */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* LEFT COLUMN (2-Row Bento Grid) */}
        <div className="flex flex-col gap-5 xl:col-span-7">
          {/* Top Row: CREDIT/INFLOW + DEBIT/OUTFLOW */}
          <div className="grid gap-5 sm:grid-cols-2">
            {/* Top-Left Card: CREDIT / INFLOW */}
            <section className="matte-card matte-card-hover flex flex-col justify-between p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm tracking-wider text-[#8E8E93]">
                    CREDIT / INFLOW
                  </h2>
                  <span className="font-money rounded-full bg-[#1F1F23] px-2 py-0.5 text-[10px] font-semibold text-[#A3F055]">
                    {stats.activeTransactionCount} txns
                  </span>
                </div>

                {/* Stacked Metrics */}
                <div className="mt-4 space-y-3">
                  <div>
                    <p className="flex items-baseline gap-2">
                      <span className="font-money text-3xl font-bold tracking-tight text-white">
                        {formatINRCompact(stats.totalCredit)}
                      </span>
                      <span className="text-[11px] font-bold text-[#A3F055]">▲</span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#8E8E93]">
                      Total Credit ({formatINR(stats.totalCredit, false)})
                    </p>
                  </div>

                  <div>
                    <p className="flex items-baseline gap-2">
                      <span className="font-money text-2xl font-bold tracking-tight text-white">
                        {creditGrowthPct !== null
                          ? `${creditGrowthPct > 0 ? '+' : ''}${creditGrowthPct}%`
                          : '0.0%'}
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          (creditGrowthPct ?? 0) >= 0 ? 'text-[#A3F055]' : 'text-[#FF9F2E]'
                        }`}
                      >
                        {(creditGrowthPct ?? 0) >= 0 ? '▲' : '▼'}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#8E8E93]">Growth vs Prior Period</p>
                  </div>
                </div>
              </div>

              {/* Minimal Dual-Line Recharts Sparkline (NO gridlines, NO boxes) */}
              <div className="mt-4 h-[76px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sparkData} margin={{ top: 6, right: 4, left: 4, bottom: 2 }}>
                    <Tooltip content={<MiniLineTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="credit"
                      stroke="#A3F055"
                      strokeWidth={2.4}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="debit"
                      stroke="#FF9F2E"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Top-Center Card: DEBIT / OUTFLOW */}
            <section className="matte-card matte-card-hover flex flex-col justify-between p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm tracking-wider text-[#8E8E93]">
                    DEBIT / OUTFLOW
                  </h2>
                  <span className="font-money rounded-full bg-[#1F1F23] px-2 py-0.5 text-[10px] font-semibold text-[#FF9F2E]">
                    {stats.excludedCount} xf excl.
                  </span>
                </div>

                {/* Stacked Metrics */}
                <div className="mt-4 space-y-3">
                  <div>
                    <p className="flex items-baseline gap-2">
                      <span className="font-money text-3xl font-bold tracking-tight text-white">
                        {formatINRCompact(stats.totalDebit)}
                      </span>
                      <span className="text-[11px] font-bold text-[#FF9F2E]">▼</span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#8E8E93]">
                      Total Debit ({formatINR(stats.totalDebit, false)})
                    </p>
                  </div>

                  <div>
                    <p className="flex items-baseline gap-2">
                      <span className="font-money text-2xl font-bold tracking-tight text-white">
                        {formatINRSigned(stats.netCashFlow, false)}
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          stats.netCashFlow >= 0 ? 'text-[#A3F055]' : 'text-[#FF9F2E]'
                        }`}
                      >
                        {stats.netCashFlow >= 0 ? '▲' : '▼'}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#8E8E93]">Net Savings</p>
                  </div>
                </div>
              </div>

              {/* Signature Dot-Matrix Daily Spend Intensity Grid */}
              <div className="mt-5">
                <div className="grid grid-cols-14 gap-1.5" role="img" aria-label="Daily spend intensity dot matrix">
                  {dotMatrix.map((dot) => (
                    <span
                      key={dot.date}
                      title={dot.title}
                      className="aspect-square w-full rounded-full transition hover:scale-125"
                      style={{ backgroundColor: dot.color }}
                    />
                  ))}
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[10px] text-[#8E8E93]">
                  <span>Last 70 days intensity</span>
                  <span className="inline-flex items-center gap-2">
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
            </section>
          </div>

          {/* Bottom Wide Card: WALLET & ACCOUNT BREAKDOWN (Vertical Pill / Capsule Stacked Chart) */}
          <section className="matte-card matte-card-hover p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm tracking-wider text-[#8E8E93]">
                  WALLET &amp; ACCOUNT BREAKDOWN
                </h2>
                <p className="mt-0.5 text-[11px] text-[#8E8E93]">
                  Capsule stacks comparing Credits, Self-Transfers &amp; Debits
                </p>
              </div>
              <div className="inline-flex rounded-full border border-[#26262A] bg-[#1A1A1D] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCapsuleMode('account')}
                  className={`rounded-full px-3 py-1 transition ${
                    capsuleMode === 'account'
                      ? 'bg-white text-[#0B0B0C]'
                      : 'text-[#8E8E93] hover:text-white'
                  }`}
                >
                  By Account
                </button>
                <button
                  type="button"
                  onClick={() => setCapsuleMode('month')}
                  className={`rounded-full px-3 py-1 transition ${
                    capsuleMode === 'month'
                      ? 'bg-white text-[#0B0B0C]'
                      : 'text-[#8E8E93] hover:text-white'
                  }`}
                >
                  By Month
                </button>
              </div>
            </div>

            {capsuleColumns.length === 0 ? (
              <div className="flex h-[200px] items-center justify-center rounded-2xl border border-dashed border-[#26262A] text-xs text-[#8E8E93]">
                No account breakdown available yet.
              </div>
            ) : (
              <div className="overflow-x-auto pb-1">
                <div
                  className={`grid min-w-[420px] gap-4 ${
                    capsuleColumns.length <= 4 ? 'grid-cols-4' : 'grid-cols-8'
                  }`}
                >
                  {capsuleColumns.map((col) => {
                    const maxCol = Math.max(...capsuleColumns.map((c) => c.totalRaw), 1);
                    return (
                      <div key={col.key} className="flex flex-col items-center gap-2.5">
                        {/* Vertical dark track slot */}
                        <div className="flex h-[184px] w-full max-w-[84px] flex-col justify-end gap-1.5 rounded-full bg-[#1B1B1F] p-1.5">
                          {col.segments.map((seg, idx) => {
                            const heightPx =
                              seg.val > 0
                                ? Math.max(30, Math.min(72, Math.round((seg.val / maxCol) * 110)))
                                : 26;
                            return (
                              <React.Fragment key={idx}>
                                <div
                                  className="flex w-full items-center justify-center rounded-full px-1 text-[10px] font-bold text-[#0B0B0C] transition hover:brightness-105"
                                  style={{
                                    backgroundColor: seg.val > 0 ? seg.color : '#26262A',
                                    color: seg.val > 0 ? '#0B0B0C' : '#8E8E93',
                                    height: `${heightPx}px`,
                                  }}
                                  title={`${col.label}: ${seg.text}`}
                                >
                                  <span className="font-money truncate">{seg.text}</span>
                                </div>
                                {idx < col.segments.length - 1 && (
                                  <div className="flex justify-center">
                                    <span className="h-1 w-1 rounded-full bg-[#3A3A40]" />
                                  </div>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>
                        <span className="text-[11px] font-semibold text-[#8E8E93]">
                          {col.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Legend Row */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#222226] pt-4 text-xs">
              <div className="flex flex-wrap items-center gap-4 text-[#8E8E93]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#A3F055]" />
                  Credits / Inflow
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FF9F2E]" />
                  Debits / Outflow
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-white" />
                  Self-Transfers
                </span>
              </div>
              <span className="font-money font-bold text-white">
                Net: {formatINRSigned(stats.netCashFlow, false)}
              </span>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (Tall Timeline Card: PAYEES & SPENDS TIMELINE) */}
        <section className="matte-card matte-card-hover flex flex-col justify-between p-6 xl:col-span-5">
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm tracking-wider text-[#8E8E93]">
                  PAYEES &amp; SPENDS TIMELINE
                </h2>
                <p className="mt-0.5 text-[11px] text-[#8E8E93]">
                  Click any capsule to inspect Credits &amp; Debits
                </p>
              </div>
              <div className="inline-flex rounded-full border border-[#26262A] bg-[#1A1A1D] p-0.5 text-[10px] font-semibold">
                <button
                  type="button"
                  onClick={() => setTimelineMode('payees')}
                  className={`rounded-full px-2.5 py-1 transition ${
                    timelineMode === 'payees'
                      ? 'bg-white text-[#0B0B0C]'
                      : 'text-[#8E8E93] hover:text-white'
                  }`}
                >
                  Top Payees
                </button>
                <button
                  type="button"
                  onClick={() => setTimelineMode('recent')}
                  className={`rounded-full px-2.5 py-1 transition ${
                    timelineMode === 'recent'
                      ? 'bg-white text-[#0B0B0C]'
                      : 'text-[#8E8E93] hover:text-white'
                  }`}
                >
                  Recent Dates
                </button>
              </div>
            </div>

            {timelineRows.length === 0 ? (
              <div className="flex h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#26262A] px-4 text-center text-xs text-[#8E8E93]">
                <p>No payee timeline entries yet.</p>
                <p className="mt-1">Upload statements or log a quick payment.</p>
              </div>
            ) : (
              <div className="overflow-x-auto pb-2">
                <div className="relative min-w-[300px] space-y-3.5">
                  {/* Faint vertical dashed guide lines */}
                  <div className="pointer-events-none absolute inset-y-0 right-0 left-12 grid grid-cols-5">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <div key={i} className="border-l border-dashed border-[#26262A]" />
                    ))}
                  </div>

                  {timelineRows.map((row) => (
                    <div key={row.id} className="relative z-10 flex items-center gap-3">
                      <span className="font-money w-10 shrink-0 text-[11px] font-medium text-[#8E8E93]">
                        {row.yLabel}
                      </span>

                      <div className="relative flex-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (row.payeeKey) onSelectPayee(row.payeeKey);
                          }}
                          style={{
                            marginLeft: `${row.offsetPct}%`,
                            width: `${row.widthPct}%`,
                            backgroundColor: row.bg,
                          }}
                          className="group flex h-10 items-center gap-2 rounded-full p-1 pr-3 text-left transition hover:brightness-105 active:scale-[0.99]"
                          title={row.barText}
                        >
                          <div className="shrink-0">
                            <PayeeAvatar payee={row.avatar} size="xs" />
                          </div>
                          <span className="font-money truncate text-[11px] font-bold text-[#0B0B0C]">
                            {row.barText}
                          </span>
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Faint X-axis scale */}
                  <div className="mt-2 flex justify-between pl-12 text-[10px] text-[#5C5C64]">
                    <span>0</span>
                    <span>25%</span>
                    <span>50%</span>
                    <span>75%</span>
                    <span>Max</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Legend Row */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#222226] pt-4 text-xs">
            <div className="flex flex-wrap items-center gap-3.5 text-[#8E8E93]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF9F2E]" />
                Spends
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#A3F055]" />
                Credits / Transfers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-white" />
                Major Bills
              </span>
            </div>
            <span className="font-money font-bold text-white">
              Total: {formatINR(timelineTotal, false)}
            </span>
          </div>
        </section>
      </div>

      {/* Date range footer chip */}
      {hasData && activeDateRange.start && activeDateRange.end && (
        <p className="text-right text-[11px] text-[#8E8E93]">
          Active span: {formatDisplayDate(activeDateRange.start)} –{' '}
          {formatDisplayDate(activeDateRange.end)}
        </p>
      )}
    </div>
  );
};
