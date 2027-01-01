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
  bank: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  phonepe: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  slice: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  other: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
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

  const triggerBrowse = () => inputRef.current?.click();

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    onFilesSelected(Array.from(fileList), uploadTag === 'auto' ? undefined : uploadTag);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <section className="glass-card rounded-2xl p-5 sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">Statement Import</h2>
          <p className="text-xs text-slate-400">
            Drop multiple CSV, XLSX, XLS, or text-based PDF statements from Indian Banks,
            PhonePe, or Slice. Parsed 100% locally.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Tag as:
          </span>
          <button
            type="button"
            onClick={() => setUploadTag('auto')}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
              uploadTag === 'auto'
                ? 'border-[#c084fc]/60 bg-[#a855f7]/25 text-white'
                : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
            }`}
          >
            Auto-Detect
          </button>
          {ACCOUNT_SOURCE_ORDER.map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setUploadTag(src)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                uploadTag === src
                  ? 'border-[#c084fc]/60 bg-[#a855f7]/25 text-white'
                  : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
              }`}
            >
              {ACCOUNT_SOURCE_LABELS[src]}
            </button>
          ))}
        </div>
      </div>

      {/* Glassmorphic Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={triggerBrowse}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerBrowse();
          }
        }}
        className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 text-center transition ${
          files.length > 0 ? 'py-7' : 'py-12'
        } ${
          isDragging
            ? 'border-[#c084fc] bg-[#a855f7]/15 shadow-[inset_0_0_40px_rgba(168,85,247,0.2)]'
            : 'border-white/15 bg-white/[0.025] hover:border-[#a855f7]/60 hover:bg-[#a855f7]/[0.07]'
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

        <div className="glow-violet mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#a855f7] to-[#6366f1] text-white transition group-hover:scale-105">
          {isParsing ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <UploadCloud className="h-5 w-5" />
          )}
        </div>

        <p className="text-sm font-semibold text-white">
          {isParsing
            ? 'Parsing statements locally in your browser…'
            : isDragging
              ? 'Release to sweep your statements'
              : 'Drag & drop statements here, or click to browse'}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          CSV, XLSX, XLS, PDF · HDFC, ICICI, SBI, Axis, Kotak, PhonePe, Slice &amp; more
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerBrowse();
            }}
            className="rounded-full bg-white px-4 py-2 text-xs font-bold text-[#3b0764] shadow-lg transition hover:bg-indigo-50"
          >
            Select Files
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onLoadSampleData();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white transition hover:border-[#c084fc]/60 hover:bg-white/[0.1]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#c084fc]" />
            Try Demo Desk
          </button>
        </div>
      </div>

      {/* Loaded Files Grid */}
      {files.length > 0 && (
        <div className="mt-5 space-y-2.5">
          <p className="text-xs font-semibold text-slate-300">
            Loaded Statements ({files.length})
          </p>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {files.map((file) => {
              const isPdf = file.fileType === 'pdf';
              const needsMap = file.status === 'needs-mapping';
              const isError = file.status === 'error';
              const hasWarning = file.status === 'parsed' && Boolean(file.warningMessage);

              return (
                <div
                  key={file.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 transition ${
                    isError
                      ? 'border-rose-500/35 bg-rose-500/10'
                      : needsMap
                        ? 'border-amber-500/40 bg-amber-500/10'
                        : 'border-white/[0.08] bg-white/[0.03] hover:border-white/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05]">
                        {isPdf ? (
                          <FileText className="h-4 w-4 text-rose-400" />
                        ) : (
                          <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p
                          className="truncate text-xs font-semibold text-white"
                          title={file.name}
                        >
                          {file.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                          <span className="uppercase">{file.fileType}</span>
                          <span>·</span>
                          <span>{formatFileSize(file.size)}</span>
                          {file.status === 'parsed' && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                {file.transactionCount} txns
                              </span>
                            </>
                          )}
                          {file.parseMethod === 'demo' && (
                            <span className="rounded bg-[#a855f7]/25 px-1.5 py-0.2 text-[10px] font-semibold text-[#e9d5ff]">
                              Sample
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveFile(file.id)}
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-300"
                      title="Remove statement"
                      aria-label={`Remove ${file.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {isError && file.errorMessage && (
                    <p className="flex items-start gap-1.5 text-[11px] text-rose-300">
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{file.errorMessage}</span>
                    </p>
                  )}
                  {(needsMap || hasWarning) && (file.warningMessage || file.errorMessage) && (
                    <p className="flex items-start gap-1.5 text-[11px] text-amber-300">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{file.warningMessage ?? file.errorMessage}</span>
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <select
                      value={file.source}
                      onChange={(e) =>
                        onChangeFileSource(file.id, e.target.value as AccountSource)
                      }
                      aria-label={`Account source for ${file.name}`}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold outline-none ${SOURCE_BADGE_STYLES[file.source]}`}
                    >
                      {ACCOUNT_SOURCE_ORDER.map((src) => (
                        <option key={src} value={src} className="bg-[#1b1826] text-white">
                          {ACCOUNT_SOURCE_LABELS[src]}
                        </option>
                      ))}
                    </select>

                    {file.rawTable && (
                      <button
                        type="button"
                        onClick={() => onOpenMapper(file.id)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                          needsMap
                            ? 'border-amber-400/60 bg-amber-500/25 text-amber-200 hover:bg-amber-500/40'
                            : 'border-white/10 bg-white/[0.05] text-slate-300 hover:bg-white/[0.1] hover:text-white'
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
