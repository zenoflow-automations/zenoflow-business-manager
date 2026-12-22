'use client';

import React, { useState, useEffect } from 'react';
import { Landmark, Wallet, CreditCard, ArrowLeftRight, Plus, Loader2, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { formatINR, formatDate, rupeesToPaise } from '@/lib/utils';
import { Account } from '@/types';
import { TransferModal } from '@/components/modals/TransferModal';

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Form states for new account
  const [name, setName] = useState('');
  const [type, setType] = useState<'bank' | 'cash' | 'upi' | 'payment_gateway'>('bank');
  const [openingBalanceRupees, setOpeningBalanceRupees] = useState('');
  const [openingBalanceDate, setOpeningBalanceDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleDeleteAccount = async (account: Account) => {
    if (!confirm(`Move "${account.name}" to Deleted Bin? You can recover it within 7 days.`)) return;
    try {
      await api.moveToTrash('account', account._id, account.name);
      setAccounts((prev) => prev.filter((a) => a._id !== account._id));
      window.dispatchEvent(new Event('zenoflow:refresh'));
    } catch (err: any) {
      alert(err.message || 'Failed to delete account');
    }
  };

  const fetchAccounts = async () => {
    setIsLoading(true);
    try {
      const res = await api.getAccounts();
      setAccounts(res.accounts || []);
    } catch (err) {
      console.error('Fetch accounts error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.createAccount({
        name,
        type,
        openingBalancePaise: rupeesToPaise(parseFloat(openingBalanceRupees) || 0),
        openingBalanceDate,
        description,
      });

      setName('');
      setOpeningBalanceRupees('');
      setDescription('');
      setIsCreateModalOpen(false);
      fetchAccounts();
    } catch (err: any) {
      alert(err.message || 'Failed to create account');
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalBalance = accounts.reduce((sum, a) => sum + (a.currentBalancePaise || 0), 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Accounts & Capital Reserves</h1>
          <p className="text-xs text-slate-500 mt-1">
            Reconciled balances derived dynamically from immutable ledger entries. Total liquid capital:{' '}
            <span className="text-emerald-700 font-bold">{formatINR(totalBalance)}</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsTransferModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-sky-600" />
            Transfer Funds
          </button>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm shadow-emerald-600/20 transition-colors"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Add Account
          </button>
        </div>
      </div>

      {/* Account Cards Grid (Pure White Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {accounts.map((account) => {
          const isBank = account.type === 'bank';
          const isCash = account.type === 'cash';
          const isGateway = account.type === 'payment_gateway';

          return (
            <div
              key={account._id}
              className="glass-panel rounded-2xl p-6 flex flex-col justify-between hover:border-slate-300 group"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200/90 flex items-center justify-center text-slate-600 group-hover:text-emerald-600 group-hover:bg-emerald-50 transition-colors">
                      {isBank && <Landmark className="w-5 h-5" />}
                      {isCash && <Wallet className="w-5 h-5" />}
                      {isGateway && <CreditCard className="w-5 h-5" />}
                      {!isBank && !isCash && !isGateway && <Wallet className="w-5 h-5" />}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                        {account.name}
                      </h3>
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        {account.type.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        account.isActive ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    />
                    <button
                      onClick={() => handleDeleteAccount(account)}
                      title="Move to Deleted Bin"
                      aria-label={`Delete ${account.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Current Calculated Balance
                  </div>
                  <div className="text-2xl font-black text-slate-900 mt-1 tracking-tight">
                    {formatINR(account.currentBalancePaise)}
                  </div>
                </div>

                {account.description && (
                  <p className="text-xs text-slate-500 mt-3 line-clamp-2">{account.description}</p>
                )}
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-medium">
                <span>Opening: {formatINR(account.openingBalancePaise)}</span>
                <span>From: {formatDate(account.openingBalanceDate)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Account Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">Create Financial Account</h3>
            <p className="text-xs text-slate-500 mb-4">
              Add a bank, gateway, or petty cash drawer to your balance sheet.
            </p>

            <form onSubmit={handleCreateAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Account Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Axis Bank Current Account"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Type *</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                  >
                    <option value="bank">Bank Account</option>
                    <option value="cash">Petty Cash</option>
                    <option value="payment_gateway">Payment Gateway</option>
                    <option value="upi">UPI ID</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Opening Date *</label>
                  <input
                    type="date"
                    required
                    value={openingBalanceDate}
                    onChange={(e) => setOpeningBalanceDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Opening Balance (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={openingBalanceRupees}
                  onChange={(e) => setOpeningBalanceRupees(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="e.g. Primary operating account for domestic payroll & GST"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center gap-2 px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <TransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        onSuccess={fetchAccounts}
      />
    </div>
  );
}
