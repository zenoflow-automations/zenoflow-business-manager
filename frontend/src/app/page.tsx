'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  RefreshCw,
  Target,
  Flame,
  Users,
  Server,
  Banknote,
  X,
  Pencil,
  Check,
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
import { KpiDetailModal, KpiModalType } from '@/components/modals/KpiDetailModal';

const PIE_COLORS = ['#0052ff', '#00a8ff', '#38bdf8', '#6366f1', '#0ea5e9', '#94a3b8'];

const GOAL_STORAGE_KEY = 'zenoflow_revenue_target_rupees';
const POPUP_DATE_KEY = 'zenoflow_goal_popup_date';

const EMPTY_DASHBOARD: DashboardSummary = {
  summary: {
    totalIncomePaise: 0,
    totalExpensePaise: 0,
    netProfitPaise: 0,
    profitMarginPct: 0,
    totalLiquidBalancePaise: 0,
    totalOutstandingReceivablesPaise: 0,
  },
  monthlyHistory: [],
  expenseByCategory: [],
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [recentTxns, setRecentTxns] = useState<Transaction[]>([]);
  const [allTxns, setAllTxns] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [totalProjectDealsPaise, setTotalProjectDealsPaise] = useState<number>(0);
  const [activeKpiModal, setActiveKpiModal] = useState<KpiModalType>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Revenue Goal & Daily Motivation Popup
  const [targetRupees, setTargetRupees] = useState<number>(500000); // Default ₹5,00,000
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState('500000');
  const [showGoalPopup, setShowGoalPopup] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [dashRes, txnsRes, accsRes, projRes] = await Promise.all([
        api.getDashboard().catch(() => null),
        api.getTransactions({ limit: '200' }).catch(() => ({ transactions: [] })),
        api.getAccounts().catch(() => ({ accounts: [] })),
        api.getProjectProfitability().catch(() => ({ projects: [] })),
      ]);

      setData(dashRes || EMPTY_DASHBOARD);
      const fetchedTxns = txnsRes?.transactions || [];
      setAllTxns(fetchedTxns);
      setRecentTxns(fetchedTxns.slice(0, 6));
      setAccounts(accsRes?.accounts || []);
      const activeDeals = (projRes?.projects || [])
        .filter((p: any) => p.status !== 'cancelled' && p.status !== 'paused')
        .reduce((sum: number, p: any) => sum + (p.agreedPricePaise || 0), 0);
      setTotalProjectDealsPaise(activeDeals);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();

    // Load saved goal
    const saved = localStorage.getItem(GOAL_STORAGE_KEY);
    if (saved && Number(saved) > 0) {
      setTargetRupees(Number(saved));
      setGoalInput(saved);
    }

    // Show daily motivational popup once per day
    const today = new Date().toISOString().split('T')[0];
    const lastShown = localStorage.getItem(POPUP_DATE_KEY);
    if (lastShown !== today) {
      setShowGoalPopup(true);
    }

    const handleGlobalRefresh = () => fetchDashboardData();
    window.addEventListener('zenoflow:refresh', handleGlobalRefresh);
    return () => window.removeEventListener('zenoflow:refresh', handleGlobalRefresh);
  }, [fetchDashboardData]);

  const dismissGoalPopup = () => {
    const today = new Date().toISOString().split('T')[0];
    localStorage.setItem(POPUP_DATE_KEY, today);
    setShowGoalPopup(false);
  };

  const handleSaveGoal = () => {
    const parsed = parseFloat(goalInput);
    if (!isNaN(parsed) && parsed > 0) {
      setTargetRupees(parsed);
      localStorage.setItem(GOAL_STORAGE_KEY, String(parsed));
    }
    setIsEditingGoal(false);
  };

  const summary = data?.summary || EMPTY_DASHBOARD.summary;
  const targetPaise = targetRupees * 100;
  const currentRevenuePaise = summary.totalIncomePaise;
  const remainingToGoalPaise = Math.max(0, targetPaise - currentRevenuePaise);
  const goalProgressPct = Math.min(100, targetPaise > 0 ? (currentRevenuePaise / targetPaise) * 100 : 0);

  // Split ZenoFlow's own reserve vs Developer-held balance
  const isDevAccount = (a: Account) => /dev|developer/i.test(a.name);

  const developerAccountsBalancePaise = accounts
    .filter(isDevAccount)
    .reduce((sum, a) => sum + (a.currentBalancePaise || 0), 0);

  const zenoflowReservePaise = accounts
    .filter((a) => !isDevAccount(a))
    .reduce((sum, a) => sum + (a.currentBalancePaise || 0), 0);

  // Derive Cash in Hand from non-developer cash accounts
  const cashInHandPaise = accounts
    .filter((a) => !isDevAccount(a) && (a.type === 'cash' || a.name.toLowerCase().includes('cash')))
    .reduce((sum, a) => sum + (a.currentBalancePaise || 0), 0);

  // Derive Shared Infra totals from category breakdowns
  const sharedInfraPaise = (data?.expenseByCategory || [])
    .filter((c) => /vps|server|host|ai|cloud|tool|domain|claude|opencode|openai/i.test(c.categoryName))
    .reduce((sum, c) => sum + (c.totalPaise || 0), 0);

  const devCategoryPaidPaise = (data?.expenseByCategory || [])
    .filter((c) => /dev|developer|payroll|contractor/i.test(c.categoryName))
    .reduce((sum, c) => sum + (c.totalPaise || 0), 0);

  const devPaidPaise = developerAccountsBalancePaise + devCategoryPaidPaise;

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
      {/* Daily Goal Motivation Popup */}
      {showGoalPopup && !isLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
          <div className="zf-fade-up w-full max-w-md bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 zf-gradient" />
            <button
              onClick={dismissGoalPopup}
              aria-label="Close"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-2xl zf-gradient flex items-center justify-center text-white shadow-md shadow-blue-500/20 mb-4">
              <Flame className="w-6 h-6" />
            </div>

            <h2 className="text-xl font-extrabold text-[#0a0f1e]">
              {remainingToGoalPaise === 0 ? 'Goal Crushed! 🎉' : 'Good job, keep grinding!'}
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              {remainingToGoalPaise === 0 ? (
                <>
                  You hit your target of{' '}
                  <span className="font-bold text-[#0052ff]">{formatINR(targetPaise)}</span>. Time
                  to set an even bigger goal!
                </>
              ) : (
                <>
                  You&apos;re just{' '}
                  <span className="font-extrabold text-[#0052ff] tabular-nums">
                    {formatINR(remainingToGoalPaise)}
                  </span>{' '}
                  away from your{' '}
                  <span className="font-bold text-slate-900">{formatINR(targetPaise)}</span>{' '}
                  revenue target.
                </>
              )}
            </p>

            {/* Progress bar */}
            <div className="mt-5">
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span className="text-slate-500">{formatINR(currentRevenuePaise)} earned</span>
                <span className="text-[#0052ff]">{goalProgressPct.toFixed(1)}%</span>
              </div>
              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full zf-gradient rounded-full transition-all duration-700"
                  style={{ width: `${goalProgressPct}%` }}
                />
              </div>
            </div>

            <button
              onClick={dismissGoalPopup}
              className="w-full mt-6 py-2.5 rounded-xl text-sm font-bold text-white zf-gradient hover:opacity-95 transition-opacity"
            >
              Let&apos;s Keep Pushing
            </button>
          </div>
        </div>
      )}

      {/* Top Hero Banner */}
      <div className="zf-fade-up flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0052ff] bg-sky-50 px-2.5 py-1 rounded-full border border-sky-100 mb-2.5">
            <span className="w-1.5 h-1.5 rounded-full zf-gradient" />
            <span>ZenoFlow Command Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0a0f1e]">
            Track Every Rupee, <span className="zf-gradient-text">Zero Guesswork</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl">
            Live revenue, cash in hand, developer settlements, shared VPS costs &amp; goal tracker.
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

      {/* Revenue Goal Banner (Always Visible) */}
      <div className="zf-fade-up zf-delay-1 zf-card rounded-2xl p-5 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 zf-gradient" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl zf-gradient flex items-center justify-center text-white shrink-0 shadow-sm shadow-blue-500/20">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-[#0a0f1e]">
                {remainingToGoalPaise === 0
                  ? 'Target achieved! Set a new milestone.'
                  : `${formatINR(remainingToGoalPaise)} left to hit your revenue goal`}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                <span>
                  Earned: <strong className="text-[#0052ff]">{formatINR(currentRevenuePaise)}</strong>
                </span>
                <span>•</span>
                {isEditingGoal ? (
                  <span className="inline-flex items-center gap-1.5">
                    <input
                      type="number"
                      value={goalInput}
                      onChange={(e) => setGoalInput(e.target.value)}
                      className="w-28 px-2 py-0.5 text-xs border border-sky-300 rounded-lg focus:outline-none focus:border-[#0066ff]"
                      placeholder="500000"
                    />
                    <button
                      onClick={handleSaveGoal}
                      className="p-1 rounded-md bg-[#0066ff] text-white"
                      title="Save target"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    Goal: <strong className="text-slate-800">{formatINR(targetPaise)}</strong>
                    <button
                      onClick={() => setIsEditingGoal(true)}
                      className="p-1 text-slate-400 hover:text-[#0066ff]"
                      title="Edit revenue target"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-2xl font-extrabold zf-gradient-text tabular-nums">
              {goalProgressPct.toFixed(1)}%
            </span>
            <div className="text-[11px] text-slate-400 font-medium">Completed</div>
          </div>
        </div>

        <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden mt-4">
          <div
            className="h-full zf-gradient rounded-full transition-all duration-700"
            style={{ width: `${goalProgressPct}%` }}
          />
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {/* Total Revenue (opens detail popup) */}
        <button
          type="button"
          onClick={() => setActiveKpiModal('revenue')}
          className="text-left w-full zf-fade-up zf-delay-1 zf-card zf-card-interactive rounded-2xl p-5 block cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Revenue
            </span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-[#0066ff]">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-extrabold text-[#0052ff] tracking-tight tabular-nums">
              {formatINR(summary.totalIncomePaise)}
            </div>
            <div className="text-xs text-slate-500 font-medium mt-2 space-y-0.5">
              <div>Total deals: <strong className="text-slate-700">{formatINR(totalProjectDealsPaise)}</strong></div>
              <div className="flex items-center justify-between">
                <span>Receivables due: {formatINR(summary.totalOutstandingReceivablesPaise)}</span>
                <ArrowRight className="w-3 h-3 text-[#0066ff]" />
              </div>
            </div>
          </div>
        </button>

        {/* ZenoFlow Current Reserve (opens detail popup) */}
        <button
          type="button"
          onClick={() => setActiveKpiModal('reserve')}
          className="text-left w-full zf-fade-up zf-delay-2 zf-card zf-card-interactive rounded-2xl p-5 block cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              ZenoFlow Reserve
            </span>
            <div className="w-9 h-9 rounded-xl zf-gradient flex items-center justify-center text-white shadow-sm shadow-blue-500/20">
              <Banknote className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-extrabold text-[#0a0f1e] tracking-tight tabular-nums">
              {formatINR(zenoflowReservePaise)}
            </div>
            <div className="text-xs text-slate-500 font-medium mt-2 flex items-center justify-between">
              <span>Cash in hand: {formatINR(cashInHandPaise)}</span>
              <ArrowRight className="w-3 h-3 text-[#0066ff]" />
            </div>
          </div>
        </button>

        {/* Developer Payouts (opens detail popup) */}
        <button
          type="button"
          onClick={() => setActiveKpiModal('developer')}
          className="text-left w-full zf-fade-up zf-delay-3 zf-card zf-card-interactive rounded-2xl p-5 block cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Developer Payouts
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-extrabold text-slate-900 tracking-tight tabular-nums">
              {formatINR(devPaidPaise)}
            </div>
            <div className="text-xs text-slate-500 font-medium mt-2 flex items-center justify-between">
              <span>Direct transfers &amp; settlements</span>
              <ArrowRight className="w-3 h-3 text-indigo-600" />
            </div>
          </div>
        </button>

        {/* Total Expenses (opens detail popup) */}
        <button
          type="button"
          onClick={() => setActiveKpiModal('expenses')}
          className="text-left w-full zf-fade-up zf-delay-4 zf-card zf-card-interactive rounded-2xl p-5 block cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Expenses
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-extrabold text-rose-600 tracking-tight tabular-nums">
              {formatINR(summary.totalExpensePaise)}
            </div>
            <div className="text-xs text-slate-500 font-medium mt-2 flex items-center justify-between">
              <span>Tap to filter by category &amp; date</span>
              <ArrowRight className="w-3 h-3 text-rose-500" />
            </div>
          </div>
        </button>

        {/* Shared Infra (opens detail popup) */}
        <button
          type="button"
          onClick={() => setActiveKpiModal('infra')}
          className="text-left w-full zf-fade-up zf-delay-4 zf-card zf-card-interactive rounded-2xl p-5 block cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Shared VPS &amp; AI Tools
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500">
              <Server className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-extrabold text-slate-900 tracking-tight tabular-nums">
              {formatINR(sharedInfraPaise)}
            </div>
            <div className="text-xs text-slate-500 font-medium mt-2 flex items-center justify-between">
              <span>Multi-client infra &amp; subscriptions</span>
              <ArrowRight className="w-3 h-3 text-rose-500" />
            </div>
          </div>
        </button>
      </div>

      {/* KPI Detail Popup Modal */}
      <KpiDetailModal
        type={activeKpiModal}
        onClose={() => setActiveKpiModal(null)}
        transactions={allTxns}
        accounts={accounts}
        totalAmountPaise={
          activeKpiModal === 'revenue'
            ? summary.totalIncomePaise
            : activeKpiModal === 'reserve'
            ? zenoflowReservePaise
            : activeKpiModal === 'developer'
            ? devPaidPaise
            : activeKpiModal === 'expenses'
            ? summary.totalExpensePaise
            : activeKpiModal === 'infra'
            ? sharedInfraPaise
            : 0
        }
      />

      {/* Live Accounts / Wallets Strip */}
      <div className="zf-fade-up zf-delay-4 zf-card rounded-2xl p-4 sm:px-5 sm:py-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <Wallet className="w-4 h-4 text-[#0066ff]" />
            <span className="text-xs font-bold text-slate-700">Where Money Is Right Now</span>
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

      {/* Charts Grid */}
      <div className="zf-fade-up zf-delay-5 grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        <div className="lg:col-span-2 zf-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-base font-bold text-[#0a0f1e]">Income vs Expenses</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Net Profit: {formatINR(summary.netProfitPaise)} ({Number(summary.profitMarginPct || 0).toFixed(1)}% margin)
              </p>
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
                  <Bar dataKey="Income" name="Income" fill="#0066ff" radius={[6, 6, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="Expense" name="Expense" fill="#fb7185" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No monthly transaction data yet
              </div>
            )}
          </div>
        </div>

        {/* Expense Breakdown Donut */}
        <div className="zf-card rounded-2xl p-5 sm:p-6 flex flex-col">
          <h3 className="text-base font-bold text-[#0a0f1e]">Where Money Went</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Developer, VPS, AI tools &amp; ads</p>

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

      {/* Recent Transactions */}
      <div className="zf-fade-up zf-delay-5 zf-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-[#0a0f1e]">Recent Money Moves</h3>
            <p className="text-xs text-slate-500 mt-0.5">Every client advance, VPS bill, payout &amp; cash reserve</p>
          </div>
          <Link
            href="/transactions"
            className="flex items-center gap-1 text-xs font-bold text-[#0052ff] hover:text-[#003ecc] transition-colors shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Mobile Cards */}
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
                          isIncome ? 'bg-[#0066ff]' : isExpense ? 'bg-rose-500' : 'bg-indigo-500'
                        }`}
                      />
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {isTransfer
                          ? `${txn.accountId?.name || 'Account'} → ${txn.destAccountId?.name || 'Account'}`
                          : txn.description || txn.categoryId?.name || 'Transaction'}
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
                      isIncome ? 'text-[#0052ff]' : isExpense ? 'text-rose-600' : 'text-indigo-600'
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
                <th className="py-2.5 px-3">Note</th>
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
