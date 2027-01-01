import React from 'react';
import {
  BarChart3,
  FileUp,
  Home,
  ListOrdered,
  Printer,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type { AppView } from '../types';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  statementCount: number;
  alertCount: number;
  hasData: boolean;
  onPrintReport: () => void;
}

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'statements', label: 'Statements', icon: FileUp },
  { id: 'ledger', label: 'Ledger', icon: ListOrdered },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'rules', label: 'Rules', icon: SlidersHorizontal },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  statementCount,
  alertCount,
  hasData,
  onPrintReport,
}) => {
  return (
    <>
      {/* Desktop Slim 64px Icon Sidebar */}
      <aside
        className="no-print fixed inset-y-0 left-0 z-40 hidden w-16 flex-col items-center justify-between border-r border-white/[0.08] bg-[#161321]/85 py-5 backdrop-blur-xl md:flex"
        aria-label="Primary navigation"
      >
        <div className="flex flex-col items-center gap-6">
          {/* Glowing Hexagonal FinSweep Logo */}
          <button
            type="button"
            onClick={() => onSelectView('home')}
            className="group relative flex h-11 w-11 items-center justify-center focus:outline-none"
            title="FinSweep — Home"
            aria-label="FinSweep Home"
          >
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#a855f7] to-[#6366f1] opacity-40 blur-md transition group-hover:opacity-70" />
            <svg viewBox="0 0 44 44" className="relative h-10 w-10" aria-hidden="true">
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

          {/* Vertical Nav Icons */}
          <nav className="flex flex-col items-center gap-2.5">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeView === id;
              const badge =
                id === 'statements' && statementCount > 0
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
                  className={`group relative flex h-11 w-11 items-center justify-center rounded-2xl transition ${
                    active
                      ? 'glow-violet bg-gradient-to-br from-[#a855f7] to-[#6366f1] text-white'
                      : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100'
                  }`}
                >
                  {active && (
                    <span className="absolute -left-2.5 h-6 w-1 rounded-r-full bg-[#c084fc] shadow-[0_0_12px_#c084fc]" />
                  )}
                  <Icon className="h-[19px] w-[19px]" />
                  {badge > 0 && !active && (
                    <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#22d3ee] px-1 text-[9px] font-bold text-[#13111c]">
                      {badge > 9 ? '9+' : badge}
                    </span>
                  )}
                  {/* Crisp Hover Tooltip */}
                  <span className="pointer-events-none absolute left-14 z-50 whitespace-nowrap rounded-lg border border-white/10 bg-[#1e1b29]/95 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-xl backdrop-blur-md transition group-hover:opacity-100">
                    {label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom utility icons */}
        <div className="flex flex-col items-center gap-2.5">
          {hasData && (
            <button
              type="button"
              onClick={onPrintReport}
              title="Print / Save PDF Report"
              aria-label="Print summary report"
              className="group relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/[0.06] hover:text-[#22d3ee]"
            >
              <Printer className="h-[18px] w-[18px]" />
              <span className="pointer-events-none absolute left-14 z-50 whitespace-nowrap rounded-lg border border-white/10 bg-[#1e1b29]/95 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-xl transition group-hover:opacity-100">
                Print PDF Report
              </span>
            </button>
          )}
          <div
            className="group relative flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
            title="100% Local Processing — Your statements never leave your browser."
          >
            <ShieldCheck className="h-[18px] w-[18px]" />
            <span className="pointer-events-none absolute left-14 z-50 w-52 rounded-lg border border-emerald-500/30 bg-[#1e1b29]/95 px-3 py-2 text-[11px] font-medium text-emerald-200 opacity-0 shadow-xl transition group-hover:opacity-100">
              100% Local Processing — Your statements never leave your browser.
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Glass Tab Bar */}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-white/[0.08] bg-[#161321]/92 px-2 py-2 backdrop-blur-xl md:hidden"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectView(id)}
              className={`relative flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-semibold transition ${
                active
                  ? 'bg-gradient-to-br from-[#a855f7]/25 to-[#6366f1]/25 text-[#c084fc]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
