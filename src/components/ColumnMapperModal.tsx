import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Columns3, X } from 'lucide-react';
import type { ColumnMapping, RawTableData, StatementFile } from '../types';
import { detectColumnMapping, normalizeTransactionsFromTable } from '../utils/parsers';

interface ColumnMapperModalProps {
  statement: StatementFile;
  allSheets?: { sheetNames: string[]; tables: Record<number, RawTableData> };
  onApply: (table: RawTableData, mapping: ColumnMapping) => void;
  onClose: () => void;
}

function columnLetter(index: number): string {
  let n = index;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export const ColumnMapperModal: React.FC<ColumnMapperModalProps> = ({
  statement,
  allSheets,
  onApply,
  onClose,
}) => {
  const initialSheetIdx = statement.rawTable?.activeSheetIndex ?? 0;
  const [sheetIdx, setSheetIdx] = useState(initialSheetIdx);

  const activeTable: RawTableData =
    allSheets?.tables[sheetIdx] ??
    statement.rawTable ?? { rows: [], fileType: statement.fileType };

  const [mapping, setMapping] = useState<ColumnMapping>(() => {
    if (statement.mapping) return { ...statement.mapping };
    return detectColumnMapping(activeTable.rows).mapping;
  });

  const handleSheetChange = (nextIdx: number) => {
    setSheetIdx(nextIdx);
    const nextTable = allSheets?.tables[nextIdx];
    if (nextTable) {
      setMapping(detectColumnMapping(nextTable.rows).mapping);
    }
  };

  const colCount = useMemo(
    () => activeTable.rows.reduce((max, r) => Math.max(max, r.length), 0),
    [activeTable.rows],
  );

  const headerRow =
    mapping.headerRowIndex >= 0 ? activeTable.rows[mapping.headerRowIndex] : undefined;

  const columnOptions = useMemo(() => {
    return Array.from({ length: colCount }, (_, idx) => {
      const headerLabel = headerRow?.[idx]?.trim();
      const sampleVal =
        activeTable.rows[Math.max(mapping.headerRowIndex + 1, 0)]?.[idx]?.trim();
      const desc =
        headerLabel || (sampleVal ? `e.g. "${sampleVal.slice(0, 20)}"` : 'Empty');
      return { idx, label: `Col ${columnLetter(idx)} — ${desc}` };
    });
  }, [colCount, headerRow, activeTable.rows, mapping.headerRowIndex]);

  const previewRows = useMemo(() => {
    const start = Math.max(0, mapping.headerRowIndex + 1);
    return activeTable.rows.slice(start, start + 6);
  }, [activeTable.rows, mapping.headerRowIndex]);

  const parsedCount = useMemo(() => {
    if (mapping.dateCol < 0) return 0;
    if (mapping.mode === 'split' && mapping.debitCol < 0 && mapping.creditCol < 0)
      return 0;
    if (mapping.mode === 'single' && mapping.amountCol < 0) return 0;
    return normalizeTransactionsFromTable(
      activeTable,
      mapping,
      statement.source,
      statement.id,
      statement.name,
    ).length;
  }, [activeTable, mapping, statement.source, statement.id, statement.name]);

  const canApply = parsedCount > 0;

  const badgeForCol = (colIdx: number): { label: string; className: string } | null => {
    if (colIdx === mapping.dateCol) {
      return { label: 'Date', className: 'bg-cyan-500/20 text-cyan-200' };
    }
    if (colIdx === mapping.descriptionCol) {
      return { label: 'Description', className: 'bg-indigo-500/20 text-indigo-200' };
    }
    if (mapping.mode === 'split') {
      if (colIdx === mapping.debitCol) {
        return { label: 'Debit', className: 'bg-rose-500/20 text-rose-200' };
      }
      if (colIdx === mapping.creditCol) {
        return { label: 'Credit', className: 'bg-emerald-500/20 text-emerald-200' };
      }
    } else {
      if (colIdx === mapping.amountCol) {
        return { label: 'Amount', className: 'bg-amber-500/20 text-amber-200' };
      }
      if (colIdx === mapping.typeCol) {
        return { label: 'DR/CR Type', className: 'bg-violet-500/20 text-violet-200' };
      }
    }
    return null;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mapper-modal-title"
    >
      <div className="glass-card flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#1b1826]/95 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#a855f7]/30 to-[#6366f1]/30 text-[#c084fc]">
              <Columns3 className="h-5 w-5" />
            </div>
            <div>
              <h3 id="mapper-modal-title" className="text-base font-semibold text-white">
                Map Statement Columns
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                {statement.name} · Map unusual headers once to normalize every row.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/[0.08] hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {allSheets && allSheets.sheetNames.length > 1 && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Worksheet
                </label>
                <select
                  value={sheetIdx}
                  onChange={(e) => handleSheetChange(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-[#14111e] px-2.5 py-2 text-xs text-white outline-none focus:border-[#a855f7]"
                >
                  {allSheets.sheetNames.map((name, idx) => (
                    <option key={name} value={idx}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Header Row
              </label>
              <select
                value={mapping.headerRowIndex}
                onChange={(e) =>
                  setMapping((m) => ({ ...m, headerRowIndex: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-white/10 bg-[#14111e] px-2.5 py-2 text-xs text-white outline-none focus:border-[#a855f7]"
              >
                <option value={-1}>No header row (data starts at row 1)</option>
                {activeTable.rows.slice(0, 30).map((r, idx) => (
                  <option key={idx} value={idx}>
                    Row {idx + 1}: {r.filter(Boolean).slice(0, 4).join(' | ').slice(0, 45)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Amount Format
              </label>
              <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-black/30 p-0.5">
                <button
                  type="button"
                  onClick={() => setMapping((m) => ({ ...m, mode: 'split' }))}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    mapping.mode === 'split'
                      ? 'bg-[#a855f7]/30 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Debit &amp; Credit
                </button>
                <button
                  type="button"
                  onClick={() => setMapping((m) => ({ ...m, mode: 'single' }))}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    mapping.mode === 'single'
                      ? 'bg-[#a855f7]/30 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Amount + Type
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-3 rounded-xl border border-white/[0.08] bg-black/25 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-cyan-300">
                Date Column *
              </label>
              <select
                value={mapping.dateCol}
                onChange={(e) => setMapping((m) => ({ ...m, dateCol: Number(e.target.value) }))}
                className="w-full rounded-xl border border-white/10 bg-[#14111e] px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400"
              >
                <option value={-1}>— Select column —</option>
                {columnOptions.map((c) => (
                  <option key={c.idx} value={c.idx}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-indigo-300">
                Description Column
              </label>
              <select
                value={mapping.descriptionCol}
                onChange={(e) =>
                  setMapping((m) => ({ ...m, descriptionCol: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-white/10 bg-[#14111e] px-2.5 py-2 text-xs text-white outline-none focus:border-indigo-400"
              >
                <option value={-1}>— Optional —</option>
                {columnOptions.map((c) => (
                  <option key={c.idx} value={c.idx}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {mapping.mode === 'split' ? (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-rose-300">
                    Debit / Withdrawal
                  </label>
                  <select
                    value={mapping.debitCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, debitCol: Number(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#14111e] px-2.5 py-2 text-xs text-white outline-none focus:border-rose-400"
                  >
                    <option value={-1}>— None —</option>
                    {columnOptions.map((c) => (
                      <option key={c.idx} value={c.idx}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-emerald-300">
                    Credit / Deposit
                  </label>
                  <select
                    value={mapping.creditCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, creditCol: Number(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#14111e] px-2.5 py-2 text-xs text-white outline-none focus:border-emerald-400"
                  >
                    <option value={-1}>— None —</option>
                    {columnOptions.map((c) => (
                      <option key={c.idx} value={c.idx}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-amber-300">
                    Amount Column *
                  </label>
                  <select
                    value={mapping.amountCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, amountCol: Number(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#14111e] px-2.5 py-2 text-xs text-white outline-none focus:border-amber-400"
                  >
                    <option value={-1}>— Select column —</option>
                    {columnOptions.map((c) => (
                      <option key={c.idx} value={c.idx}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-violet-300">
                    Type (DR / CR)
                  </label>
                  <select
                    value={mapping.typeCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, typeCol: Number(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#14111e] px-2.5 py-2 text-xs text-white outline-none focus:border-violet-400"
                  >
                    <option value={-1}>— Signed / Embedded DR-CR —</option>
                    {columnOptions.map((c) => (
                      <option key={c.idx} value={c.idx}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-slate-200">Sample Rows Preview</h4>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  canApply
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {canApply ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {parsedCount} valid transaction{parsedCount === 1 ? '' : 's'} detected
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3.5 w-3.5" />
                    Select Date &amp; Amount/Debit/Credit columns
                  </>
                )}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-black/35">
                  <tr>
                    {Array.from({ length: colCount }, (_, colIdx) => {
                      const badge = badgeForCol(colIdx);
                      const label = headerRow?.[colIdx] || `Col ${columnLetter(colIdx)}`;
                      return (
                        <th
                          key={colIdx}
                          className="whitespace-nowrap border-b border-white/[0.08] px-3 py-2 font-medium text-slate-300"
                        >
                          <div className="flex flex-col gap-1">
                            <span className="truncate">{label}</span>
                            {badge ? (
                              <span
                                className={`inline-flex w-fit rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-500">
                                Col {columnLetter(colIdx)}
                              </span>
                            )}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {previewRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={Math.max(colCount, 1)}
                        className="px-3 py-6 text-center text-slate-400"
                      >
                        No data rows found below the selected header row.
                      </td>
                    </tr>
                  ) : (
                    previewRows.map((row, rIdx) => (
                      <tr key={rIdx} className="bg-white/[0.02]">
                        {Array.from({ length: colCount }, (_, colIdx) => {
                          const badge = badgeForCol(colIdx);
                          return (
                            <td
                              key={colIdx}
                              className={`max-w-[200px] truncate px-3 py-2 ${
                                badge
                                  ? 'bg-[#a855f7]/[0.08] font-medium text-white'
                                  : 'text-slate-400'
                              }`}
                              title={row[colIdx] ?? ''}
                            >
                              {row[colIdx] || '—'}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] bg-black/25 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/10 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.1]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canApply}
            onClick={() => onApply(activeTable, mapping)}
            className="glow-violet rounded-full bg-gradient-to-r from-[#a855f7] to-[#6366f1] px-4 py-2 text-xs font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Apply Mapping ({parsedCount} txns)
          </button>
        </div>
      </div>
    </div>
  );
};
