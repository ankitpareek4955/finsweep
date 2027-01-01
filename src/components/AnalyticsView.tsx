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
    <div className="min-w-[170px] rounded-2xl border border-[#2C2C32] bg-[#141416] p-3 text-xs">
      <p className="mb-1.5 font-bold text-white">{label}</p>
      <div className="space-y-1">
        <div className="flex justify-between gap-4">
          <span className="text-[#A3F055]">Credit</span>
          <span className="font-money font-bold text-white">
            {formatINR(d.credit, false)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[#FF9F2E]">Debit</span>
          <span className="font-money font-bold text-white">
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
    <div className="rounded-xl border border-[#2C2C32] bg-[#141416] px-3 py-2 text-xs">
      <p className="font-bold text-white">{d.category}</p>
      <p className="font-money mt-0.5 text-[#C7C7CC]">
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-white">ANALYTICS &amp; INSIGHTS</h1>
          <p className="text-xs text-[#8E8E93]">
            {cashflowMetrics.spanDays} days span ·{' '}
            {excludeSelfTransfers ? 'True Expense Mode' : 'Raw Mode'}
          </p>
        </div>
        <button
          type="button"
          onClick={onPrintReport}
          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#0B0B0C] transition hover:bg-[#A3F055]"
        >
          <Printer className="h-3.5 w-3.5" />
          Print / Save PDF Report
        </button>
      </div>

      {/* 4 Cashflow Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="matte-card p-6">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs tracking-wider text-[#8E8E93]">
              SAVINGS RATE
            </span>
            <TrendingUp className="h-4 w-4 text-[#A3F055]" />
          </div>
          <p
            className={`font-money mt-3 text-3xl font-bold ${
              cashflowMetrics.savingsRate !== null && cashflowMetrics.savingsRate >= 0
                ? 'text-[#A3F055]'
                : 'text-[#FF9F2E]'
            }`}
          >
            {cashflowMetrics.savingsRate !== null
              ? `${cashflowMetrics.savingsRate.toFixed(1)}%`
              : '—'}
          </p>
          <p className="mt-1 text-[11px] text-[#8E8E93]">(Credit − Debit) ÷ Credit</p>
        </div>

        <div className="matte-card p-6">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs tracking-wider text-[#8E8E93]">
              DAILY AVG SPEND
            </span>
            <Gauge className="h-4 w-4 text-white" />
          </div>
          <p className="font-money mt-3 text-3xl font-bold text-white">
            {formatINR(cashflowMetrics.dailyAverageSpend, false)}
          </p>
          <p className="mt-1 text-[11px] text-[#8E8E93]">
            Across {cashflowMetrics.spanDays} days
          </p>
        </div>

        <div className="matte-card p-6">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs tracking-wider text-[#8E8E93]">
              HIGHEST SPEND DAY
            </span>
            <Flame className="h-4 w-4 text-[#FF9F2E]" />
          </div>
          <p className="font-money mt-3 text-3xl font-bold text-[#FF9F2E]">
            {cashflowMetrics.highestSpendDay
              ? formatINR(cashflowMetrics.highestSpendDay.amount, false)
              : '₹0'}
          </p>
          <p className="mt-1 truncate text-[11px] text-[#8E8E93]">
            {cashflowMetrics.highestSpendDay
              ? `${formatDisplayDate(cashflowMetrics.highestSpendDay.date)} · ${cashflowMetrics.highestSpendDay.topMerchant}`
              : 'No spend days'}
          </p>
        </div>

        <div className="matte-card p-6">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs tracking-wider text-[#8E8E93]">
              RECURRING / MONTH
            </span>
            <Repeat className="h-4 w-4 text-[#A3F055]" />
          </div>
          <p className="font-money mt-3 text-3xl font-bold text-white">
            {formatINR(recurringMonthlyTotal, false)}
          </p>
          <p className="mt-1 text-[11px] text-[#8E8E93]">
            {recurringBills.length} detected bill{recurringBills.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Category Donut + Monthly Bar Chart */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="matte-card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <PieChartIcon className="h-4 w-4 text-[#A3F055]" />
            <h3 className="font-display text-sm tracking-wider text-[#8E8E93]">
              SPENDING BY CATEGORY
            </h3>
          </div>

          {categorySummaries.length === 0 ? (
            <div className="flex h-[260px] items-center justify-center text-xs text-[#8E8E93]">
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
                      stroke="#141416"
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
                    className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#222226] bg-[#0B0B0C] px-3.5 py-2 text-left text-xs transition hover:border-white"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate font-semibold text-white">{cat.category}</span>
                      <span className="text-[10px] text-[#8E8E93]">({cat.count})</span>
                    </span>
                    <span className="font-money shrink-0 font-bold text-white">
                      {formatINR(cat.amount, false)}{' '}
                      <span className="text-[10px] font-normal text-[#8E8E93]">
                        {cat.sharePct.toFixed(1)}%
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-5 lg:col-span-7">
          <div className="matte-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#FF9F2E]" />
                <h3 className="font-display text-sm tracking-wider text-[#8E8E93]">
                  MONTHLY CREDIT VS DEBIT
                </h3>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-[#8E8E93]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#A3F055]" />
                  Credit
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FF9F2E]" />
                  Debit
                </span>
              </div>
            </div>

            <div className="h-[250px] w-full">
              {monthlySeries.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-[#8E8E93]">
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
                      stroke="#222226"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#8E8E93' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v: number) => formatINRCompact(v)}
                      tick={{ fontSize: 10, fill: '#8E8E93' }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      content={<MonthlyBarTooltip />}
                    />
                    <Bar
                      dataKey="credit"
                      fill="#A3F055"
                      radius={[999, 999, 0, 0]}
                      maxBarSize={24}
                    />
                    <Bar
                      dataKey="debit"
                      fill="#FF9F2E"
                      radius={[999, 999, 0, 0]}
                      maxBarSize={24}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="matte-card p-6">
            <div className="mb-4 flex items-center gap-2">
              <Landmark className="h-4 w-4 text-white" />
              <h3 className="font-display text-sm tracking-wider text-[#8E8E93]">
                ACCOUNT-WISE BREAKDOWN
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#222226] text-[10px] font-bold uppercase tracking-wider text-[#8E8E93]">
                    <th className="pb-2.5 pr-2">Account</th>
                    <th className="pb-2.5 px-2 text-right">Credit</th>
                    <th className="pb-2.5 px-2 text-right">Debit</th>
                    <th className="pb-2.5 pl-2 text-right">Transfers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E1E22]">
                  {accountBreakdown.map((row) => (
                    <tr key={row.source}>
                      <td className="py-2.5 pr-2 font-bold text-white">
                        {ACCOUNT_SOURCE_SHORT[row.source]}
                        <span className="ml-2 text-[10px] font-normal text-[#8E8E93]">
                          {row.transactionCount} txns
                        </span>
                      </td>
                      <td className="font-money px-2 py-2.5 text-right font-semibold text-[#A3F055]">
                        {formatINR(row.credit, false)}
                      </td>
                      <td className="font-money px-2 py-2.5 text-right font-semibold text-[#FF9F2E]">
                        {formatINR(row.debit, false)}
                      </td>
                      <td className="font-money py-2.5 pl-2 text-right font-bold text-white">
                        {row.transferCount}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-[#2E2E35] font-bold">
                    <td className="pt-2.5 pr-2 text-white">Total</td>
                    <td className="font-money px-2 pt-2.5 text-right text-[#A3F055]">
                      {formatINR(stats.totalCredit, false)}
                    </td>
                    <td className="font-money px-2 pt-2.5 text-right text-[#FF9F2E]">
                      {formatINR(stats.totalDebit, false)}
                    </td>
                    <td className="font-money pt-2.5 pl-2 text-right text-white">
                      {stats.excludedCount}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Duplicate Alerts & Recurring Bills */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="matte-card border-[#FF9F2E]/30 p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#FF9F2E]" />
              <h3 className="font-display text-sm tracking-wider text-white">
                DUPLICATE CHARGES (24H)
              </h3>
            </div>
            <span className="font-money rounded-full bg-[#FF9F2E] px-2.5 py-0.5 text-[10px] font-bold text-[#0B0B0C]">
              {duplicateAlerts.length}
            </span>
          </div>

          {duplicateAlerts.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#26262A] py-8 text-center text-xs text-[#8E8E93]">
              No identical merchant charges found within 24 hours.
            </p>
          ) : (
            <div className="space-y-2.5">
              {duplicateAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FF9F2E]/30 bg-[#0B0B0C] p-3.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-white">{alert.merchant}</p>
                    <p className="mt-0.5 text-[11px] text-[#8E8E93]">
                      {formatDisplayDate(alert.dateA)} &amp; {formatDisplayDate(alert.dateB)} ·{' '}
                      {ACCOUNT_SOURCE_SHORT[alert.sourceB]}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-money font-bold text-[#FF9F2E]">
                      {formatINR(alert.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onExcludeDuplicateTxn(alert.txnIdB)}
                      className="rounded-full bg-[#FF9F2E] px-3 py-1 text-[10px] font-bold text-[#0B0B0C]"
                    >
                      Exclude
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="matte-card p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#A3F055]" />
              <h3 className="font-display text-sm tracking-wider text-white">
                RECURRING BILLS
              </h3>
            </div>
            <span className="font-money rounded-full bg-[#A3F055] px-2.5 py-0.5 text-[10px] font-bold text-[#0B0B0C]">
              {recurringBills.length}
            </span>
          </div>

          {recurringBills.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#26262A] py-8 text-center text-xs text-[#8E8E93]">
              Upload 2+ months to spot monthly bills &amp; subscriptions.
            </p>
          ) : (
            <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
              {recurringBills.map((bill) => {
                const catMeta = CATEGORY_META[bill.category];
                return (
                  <div
                    key={bill.merchant}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#222226] bg-[#0B0B0C] px-4 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">{bill.merchant}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-[#8E8E93]">
                        <span
                          className={`rounded-full border px-2 py-0.2 font-semibold ${catMeta.badgeClass}`}
                        >
                          {bill.category}
                        </span>
                        <span>{bill.monthsCount} mos</span>
                        <span>·</span>
                        <span>Next ~{formatDisplayDate(bill.nextExpectedDate)}</span>
                      </div>
                    </div>
                    <span className="font-money shrink-0 font-bold text-[#A3F055]">
                      {formatINR(bill.averageAmount, false)}
                      <span className="text-[10px] font-normal text-[#8E8E93]">/mo</span>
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
