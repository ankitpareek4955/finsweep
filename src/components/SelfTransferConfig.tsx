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
        <label className="text-xs font-semibold text-[#C7C7CC]">{label}</label>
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
          className="min-w-0 flex-1 rounded-2xl border border-[#26262A] bg-[#0B0B0C] px-3.5 py-2 text-xs text-white outline-none placeholder:text-[#5C5C64] focus:border-[#A3F055]"
        />
        <button
          type="button"
          onClick={commit}
          disabled={!draft.trim()}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-[#0B0B0C] disabled:opacity-40"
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
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${chipColorClass}`}
            >
              <span>{val}</span>
              <button
                type="button"
                onClick={() => onRemove(val)}
                className="rounded-full p-0.5 opacity-70 hover:opacity-100"
                aria-label={`Remove ${val}`}
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {helperText && <p className="mt-1.5 text-[11px] text-[#8E8E93]">{helperText}</p>}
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
    <section className="matte-card overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-6 py-5 text-left transition hover:bg-[#19191C]"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#A3F055] text-[#0B0B0C]">
            <UserCheck className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-lg text-white">
              MY PROFILE / SELF-TRANSFER RULES
            </h2>
            <p className="text-xs text-[#8E8E93]">
              Name, phone, UPI IDs, keywords &amp; ±{profile.mirrorWindowDays}-day cross-statement
              mirror matching
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#FF9F2E] px-3 py-0.5 text-[11px] font-bold text-[#0B0B0C]">
            {stats.excludedCount} flagged
          </span>
          {isOpen ? (
            <ChevronUp className="h-4 w-4 text-[#8E8E93]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#8E8E93]" />
          )}
        </div>
      </button>

      {isOpen && (
        <div className="border-t border-[#222226] px-6 py-5">
          <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-[#222226] bg-[#0B0B0C] px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-[#A3F055]" />
              Active matches:
            </span>
            <span className="text-[#8E8E93]">
              <strong className="font-money text-white">{stats.keywordMatchCount}</strong>{' '}
              profile / keyword
            </span>
            <span className="text-[#8E8E93]">
              <strong className="font-money text-white">{stats.mirrorPairCount}</strong> mirror
              pair{stats.mirrorPairCount === 1 ? '' : 's'} (±{profile.mirrorWindowDays}d)
            </span>
            {stats.manualOverrideCount > 0 && (
              <span className="text-[#8E8E93]">
                <strong className="font-money text-white">{stats.manualOverrideCount}</strong>{' '}
                manual override{stats.manualOverrideCount === 1 ? '' : 's'}
              </span>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-1.5 block text-xs font-semibold text-[#C7C7CC]"
                >
                  Your Name (or comma-separated aliases)
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={profile.name}
                  onChange={(e) => onChangeProfile({ ...profile, name: e.target.value })}
                  placeholder="e.g. Aarav Sharma"
                  className="w-full rounded-2xl border border-[#26262A] bg-[#0B0B0C] px-3.5 py-2 text-xs text-white outline-none placeholder:text-[#5C5C64] focus:border-[#A3F055]"
                />
              </div>

              <ChipEditor
                label="Phone Number(s)"
                placeholder="e.g. 9876543210"
                values={profile.phones}
                onAdd={(val) => onChangeProfile({ ...profile, phones: [...profile.phones, val] })}
                onRemove={(val) =>
                  onChangeProfile({
                    ...profile,
                    phones: profile.phones.filter((p) => p !== val),
                  })
                }
                chipColorClass="border-[#A3F055]/35 bg-[#A3F055]/12 text-[#A3F055]"
                helperText="Matches 10-digit numbers with or without +91 / 0 prefix."
              />

              <div>
                <label
                  htmlFor="mirror-window"
                  className="mb-1.5 block text-xs font-semibold text-[#C7C7CC]"
                >
                  Cross-Statement Mirror Window
                </label>
                <select
                  id="mirror-window"
                  value={profile.mirrorWindowDays}
                  onChange={(e) =>
                    onChangeProfile({ ...profile, mirrorWindowDays: Number(e.target.value) })
                  }
                  className="rounded-full border border-[#26262A] bg-[#0B0B0C] px-4 py-2 text-xs font-semibold text-white outline-none focus:border-[#A3F055]"
                >
                  <option value={0}>Same day (±0 days)</option>
                  <option value={1}>±1 day</option>
                  <option value={2}>±2 days (Recommended)</option>
                  <option value={3}>±3 days</option>
                  <option value={5}>±5 days</option>
                </select>
              </div>
            </div>

            <div className="space-y-4">
              <ChipEditor
                label="Own UPI ID(s)"
                placeholder="e.g. aarav@ybl, name@okhdfcbank"
                values={profile.upiIds}
                onAdd={(val) => onChangeProfile({ ...profile, upiIds: [...profile.upiIds, val] })}
                onRemove={(val) =>
                  onChangeProfile({
                    ...profile,
                    upiIds: profile.upiIds.filter((u) => u !== val),
                  })
                }
                chipColorClass="border-white/25 bg-white/10 text-white"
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
                chipColorClass="border-[#FF9F2E]/35 bg-[#FF9F2E]/12 text-[#FF9F2E]"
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
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A3F055] hover:underline"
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
