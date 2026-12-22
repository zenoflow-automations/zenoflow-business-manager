'use client';

import React, { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { AuditLog } from '@/types';

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [entityFilter, setEntityFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const filters: Record<string, string> = {};
      if (entityFilter) filters.entityType = entityFilter;
      if (actionFilter) filters.action = actionFilter;

      const res = await api.getAuditLogs(filters);
      setLogs(res.auditLogs || []);
    } catch (err) {
      console.error('Fetch audit logs error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [entityFilter, actionFilter]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Immutable Security & Audit Trail</h1>
          <p className="text-xs text-slate-500 mt-1">
            Tamper-evident logs of every transaction created, voided, updated, and all account operations.
          </p>
        </div>

        <button
          onClick={fetchLogs}
          className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Trail
        </button>
      </div>

      {/* Filter strip */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 px-3 py-1.5 focus:outline-none focus:bg-white focus:border-emerald-500"
        >
          <option value="">All Entities</option>
          <option value="transaction">Transactions</option>
          <option value="account">Accounts</option>
          <option value="invoice">Invoices</option>
          <option value="project">Projects</option>
          <option value="client">Clients</option>
        </select>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 px-3 py-1.5 focus:outline-none focus:bg-white focus:border-emerald-500"
        >
          <option value="">All Actions</option>
          <option value="create">Created</option>
          <option value="update">Updated</option>
          <option value="void">Voided</option>
          <option value="transfer">Transferred</option>
          <option value="allocate">Payment Allocated</option>
        </select>
      </div>

      {/* Audit Log Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/60">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Changes Recorded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {logs.length > 0 ? (
                logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-slate-800 font-bold whitespace-nowrap">
                      {log.userId?.name || 'System'}
                      <span className="text-[10px] text-slate-400 block font-normal">
                        {log.userId?.email}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 capitalize whitespace-nowrap">
                      <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md text-[11px] font-semibold">
                        {log.entityType}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md uppercase ${
                          log.action === 'void'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : log.action === 'create'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-sky-50 text-sky-700 border border-sky-200'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-slate-600 max-w-md">
                      {log.changes && Object.keys(log.changes).length > 0 ? (
                        <pre className="truncate overflow-x-auto bg-slate-50 p-2 rounded-xl border border-slate-200 font-mono">
                          {JSON.stringify(log.changes, null, 1)}
                        </pre>
                      ) : (
                        <span className="text-slate-400 italic">
                          {log.action?.toLowerCase() === 'login' ? 'Session authenticated' : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 text-xs">
                    {isLoading ? 'Loading immutable audit logs...' : 'No audit entries recorded yet.'}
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
