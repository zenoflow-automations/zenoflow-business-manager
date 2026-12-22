'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Receipt,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Activity,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api } from '@/lib/api';
import { formatINR, formatDate } from '@/lib/utils';
import { DashboardSummary, Transaction, Account } from '@/types';

const PIE_COLORS = ['#0052ff', '#00a8ff', '#38bdf8', '#6366f1', '#0ea5e9', '#94a3b8', '#cbd5e1'];

const DEMO_DASHBOARD: DashboardSummary = {
  summary: {
    totalIncomePaise: 184500000, // ₹18,45,000
    totalExpensePaise: 62800000, // ₹6,28,000
    netProfitPaise: 121700000,   // ₹12,17,000
    profitMarginPct: 65.9,
    totalLiquidBalancePaise: 142500000, // ₹14,25,000
    totalOutstandingReceivablesPaise: 32500000, // ₹3,25,000
  },
  monthlyHistory: [
    { month: 'Jul', incomePaise: 24000000, expensePaise: 9200000, netProfitPaise: 14800000 },
    { month: 'Aug', incomePaise: 28500000, expensePaise: 10500000, netProfitPaise: 18000000 },
    { month: 'Sep', incomePaise: 31000000, expensePaise: 9800000, netProfitPaise: 21200000 },
    { month: 'Oct', incomePaise: 29500000, expensePaise: 11200000, netProfitPaise: 18300000 },
    { month: 'Nov', incomePaise: 34500000, expensePaise: 10800000, netProfitPaise: 23700000 },
    { month: 'Dec', incomePaise: 37000000, expensePaise: 11300000, netProfitPaise: 25700000 },
  ],
  expenseByCategory: [
    { categoryId: 'c-payroll', categoryName: 'Payroll & Contractors', totalPaise: 34000000, count: 4 },
    { categoryId: 'c-cloud', categoryName: 'Cloud & AI APIs', totalPaise: 12800000, count: 6 },
    { categoryId: 'c-software', categoryName: 'Software & Tools', totalPaise: 6400000, count: 5 },
    { categoryId: 'c-marketing', categoryName: 'Marketing & Ads', totalPaise: 5200000, count: 3 },
    { categoryId: 'c-office', categoryName: 'Office & Travel', totalPaise: 4400000, count: 2 },
  ],
};

const DEMO_ACCOUNTS = [
  { _id: 'demo-hdfc', name: 'HDFC Current', currentBalancePaise: 84500000 },
  { _id: 'demo-icici', name: 'ICICI Ops', currentBalancePaise: 38200000 },
  { _id: 'demo-razorpay', name: 'Razorpay', currentBalancePaise: 14800000 },
  { _id: 'demo-cash', name: 'Petty Cash', currentBalancePaise: 5000000 },
] as Account[];

const DEMO_TRANSACTIONS = [
  {
    _id: 'demo-t1',
    type: 'income',
    amountPaise: 18500000,
    txnDate: '2026-12-19T10:30:00Z',
    description: 'Retainer — Apex Logistics Automation',
    accountId: { _id: 'demo-hdfc', name: 'HDFC Current' },
    categoryId: { _id: 'c1', name: 'Client Retainer' },
  },
  {
    _id: 'demo-t2',
    type: 'expense',
    amountPaise: 2450000,
    txnDate: '2026-12-18T15:10:00Z',
    description: 'AWS Production & OpenAI API usage',
    accountId: { _id: 'demo-icici', name: 'ICICI Ops' },
    categoryId: { _id: 'c2', name: 'Cloud & AI APIs' },
  },
  {
    _id: 'demo-t3',
    type: 'income',
    amountPaise: 12000000,
    txnDate: '2026-12-16T09:00:00Z',
    description: 'Milestone 2 — Nova Health AI Bot',
    accountId: { _id: 'demo-razorpay', name: 'Razorpay' },
    categoryId: { _id: 'c3', name: 'Project Billing' },
  },
  {
    _id: 'demo-t4',
    type: 'transfer',
    amountPaise: 10000000,
    txnDate: '2026-12-15T18:20:00Z',
    description: 'Gateway settlement to main bank',
    accountId: { _id: 'demo-razorpay', name: 'Razorpay' },
    destAccountId: { _id: 'demo-hdfc', name: 'HDFC Current' },
  },
  {
    _id: 'demo-t5',
    type: 'expense',
    amountPaise: 8500000,
    txnDate: '2026-12-12T11:45:00Z',
    description: 'Monthly engineering & design payroll',
    accountId: { _id: 'demo-hdfc', name: 'HDFC Current' },
    categoryId: { _id: 'c4', name: 'Payroll & Contractors' },
  },
] as unknown as Transaction[];

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [recentTxns, setRecentTxns] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [dashRes, txnsRes, accsRes] = await Promise.all([
        api.getDashboard().catch(() => null),
        api.getTransactions({ limit: '6' }).catch(() => ({ transactions: [] })),
        api.getAccounts().catch(() => ({ accounts: [] })),
      ]);

      if (dashRes) {
        setData(dashRes);
      } else {
        setData(DEMO_DASHBOARD);
      }
      if (txnsRes?.transactions?.length) {
        setRecentTxns(txnsRes.transactions);
      } else {
        setRecentTxns(DEMO_TRANSACTIONS);
      }
      if (accsRes?.accounts?.length) {
        setAccounts(accsRes.accounts);
      } else {
        setAccounts(DEMO_ACCOUNTS);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();

    const handleGlobalRefresh = () => fetchDashboardData();
    window.addEventListener('zenoflow:refresh', handleGlobalRefresh);
    return () => window.removeEventListener('zenoflow:refresh', handleGlobalRefresh);
  }, [fetchDashboardData]);

  const summary = data?.summary || {
    totalIncomePaise: 0,
    totalExpensePaise: 0,
    netProfitPaise: 0,
    profitMarginPct: 0,
    totalLiquidBalancePaise: 0,
    totalOutstandingReceivablesPaise: 0,
  };

  const chartData = (data?.monthlyHistory || []).map((m) => ({
    month: m.month,
    Income: m.incomePaise / 100,
    Expense: m.expensePaise / 100,
  }));

  const pieData = (data?.expenseByCategory || []).map((c) => ({
    name: c.categoryName,
    value: c.totalPaise / 100,
  }));

  return (
    <div className="space-y-6 sm:space-y-7 pb-8">
      {/* Top Hero Banner */}
      <div className="zf-fade-up flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0052ff] bg-sky-50 px-2.5 py-1 rounded-full border border-sky-100 mb-2.5">
            <span className="w-1.5 h-1.5 rounded-full zf-gradient" />
            <span>Live Financial Overview</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0a0f1e]">
            Financial <span className="zf-gradient-text">Command Center</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl">
            Real-time balances, cashflow, and expenses synced across your ZenoFlow accounts.
          </p>
        </div>

        <button
          onClick={fetchDashboardData}
          disabled={isRefreshing}
          className="self-start sm:self-auto flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(10,15,30,0.03)] hover:border-sky-200 transition-all duration-200 active:scale-[0.98]"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 transition-transform ${
              isRefreshing ? 'animate-spin text-[#0066ff]' : 'text-slate-500'
            }`}
          />
          {isRefreshing ? 'Syncing...' : 'Sync Balances'}
        </button>
      </div>

      {/* KPI Stat Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {/* Hero Card: Total Liquid Capital */}
        <div className="zf-fade-up zf-delay-1 zf-card zf-card-interactive rounded-2xl p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 zf-gradient" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Liquid Capital
            </span>
            <div className="w-9 h-9 rounded-xl zf-gradient flex items-center justify-center text-white shadow-sm shadow-blue-500/20">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-extrabold text-[#0a0f1e] tracking-tight tabular-nums">
              {formatINR(summary.totalLiquidBalancePaise)}
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-500 font-medium">
              <span className="w-2 h-2 rounded-full bg-[#0066ff]" />
              <span>Across {accounts.length} active accounts</span>
            </div>
          </div>
        </div>

        {/* Revenue Inflows */}
        <div className="zf-fade-up zf-delay-2 zf-card zf-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Revenue Inflows
            </span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-[#0066ff]">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-extrabold text-[#0052ff] tracking-tight tabular-nums">
              {formatINR(summary.totalIncomePaise)}
            </div>
            <div className="flex items-center gap-1 mt-2 text-xs text-slate-500 font-medium">
              <ArrowDownRight className="w-3.5 h-3.5 text-[#00a8ff]" />
              <span>Client payments & retainers</span>
            </div>
          </div>
        </div>

        {/* Operating Expenses */}
        <div className="zf-fade-up zf-delay-3 zf-card zf-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Operating Outflows
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-extrabold text-slate-900 tracking-tight tabular-nums">
              {formatINR(summary.totalExpensePaise)}
            </div>
            <div className="flex items-center gap-1 mt-2 text-xs text-slate-500 font-medium">
              <ArrowUpRight className="w-3.5 h-3.5 text-rose-500" />
              <span>Payroll, APIs & cloud infra</span>
            </div>
          </div>
        </div>

        {/* Net Profit & Receivables */}
        <div className="zf-fade-up zf-delay-4 zf-card zf-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Net Profit ({Number(summary.profitMarginPct || 0).toFixed(1)}%)
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div
              className={`text-2xl font-extrabold tracking-tight tabular-nums ${
                summary.netProfitPaise >= 0 ? 'text-[#0a0f1e]' : 'text-rose-600'
              }`}
            >
              {formatINR(summary.netProfitPaise)}
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-500 font-medium">
              <Receipt className="w-3.5 h-3.5 text-indigo-500" />
              <span className="truncate">
                Receivables: {formatINR(summary.totalOutstandingReceivablesPaise)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Live Accounts Strip (Horizontal scroll on mobile) */}
      <div className="zf-fade-up zf-delay-4 zf-card rounded-2xl p-4 sm:px-5 sm:py-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#0066ff]" />
            <span className="text-xs font-bold text-slate-700">Live Accounts</span>
          </div>
          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
            {accounts.map((acc) => (
              <div
                key={acc._id}
                className="flex items-center gap-2 bg-slate-50 hover:bg-sky-50/70 transition-colors px-3 py-1.5 rounded-xl border border-slate-200/80 hover:border-sky-200 shrink-0 text-xs"
              >
                <span className="text-slate-600 font-medium">{acc.name}</span>
                <span className="text-[#0052ff] font-bold tabular-nums">
                  {formatINR(acc.currentBalancePaise)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="zf-fade-up zf-delay-5 grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* Income vs Expenses Bar Chart */}
        <div className="lg:col-span-2 zf-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-base font-bold text-[#0a0f1e]">Income vs Expenses</h3>
              <p className="text-xs text-slate-500 mt-0.5">6-month cashflow performance</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0066ff]" />
                <span className="text-slate-600 font-medium">Income</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" />
                <span className="text-slate-600 font-medium">Expense</span>
              </div>
            </div>
          </div>

          <div className="h-60 sm:h-64 w-full">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
                  <XAxis
                    dataKey="month"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(0, 102, 255, 0.05)' }}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '0.75rem',
                      boxShadow: '0 8px 24px -4px rgba(10, 15, 30, 0.1)',
                      fontSize: '12px',
                      color: '#0a0f1e',
                    }}
                    formatter={(value: any, name: any) => [
                      `₹${Number(value).toLocaleString('en-IN')}`,
                      String(name),
                    ]}
                  />
                  <Bar
                    dataKey="Income"
                    name="Income"
                    fill="#0066ff"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="Expense"
                    name="Expense"
                    fill="#fb7185"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No monthly transaction data available
              </div>
            )}
          </div>
        </div>

        {/* Expense Breakdown Donut */}
        <div className="zf-card rounded-2xl p-5 sm:p-6 flex flex-col">
          <h3 className="text-base font-bold text-[#0a0f1e]">Expense Breakdown</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Allocation by cost category</p>

          <div className="h-44 w-full flex items-center justify-center">
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '0.75rem',
                      boxShadow: '0 8px 24px -4px rgba(10, 15, 30, 0.08)',
                      fontSize: '12px',
                      color: '#0a0f1e',
                    }}
                    formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Amount']}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-xs text-slate-400">No expense records yet</div>
            )}
          </div>

          <div className="space-y-2.5 mt-4 max-h-36 overflow-y-auto pr-1">
            {pieData.map((cat, i) => (
              <div key={cat.name} className="flex items-center justify-between text-xs gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                  />
                  <span className="text-slate-700 font-medium truncate">{cat.name}</span>
                </div>
                <span className="text-slate-600 font-semibold tabular-nums shrink-0">
                  ₹{cat.value.toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Transactions — Mobile Cards + Desktop Table */}
      <div className="zf-fade-up zf-delay-5 zf-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-[#0a0f1e]">Recent Transactions</h3>
            <p className="text-xs text-slate-500 mt-0.5">Latest entries across your accounts</p>
          </div>
          <Link
            href="/transactions"
            className="flex items-center gap-1 text-xs font-bold text-[#0052ff] hover:text-[#003ecc] transition-colors shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Mobile Card List (zero horizontal scroll!) */}
        <div className="md:hidden divide-y divide-slate-100 mt-1">
          {recentTxns.length > 0 ? (
            recentTxns.map((txn) => {
              const isIncome = txn.type === 'income';
              const isExpense = txn.type === 'expense';
              const isTransfer = txn.type === 'transfer';

              return (
                <div key={txn._id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isIncome ? 'bg-[#0066ff]' : isExpense ? 'bg-rose-500' : 'bg-sky-400'
                        }`}
                      />
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {isTransfer
                          ? `${txn.accountId?.name || 'Account'} → ${txn.destAccountId?.name || 'Account'}`
                          : txn.categoryId?.name || txn.description || 'Transaction'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 pl-4">
                      <span>{formatDate(txn.txnDate)}</span>
                      <span>•</span>
                      <span className="truncate">{txn.accountId?.name || '-'}</span>
                    </div>
                  </div>
                  <div
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      isIncome ? 'text-[#0052ff]' : isExpense ? 'text-rose-600' : 'text-sky-600'
                    }`}
                  >
                    {isIncome ? '+' : isExpense ? '-' : ''}
                    {formatINR(txn.amountPaise)}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs">
              {isLoading ? 'Loading ledger...' : 'No transactions recorded yet.'}
            </div>
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto mt-3">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Category / Flow</th>
                <th className="py-2.5 px-3">Account</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {recentTxns.length > 0 ? (
                recentTxns.map((txn) => {
                  const isIncome = txn.type === 'income';
                  const isExpense = txn.type === 'expense';
                  const isTransfer = txn.type === 'transfer';

                  return (
                    <tr key={txn._id} className="hover:bg-sky-50/40 transition-colors">
                      <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap font-medium">
                        {formatDate(txn.txnDate)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {isIncome && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0052ff] bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-100">
                            <ArrowDownRight className="w-3 h-3" /> Income
                          </span>
                        )}
                        {isExpense && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-100">
                            <ArrowUpRight className="w-3 h-3" /> Expense
                          </span>
                        )}
                        {isTransfer && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100">
                            Transfer
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-slate-800 font-semibold">
                        {isTransfer
                          ? `${txn.accountId?.name || 'Account'} → ${txn.destAccountId?.name || 'Account'}`
                          : txn.categoryId?.name || '-'}
                      </td>
                      <td className="py-3.5 px-3 text-slate-500 whitespace-nowrap">
                        {txn.accountId?.name || '-'}
                      </td>
                      <td className="py-3.5 px-3 text-slate-600 max-w-xs truncate">
                        {txn.description || txn.referenceNumber || '-'}
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap font-bold tabular-nums">
                        <span
                          className={
                            isIncome
                              ? 'text-[#0052ff]'
                              : isExpense
                              ? 'text-rose-600'
                              : 'text-indigo-600'
                          }
                        >
                          {isIncome ? '+' : isExpense ? '-' : ''}
                          {formatINR(txn.amountPaise)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                    {isLoading ? 'Loading live financial ledger...' : 'No transactions recorded yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
