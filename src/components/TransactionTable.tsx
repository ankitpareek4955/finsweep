import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
} from 'lucide-react';
import {
  ACCOUNT_SOURCE_SHORT,
  type AccountSource,
  type ClassifiedTransaction,
  type TransactionStatus,
} from '../types';
import { formatDisplayDate, formatINR } from '../utils/formatters';
import { exportTransactionsToCsv } from '../utils/parsers';

type SortField = 'date' | 'source' | 'description' | 'credit' | 'debit' | 'status';
type SortDirection = 'asc' | 'desc';
type StatusTab = 'all' | TransactionStatus;

interface TransactionTableProps {
  transactions: ClassifiedTransaction[];
  onToggleSelfTransfer: (txn: ClassifiedTransaction) => void;
  onResetOverride: (txnId: string) => void;
  excludeSelfTransfers: boolean;
}

const SOURCE_PILL_STYLES: Record<AccountSource, string> = {
  bank: 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  phonepe:
    'bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800/60',
  slice:
    'bg-orange-50 text-orange-700 border-orange-200/80 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/60',
  other:
    'bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60',
};

const PAGE_SIZE = 50;

export const TransactionTable: React.FC<TransactionTableProps> = ({
  transactions,
  onToggleSelfTransfer,
  onResetOverride,
  excludeSelfTransfers,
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
      <ArrowUp className="h-3 w-3 text-indigo-500" />
    ) : (
      <ArrowDown className="h-3 w-3 text-indigo-500" />
    );
  };

  const handleExport = () => {
    exportTransactionsToCsv(sorted);
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Transaction Ledger
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Click any status pill to override Expense/Income ↔ Self-Transfer instantly
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={sorted.length === 0}
          onClick={handleExport}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
        >
          <Download className="h-3.5 w-3.5" />
          Export Cleaned Summary ({sorted.length})
        </button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200/70 bg-slate-50/60 px-4 py-2.5 sm:px-5 dark:border-slate-800 dark:bg-slate-950/30">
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
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                active
                  ? tab.key === 'self-transfer'
                    ? 'border-violet-400 bg-violet-100 text-violet-800 dark:border-violet-600 dark:bg-violet-950/70 dark:text-violet-200'
                    : 'border-indigo-400 bg-indigo-50 text-indigo-700 dark:border-indigo-500/80 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : 'border-transparent bg-transparent text-slate-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-money rounded-full bg-white/80 px-1.5 py-0.2 text-[10px] font-semibold text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
            <tr>
              <th className="whitespace-nowrap px-4 py-2.5 sm:pl-5">
                <button
                  type="button"
                  onClick={() => handleSort('date')}
                  className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Date {renderSortIcon('date')}
                </button>
              </th>
              <th className="whitespace-nowrap px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('source')}
                  className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Source {renderSortIcon('source')}
                </button>
              </th>
              <th className="px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('description')}
                  className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Description {renderSortIcon('description')}
                </button>
              </th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('credit')}
                  className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Credit {renderSortIcon('credit')}
                </button>
              </th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('debit')}
                  className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Debit {renderSortIcon('debit')}
                </button>
              </th>
              <th className="whitespace-nowrap px-4 py-2.5 text-right sm:pr-5">
                <button
                  type="button"
                  onClick={() => handleSort('status')}
                  className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Status {renderSortIcon('status')}
                </button>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-xs text-slate-400">
                  No transactions match your current filters.
                </td>
              </tr>
            ) : (
              pageRows.map((txn) => {
                const isTransfer = txn.status === 'self-transfer';
                const dimmed = isTransfer && excludeSelfTransfers;

                return (
                  <tr
                    key={txn.id}
                    className={`group transition ${
                      isTransfer
                        ? 'bg-violet-50/35 hover:bg-violet-50/70 dark:bg-violet-950/15 dark:hover:bg-violet-950/30'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/35'
                    }`}
                  >
                    <td className="font-money whitespace-nowrap px-4 py-3 text-slate-600 sm:pl-5 dark:text-slate-300">
                      {formatDisplayDate(txn.date)}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${SOURCE_PILL_STYLES[txn.source]}`}
                        title={txn.fileName}
                      >
                        {ACCOUNT_SOURCE_SHORT[txn.source]}
                      </span>
                    </td>

                    <td className="max-w-[360px] px-3 py-3">
                      <p
                        className={`truncate font-medium ${
                          dimmed
                            ? 'text-slate-500 line-through decoration-violet-400/70 dark:text-slate-400'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                        title={txn.description}
                      >
                        {txn.description}
                      </p>

                      {txn.matchReasons.length > 0 && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {txn.matchTypes.includes('mirror') && (
                            <span
                              className="inline-flex items-center gap-1 rounded bg-violet-100/90 px-1.5 py-0.5 text-[10px] font-medium text-violet-700 dark:bg-violet-950/80 dark:text-violet-300"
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
                            .filter((r) => !r.startsWith('Mirror ') && !r.startsWith('Manually '))
                            .slice(0, 1)
                            .map((reason) => (
                              <span
                                key={reason}
                                className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                title={txn.matchReasons.join(' • ')}
                              >
                                {reason}
                              </span>
                            ))}

                          {txn.isManualOverride && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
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
                            ? 'text-emerald-600/50 line-through dark:text-emerald-400/40'
                            : 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-300 dark:text-slate-700'
                      }`}
                    >
                      {txn.credit > 0 ? formatINR(txn.credit) : '—'}
                    </td>

                    <td
                      className={`font-money whitespace-nowrap px-3 py-3 text-right font-semibold ${
                        txn.debit > 0
                          ? dimmed
                            ? 'text-rose-600/50 line-through dark:text-rose-400/40'
                            : 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-300 dark:text-slate-700'
                      }`}
                    >
                      {txn.debit > 0 ? formatINR(txn.debit) : '—'}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right sm:pr-5">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleSelfTransfer(txn)}
                          title={
                            isTransfer
                              ? `Click to count as ${txn.credit > txn.debit ? 'Income' : 'Expense'}`
                              : 'Click to mark as Self-Transfer'
                          }
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition hover:scale-[1.03] active:scale-[0.98] ${
                            isTransfer
                              ? 'border-violet-300 bg-violet-100 text-violet-800 hover:bg-violet-200 dark:border-violet-700 dark:bg-violet-950/70 dark:text-violet-200 dark:hover:bg-violet-900/80'
                              : txn.status === 'income'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60'
                                : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/60'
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
                            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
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

      {/* Pagination Footer */}
      {sorted.length > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-slate-50/60 px-4 py-3 text-xs text-slate-600 sm:px-5 dark:border-slate-800 dark:bg-slate-950/30 dark:text-slate-400">
          <span>
            Showing{' '}
            <strong className="font-money text-slate-900 dark:text-slate-100">
              {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, sorted.length)}
            </strong>{' '}
            of{' '}
            <strong className="font-money text-slate-900 dark:text-slate-100">
              {sorted.length}
            </strong>{' '}
            transactions
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="font-money px-2 font-medium">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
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
