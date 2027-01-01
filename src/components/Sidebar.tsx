import React from 'react';
import {
  Home,
  PieChart,
  Plus,
  ReceiptText,
  SlidersHorizontal,
  UploadCloud,
  Users,
  Zap,
} from 'lucide-react';
import type { AppView } from '../types';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onQuickAdd: () => void;
  statementCount: number;
  payeeCount: number;
  alertCount: number;
}

const NAV_ITEMS: {
  id: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'payees', label: 'Payees', icon: Users },
  { id: 'linkpay', label: 'Link Pay', icon: Zap },
  { id: 'statements', label: 'Statements', icon: UploadCloud },
  { id: 'ledger', label: 'Ledger', icon: ReceiptText },
  { id: 'analytics', label: 'Analytics', icon: PieChart },
  { id: 'rules', label: 'Rules', icon: SlidersHorizontal },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  onQuickAdd,
  statementCount,
  payeeCount,
  alertCount,
}) => {
  return (
    <aside
      className="no-print fixed inset-y-0 left-0 z-40 hidden w-[72px] flex-col items-center justify-between border-r border-[#1E1E22] bg-[#0B0B0C] py-5 md:flex"
      aria-label="Primary navigation"
    >
      <div className="flex flex-col items-center gap-2.5 pt-14">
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
              className={`group relative flex h-11 w-11 items-center justify-center rounded-full transition ${
                active
                  ? 'bg-[#A3F055] text-[#0B0B0C]'
                  : 'border border-[#26262A] bg-[#18181B] text-[#8E8E93] hover:border-[#3A3A42] hover:text-white'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
              {badge > 0 && !active && (
                <span
                  className={`font-money absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[8px] font-bold text-[#0B0B0C] ${
                    id === 'analytics' ? 'bg-[#FF9F2E]' : 'bg-white'
                  }`}
                >
                  {badge > 99 ? '99' : badge}
                </span>
              )}

              <span className="pointer-events-none absolute left-14 z-50 whitespace-nowrap rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-3 py-1 text-[11px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
                {label}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onQuickAdd}
        title="Link Payment / Quick Add"
        aria-label="Quick add payment"
        className="group relative flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#0B0B0C] transition hover:bg-[#A3F055]"
      >
        <Plus className="h-5 w-5 stroke-[2.5]" />
        <span className="pointer-events-none absolute left-14 z-50 whitespace-nowrap rounded-full border border-[#2C2C32] bg-[#1A1A1D] px-3 py-1 text-[11px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
          Quick Add Payment
        </span>
      </button>
    </aside>
  );
};
