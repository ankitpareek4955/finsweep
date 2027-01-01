import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import type { DashboardKPIStats, SelfTransferProfile } from '../types';
import { DEFAULT_SELF_TRANSFER_KEYWORDS } from '../utils/deduplicator';

interface SelfTransferConfigProps {
  profile: SelfTransferProfile;
  stats: DashboardKPIStats;
  onChangeProfile: (next: SelfTransferProfile) => void;
  defaultOpen?: boolean;
}

interface ChipEditorProps {
  label: string;
  placeholder: string;
  values: string[];
  onAdd: (val: string) => void;
  onRemove: (val: string) => void;
  chipColorClass: string;
  helperText?: string;
  headerAction?: React.ReactNode;
}

const ChipEditor: React.FC<ChipEditorProps> = ({
  label,
  placeholder,
  values,
  onAdd,
  onRemove,
  chipColorClass,
  helperText,
  headerAction,
}) => {
  const [draft, setDraft] = useState('');

  const commit = () => {
    const items = draft
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const item of items) {
      if (!values.some((v) => v.toLowerCase() === item.toLowerCase())) {
        onAdd(item);
      }
    }
    setDraft('');
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {label}
        </label>
        {headerAction}
      </div>

      <div className="flex gap-1.5">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            }
          }}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        <button
          type="button"
          onClick={commit}
          disabled={!draft.trim()}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {values.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {values.map((val) => (
            <span
              key={val}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${chipColorClass}`}
            >
              <span>{val}</span>
              <button
                type="button"
                onClick={() => onRemove(val)}
                className="rounded-full p-0.5 opacity-70 transition hover:opacity-100"
                aria-label={`Remove ${val}`}
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {helperText && (
        <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">{helperText}</p>
      )}
    </div>
  );
};

export const SelfTransferConfig: React.FC<SelfTransferConfigProps> = ({
  profile,
  stats,
  onChangeProfile,
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50/70 sm:px-5 dark:hover:bg-slate-800/30"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
            <UserCheck className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              My Profile / Self-Transfer Rules
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Auto-flag internal moves using your name, phone, UPI IDs, keywords, and ±
              {profile.mirrorWindowDays}-day cross-statement mirrors
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:border-violet-800/60 dark:bg-violet-950/50 dark:text-violet-300">
            {stats.excludedCount} flagged
          </span>
          <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {profile.keywords.length} keywords · {stats.mirrorPairCount} mirror pairs
          </span>
          <span className="rounded-lg p-1 text-slate-400">
            {isOpen ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </div>
      </button>

      {isOpen && (
        <div className="border-t border-slate-200/80 px-4 py-4 sm:px-5 dark:border-slate-800">
          {/* Diagnostics bar */}
          <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200/70 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/40">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
              <ShieldCheck className="h-3.5 w-3.5 text-violet-500" />
              Active matches in range:
            </span>
            <span className="text-slate-600 dark:text-slate-400">
              <strong className="font-money text-slate-900 dark:text-slate-100">
                {stats.keywordMatchCount}
              </strong>{' '}
              profile / keyword
            </span>
            <span className="text-slate-600 dark:text-slate-400">
              <strong className="font-money text-slate-900 dark:text-slate-100">
                {stats.mirrorPairCount}
              </strong>{' '}
              mirror pair{stats.mirrorPairCount === 1 ? '' : 's'} (±{profile.mirrorWindowDays}d)
            </span>
            {stats.manualOverrideCount > 0 && (
              <span className="text-slate-600 dark:text-slate-400">
                <strong className="font-money text-slate-900 dark:text-slate-100">
                  {stats.manualOverrideCount}
                </strong>{' '}
                manual override{stats.manualOverrideCount === 1 ? '' : 's'}
              </span>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Name & Mirror Window */}
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Your Name (or comma-separated aliases)
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={profile.name}
                  onChange={(e) =>
                    onChangeProfile({ ...profile, name: e.target.value })
                  }
                  placeholder="e.g. Aarav Sharma"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                  Flags narrations containing your name (e.g., &ldquo;UPI/SELF/AARAV SHARMA&rdquo;).
                </p>
              </div>

              <ChipEditor
                label="Phone Number(s)"
                placeholder="e.g. 9876543210"
                values={profile.phones}
                onAdd={(val) =>
                  onChangeProfile({ ...profile, phones: [...profile.phones, val] })
                }
                onRemove={(val) =>
                  onChangeProfile({
                    ...profile,
                    phones: profile.phones.filter((p) => p !== val),
                  })
                }
                chipColorClass="border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300"
                helperText="Matches 10-digit numbers with or without +91 / 0 prefix."
              />

              <div>
                <label
                  htmlFor="mirror-window"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cross-Statement Mirror Window
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="mirror-window"
                    value={profile.mirrorWindowDays}
                    onChange={(e) =>
                      onChangeProfile({
                        ...profile,
                        mirrorWindowDays: Number(e.target.value),
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value={0}>Same day (±0 days)</option>
                    <option value={1}>±1 day</option>
                    <option value={2}>±2 days (Recommended)</option>
                    <option value={3}>±3 days</option>
                    <option value={5}>±5 days</option>
                  </select>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Matches exact ₹ debit in Statement A with ₹ credit in Statement B
                  </span>
                </div>
              </div>
            </div>

            {/* UPI IDs & Keywords */}
            <div className="space-y-4">
              <ChipEditor
                label="Own UPI ID(s)"
                placeholder="e.g. aarav@ybl, name@okhdfcbank"
                values={profile.upiIds}
                onAdd={(val) =>
                  onChangeProfile({ ...profile, upiIds: [...profile.upiIds, val] })
                }
                onRemove={(val) =>
                  onChangeProfile({
                    ...profile,
                    upiIds: profile.upiIds.filter((u) => u !== val),
                  })
                }
                chipColorClass="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
              />

              <ChipEditor
                label="Wallet & Transfer Keywords"
                placeholder="e.g. paytm wallet, cred payment"
                values={profile.keywords}
                onAdd={(val) =>
                  onChangeProfile({ ...profile, keywords: [...profile.keywords, val] })
                }
                onRemove={(val) =>
                  onChangeProfile({
                    ...profile,
                    keywords: profile.keywords.filter((k) => k !== val),
                  })
                }
                chipColorClass="border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800/60 dark:bg-violet-950/50 dark:text-violet-300"
                helperText="Changes re-evaluate every transaction instantly."
                headerAction={
                  <button
                    type="button"
                    onClick={() =>
                      onChangeProfile({
                        ...profile,
                        keywords: [...DEFAULT_SELF_TRANSFER_KEYWORDS],
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset defaults
                  </button>
                }
              />
            </div>
          </div>

          <p className="mt-4 text-[11px] text-slate-400 dark:text-slate-500">
            Rules are saved only in this browser&apos;s local storage so you don&apos;t have to re-enter them.
          </p>
        </div>
      )}
    </section>
  );
};
