import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type {
  AccountSource,
  ClassifiedTransaction,
  ColumnMapping,
  ParseFileResult,
  RawTableData,
  RawTransaction,
  StatementFile,
  StatementFileType,
} from '../types';
import {
  normalizeTypeIndicator,
  parseCurrencyAmount,
  parseStatementDate,
  roundCurrency,
} from './formatters';

// Locally bundled worker — 100% client-side, zero external CDN requests
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const SKIP_SUMMARY_RE =
  /^\s*(total|grand\s+total|sub\s*-?\s*total|opening\s+balance|closing\s+balance|balance\s+b\/f|balance\s+c\/f|brought\s+forward|carried\s+forward|statement\s+summary|page\s+\d+|account\s+summary)\b/i;

function parseDateSafe(val: unknown): string | null {
  const direct = parseStatementDate(val);
  if (direct) return direct;
  const s = String(val ?? '').trim();
  const m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s*['’]?\s*(\d{2,4})$/);
  if (m) {
    const [, day, mon, yr] = m;
    if (!day || !mon || !yr) return null;
    const fullYear = yr.length === 2 ? 2000 + Number(yr) : Number(yr);
    const d = new Date(`${day} ${mon} ${fullYear}`);
    if (!Number.isNaN(d.getTime())) {
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${fullYear}-${mm}-${dd}`;
    }
  }
  return null;
}

export function detectFileType(fileName: string): StatementFileType | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    return 'csv';
  }
  if (lower.endsWith('.xlsx') || lower.endsWith('.xlsm')) {
    return 'xlsx';
  }
  if (lower.endsWith('.xls')) {
    return 'xls';
  }
  if (lower.endsWith('.pdf')) {
    return 'pdf';
  }
  return null;
}

function matchSourcePattern(text: string): AccountSource | null {
  const lower = text.toLowerCase();
  if (/phonepe|phone[\s_-]*pe|(?:^|[^a-z0-9])ppe(?:$|[^a-z0-9])/.test(lower)) {
    return 'phonepe';
  }
  if (/(?:^|[^a-z0-9])slice(?:$|[^a-z0-9])|sliceit|north\s*east\s*small\s*finance/.test(lower)) {
    return 'slice';
  }
  if (/paytm|gpay|google[\s_-]*pay|amazon[\s_-]*pay|mobikwik|freecharge|cred|wallet/.test(lower)) {
    return 'other';
  }
  if (
    /hdfc|icici|sbi|axis|kotak|idfc|indusind|pnb|bob|bank|canara|federal|yes[\s_-]*bank|savings|current[\s_-]*account|acct|neft|imps|rtgs/.test(
      lower,
    )
  ) {
    return 'bank';
  }
  return null;
}

export function detectAccountSource(fileName: string, headerText = ''): AccountSource {
  // Prioritize filename first so bank statements with PhonePe/Slice narrations
  // inside transaction rows are never misclassified as wallet statements.
  return matchSourcePattern(fileName) ?? matchSourcePattern(headerText) ?? 'bank';
}

function normalizeHeader(cell: string): string {
  return cell
    .toLowerCase()
    .replace(/[^a-z0-9/\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface HeaderCandidateScores {
  date: number;
  description: number;
  debit: number;
  credit: number;
  amount: number;
  type: number;
  balance: number;
}

function scoreHeaderCell(raw: string): HeaderCandidateScores {
  const h = normalizeHeader(raw);
  const scores: HeaderCandidateScores = {
    date: 0,
    description: 0,
    debit: 0,
    credit: 0,
    amount: 0,
    type: 0,
    balance: 0,
  };

  if (!h || h.length > 40) return scores;

  // Balance (must avoid confusing balance with debit/credit/amount)
  if (/^(closing\s+|opening\s+|running\s+|available\s+)?bal(ance)?(\s*\(inr\)|\s*rs|\s*amt)?$/.test(h)) {
    scores.balance = 10;
    return scores;
  }

  // Date
  if (h === 'txn date' || h === 'transaction date' || h === 'tran date') {
    scores.date = 10;
  } else if (h === 'date') {
    scores.date = 9;
  } else if (h === 'value date' || h === 'posting date' || h === 'post date') {
    scores.date = 7;
  } else if (/\bdate\b/.test(h) && !/birth|due|start|end|print|generated|from|to/.test(h)) {
    scores.date = 6;
  }

  // Description
  if (
    h === 'narration' ||
    h === 'description' ||
    h === 'particulars' ||
    h === 'remarks' ||
    h === 'merchant' ||
    h === 'transaction details' ||
    h === 'txn details'
  ) {
    scores.description = 10;
  } else if (
    /\b(narration|description|particulars|remarks|merchant|payee|memo|details|counterparty|paid to)\b/.test(
      h,
    )
  ) {
    scores.description = 7;
  } else if (h === 'note' || h === 'notes' || h === 'title') {
    scores.description = 5;
  }

  // Debit
  if (
    h === 'debit' ||
    h === 'withdrawal' ||
    h === 'dr' ||
    h === 'paid' ||
    h === 'withdrawal amt' ||
    h === 'withdrawal amount' ||
    h === 'debit amount' ||
    h === 'debit amt'
  ) {
    scores.debit = 10;
  } else if (/\b(debit|withdrawal|withdrawals|dr|paid|spent|outflow)\b/.test(h) && !/\b(cr|credit)\b/.test(h)) {
    scores.debit = 8;
  }

  // Credit
  if (
    h === 'credit' ||
    h === 'deposit' ||
    h === 'cr' ||
    h === 'received' ||
    h === 'deposit amt' ||
    h === 'deposit amount' ||
    h === 'credit amount' ||
    h === 'credit amt'
  ) {
    scores.credit = 10;
  } else if (/\b(credit|deposit|deposits|cr|received|inflow)\b/.test(h) && !/\b(dr|debit)\b/.test(h)) {
    scores.credit = 8;
  }

  // Type (DR/CR)
  if (
    h === 'type' ||
    h === 'dr/cr' ||
    h === 'cr/dr' ||
    h === 'd/c' ||
    h === 'txn type' ||
    h === 'transaction type' ||
    h === 'debit/credit' ||
    h === 'credit/debit'
  ) {
    scores.type = 10;
  } else if (/\b(dr\s*\/\s*cr|cr\s*\/\s*dr|txn type|transaction type|d\/c|indicator)\b/.test(h)) {
    scores.type = 8;
  }

  // Single Amount
  if (
    h === 'amount' ||
    h === 'txn amount' ||
    h === 'transaction amount' ||
    h === 'amt' ||
    h === 'amount inr' ||
    h === 'amount rs'
  ) {
    scores.amount = 10;
  } else if (/\b(amount|amt)\b/.test(h) && scores.debit === 0 && scores.credit === 0 && scores.balance === 0) {
    scores.amount = 7;
  }

  return scores;
}

function pickBestColumn(
  cells: string[],
  field: keyof HeaderCandidateScores,
  excluded: Set<number>,
): { index: number; score: number } {
  let bestIdx = -1;
  let bestScore = 0;

  for (let i = 0; i < cells.length; i++) {
    if (excluded.has(i)) continue;
    const score = scoreHeaderCell(cells[i] ?? '')[field];
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return { index: bestIdx, score: bestScore };
}

export interface AutoDetectResult {
  mapping: ColumnMapping;
  confidence: 'high' | 'low';
}

export function detectColumnMapping(rows: string[][]): AutoDetectResult {
  const maxScan = Math.min(rows.length, 40);
  let bestTotalScore = -1;
  let bestConfidence: 'high' | 'low' = 'low';
  let bestMapping: ColumnMapping = {
    headerRowIndex: 0,
    mode: 'split',
    dateCol: -1,
    descriptionCol: -1,
    debitCol: -1,
    creditCol: -1,
    amountCol: -1,
    typeCol: -1,
  };

  for (let r = 0; r < maxScan; r++) {
    const row = rows[r];
    if (!row) continue;
    const nonEmptyCount = row.filter((c) => c.trim().length > 0).length;
    if (nonEmptyCount < 3) continue;

    const used = new Set<number>();
    const datePick = pickBestColumn(row, 'date', used);
    if (datePick.index >= 0) used.add(datePick.index);

    const descPick = pickBestColumn(row, 'description', used);
    if (descPick.index >= 0) used.add(descPick.index);

    const debitPick = pickBestColumn(row, 'debit', used);
    if (debitPick.index >= 0) used.add(debitPick.index);

    const creditPick = pickBestColumn(row, 'credit', used);
    if (creditPick.index >= 0) used.add(creditPick.index);

    const typePick = pickBestColumn(row, 'type', used);
    if (typePick.index >= 0) used.add(typePick.index);

    const amountPick = pickBestColumn(row, 'amount', used);

    const hasSplit = debitPick.index >= 0 && creditPick.index >= 0;
    const hasSingleWithType = amountPick.index >= 0 && typePick.index >= 0;
    const hasSingleSigned = amountPick.index >= 0;

    let mode: 'split' | 'single' = 'split';
    let moneyScore = 0;

    if (hasSplit) {
      mode = 'split';
      moneyScore = debitPick.score + creditPick.score + 4;
    } else if (hasSingleWithType) {
      mode = 'single';
      moneyScore = amountPick.score + typePick.score + 3;
    } else if (hasSingleSigned && debitPick.index < 0 && creditPick.index < 0) {
      mode = 'single';
      moneyScore = amountPick.score;
    } else if (debitPick.index >= 0 || creditPick.index >= 0) {
      mode = 'split';
      moneyScore = debitPick.score + creditPick.score;
    }

    const totalScore = datePick.score + descPick.score + moneyScore;

    // Require strong structural match: date + description + either split(debit&credit) or single(amount)
    const highConfidence =
      datePick.score >= 6 &&
      descPick.score >= 5 &&
      (hasSplit || hasSingleWithType || (hasSingleSigned && amountPick.score >= 7));

    if (totalScore > bestTotalScore) {
      bestTotalScore = totalScore;
      bestConfidence = highConfidence ? 'high' : 'low';
      bestMapping = {
        headerRowIndex: r,
        mode,
        dateCol: datePick.index,
        descriptionCol: descPick.index,
        debitCol: debitPick.index,
        creditCol: creditPick.index,
        amountCol: amountPick.index,
        typeCol: typePick.index,
      };
    }
  }

  return { mapping: bestMapping, confidence: bestConfidence };
}

export function normalizeTransactionsFromTable(
  table: RawTableData,
  mapping: ColumnMapping,
  source: AccountSource,
  fileId: string,
  fileName: string,
): RawTransaction[] {
  const startRow = mapping.headerRowIndex >= 0 ? mapping.headerRowIndex + 1 : 0;
  const transactions: RawTransaction[] = [];

  for (let i = startRow; i < table.rows.length; i++) {
    const displayRow = table.rows[i];
    const rawRow = table.rawRows?.[i];
    if (!displayRow) continue;

    const nonEmpty = displayRow.some((c) => c.trim().length > 0);
    if (!nonEmpty) continue;

    const rawDateCell =
      mapping.dateCol >= 0 ? rawRow?.[mapping.dateCol] ?? displayRow[mapping.dateCol] : '';
    const displayDateCell =
      mapping.dateCol >= 0 ? displayRow[mapping.dateCol] ?? '' : '';

    // Try display string first, plus fallback for Slice format like "18 May '26"
    const isoDate =
      parseDateSafe(displayDateCell) ?? parseDateSafe(rawDateCell);
    if (!isoDate) continue;

    const description = (
      mapping.descriptionCol >= 0 ? displayRow[mapping.descriptionCol] ?? '' : ''
    )
      .replace(/\s+/g, ' ')
      .trim();

    if (description && SKIP_SUMMARY_RE.test(description)) continue;

    let debit = 0;
    let credit = 0;

    if (mapping.mode === 'split') {
      const debitRaw =
        mapping.debitCol >= 0 ? rawRow?.[mapping.debitCol] ?? displayRow[mapping.debitCol] : '';
      const creditRaw =
        mapping.creditCol >= 0 ? rawRow?.[mapping.creditCol] ?? displayRow[mapping.creditCol] : '';

      const parsedDebit = parseCurrencyAmount(debitRaw);
      const parsedCredit = parseCurrencyAmount(creditRaw);

      if (parsedDebit && parsedDebit.value !== 0) {
        debit = Math.abs(parsedDebit.value);
      }
      if (parsedCredit && parsedCredit.value !== 0) {
        credit = Math.abs(parsedCredit.value);
      }
    } else {
      const amtRaw =
        mapping.amountCol >= 0 ? rawRow?.[mapping.amountCol] ?? displayRow[mapping.amountCol] : '';
      const parsedAmt = parseCurrencyAmount(amtRaw);
      if (!parsedAmt || parsedAmt.value === 0) continue;

      const typeRaw =
        mapping.typeCol >= 0 ? displayRow[mapping.typeCol] ?? '' : '';
      const typeInd = normalizeTypeIndicator(typeRaw) ?? parsedAmt.indicator;
      const absVal = Math.abs(parsedAmt.value);

      if (typeInd === 'DR') {
        debit = absVal;
      } else if (typeInd === 'CR') {
        credit = absVal;
      } else if (parsedAmt.value < 0) {
        debit = absVal;
      } else {
        // Unsigned amount with no Type column defaults to debit for spend trackers,
        // or inspect narration hint for "received" / "salary" / "refund" / "credit"
        if (/\b(received|credited|salary|refund|cashback|deposit|interest\s+cr)\b/i.test(description)) {
          credit = absVal;
        } else {
          debit = absVal;
        }
      }
    }

    if (debit === 0 && credit === 0) continue;

    // Generate deterministic ID so overrides remain stable across remaps if unchanged
    const descSlug = description.slice(0, 18).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const id = `${fileId}-r${i}-${isoDate}-${Math.round(debit * 100)}-${Math.round(credit * 100)}-${descSlug}`;

    transactions.push({
      id,
      fileId,
      fileName,
      source,
      date: isoDate,
      description: description || 'Transaction',
      debit: roundCurrency(debit),
      credit: roundCurrency(credit),
      originalRowIndex: i + 1,
      rawDateText: displayDateCell || String(rawDateCell ?? ''),
    });
  }

  return transactions;
}

function sheetToRawTable(
  sheet: XLSX.WorkSheet,
  fileType: StatementFileType,
  sheetNames: string[],
  activeSheetIndex: number,
): RawTableData {
  // Formatted strings preserve exact DD/MM/YYYY text as rendered in Excel/CSV
  const displayRowsRaw = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
    blankrows: false,
  });

  const valueRowsRaw = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: '',
    blankrows: false,
  });

  const maxCols = Math.max(
    ...displayRowsRaw.map((r) => (Array.isArray(r) ? r.length : 0)),
    ...valueRowsRaw.map((r) => (Array.isArray(r) ? r.length : 0)),
    0,
  );

  const rows: string[][] = displayRowsRaw.map((r) => {
    const arr = Array.isArray(r) ? r : [];
    const padded = Array.from({ length: maxCols }, (_, idx) =>
      arr[idx] === null || arr[idx] === undefined ? '' : String(arr[idx]).trim(),
    );
    return padded;
  });

  const rawRows: unknown[][] = valueRowsRaw.map((r) => {
    const arr = Array.isArray(r) ? r : [];
    return Array.from({ length: maxCols }, (_, idx) => arr[idx] ?? '');
  });

  return {
    rows,
    rawRows,
    sheetNames,
    activeSheetIndex,
    fileType,
  };
}

async function parseSpreadsheetFile(
  file: File,
  fileId: string,
  fileType: 'csv' | 'xlsx' | 'xls',
  overrideSource?: AccountSource,
): Promise<ParseFileResult> {
  const buffer = await file.arrayBuffer();
  // IMPORTANT: For CSV/TSV files, pass raw: true so SheetJS never misinterprets
  // Indian DD/MM/YYYY or DD-MM-YYYY dates as US MM/DD/YYYY serial numbers.
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: false,
    raw: fileType === 'csv',
  });

  const sheetNames = workbook.SheetNames;
  if (sheetNames.length === 0) {
    return {
      statement: {
        id: fileId,
        name: file.name,
        size: file.size,
        fileType,
        source: overrideSource ?? detectAccountSource(file.name),
        uploadedAt: Date.now(),
        status: 'error',
        errorMessage: 'The uploaded file contains no readable sheets.',
        transactionCount: 0,
      },
      transactions: [],
    };
  }

  // Pick best sheet (many bank workbooks have a summary cover sheet first)
  let bestTable: RawTableData | null = null;
  let bestDetect: AutoDetectResult | null = null;
  const tablesMap: Record<number, RawTableData> = {};

  for (let i = 0; i < sheetNames.length; i++) {
    const name = sheetNames[i]!;
    const sheet = workbook.Sheets[name];
    if (!sheet) continue;
    const table = sheetToRawTable(sheet, fileType, sheetNames, i);
    tablesMap[i] = table;

    const detected = detectColumnMapping(table.rows);
    if (
      !bestTable ||
      !bestDetect ||
      (detected.confidence === 'high' && bestDetect.confidence !== 'high') ||
      (detected.confidence === bestDetect.confidence && table.rows.length > bestTable.rows.length)
    ) {
      bestTable = table;
      bestDetect = detected;
    }
  }

  const chosenTable = bestTable!;
  const chosenDetect = bestDetect!;
  const headerEnd = Math.max(3, chosenDetect.mapping.headerRowIndex);
  const sampleText = chosenTable.rows
    .slice(0, headerEnd)
    .map((r) => r.join(' '))
    .join(' ');
  const source = overrideSource ?? detectAccountSource(file.name, sampleText);

  if (chosenDetect.confidence === 'high') {
    const transactions = normalizeTransactionsFromTable(
      chosenTable,
      chosenDetect.mapping,
      source,
      fileId,
      file.name,
    );

    if (transactions.length > 0) {
      return {
        statement: {
          id: fileId,
          name: file.name,
          size: file.size,
          fileType,
          source,
          uploadedAt: Date.now(),
          status: 'parsed',
          transactionCount: transactions.length,
          mapping: chosenDetect.mapping,
          rawTable: chosenTable,
          parseMethod: 'auto',
        },
        transactions,
        allSheetsData:
          sheetNames.length > 1 ? { sheetNames, tables: tablesMap } : undefined,
      };
    }
  }

  // Fallback to Column Mapper Modal
  return {
    statement: {
      id: fileId,
      name: file.name,
      size: file.size,
      fileType,
      source,
      uploadedAt: Date.now(),
      status: 'needs-mapping',
      warningMessage:
        'Could not confidently auto-detect transaction columns. Please map them below.',
      transactionCount: 0,
      mapping: chosenDetect.mapping,
      rawTable: chosenTable,
      needsManualReview: true,
    },
    transactions: [],
    allSheetsData:
      sheetNames.length > 1 ? { sheetNames, tables: tablesMap } : undefined,
  };
}

interface PdfTextChunk {
  text: string;
  x: number;
  y: number;
  width: number;
}

interface PdfLine {
  y: number;
  chunks: PdfTextChunk[];
  text: string;
}

async function extractPdfLines(file: File): Promise<{ lines: PdfLine[]; fullText: string }> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  });
  const pdfDoc = await loadingTask.promise;

  const allLines: PdfLine[] = [];

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const content = await page.getTextContent();
    const chunks: PdfTextChunk[] = [];

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const str = item.str;
      if (!str || !str.trim()) continue;
      const transform = item.transform as number[];
      const x = transform[4] ?? 0;
      const y = transform[5] ?? 0;
      chunks.push({
        text: str.trim(),
        x,
        y,
        width: item.width ?? 0,
      });
    }

    // Group items onto horizontal lines (PDF y-axis increases upwards)
    chunks.sort((a, b) => (Math.abs(b.y - a.y) > 3 ? b.y - a.y : a.x - b.x));

    const pageLines: PdfLine[] = [];
    for (const chunk of chunks) {
      const existing = pageLines.find((line) => Math.abs(line.y - chunk.y) <= 3);
      if (existing) {
        existing.chunks.push(chunk);
      } else {
        pageLines.push({ y: chunk.y, chunks: [chunk], text: '' });
      }
    }

    for (const line of pageLines) {
      line.chunks.sort((a, b) => a.x - b.x);
      line.text = line.chunks.map((c) => c.text).join(' ').replace(/\s+/g, ' ').trim();
      allLines.push(line);
    }
  }

  return {
    lines: allLines,
    fullText: allLines.map((l) => l.text).join('\n'),
  };
}

const LINE_DATE_START_RE =
  /^\s*((?:\d{1,2}[-/]\d{1,2}[-/]\d{2,4})|(?:\d{1,2}[-\s]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[-\s,]+\d{2,4})|(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4})|(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}))\b/i;

const MONEY_TOKEN_RE =
  /(?:₹|Rs\.?|INR)?\s*-?\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?(?:\s*(?:Dr\.?|Cr\.?))?|(?:₹|Rs\.?|INR)\s*\d+(?:\.\d{1,2})?/gi;

/**
 * Heuristic parser for PhonePe PDF statements:
 * Typically blocks starting with "Jan 12, 2026" or "12 Jan 2026",
 * followed by narration ("Paid to ..." / "Received from ..."),
 * type ("DEBIT" / "CREDIT"), and amount ("₹1,250" / "₹1,250.50").
 */
function parsePhonePePdfBlocks(
  lines: PdfLine[],
  fileId: string,
  fileName: string,
  source: AccountSource,
): RawTransaction[] {
  const transactions: RawTransaction[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    const dateMatch = line.text.match(LINE_DATE_START_RE);
    if (!dateMatch) {
      i += 1;
      continue;
    }

    const isoDate = parseDateSafe(dateMatch[1]);
    if (!isoDate) {
      i += 1;
      continue;
    }

    // Collect block lines until next date start (max 7 lines)
    const blockLines: string[] = [line.text];
    let j = i + 1;
    while (j < lines.length && j - i < 7) {
      const nextText = lines[j]!.text;
      if (LINE_DATE_START_RE.test(nextText)) break;
      if (/^page\s+\d+\s+of\s+\d+/i.test(nextText)) break;
      blockLines.push(nextText);
      j += 1;
    }

    const joined = blockLines.join(' ').replace(/\s+/g, ' ').trim();

    const hasType = /\b(debit|credit|dr|cr|paid to|received from|added to|top up)\b/i.test(
      joined,
    );
    const rupeeMatches = [...joined.matchAll(/(?:₹|INR|Rs\.?)\s*(\d[\d,]*(?:\.\d{1,2})?)/gi)];

    if (hasType && rupeeMatches.length > 0) {
      const amtStr = rupeeMatches[0]![1]!;
      const parsed = parseCurrencyAmount(amtStr);
      if (parsed && parsed.value > 0) {
        const isCredit =
          /\b(credit|credited|received from|cashback|refund|deposit|money added|added from|top up from|add money)\b/i.test(
            joined,
          ) && !/\b(debit|debited|paid to)\b/i.test(joined);

        // Extract clean description removing date, transaction IDs, UTRs, and amount
        let desc = joined
          .replace(LINE_DATE_START_RE, '')
          .replace(/\b\d{1,2}:\d{2}\s*(?:am|pm)?\b/gi, '')
          .replace(/(?:Transaction ID|UTR No\.?|Paid by)\s*[:.]?\s*[A-Za-z0-9@.\-]+/gi, '')
          .replace(/(?:₹|INR|Rs\.?)\s*\d[\d,]*(?:\.\d{1,2})?/gi, '')
          .replace(/\b(?:DEBIT|CREDIT)\b/g, '')
          .replace(/\s+/g, ' ')
          .trim();

        if (!desc) desc = isCredit ? 'PhonePe Credit' : 'PhonePe Payment';

        const descSlug = desc.slice(0, 18).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        transactions.push({
          id: `${fileId}-p${i}-${isoDate}-${Math.round(parsed.value * 100)}-${descSlug}`,
          fileId,
          fileName,
          source,
          date: isoDate,
          description: desc,
          debit: isCredit ? 0 : roundCurrency(parsed.value),
          credit: isCredit ? roundCurrency(parsed.value) : 0,
          originalRowIndex: i + 1,
          rawDateText: dateMatch[1],
        });
      }
      i = j;
      continue;
    }

    i += 1;
  }

  return transactions;
}

/**
 * Heuristic parser for generic tabular Indian bank/Slice PDF lines:
 * Line starts with Date, contains narration, and ends with numeric amounts
 * (and optionally DR/CR marker or running balance column).
 */
function parseTabularPdfLines(
  lines: PdfLine[],
  fileId: string,
  fileName: string,
  source: AccountSource,
): { transactions: RawTransaction[]; tableRows: string[][] } {
  const transactions: RawTransaction[] = [];
  const tableRows: string[][] = [['Date', 'Description', 'Amount', 'Type', 'Raw Amount 2']];

  // Attempt to detect X coordinates of Debit/Credit/Withdrawal/Deposit headers for Indian Bank PDFs
  let debitHeaderX: number | null = null;
  let creditHeaderX: number | null = null;

  for (const line of lines.slice(0, 45)) {
    const lower = line.text.toLowerCase();
    if (
      /\bdate\b/.test(lower) &&
      (/\b(debit|withdrawal)\b/.test(lower) || /\b(credit|deposit)\b/.test(lower))
    ) {
      for (const chunk of line.chunks) {
        const cl = chunk.text.toLowerCase();
        if (/\b(debit|withdrawal|dr)\b/.test(cl) && debitHeaderX === null) {
          debitHeaderX = chunk.x + chunk.width / 2;
        }
        if (/\b(credit|deposit|cr)\b/.test(cl) && creditHeaderX === null) {
          creditHeaderX = chunk.x + chunk.width / 2;
        }
      }
      if (debitHeaderX !== null && creditHeaderX !== null) break;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const dateMatch = line.text.match(LINE_DATE_START_RE);
    if (!dateMatch) continue;

    const isoDate = parseDateSafe(dateMatch[1]);
    if (!isoDate) continue;

    const restOfLine = line.text.slice(dateMatch[0].length).trim();
    if (!restOfLine || SKIP_SUMMARY_RE.test(restOfLine)) continue;

    // Look for money tokens in chunks near the right side
    const amountChunks = line.chunks
      .filter((c) => {
        const t = c.text.trim();
        // Exclude pure dates and long integer reference numbers (UTR / cheque no)
        if (/^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(t)) return false;
        if (/^\d{7,}$/.test(t.replace(/,/g, ''))) return false;
        return /^(?:₹|Rs\.?|INR)?\s*[-+]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d{2})?(?:\s*(?:Dr\.?|Cr\.?))?$/i.test(
          t,
        );
      })
      .map((c) => ({ chunk: c, parsed: parseCurrencyAmount(c.text) }))
      .filter((x): x is { chunk: PdfTextChunk; parsed: { value: number; indicator?: 'DR' | 'CR' } } => {
        if (!x.parsed) return false;
        // Require either decimals (.XX), currency symbol, comma grouping, or DR/CR tag to skip stray small numbers
        const txt = x.chunk.text;
        return (
          /\.\d{2}\b/.test(txt) ||
          /₹|Rs\.?|INR/i.test(txt) ||
          /,\d{2,3}\b/.test(txt) ||
          /\b(dr|cr)\b/i.test(txt)
        );
      });

    if (amountChunks.length === 0) {
      // Fallback regex on the whole line
      const fallbackMatches = [...restOfLine.matchAll(MONEY_TOKEN_RE)].filter((m) => {
        const txt = m[0];
        return /\.\d{2}\b/.test(txt) || /₹|Rs\.?|INR/i.test(txt) || /,\d{2,3}\b/.test(txt);
      });
      if (fallbackMatches.length === 0) continue;

      const amtToken = fallbackMatches[0]![0];
      const parsed = parseCurrencyAmount(amtToken);
      if (!parsed || parsed.value === 0) continue;

      const isCr =
        parsed.indicator === 'CR' ||
        /\b(cr|credit|credited|received|salary|refund|deposit|cashback)\b/i.test(restOfLine);
      const desc = restOfLine
        .replace(amtToken, '')
        .replace(/\b(dr|cr)\b\.?/gi, '')
        .replace(/\s+/g, ' ')
        .trim();

      const absVal = Math.abs(parsed.value);
      tableRows.push([
        isoDate,
        desc || 'Transaction',
        String(absVal),
        isCr ? 'CR' : 'DR',
        fallbackMatches[1]?.[0] ?? '',
      ]);
      const descSlug = desc.slice(0, 18).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      transactions.push({
        id: `${fileId}-t${i}-${isoDate}-${Math.round(absVal * 100)}-${descSlug}`,
        fileId,
        fileName,
        source,
        date: isoDate,
        description: desc || 'Transaction',
        debit: isCr ? 0 : roundCurrency(absVal),
        credit: isCr ? roundCurrency(absVal) : 0,
        originalRowIndex: i + 1,
        rawDateText: dateMatch[1],
      });
      continue;
    }

    // Decide Debit vs Credit using column X coordinates when headers were detected
    let debit = 0;
    let credit = 0;
    let chosenText = amountChunks[0]!.chunk.text;

    if (amountChunks.length >= 2 && debitHeaderX !== null && creditHeaderX !== null) {
      // Drop the rightmost chunk if it looks like a running Balance column (3 chunks: Dr, Cr, Bal)
      const candidates =
        amountChunks.length >= 3 ? amountChunks.slice(0, amountChunks.length - 1) : [amountChunks[0]!];
      const primary = candidates[0]!;
      const centerX = primary.chunk.x + primary.chunk.width / 2;
      const distDebit = Math.abs(centerX - debitHeaderX);
      const distCredit = Math.abs(centerX - creditHeaderX);
      const absVal = Math.abs(primary.parsed.value);
      chosenText = primary.chunk.text;

      if (primary.parsed.indicator === 'CR') {
        credit = absVal;
      } else if (primary.parsed.indicator === 'DR') {
        debit = absVal;
      } else if (distCredit < distDebit) {
        credit = absVal;
      } else {
        debit = absVal;
      }
    } else {
      const primary = amountChunks[0]!;
      const absVal = Math.abs(primary.parsed.value);
      chosenText = primary.chunk.text;
      const lineHasCr =
        primary.parsed.indicator === 'CR' ||
        /\b(cr|credit|credited|received|salary|refund|deposit|cashback)\b/i.test(restOfLine);
      const lineHasDr =
        primary.parsed.indicator === 'DR' ||
        /\b(dr|debit|debited|paid|withdrawal)\b/i.test(restOfLine);

      if (lineHasCr && !lineHasDr) {
        credit = absVal;
      } else if (lineHasDr && !lineHasCr) {
        debit = absVal;
      } else if (debitHeaderX !== null && creditHeaderX !== null) {
        const centerX = primary.chunk.x + primary.chunk.width / 2;
        if (Math.abs(centerX - creditHeaderX) < Math.abs(centerX - debitHeaderX)) {
          credit = absVal;
        } else {
          debit = absVal;
        }
      } else if (primary.parsed.value < 0) {
        debit = absVal;
      } else {
        debit = absVal;
      }
    }

    if (debit === 0 && credit === 0) continue;

    // Build description by removing date and trailing money chunks
    const moneyTexts = new Set(amountChunks.map((a) => a.chunk.text));
    const descChunks = line.chunks
      .filter((c) => !moneyTexts.has(c.text) && c.text !== dateMatch[1])
      .map((c) => c.text);
    const desc = descChunks
      .join(' ')
      .replace(LINE_DATE_START_RE, '')
      .replace(/\b(?:dr|cr)\.?\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    tableRows.push([
      isoDate,
      desc || 'Transaction',
      String(debit > 0 ? debit : credit),
      credit > 0 ? 'CR' : 'DR',
      chosenText,
    ]);

    const descSlug = desc.slice(0, 18).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    transactions.push({
      id: `${fileId}-t${i}-${isoDate}-${Math.round(debit * 100)}-${Math.round(credit * 100)}-${descSlug}`,
      fileId,
      fileName,
      source,
      date: isoDate,
      description: desc || 'Transaction',
      debit: roundCurrency(debit),
      credit: roundCurrency(credit),
      originalRowIndex: i + 1,
      rawDateText: dateMatch[1],
    });
  }

  return { transactions, tableRows };
}

async function parsePdfFile(
  file: File,
  fileId: string,
  overrideSource?: AccountSource,
): Promise<ParseFileResult> {
  const { lines, fullText } = await extractPdfLines(file);
  const source = overrideSource ?? detectAccountSource(file.name, fullText.slice(0, 600));

  if (lines.length === 0 || fullText.trim().length < 20) {
    return {
      statement: {
        id: fileId,
        name: file.name,
        size: file.size,
        fileType: 'pdf',
        source,
        uploadedAt: Date.now(),
        status: 'error',
        errorMessage:
          'No selectable text found in this PDF. It may be scanned/image-only or password-protected. Try exporting a CSV/XLSX statement.',
        transactionCount: 0,
      },
      transactions: [],
    };
  }

  // Try PhonePe multi-line block parser first if source looks like PhonePe
  let transactions: RawTransaction[] = [];
  if (source === 'phonepe' || /phonepe\s+statement|paid\s+to|transaction\s+id\s*[:.]?\s*t\d+/i.test(fullText)) {
    transactions = parsePhonePePdfBlocks(lines, fileId, file.name, source);
  }

  const tabular = parseTabularPdfLines(lines, fileId, file.name, source);
  if (tabular.transactions.length > transactions.length) {
    transactions = tabular.transactions;
  }

  if (transactions.length > 0) {
    const rawTable: RawTableData = {
      rows:
        tabular.tableRows.length > 1
          ? tabular.tableRows
          : [
              ['Date', 'Description', 'Debit', 'Credit'],
              ...transactions.map((t) => [
                t.date,
                t.description,
                t.debit > 0 ? String(t.debit) : '',
                t.credit > 0 ? String(t.credit) : '',
              ]),
            ],
      fileType: 'pdf',
    };

    return {
      statement: {
        id: fileId,
        name: file.name,
        size: file.size,
        fileType: 'pdf',
        source,
        uploadedAt: Date.now(),
        status: 'parsed',
        transactionCount: transactions.length,
        rawTable,
        parseMethod: 'pdf-heuristic',
        warningMessage:
          'Extracted from text-based PDF using heuristics. Spot-check debits/credits against your statement.',
      },
      transactions,
    };
  }

  // Provide raw lines split by whitespace as fallback for manual column mapping
  const fallbackRows = lines
    .slice(0, 120)
    .map((l) => l.chunks.map((c) => c.text));
  const rawTable: RawTableData = { rows: fallbackRows, fileType: 'pdf' };

  return {
    statement: {
      id: fileId,
      name: file.name,
      size: file.size,
      fileType: 'pdf',
      source,
      uploadedAt: Date.now(),
      status: 'needs-mapping',
      errorMessage:
        'Could not auto-extract transactions from this PDF layout. Try mapping columns or uploading CSV/XLSX.',
      transactionCount: 0,
      rawTable,
      mapping: detectColumnMapping(fallbackRows).mapping,
      needsManualReview: true,
    },
    transactions: [],
  };
}

export async function parseStatementFile(
  file: File,
  overrideSource?: AccountSource,
): Promise<ParseFileResult> {
  const fileId = `stmt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const fileType = detectFileType(file.name);

  if (!fileType) {
    return {
      statement: {
        id: fileId,
        name: file.name,
        size: file.size,
        fileType: 'csv',
        source: overrideSource ?? 'other',
        uploadedAt: Date.now(),
        status: 'error',
        errorMessage: 'Unsupported file format. Please upload CSV, XLSX, XLS, or PDF files.',
        transactionCount: 0,
      },
      transactions: [],
    };
  }

  try {
    if (fileType === 'pdf') {
      return await parsePdfFile(file, fileId, overrideSource);
    }
    return await parseSpreadsheetFile(file, fileId, fileType, overrideSource);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected parsing error.';
    const friendly = /password|encrypt/i.test(message)
      ? 'This PDF appears to be password-protected. Please unlock/print to an unencrypted PDF or export CSV/XLSX.'
      : `Failed to parse file: ${message}`;

    return {
      statement: {
        id: fileId,
        name: file.name,
        size: file.size,
        fileType,
        source: overrideSource ?? detectAccountSource(file.name),
        uploadedAt: Date.now(),
        status: 'error',
        errorMessage: friendly,
        transactionCount: 0,
      },
      transactions: [],
    };
  }
}

export function applyManualMapping(
  statement: StatementFile,
  table: RawTableData,
  mapping: ColumnMapping,
): { statement: StatementFile; transactions: RawTransaction[] } {
  const transactions = normalizeTransactionsFromTable(
    table,
    mapping,
    statement.source,
    statement.id,
    statement.name,
  );

  return {
    statement: {
      ...statement,
      status: transactions.length > 0 ? 'parsed' : 'needs-mapping',
      errorMessage: undefined,
      warningMessage:
        transactions.length === 0
          ? 'No valid transactions matched that column mapping. Double-check the Date and Amount/Debit/Credit columns.'
          : undefined,
      transactionCount: transactions.length,
      mapping,
      rawTable: table,
      parseMethod: 'manual',
      needsManualReview: false,
    },
    transactions,
  };
}

export function exportTransactionsToCsv(
  transactions: ClassifiedTransaction[],
  filenamePrefix = 'finsweep-cleaned-summary',
): void {
  const rows = transactions.map((t) => ({
    Date: t.date,
    Source: t.source.toUpperCase(),
    File: t.fileName,
    Merchant: t.merchant,
    Category: t.status === 'expense' ? t.category : t.status === 'income' ? 'Income' : 'Internal Transfer',
    Description: t.description,
    Debit_INR: t.debit,
    Credit_INR: t.credit,
    Status:
      t.status === 'self-transfer'
        ? 'Self-Transfer'
        : t.status === 'income'
          ? 'Income'
          : 'Expense',
    Potential_Duplicate: t.isPotentialDuplicate ? 'Yes' : '',
    Recurring: t.isRecurring ? 'Yes' : '',
    Match_Reason: t.matchReasons.join('; '),
    Manual_Override: t.isManualOverride ? t.manualOverride ?? 'yes' : '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'FinSweep Summary');
  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filenamePrefix}-${today}.csv`, { bookType: 'csv' });
}
