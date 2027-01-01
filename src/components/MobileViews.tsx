import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Columns3,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  Printer,
  Radio,
  RefreshCw,
  RotateCcw,
  Settings,
  Smartphone,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ACCOUNT_SOURCE_LABELS,
  ACCOUNT_SOURCE_ORDER,
  ACCOUNT_SOURCE_SHORT,
  type AccountSource,
  type CashflowMetrics,
  type CategorySummary,
  type ClassifiedTransaction,
  type DashboardKPIStats,
  type DeskMode,
  type DuplicateAlert,
  type MonthlyChartDatum,
  type PayeeSummary,
  type QuickPayPrefill,
  type RecurringBill,
  type SelfTransferProfile,
  type SpendingCategory,
  type StatementFile,
} from '../types';
import {
  getAutoCaptureStatus,
  openNotificationAccessSettings,
  type AutoCapturePermissionStatus,
} from '../utils/autoCapture';
import { ALL_CATEGORIES, categorizeTransaction } from '../utils/categorizer';
import { DEFAULT_SELF_TRANSFER_KEYWORDS } from '../utils/deduplicator';
import {
  formatDisplayDate,
  formatFileSize,
  formatINR,
  formatINRCompact,
  getLocalTodayIso,
} from '../utils/formatters';
import { exportTransactionsToCsv } from '../utils/parsers';
import { SAMPLE_SMS_EXAMPLES, parseSmsNotification } from '../utils/smsParser';
import type { NewLinkedPaymentInput } from './LinkPayView';
import { PayeeAvatar } from './PayeesView';

export const MobilePayeeRow: React.FC<{
  payee: PayeeSummary;
  onSelect: () => void;
  onQuickPay: () => void;
}> = ({ payee, onSelect, onQuickPay }) => {
  const isPositive = payee.netBalance > 0.01;
  const isSettled = Math.abs(payee.netBalance) <= 0.01;
  const primarySource = payee.sources[0] ? ACCOUNT_SOURCE_SHORT[payee.sources[0]] : 'UPI';

  return (
    <div className="flex items-center gap-3 px-3.5 py-3">
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <PayeeAvatar payee={payee} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-bold text-white">{payee.name}</p>
          <p className="truncate text-[11px] text-[#8E8E93]">
            {payee.txnCount} txn{payee.txnCount === 1 ? '' : 's'} · {primarySource}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p
            className={`font-money text-[13px] font-bold ${
              isSettled
                ? 'text-[#8E8E93]'
                : isPositive
                  ? 'text-[#A3F055]'
                  : 'text-[#FF9F2E]'
            }`}
          >
            {isSettled
              ? '₹0'
              : isPositive
                ? `+${formatINR(payee.netBalance, false)}`
                : `−${formatINR(Math.abs(payee.netBalance), false)}`}
          </p>
          <p className="text-[10px] text-[#8E8E93]">{payee.balanceLabel}</p>
        </div>
      </button>

      <button
        type="button"
        onClick={onQuickPay}
        aria-label={`Record payment to ${payee.name}`}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#2C2C32] bg-[#1A1A1D] text-[#8E8E93] transition hover:border-[#A3F055] hover:text-[#A3F055]"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

/* ---------------- Mobile Payees Tab ---------------- */
export const MobilePayeesTab: React.FC<{
  payees: PayeeSummary[];
  onSelectPayee: (key: string) => void;
  onQuickPay: (prefill: QuickPayPrefill) => void;
}> = ({ payees, onSelectPayee, onQuickPay }) => {
  const [filter, setFilter] = useState<'all' | 'people' | 'merchants' | 'gave' | 'got'>('all');

  const list = useMemo(
    () =>
      payees.filter((p) => {
        if (filter === 'people') return p.isPerson;
        if (filter === 'merchants') return !p.isPerson;
        if (filter === 'gave') return p.balanceLabel === 'You Gave';
        if (filter === 'got') return p.balanceLabel === 'You Got';
        return true;
      }),
    [payees, filter],
  );

  return (
    <div className="space-y-3 px-4 py-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg text-white">PAYEES ({list.length})</h2>
        <button
          type="button"
          onClick={() => onQuickPay({ type: 'debit' })}
          className="inline-flex items-center gap-1 rounded-full bg-[#A3F055] px-3 py-1 text-[11px] font-bold text-[#0B0B0C]"
        >
          <Plus className="h-3 w-3" />
          Add
        </button>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'people', label: 'People' },
            { id: 'merchants', label: 'Merchants' },
            { id: 'gave', label: 'You Gave' },
            { id: 'got', label: 'You Got' },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold ${
              filter === f.id
                ? 'border-[#A3F055] bg-[#A3F055]/12 text-[#A3F055]'
                : 'border-[#26262A] bg-[#141416] text-[#8E8E93]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="rounded-2xl border border-[#222226] bg-[#141416] py-12 text-center text-xs text-[#8E8E93]">
          No payees yet. Upload a statement or log a payment.
        </p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#222226] bg-[#141416] divide-y divide-[#1F1F24]">
          {list.map((p) => (
            <MobilePayeeRow
              key={p.key}
              payee={p}
              onSelect={() => onSelectPayee(p.key)}
              onQuickPay={() =>
                onQuickPay({
                  type: 'debit',
                  payeeName: p.name,
                  upiId: p.upiId ?? '',
                  source: p.sources[0] ?? 'phonepe',
                  category: p.category,
                })
              }
            />
          ))}
        </div>
      )}
    </div>
  );
};

/* ---------------- Mobile Link Pay Tab ---------------- */
export const MobileLinkPayTab: React.FC<{
  deskMode: DeskMode;
  existingPayees: PayeeSummary[];
  prefill: QuickPayPrefill | null;
  onClearPrefill: () => void;
  onLogPayment: (p: NewLinkedPaymentInput) => void;
  onOpenPayee: (payeeName: string) => void;
}> = ({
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
  const [catTouched, setCatTouched] = useState(false);

  const [smsText, setSmsText] = useState('');
  const [autoStatus, setAutoStatus] = useState<AutoCapturePermissionStatus>({
    isNative: false,
    granted: false,
  });
  const [guideOpen, setGuideOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const refreshStatus = () => {
    getAutoCaptureStatus().then(setAutoStatus).catch(() => {});
  };
  useEffect(() => {
    refreshStatus();
  }, []);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.type) setType(prefill.type);
    if (prefill.payeeName) setPayeeName(prefill.payeeName);
    if (prefill.upiId !== undefined) setUpiId(prefill.upiId);
    if (prefill.source) setSource(prefill.source);
    if (prefill.category) {
      setCategory(prefill.category);
      setCatTouched(true);
    }
    onClearPrefill();
  }, [prefill, onClearPrefill]);

  useEffect(() => {
    if (!catTouched && payeeName.trim().length >= 3) {
      setCategory(categorizeTransaction(payeeName));
    }
  }, [payeeName, catTouched]);

  const parsedSms = useMemo(() => parseSmsNotification(smsText), [smsText]);
  const numAmt = Number(amount);
  const valid = Number.isFinite(numAmt) && numAmt > 0 && payeeName.trim().length > 0;
  const upiLink =
    upiId.trim().includes('@') && numAmt > 0
      ? `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=${encodeURIComponent(
          payeeName.trim() || 'Payee',
        )}&am=${numAmt.toFixed(2)}&cu=INR`
      : '';

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?autoLog=%ENCODED_NOTIFICATION%`
      : 'https://your-app.vercel.app/?autoLog=%ENCODED_NOTIFICATION%';

  const submitPayment = (payload: NewLinkedPaymentInput) => {
    onLogPayment(payload);
    setToast(`Logged ${formatINR(payload.amount, false)} (${payload.payeeName})`);
    setAmount('');
    setNote('');
    window.setTimeout(() => setToast(null), 4000);
  };

  return (
    <div className="space-y-3.5 px-4 py-4">
      {/* Live Auto-Detect Status */}
      <div className="rounded-2xl border border-[#222226] bg-[#141416] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <Radio
              className={`h-4 w-4 shrink-0 ${
                autoStatus.isNative && !autoStatus.granted
                  ? 'text-[#FF9F2E]'
                  : 'text-[#A3F055]'
              }`}
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white">
                {autoStatus.isNative
                  ? autoStatus.granted
                    ? 'Android Listener Active'
                    : 'Permission Required'
                  : 'Webhook / ?autoLog= Ready'}
              </p>
              <p className="truncate text-[11px] text-[#8E8E93]">
                {autoStatus.isNative
                  ? 'PhonePe, GPay, Slice & SMS'
                  : 'MacroDroid / Tasker URL mode'}
              </p>
            </div>
          </div>

          {autoStatus.isNative ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openNotificationAccessSettings()}
                className="inline-flex items-center gap-1 rounded-full bg-[#A3F055] px-3 py-1 text-[10px] font-bold text-[#0B0B0C]"
              >
                <Settings className="h-3 w-3" />
                Allow
              </button>
              <button
                type="button"
                onClick={refreshStatus}
                className="rounded-full border border-[#2C2C32] p-1 text-[#8E8E93]"
                aria-label="Refresh status"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setGuideOpen((v) => !v)}
              className="shrink-0 rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-3 py-1 text-[10px] font-semibold text-white"
            >
              {guideOpen ? 'Hide' : 'Guide'}
            </button>
          )}
        </div>

        {!autoStatus.isNative && guideOpen && (
          <div className="mt-3 space-y-2 border-t border-[#222226] pt-3 text-[11px] text-[#8E8E93]">
            <div className="flex items-center gap-2 rounded-xl border border-[#26262A] bg-[#0B0B0C] px-3 py-2">
              <code className="min-w-0 flex-1 break-all text-[10px] text-[#A3F055]">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(webhookUrl).catch(() => {});
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1200);
                }}
                className="shrink-0 text-white"
                aria-label="Copy URL"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#A3F055]" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            <p>
              Trigger on PhonePe/GPay/Slice/SMS notification → Open URL with encoded text.
              Saves directly into <strong className="text-white">Real Desk</strong>.
            </p>
          </div>
        )}
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#A3F055]/40 bg-[#141416] px-3.5 py-2.5 text-xs font-semibold text-[#A3F055]">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="truncate">{toast}</span>
          </span>
          {payeeName && (
            <button type="button" onClick={() => onOpenPayee(payeeName)} className="underline">
              View
            </button>
          )}
        </div>
      )}

      {/* Instant Payment Entry */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          submitPayment({
            type,
            amount: Math.round(numAmt * 100) / 100,
            payeeName: payeeName.trim(),
            upiId: upiId.trim() || undefined,
            source,
            category,
            date: date || getLocalTodayIso(),
            note: note.trim() || undefined,
          });
        }}
        className="space-y-3 rounded-2xl border border-[#222226] bg-[#141416] p-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm tracking-wider text-white">
            INSTANT ENTRY ({deskMode === 'real' ? 'REAL' : 'DEMO'})
          </h3>
          <div className="grid grid-cols-2 rounded-full bg-[#0B0B0C] p-0.5 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setType('debit')}
              className={`rounded-full px-3 py-1 transition ${
                type === 'debit' ? 'bg-[#FF9F2E] text-[#0B0B0C]' : 'text-[#8E8E93]'
              }`}
            >
              Paid
            </button>
            <button
              type="button"
              onClick={() => setType('credit')}
              className={`rounded-full px-3 py-1 transition ${
                type === 'credit' ? 'bg-[#A3F055] text-[#0B0B0C]' : 'text-[#8E8E93]'
              }`}
            >
              Recv
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="₹ Amount"
            className="font-money w-full rounded-xl border border-[#26262A] bg-[#0B0B0C] px-3 py-2.5 text-sm font-bold text-white outline-none focus:border-[#A3F055]"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="font-money w-full rounded-xl border border-[#26262A] bg-[#0B0B0C] px-2.5 py-2.5 text-xs text-white outline-none focus:border-[#A3F055]"
          />
        </div>

        <input
          type="text"
          list="mobile-payees-list"
          required
          value={payeeName}
          onChange={(e) => setPayeeName(e.target.value)}
          placeholder="Payee Name / Merchant"
          className="w-full rounded-xl border border-[#26262A] bg-[#0B0B0C] px-3 py-2.5 text-xs text-white outline-none focus:border-[#A3F055]"
        />
        <datalist id="mobile-payees-list">
          {existingPayees.map((p) => (
            <option key={p.key} value={p.name} />
          ))}
        </datalist>

        <input
          type="text"
          value={upiId}
          onChange={(e) => setUpiId(e.target.value)}
          placeholder="UPI ID (optional, e.g. name@ybl)"
          className="w-full rounded-xl border border-[#26262A] bg-[#0B0B0C] px-3 py-2 text-xs text-white outline-none focus:border-[#A3F055]"
        />

        <div className="grid grid-cols-2 gap-2.5">
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as AccountSource)}
            className="w-full rounded-xl border border-[#26262A] bg-[#0B0B0C] px-2.5 py-2 text-xs text-white outline-none"
          >
            {ACCOUNT_SOURCE_ORDER.map((src) => (
              <option key={src} value={src} className="bg-[#141416]">
                {ACCOUNT_SOURCE_SHORT[src]}
              </option>
            ))}
          </select>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as SpendingCategory);
              setCatTouched(true);
            }}
            className="w-full rounded-xl border border-[#26262A] bg-[#0B0B0C] px-2.5 py-2 text-xs text-white outline-none"
          >
            {ALL_CATEGORIES.map((c) => (
              <option key={c} value={c} className="bg-[#141416]">
                {c}
              </option>
            ))}
          </select>
        </div>

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note (optional)"
          className="w-full rounded-xl border border-[#26262A] bg-[#0B0B0C] px-3 py-2 text-xs text-white outline-none focus:border-[#A3F055]"
        />

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={!valid}
            className="flex-1 rounded-full bg-[#A3F055] py-2.5 text-xs font-bold text-[#0B0B0C] disabled:opacity-40"
          >
            Log Payment
          </button>
          {upiLink && (
            <button
              type="button"
              onClick={() => {
                window.location.href = upiLink;
              }}
              className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-2.5 text-xs font-bold text-[#0B0B0C]"
            >
              <Smartphone className="h-3.5 w-3.5" />
              UPI
              <ExternalLink className="h-3 w-3" />
            </button>
          )}
        </div>
      </form>

      {/* SMS Paste Parser */}
      <div className="space-y-2.5 rounded-2xl border border-[#222226] bg-[#141416] p-4">
        <div className="flex items-center gap-2">
          <ClipboardPaste className="h-4 w-4 text-[#FF9F2E]" />
          <h3 className="font-display text-sm tracking-wider text-white">SMS / ALERT PASTE</h3>
        </div>
        <textarea
          rows={2}
          value={smsText}
          onChange={(e) => setSmsText(e.target.value)}
          placeholder='Paste e.g. "Debited Rs 450 to VPA zomato@ybl"'
          className="w-full resize-none rounded-xl border border-[#26262A] bg-[#0B0B0C] p-3 text-xs text-white outline-none focus:border-[#FF9F2E]"
        />
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {SAMPLE_SMS_EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => setSmsText(ex.text)}
              className="shrink-0 rounded-full border border-[#26262A] bg-[#1A1A1D] px-2.5 py-1 text-[10px] font-semibold text-[#C7C7CC]"
            >
              {ex.label}
            </button>
          ))}
        </div>
        {parsedSms && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0B0B0C] p-3 text-xs">
            <div className="min-w-0">
              <p className="truncate font-bold text-white">{parsedSms.payeeName}</p>
              <p className="text-[10px] text-[#8E8E93]">
                {parsedSms.type.toUpperCase()} · {ACCOUNT_SOURCE_SHORT[parsedSms.source]} ·{' '}
                {formatDisplayDate(parsedSms.date)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`font-money font-bold ${
                  parsedSms.type === 'credit' ? 'text-[#A3F055]' : 'text-[#FF9F2E]'
                }`}
              >
                {formatINR(parsedSms.amount, false)}
              </span>
              <button
                type="button"
                onClick={() => {
                  submitPayment({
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
                }}
                className="rounded-full bg-[#A3F055] px-3 py-1 text-[10px] font-bold text-[#0B0B0C]"
              >
                Add
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- Mobile Statements Tab ---------------- */
export const MobileStatementsTab: React.FC<{
  files: StatementFile[];
  isParsing: boolean;
  onFilesSelected: (files: File[], overrideSource?: AccountSource) => void;
  onChangeFileSource: (fileId: string, source: AccountSource) => void;
  onRemoveFile: (fileId: string) => void;
  onOpenMapper: (fileId: string) => void;
  onTryDemo: () => void;
}> = ({
  files,
  isParsing,
  onFilesSelected,
  onChangeFileSource,
  onRemoveFile,
  onOpenMapper,
  onTryDemo,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-3.5 px-4 py-4">
      <div
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#2C2C32] bg-[#141416] px-4 py-8 text-center"
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".csv,.tsv,.txt,.xlsx,.xlsm,.xls,.pdf"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              onFilesSelected(Array.from(e.target.files));
              e.target.value = '';
            }
          }}
        />
        <span className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-[#A3F055] text-[#0B0B0C]">
          {isParsing ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <UploadCloud className="h-5 w-5" />
          )}
        </span>
        <p className="text-sm font-bold text-white">
          {isParsing ? 'Parsing locally…' : 'Tap to upload statements'}
        </p>
        <p className="mt-1 text-[11px] text-[#8E8E93]">CSV, XLSX, XLS or PDF · 100% local</p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTryDemo();
          }}
          className="mt-3.5 rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-4 py-1.5 text-[11px] font-semibold text-white"
        >
          Open Demo Desk
        </button>
      </div>

      {files.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-[#222226] bg-[#141416] divide-y divide-[#1F1F24]">
          {files.map((file) => (
            <div key={file.id} className="space-y-2 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  {file.fileType === 'pdf' ? (
                    <FileText className="h-4 w-4 shrink-0 text-[#FF9F2E]" />
                  ) : (
                    <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#A3F055]" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">{file.name}</p>
                    <p className="text-[10px] text-[#8E8E93]">
                      {file.fileType.toUpperCase()} · {formatFileSize(file.size)} ·{' '}
                      {file.transactionCount} txns
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveFile(file.id)}
                  className="p-1 text-[#8E8E93] hover:text-[#FF9F2E]"
                  aria-label={`Remove ${file.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <select
                  value={file.source}
                  onChange={(e) =>
                    onChangeFileSource(file.id, e.target.value as AccountSource)
                  }
                  className="rounded-full border border-[#26262A] bg-[#0B0B0C] px-2.5 py-1 text-[10px] font-semibold text-white"
                >
                  {ACCOUNT_SOURCE_ORDER.map((src) => (
                    <option key={src} value={src} className="bg-[#141416]">
                      {ACCOUNT_SOURCE_LABELS[src]}
                    </option>
                  ))}
                </select>
                {file.rawTable && (
                  <button
                    type="button"
                    onClick={() => onOpenMapper(file.id)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#A3F055]/15 px-2.5 py-1 text-[10px] font-bold text-[#A3F055]"
                  >
                    <Columns3 className="h-3 w-3" />
                    {file.status === 'needs-mapping' ? 'Map Columns' : 'Remap'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ---------------- Mobile Ledger Tab ---------------- */
export const MobileLedgerTab: React.FC<{
  transactions: ClassifiedTransaction[];
  excludeSelfTransfers: boolean;
  onToggleExclude: (next: boolean) => void;
  onToggleRowTransfer: (txn: ClassifiedTransaction) => void;
  onPrintReport: () => void;
}> = ({
  transactions,
  excludeSelfTransfers,
  onToggleExclude,
  onToggleRowTransfer,
  onPrintReport,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'expense' | 'income' | 'self-transfer'>(
    'all',
  );
  const [limit, setLimit] = useState(40);

  const filtered = useMemo(() => {
    const base =
      statusFilter === 'all'
        ? transactions
        : transactions.filter((t) => t.status === statusFilter);
    return [...base].sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, statusFilter]);

  return (
    <div className="space-y-3 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg text-white">LEDGER ({filtered.length})</h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrintReport}
            className="rounded-full border border-[#26262A] bg-[#141416] p-1.5 text-white"
            aria-label="Print report"
          >
            <Printer className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportTransactionsToCsv(filtered)}
            className="inline-flex items-center gap-1 rounded-full bg-[#A3F055] px-3 py-1 text-[11px] font-bold text-[#0B0B0C] disabled:opacity-40"
          >
            <Download className="h-3 w-3" />
            CSV
          </button>
        </div>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'expense', label: 'Expense' },
            { id: 'income', label: 'Income' },
            { id: 'self-transfer', label: 'Transfers' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setStatusFilter(t.id)}
            className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold ${
              statusFilter === t.id
                ? 'border-white bg-white text-[#0B0B0C]'
                : 'border-[#26262A] bg-[#141416] text-[#8E8E93]'
            }`}
          >
            {t.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onToggleExclude(!excludeSelfTransfers)}
          className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
            excludeSelfTransfers
              ? 'bg-[#A3F055]/15 text-[#A3F055]'
              : 'bg-[#FF9F2E]/15 text-[#FF9F2E]'
          }`}
        >
          {excludeSelfTransfers ? 'True Mode' : 'Raw Mode'}
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-[#222226] bg-[#141416] py-12 text-center text-xs text-[#8E8E93]">
          No transactions match filters.
        </p>
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-[#222226] bg-[#141416] divide-y divide-[#1F1F24]">
            {filtered.slice(0, limit).map((txn) => {
              const isTransfer = txn.status === 'self-transfer';
              return (
                <div
                  key={txn.id}
                  className={`flex items-center justify-between gap-3 px-3.5 py-3 ${
                    isTransfer && excludeSelfTransfers ? 'opacity-55' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-[13px] font-semibold text-white ${
                        isTransfer && excludeSelfTransfers ? 'line-through' : ''
                      }`}
                    >
                      {txn.merchant}
                    </p>
                    <p className="truncate text-[11px] text-[#8E8E93]">
                      {formatDisplayDate(txn.date)} · {ACCOUNT_SOURCE_SHORT[txn.source]} ·{' '}
                      {txn.category}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-money text-[13px] font-bold ${
                        txn.credit > 0 ? 'text-[#A3F055]' : 'text-[#FF9F2E]'
                      }`}
                    >
                      {txn.credit > 0
                        ? `+${formatINR(txn.credit, false)}`
                        : `−${formatINR(txn.debit, false)}`}
                    </p>
                    <button
                      type="button"
                      onClick={() => onToggleRowTransfer(txn)}
                      className={`mt-0.5 rounded-full px-2 py-0.2 text-[9px] font-bold uppercase ${
                        isTransfer
                          ? 'bg-[#FF9F2E] text-[#0B0B0C]'
                          : 'bg-[#1F1F23] text-[#C7C7CC]'
                      }`}
                    >
                      {isTransfer ? 'Self-Transfer' : txn.status}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {filtered.length > limit && (
            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => setLimit((n) => n + 40)}
                className="rounded-full border border-[#26262A] bg-[#141416] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Load more ({filtered.length - limit} left)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

/* ---------------- Mobile Analytics Tab ---------------- */
export const MobileAnalyticsTab: React.FC<{
  stats: DashboardKPIStats;
  cashflowMetrics: CashflowMetrics;
  monthlySeries: MonthlyChartDatum[];
  categorySummaries: CategorySummary[];
  recurringBills: RecurringBill[];
  duplicateAlerts: DuplicateAlert[];
  onExcludeDuplicate: (txnId: string) => void;
  onPrintReport: () => void;
}> = ({
  stats,
  cashflowMetrics,
  monthlySeries,
  categorySummaries,
  recurringBills,
  duplicateAlerts,
  onExcludeDuplicate,
  onPrintReport,
}) => (
  <div className="space-y-3.5 px-4 py-4">
    <div className="flex items-center justify-between">
      <h2 className="font-display text-lg text-white">ANALYTICS</h2>
      <button
        type="button"
        onClick={onPrintReport}
        className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#0B0B0C]"
      >
        <Printer className="h-3 w-3" />
        PDF
      </button>
    </div>

    <div className="grid grid-cols-2 gap-2.5">
      <div className="rounded-2xl border border-[#222226] bg-[#141416] p-3.5">
        <p className="font-display text-[10px] tracking-wider text-[#8E8E93]">SAVINGS RATE</p>
        <p className="font-money mt-1 text-xl font-bold text-[#A3F055]">
          {cashflowMetrics.savingsRate !== null
            ? `${cashflowMetrics.savingsRate.toFixed(1)}%`
            : '—'}
        </p>
      </div>
      <div className="rounded-2xl border border-[#222226] bg-[#141416] p-3.5">
        <p className="font-display text-[10px] tracking-wider text-[#8E8E93]">DAILY AVG</p>
        <p className="font-money mt-1 text-xl font-bold text-white">
          {formatINRCompact(cashflowMetrics.dailyAverageSpend)}
        </p>
      </div>
      <div className="rounded-2xl border border-[#222226] bg-[#141416] p-3.5">
        <p className="font-display text-[10px] tracking-wider text-[#8E8E93]">EXCL. TRANSFERS</p>
        <p className="font-money mt-1 text-xl font-bold text-[#FF9F2E]">
          {formatINRCompact(stats.excludedTotal)}
        </p>
        <p className="text-[10px] text-[#8E8E93]">{stats.mirrorPairCount} mirror pairs</p>
      </div>
      <div className="rounded-2xl border border-[#222226] bg-[#141416] p-3.5">
        <p className="font-display text-[10px] tracking-wider text-[#8E8E93]">PEAK DAY</p>
        <p className="font-money mt-1 text-xl font-bold text-white">
          {cashflowMetrics.highestSpendDay
            ? formatINRCompact(cashflowMetrics.highestSpendDay.amount)
            : '₹0'}
        </p>
        <p className="truncate text-[10px] text-[#8E8E93]">
          {cashflowMetrics.highestSpendDay
            ? cashflowMetrics.highestSpendDay.topMerchant
            : '—'}
        </p>
      </div>
    </div>

    {monthlySeries.length > 0 && (
      <div className="rounded-2xl border border-[#222226] bg-[#141416] p-4">
        <p className="font-display mb-2 text-xs tracking-wider text-[#8E8E93]">
          MONTHLY CREDIT VS DEBIT
        </p>
        <div className="h-[180px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlySeries.slice(-6)} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#8E8E93' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v: number) => formatINRCompact(v)} tick={{ fontSize: 9, fill: '#8E8E93' }} axisLine={false} tickLine={false} width={52} />
              <Tooltip
                contentStyle={{
                  background: '#141416',
                  border: '1px solid #2C2C32',
                  borderRadius: '12px',
                  fontSize: '11px',
                  color: '#fff',
                }}
                formatter={(v: number) => formatINR(v, false)}
              />
              <Bar dataKey="credit" fill="#A3F055" radius={[999, 999, 0, 0]} />
              <Bar dataKey="debit" fill="#FF9F2E" radius={[999, 999, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    )}

    {categorySummaries.length > 0 && (
      <div className="overflow-hidden rounded-2xl border border-[#222226] bg-[#141416]">
        <p className="font-display border-b border-[#222226] px-4 py-2.5 text-xs tracking-wider text-[#8E8E93]">
          CATEGORIES
        </p>
        <div className="divide-y divide-[#1F1F24]">
          {categorySummaries.map((c) => (
            <div key={c.category} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
              <span className="font-semibold text-white">{c.category}</span>
              <span className="font-money font-bold text-[#FF9F2E]">
                {formatINR(c.amount, false)}{' '}
                <span className="text-[10px] font-normal text-[#8E8E93]">
                  {c.sharePct.toFixed(0)}%
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    )}

    {duplicateAlerts.length > 0 && (
      <div className="overflow-hidden rounded-2xl border border-[#FF9F2E]/40 bg-[#141416]">
        <p className="font-display flex items-center gap-1.5 px-4 py-2.5 text-xs tracking-wider text-[#FF9F2E]">
          <AlertTriangle className="h-3.5 w-3.5" />
          DUPLICATE ALERTS ({duplicateAlerts.length})
        </p>
        <div className="divide-y divide-[#222226]">
          {duplicateAlerts.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="truncate font-bold text-white">{d.merchant}</p>
                <p className="text-[10px] text-[#8E8E93]">{formatDisplayDate(d.dateA)}</p>
              </div>
              <button
                type="button"
                onClick={() => onExcludeDuplicate(d.txnIdB)}
                className="rounded-full bg-[#FF9F2E] px-2.5 py-1 text-[10px] font-bold text-[#0B0B0C]"
              >
                Exclude
              </button>
            </div>
          ))}
        </div>
      </div>
    )}

    {recurringBills.length > 0 && (
      <div className="overflow-hidden rounded-2xl border border-[#222226] bg-[#141416]">
        <p className="font-display border-b border-[#222226] px-4 py-2.5 text-xs tracking-wider text-[#8E8E93]">
          RECURRING BILLS ({recurringBills.length})
        </p>
        <div className="divide-y divide-[#1F1F24]">
          {recurringBills.map((b) => (
            <div key={b.merchant} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="truncate font-bold text-white">{b.merchant}</p>
                <p className="text-[10px] text-[#8E8E93]">{b.monthsCount} mos detected</p>
              </div>
              <span className="font-money font-bold text-[#A3F055]">
                {formatINR(b.averageAmount, false)}/mo
              </span>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);

/* ---------------- Mobile Rules Tab ---------------- */
export const MobileRulesTab: React.FC<{
  deskMode: DeskMode;
  profile: SelfTransferProfile;
  storageBytes: number;
  hasData: boolean;
  onChangeProfile: (next: SelfTransferProfile) => void;
  onExportBackup: () => void;
  onResetDemo: () => void;
  onClearReal: () => void;
}> = ({
  deskMode,
  profile,
  storageBytes,
  hasData,
  onChangeProfile,
  onExportBackup,
  onResetDemo,
  onClearReal,
}) => {
  const [kwDraft, setKwDraft] = useState('');
  const [upiDraft, setUpiDraft] = useState('');

  return (
    <div className="space-y-3.5 px-4 py-4">
      <h2 className="font-display text-lg text-white">
        RULES &amp; STORAGE ({deskMode === 'real' ? 'REAL' : 'DEMO'})
      </h2>

      <div className="space-y-3 rounded-2xl border border-[#222226] bg-[#141416] p-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#C7C7CC]">Your Name</label>
          <input
            type="text"
            value={profile.name}
            onChange={(e) => onChangeProfile({ ...profile, name: e.target.value })}
            placeholder="e.g. Aarav Sharma"
            className="w-full rounded-xl border border-[#26262A] bg-[#0B0B0C] px-3 py-2 text-xs text-white outline-none focus:border-[#A3F055]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#C7C7CC]">Own UPI IDs</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={upiDraft}
              onChange={(e) => setUpiDraft(e.target.value)}
              placeholder="name@ybl"
              className="min-w-0 flex-1 rounded-xl border border-[#26262A] bg-[#0B0B0C] px-3 py-2 text-xs text-white outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const v = upiDraft.trim();
                if (v && !profile.upiIds.includes(v)) {
                  onChangeProfile({ ...profile, upiIds: [...profile.upiIds, v] });
                }
                setUpiDraft('');
              }}
              className="rounded-full bg-[#A3F055] px-3.5 py-2 text-xs font-bold text-[#0B0B0C]"
            >
              Add
            </button>
          </div>
          {profile.upiIds.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {profile.upiIds.map((u) => (
                <span
                  key={u}
                  className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] text-white"
                >
                  {u}
                  <button
                    type="button"
                    onClick={() =>
                      onChangeProfile({
                        ...profile,
                        upiIds: profile.upiIds.filter((x) => x !== u),
                      })
                    }
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-semibold text-[#C7C7CC]">Transfer Keywords</label>
            <button
              type="button"
              onClick={() =>
                onChangeProfile({
                  ...profile,
                  keywords: [...DEFAULT_SELF_TRANSFER_KEYWORDS],
                })
              }
              className="text-[11px] font-semibold text-[#A3F055]"
            >
              Reset
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={kwDraft}
              onChange={(e) => setKwDraft(e.target.value)}
              placeholder="e.g. cred bill"
              className="min-w-0 flex-1 rounded-xl border border-[#26262A] bg-[#0B0B0C] px-3 py-2 text-xs text-white outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const v = kwDraft.trim();
                if (v && !profile.keywords.includes(v)) {
                  onChangeProfile({ ...profile, keywords: [...profile.keywords, v] });
                }
                setKwDraft('');
              }}
              className="rounded-full bg-[#A3F055] px-3.5 py-2 text-xs font-bold text-[#0B0B0C]"
            >
              Add
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {profile.keywords.map((k) => (
              <span
                key={k}
                className="inline-flex items-center gap-1 rounded-full border border-[#FF9F2E]/35 bg-[#FF9F2E]/12 px-2.5 py-0.5 text-[11px] text-[#FF9F2E]"
              >
                {k}
                <button
                  type="button"
                  onClick={() =>
                    onChangeProfile({
                      ...profile,
                      keywords: profile.keywords.filter((x) => x !== k),
                    })
                  }
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-[#222226] bg-[#141416] p-4">
        <p className="text-xs text-[#8E8E93]">
          Stored in <code className="text-[#A3F055]">finsweep_{deskMode}_*</code> (~
          {(storageBytes / 1024).toFixed(1)} KB).
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!hasData}
            onClick={onExportBackup}
            className="flex-1 rounded-full border border-[#2C2C32] bg-[#1A1A1D] py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            Backup CSV
          </button>
          {deskMode === 'demo' ? (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#FF9F2E] py-2 text-xs font-bold text-[#0B0B0C]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          ) : (
            <button
              type="button"
              onClick={onClearReal}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#FF9F2E] py-2 text-xs font-bold text-[#0B0B0C]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Real
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
