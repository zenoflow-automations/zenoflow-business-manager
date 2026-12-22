'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, ArrowLeftRight, LogOut, Calendar, Menu } from 'lucide-react';
import { setAuthToken } from '@/lib/api';

interface HeaderProps {
  onOpenMenu?: () => void;
  onOpenNewTransaction?: () => void;
  onOpenTransfer?: () => void;
}

export function Header({ onOpenMenu, onOpenNewTransaction, onOpenTransfer }: HeaderProps) {
  const router = useRouter();

  const handleLogout = () => {
    setAuthToken(null);
    router.push('/login');
  };

  const currentDate = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
  }).format(new Date());

  return (
    <header className="h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
      {/* Left: Mobile menu + logo / Desktop date pill */}
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMenu && (
          <button
            onClick={onOpenMenu}
            aria-label="Open menu"
            className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <Link href="/" className="lg:hidden flex items-center shrink-0">
          <img
            src="/zenoflow-logo.jpg"
            alt="ZenoFlow"
            className="h-7 w-auto object-contain"
          />
        </Link>

        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200/80">
          <Calendar className="w-3.5 h-3.5 text-[#0066ff]" />
          <span className="font-medium text-slate-700">{currentDate}</span>
          <span className="text-slate-300">•</span>
          <span className="text-[#0052ff] font-bold">FY 2026-27</span>
        </div>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        {onOpenTransfer && (
          <button
            onClick={onOpenTransfer}
            className="hidden sm:flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(10,15,30,0.03)] hover:border-sky-200 transition-all duration-200 active:scale-[0.98]"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#0066ff]" />
            Transfer
          </button>
        )}

        {onOpenNewTransaction && (
          <button
            onClick={onOpenNewTransaction}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-semibold text-white zf-gradient rounded-xl shadow-sm shadow-blue-500/25 hover:opacity-95 transition-all duration-200 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span className="hidden sm:inline">New Transaction</span>
            <span className="sm:hidden">Add</span>
          </button>
        )}

        <div className="hidden sm:block h-5 w-px bg-slate-200 mx-0.5" />

        {/* User avatar & logout */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2 text-left">
            <div className="w-8 h-8 rounded-full bg-sky-50 border border-sky-200 flex items-center justify-center text-xs font-bold text-[#0052ff]">
              RN
            </div>
            <div className="hidden md:block">
              <div className="text-xs font-bold text-slate-800 leading-none">Rudra Naik</div>
              <div className="text-[10px] text-slate-500 font-medium leading-none mt-1">Founder / Admin</div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            title="Log out"
            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
