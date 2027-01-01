import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  Flame,
  Gauge,
  Landmark,
  PieChart as PieChartIcon,
  Printer,
  Repeat,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ACCOUNT_SOURCE_SHORT,
  type AccountBreakdownRow,
  type CashflowMetrics,
  type CategorySummary,
  type DashboardKPIStats,
  type DuplicateAlert,
  type MonthlyChartDatum,
  type RecurringBill,
  type SpendingCategory,
} from '../types';
import { CATEGORY_META } from '../utils/categorizer';
import { formatDisplayDate, formatINR, formatINRCompact } from '../utils/formatters';

interface AnalyticsViewProps {
  stats: DashboardKPIStats;
  cashflowMetrics: CashflowMetrics;
  monthlySeries: MonthlyChartDatum[];
  categorySummaries: CategorySummary[];
  accountBreakdown: AccountBreakdownRow[];
  recurringBills: RecurringBill[];
  duplicateAlerts: DuplicateAlert[];
  excludeSelfTransfers: boolean;
  onFilterCategoryInLedger: (cat: SpendingCategory) => void;
  onExcludeDuplicateTxn: (txnId: string) => void;
  onPrintReport: () => void;
}

interface BarTooltipProps {
  active?: boolean;
  label?: string;
  payload?: { payload?: MonthlyChartDatum }[];
}

const MonthlyBarTooltip: React.FC<BarTooltipProps> = ({ active, label, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  return (
    <div className="min-w-[180px] rounded-xl border border-white/15 bg-[#191625]/95 p-3 text-xs shadow-2xl backdrop-blur-md">
      <p className="mb-1.5 font-semibold text-white">{label}</p>
      <div className="space-y-1">
        <div className="flex justify-between gap-4">
          <span className="text-purple-300">Credit</span>
          <span className="font-money font-semibold text-white">
            {formatINR(d.credit, false)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-cyan-300">Debit</span>
          <span className="font-money font-semibold text-white">
            {formatINR(d.debit, false)}
          </span>
        </div>
      </div>
    </div>
  );
};

interface DonutTooltipProps {
  active?: boolean;
  payload?: { payload?: CategorySummary }[];
}

const DonutTooltip: React.FC<DonutTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  return (
    <div className="rounded-xl border border-white/15 bg-[#191625]/95 px-3 py-2 text-xs shadow-2xl backdrop-blur-md">
      <p className="font-semibold text-white">{d.category}</p>
      <p className="font-money mt-0.5 text-slate-300">
        {formatINR(d.amount, false)} ({d.sharePct.toFixed(1)}%)
      </p>
    </div>
  );
};

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  stats,
  cashflowMetrics,
  monthlySeries,
  categorySummaries,
  accountBreakdown,
  recurringBills,
  duplicateAlerts,
  excludeSelfTransfers,
  onFilterCategoryInLedger,
  onExcludeDuplicateTxn,
  onPrintReport,
}) => {
  const recurringMonthlyTotal = recurringBills.reduce(
    (s, r) => s + r.averageAmount,
    0,
  );

  return (
    <div className="space-y-5">
      {/* Header action strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Smart Cashflow Metrics</h2>
          <p className="text-xs text-slate-400">
            Computed over {cashflowMetrics.spanDays} day
            {cashflowMetrics.spanDays === 1 ? '' : 's'} ({excludeSelfTransfers ? 'True Expense Mode' : 'Raw Mode'})
          </p>
        </div>
        <button
          type="button"
          onClick={onPrintReport}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white transition hover:border-[#c084fc]/50 hover:bg-white/[0.1]"
        >
          <Printer className="h-3.5 w-3.5 text-[#22d3ee]" />
          Print / Save PDF Report
        </button>
      </div>

      {/* 4 Smart Cashflow Metric Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Savings Rate</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`font-money mt-3 text-2xl font-bold ${
              cashflowMetrics.savingsRate !== null && cashflowMetrics.savingsRate >= 0
                ? 'text-emerald-300'
                : 'text-rose-300'
            }`}
          >
            {cashflowMetrics.savingsRate !== null
              ? `${cashflowMetrics.savingsRate.toFixed(1)}%`
              : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            (Credit − Debit) ÷ Credit
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Daily Average Spend</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
              <Gauge className="h-4 w-4" />
            </span>
          </div>
          <p className="font-money mt-3 text-2xl font-bold text-white">
            {formatINR(cashflowMetrics.dailyAverageSpend, false)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Across {cashflowMetrics.spanDays} days active range
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Highest Spend Day</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300">
              <Flame className="h-4 w-4" />
            </span>
          </div>
          <p className="font-money mt-3 text-2xl font-bold text-rose-300">
            {cashflowMetrics.highestSpendDay
              ? formatINR(cashflowMetrics.highestSpendDay.amount, false)
              : '₹0'}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-400">
            {cashflowMetrics.highestSpendDay
              ? `${formatDisplayDate(cashflowMetrics.highestSpendDay.date)} · ${cashflowMetrics.highestSpendDay.topMerchant}`
              : 'No spend days'}
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Recurring Commitments</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <Repeat className="h-4 w-4" />
            </span>
          </div>
          <p className="font-money mt-3 text-2xl font-bold text-[#d8b4fe]">
            {formatINR(recurringMonthlyTotal, false)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Est. monthly across {recurringBills.length} bill
            {recurringBills.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Category Donut + Monthly Credit/Debit Bar Chart */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="glass-card rounded-2xl p-5 lg:col-span-5">
          <div className="mb-3 flex items-center gap-2">
            <PieChartIcon className="h-4 w-4 text-[#c084fc]" />
            <h3 className="text-sm font-semibold text-white">Spending by Category</h3>
          </div>

          {categorySummaries.length === 0 ? (
            <div className="flex h-[260px] items-center justify-center text-xs text-slate-400">
              No categorized debits in range.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categorySummaries}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={62}
                      outerRadius={92}
                      paddingAngle={2.5}
                      stroke="rgba(19,17,28,0.8)"
                      strokeWidth={2}
                    >
                      {categorySummaries.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<DonutTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="max-h-[210px] space-y-1.5 overflow-y-auto pr-1">
                {categorySummaries.map((cat) => (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() => onFilterCategoryInLedger(cat.category)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.05] bg-white/[0.025] px-3 py-2 text-left text-xs transition hover:border-[#c084fc]/40 hover:bg-white/[0.06]"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate font-medium text-slate-100">
                        {cat.category}
                      </span>
                      <span className="text-[10px] text-slate-500">({cat.count})</span>
                    </span>
                    <span className="font-money shrink-0 font-semibold text-white">
                      {formatINR(cat.amount, false)}{' '}
                      <span className="text-[10px] font-normal text-slate-400">
                        {cat.sharePct.toFixed(1)}%
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Monthly Bar Chart + Account Breakdown */}
        <div className="space-y-4 lg:col-span-7">
          <div className="glass-card rounded-2xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#22d3ee]" />
                <h3 className="text-sm font-semibold text-white">
                  Monthly Credit vs. Debit
                </h3>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-medium text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#a855f7]" />
                  Credit
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#22d3ee]" />
                  Debit
                </span>
              </div>
            </div>

            <div className="h-[250px] w-full">
              {monthlySeries.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No data for chart.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={monthlySeries}
                    margin={{ top: 8, right: 8, left: -4, bottom: 0 }}
                    barGap={4}
                  >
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
                    <Tooltip
                      cursor={{ fill: 'rgba(168, 85, 247, 0.08)' }}
                      content={<MonthlyBarTooltip />}
                    />
                    <Bar
                      dataKey="credit"
                      fill="#a855f7"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={28}
                    />
                    <Bar
                      dataKey="debit"
                      fill="#22d3ee"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={28}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2">
              <Landmark className="h-4 w-4 text-[#c084fc]" />
              <h3 className="text-sm font-semibold text-white">Account-wise Breakdown</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="pb-2.5 pr-2">Account</th>
                    <th className="pb-2.5 px-2 text-right">Credit</th>
                    <th className="pb-2.5 px-2 text-right">Debit</th>
                    <th className="pb-2.5 pl-2 text-right">Transfers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {accountBreakdown.map((row) => (
                    <tr key={row.source} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 pr-2 font-semibold text-white">
                        {ACCOUNT_SOURCE_SHORT[row.source]}
                        <span className="ml-2 text-[10px] font-normal text-slate-400">
                          {row.transactionCount} txns
                        </span>
                      </td>
                      <td className="font-money px-2 py-2.5 text-right text-emerald-300">
                        {formatINR(row.credit, false)}
                      </td>
                      <td className="font-money px-2 py-2.5 text-right text-cyan-300">
                        {formatINR(row.debit, false)}
                      </td>
                      <td className="font-money py-2.5 pl-2 text-right text-[#c084fc]">
                        {row.transferCount}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-white/15 font-bold">
                    <td className="pt-2.5 pr-2 text-white">Total</td>
                    <td className="font-money px-2 pt-2.5 text-right text-emerald-300">
                      {formatINR(stats.totalCredit, false)}
                    </td>
                    <td className="font-money px-2 pt-2.5 text-right text-cyan-300">
                      {formatINR(stats.totalDebit, false)}
                    </td>
                    <td className="font-money pt-2.5 pl-2 text-right text-[#c084fc]">
                      {stats.excludedCount}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Duplicate Charge Alerts & Recurring Bills */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Potential Duplicate Charges */}
        <div
          id="duplicate-alerts-card"
          className="glass-card rounded-2xl border border-rose-500/20 p-5"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400" />
              <h3 className="text-sm font-semibold text-white">
                Potential Duplicate Charges (24h)
              </h3>
            </div>
            <span className="font-money rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
              {duplicateAlerts.length}
            </span>
          </div>

          {duplicateAlerts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 py-8 text-center text-xs text-slate-400">
              No accidental duplicate charges detected (same merchant + exact amount within 24 hours).
            </p>
          ) : (
            <div className="space-y-2.5">
              {duplicateAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{alert.merchant}</p>
                    <p className="mt-0.5 text-[11px] text-rose-200/80">
                      {formatDisplayDate(alert.dateA)} &amp; {formatDisplayDate(alert.dateB)} (
                      {alert.dayDiff === 0 ? 'same day' : '+1 day'}) ·{' '}
                      {ACCOUNT_SOURCE_SHORT[alert.sourceB]}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-money font-bold text-rose-200">
                      {formatINR(alert.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onExcludeDuplicateTxn(alert.txnIdB)}
                      className="rounded-full border border-rose-400/40 bg-rose-500/20 px-3 py-1 text-[10px] font-semibold text-rose-100 transition hover:bg-rose-500/40"
                    >
                      Exclude Duplicate
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recurring Bills & Subscriptions */}
        <div className="glass-card rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#22d3ee]" />
              <h3 className="text-sm font-semibold text-white">
                Recurring Bills &amp; Subscriptions
              </h3>
            </div>
            <span className="font-money rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
              {recurringBills.length}
            </span>
          </div>

          {recurringBills.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 py-8 text-center text-xs text-slate-400">
              Upload at least 2 months of statements to detect monthly recurring debits.
            </p>
          ) : (
            <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
              {recurringBills.map((bill) => {
                const catMeta = CATEGORY_META[bill.category];
                return (
                  <div
                    key={bill.merchant}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{bill.merchant}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                        <span
                          className={`rounded border px-1.5 py-0.2 font-medium ${catMeta.badgeClass}`}
                        >
                          {bill.category}
                        </span>
                        <span>{bill.monthsCount} mos</span>
                        <span>·</span>
                        <span>Next ~{formatDisplayDate(bill.nextExpectedDate)}</span>
                      </div>
                    </div>
                    <span className="font-money shrink-0 font-bold text-cyan-300">
                      {formatINR(bill.averageAmount, false)}
                      <span className="text-[10px] font-normal text-slate-400">/mo</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
