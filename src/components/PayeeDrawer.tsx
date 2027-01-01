import React, { useState } from 'react';
import { Check, Copy, Plus, X } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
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
  const lineColor = payee.balanceLabel === 'You Got' ? '#A3F055' : '#FF9F2E';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label={`${payee.name} payment history`}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-[#222226] bg-[#141416]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#222226] p-6">
          <div className="flex min-w-0 items-center gap-3.5">
            <PayeeAvatar payee={payee} size="lg" />
            <div className="min-w-0">
              <h3 className="font-display truncate text-2xl text-white">{payee.name}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${catMeta.badgeClass}`}
                >
                  {payee.category}
                </span>
                <span className="font-money rounded-full bg-[#1F1F23] px-2 py-0.5 text-[10px] text-[#C7C7CC]">
                  {payee.txnCount} txns
                </span>
              </div>
              {payee.upiId && (
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#A3F055] hover:underline"
                >
                  <span className="truncate">{payee.upiId}</span>
                  {copiedUpi ? (
                    <Check className="h-3 w-3" />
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
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] hover:text-white"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[#0B0B0C] p-3">
              <p className="text-[10px] text-[#8E8E93]">Paid (Dr)</p>
              <p className="font-money mt-1 text-sm font-bold text-[#FF9F2E]">
                {formatINR(payee.totalPaid, false)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#0B0B0C] p-3">
              <p className="text-[10px] text-[#8E8E93]">Received (Cr)</p>
              <p className="font-money mt-1 text-sm font-bold text-[#A3F055]">
                {formatINR(payee.totalReceived, false)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#0B0B0C] p-3">
              <p className="text-[10px] text-[#8E8E93]">{payee.balanceLabel}</p>
              <p className="font-money mt-1 text-sm font-bold text-white">
                {formatINR(Math.abs(payee.netBalance), false)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#222226] bg-[#0B0B0C] p-4">
            <p className="font-display mb-2 text-xs tracking-wider text-[#8E8E93]">
              ACTIVITY TREND
            </p>
            <div className="h-24 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={payee.sparkline} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                  <XAxis dataKey="label" hide />
                  <Tooltip
                    contentStyle={{
                      background: '#141416',
                      border: '1px solid #2C2C32',
                      borderRadius: '12px',
                      fontSize: '11px',
                      color: '#fff',
                    }}
                    formatter={(value: number) => [formatINR(value, false), 'Volume']}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={lineColor}
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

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
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#A3F055] py-3 text-xs font-bold text-[#0B0B0C] transition hover:brightness-105"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            Record Payment to {payee.name}
          </button>

          <div>
            <p className="font-display mb-2.5 text-xs tracking-wider text-[#8E8E93]">
              COMPLETE HISTORY ({payee.transactions.length})
            </p>
            <div className="space-y-2">
              {payee.transactions.map((txn) => (
                <div
                  key={txn.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#222226] bg-[#0B0B0C] px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white" title={txn.description}>
                      {txn.description}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#8E8E93]">
                      {formatDisplayDate(txn.date)} · {ACCOUNT_SOURCE_SHORT[txn.source]}
                      {txn.status === 'self-transfer' ? ' · Self-Transfer' : ''}
                    </p>
                  </div>
                  <span
                    className={`font-money shrink-0 font-bold ${
                      txn.credit > 0 ? 'text-[#A3F055]' : 'text-[#FF9F2E]'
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
