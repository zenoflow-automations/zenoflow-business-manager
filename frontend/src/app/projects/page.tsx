'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Loader2, Trash2, Pencil } from 'lucide-react';
import { api } from '@/lib/api';
import { formatINR, rupeesToPaise } from '@/lib/utils';
import { Client } from '@/types';

interface ProjectProfitabilityItem {
  _id: string;
  name: string;
  client?: Client;
  status: string;
  agreedPricePaise: number;
  revenueRealizedPaise: number;
  expensesIncurredPaise: number;
  netProfitPaise: number;
  profitMarginPct: number;
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectProfitabilityItem[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectProfitabilityItem | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [clientId, setClientId] = useState('');
  const [type, setType] = useState<'fixed' | 'retainer' | 'hourly'>('fixed');
  const [status, setStatus] = useState<'in_progress' | 'completed' | 'paused' | 'cancelled'>('in_progress');
  const [agreedPriceRupees, setAgreedPriceRupees] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openCreateProject = () => {
    setEditingProject(null);
    setName('');
    setClientId('');
    setType('fixed');
    setStatus('in_progress');
    setAgreedPriceRupees('');
    setIsCreateModalOpen(true);
  };

  const openEditProject = (project: ProjectProfitabilityItem) => {
    setEditingProject(project);
    setName(project.name || '');
    setClientId(project.client?._id || '');
    setType('fixed');
    setStatus((project.status as any) || 'in_progress');
    setAgreedPriceRupees(
      project.agreedPricePaise ? (project.agreedPricePaise / 100).toString() : ''
    );
    setIsCreateModalOpen(true);
  };

  const handleDeleteProject = async (project: ProjectProfitabilityItem) => {
    if (!confirm(`Move "${project.name}" to Deleted Bin? You can recover it within 7 days.`)) return;
    try {
      await api.moveToTrash('project', project._id, project.name);
      setProjects((prev) => prev.filter((p) => p._id !== project._id));
      window.dispatchEvent(new Event('zenoflow:refresh'));
    } catch (err: any) {
      alert(err.message || 'Failed to delete project');
    }
  };

  const fetchProjects = async () => {
    setIsLoading(true);
    try {
      const [profRes, cliRes] = await Promise.all([
        api.getProjectProfitability().catch(() => ({ projects: [] })),
        api.getClients().catch(() => ({ clients: [] })),
      ]);

      setProjects(profRes.projects || []);
      setClients(cliRes.clients || []);
    } catch (err) {
      console.error('Fetch projects error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !clientId) return;

    setIsSubmitting(true);
    try {
      const payload = {
        name,
        clientId,
        type,
        agreedPricePaise: rupeesToPaise(parseFloat(agreedPriceRupees) || 0),
        status,
      };
      if (editingProject) {
        await api.updateProject(editingProject._id, payload);
      } else {
        await api.createProject({
          ...payload,
          startDate: new Date().toISOString().split('T')[0],
        });
      }

      setName('');
      setAgreedPriceRupees('');
      setEditingProject(null);
      setIsCreateModalOpen(false);
      fetchProjects();
      window.dispatchEvent(new Event('zenoflow:refresh'));
    } catch (err: any) {
      alert(err.message || 'Failed to save project');
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalRevenue = projects.reduce((sum, p) => sum + p.revenueRealizedPaise, 0);
  const totalCost = projects.reduce((sum, p) => sum + p.expensesIncurredPaise, 0);
  const totalProfit = totalRevenue - totalCost;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Project Profitability & Costing</h1>
          <p className="text-xs text-slate-500 mt-1">
            Realized client revenue vs contractor, cloud & API costs. Net margin across projects:{' '}
            <span className="text-emerald-700 font-bold">{formatINR(totalProfit)}</span>
          </p>
        </div>

        <button
          onClick={openCreateProject}
          className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm shadow-emerald-600/20 transition-colors"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          New Project
        </button>
      </div>

      {/* Projects Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/60">
                <th className="py-3 px-4">Project Name</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4 text-right">Agreed Value</th>
                <th className="py-3 px-4 text-right">Revenue Inflows</th>
                <th className="py-3 px-4 text-right">Direct Costs</th>
                <th className="py-3 px-4 text-right">Net Margin</th>
                <th className="py-3 px-4 text-center">Margin %</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {projects.length > 0 ? (
                projects.map((p) => {
                  const isPositive = p.netProfitPaise >= 0;

                  return (
                    <tr key={p._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                        {p.name}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-medium">
                        {p.client?.name || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium text-slate-500 whitespace-nowrap">
                        {formatINR(p.agreedPricePaise)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-sky-600 whitespace-nowrap">
                        {formatINR(p.revenueRealizedPaise)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-rose-600 whitespace-nowrap">
                        {formatINR(p.expensesIncurredPaise)}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-bold whitespace-nowrap ${
                          isPositive ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {formatINR(p.netProfitPaise)}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`text-xs font-black px-2 py-0.5 rounded-md ${
                            isPositive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {p.profitMarginPct}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md capitalize">
                          {p.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEditProject(p)}
                            title="Edit Project"
                            aria-label={`Edit ${p.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0052ff] hover:bg-sky-50 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteProject(p)}
                            title="Move to Deleted Bin"
                            aria-label={`Delete ${p.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 text-xs">
                    {isLoading ? 'Calculating project margins...' : 'No projects active.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Project Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              {editingProject ? 'Edit Project Contract' : 'Create Project Contract'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {editingProject
                ? 'Update project name, client, contract value, or status.'
                : 'Track contract revenue and project-specific developer/cloud expenses.'}
            </p>

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Project Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AI Customer Support Voice Agent"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Client *</label>
                <select
                  required
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                >
                  <option value="">Select Client</option>
                  {clients.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Model *</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                  >
                    <option value="fixed">Fixed Price</option>
                    <option value="retainer">Monthly Retainer</option>
                    <option value="hourly">Hourly</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contract Value (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="250000.00"
                    value={agreedPriceRupees}
                    onChange={(e) => setAgreedPriceRupees(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                >
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="paused">Paused</option>
                  <option value="cancelled">Cancelled</option>
                </select>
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
                  Save Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
