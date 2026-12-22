'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Landmark,
  Receipt,
  Briefcase,
  Users,
  PieChart,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Transactions', href: '/transactions', icon: ArrowLeftRight },
  { name: 'Accounts & Cash', href: '/accounts', icon: Landmark },
  { name: 'Invoices', href: '/invoices', icon: Receipt },
  { name: 'Projects', href: '/projects', icon: Briefcase },
  { name: 'Clients', href: '/clients', icon: Users },
  { name: 'Reports', href: '/reports', icon: PieChart },
  { name: 'Activities', href: '/audit', icon: ShieldAlert },
  { name: 'Deleted Bin', href: '/bin', icon: Trash2 },
];

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();

  const renderContent = () => (
    <div className="flex flex-col justify-between h-full">
      <div>
        {/* Brand header with official ZenoFlow logo */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100">
          <Link href="/" onClick={onClose} className="flex items-center group">
            <img
              src="/zenoflow-logo.jpg"
              alt="ZenoFlow"
              className="h-9 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
            />
          </Link>
          {onClose && (
            <button
              onClick={onClose}
              aria-label="Close menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation links */}
        <nav className="p-3.5 space-y-1">
          {navigation.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={onClose}
                className={cn(
                  'group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200',
                  isActive
                    ? 'bg-sky-50/90 text-[#0052ff] shadow-[0_1px_2px_rgba(0,82,255,0.06)] border border-sky-100'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
                )}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full zf-gradient" />
                )}
                <Icon
                  className={cn(
                    'w-[18px] h-[18px] transition-colors duration-200 shrink-0',
                    isActive ? 'text-[#0066ff]' : 'text-slate-400 group-hover:text-slate-700'
                  )}
                />
                <span className="truncate">{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer status card */}
      <div className="p-4 border-t border-slate-100">
        <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 flex items-center gap-3">
          <div className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0066ff]" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800 truncate">ZenoFlow Engine</div>
            <div className="text-[11px] text-slate-500 font-medium truncate">Synced • Live Ledger</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex w-64 border-r border-slate-200/80 bg-white flex-col h-screen fixed inset-y-0 left-0 z-40 shrink-0">
        {renderContent()}
      </aside>

      {/* Mobile Slide-in Drawer */}
      <div
        className={cn(
          'fixed inset-0 z-50 lg:hidden transition-opacity duration-300',
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
      >
        {/* Backdrop */}
        <div
          onClick={onClose}
          className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        />
        {/* Drawer panel */}
        <aside
          className={cn(
            'absolute inset-y-0 left-0 w-72 max-w-[82vw] bg-white shadow-2xl transition-transform duration-300 ease-out',
            isOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          {renderContent()}
        </aside>
      </div>
    </>
  );
}
