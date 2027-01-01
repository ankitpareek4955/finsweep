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
    if (nextTable) setMapping(detectColumnMapping(nextTable.rows).mapping);
  };

  const colCount = useMemo(
    () => activeTable.rows.reduce((max, r) => Math.max(max, r.length), 0),
    [activeTable.rows],
  );
  const headerRow =
    mapping.headerRowIndex >= 0 ? activeTable.rows[mapping.headerRowIndex] : undefined;

  const columnOptions = useMemo(
    () =>
      Array.from({ length: colCount }, (_, idx) => {
        const headerLabel = headerRow?.[idx]?.trim();
        const sampleVal =
          activeTable.rows[Math.max(mapping.headerRowIndex + 1, 0)]?.[idx]?.trim();
        const desc =
          headerLabel || (sampleVal ? `e.g. "${sampleVal.slice(0, 20)}"` : 'Empty');
        return { idx, label: `Col ${columnLetter(idx)} — ${desc}` };
      }),
    [colCount, headerRow, activeTable.rows, mapping.headerRowIndex],
  );

  const previewRows = useMemo(() => {
    const start = Math.max(0, mapping.headerRowIndex + 1);
    return activeTable.rows.slice(start, start + 6);
  }, [activeTable.rows, mapping.headerRowIndex]);

  const parsedCount = useMemo(() => {
    if (mapping.dateCol < 0) return 0;
    if (mapping.mode === 'split' && mapping.debitCol < 0 && mapping.creditCol < 0) return 0;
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
    if (colIdx === mapping.dateCol)
      return { label: 'Date', className: 'bg-white text-[#0B0B0C]' };
    if (colIdx === mapping.descriptionCol)
      return { label: 'Desc', className: 'bg-[#2C2C32] text-white' };
    if (mapping.mode === 'split') {
      if (colIdx === mapping.debitCol)
        return { label: 'Debit', className: 'bg-[#FF9F2E] text-[#0B0B0C]' };
      if (colIdx === mapping.creditCol)
        return { label: 'Credit', className: 'bg-[#A3F055] text-[#0B0B0C]' };
    } else {
      if (colIdx === mapping.amountCol)
        return { label: 'Amount', className: 'bg-[#FF9F2E] text-[#0B0B0C]' };
      if (colIdx === mapping.typeCol)
        return { label: 'Type', className: 'bg-[#A3F055] text-[#0B0B0C]' };
    }
    return null;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mapper-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#2C2C32] bg-[#141416]">
        <div className="flex items-start justify-between gap-4 border-b border-[#222226] px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#A3F055] text-[#0B0B0C]">
              <Columns3 className="h-4 w-4" />
            </div>
            <div>
              <h3 id="mapper-modal-title" className="font-display text-xl text-white">
                MAP STATEMENT COLUMNS
              </h3>
              <p className="text-xs text-[#8E8E93]">{statement.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {allSheets && allSheets.sheetNames.length > 1 && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#8E8E93]">
                  Worksheet
                </label>
                <select
                  value={sheetIdx}
                  onChange={(e) => handleSheetChange(Number(e.target.value))}
                  className="w-full rounded-2xl border border-[#26262A] bg-[#0B0B0C] px-3 py-2 text-xs text-white outline-none focus:border-[#A3F055]"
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
              <label className="mb-1 block text-xs font-semibold text-[#8E8E93]">
                Header Row
              </label>
              <select
                value={mapping.headerRowIndex}
                onChange={(e) =>
                  setMapping((m) => ({ ...m, headerRowIndex: Number(e.target.value) }))
                }
                className="w-full rounded-2xl border border-[#26262A] bg-[#0B0B0C] px-3 py-2 text-xs text-white outline-none focus:border-[#A3F055]"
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
              <label className="mb-1 block text-xs font-semibold text-[#8E8E93]">
                Amount Format
              </label>
              <div className="grid grid-cols-2 rounded-full border border-[#26262A] bg-[#0B0B0C] p-0.5">
                <button
                  type="button"
                  onClick={() => setMapping((m) => ({ ...m, mode: 'split' }))}
                  className={`rounded-full py-1.5 text-[11px] font-bold transition ${
                    mapping.mode === 'split'
                      ? 'bg-white text-[#0B0B0C]'
                      : 'text-[#8E8E93] hover:text-white'
                  }`}
                >
                  Debit &amp; Credit
                </button>
                <button
                  type="button"
                  onClick={() => setMapping((m) => ({ ...m, mode: 'single' }))}
                  className={`rounded-full py-1.5 text-[11px] font-bold transition ${
                    mapping.mode === 'single'
                      ? 'bg-white text-[#0B0B0C]'
                      : 'text-[#8E8E93] hover:text-white'
                  }`}
                >
                  Amount + Type
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-3 rounded-2xl border border-[#222226] bg-[#0B0B0C] p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-white">
                Date Column *
              </label>
              <select
                value={mapping.dateCol}
                onChange={(e) => setMapping((m) => ({ ...m, dateCol: Number(e.target.value) }))}
                className="w-full rounded-xl border border-[#26262A] bg-[#141416] px-2.5 py-2 text-xs text-white outline-none focus:border-white"
              >
                <option value={-1}>— Select —</option>
                {columnOptions.map((c) => (
                  <option key={c.idx} value={c.idx}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#C7C7CC]">
                Description Column
              </label>
              <select
                value={mapping.descriptionCol}
                onChange={(e) =>
                  setMapping((m) => ({ ...m, descriptionCol: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-[#26262A] bg-[#141416] px-2.5 py-2 text-xs text-white outline-none focus:border-white"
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
                  <label className="mb-1 block text-xs font-semibold text-[#FF9F2E]">
                    Debit / Withdrawal
                  </label>
                  <select
                    value={mapping.debitCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, debitCol: Number(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-[#26262A] bg-[#141416] px-2.5 py-2 text-xs text-white outline-none focus:border-[#FF9F2E]"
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
                  <label className="mb-1 block text-xs font-semibold text-[#A3F055]">
                    Credit / Deposit
                  </label>
                  <select
                    value={mapping.creditCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, creditCol: Number(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-[#26262A] bg-[#141416] px-2.5 py-2 text-xs text-white outline-none focus:border-[#A3F055]"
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
                  <label className="mb-1 block text-xs font-semibold text-[#FF9F2E]">
                    Amount Column *
                  </label>
                  <select
                    value={mapping.amountCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, amountCol: Number(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-[#26262A] bg-[#141416] px-2.5 py-2 text-xs text-white outline-none focus:border-[#FF9F2E]"
                  >
                    <option value={-1}>— Select —</option>
                    {columnOptions.map((c) => (
                      <option key={c.idx} value={c.idx}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#A3F055]">
                    Type (DR / CR)
                  </label>
                  <select
                    value={mapping.typeCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, typeCol: Number(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-[#26262A] bg-[#141416] px-2.5 py-2 text-xs text-white outline-none focus:border-[#A3F055]"
                  >
                    <option value={-1}>— Signed / Embedded —</option>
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
              <h4 className="font-display text-xs tracking-wider text-[#8E8E93]">
                PREVIEW
              </h4>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-bold ${
                  canApply
                    ? 'bg-[#A3F055]/15 text-[#A3F055]'
                    : 'bg-[#FF9F2E]/15 text-[#FF9F2E]'
                }`}
              >
                {canApply ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {parsedCount} valid transactions
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3.5 w-3.5" />
                    Map Date &amp; Amount columns
                  </>
                )}
              </span>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#222226]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#0B0B0C]">
                  <tr>
                    {Array.from({ length: colCount }, (_, colIdx) => {
                      const badge = badgeForCol(colIdx);
                      const label = headerRow?.[colIdx] || `Col ${columnLetter(colIdx)}`;
                      return (
                        <th
                          key={colIdx}
                          className="whitespace-nowrap border-b border-[#222226] px-3 py-2 font-medium text-[#C7C7CC]"
                        >
                          <div className="flex flex-col gap-1">
                            <span className="truncate">{label}</span>
                            {badge && (
                              <span
                                className={`w-fit rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            )}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F1F23]">
                  {previewRows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {Array.from({ length: colCount }, (_, colIdx) => (
                        <td
                          key={colIdx}
                          className="max-w-[200px] truncate px-3 py-2 text-[#8E8E93]"
                        >
                          {row[colIdx] || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#222226] bg-[#0B0B0C] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-4 py-2 text-xs font-semibold text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canApply}
            onClick={() => onApply(activeTable, mapping)}
            className="rounded-full bg-[#A3F055] px-5 py-2 text-xs font-bold text-[#0B0B0C] disabled:opacity-40"
          >
            Apply Mapping ({parsedCount} txns)
          </button>
        </div>
      </div>
    </div>
  );
};
