'use client';

import React, { useState, useEffect } from 'react';
import {
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  Loader2,
  Eye,
  Printer,
  Share2,
  Mail,
  Copy,
  Check,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatINR, formatDate, rupeesToPaise } from '@/lib/utils';
import { Invoice, Client, Project, Account } from '@/types';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Create Invoice Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [clientId, setClientId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [subtotalRupees, setSubtotalRupees] = useState('');
  const [taxRatePct, setTaxRatePct] = useState('18');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Allocate Payment Modal
  const [allocatingInvoice, setAllocatingInvoice] = useState<Invoice | null>(null);
  const [allocAmountRupees, setAllocAmountRupees] = useState('');
  const [allocAccountId, setAllocAccountId] = useState('');
  const [allocPaymentMethod, setAllocPaymentMethod] = useState('Bank Transfer / NEFT');
  const [allocRefNumber, setAllocRefNumber] = useState('');
  const [isAllocating, setIsAllocating] = useState(false);

  // Vyapar-style Invoice Preview / Send Modal
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const fetchInvoices = async () => {
    setIsLoading(true);
    try {
      const filters: Record<string, string> = {};
      if (statusFilter) filters.status = statusFilter;

      const [invRes, cliRes, prjRes, accRes] = await Promise.all([
        api.getInvoices(filters).catch(() => ({ invoices: [] })),
        api.getClients().catch(() => ({ clients: [] })),
        api.getProjects().catch(() => ({ projects: [] })),
        api.getAccounts().catch(() => ({ accounts: [] })),
      ]);

      setInvoices(invRes.invoices || []);
      setClients(cliRes.clients || []);
      setProjects(prjRes.projects || []);
      setAccounts(accRes.accounts || []);
    } catch (err) {
      console.error('Fetch invoices error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [statusFilter]);

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(subtotalRupees);
    if (isNaN(amount) || amount <= 0 || !clientId) return;

    setIsSubmitting(true);
    try {
      await api.createInvoice({
        clientId,
        projectId: projectId || undefined,
        subtotalPaise: rupeesToPaise(amount),
        taxRatePct: parseFloat(taxRatePct) || 0,
        invoiceDate: new Date().toISOString().split('T')[0],
        dueDate: dueDate || new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
        notes: notes || undefined,
      });

      setIsCreateModalOpen(false);
      setSubtotalRupees('');
      setNotes('');
      fetchInvoices();
    } catch (err: any) {
      alert(err.message || 'Failed to generate invoice');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAllocatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocatingInvoice) return;
    const amount = parseFloat(allocAmountRupees);
    if (isNaN(amount) || amount <= 0 || !allocAccountId) return;

    setIsAllocating(true);
    try {
      await api.allocatePayment(allocatingInvoice._id, {
        amountPaise: rupeesToPaise(amount),
        accountId: allocAccountId,
        paymentMethod: allocPaymentMethod,
        referenceNumber: allocRefNumber,
        txnDate: new Date().toISOString().split('T')[0],
      });

      setAllocatingInvoice(null);
      setAllocAmountRupees('');
      setAllocRefNumber('');
      fetchInvoices();
    } catch (err: any) {
      alert(err.message || 'Payment allocation failed');
    } finally {
      setIsAllocating(false);
    }
  };

  const buildShareText = (inv: Invoice) => {
    const paid = inv.paidAmountPaise || 0;
    const balance = Math.max(0, inv.totalPaise - paid);
    return [
      `*Invoice from Zenoflow Automations Pvt Ltd*`,
      `Invoice #: ${inv.invoiceNumber}`,
      `Client: ${inv.clientId?.name || 'Client'}`,
      inv.projectId?.name ? `Project: ${inv.projectId.name}` : null,
      `Due Date: ${formatDate(inv.dueDate)}`,
      `Total (incl. GST): ${formatINR(inv.totalPaise)}`,
      `Advance / Paid: ${formatINR(paid)}`,
      `Balance Due: ${formatINR(balance)}`,
      inv.notes ? `\nNote: ${inv.notes}` : null,
      `\nPlease reply to sign off or share UTR/payment confirmation.`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleWhatsAppShare = (inv: Invoice) => {
    const text = encodeURIComponent(buildShareText(inv));
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleEmailShare = (inv: Invoice) => {
    const subject = encodeURIComponent(`Invoice ${inv.invoiceNumber} — Zenoflow Automations`);
    const body = encodeURIComponent(buildShareText(inv).replace(/\*/g, ''));
    window.open(`mailto:?subject=${subject}&body=${body}`, '_self');
  };

  const handleCopySummary = (inv: Invoice) => {
    navigator.clipboard.writeText(buildShareText(inv).replace(/\*/g, ''));
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const totalOutstanding = invoices.reduce(
    (sum, inv) => sum + Math.max(0, inv.totalPaise - (inv.paidAmountPaise || 0)),
    0
  );

  const renderStatusBadge = (status: string) => {
    if (status === 'paid') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0052ff] bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">
          <CheckCircle2 className="w-3 h-3" /> Paid
        </span>
      );
    }
    if (status === 'partially_paid') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
          <Clock className="w-3 h-3" /> Advance / Partial
        </span>
      );
    }
    if (status === 'overdue') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
          <AlertTriangle className="w-3 h-3" /> Overdue
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
        <Send className="w-3 h-3" /> Sent
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="zf-fade-up flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0a0f1e]">
            Invoicing & Receivables
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Create, send via WhatsApp/Email, track advance payments & signatures. Outstanding:{' '}
            <span className="text-[#0052ff] font-bold tabular-nums">
              {formatINR(totalOutstanding)}
            </span>
          </p>
        </div>

        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="self-start sm:self-auto flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white zf-gradient rounded-xl shadow-sm shadow-blue-500/20 hover:opacity-95 transition-all active:scale-[0.98]"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Create Invoice
        </button>
      </div>

      {/* Filter strip */}
      <div className="flex items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 px-3.5 py-2 focus:outline-none focus:border-[#0066ff] shadow-2xs"
        >
          <option value="">All Invoices</option>
          <option value="sent">Sent / Pending</option>
          <option value="partially_paid">Advance / Partially Paid</option>
          <option value="paid">Fully Paid</option>
          <option value="overdue">Overdue</option>
        </select>
      </div>

      {/* Mobile Invoice Cards */}
      <div className="md:hidden space-y-3">
        {invoices.length > 0 ? (
          invoices.map((inv) => {
            const isPaid = inv.status === 'paid';
            const balance = Math.max(0, inv.totalPaise - (inv.paidAmountPaise || 0));
            return (
              <div key={inv._id} className="zf-card rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-bold text-slate-500">
                      {inv.invoiceNumber}
                    </div>
                    <div className="text-sm font-bold text-slate-900 truncate mt-0.5">
                      {inv.clientId?.name || '-'}
                    </div>
                  </div>
                  {renderStatusBadge(inv.status)}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3">
                  <div>
                    <div className="text-slate-400 font-medium">Total</div>
                    <div className="font-bold text-slate-900 tabular-nums">
                      {formatINR(inv.totalPaise)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-400 font-medium">Balance Due</div>
                    <div className="font-bold text-[#0052ff] tabular-nums">
                      {formatINR(balance)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => setPreviewInvoice(inv)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold text-[#0052ff] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" /> View / Send
                  </button>
                  {!isPaid && (
                    <button
                      onClick={() => {
                        setAllocatingInvoice(inv);
                        setAllocAmountRupees((balance / 100).toString());
                        if (accounts.length > 0) setAllocAccountId(accounts[0]._id);
                      }}
                      className="flex-1 py-2 text-xs font-bold text-white zf-gradient rounded-xl transition-opacity hover:opacity-95"
                    >
                      Record Advance
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="zf-card rounded-2xl py-10 text-center text-slate-400 text-xs">
            {isLoading ? 'Loading client invoices...' : 'No invoices found.'}
          </div>
        )}
      </div>

      {/* Desktop Invoice Table */}
      <div className="hidden md:block zf-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/70">
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4 text-right">Total (Inc. GST)</th>
                <th className="py-3 px-4 text-right">Advance / Paid</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {invoices.length > 0 ? (
                invoices.map((inv) => {
                  const isPaid = inv.status === 'paid';
                  return (
                    <tr key={inv._id} className="hover:bg-sky-50/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-900 font-bold">{inv.clientId?.name || '-'}</div>
                        <div className="text-[11px] text-slate-400">{inv.projectId?.name || ''}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap font-medium">
                        {formatDate(inv.dueDate)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap tabular-nums">
                        {formatINR(inv.totalPaise)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#0052ff] whitespace-nowrap tabular-nums">
                        {formatINR(inv.paidAmountPaise || 0)}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {renderStatusBadge(inv.status)}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => setPreviewInvoice(inv)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-[#0052ff] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" /> Preview / Send
                          </button>
                          {!isPaid && (
                            <button
                              onClick={() => {
                                setAllocatingInvoice(inv);
                                const remainingRupees =
                                  (inv.totalPaise - (inv.paidAmountPaise || 0)) / 100;
                                setAllocAmountRupees(remainingRupees.toString());
                                if (accounts.length > 0) setAllocAccountId(accounts[0]._id);
                              }}
                              className="px-2.5 py-1.5 text-[11px] font-bold text-white zf-gradient rounded-lg hover:opacity-95 transition-opacity"
                            >
                              Record Payment
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                    {isLoading ? 'Loading client invoices...' : 'No invoices found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Vyapar-Style Invoice Preview & Send Modal */}
      {previewInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-auto">
            {/* Modal Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 bg-slate-50 border-b border-slate-200 print:hidden">
              <div className="text-xs font-bold text-slate-700">
                Invoice Preview • {previewInvoice.invoiceNumber}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleWhatsAppShare(previewInvoice)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" /> WhatsApp
                </button>
                <button
                  onClick={() => handleEmailShare(previewInvoice)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" /> Email
                </button>
                <button
                  onClick={() => handleCopySummary(previewInvoice)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                >
                  {copiedId ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </>
                  )}
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white zf-gradient rounded-lg hover:opacity-95"
                >
                  <Printer className="w-3.5 h-3.5" /> Print PDF
                </button>
                <button
                  onClick={() => setPreviewInvoice(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Branded Invoice Sheet */}
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <img
                    src="/zenoflow-logo.jpg"
                    alt="ZenoFlow"
                    className="h-9 w-auto object-contain mb-2"
                  />
                  <div className="text-xs font-bold text-slate-900">
                    Zenoflow Automations Pvt Ltd
                  </div>
                  <div className="text-[11px] text-slate-500">Tax Invoice / Advance Request</div>
                </div>
                <div className="sm:text-right">
                  <div className="text-lg font-extrabold text-[#0052ff] font-mono">
                    {previewInvoice.invoiceNumber}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Issued: {formatDate(previewInvoice.invoiceDate)}
                  </div>
                  <div className="text-xs text-slate-500">
                    Due: {formatDate(previewInvoice.dueDate)}
                  </div>
                </div>
              </div>

              {/* Bill To */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-2xl p-4">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Bill To
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    {previewInvoice.clientId?.name || 'Client'}
                  </div>
                  {previewInvoice.projectId?.name && (
                    <div className="text-xs text-slate-600 mt-0.5">
                      Project: {previewInvoice.projectId.name}
                    </div>
                  )}
                </div>
                <div className="sm:text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Status
                  </div>
                  {renderStatusBadge(previewInvoice.status)}
                </div>
              </div>

              {/* Totals Breakdown */}
              <div className="space-y-2 text-sm border border-slate-200 rounded-2xl p-4">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(previewInvoice.subtotalPaise)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST ({previewInvoice.taxRatePct}%)</span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(previewInvoice.taxAmountPaise)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-extrabold text-slate-900">
                  <span>Total Amount</span>
                  <span className="tabular-nums">{formatINR(previewInvoice.totalPaise)}</span>
                </div>
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Advance / Paid</span>
                  <span className="tabular-nums">
                    − {formatINR(previewInvoice.paidAmountPaise || 0)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-100 text-base font-extrabold text-[#0052ff]">
                  <span>Balance Due</span>
                  <span className="tabular-nums">
                    {formatINR(
                      Math.max(0, previewInvoice.totalPaise - (previewInvoice.paidAmountPaise || 0))
                    )}
                  </span>
                </div>
              </div>

              {previewInvoice.notes && (
                <div className="text-xs text-slate-600 bg-sky-50/60 border border-sky-100 rounded-xl p-3">
                  <span className="font-bold text-slate-800">Terms / Notes: </span>
                  {previewInvoice.notes}
                </div>
              )}

              {/* Signatures (Vyapar style) */}
              <div className="grid grid-cols-2 gap-6 pt-6 border-t border-dashed border-slate-200">
                <div>
                  <div className="h-12 border-b border-slate-300" />
                  <div className="text-[11px] font-bold text-slate-600 mt-1.5">
                    Client Signature & Acceptance
                  </div>
                </div>
                <div className="text-right">
                  <div className="h-12 border-b border-slate-300 flex items-end justify-end pb-1">
                    <span className="text-xs font-semibold italic text-[#0052ff]">
                      Zenoflow Automations
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-slate-600 mt-1.5">
                    Authorised Signatory
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Invoice Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">Generate Client Invoice</h3>
            <p className="text-xs text-slate-500 mb-4">
              Create a ZenoFlow invoice with GST calculation, ready to send to your client.
            </p>

            <form onSubmit={handleCreateInvoice} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Client *</label>
                  <select
                    required
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0066ff]"
                  >
                    <option value="">Select Client</option>
                    {clients.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Project</label>
                  <select
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0066ff]"
                  >
                    <option value="">None / General</option>
                    {projects.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subtotal (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="100000.00"
                    value={subtotalRupees}
                    onChange={(e) => setSubtotalRupees(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0066ff]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    GST Tax Rate (%)
                  </label>
                  <input
                    type="number"
                    value={taxRatePct}
                    onChange={(e) => setTaxRatePct(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0066ff]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0066ff]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes / Advance Terms
                </label>
                <input
                  type="text"
                  placeholder="e.g. 50% advance required to kick off project"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0066ff]"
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
                  className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white zf-gradient rounded-xl hover:opacity-95 disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Generate Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Allocate Payment Modal */}
      {allocatingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Record Payment: {allocatingInvoice.invoiceNumber}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Record an advance or final payment to update balance due.
            </p>

            <form onSubmit={handleAllocatePayment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Amount (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={allocAmountRupees}
                  onChange={(e) => setAllocAmountRupees(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0066ff]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Receiving Bank Account *
                </label>
                <select
                  required
                  value={allocAccountId}
                  onChange={(e) => setAllocAccountId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0066ff]"
                >
                  <option value="">Select Account</option>
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Method
                  </label>
                  <input
                    type="text"
                    value={allocPaymentMethod}
                    onChange={(e) => setAllocPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0066ff]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Reference / UTR #
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UTR-998129"
                    value={allocRefNumber}
                    onChange={(e) => setAllocRefNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0066ff]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAllocatingInvoice(null)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAllocating}
                  className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white zf-gradient rounded-xl hover:opacity-95 disabled:opacity-50"
                >
                  {isAllocating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
