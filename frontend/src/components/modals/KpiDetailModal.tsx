'use client';

import React, { useMemo, useState } from 'react';
import { X, ArrowDownRight, ArrowUpRight, Wallet, Search, Calendar } from 'lucide-react';
import { formatINR, formatDate } from '@/lib/utils';
import { Account, Transaction } from '@/types';

export type KpiModalType = 'revenue' | 'reserve' | 'developer' | 'expenses' | 'infra' | null;

interface KpiDetailModalProps {
  type: KpiModalType;
  onClose: () => void;
  transactions: Transaction[];
  accounts: Account[];
  totalAmountPaise: number;
}

const META: Record<
  Exclude<KpiModalType, null>,
  { title: string; subtitle: string; accent: string; badgeBg: string }
> = {
  revenue: {
    title: 'Total Revenue Breakdown',
    subtitle: 'Every client payment received — who paid, when & where',
    accent: 'text-[#0052ff]',
    badgeBg: 'bg-sky-50 text-[#0052ff] border-sky-200',
  },
  reserve: {
    title: 'ZenoFlow Reserve Breakdown',
    subtitle: 'Live balance in company cash & bank accounts (excludes developer wallet)',
    accent: 'text-[#0a0f1e]',
    badgeBg: 'bg-sky-50 text-[#0052ff] border-sky-200',
  },
  developer: {
    title: 'Developer Payouts Breakdown',
    subtitle: 'Developer wallet balance & direct payout transactions',
    accent: 'text-indigo-600',
    badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  expenses: {
    title: 'Total Expenses Breakdown',
    subtitle: 'Filter every expense by category, search term or date range',
    accent: 'text-rose-600',
    badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  infra: {
    title: 'Shared VPS & AI Tools Breakdown',
    subtitle: 'Multi-client servers, hosting, Claude AI, OpenCode & subscriptions',
    accent: 'text-rose-600',
    badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

const isDevAccount = (a: { name?: string }) => /dev|developer/i.test(a.name || '');
const isInfraCategory = (name?: string) =>
  /vps|server|host|ai|cloud|tool|domain|claude|opencode|openai/i.test(name || '');
const isDevCategory = (name?: string) => /dev|developer|payroll|contractor/i.test(name || '');

export function KpiDetailModal({
  type,
  onClose,
  transactions,
  accounts,
  totalAmountPaise,
}: KpiDetailModalProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filteredTxns = useMemo(() => {
    if (!type || type === 'reserve') return [];
    return transactions.filter((t) => {
      if (type === 'revenue' && t.type !== 'income') return false;
      if (type === 'expenses' && t.type !== 'expense') return false;
      if (type === 'infra') {
        if (t.type !== 'expense' || !isInfraCategory(t.categoryId?.name)) return false;
      }
      if (type === 'developer') {
        const matchCat = t.type === 'expense' && isDevCategory(t.categoryId?.name);
        const matchAcc = isDevAccount(t.accountId || {}) || isDevAccount(t.destAccountId || {});
        if (!matchCat && !matchAcc) return false;
      }

      if (selectedCategory && t.categoryId?.name !== selectedCategory) return false;

      if (fromDate) {
        const d = new Date(t.txnDate).toISOString().split('T')[0];
        if (d < fromDate) return false;
      }
      if (toDate) {
        const d = new Date(t.txnDate).toISOString().split('T')[0];
        if (d > toDate) return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${t.description || ''} ${t.categoryId?.name || ''} ${t.accountId?.name || ''} ${t.projectId?.name || ''} ${t.referenceNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [type, transactions, selectedCategory, fromDate, toDate, search]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((t) => {
      if (type === 'expenses' && t.type === 'expense' && t.categoryId?.name) set.add(t.categoryId.name);
      if (type === 'revenue' && t.type === 'income' && t.categoryId?.name) set.add(t.categoryId.name);
      if (type === 'infra' && t.type === 'expense' && isInfraCategory(t.categoryId?.name) && t.categoryId?.name) {
        set.add(t.categoryId.name);
      }
    });
    return Array.from(set).sort();
  }, [transactions, type]);

  if (!type) return null;

  const meta = META[type];
  const reserveAccounts = accounts.filter((a) => !isDevAccount(a));
  const filteredTotalPaise =
    type === 'reserve'
      ? totalAmountPaise
      : filteredTxns.reduce((sum, t) => sum + (t.amountPaise || 0), 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="zf-fade-up w-full max-w-2xl max-h-[88vh] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="h-1.5 zf-gradient shrink-0" />
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-extrabold text-[#0a0f1e]">{meta.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{meta.subtitle}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="px-5 sm:px-6 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-semibold text-slate-500">
            {type === 'reserve'
              ? `${reserveAccounts.length} company accounts`
              : `${filteredTxns.length} matching entries`}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Total:</span>
            <span className={`text-lg font-extrabold tabular-nums ${meta.accent}`}>
              {formatINR(filteredTotalPaise)}
            </span>
          </div>
        </div>

        {/* Filters (for transaction-based KPIs) */}
        {type !== 'reserve' && (
          <div className="px-5 sm:px-6 py-3 border-b border-slate-100 space-y-2.5 shrink-0">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search client, note, project..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0066ff]"
                />
              </div>
              {categories.length > 0 && (
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 px-3 py-1.5 focus:outline-none focus:border-[#0066ff]"
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:border-[#0066ff]"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:border-[#0066ff]"
              />
              {(fromDate || toDate || selectedCategory || search) && (
                <button
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                    setSelectedCategory('');
                    setSearch('');
                  }}
                  className="text-[11px] font-bold text-[#0052ff] hover:underline ml-auto"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-3 divide-y divide-slate-100">
          {type === 'reserve' ? (
            reserveAccounts.length > 0 ? (
              reserveAccounts.map((acc) => (
                <div key={acc._id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-[#0066ff] shrink-0">
                      <Wallet className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">{acc.name}</div>
                      <div className="text-[11px] uppercase font-semibold text-slate-400">
                        {acc.type.replace('_', ' ')}
                      </div>
                    </div>
                  </div>
                  <div className="text-sm font-extrabold text-[#0052ff] tabular-nums shrink-0">
                    {formatINR(acc.currentBalancePaise)}
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                No ZenoFlow cash or bank accounts added yet.
              </div>
            )
          ) : filteredTxns.length > 0 ? (
            filteredTxns.map((t) => {
              const isIncome = t.type === 'income';
              return (
                <div key={t._id} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.badgeBg}`}
                      >
                        {isIncome ? (
                          <ArrowDownRight className="w-3 h-3" />
                        ) : (
                          <ArrowUpRight className="w-3 h-3" />
                        )}
                        {t.categoryId?.name || t.type}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">
                        {formatDate(t.txnDate)}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 mt-1">
                      {t.description || t.projectId?.name || t.categoryId?.name || 'Transaction'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>Account: {t.accountId?.name || '-'}</span>
                      {t.projectId?.name && (
                        <>
                          <span>•</span>
                          <span>Project: {t.projectId.name}</span>
                        </>
                      )}
                      {t.referenceNumber && (
                        <>
                          <span>•</span>
                          <span className="font-mono">{t.referenceNumber}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div
                    className={`text-sm font-extrabold tabular-nums shrink-0 ${
                      isIncome ? 'text-[#0052ff]' : 'text-rose-600'
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {formatINR(t.amountPaise)}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">
              No matching entries found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
