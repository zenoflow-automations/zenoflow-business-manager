'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Trash2, RotateCcw, AlertTriangle, Loader2, Clock } from 'lucide-react';
import { api } from '@/lib/api';

interface TrashItem {
  _id: string;
  entityType: 'account' | 'client' | 'project' | 'invoice' | 'transaction';
  entityId: string;
  label: string;
  deletedByName?: string;
  createdAt: string;
  expiresAt: string;
}

export default function DeletedBinPage() {
  const [items, setItems] = useState<TrashItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchBin = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.getTrash();
      setItems(res.items || []);
    } catch (err) {
      console.error('Failed to fetch bin:', err);
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBin();
  }, [fetchBin]);

  const handleRestore = async (item: TrashItem) => {
    setBusyId(item._id);
    try {
      await api.restoreTrash(item._id);
      setItems((prev) => prev.filter((x) => x._id !== item._id));
      window.dispatchEvent(new Event('zenoflow:refresh'));
    } catch (err: any) {
      alert(err.message || 'Failed to restore item');
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async (item: TrashItem) => {
    if (!confirm(`Permanently delete "${item.label}"? This cannot be undone.`)) return;
    setBusyId(item._id);
    try {
      await api.permanentDeleteTrash(item._id);
      setItems((prev) => prev.filter((x) => x._id !== item._id));
    } catch (err: any) {
      alert(err.message || 'Failed to delete item');
    } finally {
      setBusyId(null);
    }
  };

  const getDaysLeft = (expiresAt: string) => {
    const diffMs = new Date(expiresAt).getTime() - Date.now();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return Math.max(0, days);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="zf-fade-up flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0a0f1e] flex items-center gap-2.5">
            <Trash2 className="w-6 h-6 text-[#0052ff]" />
            Deleted Bin
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Deleted accounts, clients, projects, invoices &amp; transactions stay here for{' '}
            <strong className="text-slate-700">7 days</strong> before permanent removal.
          </p>
        </div>
      </div>

      <div className="zf-card rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="py-12 flex items-center justify-center text-slate-400 text-xs gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#0066ff]" />
            Loading deleted bin...
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center px-4">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="text-sm font-bold text-slate-700">Bin is empty</div>
            <div className="text-xs text-slate-400 mt-1">
              Anything you delete will appear here for 7 days so you can recover it.
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => {
              const daysLeft = getDaysLeft(item.expiresAt);
              const isBusy = busyId === item._id;

              return (
                <div
                  key={item._id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-50 text-[#0052ff] border border-sky-100">
                        {item.entityType}
                      </span>
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {item.label}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                      <span>Deleted by {item.deletedByName || 'Admin'}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                        <Clock className="w-3 h-3" />
                        {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleRestore(item)}
                      disabled={isBusy}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#0052ff] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      Restore
                    </button>
                    <button
                      onClick={() => handlePermanentDelete(item)}
                      disabled={isBusy}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors disabled:opacity-50"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Delete Forever
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
