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
  bank: 'bg-[#A3F055]/12 text-[#A3F055] border-[#A3F055]/30',
  phonepe: 'bg-[#FF9F2E]/12 text-[#FF9F2E] border-[#FF9F2E]/30',
  slice: 'bg-white/10 text-white border-white/25',
  other: 'bg-[#222226] text-[#C7C7CC] border-[#323238]',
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
    if (sortField !== field) return <ArrowUpDown className="h-3 w-3 opacity-35" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#A3F055]" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#A3F055]" />
    );
  };

  return (
    <section className="matte-card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[#222226] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-lg text-white">TRANSACTION LEDGER</h3>
          <p className="text-[11px] text-[#8E8E93]">
            Click any status pill to override Expense/Income ↔ Self-Transfer instantly
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onPrintReport && (
            <button
              type="button"
              disabled={sorted.length === 0}
              onClick={onPrintReport}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-4 py-2 text-xs font-semibold text-white transition hover:border-white disabled:opacity-40"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Report
            </button>
          )}
          <button
            type="button"
            disabled={sorted.length === 0}
            onClick={() => exportTransactionsToCsv(sorted)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#A3F055] px-4 py-2 text-xs font-bold text-[#0B0B0C] transition hover:brightness-105 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV ({sorted.length})
          </button>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#222226] bg-[#0B0B0C] px-6 py-3">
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
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                active
                  ? tab.key === 'self-transfer'
                    ? 'border-[#FF9F2E] bg-[#FF9F2E] text-[#0B0B0C]'
                    : 'border-white bg-white text-[#0B0B0C]'
                  : 'border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-money text-[10px] opacity-80">{counts[tab.key]}</span>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b border-[#222226] bg-[#0F0F11] text-[10px] font-bold uppercase tracking-wider text-[#8E8E93]">
            <tr>
              <th className="whitespace-nowrap px-6 py-3">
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
              <th className="whitespace-nowrap px-6 py-3 text-right">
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

          <tbody className="divide-y divide-[#1E1E22]">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-xs text-[#8E8E93]">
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
                        ? 'bg-[#FF9F2E]/[0.04] hover:bg-[#FF9F2E]/[0.08]'
                        : txn.isPotentialDuplicate
                          ? 'bg-[#FF9F2E]/[0.07]'
                          : 'hover:bg-[#19191C]'
                    }`}
                  >
                    <td className="font-money whitespace-nowrap px-6 py-3 text-[#C7C7CC]">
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
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${catMeta.badgeClass}`}
                        >
                          {txn.category}
                        </span>
                      ) : txn.status === 'income' ? (
                        <span className="inline-flex rounded-full border border-[#A3F055]/30 bg-[#A3F055]/12 px-2 py-0.5 text-[10px] font-semibold text-[#A3F055]">
                          Inflow
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#8E8E93]">Internal</span>
                      )}
                    </td>

                    <td className="max-w-[340px] px-3 py-3">
                      <p
                        className={`truncate font-medium ${
                          dimmed ? 'text-[#8E8E93] line-through' : 'text-white'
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
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FF9F2E]/20 px-2 py-0.5 text-[10px] font-bold text-[#FF9F2E]">
                              <AlertTriangle className="h-2.5 w-2.5" />
                              Duplicate? (24h)
                            </span>
                          )}
                          {txn.isRecurring && !txn.isPotentialDuplicate && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#222226] px-2 py-0.5 text-[10px] font-medium text-[#C7C7CC]">
                              <Repeat className="h-2.5 w-2.5" />
                              Recurring
                            </span>
                          )}
                          {txn.matchTypes.includes('mirror') && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full bg-[#A3F055]/15 px-2 py-0.5 text-[10px] font-semibold text-[#A3F055]"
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
                                className="rounded-full bg-[#222226] px-2 py-0.5 text-[10px] text-[#AEAEB2]"
                              >
                                {reason}
                              </span>
                            ))}
                          {txn.isManualOverride && (
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#0B0B0C]">
                              Manual
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td
                      className={`font-money whitespace-nowrap px-3 py-3 text-right font-bold ${
                        txn.credit > 0
                          ? dimmed
                            ? 'text-[#A3F055]/40 line-through'
                            : 'text-[#A3F055]'
                          : 'text-[#3A3A42]'
                      }`}
                    >
                      {txn.credit > 0 ? formatINR(txn.credit) : '—'}
                    </td>

                    <td
                      className={`font-money whitespace-nowrap px-3 py-3 text-right font-bold ${
                        txn.debit > 0
                          ? dimmed
                            ? 'text-[#FF9F2E]/40 line-through'
                            : 'text-[#FF9F2E]'
                          : 'text-[#3A3A42]'
                      }`}
                    >
                      {txn.debit > 0 ? formatINR(txn.debit) : '—'}
                    </td>

                    <td className="whitespace-nowrap px-6 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleSelfTransfer(txn)}
                          className={`rounded-full px-3 py-1 text-[10px] font-bold transition hover:brightness-110 ${
                            isTransfer
                              ? 'bg-[#FF9F2E] text-[#0B0B0C]'
                              : txn.status === 'income'
                                ? 'bg-[#A3F055] text-[#0B0B0C]'
                                : 'border border-[#2E2E35] bg-[#1F1F23] text-white hover:border-white'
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
                            className="rounded-full p-1 text-[#8E8E93] hover:bg-[#222226] hover:text-white"
                            title="Revert override"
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

      {sorted.length > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#222226] bg-[#0B0B0C] px-6 py-3 text-xs text-[#8E8E93]">
          <span>
            Showing{' '}
            <strong className="font-money text-white">
              {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, sorted.length)}
            </strong>{' '}
            of <strong className="font-money text-white">{sorted.length}</strong>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-full border border-[#26262A] bg-[#1A1A1D] px-3 py-1 font-semibold text-white disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="font-money px-2 font-bold text-white">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-full border border-[#26262A] bg-[#1A1A1D] px-3 py-1 font-semibold text-white disabled:opacity-35"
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
