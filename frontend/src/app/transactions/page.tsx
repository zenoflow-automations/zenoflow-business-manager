'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ArrowLeftRight,
  Search,
  Ban,
  Download,
  Plus,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatINR, formatDate } from '@/lib/utils';
import { Transaction, Account, Category } from '@/types';
import { TransactionModal } from '@/components/modals/TransactionModal';
import { TransferModal } from '@/components/modals/TransferModal';

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [accountFilter, setAccountFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Modals
  const [isTxnModalOpen, setIsTxnModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [voidingTxnId, setVoidingTxnId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);

  const fetchTransactions = useCallback(async () => {
    setIsLoading(true);
    try {
      const filters: Record<string, string> = {};
      if (search) filters.search = search;
      if (typeFilter) filters.type = typeFilter;
      if (accountFilter) filters.accountId = accountFilter;
      if (categoryFilter) filters.categoryId = categoryFilter;

      const [txnRes, accRes, catRes] = await Promise.all([
        api.getTransactions(filters).catch(() => ({ transactions: [] })),
        api.getAccounts().catch(() => ({ accounts: [] })),
        api.getCategories().catch(() => ({ categories: [] })),
      ]);

      setTransactions(txnRes.transactions || []);
      setAccounts(accRes.accounts || []);
      setCategories(catRes.categories || []);
    } catch (err) {
      console.error('Fetch transactions error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [search, typeFilter, accountFilter, categoryFilter]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleVoidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidingTxnId || !voidReason) return;
    setIsVoiding(true);
    try {
      await api.voidTransaction(voidingTxnId, voidReason);
      setVoidingTxnId(null);
      setVoidReason('');
      fetchTransactions();
    } catch (err: any) {
      alert(err.message || 'Failed to void transaction');
    } finally {
      setIsVoiding(false);
    }
  };

  const handleExportCSV = () => {
    if (!transactions.length) return;
    const headers = ['Date,Type,Amount (INR),Category,Account,Destination Account,Method,Reference,Description'];
    const rows = transactions.map((t) => [
      `"${formatDate(t.txnDate)}"`,
      `"${t.type}"`,
      `"${(t.amountPaise / 100).toFixed(2)}"`,
      `"${t.categoryId?.name || ''}"`,
      `"${t.accountId?.name || ''}"`,
      `"${t.destAccountId?.name || ''}"`,
      `"${t.paymentMethod || ''}"`,
      `"${t.referenceNumber || ''}"`,
      `"${(t.description || '').replace(/"/g, '""')}"`,
    ].join(','));

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `zenoflow_transactions_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">General Ledger</h1>
          <p className="text-xs text-slate-500 mt-1">
            Audit-backed persistent transaction records with voiding protection and account reconciliation.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            onClick={() => setIsTransferModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-sky-600" />
            Transfer
          </button>
          <button
            onClick={() => setIsTxnModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm shadow-emerald-600/20 transition-colors"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            New Transaction
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              placeholder="Search description, reference, UTR..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium px-3 py-1.5 focus:outline-none focus:bg-white focus:border-emerald-500"
          >
            <option value="">All Types</option>
            <option value="income">Income Only</option>
            <option value="expense">Expense Only</option>
            <option value="transfer">Transfers Only</option>
          </select>

          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium px-3 py-1.5 focus:outline-none focus:bg-white focus:border-emerald-500"
          >
            <option value="">All Accounts</option>
            {accounts.map((a) => (
              <option key={a._id} value={a._id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium px-3 py-1.5 focus:outline-none focus:bg-white focus:border-emerald-500"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => fetchTransactions()}
            className="p-1.5 text-slate-500 hover:text-slate-800 bg-slate-50 border border-slate-200 rounded-xl transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/60">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Category / Route</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Description / Reference</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {transactions.length > 0 ? (
                transactions.map((txn) => {
                  const isIncome = txn.type === 'income';
                  const isExpense = txn.type === 'expense';
                  const isTransfer = txn.type === 'transfer';

                  return (
                    <tr
                      key={txn._id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        txn.isVoided ? 'opacity-40 line-through bg-slate-50' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap font-medium">
                        {formatDate(txn.txnDate)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isIncome && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                            <ArrowDownRight className="w-3 h-3 text-emerald-600" /> Income
                          </span>
                        )}
                        {isExpense && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                            <ArrowUpRight className="w-3 h-3 text-rose-600" /> Expense
                          </span>
                        )}
                        {isTransfer && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                            Transfer
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-800 font-semibold">
                        {isTransfer
                          ? `${txn.accountId?.name || 'Account'} → ${txn.destAccountId?.name || 'Account'}`
                          : txn.categoryId?.name || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                        {txn.accountId?.name || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 max-w-sm">
                        <div className="truncate font-medium">{txn.description || '-'}</div>
                        {txn.referenceNumber && (
                          <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                            Ref: {txn.referenceNumber}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold">
                        <span
                          className={
                            isIncome
                              ? 'text-emerald-600'
                              : isExpense
                              ? 'text-rose-600'
                              : 'text-sky-600'
                          }
                        >
                          {isIncome ? '+' : isExpense ? '-' : ''}
                          {formatINR(txn.amountPaise)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {!txn.isVoided && txn.type !== 'reversal' && (
                          <button
                            onClick={() => setVoidingTxnId(txn._id)}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Void Transaction"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {txn.isVoided && (
                          <span className="text-[10px] text-rose-600 font-bold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-100">
                            Voided
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                    {isLoading ? 'Loading financial transactions...' : 'No transactions found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Void Confirmation Modal */}
      {voidingTxnId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">Void Transaction</h3>
            <p className="text-xs text-slate-500 mb-4">
              Financial records are never deleted. Voiding will generate an immutable reversal entry and update account balances accordingly.
            </p>

            <form onSubmit={handleVoidSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Voiding *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Duplicate entry, incorrect bank account chosen"
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setVoidingTxnId(null)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isVoiding}
                  className="flex items-center gap-2 px-4 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors disabled:opacity-50"
                >
                  {isVoiding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirm Void
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Global Modals */}
      <TransactionModal
        isOpen={isTxnModalOpen}
        onClose={() => setIsTxnModalOpen(false)}
        onSuccess={fetchTransactions}
      />
      <TransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        onSuccess={fetchTransactions}
      />
    </div>
  );
}
