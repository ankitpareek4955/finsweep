import React from 'react';
import {
  ACCOUNT_SOURCE_SHORT,
  type AccountBreakdownRow,
  type CashflowMetrics,
  type CategorySummary,
  type DashboardKPIStats,
  type DuplicateAlert,
  type RecurringBill,
} from '../types';
import { formatDisplayDate, formatINR, formatINRSigned } from '../utils/formatters';

interface PrintReportProps {
  activeDateRange: { start: string; end: string };
  excludeSelfTransfers: boolean;
  stats: DashboardKPIStats;
  cashflowMetrics: CashflowMetrics;
  accountBreakdown: AccountBreakdownRow[];
  categorySummaries: CategorySummary[];
  recurringBills: RecurringBill[];
  duplicateAlerts: DuplicateAlert[];
}

export const PrintReport: React.FC<PrintReportProps> = ({
  activeDateRange,
  excludeSelfTransfers,
  stats,
  cashflowMetrics,
  accountBreakdown,
  categorySummaries,
  recurringBills,
  duplicateAlerts,
}) => {
  return (
    <div className="print-only text-slate-900">
      <div className="border-b-2 border-slate-900 pb-3">
        <h1 className="text-2xl font-bold">FinSweep Financial Summary Report</h1>
        <p className="mt-1 text-xs text-slate-600">
          Period: {formatDisplayDate(activeDateRange.start)} –{' '}
          {formatDisplayDate(activeDateRange.end)} · Mode:{' '}
          {excludeSelfTransfers ? 'True Expense (Self-Transfers Excluded)' : 'Raw Statement Totals'}{' '}
          · Generated locally on {new Date().toLocaleDateString('en-IN')}
        </p>
      </div>

      {/* KPIs */}
      <div className="mt-5 grid grid-cols-4 gap-3">
        <div className="rounded-lg border border-slate-300 p-3">
          <p className="text-[10px] font-semibold uppercase text-slate-500">Total Credit</p>
          <p className="font-money mt-1 text-lg font-bold">{formatINR(stats.totalCredit)}</p>
        </div>
        <div className="rounded-lg border border-slate-300 p-3">
          <p className="text-[10px] font-semibold uppercase text-slate-500">Total Debit</p>
          <p className="font-money mt-1 text-lg font-bold">{formatINR(stats.totalDebit)}</p>
        </div>
        <div className="rounded-lg border border-slate-300 p-3">
          <p className="text-[10px] font-semibold uppercase text-slate-500">Net Cash Flow</p>
          <p className="font-money mt-1 text-lg font-bold">
            {formatINRSigned(stats.netCashFlow)}
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-3">
          <p className="text-[10px] font-semibold uppercase text-slate-500">Savings Rate</p>
          <p className="font-money mt-1 text-lg font-bold">
            {cashflowMetrics.savingsRate !== null
              ? `${cashflowMetrics.savingsRate.toFixed(1)}%`
              : '—'}
          </p>
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-600">
        Daily Avg Spend: <strong>{formatINR(cashflowMetrics.dailyAverageSpend, false)}</strong> ·
        Excluded Self-Transfers: <strong>{stats.excludedCount} txns</strong> (
        {formatINR(stats.excludedTotal, false)}) · Mirror Pairs:{' '}
        <strong>{stats.mirrorPairCount}</strong>
      </p>

      {/* Account Breakdown */}
      <h2 className="mt-6 border-b border-slate-300 pb-1 text-sm font-bold">
        Account-wise Breakdown
      </h2>
      <table className="mt-2 w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-300 text-left">
            <th className="py-1.5">Account</th>
            <th className="py-1.5 text-right">Credit</th>
            <th className="py-1.5 text-right">Debit</th>
            <th className="py-1.5 text-right">Transfers</th>
          </tr>
        </thead>
        <tbody>
          {accountBreakdown.map((r) => (
            <tr key={r.source} className="border-b border-slate-200">
              <td className="py-1.5">{ACCOUNT_SOURCE_SHORT[r.source]}</td>
              <td className="font-money py-1.5 text-right">{formatINR(r.credit)}</td>
              <td className="font-money py-1.5 text-right">{formatINR(r.debit)}</td>
              <td className="font-money py-1.5 text-right">{r.transferCount}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Category Breakdown */}
      <h2 className="mt-6 border-b border-slate-300 pb-1 text-sm font-bold">
        Spending by Category
      </h2>
      <table className="mt-2 w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-300 text-left">
            <th className="py-1.5">Category</th>
            <th className="py-1.5 text-right">Txns</th>
            <th className="py-1.5 text-right">Amount</th>
            <th className="py-1.5 text-right">Share</th>
          </tr>
        </thead>
        <tbody>
          {categorySummaries.map((c) => (
            <tr key={c.category} className="border-b border-slate-200">
              <td className="py-1.5">{c.category}</td>
              <td className="font-money py-1.5 text-right">{c.count}</td>
              <td className="font-money py-1.5 text-right">{formatINR(c.amount)}</td>
              <td className="font-money py-1.5 text-right">{c.sharePct.toFixed(1)}%</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Recurring Bills & Duplicates */}
      {recurringBills.length > 0 && (
        <>
          <h2 className="mt-6 border-b border-slate-300 pb-1 text-sm font-bold">
            Recurring Bills &amp; Subscriptions
          </h2>
          <table className="mt-2 w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300 text-left">
                <th className="py-1.5">Merchant</th>
                <th className="py-1.5">Category</th>
                <th className="py-1.5 text-right">Months</th>
                <th className="py-1.5 text-right">Avg / Month</th>
              </tr>
            </thead>
            <tbody>
              {recurringBills.map((b) => (
                <tr key={b.merchant} className="border-b border-slate-200">
                  <td className="py-1.5">{b.merchant}</td>
                  <td className="py-1.5">{b.category}</td>
                  <td className="font-money py-1.5 text-right">{b.monthsCount}</td>
                  <td className="font-money py-1.5 text-right">
                    {formatINR(b.averageAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {duplicateAlerts.length > 0 && (
        <>
          <h2 className="mt-6 border-b border-slate-300 pb-1 text-sm font-bold">
            Potential Duplicate Charges (24h)
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
            {duplicateAlerts.map((d) => (
              <li key={d.id}>
                <strong>{d.merchant}</strong> — {formatINR(d.amount)} on{' '}
                {formatDisplayDate(d.dateA)} &amp; {formatDisplayDate(d.dateB)}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};
