'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { TransactionModal } from '../modals/TransactionModal';
import { TransferModal } from '../modals/TransferModal';
import { getAuthToken } from '@/lib/api';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === '/login';

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isTxnModalOpen, setIsTxnModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  useEffect(() => {
    if (isLoginPage) {
      setIsAuthChecked(true);
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setIsAuthChecked(false);
      router.replace('/login');
    } else {
      setIsAuthChecked(true);
    }
  }, [isLoginPage, pathname, router]);

  if (isLoginPage) {
    return <main className="min-h-screen bg-[#f4f7fb]">{children}</main>;
  }

  if (!isAuthChecked) {
    return (
      <div className="min-h-screen bg-[#f4f7fb] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#0066ff] animate-spin" />
      </div>
    );
  }

  const handleRefresh = () => {
    window.dispatchEvent(new Event('zenoflow:refresh'));
  };

  return (
    <div className="flex min-h-screen bg-[#f4f7fb] text-slate-900 overflow-x-hidden">
      <Sidebar isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <Header
          onOpenMenu={() => setIsMobileMenuOpen(true)}
          onOpenNewTransaction={() => setIsTxnModalOpen(true)}
          onOpenTransfer={() => setIsTransferModalOpen(true)}
        />
        <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>

      <TransactionModal
        isOpen={isTxnModalOpen}
        onClose={() => setIsTxnModalOpen(false)}
        onSuccess={handleRefresh}
      />

      <TransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        onSuccess={handleRefresh}
      />
    </div>
  );
}
