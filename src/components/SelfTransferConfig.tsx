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
        <label className="text-xs font-semibold text-slate-200">{label}</label>
        {headerAction}
      </div>

      <div className="flex gap-2">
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
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white outline-none transition placeholder:text-slate-500 focus:border-[#a855f7]/70 focus:bg-white/[0.07]"
        />
        <button
          type="button"
          onClick={commit}
          disabled={!draft.trim()}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-white/[0.07] px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/[0.12] disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {values.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {values.map((val) => (
            <span
              key={val}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${chipColorClass}`}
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

      {helperText && <p className="mt-1.5 text-[11px] text-slate-500">{helperText}</p>}
    </div>
  );
};

export const SelfTransferConfig: React.FC<SelfTransferConfigProps> = ({
  profile,
  stats,
  onChangeProfile,
  defaultOpen = true,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className="glass-card rounded-2xl">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-white/[0.02]"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#a855f7]/30 to-[#6366f1]/30 text-[#c084fc]">
            <UserCheck className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              My Profile / Self-Transfer Rules
            </h2>
            <p className="text-xs text-slate-400">
              Auto-flag internal moves using your name, phone, UPI IDs, keywords, and ±
              {profile.mirrorWindowDays}-day cross-statement mirrors
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-violet-500/30 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-200">
            {stats.excludedCount} flagged
          </span>
          <span className="hidden rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-slate-300 sm:inline-flex">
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
        <div className="border-t border-white/[0.07] px-5 py-5">
          <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-white/[0.07] bg-black/25 px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-[#c084fc]" />
              Active matches:
            </span>
            <span className="text-slate-400">
              <strong className="font-money text-white">{stats.keywordMatchCount}</strong>{' '}
              profile / keyword
            </span>
            <span className="text-slate-400">
              <strong className="font-money text-white">{stats.mirrorPairCount}</strong>{' '}
              mirror pair{stats.mirrorPairCount === 1 ? '' : 's'} (±
              {profile.mirrorWindowDays}d)
            </span>
            {stats.manualOverrideCount > 0 && (
              <span className="text-slate-400">
                <strong className="font-money text-white">
                  {stats.manualOverrideCount}
                </strong>{' '}
                manual override{stats.manualOverrideCount === 1 ? '' : 's'}
              </span>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-200"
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
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white outline-none transition placeholder:text-slate-500 focus:border-[#a855f7]/70 focus:bg-white/[0.07]"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">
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
                chipColorClass="border-cyan-500/30 bg-cyan-500/15 text-cyan-200"
                helperText="Matches 10-digit numbers with or without +91 / 0 prefix."
              />

              <div>
                <label
                  htmlFor="mirror-window"
                  className="mb-1.5 block text-xs font-semibold text-slate-200"
                >
                  Cross-Statement Mirror Window
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    id="mirror-window"
                    value={profile.mirrorWindowDays}
                    onChange={(e) =>
                      onChangeProfile({
                        ...profile,
                        mirrorWindowDays: Number(e.target.value),
                      })
                    }
                    className="rounded-xl border border-white/10 bg-[#171422] px-3 py-2 text-xs font-medium text-white outline-none focus:border-[#a855f7]"
                  >
                    <option value={0}>Same day (±0 days)</option>
                    <option value={1}>±1 day</option>
                    <option value={2}>±2 days (Recommended)</option>
                    <option value={3}>±3 days</option>
                    <option value={5}>±5 days</option>
                  </select>
                  <span className="text-[11px] text-slate-400">
                    Matches exact ₹ debit in Statement A with ₹ credit in Statement B
                  </span>
                </div>
              </div>
            </div>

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
                chipColorClass="border-emerald-500/30 bg-emerald-500/15 text-emerald-200"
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
                chipColorClass="border-violet-500/35 bg-violet-500/20 text-violet-200"
                helperText="Every change re-evaluates all loaded transactions instantly."
                headerAction={
                  <button
                    type="button"
                    onClick={() =>
                      onChangeProfile({
                        ...profile,
                        keywords: [...DEFAULT_SELF_TRANSFER_KEYWORDS],
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#c084fc] hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset defaults
                  </button>
                }
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
