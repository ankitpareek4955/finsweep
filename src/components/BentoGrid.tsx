import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CategorySummary,
  DashboardKPIStats,
  MerchantSummary,
  MonthlyChartDatum,
  SelfTransferProfile,
} from '../types';
import { CATEGORY_META } from '../utils/categorizer';
import { formatINR, formatINRCompact, formatINRSigned } from '../utils/formatters';

interface BentoGridProps {
  monthlySeries: MonthlyChartDatum[];
  stats: DashboardKPIStats;
  profile: SelfTransferProfile;
  excludeSelfTransfers: boolean;
  topMerchants: MerchantSummary[];
  categorySummaries: CategorySummary[];
  onToggleExcludeSelfTransfers: (next: boolean) => void;
  onChangeProfile: (next: SelfTransferProfile) => void;
  onSearchMerchant: (merchant: string) => void;
}

const SLICE_KEYWORDS = ['slice payment', 'slice bill', 'slice'];
const WALLET_KEYWORDS = ['wallet load', 'top up', 'add money'];

interface OverviewDatum {
  label: string;
  expense: number;
  savings: number;
}

interface OverviewTooltipProps {
  active?: boolean;
  label?: string;
  payload?: { payload?: OverviewDatum }[];
}

const OverviewTooltip: React.FC<OverviewTooltipProps> = ({ active, label, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;
  return (
    <div className="min-w-[175px] rounded-xl border border-white/15 bg-[#191625]/95 p-3 text-xs shadow-2xl backdrop-blur-md">
      <p className="mb-1.5 font-semibold text-white">{label}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-3">
          <span className="text-cyan-300">Expense</span>
          <span className="font-money font-semibold text-white">
            {formatINR(pt.expense, false)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-purple-300">Net Savings</span>
          <span className="font-money font-semibold text-white">
            {formatINRSigned(pt.savings, false)}
          </span>
        </div>
      </div>
    </div>
  );
};

export const BentoGrid: React.FC<BentoGridProps> = ({
  monthlySeries,
  stats,
  profile,
  excludeSelfTransfers,
  topMerchants,
  categorySummaries,
  onToggleExcludeSelfTransfers,
  onChangeProfile,
  onSearchMerchant,
}) => {
  const [granularity, setGranularity] = useState<'monthly' | 'quarterly'>('monthly');
  const [quickInput, setQuickInput] = useState('');
  const [appliedFlash, setAppliedFlash] = useState(false);
  const [leaderMode, setLeaderMode] = useState<'merchants' | 'categories'>('merchants');

  const overviewData = useMemo<OverviewDatum[]>(() => {
    if (granularity === 'monthly') {
      return monthlySeries.map((m) => ({
        label: m.label,
        expense: Math.round(m.debit),
        savings: Math.round(m.net),
      }));
    }

    const qMap = new Map<string, { expense: number; savings: number }>();
    for (const m of monthlySeries) {
      const [year, monthStr] = m.monthKey.split('-');
      const q = Math.floor((Number(monthStr) - 1) / 3) + 1;
      const key = `${year}-Q${q}`;
      const label = `Q${q} '${(year ?? '').slice(2)}`;
      const entry = qMap.get(`${key}|${label}`) ?? { expense: 0, savings: 0 };
      entry.expense += m.debit;
      entry.savings += m.net;
      qMap.set(`${key}|${label}`, entry);
    }

    return Array.from(qMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([compound, v]) => ({
        label: compound.split('|')[1] ?? compound,
        expense: Math.round(v.expense),
        savings: Math.round(v.savings),
      }));
  }, [monthlySeries, granularity]);

  const lowerKeywords = useMemo(
    () => new Set(profile.keywords.map((k) => k.toLowerCase())),
    [profile.keywords],
  );
  const sliceActive = lowerKeywords.has('slice payment');
  const walletActive = WALLET_KEYWORDS.some((kw) => lowerKeywords.has(kw));

  const toggleGroupKeywords = (group: string[], currentlyActive: boolean) => {
    if (currentlyActive) {
      const removeSet = new Set(group.map((g) => g.toLowerCase()));
      onChangeProfile({
        ...profile,
        keywords: profile.keywords.filter((k) => !removeSet.has(k.toLowerCase())),
      });
    } else {
      const next = [...profile.keywords];
      for (const kw of group) {
        if (!next.some((existing) => existing.toLowerCase() === kw.toLowerCase())) {
          next.push(kw);
        }
      }
      onChangeProfile({ ...profile, keywords: next });
    }
  };

  const handleApplyQuickRule = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = quickInput.trim();
    if (raw) {
      if (raw.includes('@')) {
        if (!profile.upiIds.some((u) => u.toLowerCase() === raw.toLowerCase())) {
          onChangeProfile({ ...profile, upiIds: [...profile.upiIds, raw] });
        }
      } else if (!profile.keywords.some((k) => k.toLowerCase() === raw.toLowerCase())) {
        onChangeProfile({ ...profile, keywords: [...profile.keywords, raw] });
      }
      setQuickInput('');
    }
    setAppliedFlash(true);
    window.setTimeout(() => setAppliedFlash(false), 1400);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-12">
      {/* Left: Overview Smooth Multi-Line / Area Chart */}
      <div className="glass-card flex flex-col justify-between rounded-2xl p-5 xl:col-span-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Overview</h3>
            <p className="text-[11px] text-slate-400">Net Expense &amp; Savings Trend</p>
          </div>
          <select
            value={granularity}
            onChange={(e) =>
              setGranularity(e.target.value as 'monthly' | 'quarterly')
            }
            aria-label="Chart granularity"
            className="rounded-xl border border-white/[0.1] bg-[#171422] px-3 py-1.5 text-[11px] font-semibold text-slate-200 outline-none focus:border-[#a855f7]/60"
          >
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
          </select>
        </div>

        <div className="h-[240px] w-full">
          {overviewData.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-white/10 text-xs text-slate-400">
              Load statements to inspect cashflow overview.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={overviewData}
                margin={{ top: 10, right: 8, left: -8, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="ovSavings" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a855f7" stopOpacity={0.34} />
                    <stop offset="100%" stopColor="#a855f7" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="ovExpense" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
                  </linearGradient>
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
                  width={54}
                />
                <Tooltip content={<OverviewTooltip />} />
                <Area
                  type="monotone"
                  dataKey="savings"
                  stroke="#c084fc"
                  strokeWidth={2.5}
                  fill="url(#ovSavings)"
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  stroke="#22d3ee"
                  strokeWidth={2.2}
                  fill="url(#ovExpense)"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#c084fc]" />
            Net Savings
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#22d3ee]" />
            Total Expense
          </span>
        </div>
      </div>

      {/* Center: Quick Self-Transfer Filter / Quick Rules Widget */}
      <form
        onSubmit={handleApplyQuickRule}
        className="glass-card flex flex-col justify-between gap-4 rounded-2xl p-5 xl:col-span-3"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#a855f7]/30 to-[#6366f1]/30 text-[#c084fc]">
                <SlidersHorizontal className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-white">Quick Rules</h3>
                <p className="text-[11px] text-slate-400">Self-transfer filter</p>
              </div>
            </div>
            <span className="font-money rounded-full border border-violet-500/30 bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-200">
              {stats.excludedCount} xf
            </span>
          </div>

          {/* Toggle Pills */}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onToggleExcludeSelfTransfers(!excludeSelfTransfers)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                excludeSelfTransfers
                  ? 'border-[#c084fc]/60 bg-[#a855f7]/25 text-white shadow-[0_0_16px_-6px_rgba(168,85,247,0.85)]'
                  : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
              }`}
            >
              <Check className={`h-3 w-3 ${excludeSelfTransfers ? 'opacity-100' : 'opacity-30'}`} />
              Exclude Self-Transfers
            </button>

            <button
              type="button"
              onClick={() => toggleGroupKeywords(SLICE_KEYWORDS, sliceActive)}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                sliceActive
                  ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                  : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
              }`}
            >
              Slice Bills
            </button>

            <button
              type="button"
              onClick={() => toggleGroupKeywords(WALLET_KEYWORDS, walletActive)}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                walletActive
                  ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200'
                  : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
              }`}
            >
              Wallet Top-ups
            </button>
          </div>

          {/* Excluded Summary Box */}
          <div className="mt-4 rounded-xl border border-white/[0.07] bg-black/25 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Volume Removed
            </p>
            <p className="font-money mt-1 text-xl font-bold text-white">
              {formatINR(excludeSelfTransfers ? stats.excludedTotal : 0, false)}
            </p>
            <p className="font-money mt-0.5 text-[10px] text-slate-400">
              Dr {formatINRCompact(stats.excludedDebit)} · Cr{' '}
              {formatINRCompact(stats.excludedCredit)} · {stats.mirrorPairCount} mirror pairs
            </p>
          </div>

          {/* Quick-Add Keyword or UPI ID */}
          <div className="mt-3.5">
            <label
              htmlFor="quick-exclude-input"
              className="mb-1.5 block text-[11px] font-medium text-slate-300"
            >
              Quick-add keyword or UPI ID
            </label>
            <div className="relative">
              <Plus className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id="quick-exclude-input"
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="e.g. cred bill, name@ybl"
                className="w-full rounded-xl border border-white/[0.1] bg-white/[0.04] py-2 pr-3 pl-8 text-xs text-white outline-none transition placeholder:text-slate-500 focus:border-[#a855f7]/70 focus:bg-white/[0.07]"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          className={`inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold text-white transition ${
            appliedFlash
              ? 'bg-emerald-500 shadow-[0_0_24px_-4px_rgba(16,185,129,0.75)]'
              : 'glow-violet bg-gradient-to-r from-[#a855f7] to-[#6366f1] hover:brightness-110 active:scale-[0.98]'
          }`}
        >
          {appliedFlash ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Rules Applied!
            </>
          ) : (
            <>
              <RefreshCw className="h-3.5 w-3.5" />
              Apply &amp; Recalculate
            </>
          )}
        </button>
      </form>

      {/* Right: Top Merchants & Trends Leaderboard */}
      <div className="glass-card flex flex-col justify-between rounded-2xl p-5 xl:col-span-4">
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Top Merchants &amp; Trends</h3>
              <p className="text-[11px] text-slate-400">Highest outflow destinations</p>
            </div>
            <div className="inline-flex rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5 text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => setLeaderMode('merchants')}
                className={`rounded-md px-2 py-1 transition ${
                  leaderMode === 'merchants'
                    ? 'bg-white/10 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Merchants
              </button>
              <button
                type="button"
                onClick={() => setLeaderMode('categories')}
                className={`rounded-md px-2 py-1 transition ${
                  leaderMode === 'categories'
                    ? 'bg-white/10 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Categories
              </button>
            </div>
          </div>

          {leaderMode === 'merchants' ? (
            topMerchants.length === 0 ? (
              <div className="flex h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-white/10 text-xs text-slate-400">
                <Sparkles className="mb-1.5 h-5 w-5 text-[#c084fc]/60" />
                No expense merchants yet.
              </div>
            ) : (
              <div className="space-y-2">
                {topMerchants.map((m, idx) => {
                  const catMeta = CATEGORY_META[m.category];
                  return (
                    <button
                      key={m.merchant}
                      type="button"
                      onClick={() => onSearchMerchant(m.merchant)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-white/[0.025] px-3 py-2.5 text-left transition hover:border-[#c084fc]/40 hover:bg-white/[0.055]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="font-money flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
                          style={{
                            backgroundColor: `${catMeta.color}25`,
                            color: catMeta.color,
                          }}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-white">
                            {m.merchant}
                          </p>
                          <p className="truncate text-[10px] text-slate-400">
                            {m.category} · {m.count} txn{m.count === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="font-money text-xs font-bold text-white">
                          {formatINR(m.amount, false)}
                        </p>
                        <p
                          className={`font-money inline-flex items-center gap-0.5 text-[10px] font-semibold ${
                            m.trendPct === null
                              ? 'text-slate-400'
                              : m.trendPct > 0
                                ? 'text-rose-400'
                                : 'text-emerald-400'
                          }`}
                        >
                          {m.trendPct !== null ? (
                            <>
                              {m.trendPct > 0 ? (
                                <ArrowUpRight className="h-2.5 w-2.5" />
                              ) : (
                                <ArrowDownRight className="h-2.5 w-2.5" />
                              )}
                              {Math.abs(m.trendPct).toFixed(0)}%
                            </>
                          ) : (
                            `${m.sharePct.toFixed(1)}%`
                          )}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : categorySummaries.length === 0 ? (
            <div className="flex h-[240px] items-center justify-center rounded-xl border border-dashed border-white/10 text-xs text-slate-400">
              No spending categories yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {categorySummaries.slice(0, 6).map((c) => (
                <div
                  key={c.category}
                  className="rounded-xl border border-white/[0.05] bg-white/[0.025] px-3 py-2"
                >
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-white">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: c.color }}
                      />
                      {c.category}
                    </span>
                    <span className="font-money font-bold text-white">
                      {formatINR(c.amount, false)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(4, c.sharePct))}%`,
                          backgroundColor: c.color,
                        }}
                      />
                    </div>
                    <span className="font-money w-10 text-right text-[10px] text-slate-400">
                      {c.sharePct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
