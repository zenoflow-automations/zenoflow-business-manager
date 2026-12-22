'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { TransactionModal } from '../modals/TransactionModal';
import { TransferModal } from '../modals/TransferModal';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === '/login';

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isTxnModalOpen, setIsTxnModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  if (isLoginPage) {
    return <main className="min-h-screen bg-[#f4f7fb]">{children}</main>;
  }

  const handleRefresh = () => {
    window.dispatchEvent(new Event('zenoflow:refresh'));
  };

  return (
    <div className="flex min-h-screen bg-[#f4f7fb] text-slate-900 overflow-x-hidden">
      <Sidebar isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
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
