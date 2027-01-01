import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  Info,
  QrCode,
  Smartphone,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  ACCOUNT_SOURCE_LABELS,
  ACCOUNT_SOURCE_ORDER,
  type AccountSource,
  type DeskMode,
  type PayeeSummary,
  type QuickPayPrefill,
  type SpendingCategory,
} from '../types';
import { ALL_CATEGORIES, categorizeTransaction } from '../utils/categorizer';
import { formatDisplayDate, formatINR, getLocalTodayIso } from '../utils/formatters';
import { SAMPLE_SMS_EXAMPLES, parseSmsNotification } from '../utils/smsParser';

export interface NewLinkedPaymentInput {
  type: 'debit' | 'credit';
  amount: number;
  payeeName: string;
  upiId?: string;
  source: AccountSource;
  category: SpendingCategory;
  date: string;
  note?: string;
}

interface LinkPayViewProps {
  deskMode: DeskMode;
  existingPayees: PayeeSummary[];
  prefill: QuickPayPrefill | null;
  onClearPrefill: () => void;
  onLogPayment: (payment: NewLinkedPaymentInput) => void;
  onOpenPayee: (payeeName: string) => void;
}

export const LinkPayView: React.FC<LinkPayViewProps> = ({
  deskMode,
  existingPayees,
  prefill,
  onClearPrefill,
  onLogPayment,
  onOpenPayee,
}) => {
  const [type, setType] = useState<'debit' | 'credit'>('debit');
  const [amount, setAmount] = useState('');
  const [payeeName, setPayeeName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [source, setSource] = useState<AccountSource>('phonepe');
  const [category, setCategory] = useState<SpendingCategory>('Food & Dining');
  const [date, setDate] = useState(getLocalTodayIso());
  const [note, setNote] = useState('');
  const [categoryTouched, setCategoryTouched] = useState(false);

  const [smsText, setSmsText] = useState('');
  const [pendingUpiConfirm, setPendingUpiConfirm] = useState<NewLinkedPaymentInput | null>(
    null,
  );
  const [toast, setToast] = useState<{ payee: string; amount: number; type: 'debit' | 'credit' } | null>(
    null,
  );

  // Apply prefill when opened from a Payee Detail Drawer
  useEffect(() => {
    if (!prefill) return;
    if (prefill.type) setType(prefill.type);
    if (prefill.payeeName) setPayeeName(prefill.payeeName);
    if (prefill.upiId !== undefined) setUpiId(prefill.upiId);
    if (prefill.amount) setAmount(prefill.amount);
    if (prefill.source) setSource(prefill.source);
    if (prefill.category) {
      setCategory(prefill.category);
      setCategoryTouched(true);
    }
    if (prefill.note) setNote(prefill.note);
    onClearPrefill();
  }, [prefill, onClearPrefill]);

  // Auto-suggest category as user types payee name
  useEffect(() => {
    if (!categoryTouched && payeeName.trim().length >= 3) {
      setCategory(categorizeTransaction(payeeName));
    }
  }, [payeeName, categoryTouched]);

  const parsedSms = useMemo(() => parseSmsNotification(smsText), [smsText]);

  const numericAmount = Number(amount);
  const isValidForm =
    Number.isFinite(numericAmount) && numericAmount > 0 && payeeName.trim().length > 0;

  const upiLink = useMemo(() => {
    const cleanUpi = upiId.trim();
    if (!cleanUpi.includes('@') || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return '';
    }
    const params = new URLSearchParams({
      pa: cleanUpi,
      pn: payeeName.trim() || cleanUpi.split('@')[0] || 'Payee',
      am: numericAmount.toFixed(2),
      cu: 'INR',
    });
    if (note.trim()) params.set('tn', note.trim().slice(0, 50));
    return `upi://pay?${params.toString()}`;
  }, [upiId, payeeName, numericAmount, note]);

  const commitPayment = (payload: NewLinkedPaymentInput) => {
    onLogPayment(payload);
    setToast({ payee: payload.payeeName, amount: payload.amount, type: payload.type });
    setAmount('');
    setNote('');
    setPendingUpiConfirm(null);
    window.setTimeout(() => setToast(null), 5000);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidForm) return;
    commitPayment({
      type,
      amount: Math.round(numericAmount * 100) / 100,
      payeeName: payeeName.trim(),
      upiId: upiId.trim() || undefined,
      source,
      category,
      date: date || getLocalTodayIso(),
      note: note.trim() || undefined,
    });
  };

  const handleLaunchUpi = () => {
    if (!upiLink || !isValidForm) return;
    const payload: NewLinkedPaymentInput = {
      type: 'debit',
      amount: Math.round(numericAmount * 100) / 100,
      payeeName: payeeName.trim(),
      upiId: upiId.trim(),
      source,
      category,
      date: date || getLocalTodayIso(),
      note: note.trim() || undefined,
    };
    setPendingUpiConfirm(payload);
    window.location.href = upiLink;
  };

  const handleApplySmsToForm = () => {
    if (!parsedSms) return;
    setType(parsedSms.type);
    setAmount(String(parsedSms.amount));
    setPayeeName(parsedSms.payeeName);
    setUpiId(parsedSms.upiId ?? '');
    setSource(parsedSms.source);
    setDate(parsedSms.date);
    setCategory(parsedSms.category);
    setCategoryTouched(true);
    setNote(parsedSms.note);
  };

  const handleLogSmsDirectly = () => {
    if (!parsedSms) return;
    commitPayment({
      type: parsedSms.type,
      amount: parsedSms.amount,
      payeeName: parsedSms.payeeName,
      upiId: parsedSms.upiId,
      source: parsedSms.source,
      category: parsedSms.category,
      date: parsedSms.date,
      note: parsedSms.note,
    });
    setSmsText('');
  };

  return (
    <div className="space-y-5">
      {/* Honesty / Browser Sandbox Banner */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.05] px-4 py-3 text-xs">
        <div className="flex items-start gap-2.5 text-cyan-100/90">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#22d3ee]" />
          <p>
            Logging directly into{' '}
            <strong className="text-white">
              {deskMode === 'real' ? 'Real Desk' : 'Demo Desk'}
            </strong>
            . Because web browsers cannot read PhonePe/Bank SMS in the background, use{' '}
            <strong>Instant Entry</strong>, the <strong>UPI App Launcher</strong>, or the{' '}
            <strong>SMS Paste Parser</strong> below.
          </p>
        </div>
      </div>

      {/* Confirmation Toast */}
      {toast && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs text-emerald-100">
          <span className="inline-flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Logged {toast.type === 'credit' ? 'Credit' : 'Debit'} of{' '}
            <span className="font-money">{formatINR(toast.amount)}</span> — {toast.payee}
          </span>
          <button
            type="button"
            onClick={() => onOpenPayee(toast.payee)}
            className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-500/35"
          >
            View Payee Card →
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Instant Payment Entry Form */}
        <form
          onSubmit={handleSubmitForm}
          className="glass-card space-y-4 rounded-2xl p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="glow-violet flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#a855f7] to-[#6366f1] text-white">
                <Zap className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-white">Instant Payment Entry</h2>
                <p className="text-[11px] text-slate-400">
                  Immediately updates KPIs, charts &amp; auto-creates the payee icon card
                </p>
              </div>
            </div>
          </div>

          {/* Paid / Received Toggle */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/[0.08] bg-black/30 p-1">
            <button
              type="button"
              onClick={() => setType('debit')}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                type === 'debit'
                  ? 'border border-cyan-400/40 bg-cyan-500/20 text-cyan-200 shadow-[0_0_16px_-6px_rgba(34,211,238,0.6)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              − Paid (Debit)
            </button>
            <button
              type="button"
              onClick={() => setType('credit')}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                type === 'credit'
                  ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_-6px_rgba(16,185,129,0.6)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              + Received (Credit)
            </button>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lp-amount"
                className="mb-1.5 block text-xs font-semibold text-slate-200"
              >
                Amount (₹) *
              </label>
              <input
                id="lp-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="450.00"
                className="font-money w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm font-bold text-white outline-none focus:border-[#a855f7] focus:bg-white/[0.07]"
              />
            </div>

            <div>
              <label
                htmlFor="lp-date"
                className="mb-1.5 block text-xs font-semibold text-slate-200"
              >
                Date
              </label>
              <input
                id="lp-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="font-money w-full rounded-xl border border-white/10 bg-[#171422] px-3 py-2.5 text-xs text-white outline-none focus:border-[#a855f7]"
              />
            </div>

            <div>
              <label
                htmlFor="lp-payee"
                className="mb-1.5 block text-xs font-semibold text-slate-200"
              >
                Payee Name / Merchant *
              </label>
              <input
                id="lp-payee"
                type="text"
                list="finsweep-existing-payees"
                required
                value={payeeName}
                onChange={(e) => setPayeeName(e.target.value)}
                placeholder="e.g. Zomato, Rahul Verma"
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs text-white outline-none focus:border-[#a855f7] focus:bg-white/[0.07]"
              />
              <datalist id="finsweep-existing-payees">
                {existingPayees.map((p) => (
                  <option key={p.key} value={p.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="lp-upi"
                className="mb-1.5 block text-xs font-semibold text-slate-200"
              >
                UPI ID (Optional, enables UPI launch)
              </label>
              <input
                id="lp-upi"
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. rahul@okicici"
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs text-white outline-none focus:border-[#22d3ee] focus:bg-white/[0.07]"
              />
            </div>

            <div>
              <label
                htmlFor="lp-source"
                className="mb-1.5 block text-xs font-semibold text-slate-200"
              >
                Source Account
              </label>
              <select
                id="lp-source"
                value={source}
                onChange={(e) => setSource(e.target.value as AccountSource)}
                className="w-full rounded-xl border border-white/10 bg-[#171422] px-3 py-2.5 text-xs text-white outline-none focus:border-[#a855f7]"
              >
                {ACCOUNT_SOURCE_ORDER.map((src) => (
                  <option key={src} value={src}>
                    {src === 'other' ? 'Cash / Other Wallet' : ACCOUNT_SOURCE_LABELS[src]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="lp-category"
                className="mb-1.5 block text-xs font-semibold text-slate-200"
              >
                Category
              </label>
              <select
                id="lp-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as SpendingCategory);
                  setCategoryTouched(true);
                }}
                className="w-full rounded-xl border border-white/10 bg-[#171422] px-3 py-2.5 text-xs text-white outline-none focus:border-[#a855f7]"
              >
                {ALL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="lp-note"
              className="mb-1.5 block text-xs font-semibold text-slate-200"
            >
              Note (Optional)
            </label>
            <input
              id="lp-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Dinner split with friends"
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white outline-none focus:border-[#a855f7]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={!isValidForm}
              className="glow-violet inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#a855f7] to-[#6366f1] px-5 py-2.5 text-xs font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Log Payment Locally
            </button>

            <button
              type="button"
              disabled={!upiLink}
              onClick={handleLaunchUpi}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40"
              title="Enter a valid UPI ID (with @) and Amount to launch PhonePe / GPay / Paytm"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Pay via UPI App &amp; Log
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>

          {/* Pending UPI confirmation card */}
          {pendingUpiConfirm && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3.5 text-xs">
              <p className="font-semibold text-amber-200">
                Did the UPI payment of {formatINR(pendingUpiConfirm.amount)} to{' '}
                {pendingUpiConfirm.payeeName} succeed?
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => commitPayment(pendingUpiConfirm)}
                  className="rounded-full bg-emerald-500 px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-400"
                >
                  Confirm &amp; Log Locally
                </button>
                <button
                  type="button"
                  onClick={() => setPendingUpiConfirm(null)}
                  className="rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Right Stack: UPI Deep-Link Preview + Smart SMS Paste Parser */}
        <div className="space-y-5 lg:col-span-5">
          {/* Smart SMS / Notification Paste Parser */}
          <div className="glass-card space-y-3.5 rounded-2xl p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-[#22d3ee]">
                <ClipboardPaste className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Smart SMS / Alert Parser
                </h3>
                <p className="text-[11px] text-slate-400">
                  Paste any bank, PhonePe, or Slice alert to extract fields in 1 click
                </p>
              </div>
            </div>

            <textarea
              rows={3}
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder='Paste SMS e.g. "Debited Rs 450 from A/c XX1234 to VPA zomato@ybl"'
              className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs text-white outline-none transition placeholder:text-slate-500 focus:border-[#22d3ee]/70 focus:bg-white/[0.07]"
            />

            {/* Quick sample SMS chips */}
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_SMS_EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => setSmsText(ex.text)}
                  className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-medium text-slate-300 transition hover:border-[#22d3ee]/40 hover:text-white"
                >
                  {ex.label}
                </button>
              ))}
            </div>

            {/* Live Parsed Preview */}
            {parsedSms ? (
              <div className="space-y-3 rounded-xl border border-[#22d3ee]/30 bg-cyan-500/[0.07] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      parsedSms.type === 'credit'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {parsedSms.type === 'credit' ? 'Credit' : 'Debit'}
                  </span>
                  <span className="font-money text-base font-bold text-white">
                    {formatINR(parsedSms.amount)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                  <div>
                    <span className="text-slate-500">Payee:</span>{' '}
                    <strong className="text-white">{parsedSms.payeeName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Date:</span>{' '}
                    <strong className="font-money text-white">
                      {formatDisplayDate(parsedSms.date)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Source:</span>{' '}
                    <strong className="text-white">
                      {ACCOUNT_SOURCE_LABELS[parsedSms.source]}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Category:</span>{' '}
                    <strong className="text-white">{parsedSms.category}</strong>
                  </div>
                  {parsedSms.upiId && (
                    <div className="col-span-2 truncate">
                      <span className="text-slate-500">UPI:</span>{' '}
                      <strong className="text-cyan-300">{parsedSms.upiId}</strong>
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleLogSmsDirectly}
                    className="glow-violet flex-1 rounded-full bg-gradient-to-r from-[#a855f7] to-[#6366f1] py-2 text-[11px] font-bold text-white hover:brightness-110"
                  >
                    Add in 1 Click
                  </button>
                  <button
                    type="button"
                    onClick={handleApplySmsToForm}
                    className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-2 text-[11px] font-semibold text-white hover:bg-white/[0.1]"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ) : smsText.trim().length > 0 ? (
              <p className="text-[11px] text-amber-300">
                Could not detect an amount yet. Include e.g. &ldquo;Rs 450&rdquo; or &ldquo;₹1,200&rdquo;.
              </p>
            ) : null}
          </div>

          {/* UPI Deep-Link Card */}
          <div className="glass-card rounded-2xl p-5">
            <div className="mb-2 flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#c084fc]" />
              <h3 className="text-sm font-semibold text-white">UPI Deep-Link URI</h3>
            </div>
            <p className="text-[11px] text-slate-400">
              Standard <code className="text-cyan-300">upi://pay</code> launcher works on mobile
              devices with PhonePe, GPay, Paytm, or Slice installed.
            </p>
            <div className="mt-3 rounded-xl border border-white/[0.08] bg-black/35 p-3">
              <code className="font-money block break-all text-[11px] text-purple-200">
                {upiLink || 'upi://pay?pa=<upiId>&pn=<name>&am=<amount>&cu=INR'}
              </code>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
