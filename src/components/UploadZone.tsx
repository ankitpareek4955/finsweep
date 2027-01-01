import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Columns3,
  FileSpreadsheet,
  FileText,
  Loader2,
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
  bank: 'bg-[#A3F055]/12 text-[#A3F055] border-[#A3F055]/30',
  phonepe: 'bg-[#FF9F2E]/12 text-[#FF9F2E] border-[#FF9F2E]/30',
  slice: 'bg-white/10 text-white border-white/25',
  other: 'bg-[#222226] text-[#C7C7CC] border-[#323238]',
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
    <section className="matte-card p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg text-white">STATEMENT IMPORT</h2>
          <p className="text-xs text-[#8E8E93]">
            Drop CSV, XLSX, XLS, or text-based PDF statements from Indian Banks, PhonePe, or
            Slice. 100% local processing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-[#8E8E93]">
            Tag as:
          </span>
          <button
            type="button"
            onClick={() => setUploadTag('auto')}
            className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
              uploadTag === 'auto'
                ? 'border-white bg-white text-[#0B0B0C]'
                : 'border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] hover:text-white'
            }`}
          >
            Auto-Detect
          </button>
          {ACCOUNT_SOURCE_ORDER.map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setUploadTag(src)}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                uploadTag === src
                  ? 'border-white bg-white text-[#0B0B0C]'
                  : 'border-[#26262A] bg-[#1A1A1D] text-[#8E8E93] hover:text-white'
              }`}
            >
              {ACCOUNT_SOURCE_LABELS[src]}
            </button>
          ))}
        </div>
      </div>

      {/* Dropzone */}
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
        className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-4 text-center transition ${
          files.length > 0 ? 'py-8' : 'py-12'
        } ${
          isDragging
            ? 'border-[#A3F055] bg-[#A3F055]/[0.06]'
            : 'border-[#2C2C32] bg-[#0B0B0C] hover:border-[#A3F055]/60'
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

        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#A3F055] text-[#0B0B0C]">
          {isParsing ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <UploadCloud className="h-5 w-5" />
          )}
        </div>

        <p className="text-sm font-bold text-white">
          {isParsing
            ? 'Parsing statements locally…'
            : isDragging
              ? 'Release to parse statements'
              : 'Drag & drop statements here, or click to browse'}
        </p>
        <p className="mt-1 text-xs text-[#8E8E93]">
          CSV, XLSX, XLS, PDF · HDFC, ICICI, SBI, Axis, Kotak, PhonePe, Slice
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerBrowse();
            }}
            className="rounded-full bg-white px-5 py-2 text-xs font-bold text-[#0B0B0C] transition hover:bg-[#A3F055]"
          >
            Select Files
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onLoadSampleData();
            }}
            className="rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-5 py-2 text-xs font-semibold text-white transition hover:border-[#FF9F2E] hover:text-[#FF9F2E]"
          >
            Try Demo Desk
          </button>
        </div>
      </div>

      {/* Loaded Files */}
      {files.length > 0 && (
        <div className="mt-5 space-y-2.5">
          <p className="font-display text-xs tracking-wider text-[#8E8E93]">
            LOADED STATEMENTS ({files.length})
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
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 ${
                    isError
                      ? 'border-[#FF9F2E]/50 bg-[#FF9F2E]/[0.08]'
                      : needsMap
                        ? 'border-[#FF9F2E]/40 bg-[#FF9F2E]/[0.05]'
                        : 'border-[#222226] bg-[#0B0B0C]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1A1A1D]">
                        {isPdf ? (
                          <FileText className="h-4 w-4 text-[#FF9F2E]" />
                        ) : (
                          <FileSpreadsheet className="h-4 w-4 text-[#A3F055]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-white" title={file.name}>
                          {file.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#8E8E93]">
                          <span className="uppercase">{file.fileType}</span>
                          <span>·</span>
                          <span>{formatFileSize(file.size)}</span>
                          {file.status === 'parsed' && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-[#A3F055]">
                                <CheckCircle2 className="h-3 w-3" />
                                {file.transactionCount} txns
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveFile(file.id)}
                      className="rounded-full p-1.5 text-[#8E8E93] hover:bg-[#1E1E22] hover:text-[#FF9F2E]"
                      title="Remove statement"
                      aria-label={`Remove ${file.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {isError && file.errorMessage && (
                    <p className="flex items-start gap-1.5 text-[11px] text-[#FF9F2E]">
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{file.errorMessage}</span>
                    </p>
                  )}
                  {(needsMap || hasWarning) && (file.warningMessage || file.errorMessage) && (
                    <p className="flex items-start gap-1.5 text-[11px] text-[#FFB866]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{file.warningMessage ?? file.errorMessage}</span>
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={file.source}
                      onChange={(e) =>
                        onChangeFileSource(file.id, e.target.value as AccountSource)
                      }
                      aria-label={`Account source for ${file.name}`}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold outline-none ${SOURCE_BADGE_STYLES[file.source]}`}
                    >
                      {ACCOUNT_SOURCE_ORDER.map((src) => (
                        <option key={src} value={src} className="bg-[#141416] text-white">
                          {ACCOUNT_SOURCE_LABELS[src]}
                        </option>
                      ))}
                    </select>

                    {file.rawTable && (
                      <button
                        type="button"
                        onClick={() => onOpenMapper(file.id)}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          needsMap
                            ? 'bg-[#FF9F2E] text-[#0B0B0C]'
                            : 'border border-[#2C2C32] bg-[#1A1A1D] text-white hover:border-white'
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
