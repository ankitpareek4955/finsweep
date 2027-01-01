import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Columns3,
  FileSpreadsheet,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import {
  ACCOUNT_SOURCE_LABELS,
  ACCOUNT_SOURCE_ORDER,
  type AccountSource,
  type StatementFile,
} from '../types';
import { formatFileSize } from '../utils/formatters';

interface UploadZoneProps {
  files: StatementFile[];
  isParsing: boolean;
  onFilesSelected: (files: File[], overrideSource?: AccountSource) => void;
  onChangeFileSource: (fileId: string, source: AccountSource) => void;
  onRemoveFile: (fileId: string) => void;
  onOpenMapper: (fileId: string) => void;
  onLoadSampleData: () => void;
}

const SOURCE_BADGE_STYLES: Record<AccountSource, string> = {
  bank: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/70',
  phonepe:
    'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800/70',
  slice:
    'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/70',
  other:
    'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/70',
};

export const UploadZone: React.FC<UploadZoneProps> = ({
  files,
  isParsing,
  onFilesSelected,
  onChangeFileSource,
  onRemoveFile,
  onOpenMapper,
  onLoadSampleData,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadTag, setUploadTag] = useState<AccountSource | 'auto'>('auto');

  const triggerBrowse = () => {
    inputRef.current?.click();
  };

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const arr = Array.from(fileList);
    onFilesSelected(arr, uploadTag === 'auto' ? undefined : uploadTag);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Statement Import
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Drop multiple CSV, XLSX, XLS, or text-based PDF statements from Indian Banks,
            PhonePe, or Slice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Tag as:
          </span>
          <button
            type="button"
            onClick={() => setUploadTag('auto')}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              uploadTag === 'auto'
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500/80 dark:bg-indigo-950/60 dark:text-indigo-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            Auto-Detect
          </button>
          {ACCOUNT_SOURCE_ORDER.map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setUploadTag(src)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                uploadTag === src
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500/80 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {ACCOUNT_SOURCE_LABELS[src]}
            </button>
          ))}
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={triggerBrowse}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerBrowse();
          }
        }}
        className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 text-center transition ${
          files.length > 0 ? 'py-5' : 'py-9 sm:py-11'
        } ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/40'
            : 'border-slate-300/80 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/30 dark:border-slate-700 dark:bg-slate-950/40 dark:hover:border-indigo-500/70 dark:hover:bg-indigo-950/20'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".csv,.tsv,.txt,.xlsx,.xlsm,.xls,.pdf"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />

        <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-indigo-600 shadow-xs transition group-hover:scale-105 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-400">
          {isParsing ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <UploadCloud className="h-5 w-5" />
          )}
        </div>

        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
          {isParsing
            ? 'Parsing statements locally in your browser…'
            : isDragging
              ? 'Release to parse your statements locally'
              : 'Drag & drop statements here, or click to browse'}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Supports <span className="font-medium text-slate-600 dark:text-slate-300">CSV, XLSX, XLS, PDF</span>
          {' · '}HDFC, ICICI, SBI, Axis, Kotak, PhonePe, Slice & more
        </p>

        {files.length === 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLoadSampleData();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus:ring-offset-slate-950"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load Sample Data
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerBrowse();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Select Files
            </button>
          </div>
        )}
      </div>

      {/* Loaded files list */}
      {files.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Loaded Statements ({files.length})
            </span>
          </div>

          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {files.map((file) => {
              const isPdf = file.fileType === 'pdf';
              const hasWarning = file.status === 'parsed' && Boolean(file.warningMessage);
              const needsMap = file.status === 'needs-mapping';
              const isError = file.status === 'error';

              return (
                <div
                  key={file.id}
                  className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition ${
                    isError
                      ? 'border-rose-200 bg-rose-50/50 dark:border-rose-900/60 dark:bg-rose-950/20'
                      : needsMap
                        ? 'border-amber-300 bg-amber-50/60 dark:border-amber-800/70 dark:bg-amber-950/25'
                        : 'border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                        {isPdf ? (
                          <FileText className="h-4 w-4 text-rose-500" />
                        ) : (
                          <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p
                          className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100"
                          title={file.name}
                        >
                          {file.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="uppercase">{file.fileType}</span>
                          <span>·</span>
                          <span>{formatFileSize(file.size)}</span>
                          {file.status === 'parsed' && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" />
                                {file.transactionCount} txns
                              </span>
                            </>
                          )}
                          {file.parseMethod === 'demo' && (
                            <span className="rounded bg-indigo-100 px-1.5 py-0.2 text-[10px] font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                              Sample
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveFile(file.id)}
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                      title="Remove statement"
                      aria-label={`Remove ${file.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Status messages */}
                  {isError && file.errorMessage && (
                    <p className="flex items-start gap-1.5 text-[11px] text-rose-700 dark:text-rose-300">
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{file.errorMessage}</span>
                    </p>
                  )}
                  {(needsMap || hasWarning) && (file.warningMessage || file.errorMessage) && (
                    <p className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{file.warningMessage ?? file.errorMessage}</span>
                    </p>
                  )}

                  {/* Footer controls: source tag + manual mapper */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <select
                      value={file.source}
                      onChange={(e) =>
                        onChangeFileSource(file.id, e.target.value as AccountSource)
                      }
                      aria-label={`Account source for ${file.name}`}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold outline-none transition focus:ring-2 focus:ring-indigo-500/40 ${SOURCE_BADGE_STYLES[file.source]}`}
                    >
                      {ACCOUNT_SOURCE_ORDER.map((src) => (
                        <option
                          key={src}
                          value={src}
                          className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {ACCOUNT_SOURCE_LABELS[src]}
                        </option>
                      ))}
                    </select>

                    {file.rawTable && (
                      <button
                        type="button"
                        onClick={() => onOpenMapper(file.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                          needsMap
                            ? 'border-amber-400 bg-amber-500 text-white hover:bg-amber-600'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Columns3 className="h-3 w-3" />
                        {needsMap ? 'Map Columns' : 'Remap'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
