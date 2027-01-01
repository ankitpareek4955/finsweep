import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Info,
  QrCode,
  Radio,
  RefreshCw,
  Settings,
  Smartphone,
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
import {
  getAutoCaptureStatus,
  openNotificationAccessSettings,
  type AutoCapturePermissionStatus,
} from '../utils/autoCapture';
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
  const [toast, setToast] = useState<{
    payee: string;
    amount: number;
    type: 'debit' | 'credit';
  } | null>(null);

  const [autoStatus, setAutoStatus] = useState<AutoCapturePermissionStatus>({
    isNative: false,
    granted: false,
  });
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const refreshAutoStatus = () => {
    getAutoCaptureStatus().then(setAutoStatus).catch(() => {});
  };

  useEffect(() => {
    refreshAutoStatus();
  }, []);

  const webhookTemplate = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://your-finsweep-app.vercel.app';
    return `${origin}/?autoLog=%ENCODED_NOTIFICATION%`;
  }, []);

  const handleCopyWebhook = () => {
    navigator.clipboard?.writeText(webhookTemplate).catch(() => {});
    setCopiedWebhook(true);
    window.setTimeout(() => setCopiedWebhook(false), 1500);
  };

  const handleTestAutoLogUrl = () => {
    const sample = encodeURIComponent(
      'Debited Rs 450 from A/c XX1234 to Swiggy on 01/01/2027',
    );
    window.location.search = `?autoLog=${sample}`;
  };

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
      <div>
        <h1 className="font-display text-3xl text-white">LINK PAYMENT</h1>
        <p className="text-xs text-[#8E8E93]">
          Recording into{' '}
          <strong className="text-white">
            {deskMode === 'real' ? 'REAL DESK' : 'DEMO DESK'}
          </strong>{' '}
          — auto-creates or updates the payee icon card immediately.
        </p>
      </div>

      {/* Live Auto-Detect Status Pill (Native Android Listener vs. Browser Webhook / URL Auto-Log) */}
      <div className="matte-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                autoStatus.isNative && autoStatus.granted
                  ? 'bg-[#A3F055] text-[#0B0B0C]'
                  : autoStatus.isNative
                    ? 'bg-[#FF9F2E] text-[#0B0B0C]'
                    : 'bg-[#1F1F23] text-[#A3F055]'
              }`}
            >
              <Radio className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm tracking-wider text-white">
                  LIVE AUTO-DETECT STATUS
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    autoStatus.isNative
                      ? autoStatus.granted
                        ? 'bg-[#A3F055] text-[#0B0B0C]'
                        : 'bg-[#FF9F2E] text-[#0B0B0C]'
                      : 'border border-[#A3F055]/40 bg-[#A3F055]/12 text-[#A3F055]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      autoStatus.isNative && !autoStatus.granted
                        ? 'bg-[#0B0B0C]'
                        : autoStatus.isNative
                          ? 'bg-[#0B0B0C]'
                          : 'bg-[#A3F055]'
                    }`}
                  />
                  {autoStatus.isNative
                    ? autoStatus.granted
                      ? 'Android Listener Active'
                      : 'Permission Required'
                    : 'Webhook / URL Auto-Log Ready'}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#8E8E93]">
                {autoStatus.isNative
                  ? autoStatus.granted
                    ? 'Capturing PhonePe, GPay, Slice & Bank notifications straight into Real Desk.'
                    : 'Enable Notification Access for FinSweep to detect real-time payments automatically.'
                  : 'Running in browser — push notifications via ?autoLog=<encoded_text> using MacroDroid or Tasker.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {autoStatus.isNative ? (
              <>
                <button
                  type="button"
                  onClick={() => openNotificationAccessSettings()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#A3F055] px-4 py-2 text-[11px] font-bold text-[#0B0B0C] hover:brightness-105"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Notification Access
                </button>
                <button
                  type="button"
                  onClick={refreshAutoStatus}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2C2C32] bg-[#1A1A1D] text-white hover:border-white"
                  title="Refresh listener status"
                  aria-label="Refresh listener status"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setGuideOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-4 py-2 text-[11px] font-semibold text-white hover:border-[#A3F055]"
              >
                {guideOpen ? 'Hide Setup Guide' : 'MacroDroid / Tasker Guide'}
                {guideOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {!autoStatus.isNative && guideOpen && (
          <div className="space-y-3 border-t border-[#222226] bg-[#0B0B0C] px-5 py-4 text-xs">
            <p className="text-[#C7C7CC]">
              Point MacroDroid, Tasker, or an iOS Shortcut to open this URL whenever a PhonePe,
              GPay, Slice, or Bank SMS notification arrives:
            </p>
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#26262A] bg-[#141416] px-3.5 py-2.5">
              <code className="font-money min-w-0 flex-1 break-all text-[11px] text-[#A3F055]">
                {webhookTemplate}
              </code>
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1 text-[10px] font-bold text-[#0B0B0C]"
              >
                {copiedWebhook ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedWebhook ? 'Copied' : 'Copy'}
              </button>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-[11px] text-[#8E8E93]">
              <li>
                Trigger: <strong className="text-white">Notification Received</strong> (PhonePe,
                GPay, Slice, or Messages)
              </li>
              <li>
                Action: <strong className="text-white">Open Website / URL</strong> using{' '}
                <code className="text-[#FF9F2E]">?autoLog=[not_text]</code> (URL-encoded;{' '}
                <code className="text-[#FF9F2E]">?sms=</code> also supported)
              </li>
              <li>
                FinSweep decodes the text, saves it strictly into{' '}
                <strong className="text-white">Real Desk</strong>, deduplicates within ±2
                minutes, and cleans the URL automatically.
              </li>
            </ol>
            <button
              type="button"
              onClick={handleTestAutoLogUrl}
              className="rounded-full border border-[#A3F055]/40 bg-[#A3F055]/12 px-4 py-1.5 text-[11px] font-bold text-[#A3F055] hover:bg-[#A3F055]/20"
            >
              Test ?autoLog= Receiver Now (Logs ₹450 Swiggy to Real Desk)
            </button>
          </div>
        )}
      </div>

      <div className="matte-card flex items-start gap-2.5 px-5 py-3.5 text-xs text-[#8E8E93]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#A3F055]" />
        <p>
          Web browsers cannot read PhonePe/Bank SMS directly without a native app wrapper. Use{' '}
          <strong className="text-white">Instant Entry</strong>, the{' '}
          <strong className="text-white">UPI Deep-Link Launcher</strong>, or the{' '}
          <strong className="text-white">SMS Paste Parser</strong> below.
        </p>
      </div>

      {toast && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#A3F055]/40 bg-[#A3F055]/12 px-5 py-3 text-xs text-white">
          <span className="inline-flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 text-[#A3F055]" />
            Logged {toast.type === 'credit' ? 'Credit' : 'Debit'} of{' '}
            <span className="font-money">{formatINR(toast.amount)}</span> — {toast.payee}
          </span>
          <button
            type="button"
            onClick={() => onOpenPayee(toast.payee)}
            className="rounded-full bg-[#A3F055] px-3.5 py-1 text-[11px] font-bold text-[#0B0B0C]"
          >
            Open Payee Card →
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Instant Payment Entry */}
        <form onSubmit={handleSubmitForm} className="matte-card space-y-4 p-6 lg:col-span-7">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A3F055] text-[#0B0B0C]">
              <Zap className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-lg text-white">INSTANT PAYMENT ENTRY</h2>
              <p className="text-[11px] text-[#8E8E93]">
                Saves locally in {deskMode === 'real' ? 'finsweep_real_*' : 'finsweep_demo_*'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-full border border-[#26262A] bg-[#0B0B0C] p-1">
            <button
              type="button"
              onClick={() => setType('debit')}
              className={`rounded-full py-2 text-xs font-bold transition ${
                type === 'debit'
                  ? 'bg-[#FF9F2E] text-[#0B0B0C]'
                  : 'text-[#8E8E93] hover:text-white'
              }`}
            >
              − Paid (Debit)
            </button>
            <button
              type="button"
              onClick={() => setType('credit')}
              className={`rounded-full py-2 text-xs font-bold transition ${
                type === 'credit'
                  ? 'bg-[#A3F055] text-[#0B0B0C]'
                  : 'text-[#8E8E93] hover:text-white'
              }`}
            >
              + Received (Credit)
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lp-amount"
                className="mb-1.5 block text-xs font-semibold text-[#C7C7CC]"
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
                className="font-money w-full rounded-2xl border border-[#26262A] bg-[#0B0B0C] px-3.5 py-2.5 text-sm font-bold text-white outline-none focus:border-[#A3F055]"
              />
            </div>

            <div>
              <label
                htmlFor="lp-date"
                className="mb-1.5 block text-xs font-semibold text-[#C7C7CC]"
              >
                Date
              </label>
              <input
                id="lp-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="font-money w-full rounded-2xl border border-[#26262A] bg-[#0B0B0C] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#A3F055]"
              />
            </div>

            <div>
              <label
                htmlFor="lp-payee"
                className="mb-1.5 block text-xs font-semibold text-[#C7C7CC]"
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
                className="w-full rounded-2xl border border-[#26262A] bg-[#0B0B0C] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#A3F055]"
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
                className="mb-1.5 block text-xs font-semibold text-[#C7C7CC]"
              >
                UPI ID (Optional)
              </label>
              <input
                id="lp-upi"
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. rahul@okicici"
                className="w-full rounded-2xl border border-[#26262A] bg-[#0B0B0C] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#A3F055]"
              />
            </div>

            <div>
              <label
                htmlFor="lp-source"
                className="mb-1.5 block text-xs font-semibold text-[#C7C7CC]"
              >
                Source Account
              </label>
              <select
                id="lp-source"
                value={source}
                onChange={(e) => setSource(e.target.value as AccountSource)}
                className="w-full rounded-2xl border border-[#26262A] bg-[#0B0B0C] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#A3F055]"
              >
                {ACCOUNT_SOURCE_ORDER.map((src) => (
                  <option key={src} value={src} className="bg-[#141416]">
                    {src === 'other' ? 'Cash / Other Wallet' : ACCOUNT_SOURCE_LABELS[src]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="lp-category"
                className="mb-1.5 block text-xs font-semibold text-[#C7C7CC]"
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
                className="w-full rounded-2xl border border-[#26262A] bg-[#0B0B0C] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#A3F055]"
              >
                {ALL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} className="bg-[#141416]">
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="lp-note"
              className="mb-1.5 block text-xs font-semibold text-[#C7C7CC]"
            >
              Note (Optional)
            </label>
            <input
              id="lp-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Dinner split with friends"
              className="w-full rounded-2xl border border-[#26262A] bg-[#0B0B0C] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#A3F055]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={!isValidForm}
              className="flex-1 rounded-full bg-[#A3F055] px-5 py-3 text-xs font-bold text-[#0B0B0C] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Log Payment Locally
            </button>

            <button
              type="button"
              disabled={!upiLink}
              onClick={handleLaunchUpi}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#2C2C32] bg-white px-4 py-3 text-xs font-bold text-[#0B0B0C] transition hover:bg-[#FF9F2E] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Pay via UPI App &amp; Log
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>

          {pendingUpiConfirm && (
            <div className="rounded-2xl border border-[#FF9F2E]/40 bg-[#FF9F2E]/10 p-4 text-xs">
              <p className="font-semibold text-white">
                Confirm payment of {formatINR(pendingUpiConfirm.amount)} to{' '}
                {pendingUpiConfirm.payeeName}?
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => commitPayment(pendingUpiConfirm)}
                  className="rounded-full bg-[#A3F055] px-4 py-1.5 text-[11px] font-bold text-[#0B0B0C]"
                >
                  Confirm &amp; Log
                </button>
                <button
                  type="button"
                  onClick={() => setPendingUpiConfirm(null)}
                  className="rounded-full border border-[#3A3A42] px-4 py-1.5 text-[11px] font-semibold text-[#C7C7CC]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Right: SMS Paste Parser + UPI Deep-Link */}
        <div className="space-y-5 lg:col-span-5">
          <div className="matte-card space-y-4 p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF9F2E] text-[#0B0B0C]">
                <ClipboardPaste className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-lg text-white">SMS / ALERT PARSER</h3>
                <p className="text-[11px] text-[#8E8E93]">
                  Auto-extract Amount, Type, Payee &amp; Date
                </p>
              </div>
            </div>

            <textarea
              rows={3}
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder='Paste e.g. "Debited Rs 450 from A/c XX1234 to VPA zomato@ybl"'
              className="w-full resize-none rounded-2xl border border-[#26262A] bg-[#0B0B0C] p-3.5 text-xs text-white outline-none placeholder:text-[#5C5C64] focus:border-[#FF9F2E]"
            />

            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_SMS_EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => setSmsText(ex.text)}
                  className="rounded-full border border-[#26262A] bg-[#1A1A1D] px-3 py-1 text-[10px] font-semibold text-[#C7C7CC] hover:border-white hover:text-white"
                >
                  {ex.label}
                </button>
              ))}
            </div>

            {parsedSms ? (
              <div className="space-y-3 rounded-2xl border border-[#2E2E35] bg-[#0B0B0C] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      parsedSms.type === 'credit'
                        ? 'bg-[#A3F055] text-[#0B0B0C]'
                        : 'bg-[#FF9F2E] text-[#0B0B0C]'
                    }`}
                  >
                    {parsedSms.type === 'credit' ? 'Credit' : 'Debit'}
                  </span>
                  <span className="font-money text-lg font-bold text-white">
                    {formatINR(parsedSms.amount)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-[#8E8E93]">
                  <div>
                    Payee: <strong className="text-white">{parsedSms.payeeName}</strong>
                  </div>
                  <div>
                    Date:{' '}
                    <strong className="font-money text-white">
                      {formatDisplayDate(parsedSms.date)}
                    </strong>
                  </div>
                  <div>
                    Source:{' '}
                    <strong className="text-white">
                      {ACCOUNT_SOURCE_LABELS[parsedSms.source]}
                    </strong>
                  </div>
                  <div>
                    Cat: <strong className="text-white">{parsedSms.category}</strong>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleLogSmsDirectly}
                    className="flex-1 rounded-full bg-[#A3F055] py-2 text-[11px] font-bold text-[#0B0B0C]"
                  >
                    Add in 1 Click
                  </button>
                  <button
                    type="button"
                    onClick={handleApplySmsToForm}
                    className="rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-3.5 py-2 text-[11px] font-semibold text-white"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ) : smsText.trim().length > 0 ? (
              <p className="text-[11px] text-[#FF9F2E]">
                Include an amount like &ldquo;Rs 450&rdquo; or &ldquo;₹1,200&rdquo;.
              </p>
            ) : null}
          </div>

          <div className="matte-card p-6">
            <div className="mb-2 flex items-center gap-2">
              <QrCode className="h-4 w-4 text-white" />
              <h3 className="font-display text-sm tracking-wider text-white">
                UPI DEEP-LINK URI
              </h3>
            </div>
            <p className="text-[11px] text-[#8E8E93]">
              Opens PhonePe, GPay, Paytm, or Slice directly on mobile devices.
            </p>
            <div className="mt-3 rounded-2xl border border-[#222226] bg-[#0B0B0C] p-3.5">
              <code className="font-money block break-all text-[11px] text-[#A3F055]">
                {upiLink || 'upi://pay?pa=<upiId>&pn=<name>&am=<amount>&cu=INR'}
              </code>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
