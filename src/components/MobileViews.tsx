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

export type MobileTheme = 'light' | 'dark';

export interface MobilePalette {
  bg: string;
  surface: string;
  border: string;
  divide: string;
  text: string;
  muted: string;
  inputBg: string;
  pillIdle: string;
  isDark: boolean;
}

export function getMobilePalette(theme: MobileTheme): MobilePalette {
  if (theme === 'dark') {
    return {
      bg: 'bg-[#0F1115]',
      surface: 'bg-[#181B22]',
      border: 'border-[#242934]',
      divide: 'divide-[#242934]',
      text: 'text-[#F1F5F9]',
      muted: 'text-[#8B92A5]',
      inputBg: 'bg-[#181B22]',
      pillIdle: 'border-[#2B313E] bg-[#181B22] text-[#9BA3B4]',
      isDark: true,
    };
  }
  return {
    bg: 'bg-white',
    surface: 'bg-[#F5F6F8]',
    border: 'border-[#ECEEF2]',
    divide: 'divide-[#ECEEF2]',
    text: 'text-[#1E2022]',
    muted: 'text-[#7C7E8C]',
    inputBg: 'bg-[#F5F6F8]',
    pillIdle: 'border-[#E5E7EB] bg-white text-[#525866]',
    isDark: false,
  };
}

const PASTEL_LIGHT = [
  { bg: '#E6F7F2', fg: '#008764' },
  { bg: '#FDEEEB', fg: '#C83E24' },
  { bg: '#EEF2FF', fg: '#4338CA' },
  { bg: '#FFF6E5', fg: '#B45309' },
  { bg: '#F3E8FF', fg: '#6B21A8' },
  { bg: '#E0F2FE', fg: '#0369A1' },
];

const PASTEL_DARK = [
  { bg: '#0D2E25', fg: '#2DD4A7' },
  { bg: '#321B17', fg: '#F48269' },
  { bg: '#1D223A', fg: '#93A5FF' },
  { bg: '#2F2513', fg: '#FBBF24' },
  { bg: '#281B36', fg: '#C084FC' },
  { bg: '#132836', fg: '#38BDF8' },
];

export const MobilePayeeIcon: React.FC<{
  payee: PayeeSummary;
  isDark: boolean;
}> = ({ payee, isDark }) => {
  let hash = 0;
  for (let i = 0; i < payee.name.length; i++) {
    hash = (hash * 31 + payee.name.charCodeAt(i)) | 0;
  }
  const palette = isDark ? PASTEL_DARK : PASTEL_LIGHT;
  const tone = palette[Math.abs(hash) % palette.length]!;
  return (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
      style={{ backgroundColor: tone.bg, color: tone.fg }}
      aria-hidden="true"
    >
      {payee.emoji ? (
        <span className="text-[15px] leading-none">{payee.emoji}</span>
      ) : (
        <span>{payee.initials}</span>
      )}
    </span>
  );
};

export const MobilePayeeRow: React.FC<{
  payee: PayeeSummary;
  pal: MobilePalette;
  onSelect: () => void;
  onQuickPay: () => void;
}> = ({ payee, pal, onSelect, onQuickPay }) => {
  const isPositive = payee.netBalance > 0.01;
  const isSettled = Math.abs(payee.netBalance) <= 0.01;
  const primarySource = payee.sources[0]
    ? ACCOUNT_SOURCE_SHORT[payee.sources[0]]
    : 'UPI';

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <MobilePayeeIcon payee={payee} isDark={pal.isDark} />
        <div className="min-w-0 flex-1">
          <p className={`truncate text-[14px] font-semibold ${pal.text}`}>
            {payee.name}
          </p>
          <p className={`truncate text-[12px] ${pal.muted}`}>
            {payee.txnCount} txn{payee.txnCount === 1 ? '' : 's'} · {primarySource}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p
            className={`font-money text-[13px] font-semibold ${
              isSettled
                ? pal.muted
                : isPositive
                  ? 'text-[#00B386]'
                  : 'text-[#EB5B3C]'
            }`}
          >
            {isSettled
              ? '₹0'
              : isPositive
                ? `+${formatINR(payee.netBalance, false)}`
                : `−${formatINR(Math.abs(payee.netBalance), false)}`}
          </p>
          <p className={`text-[10px] ${pal.muted}`}>{payee.balanceLabel}</p>
        </div>
      </button>

      <button
        type="button"
        onClick={onQuickPay}
        aria-label={`Record payment to ${payee.name}`}
        title={`Record payment to ${payee.name}`}
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition active:scale-95 ${pal.border} ${pal.surface} ${pal.muted} hover:border-[#00B386] hover:text-[#00B386]`}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

/* ---------------- Mobile Payees Tab ---------------- */
export const MobilePayeesTab: React.FC<{
  payees: PayeeSummary[];
  pal: MobilePalette;
  onSelectPayee: (key: string) => void;
  onQuickPay: (prefill: QuickPayPrefill) => void;
}> = ({ payees, pal, onSelectPayee, onQuickPay }) => {
  const [filter, setFilter] = useState<'all' | 'people' | 'merchants' | 'gave' | 'got'>('all');

  const list = useMemo(() => {
    return payees.filter((p) => {
      if (filter === 'people') return p.isPerson;
      if (filter === 'merchants') return !p.isPerson;
      if (filter === 'gave') return p.balanceLabel === 'You Gave';
      if (filter === 'got') return p.balanceLabel === 'You Got';
      return true;
    });
  }, [payees, filter]);

  return (
    <div className="pb-4">
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <h2 className={`text-[15px] font-bold ${pal.text}`}>
          All Payees ({list.length})
        </h2>
        <button
          type="button"
          onClick={() => onQuickPay({ type: 'debit' })}
          className="inline-flex items-center gap-1 rounded-full bg-[#00B386] px-3 py-1 text-[11px] font-semibold text-white"
        >
          <Plus className="h-3 w-3" />
          Add
        </button>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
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
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              filter === f.id
                ? 'border-[#00B386] bg-[#00B386]/10 text-[#00B386]'
                : pal.pillIdle
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className={`px-4 py-12 text-center text-xs ${pal.muted}`}>
          No payees yet. Import a statement or log a payment.
        </p>
      ) : (
        <div className={`border-y ${pal.border} divide-y ${pal.divide}`}>
          {list.map((p) => (
            <MobilePayeeRow
              key={p.key}
              payee={p}
              pal={pal}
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
  pal: MobilePalette;
  existingPayees: PayeeSummary[];
  prefill: QuickPayPrefill | null;
  onClearPrefill: () => void;
  onLogPayment: (p: NewLinkedPaymentInput) => void;
  onOpenPayee: (payeeName: string) => void;
}> = ({
  deskMode,
  pal,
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
    <div className="space-y-4 px-4 py-4">
      {/* Live Auto-Detect Status Card */}
      <div className={`rounded-xl border p-3 ${pal.border} ${pal.surface}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Radio
              className={`h-4 w-4 shrink-0 ${
                autoStatus.isNative && !autoStatus.granted
                  ? 'text-[#EB5B3C]'
                  : 'text-[#00B386]'
              }`}
            />
            <div className="min-w-0">
              <p className={`truncate text-xs font-semibold ${pal.text}`}>
                {autoStatus.isNative
                  ? autoStatus.granted
                    ? 'Android Listener Active'
                    : 'Enable Notification Access'
                  : 'URL Auto-Log Ready'}
              </p>
              <p className={`truncate text-[11px] ${pal.muted}`}>
                {autoStatus.isNative
                  ? 'Capturing PhonePe, GPay, Slice & SMS'
                  : 'MacroDroid / Tasker ?autoLog= webhook'}
              </p>
            </div>
          </div>

          {autoStatus.isNative ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openNotificationAccessSettings()}
                className="inline-flex items-center gap-1 rounded-full bg-[#00B386] px-2.5 py-1 text-[10px] font-semibold text-white"
              >
                <Settings className="h-3 w-3" />
                Allow
              </button>
              <button
                type="button"
                onClick={refreshStatus}
                className={`rounded-full border p-1 ${pal.border} ${pal.muted}`}
                aria-label="Refresh status"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setGuideOpen((v) => !v)}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${pal.border} ${pal.text}`}
            >
              {guideOpen ? 'Hide' : 'Guide'}
            </button>
          )}
        </div>

        {!autoStatus.isNative && guideOpen && (
          <div className={`mt-3 space-y-2 border-t pt-2.5 text-[11px] ${pal.border} ${pal.muted}`}>
            <div className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${pal.border} ${pal.bg}`}>
              <code className="min-w-0 flex-1 break-all text-[10px] text-[#00B386]">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(webhookUrl).catch(() => {});
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1200);
                }}
                className="shrink-0 p-1"
                aria-label="Copy URL"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#00B386]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <p>
              Set MacroDroid/Tasker to open this URL on PhonePe, GPay, Slice, or bank SMS
              notifications. Auto-saves to <strong>Real Desk</strong>.
            </p>
          </div>
        )}
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#00B386]/40 bg-[#00B386]/10 px-3 py-2 text-xs font-medium text-[#00B386]">
          <span className="inline-flex items-center gap-1.5 truncate">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {toast}
          </span>
          {payeeName && (
            <button
              type="button"
              onClick={() => onOpenPayee(payeeName)}
              className="shrink-0 underline"
            >
              View
            </button>
          )}
        </div>
      )}

      {/* Instant Payment Entry Form */}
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
        className={`space-y-3 rounded-xl border p-4 ${pal.border}`}
      >
        <div className="flex items-center justify-between">
          <h3 className={`text-[13px] font-bold ${pal.text}`}>
            Instant Entry ({deskMode === 'real' ? 'Real' : 'Demo'})
          </h3>
          <div className={`grid grid-cols-2 rounded-full p-0.5 text-[11px] font-semibold ${pal.surface}`}>
            <button
              type="button"
              onClick={() => setType('debit')}
              className={`rounded-full px-3 py-1 transition ${
                type === 'debit' ? 'bg-[#EB5B3C] text-white' : pal.muted
              }`}
            >
              Paid
            </button>
            <button
              type="button"
              onClick={() => setType('credit')}
              className={`rounded-full px-3 py-1 transition ${
                type === 'credit' ? 'bg-[#00B386] text-white' : pal.muted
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
            className={`font-money w-full rounded-xl border px-3 py-2.5 text-sm font-semibold outline-none focus:border-[#00B386] ${pal.border} ${pal.inputBg} ${pal.text}`}
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`font-money w-full rounded-xl border px-2.5 py-2.5 text-xs outline-none focus:border-[#00B386] ${pal.border} ${pal.inputBg} ${pal.text}`}
          />
        </div>

        <input
          type="text"
          list="mobile-payees-list"
          required
          value={payeeName}
          onChange={(e) => setPayeeName(e.target.value)}
          placeholder="Payee Name / Merchant"
          className={`w-full rounded-xl border px-3 py-2.5 text-xs outline-none focus:border-[#00B386] ${pal.border} ${pal.inputBg} ${pal.text}`}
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
          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none focus:border-[#00B386] ${pal.border} ${pal.inputBg} ${pal.text}`}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as AccountSource)}
            className={`w-full rounded-xl border px-2.5 py-2 text-xs outline-none ${pal.border} ${pal.inputBg} ${pal.text}`}
          >
            {ACCOUNT_SOURCE_ORDER.map((src) => (
              <option key={src} value={src}>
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
            className={`w-full rounded-xl border px-2.5 py-2 text-xs outline-none ${pal.border} ${pal.inputBg} ${pal.text}`}
          >
            {ALL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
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
          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none focus:border-[#00B386] ${pal.border} ${pal.inputBg} ${pal.text}`}
        />

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={!valid}
            className="flex-1 rounded-xl bg-[#00B386] py-2.5 text-xs font-bold text-white disabled:opacity-40"
          >
            Log Payment
          </button>
          {upiLink && (
            <button
              type="button"
              onClick={() => {
                window.location.href = upiLink;
              }}
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2.5 text-xs font-semibold ${pal.border} ${pal.text}`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              UPI
              <ExternalLink className="h-3 w-3" />
            </button>
          )}
        </div>
      </form>

      {/* SMS Paste Parser */}
      <div className={`space-y-2.5 rounded-xl border p-4 ${pal.border}`}>
        <div className="flex items-center gap-2">
          <ClipboardPaste className="h-4 w-4 text-[#00B386]" />
          <h3 className={`text-[13px] font-bold ${pal.text}`}>SMS / Alert Paste</h3>
        </div>
        <textarea
          rows={2}
          value={smsText}
          onChange={(e) => setSmsText(e.target.value)}
          placeholder='Paste e.g. "Debited Rs 450 to VPA zomato@ybl"'
          className={`w-full resize-none rounded-xl border p-2.5 text-xs outline-none focus:border-[#00B386] ${pal.border} ${pal.inputBg} ${pal.text}`}
        />
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {SAMPLE_SMS_EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => setSmsText(ex.text)}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-medium ${pal.pillIdle}`}
            >
              {ex.label}
            </button>
          ))}
        </div>
        {parsedSms && (
          <div className={`flex items-center justify-between gap-2 rounded-xl p-2.5 text-xs ${pal.surface}`}>
            <div className="min-w-0">
              <p className={`truncate font-semibold ${pal.text}`}>
                {parsedSms.payeeName}
              </p>
              <p className={`text-[10px] ${pal.muted}`}>
                {parsedSms.type.toUpperCase()} · {ACCOUNT_SOURCE_SHORT[parsedSms.source]} ·{' '}
                {formatDisplayDate(parsedSms.date)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`font-money font-bold ${
                  parsedSms.type === 'credit' ? 'text-[#00B386]' : 'text-[#EB5B3C]'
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
                className="rounded-full bg-[#00B386] px-2.5 py-1 text-[10px] font-bold text-white"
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
  pal: MobilePalette;
  onFilesSelected: (files: File[], overrideSource?: AccountSource) => void;
  onChangeFileSource: (fileId: string, source: AccountSource) => void;
  onRemoveFile: (fileId: string) => void;
  onOpenMapper: (fileId: string) => void;
  onTryDemo: () => void;
}> = ({
  files,
  isParsing,
  pal,
  onFilesSelected,
  onChangeFileSource,
  onRemoveFile,
  onOpenMapper,
  onTryDemo,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-4 px-4 py-4">
      <div
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center ${pal.border} ${pal.surface}`}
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
        <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#00B386]/15 text-[#00B386]">
          {isParsing ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <UploadCloud className="h-5 w-5" />
          )}
        </span>
        <p className={`text-sm font-semibold ${pal.text}`}>
          {isParsing ? 'Parsing locally…' : 'Tap to upload statements'}
        </p>
        <p className={`mt-1 text-[11px] ${pal.muted}`}>
          CSV, XLSX, XLS or PDF · 100% on-device
        </p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTryDemo();
          }}
          className={`mt-3 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold ${pal.border} ${pal.bg} ${pal.text}`}
        >
          Switch to Demo Desk
        </button>
      </div>

      {files.length > 0 && (
        <div className={`overflow-hidden rounded-xl border divide-y ${pal.border} ${pal.divide}`}>
          {files.map((file) => (
            <div key={file.id} className="space-y-2 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  {file.fileType === 'pdf' ? (
                    <FileText className="h-4 w-4 shrink-0 text-[#EB5B3C]" />
                  ) : (
                    <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#00B386]" />
                  )}
                  <div className="min-w-0">
                    <p className={`truncate text-xs font-semibold ${pal.text}`}>
                      {file.name}
                    </p>
                    <p className={`text-[10px] ${pal.muted}`}>
                      {file.fileType.toUpperCase()} · {formatFileSize(file.size)} ·{' '}
                      {file.transactionCount} txns
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveFile(file.id)}
                  className={`p-1 ${pal.muted} hover:text-[#EB5B3C]`}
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
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${pal.border} ${pal.surface} ${pal.text}`}
                >
                  {ACCOUNT_SOURCE_ORDER.map((src) => (
                    <option key={src} value={src}>
                      {ACCOUNT_SOURCE_LABELS[src]}
                    </option>
                  ))}
                </select>
                {file.rawTable && (
                  <button
                    type="button"
                    onClick={() => onOpenMapper(file.id)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#00B386]/12 px-2.5 py-1 text-[10px] font-semibold text-[#00B386]"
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
  pal: MobilePalette;
  excludeSelfTransfers: boolean;
  onToggleExclude: (next: boolean) => void;
  onToggleRowTransfer: (txn: ClassifiedTransaction) => void;
  onPrintReport: () => void;
}> = ({
  transactions,
  pal,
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
    <div className="pb-4">
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
        <h2 className={`text-[15px] font-bold ${pal.text}`}>
          Ledger ({filtered.length})
        </h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrintReport}
            className={`rounded-full border p-1.5 ${pal.border} ${pal.text}`}
            aria-label="Print report"
          >
            <Printer className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportTransactionsToCsv(filtered)}
            className="inline-flex items-center gap-1 rounded-full bg-[#00B386] px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
          >
            <Download className="h-3 w-3" />
            CSV
          </button>
        </div>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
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
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
              statusFilter === t.id
                ? 'border-[#00B386] bg-[#00B386]/10 text-[#00B386]'
                : pal.pillIdle
            }`}
          >
            {t.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onToggleExclude(!excludeSelfTransfers)}
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
            excludeSelfTransfers
              ? 'border-[#00B386] bg-[#00B386]/10 text-[#00B386]'
              : 'border-[#EB5B3C] bg-[#EB5B3C]/10 text-[#EB5B3C]'
          }`}
        >
          {excludeSelfTransfers ? 'True Mode' : 'Raw Mode'}
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className={`px-4 py-12 text-center text-xs ${pal.muted}`}>
          No transactions match filters.
        </p>
      ) : (
        <>
          <div className={`border-y ${pal.border} divide-y ${pal.divide}`}>
            {filtered.slice(0, limit).map((txn) => {
              const isTransfer = txn.status === 'self-transfer';
              return (
                <div
                  key={txn.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 ${
                    isTransfer && excludeSelfTransfers ? 'opacity-55' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-[13px] font-semibold ${pal.text} ${
                        isTransfer && excludeSelfTransfers ? 'line-through' : ''
                      }`}
                    >
                      {txn.merchant}
                    </p>
                    <p className={`truncate text-[11px] ${pal.muted}`}>
                      {formatDisplayDate(txn.date)} · {ACCOUNT_SOURCE_SHORT[txn.source]} ·{' '}
                      {txn.category}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-money text-[13px] font-semibold ${
                        txn.credit > 0 ? 'text-[#00B386]' : 'text-[#EB5B3C]'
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
                          ? 'bg-[#EB5B3C]/15 text-[#EB5B3C]'
                          : 'bg-[#00B386]/12 text-[#00B386]'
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
            <div className="px-4 pt-3 text-center">
              <button
                type="button"
                onClick={() => setLimit((n) => n + 40)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold ${pal.border} ${pal.text}`}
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
  pal: MobilePalette;
  stats: DashboardKPIStats;
  cashflowMetrics: CashflowMetrics;
  monthlySeries: MonthlyChartDatum[];
  categorySummaries: CategorySummary[];
  recurringBills: RecurringBill[];
  duplicateAlerts: DuplicateAlert[];
  onExcludeDuplicate: (txnId: string) => void;
  onPrintReport: () => void;
}> = ({
  pal,
  stats,
  cashflowMetrics,
  monthlySeries,
  categorySummaries,
  recurringBills,
  duplicateAlerts,
  onExcludeDuplicate,
  onPrintReport,
}) => (
  <div className="space-y-4 px-4 py-4">
    <div className="flex items-center justify-between">
      <h2 className={`text-[15px] font-bold ${pal.text}`}>Analytics</h2>
      <button
        type="button"
        onClick={onPrintReport}
        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold ${pal.border} ${pal.text}`}
      >
        <Printer className="h-3 w-3" />
        PDF Report
      </button>
    </div>

    <div className="grid grid-cols-2 gap-2.5">
      <div className={`rounded-xl border p-3 ${pal.border}`}>
        <p className={`text-[11px] ${pal.muted}`}>Savings Rate</p>
        <p className="font-money mt-1 text-lg font-bold text-[#00B386]">
          {cashflowMetrics.savingsRate !== null
            ? `${cashflowMetrics.savingsRate.toFixed(1)}%`
            : '—'}
        </p>
      </div>
      <div className={`rounded-xl border p-3 ${pal.border}`}>
        <p className={`text-[11px] ${pal.muted}`}>Daily Avg Spend</p>
        <p className={`font-money mt-1 text-lg font-bold ${pal.text}`}>
          {formatINR(cashflowMetrics.dailyAverageSpend, false)}
        </p>
      </div>
      <div className={`rounded-xl border p-3 ${pal.border}`}>
        <p className={`text-[11px] ${pal.muted}`}>Excluded Transfers</p>
        <p className="font-money mt-1 text-lg font-bold text-[#EB5B3C]">
          {formatINRCompact(stats.excludedTotal)}
        </p>
        <p className={`text-[10px] ${pal.muted}`}>
          {stats.excludedCount} txns · {stats.mirrorPairCount} pairs
        </p>
      </div>
      <div className={`rounded-xl border p-3 ${pal.border}`}>
        <p className={`text-[11px] ${pal.muted}`}>Highest Spend Day</p>
        <p className="font-money mt-1 text-lg font-bold text-[#EB5B3C]">
          {cashflowMetrics.highestSpendDay
            ? formatINRCompact(cashflowMetrics.highestSpendDay.amount)
            : '₹0'}
        </p>
        <p className={`truncate text-[10px] ${pal.muted}`}>
          {cashflowMetrics.highestSpendDay
            ? cashflowMetrics.highestSpendDay.topMerchant
            : '—'}
        </p>
      </div>
    </div>

    {monthlySeries.length > 0 && (
      <div className={`rounded-xl border p-3 ${pal.border}`}>
        <p className={`mb-2 text-xs font-semibold ${pal.text}`}>Monthly Credit vs Debit</p>
        <div className="h-[180px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlySeries.slice(-6)} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: pal.isDark ? '#8B92A5' : '#7C7E8C' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v: number) => formatINRCompact(v)} tick={{ fontSize: 9, fill: pal.isDark ? '#8B92A5' : '#7C7E8C' }} axisLine={false} tickLine={false} width={52} />
              <Tooltip
                contentStyle={{
                  background: pal.isDark ? '#181B22' : '#FFFFFF',
                  border: `1px solid ${pal.isDark ? '#242934' : '#ECEEF2'}`,
                  borderRadius: '10px',
                  fontSize: '11px',
                }}
                formatter={(v: number) => formatINR(v, false)}
              />
              <Bar dataKey="credit" fill="#00B386" radius={[4, 4, 0, 0]} />
              <Bar dataKey="debit" fill="#EB5B3C" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    )}

    {categorySummaries.length > 0 && (
      <div className={`overflow-hidden rounded-xl border ${pal.border}`}>
        <p className={`border-b px-3.5 py-2.5 text-xs font-semibold ${pal.border} ${pal.text}`}>
          Spending by Category
        </p>
        <div className={`divide-y ${pal.divide}`}>
          {categorySummaries.map((c) => (
            <div key={c.category} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
              <span className={`font-medium ${pal.text}`}>{c.category}</span>
              <span className="font-money font-semibold text-[#EB5B3C]">
                {formatINR(c.amount, false)}{' '}
                <span className={`text-[10px] font-normal ${pal.muted}`}>
                  {c.sharePct.toFixed(0)}%
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    )}

    {duplicateAlerts.length > 0 && (
      <div className="overflow-hidden rounded-xl border border-[#EB5B3C]/35 bg-[#EB5B3C]/5">
        <p className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#EB5B3C]">
          <AlertTriangle className="h-3.5 w-3.5" />
          Duplicate Alerts ({duplicateAlerts.length})
        </p>
        <div className={`divide-y ${pal.divide}`}>
          {duplicateAlerts.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <p className={`truncate font-semibold ${pal.text}`}>{d.merchant}</p>
                <p className={`text-[10px] ${pal.muted}`}>{formatDisplayDate(d.dateA)}</p>
              </div>
              <button
                type="button"
                onClick={() => onExcludeDuplicate(d.txnIdB)}
                className="rounded-full bg-[#EB5B3C] px-2.5 py-1 text-[10px] font-bold text-white"
              >
                Exclude
              </button>
            </div>
          ))}
        </div>
      </div>
    )}

    {recurringBills.length > 0 && (
      <div className={`overflow-hidden rounded-xl border ${pal.border}`}>
        <p className={`border-b px-3.5 py-2.5 text-xs font-semibold ${pal.border} ${pal.text}`}>
          Recurring Bills ({recurringBills.length})
        </p>
        <div className={`divide-y ${pal.divide}`}>
          {recurringBills.map((b) => (
            <div key={b.merchant} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <p className={`truncate font-semibold ${pal.text}`}>{b.merchant}</p>
                <p className={`text-[10px] ${pal.muted}`}>{b.monthsCount} mos detected</p>
              </div>
              <span className={`font-money font-semibold ${pal.text}`}>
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
  pal: MobilePalette;
  profile: SelfTransferProfile;
  storageBytes: number;
  hasData: boolean;
  onChangeProfile: (next: SelfTransferProfile) => void;
  onExportBackup: () => void;
  onResetDemo: () => void;
  onClearReal: () => void;
}> = ({
  deskMode,
  pal,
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
    <div className="space-y-4 px-4 py-4">
      <h2 className={`text-[15px] font-bold ${pal.text}`}>
        Rules &amp; Storage ({deskMode === 'real' ? 'Real' : 'Demo'})
      </h2>

      <div className={`space-y-3 rounded-xl border p-4 ${pal.border}`}>
        <div>
          <label className={`mb-1 block text-xs font-semibold ${pal.text}`}>
            Your Name
          </label>
          <input
            type="text"
            value={profile.name}
            onChange={(e) => onChangeProfile({ ...profile, name: e.target.value })}
            placeholder="e.g. Aarav Sharma"
            className={`w-full rounded-xl border px-3 py-2 text-xs outline-none focus:border-[#00B386] ${pal.border} ${pal.inputBg} ${pal.text}`}
          />
        </div>

        <div>
          <label className={`mb-1 block text-xs font-semibold ${pal.text}`}>
            Own UPI IDs
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={upiDraft}
              onChange={(e) => setUpiDraft(e.target.value)}
              placeholder="name@ybl"
              className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${pal.border} ${pal.inputBg} ${pal.text}`}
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
              className="rounded-xl bg-[#00B386] px-3 py-2 text-xs font-bold text-white"
            >
              Add
            </button>
          </div>
          {profile.upiIds.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {profile.upiIds.map((u) => (
                <span
                  key={u}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] ${pal.border} ${pal.surface} ${pal.text}`}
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
            <label className={`text-xs font-semibold ${pal.text}`}>
              Transfer Keywords
            </label>
            <button
              type="button"
              onClick={() =>
                onChangeProfile({
                  ...profile,
                  keywords: [...DEFAULT_SELF_TRANSFER_KEYWORDS],
                })
              }
              className="text-[11px] font-medium text-[#00B386]"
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
              className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${pal.border} ${pal.inputBg} ${pal.text}`}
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
              className="rounded-xl bg-[#00B386] px-3 py-2 text-xs font-bold text-white"
            >
              Add
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {profile.keywords.map((k) => (
              <span
                key={k}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] ${pal.border} ${pal.surface} ${pal.text}`}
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

      <div className={`space-y-3 rounded-xl border p-4 ${pal.border}`}>
        <p className={`text-xs ${pal.muted}`}>
          Stored in <code className="text-[#00B386]">finsweep_{deskMode}_*</code> (~
          {(storageBytes / 1024).toFixed(1)} KB).
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!hasData}
            onClick={onExportBackup}
            className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${pal.border} ${pal.text} disabled:opacity-40`}
          >
            Backup CSV
          </button>
          {deskMode === 'demo' ? (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#EB5B3C] py-2 text-xs font-bold text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          ) : (
            <button
              type="button"
              onClick={onClearReal}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#EB5B3C] py-2 text-xs font-bold text-white"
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
