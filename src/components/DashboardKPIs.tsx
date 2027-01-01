import React from 'react';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Landmark,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ACCOUNT_SOURCE_SHORT,
  type AccountBreakdownRow,
  type AccountSource,
  type DashboardKPIStats,
  type MonthlyChartDatum,
} from '../types';
import { formatINR, formatINRCompact, formatINRSigned } from '../utils/formatters';

interface DashboardKPIsProps {
  stats: DashboardKPIStats;
  monthlySeries: MonthlyChartDatum[];
  accountBreakdown: AccountBreakdownRow[];
  excludeSelfTransfers: boolean;
  isDark: boolean;
}

const SOURCE_DOT_COLOR: Record<AccountSource, string> = {
  bank: 'bg-sky-500',
  phonepe: 'bg-purple-500',
  slice: 'bg-orange-500',
  other: 'bg-teal-500',
};

interface CustomTooltipPayloadItem {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
  payload?: MonthlyChartDatum;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: CustomTooltipPayloadItem[];
  excludeSelfTransfers: boolean;
}

const ChartTooltip: React.FC<CustomTooltipProps> = ({
  active,
  label,
  payload,
  excludeSelfTransfers,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  return (
    <div className="min-w-[210px] rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95">
      <p className="mb-2 font-semibold text-slate-900 dark:text-slate-100">{label}</p>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Credit
          </span>
          <span className="font-money font-semibold text-emerald-700 dark:text-emerald-400">
            {formatINR(datum.credit, false)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            Debit
          </span>
          <span className="font-money font-semibold text-rose-700 dark:text-rose-400">
            {formatINR(datum.debit, false)}
          </span>
        </div>
        <div className="border-t border-slate-200 pt-1.5 dark:border-slate-700">
          <div className="flex items-center justify-between gap-4">
            <span className="font-medium text-slate-600 dark:text-slate-300">Net</span>
            <span
              className={`font-money font-semibold ${
                datum.net >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {formatINRSigned(datum.net, false)}
            </span>
          </div>
          {datum.excluded > 0 && (
            <div className="mt-1 flex items-center justify-between gap-4 text-[11px] text-violet-600 dark:text-violet-400">
              <span>{excludeSelfTransfers ? 'Transfers ignored' : 'Transfers flagged'}</span>
              <span className="font-money">{formatINR(datum.excluded, false)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const DashboardKPIs: React.FC<DashboardKPIsProps> = ({
  stats,
  monthlySeries,
  accountBreakdown,
  excludeSelfTransfers,
  isDark,
}) => {
  const savingsRate =
    stats.totalCredit > 0
      ? ((stats.netCashFlow / stats.totalCredit) * 100).toFixed(1)
      : null;

  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? '#1e293b' : '#e2e8f0';

  return (
    <div className="space-y-4">
      {/* 4 KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* Total Credit */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-emerald-200 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-emerald-900/70">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Credit (Inflow)
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <ArrowDownRight className="h-4 w-4" />
            </span>
          </div>
          <p className="font-money mt-2.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {formatINR(stats.totalCredit)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {excludeSelfTransfers && stats.excludedCredit > 0 ? (
              <>
                <span className="font-medium text-emerald-700 dark:text-emerald-400">
                  True inflow
                </span>
                <span>·</span>
                <span className="font-money">Raw: {formatINRCompact(stats.rawTotalCredit)}</span>
              </>
            ) : (
              <span>
                {excludeSelfTransfers
                  ? 'True inflow (no transfer credits removed)'
                  : 'Raw statement inflow (includes transfers)'}
              </span>
            )}
          </div>
        </div>

        {/* Total Debit */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-rose-200 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-rose-900/70">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Debit (Outflow)
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="font-money mt-2.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {formatINR(stats.totalDebit)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {excludeSelfTransfers && stats.excludedDebit > 0 ? (
              <>
                <span className="font-medium text-rose-700 dark:text-rose-400">
                  True expense
                </span>
                <span>·</span>
                <span className="font-money">Raw: {formatINRCompact(stats.rawTotalDebit)}</span>
              </>
            ) : (
              <span>
                {excludeSelfTransfers
                  ? 'True outflow (no transfer debits removed)'
                  : 'Raw statement outflow (includes transfers)'}
              </span>
            )}
          </div>
        </div>

        {/* Net Cash Flow */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-indigo-200 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-indigo-900/70">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Net Cash Flow (Credit − Debit)
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`font-money mt-2.5 text-2xl font-bold tracking-tight ${
              stats.netCashFlow > 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : stats.netCashFlow < 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
            }`}
          >
            {formatINRSigned(stats.netCashFlow)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {savingsRate !== null ? (
              <>
                <span className="font-money font-medium text-slate-700 dark:text-slate-200">
                  {savingsRate}%
                </span>
                <span>savings rate</span>
                <span>·</span>
                <span>{stats.activeTransactionCount} counted txns</span>
              </>
            ) : (
              <span>{stats.activeTransactionCount} counted transactions</span>
            )}
          </div>
        </div>

        {/* Excluded Self-Transfers */}
        <div className="rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/60 via-white to-white p-4 shadow-xs dark:border-violet-900/50 dark:from-violet-950/25 dark:via-slate-900/70 dark:to-slate-900/70">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-violet-700 dark:text-violet-300">
              {excludeSelfTransfers
                ? 'Excluded Self-Transfers'
                : 'Detected Self-Transfers'}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-400">
              <ArrowLeftRight className="h-4 w-4" />
            </span>
          </div>
          <p className="font-money mt-2.5 text-2xl font-bold tracking-tight text-violet-950 dark:text-violet-100">
            {formatINR(stats.excludedTotal)}
          </p>
          <div className="mt-2 space-y-0.5 text-[11px] text-violet-700/80 dark:text-violet-300/80">
            <p>
              <strong className="font-money">{stats.excludedCount}</strong> txn
              {stats.excludedCount === 1 ? '' : 's'}
              {stats.mirrorPairCount > 0 && (
                <>
                  {' · '}
                  <strong className="font-money">{stats.mirrorPairCount}</strong> mirror pair
                  {stats.mirrorPairCount === 1 ? '' : 's'}
                </>
              )}
              {!excludeSelfTransfers && ' (included in raw)'}
            </p>
            <p className="font-money text-[10px] opacity-80">
              Dr {formatINRCompact(stats.excludedDebit)} · Cr{' '}
              {formatINRCompact(stats.excludedCredit)}
            </p>
          </div>
        </div>
      </div>

      {/* Chart + Account Breakdown */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Monthly Bar Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Monthly Credit vs. Debit
              </h3>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                Credit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
                Debit
              </span>
            </div>
          </div>

          {monthlySeries.length === 0 ? (
            <div className="flex h-[270px] items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400 dark:border-slate-800">
              No transactions match the selected date range and filters.
            </div>
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlySeries}
                  margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
                  barGap={4}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={gridColor}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatINRCompact(v)}
                    tick={{ fontSize: 11, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                    width={62}
                  />
                  <Tooltip
                    cursor={{
                      fill: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(99, 102, 241, 0.06)',
                    }}
                    content={<ChartTooltip excludeSelfTransfers={excludeSelfTransfers} />}
                  />
                  <Bar
                    dataKey="credit"
                    name="Credit"
                    fill="#10b981"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="debit"
                    name="Debit"
                    fill="#f43f5e"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Account-wise Breakdown Table */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Landmark className="h-4 w-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Account-wise Breakdown
              </h3>
            </div>
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
              {excludeSelfTransfers ? 'True Expense Mode' : 'Raw Mode'}
            </span>
          </div>

          {accountBreakdown.length === 0 ? (
            <div className="flex h-[270px] items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400 dark:border-slate-800">
              Upload statements or load sample data to inspect accounts.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:border-slate-800 dark:text-slate-500">
                    <th className="pb-2.5 pr-2">Account</th>
                    <th className="pb-2.5 px-2 text-right">Credit</th>
                    <th className="pb-2.5 px-2 text-right">Debit</th>
                    <th className="pb-2.5 pl-2 text-right">Transfers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {accountBreakdown.map((row) => (
                    <tr
                      key={row.source}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3 pr-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${SOURCE_DOT_COLOR[row.source]}`}
                          />
                          <div>
                            <p className="font-semibold text-slate-800 dark:text-slate-100">
                              {ACCOUNT_SOURCE_SHORT[row.source]}
                            </p>
                            <p className="text-[11px] text-slate-400 dark:text-slate-500">
                              {row.fileCount} file{row.fileCount === 1 ? '' : 's'} ·{' '}
                              {row.transactionCount} txns
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="font-money whitespace-nowrap px-2 py-3 text-right font-medium text-emerald-700 dark:text-emerald-400">
                        {formatINR(row.credit, false)}
                      </td>
                      <td className="font-money whitespace-nowrap px-2 py-3 text-right font-medium text-rose-700 dark:text-rose-400">
                        {formatINR(row.debit, false)}
                      </td>
                      <td className="whitespace-nowrap py-3 pl-2 text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                          {row.transferCount}
                        </span>
                        {row.transferVolume > 0 && (
                          <p className="font-money mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                            {formatINRCompact(row.transferVolume)}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 font-semibold dark:border-slate-700">
                    <td className="pt-3 pr-2 text-slate-700 dark:text-slate-200">Total</td>
                    <td className="font-money whitespace-nowrap px-2 pt-3 text-right text-emerald-700 dark:text-emerald-400">
                      {formatINR(stats.totalCredit, false)}
                    </td>
                    <td className="font-money whitespace-nowrap px-2 pt-3 text-right text-rose-700 dark:text-rose-400">
                      {formatINR(stats.totalDebit, false)}
                    </td>
                    <td className="font-money whitespace-nowrap pt-3 pl-2 text-right text-violet-700 dark:text-violet-300">
                      {stats.excludedCount}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
