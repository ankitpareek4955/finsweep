import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Plus,
  Search,
  Store,
  User,
  Users,
  X,
} from 'lucide-react';
import type { PayeeSummary } from '../types';
import { formatINR, formatINRCompact } from '../utils/formatters';

interface PayeeAvatarProps {
  payee: Pick<PayeeSummary, 'name' | 'emoji' | 'initials' | 'gradientFrom' | 'gradientTo'>;
  size?: 'sm' | 'md' | 'lg';
}

export const PayeeAvatar: React.FC<PayeeAvatarProps> = ({ payee, size = 'md' }) => {
  const dims =
    size === 'sm'
      ? 'h-10 w-10 text-sm'
      : size === 'lg'
        ? 'h-14 w-14 text-xl'
        : 'h-11 w-11 text-base';

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow-lg ${dims}`}
      style={{
        background: `linear-gradient(135deg, ${payee.gradientFrom}, ${payee.gradientTo})`,
        boxShadow: `0 0 22px -6px ${payee.gradientFrom}99`,
      }}
      aria-hidden="true"
    >
      {payee.emoji ? (
        <span className="leading-none">{payee.emoji}</span>
      ) : (
        <span className="tracking-tight">{payee.initials}</span>
      )}
    </div>
  );
};

interface QuickPayeesRowProps {
  payees: PayeeSummary[];
  onSelectPayee: (key: string) => void;
  onViewAll: () => void;
  onQuickPay: () => void;
}

export const QuickPayeesRow: React.FC<QuickPayeesRowProps> = ({
  payees,
  onSelectPayee,
  onViewAll,
  onQuickPay,
}) => {
  const top6 = payees.slice(0, 6);

  return (
    <section className="glass-card rounded-2xl p-4 sm:p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[#c084fc]" />
          <h3 className="text-sm font-semibold text-white">Quick Payees &amp; Contacts</h3>
          <span className="font-money rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-slate-300">
            {payees.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onQuickPay}
            className="inline-flex items-center gap-1 rounded-full border border-purple-500/35 bg-purple-500/15 px-3 py-1 text-[11px] font-semibold text-purple-200 transition hover:bg-purple-500/30"
          >
            <Plus className="h-3 w-3" />
            Log Pay
          </button>
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#22d3ee] transition hover:text-white"
          >
            View All
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {top6.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-white/10 px-4 py-5 text-xs text-slate-400">
          <span>
            Payee icon cards auto-generate here whenever you upload a statement or log a payment.
          </span>
          <button
            type="button"
            onClick={onQuickPay}
            className="font-semibold text-[#c084fc] hover:text-white"
          >
            + Record your first payment →
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {top6.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => onSelectPayee(p.key)}
              className="group flex flex-col items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-3.5 text-center transition hover:-translate-y-0.5 hover:border-[#c084fc]/45 hover:bg-white/[0.06]"
            >
              <PayeeAvatar payee={p} size="md" />
              <div className="w-full min-w-0">
                <p className="truncate text-xs font-semibold text-white">{p.name}</p>
                <p
                  className={`font-money mt-0.5 text-[11px] font-bold ${
                    p.netBalance > 0
                      ? 'text-emerald-300'
                      : p.netBalance < 0
                        ? 'text-cyan-300'
                        : 'text-slate-400'
                  }`}
                >
                  {formatINRCompact(Math.abs(p.netBalance))}
                </p>
                <p className="text-[9px] font-medium uppercase tracking-wider text-slate-500">
                  {p.balanceLabel}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

interface PayeesViewProps {
  payees: PayeeSummary[];
  onSelectPayee: (key: string) => void;
  onQuickAddPayment: () => void;
}

type PayeeFilter = 'all' | 'people' | 'merchants' | 'gave' | 'got' | 'settled';
type PayeeSort = 'volume' | 'paid' | 'received' | 'count' | 'name';

export const PayeesView: React.FC<PayeesViewProps> = ({
  payees,
  onSelectPayee,
  onQuickAddPayment,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PayeeFilter>('all');
  const [sortBy, setSortBy] = useState<PayeeSort>('volume');

  const counts = useMemo(() => {
    let people = 0;
    let merchants = 0;
    let gave = 0;
    let got = 0;
    let settled = 0;
    for (const p of payees) {
      if (p.isPerson) people += 1;
      else merchants += 1;
      if (p.balanceLabel === 'You Gave') gave += 1;
      else if (p.balanceLabel === 'You Got') got += 1;
      else settled += 1;
    }
    return { all: payees.length, people, merchants, gave, got, settled };
  }, [payees]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = payees.filter((p) => {
      if (filter === 'people' && !p.isPerson) return false;
      if (filter === 'merchants' && p.isPerson) return false;
      if (filter === 'gave' && p.balanceLabel !== 'You Gave') return false;
      if (filter === 'got' && p.balanceLabel !== 'You Got') return false;
      if (filter === 'settled' && p.balanceLabel !== 'Settled') return false;
      if (q) {
        const hay = `${p.name} ${p.upiId ?? ''} ${p.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'paid':
          return b.totalPaid - a.totalPaid;
        case 'received':
          return b.totalReceived - a.totalReceived;
        case 'count':
          return b.txnCount - a.txnCount;
        case 'name':
          return a.name.localeCompare(b.name);
        case 'volume':
        default:
          return b.totalPaid + b.totalReceived - (a.totalPaid + a.totalReceived);
      }
    });
  }, [payees, query, filter, sortBy]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="glass-card flex flex-col gap-3 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Contacts &amp; Merchant Directory ({payees.length})
            </h2>
            <p className="text-xs text-slate-400">
              Auto-generated icon cards for every normalized person, UPI handle, or merchant.
            </p>
          </div>

          <button
            type="button"
            onClick={onQuickAddPayment}
            className="glow-violet inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#a855f7] to-[#6366f1] px-4 py-2 text-xs font-bold text-white transition hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" />
            Record Payment
          </button>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/[0.06] pt-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'people', label: 'People' },
                { id: 'merchants', label: 'Merchants' },
                { id: 'gave', label: 'You Gave' },
                { id: 'got', label: 'You Got' },
                { id: 'settled', label: 'Settled' },
              ] as { id: PayeeFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  filter === f.id
                    ? 'border-purple-500/45 bg-purple-500/20 text-purple-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                }`}
              >
                {f.id === 'people' && <User className="h-3 w-3" />}
                {f.id === 'merchants' && <Store className="h-3 w-3" />}
                <span>{f.label}</span>
                <span className="font-money text-[10px] opacity-75">{counts[f.id]}</span>
              </button>
            ))}
          </div>

          {/* Search + Sort */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter payees…"
                className="w-full rounded-full border border-white/10 bg-white/[0.04] py-1.5 pr-7 pl-8 text-xs text-white outline-none focus:border-[#a855f7]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Clear payee filter"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as PayeeSort)}
              aria-label="Sort payees"
              className="rounded-full border border-white/10 bg-[#171422] px-3 py-1.5 text-[11px] font-semibold text-slate-200 outline-none focus:border-[#a855f7]"
            >
              <option value="volume">Highest Volume</option>
              <option value="paid">Most Paid</option>
              <option value="received">Most Received</option>
              <option value="count">Most Frequent</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Payee Icon Cards Grid */}
      {filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-16 text-center">
          <Users className="mb-3 h-8 w-8 text-[#c084fc]/60" />
          <h3 className="text-sm font-semibold text-white">No payees found</h3>
          <p className="mt-1 max-w-sm text-xs text-slate-400">
            {payees.length === 0
              ? 'Upload statements or log a quick payment via Link Pay to automatically generate contact & merchant icon cards.'
              : 'Try adjusting your payee search or filter pills.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => onSelectPayee(p.key)}
              className="glass-card glass-card-hover flex flex-col justify-between gap-4 rounded-2xl p-4 text-left"
            >
              {/* Top row: avatar + name + txn badge */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <PayeeAvatar payee={p} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{p.name}</p>
                    <p className="truncate text-[10px] text-slate-400">
                      {p.upiId ?? p.category}
                    </p>
                  </div>
                </div>
                <span className="font-money shrink-0 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                  {p.txnCount} txn{p.txnCount === 1 ? '' : 's'}
                </span>
              </div>

              {/* Paid & Received */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/[0.06] bg-black/25 p-2.5 text-xs">
                <div>
                  <p className="text-[10px] font-medium text-slate-400">Paid (Dr)</p>
                  <p className="font-money mt-0.5 font-bold text-cyan-300">
                    {formatINR(p.totalPaid, false)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-medium text-slate-400">Received (Cr)</p>
                  <p className="font-money mt-0.5 font-bold text-emerald-300">
                    {formatINR(p.totalReceived, false)}
                  </p>
                </div>
              </div>

              {/* Net Balance Pill */}
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                    p.balanceLabel === 'You Got'
                      ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                      : p.balanceLabel === 'You Gave'
                        ? 'border-rose-500/35 bg-rose-500/15 text-rose-300'
                        : 'border-white/15 bg-white/[0.06] text-slate-300'
                  }`}
                >
                  {p.balanceLabel}
                </span>
                <span
                  className={`font-money text-xs font-bold ${
                    p.balanceLabel === 'You Got'
                      ? 'text-emerald-300'
                      : p.balanceLabel === 'You Gave'
                        ? 'text-rose-300'
                        : 'text-slate-300'
                  }`}
                >
                  {p.balanceLabel === 'Settled'
                    ? '₹0'
                    : formatINR(Math.abs(p.netBalance), false)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
