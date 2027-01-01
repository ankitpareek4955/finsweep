import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Repeat,
  RotateCcw,
} from 'lucide-react';
import {
  ACCOUNT_SOURCE_SHORT,
  type AccountSource,
  type ClassifiedTransaction,
  type TransactionStatus,
} from '../types';
import { CATEGORY_META } from '../utils/categorizer';
import { formatDisplayDate, formatINR } from '../utils/formatters';
import { exportTransactionsToCsv } from '../utils/parsers';

type SortField =
  | 'date'
  | 'source'
  | 'category'
  | 'description'
  | 'credit'
  | 'debit'
  | 'status';
type SortDirection = 'asc' | 'desc';
type StatusTab = 'all' | TransactionStatus;

interface TransactionTableProps {
  transactions: ClassifiedTransaction[];
  onToggleSelfTransfer: (txn: ClassifiedTransaction) => void;
  onResetOverride: (txnId: string) => void;
  excludeSelfTransfers: boolean;
  onPrintReport?: () => void;
}

const SOURCE_PILL_STYLES: Record<AccountSource, string> = {
  bank: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
  phonepe: 'bg-purple-500/15 text-purple-300 border-purple-500/25',
  slice: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
  other: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
};

const PAGE_SIZE = 50;

export const TransactionTable: React.FC<TransactionTableProps> = ({
  transactions,
  onToggleSelfTransfer,
  onResetOverride,
  excludeSelfTransfers,
  onPrintReport,
}) => {
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [page, setPage] = useState(1);

  const counts = useMemo(() => {
    let expense = 0;
    let income = 0;
    let selfTransfer = 0;
    for (const t of transactions) {
      if (t.status === 'expense') expense += 1;
      else if (t.status === 'income') income += 1;
      else selfTransfer += 1;
    }
    return { all: transactions.length, expense, income, 'self-transfer': selfTransfer };
  }, [transactions]);

  const tabFiltered = useMemo(() => {
    if (statusTab === 'all') return transactions;
    return transactions.filter((t) => t.status === statusTab);
  }, [transactions, statusTab]);

  const sorted = useMemo(() => {
    const copy = [...tabFiltered];
    const dir = sortDir === 'asc' ? 1 : -1;

    copy.sort((a, b) => {
      switch (sortField) {
        case 'date': {
          const cmp = a.date.localeCompare(b.date);
          return cmp !== 0 ? cmp * dir : a.originalRowIndex - b.originalRowIndex;
        }
        case 'source':
          return a.source.localeCompare(b.source) * dir;
        case 'category':
          return a.category.localeCompare(b.category) * dir;
        case 'description':
          return a.description.localeCompare(b.description) * dir;
        case 'credit':
          return (a.credit - b.credit) * dir;
        case 'debit':
          return (a.debit - b.debit) * dir;
        case 'status':
          return a.status.localeCompare(b.status) * dir;
      }
    });

    return copy;
  }, [tabFiltered, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [statusTab, sortField, sortDir, transactions.length]);

  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return sorted.slice(start, start + PAGE_SIZE);
  }, [sorted, safePage]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'date' || field === 'credit' || field === 'debit' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3 w-3 opacity-35" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#c084fc]" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#c084fc]" />
    );
  };

  return (
    <section className="glass-card overflow-hidden rounded-2xl">
      {/* Header & Exports */}
      <div className="flex flex-col gap-3 border-b border-white/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-white">Normalized Transaction Ledger</h3>
          <p className="text-[11px] text-slate-400">
            Click any status pill to toggle Expense/Income ↔ Self-Transfer instantly
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onPrintReport && (
            <button
              type="button"
              disabled={sorted.length === 0}
              onClick={onPrintReport}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#22d3ee]/50 hover:text-white disabled:opacity-40"
            >
              <Printer className="h-3.5 w-3.5 text-[#22d3ee]" />
              Print Report
            </button>
          )}
          <button
            type="button"
            disabled={sorted.length === 0}
            onClick={() => exportTransactionsToCsv(sorted)}
            className="glow-violet inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#a855f7] to-[#6366f1] px-4 py-2 text-xs font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV ({sorted.length})
          </button>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-white/[0.06] bg-black/20 px-5 py-2.5">
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'expense', label: 'Expense' },
            { key: 'income', label: 'Income' },
            { key: 'self-transfer', label: 'Self-Transfer' },
          ] as { key: StatusTab; label: string }[]
        ).map((tab) => {
          const active = statusTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                active
                  ? tab.key === 'self-transfer'
                    ? 'border-[#c084fc]/50 bg-[#a855f7]/25 text-white'
                    : 'border-white/20 bg-white/10 text-white'
                  : 'border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-money rounded-full bg-black/30 px-1.5 py-0.2 text-[10px] font-semibold text-slate-300">
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b border-white/[0.08] bg-black/25 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="whitespace-nowrap px-5 py-3">
                <button
                  type="button"
                  onClick={() => handleSort('date')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Date {renderSortIcon('date')}
                </button>
              </th>
              <th className="whitespace-nowrap px-3 py-3">
                <button
                  type="button"
                  onClick={() => handleSort('source')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Source {renderSortIcon('source')}
                </button>
              </th>
              <th className="whitespace-nowrap px-3 py-3">
                <button
                  type="button"
                  onClick={() => handleSort('category')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Category {renderSortIcon('category')}
                </button>
              </th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => handleSort('description')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Description {renderSortIcon('description')}
                </button>
              </th>
              <th className="whitespace-nowrap px-3 py-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('credit')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Credit {renderSortIcon('credit')}
                </button>
              </th>
              <th className="whitespace-nowrap px-3 py-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('debit')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Debit {renderSortIcon('debit')}
                </button>
              </th>
              <th className="whitespace-nowrap px-5 py-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('status')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Status {renderSortIcon('status')}
                </button>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-white/[0.05]">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-xs text-slate-400">
                  No transactions match your current filters.
                </td>
              </tr>
            ) : (
              pageRows.map((txn) => {
                const isTransfer = txn.status === 'self-transfer';
                const dimmed = isTransfer && excludeSelfTransfers;
                const catMeta = CATEGORY_META[txn.category];

                return (
                  <tr
                    key={txn.id}
                    className={`transition ${
                      isTransfer
                        ? 'bg-[#a855f7]/[0.05] hover:bg-[#a855f7]/[0.1]'
                        : txn.isPotentialDuplicate
                          ? 'bg-rose-500/[0.06] hover:bg-rose-500/[0.11]'
                          : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="font-money whitespace-nowrap px-5 py-3 text-slate-300">
                      {formatDisplayDate(txn.date)}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${SOURCE_PILL_STYLES[txn.source]}`}
                        title={txn.fileName}
                      >
                        {ACCOUNT_SOURCE_SHORT[txn.source]}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-3 py-3">
                      {txn.status === 'expense' ? (
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${catMeta.badgeClass}`}
                        >
                          {txn.category}
                        </span>
                      ) : txn.status === 'income' ? (
                        <span className="inline-flex rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                          Inflow
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500">Internal</span>
                      )}
                    </td>

                    <td className="max-w-[340px] px-3 py-3">
                      <p
                        className={`truncate font-medium ${
                          dimmed
                            ? 'text-slate-500 line-through decoration-[#a855f7]/60'
                            : 'text-slate-100'
                        }`}
                        title={txn.description}
                      >
                        {txn.description}
                      </p>

                      {(txn.matchReasons.length > 0 ||
                        txn.isPotentialDuplicate ||
                        txn.isRecurring) && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {txn.isPotentialDuplicate && (
                            <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                              <AlertTriangle className="h-2.5 w-2.5" />
                              Duplicate? (24h)
                            </span>
                          )}

                          {txn.isRecurring && !txn.isPotentialDuplicate && (
                            <span className="inline-flex items-center gap-1 rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300">
                              <Repeat className="h-2.5 w-2.5" />
                              Recurring
                            </span>
                          )}

                          {txn.matchTypes.includes('mirror') && (
                            <span
                              className="inline-flex items-center gap-1 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-medium text-violet-200"
                              title={txn.matchReasons.join(' • ')}
                            >
                              <ArrowLeftRight className="h-2.5 w-2.5" />
                              Mirror{' '}
                              {txn.mirrorPartnerSource
                                ? ACCOUNT_SOURCE_SHORT[txn.mirrorPartnerSource]
                                : ''}
                              {txn.mirrorDayDiff !== undefined
                                ? txn.mirrorDayDiff === 0
                                  ? ' (0d)'
                                  : ` (±${txn.mirrorDayDiff}d)`
                                : ''}
                            </span>
                          )}

                          {txn.matchReasons
                            .filter(
                              (r) => !r.startsWith('Mirror ') && !r.startsWith('Manually '),
                            )
                            .slice(0, 1)
                            .map((reason) => (
                              <span
                                key={reason}
                                className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[10px] text-slate-300"
                                title={txn.matchReasons.join(' • ')}
                              >
                                {reason}
                              </span>
                            ))}

                          {txn.isManualOverride && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                              Manual
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td
                      className={`font-money whitespace-nowrap px-3 py-3 text-right font-semibold ${
                        txn.credit > 0
                          ? dimmed
                            ? 'text-emerald-400/40 line-through'
                            : 'text-emerald-300'
                          : 'text-slate-600'
                      }`}
                    >
                      {txn.credit > 0 ? formatINR(txn.credit) : '—'}
                    </td>

                    <td
                      className={`font-money whitespace-nowrap px-3 py-3 text-right font-semibold ${
                        txn.debit > 0
                          ? dimmed
                            ? 'text-cyan-400/40 line-through'
                            : 'text-cyan-300'
                          : 'text-slate-600'
                      }`}
                    >
                      {txn.debit > 0 ? formatINR(txn.debit) : '—'}
                    </td>

                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleSelfTransfer(txn)}
                          title={
                            isTransfer
                              ? `Click to count as ${txn.credit > txn.debit ? 'Income' : 'Expense'}`
                              : 'Click to mark as Self-Transfer'
                          }
                          className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition hover:scale-[1.03] active:scale-[0.98] ${
                            isTransfer
                              ? 'border-[#c084fc]/45 bg-[#a855f7]/25 text-purple-100 hover:bg-[#a855f7]/40'
                              : txn.status === 'income'
                                ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                                : 'border-cyan-500/35 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                          }`}
                        >
                          {isTransfer
                            ? 'Self-Transfer'
                            : txn.status === 'income'
                              ? 'Income'
                              : 'Expense'}
                        </button>

                        {txn.isManualOverride && (
                          <button
                            type="button"
                            onClick={() => onResetOverride(txn.id)}
                            className="rounded-lg p-1 text-slate-400 transition hover:bg-white/[0.08] hover:text-white"
                            title="Revert to auto-detection"
                            aria-label="Revert manual override"
                          >
                            <RotateCcw className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {sorted.length > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] bg-black/20 px-5 py-3 text-xs text-slate-400">
          <span>
            Showing{' '}
            <strong className="font-money text-white">
              {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, sorted.length)}
            </strong>{' '}
            of <strong className="font-money text-white">{sorted.length}</strong> transactions
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-medium text-slate-200 transition hover:bg-white/[0.1] disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="font-money px-2 font-semibold text-white">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-medium text-slate-200 transition hover:bg-white/[0.1] disabled:opacity-35"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
