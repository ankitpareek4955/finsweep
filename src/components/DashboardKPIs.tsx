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
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="matte-card matte-card-hover p-5">
        <div className="flex items-center justify-between">
          <span className="font-display text-xs tracking-wider text-[#8E8E93]">
            TOTAL CREDIT
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#A3F055] text-[#0B0B0C]">
            <ArrowDownRight className="h-4 w-4" />
          </span>
        </div>
        <p className="font-money mt-3 text-2xl font-bold text-white">
          {formatINR(stats.totalCredit, false)}
        </p>
        <p className="mt-1 text-[11px] text-[#8E8E93]">
          {excludeSelfTransfers && stats.excludedCredit > 0
            ? `Raw: ${formatINRCompact(stats.rawTotalCredit)}`
            : excludeSelfTransfers
              ? 'True inflow'
              : 'Raw inflow'}
        </p>
      </div>

      <div className="matte-card matte-card-hover p-5">
        <div className="flex items-center justify-between">
          <span className="font-display text-xs tracking-wider text-[#8E8E93]">
            TOTAL DEBIT
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF9F2E] text-[#0B0B0C]">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>
        <p className="font-money mt-3 text-2xl font-bold text-white">
          {formatINR(stats.totalDebit, false)}
        </p>
        <p className="mt-1 text-[11px] text-[#8E8E93]">
          {excludeSelfTransfers && stats.excludedDebit > 0
            ? `Raw: ${formatINRCompact(stats.rawTotalDebit)}`
            : excludeSelfTransfers
              ? 'True expense'
              : 'Raw outflow'}
        </p>
      </div>

      <div className="matte-card matte-card-hover p-5">
        <div className="flex items-center justify-between">
          <span className="font-display text-xs tracking-wider text-[#8E8E93]">
            NET CASH FLOW
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0B0B0C]">
            <Wallet className="h-4 w-4" />
          </span>
        </div>
        <p
          className={`font-money mt-3 text-2xl font-bold ${
            stats.netCashFlow >= 0 ? 'text-[#A3F055]' : 'text-[#FF9F2E]'
          }`}
        >
          {formatINRSigned(stats.netCashFlow, false)}
        </p>
        <p className="mt-1 text-[11px] text-[#8E8E93]">
          {savingsRate !== null
            ? `${savingsRate}% saved · ${stats.activeTransactionCount} txns`
            : `${stats.activeTransactionCount} counted txns`}
        </p>
      </div>

      <div className="matte-card matte-card-hover p-5">
        <div className="flex items-center justify-between">
          <span className="font-display text-xs tracking-wider text-[#8E8E93]">
            {excludeSelfTransfers ? 'EXCL. TRANSFERS' : 'FLAGGED TRANSFERS'}
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1F1F23] text-[#FF9F2E]">
            <ArrowLeftRight className="h-4 w-4" />
          </span>
        </div>
        <p className="font-money mt-3 text-2xl font-bold text-[#FF9F2E]">
          {formatINR(stats.excludedTotal, false)}
        </p>
        <p className="font-money mt-1 text-[11px] text-[#8E8E93]">
          {stats.excludedCount} txns · {stats.mirrorPairCount} mirror pairs
        </p>
      </div>
    </div>
  );
};
