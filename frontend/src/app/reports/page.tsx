'use client';

import React, { useState, useEffect } from 'react';
import { Printer } from 'lucide-react';
import { api } from '@/lib/api';
import { formatINR } from '@/lib/utils';

interface PnLData {
  totalRevenuePaise: number;
  totalOperatingExpensesPaise: number;
  netProfitPaise: number;
  incomeCategories: { categoryId: string; categoryName: string; totalPaise: number; count: number }[];
  expenseCategories: { categoryId: string; categoryName: string; totalPaise: number; count: number }[];
}

export default function ReportsPage() {
  const [pnl, setPnl] = useState<PnLData | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const fetchPnL = async () => {
    setIsLoading(true);
    try {
      const params: any = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await api.getPnL(params);
      setPnl(res);
    } catch (err) {
      console.error('Fetch PnL error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPnL();
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const revenue = pnl?.totalRevenuePaise || 0;
  const expenses = pnl?.totalOperatingExpensesPaise || 0;
  const netProfit = pnl?.netProfitPaise || 0;
  const marginPct = revenue > 0 ? ((netProfit / revenue) * 100).toFixed(1) : '0';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Profit & Loss (P&L) Statement</h1>
          <p className="text-xs text-slate-500 mt-1">
            Formal accounting breakdown of realized revenue streams and operational expenses.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Date filter bar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>
          <button
            onClick={fetchPnL}
            className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl font-bold transition-colors"
          >
            Filter
          </button>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Net Operating Margin: <span className="text-emerald-700 font-bold">{marginPct}%</span>
        </div>
      </div>

      {/* Statement Card (Crisp White Card with Slate Rule Lines) */}
      <div className="glass-panel rounded-2xl p-6 sm:p-8 max-w-4xl mx-auto space-y-8">
        <div className="text-center pb-6 border-b border-slate-100">
          <h2 className="text-xl font-black text-slate-900">Zenoflow Automations Pvt Ltd</h2>
          <p className="text-xs text-slate-500 mt-1">Income & Expenditure Statement</p>
          <p className="text-[11px] text-emerald-700 font-mono font-bold mt-0.5">Currency: Indian Rupee (INR)</p>
        </div>

        {/* 1. Operating Revenue */}
        <div>
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-sky-700 uppercase tracking-wider">
              1. Operating Revenue & Inflows
            </h3>
            <span className="text-sm font-bold text-sky-700">{formatINR(revenue)}</span>
          </div>

          <div className="divide-y divide-slate-100 text-xs mt-2">
            {pnl?.incomeCategories?.map((cat) => (
              <div key={cat.categoryId} className="py-2.5 flex items-center justify-between">
                <span className="text-slate-700 font-semibold pl-3">{cat.categoryName}</span>
                <span className="text-slate-900 font-mono font-bold">{formatINR(cat.totalPaise)}</span>
              </div>
            ))}
            {(!pnl?.incomeCategories || pnl.incomeCategories.length === 0) && (
              <div className="py-3 text-slate-400 text-center">No revenue recorded in period.</div>
            )}
          </div>
        </div>

        {/* 2. Operating Expenses */}
        <div>
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-rose-700 uppercase tracking-wider">
              2. Operating Expenses & Outflows
            </h3>
            <span className="text-sm font-bold text-rose-700">{formatINR(expenses)}</span>
          </div>

          <div className="divide-y divide-slate-100 text-xs mt-2">
            {pnl?.expenseCategories?.map((cat) => (
              <div key={cat.categoryId} className="py-2.5 flex items-center justify-between">
                <span className="text-slate-700 font-semibold pl-3">{cat.categoryName}</span>
                <span className="text-slate-900 font-mono font-bold">{formatINR(cat.totalPaise)}</span>
              </div>
            ))}
            {(!pnl?.expenseCategories || pnl.expenseCategories.length === 0) && (
              <div className="py-3 text-slate-400 text-center">No expenses recorded in period.</div>
            )}
          </div>
        </div>

        {/* 3. Net Operating Profit */}
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/90 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Net Operating Profit (Before Tax)
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-0.5">
              Net margin: {marginPct}%
            </div>
          </div>
          <div
            className={`text-2xl font-black font-mono tracking-tight ${
              netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatINR(netProfit)}
          </div>
        </div>
      </div>
    </div>
  );
}
