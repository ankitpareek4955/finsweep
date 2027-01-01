import React from 'react';
import {
  CreditCard,
  Landmark,
  Layers,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import type { AccountCardSummary, AccountSource } from '../types';
import { formatINRCompact, formatINRSigned } from '../utils/formatters';

interface AccountSparklinesProps {
  cards: AccountCardSummary[];
  selectedSources: AccountSource[];
  onSelectSource: (key: AccountSource | 'all') => void;
}

const CARD_STYLE: Record<
  AccountSource | 'all',
  {
    stroke: string;
    gradId: string;
    iconBg: string;
    iconGlow: string;
    icon: React.ComponentType<{ className?: string }>;
    metricLabel: string;
  }
> = {
  all: {
    stroke: '#c084fc',
    gradId: 'sp-all',
    iconBg: 'from-[#a855f7] to-[#6366f1]',
    iconGlow: 'shadow-[0_0_16px_-2px_rgba(168,85,247,0.7)]',
    icon: Layers,
    metricLabel: 'Net Flow',
  },
  bank: {
    stroke: '#22d3ee',
    gradId: 'sp-bank',
    iconBg: 'from-[#06b6d4] to-[#2563eb]',
    iconGlow: 'shadow-[0_0_16px_-2px_rgba(34,211,238,0.65)]',
    icon: Landmark,
    metricLabel: 'Net Flow',
  },
  phonepe: {
    stroke: '#a855f7',
    gradId: 'sp-phonepe',
    iconBg: 'from-[#9333ea] to-[#c084fc]',
    iconGlow: 'shadow-[0_0_16px_-2px_rgba(147,51,234,0.65)]',
    icon: Smartphone,
    metricLabel: 'Outflow',
  },
  slice: {
    stroke: '#fb7185',
    gradId: 'sp-slice',
    iconBg: 'from-[#f97316] to-[#fb7185]',
    iconGlow: 'shadow-[0_0_16px_-2px_rgba(251,113,133,0.65)]',
    icon: CreditCard,
    metricLabel: 'Outflow',
  },
  other: {
    stroke: '#34d399',
    gradId: 'sp-other',
    iconBg: 'from-[#10b981] to-[#14b8a6]',
    iconGlow: 'shadow-[0_0_16px_-2px_rgba(52,211,153,0.65)]',
    icon: Wallet,
    metricLabel: 'Outflow',
  },
};

export const AccountSparklines: React.FC<AccountSparklinesProps> = ({
  cards,
  selectedSources,
  onSelectSource,
}) => {
  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {cards.map((card) => {
        const style = CARD_STYLE[card.key];
        const Icon = style.icon;
        const isActive =
          card.key === 'all'
            ? selectedSources.length === 0
            : selectedSources.includes(card.key);

        const isNetCard = card.key === 'all' || card.key === 'bank';
        const displayValue = isNetCard
          ? formatINRSigned(card.net, false)
          : formatINRCompact(card.debit);

        const changePct = card.changePct;
        // For Net cards: positive % is good (emerald). For Outflow cards: lower spend (-) is good (emerald), higher (+) is warning (rose).
        const isPositiveSentiment =
          changePct === null
            ? true
            : isNetCard
              ? changePct >= 0
              : changePct <= 0;

        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelectSource(card.key)}
            className={`glass-card glass-card-hover group flex flex-col justify-between rounded-2xl p-4 text-left ${
              isActive && card.key !== 'all'
                ? 'border-[#c084fc]/60 ring-1 ring-[#a855f7]/40'
                : isActive && card.key === 'all'
                  ? 'border-white/20'
                  : 'opacity-85 hover:opacity-100'
            }`}
          >
            {/* Header row */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white ${style.iconBg} ${style.iconGlow}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{card.label}</p>
                  <p className="text-[10px] font-medium text-slate-400">
                    {card.txnCount} txns · {style.metricLabel}
                  </p>
                </div>
              </div>

              {changePct !== null ? (
                <span
                  className={`font-money inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    isPositiveSentiment
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {changePct >= 0 ? (
                    <TrendingUp className="h-2.5 w-2.5" />
                  ) : (
                    <TrendingDown className="h-2.5 w-2.5" />
                  )}
                  {changePct > 0 ? `+${changePct.toFixed(1)}%` : `${changePct.toFixed(1)}%`}
                </span>
              ) : (
                <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-400">
                  {card.fileCount > 0 ? `${card.fileCount} file` : 'Empty'}
                </span>
              )}
            </div>

            {/* Primary Amount */}
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <p className="font-money text-lg font-bold tracking-tight text-white">
                {card.txnCount === 0 ? '₹0' : displayValue}
              </p>
              {card.transferCount > 0 && (
                <span className="text-[10px] font-medium text-[#c084fc]">
                  {card.transferCount} xf
                </span>
              )}
            </div>

            {/* Mini Sparkline */}
            <div className="mt-2 h-11 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={card.sparkline}
                  margin={{ top: 4, right: 0, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id={style.gradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={style.stroke} stopOpacity={0.38} />
                      <stop offset="100%" stopColor={style.stroke} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={style.stroke}
                    strokeWidth={2}
                    fill={`url(#${style.gradId})`}
                    dot={false}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </button>
        );
      })}
    </div>
  );
};
