import React, { useState } from 'react';
import {
  Check,
  Copy,
  Plus,
  X,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import {
  ACCOUNT_SOURCE_SHORT,
  type PayeeSummary,
  type QuickPayPrefill,
} from '../types';
import { CATEGORY_META } from '../utils/categorizer';
import { formatDisplayDate, formatINR } from '../utils/formatters';
import { PayeeAvatar } from './PayeesView';

interface PayeeDrawerProps {
  payee: PayeeSummary;
  onClose: () => void;
  onRecordPayment: (prefill: QuickPayPrefill) => void;
}

export const PayeeDrawer: React.FC<PayeeDrawerProps> = ({
  payee,
  onClose,
  onRecordPayment,
}) => {
  const [copiedUpi, setCopiedUpi] = useState(false);

  const handleCopyUpi = () => {
    if (!payee.upiId) return;
    navigator.clipboard?.writeText(payee.upiId).catch(() => {});
    setCopiedUpi(true);
    window.setTimeout(() => setCopiedUpi(false), 1200);
  };

  const catMeta = CATEGORY_META[payee.category];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`${payee.name} payment history`}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-white/[0.1] bg-[#171422]/98 shadow-2xl backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] p-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <PayeeAvatar payee={payee} size="lg" />
            <div className="min-w-0">
              <h3 className="truncate text-lg font-bold text-white">{payee.name}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${catMeta.badgeClass}`}
                >
                  {payee.category}
                </span>
                <span className="font-money rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-300">
                  {payee.txnCount} txns
                </span>
              </div>
              {payee.upiId && (
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-cyan-300 hover:text-cyan-200"
                >
                  <span className="truncate">{payee.upiId}</span>
                  {copiedUpi ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Totals */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
              <p className="text-[10px] text-slate-400">Paid (Dr)</p>
              <p className="font-money mt-1 text-sm font-bold text-cyan-300">
                {formatINR(payee.totalPaid, false)}
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
              <p className="text-[10px] text-slate-400">Received (Cr)</p>
              <p className="font-money mt-1 text-sm font-bold text-emerald-300">
                {formatINR(payee.totalReceived, false)}
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
              <p className="text-[10px] text-slate-400">{payee.balanceLabel}</p>
              <p
                className={`font-money mt-1 text-sm font-bold ${
                  payee.balanceLabel === 'You Got'
                    ? 'text-emerald-300'
                    : payee.balanceLabel === 'You Gave'
                      ? 'text-rose-300'
                      : 'text-slate-200'
                }`}
              >
                {formatINR(Math.abs(payee.netBalance), false)}
              </p>
            </div>
          </div>

          {/* Sparkline */}
          <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-3.5">
            <p className="mb-2 text-[11px] font-semibold text-slate-300">
              Activity Trend (Monthly Volume)
            </p>
            <div className="h-24 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={payee.sparkline}
                  margin={{ top: 4, right: 4, left: 4, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="payeeDrawerGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={payee.gradientFrom} stopOpacity={0.45} />
                      <stop offset="100%" stopColor={payee.gradientFrom} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="label" hide />
                  <Tooltip
                    contentStyle={{
                      background: '#191625',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '10px',
                      fontSize: '11px',
                      color: '#fff',
                    }}
                    formatter={(value: number) => [formatINR(value, false), 'Volume']}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={payee.gradientFrom}
                    strokeWidth={2.2}
                    fill="url(#payeeDrawerGrad)"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Record Payment CTA */}
          <button
            type="button"
            onClick={() =>
              onRecordPayment({
                type: 'debit',
                payeeName: payee.name,
                upiId: payee.upiId ?? '',
                source: payee.sources[0] ?? 'phonepe',
                category: payee.category,
              })
            }
            className="glow-violet inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#a855f7] to-[#6366f1] py-2.5 text-xs font-bold text-white transition hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
            Record Payment to {payee.name}
          </button>

          {/* Transaction History */}
          <div>
            <p className="mb-2.5 text-xs font-semibold text-slate-300">
              Complete History ({payee.transactions.length})
            </p>
            <div className="space-y-2">
              {payee.transactions.map((txn) => (
                <div
                  key={txn.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white" title={txn.description}>
                      {txn.description}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {formatDisplayDate(txn.date)} · {ACCOUNT_SOURCE_SHORT[txn.source]}
                      {txn.status === 'self-transfer' ? ' · Self-Transfer' : ''}
                    </p>
                  </div>
                  <span
                    className={`font-money shrink-0 font-bold ${
                      txn.credit > 0 ? 'text-emerald-300' : 'text-cyan-300'
                    }`}
                  >
                    {txn.credit > 0
                      ? `+${formatINR(txn.credit, false)}`
                      : `−${formatINR(txn.debit, false)}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
