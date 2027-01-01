import React from 'react';
import {
  Home,
  PieChart,
  Printer,
  ReceiptText,
  ShieldCheck,
  SlidersHorizontal,
  UploadCloud,
  Users,
  Zap,
} from 'lucide-react';
import type { AppView } from '../types';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  statementCount: number;
  payeeCount: number;
  alertCount: number;
  hasData: boolean;
  onPrintReport: () => void;
}

const NAV_ITEMS: {
  id: AppView;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'payees', label: 'Payees', shortLabel: 'Payees', icon: Users },
  { id: 'linkpay', label: 'Link Pay', shortLabel: 'Pay', icon: Zap },
  { id: 'statements', label: 'Statements', shortLabel: 'Files', icon: UploadCloud },
  { id: 'ledger', label: 'Ledger', shortLabel: 'Ledger', icon: ReceiptText },
  { id: 'analytics', label: 'Analytics', shortLabel: 'Stats', icon: PieChart },
  { id: 'rules', label: 'Rules', shortLabel: 'Rules', icon: SlidersHorizontal },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  statementCount,
  payeeCount,
  alertCount,
  hasData,
  onPrintReport,
}) => {
  return (
    <>
      {/* Desktop Slim 68px Icon Sidebar — all 7 views always visible */}
      <aside
        className="no-print fixed inset-y-0 left-0 z-40 hidden w-[68px] flex-col items-center justify-between border-r border-white/[0.08] bg-[#161321]/90 py-3.5 backdrop-blur-xl md:flex"
        aria-label="Primary navigation"
      >
        <div className="flex flex-col items-center gap-3.5">
          {/* Glowing Hexagonal FinSweep Logo */}
          <button
            type="button"
            onClick={() => onSelectView('home')}
            className="group relative flex h-10 w-10 items-center justify-center focus:outline-none"
            title="FinSweep — Home"
            aria-label="FinSweep Home"
          >
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#a855f7] to-[#6366f1] opacity-40 blur-md transition group-hover:opacity-75" />
            <svg viewBox="0 0 44 44" className="relative h-9 w-9" aria-hidden="true">
              <defs>
                <linearGradient id="fs-hex-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#c084fc" />
                  <stop offset="50%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
              </defs>
              <polygon
                points="22,2 40,12 40,32 22,42 4,32 4,12"
                fill="url(#fs-hex-grad)"
                fillOpacity="0.22"
                stroke="url(#fs-hex-grad)"
                strokeWidth="2"
              />
              <path
                d="M14 17h13M23 13l4 4-4 4M30 27H17M21 23l-4 4 4 4"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* All 7 Vertical Nav Icons */}
          <nav className="flex flex-col items-center gap-1.5">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeView === id;
              const badge =
                id === 'payees' && payeeCount > 0
                  ? payeeCount
                  : id === 'statements' && statementCount > 0
                    ? statementCount
                    : id === 'analytics' && alertCount > 0
                      ? alertCount
                      : 0;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectView(id)}
                  title={label}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  className={`group relative flex h-10 w-10 items-center justify-center rounded-xl transition ${
                    active
                      ? 'border border-purple-500/40 bg-purple-500/20 text-purple-300 shadow-[0_0_20px_-4px_rgba(168,85,247,0.65)]'
                      : 'border border-transparent text-slate-400 hover:bg-white/[0.06] hover:text-slate-100'
                  }`}
                >
                  {active && (
                    <span className="absolute -left-[14px] h-5 w-1 rounded-r-full bg-[#c084fc] shadow-[0_0_10px_#c084fc]" />
                  )}
                  <Icon className="h-[18px] w-[18px]" />
                  {badge > 0 && !active && (
                    <span
                      className={`absolute top-1 right-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full px-0.5 text-[8px] font-bold ${
                        id === 'analytics'
                          ? 'bg-[#fb7185] text-white'
                          : 'bg-[#22d3ee] text-[#13111c]'
                      }`}
                    >
                      {badge > 99 ? '99' : badge}
                    </span>
                  )}
                  {/* Hover Tooltip */}
                  <span className="pointer-events-none absolute left-14 z-50 whitespace-nowrap rounded-lg border border-white/10 bg-[#1e1b29]/95 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-xl backdrop-blur-md transition group-hover:opacity-100">
                    {label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom utility icons */}
        <div className="flex flex-col items-center gap-2">
          {hasData && (
            <button
              type="button"
              onClick={onPrintReport}
              title="Print / Save PDF Report"
              aria-label="Print summary report"
              className="group relative flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/[0.06] hover:text-[#22d3ee]"
            >
              <Printer className="h-[17px] w-[17px]" />
              <span className="pointer-events-none absolute left-14 z-50 whitespace-nowrap rounded-lg border border-white/10 bg-[#1e1b29]/95 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-xl transition group-hover:opacity-100">
                Print PDF Report
              </span>
            </button>
          )}
          <div
            className="group relative flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
            title="100% Local Processing — Your statements never leave your browser."
          >
            <ShieldCheck className="h-[17px] w-[17px]" />
            <span className="pointer-events-none absolute left-14 z-50 w-52 rounded-lg border border-emerald-500/30 bg-[#1e1b29]/95 px-3 py-2 text-[11px] font-medium text-emerald-200 opacity-0 shadow-xl transition group-hover:opacity-100">
              100% Local Processing — Your statements never leave your browser.
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Grid — all 7 icons visible */}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-7 gap-0.5 border-t border-white/[0.08] bg-[#161321]/95 px-1 py-1.5 backdrop-blur-xl md:hidden"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map(({ id, shortLabel, icon: Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectView(id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[9px] font-semibold transition ${
                active
                  ? 'border border-purple-500/40 bg-purple-500/20 text-purple-300'
                  : 'border border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
