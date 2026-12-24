'use client';

import React, { useState, useEffect } from 'react';
import { Users, Plus, Mail, Phone, Loader2, Trash2, Pencil } from 'lucide-react';
import { api } from '@/lib/api';
import { Client } from '@/types';

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleDeleteClient = async (client: Client) => {
    if (!confirm(`Move "${client.name}" to Deleted Bin? You can recover it within 7 days.`)) return;
    try {
      await api.moveToTrash('client', client._id, client.name);
      setClients((prev) => prev.filter((c) => c._id !== client._id));
      window.dispatchEvent(new Event('zenoflow:refresh'));
    } catch (err: any) {
      alert(err.message || 'Failed to delete client');
    }
  };

  const fetchClients = async () => {
    setIsLoading(true);
    try {
      const res = await api.getClients();
      setClients(res.clients || []);
    } catch (err) {
      console.error('Fetch clients error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const openEditClient = (client: Client) => {
    setEditingClient(client);
    setName(client.name || '');
    setContactPerson(client.contactPerson || '');
    setEmail(client.email || '');
    setPhone(client.phone || '');
    setNotes(client.notes || '');
    setIsCreateModalOpen(true);
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;

    setIsSubmitting(true);
    try {
      const payload = {
        name,
        contactPerson: contactPerson || undefined,
        email: email || undefined,
        phone: phone || undefined,
        notes: notes || undefined,
      };
      if (editingClient) {
        await api.updateClient(editingClient._id, payload);
      } else {
        await api.createClient(payload);
      }

      setName('');
      setContactPerson('');
      setEmail('');
      setPhone('');
      setNotes('');
      setEditingClient(null);
      setIsCreateModalOpen(false);
      fetchClients();
    } catch (err: any) {
      alert(err.message || 'Failed to save client');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Client Portfolio</h1>
          <p className="text-xs text-slate-500 mt-1">
            Accounts, primary contacts and automated invoicing profiles for Zenoflow Automations.
          </p>
        </div>

        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm shadow-emerald-600/20 transition-colors"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Add Client
        </button>
      </div>

      {/* Clients Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {clients.map((client) => (
          <div
            key={client._id}
            className="glass-panel rounded-2xl p-6 flex flex-col justify-between hover:border-slate-300 group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200/90 flex items-center justify-center text-slate-600 group-hover:text-emerald-600 group-hover:bg-emerald-50 transition-colors">
                  <Users className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      client.isActive ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  />
                  <button
                    onClick={() => openEditClient(client)}
                    title="Edit Client"
                    aria-label={`Edit ${client.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#0052ff] hover:bg-sky-50 transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteClient(client)}
                    title="Move to Deleted Bin"
                    aria-label={`Delete ${client.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <h3 className="text-base font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                {client.name}
              </h3>
              {client.contactPerson && (
                <div className="text-xs text-slate-500 mt-0.5 font-medium">Contact: {client.contactPerson}</div>
              )}

              <div className="mt-4 space-y-2 text-xs text-slate-600">
                {client.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    <span>{client.email}</span>
                  </div>
                )}
                {client.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{client.phone}</span>
                  </div>
                )}
              </div>

              {client.notes && (
                <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100 line-clamp-2">
                  {client.notes}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Create Client Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">Add New Client</h3>
            <p className="text-xs text-slate-500 mb-4">
              Register an enterprise client profile for contracts and billings.
            </p>

            <form onSubmit={handleCreateClient} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company / Organization Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Global Technologies"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Person
                </label>
                <input
                  type="text"
                  placeholder="e.g. Vikram Malhotra"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="contact@apex.io"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    placeholder="+91 9988776655"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Enterprise automation client"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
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
                  Save Client
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
