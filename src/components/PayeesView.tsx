import React, { useMemo, useState } from 'react';
import { Plus, Search, Store, User, Users, X } from 'lucide-react';
import type { PayeeSummary } from '../types';
import { formatINR } from '../utils/formatters';

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 >= 145;
}

interface PayeeAvatarProps {
  payee: Pick<PayeeSummary, 'name' | 'emoji' | 'initials' | 'gradientFrom' | 'gradientTo'>;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export const PayeeAvatar: React.FC<PayeeAvatarProps> = ({ payee, size = 'md' }) => {
  const dims =
    size === 'xs'
      ? 'h-8 w-8 text-[11px]'
      : size === 'sm'
        ? 'h-10 w-10 text-sm'
        : size === 'lg'
          ? 'h-14 w-14 text-xl'
          : 'h-11 w-11 text-base';

  const textDark = isLightHex(payee.gradientFrom);

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center rounded-full border border-black/15 font-extrabold ${dims}`}
      style={{
        backgroundColor: payee.gradientFrom,
        color: textDark ? '#0B0B0C' : '#FFFFFF',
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
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-white">
            PAYEES &amp; CONTACTS ({payees.length})
          </h1>
          <p className="text-xs text-[#8E8E93]">
            Auto-generated icon cards for every normalized person, UPI handle, or merchant.
          </p>
        </div>

        <button
          type="button"
          onClick={onQuickAddPayment}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#A3F055] px-5 py-2.5 text-xs font-bold text-[#0B0B0C] transition hover:brightness-105"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
          Record Payment
        </button>
      </div>

      {/* Filters & Search Bar */}
      <div className="matte-card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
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
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                filter === f.id
                  ? 'border-white bg-white text-[#0B0B0C]'
                  : 'border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] hover:text-white'
              }`}
            >
              {f.id === 'people' && <User className="h-3 w-3" />}
              {f.id === 'merchants' && <Store className="h-3 w-3" />}
              <span>{f.label}</span>
              <span className="font-money text-[10px] opacity-75">{counts[f.id]}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8E8E93]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter payees…"
              className="w-full rounded-full border border-[#26262A] bg-[#1A1A1D] py-1.5 pr-7 pl-8 text-xs text-white outline-none placeholder:text-[#8E8E93] focus:border-[#A3F055]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#8E8E93] hover:text-white"
                aria-label="Clear filter"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as PayeeSort)}
            aria-label="Sort payees"
            className="matte-pill rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-white outline-none focus:border-[#A3F055]"
          >
            <option value="volume" className="bg-[#141416]">
              Highest Volume
            </option>
            <option value="paid" className="bg-[#141416]">
              Most Paid
            </option>
            <option value="received" className="bg-[#141416]">
              Most Received
            </option>
            <option value="count" className="bg-[#141416]">
              Most Frequent
            </option>
            <option value="name" className="bg-[#141416]">
              Name (A–Z)
            </option>
          </select>
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="matte-card flex flex-col items-center justify-center px-6 py-16 text-center">
          <Users className="mb-3 h-8 w-8 text-[#8E8E93]" />
          <h3 className="font-display text-lg text-white">NO PAYEES YET</h3>
          <p className="mt-1 max-w-sm text-xs text-[#8E8E93]">
            {payees.length === 0
              ? 'Upload statements or log a quick payment via Link Pay to automatically generate payee icon cards.'
              : 'Try adjusting your search or filter pills.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => onSelectPayee(p.key)}
              className="matte-card matte-card-hover flex flex-col justify-between gap-4 p-5 text-left"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <PayeeAvatar payee={p} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{p.name}</p>
                    <p className="truncate text-[11px] text-[#8E8E93]">
                      {p.upiId ?? p.category}
                    </p>
                  </div>
                </div>
                <span className="font-money shrink-0 rounded-full border border-[#26262A] bg-[#1A1A1D] px-2.5 py-0.5 text-[10px] font-semibold text-[#C7C7CC]">
                  {p.txnCount} txns
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#0B0B0C] p-3 text-xs">
                <div>
                  <p className="text-[10px] text-[#8E8E93]">Paid (Dr)</p>
                  <p className="font-money mt-0.5 font-bold text-[#FF9F2E]">
                    {formatINR(p.totalPaid, false)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-[#8E8E93]">Received (Cr)</p>
                  <p className="font-money mt-0.5 font-bold text-[#A3F055]">
                    {formatINR(p.totalReceived, false)}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                    p.balanceLabel === 'You Got'
                      ? 'bg-[#A3F055] text-[#0B0B0C]'
                      : p.balanceLabel === 'You Gave'
                        ? 'bg-[#FF9F2E] text-[#0B0B0C]'
                        : 'bg-white text-[#0B0B0C]'
                  }`}
                >
                  {p.balanceLabel}
                </span>
                <span className="font-money text-sm font-bold text-white">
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
