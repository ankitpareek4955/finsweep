import React from 'react';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Wallet,
} from 'lucide-react';
import type { DashboardKPIStats } from '../types';
import { formatINR, formatINRCompact, formatINRSigned } from '../utils/formatters';

interface DashboardKPIsProps {
  stats: DashboardKPIStats;
  excludeSelfTransfers: boolean;
}

export const DashboardKPIs: React.FC<DashboardKPIsProps> = ({
  stats,
  excludeSelfTransfers,
}) => {
  const savingsRate =
    stats.totalCredit > 0
      ? ((stats.netCashFlow / stats.totalCredit) * 100).toFixed(1)
      : null;

  return (
    <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      <div className="glass-card glass-card-hover rounded-2xl p-4">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium text-slate-400">
            Total Credit (Inflow)
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-500/20 text-purple-300">
            <ArrowDownRight className="h-4 w-4" />
          </span>
        </div>
        <p className="font-money mt-2.5 text-xl font-bold tracking-tight text-white">
          {formatINR(stats.totalCredit)}
        </p>
        <p className="mt-1.5 text-[11px] text-slate-400">
          {excludeSelfTransfers && stats.excludedCredit > 0
            ? `True inflow · Raw: ${formatINRCompact(stats.rawTotalCredit)}`
            : excludeSelfTransfers
              ? 'True inflow'
              : 'Raw statement inflow'}
        </p>
      </div>

      <div className="glass-card glass-card-hover rounded-2xl p-4">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium text-slate-400">
            Total Debit (Outflow)
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>
        <p className="font-money mt-2.5 text-xl font-bold tracking-tight text-white">
          {formatINR(stats.totalDebit)}
        </p>
        <p className="mt-1.5 text-[11px] text-slate-400">
          {excludeSelfTransfers && stats.excludedDebit > 0
            ? `True expense · Raw: ${formatINRCompact(stats.rawTotalDebit)}`
            : excludeSelfTransfers
              ? 'True outflow'
              : 'Raw statement outflow'}
        </p>
      </div>

      <div className="glass-card glass-card-hover rounded-2xl p-4">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium text-slate-400">
            Net Cash Flow
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
            <Wallet className="h-4 w-4" />
          </span>
        </div>
        <p
          className={`font-money mt-2.5 text-xl font-bold tracking-tight ${
            stats.netCashFlow >= 0 ? 'text-emerald-300' : 'text-rose-300'
          }`}
        >
          {formatINRSigned(stats.netCashFlow)}
        </p>
        <p className="mt-1.5 text-[11px] text-slate-400">
          {savingsRate !== null
            ? `${savingsRate}% savings rate · ${stats.activeTransactionCount} txns`
            : `${stats.activeTransactionCount} counted txns`}
        </p>
      </div>

      <div className="glass-card glass-card-hover rounded-2xl border border-[#a855f7]/25 p-4">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium text-purple-200">
            {excludeSelfTransfers ? 'Excluded Self-Transfers' : 'Flagged Self-Transfers'}
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#a855f7]/25 text-[#d8b4fe]">
            <ArrowLeftRight className="h-4 w-4" />
          </span>
        </div>
        <p className="font-money mt-2.5 text-xl font-bold tracking-tight text-[#e9d5ff]">
          {formatINR(stats.excludedTotal)}
        </p>
        <p className="font-money mt-1.5 text-[11px] text-purple-200/75">
          {stats.excludedCount} txns · {stats.mirrorPairCount} mirror pairs
        </p>
      </div>
    </div>
  );
};
