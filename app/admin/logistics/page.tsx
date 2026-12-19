'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatPrice } from '@/components/registry/helpers';

interface LogisticsItem {
  id: string;
  name: string;
  cost: number;
  estimatedDays: string;
  freeAbove?: number | null;
  zones: string | string[];
  codAvailable: boolean;
  pickupAvailable: boolean;
  active: boolean;
}

export default function AdminLogisticsPage() {
  const [methods, setMethods] = useState<LogisticsItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formCost, setFormCost] = useState('0');
  const [formEstimatedDays, setFormEstimatedDays] = useState('2-3 business days');
  const [formFreeAbove, setFormFreeAbove] = useState('199900');
  const [formZones, setFormZones] = useState('PAN_INDIA, METRO_EXPRESS');
  const [formCodAvailable, setFormCodAvailable] = useState(true);
  const [formPickupAvailable, setFormPickupAvailable] = useState(false);
  const [formActive, setFormActive] = useState(true);

  const fetchLogistics = async () => {
    try {
      const res = await fetch('/api/data/logistics');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setMethods(data.data);
      }
    } catch (err) {
      console.warn('Failed to fetch logistics methods:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogistics();
  }, []);

  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    setFormName('BlueDart Air Express');
    setFormCost('15000');
    setFormEstimatedDays('1-2 business days');
    setFormFreeAbove('249900');
    setFormZones('PAN_INDIA, METRO');
    setFormCodAvailable(true);
    setFormPickupAvailable(false);
    setFormActive(true);
    setIsModalOpen(true);
  };

  const openEditModal = (method: LogisticsItem) => {
    setModalMode('edit');
    setEditingId(method.id);
    setFormName(method.name);
    setFormCost(String(method.cost));
    setFormEstimatedDays(method.estimatedDays);
    setFormFreeAbove(method.freeAbove ? String(method.freeAbove) : '');

    let zonesStr = '';
    if (typeof method.zones === 'string') {
      try {
        const parsed = JSON.parse(method.zones);
        zonesStr = Array.isArray(parsed) ? parsed.join(', ') : method.zones;
      } catch {
        zonesStr = method.zones;
      }
    } else if (Array.isArray(method.zones)) {
      zonesStr = method.zones.join(', ');
    }
    setFormZones(zonesStr);

    setFormCodAvailable(method.codAvailable);
    setFormPickupAvailable(method.pickupAvailable);
    setFormActive(method.active);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const zoneArray = formZones.split(',').map((z) => z.trim()).filter(Boolean);

    const payload = {
      id: editingId || undefined,
      name: formName,
      cost: parseInt(formCost, 10) || 0,
      estimatedDays: formEstimatedDays,
      freeAbove: formFreeAbove ? parseInt(formFreeAbove, 10) : null,
      zones: JSON.stringify(zoneArray),
      codAvailable: formCodAvailable,
      pickupAvailable: formPickupAvailable,
      active: formActive,
    };

    try {
      const url = '/api/data/logistics';
      const method = modalMode === 'create' ? 'POST' : 'PUT';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        setIsModalOpen(false);
        fetchLogistics();
      } else {
        alert(data.error || 'Failed to save logistics method');
      }
    } catch (err: any) {
      alert(`Error saving logistics: ${err.message}`);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete shipping method "${name}"?`)) return;

    try {
      const res = await fetch(`/api/data/logistics?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setMethods((prev) => prev.filter((m) => m.id !== id));
      } else {
        alert(data.error || 'Failed to delete shipping method');
      }
    } catch (err: any) {
      alert(`Error deleting logistics: ${err.message}`);
    }
  };

  const toggleActive = async (method: LogisticsItem) => {
    const nextActive = !method.active;
    setMethods((prev) =>
      prev.map((m) => (m.id === method.id ? { ...m, active: nextActive } : m))
    );
    await fetch('/api/data/logistics', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: method.id, active: nextActive }),
    });
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 p-6 md:p-8">
      <style jsx>{`
        /* Admin Logistics Page - Grid/Flex Child Overflow Protection */
        .min-h-screen {
          min-width: 0 !important;
        }
        .max-w-7xl {
          min-width: 0 !important;
          max-width: 100% !important;
        }
        .space-y-6 > * {
          min-width: 0 !important;
          max-width: 100% !important;
        }
        .flex, .grid {
          min-width: 0 !important;
        }
        .flex > *, .grid > * {
          min-width: 0 !important;
          max-width: 100% !important;
          flex-shrink: 1 !important;
        }
        section, div, p, span, h1, h2, h3, label, input, button, td, th {
          overflow-wrap: anywhere !important;
          word-break: break-word !important;
          max-width: 100% !important;
        }
        .space-y-4 > *, .space-y-6 > * {
          min-width: 0 !important;
        }
        @media (max-width: 1023px) {
          .flex.flex-wrap, .grid {
            gap: 1rem !important;
          }
        }
        @media (max-width: 767px) {
          .flex.flex-wrap, .grid {
            gap: 0.75rem !important;
          }
          .p-4, .p-6 {
            padding: 1rem !important;
          }
        }
      `}</style>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <Link href="/" className="hover:text-white">Home</Link>
              <span>/</span>
              <span className="text-emerald-400">Admin</span>
              <span>/</span>
              <span>Logistics & Couriers</span>
            </div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <span>🚚</span> Logistics & Shipping Methods
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Delivery SLA rules, courier costs, and free shipping thresholds. Bound to cart totals and announcement banners.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/builder"
              className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-semibold transition"
            >
              ← Back to Studio Builder
            </Link>
            <button
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
            >
              <span>➕</span> Add Shipping Method
            </button>
          </div>
        </div>

        {/* Methods Table */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 overflow-x-auto shadow-xl">
          {loading ? (
            <div className="p-12 text-center text-slate-400">Loading shipping methods...</div>
          ) : methods.length === 0 ? (
            <div className="p-16 text-center text-slate-400">
              <span className="text-3xl block mb-2">🚚</span>
              <p className="font-semibold text-slate-300">No shipping methods configured</p>
              <p className="text-xs text-slate-500 mt-1">Click Add Shipping Method to create your courier SLA.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 text-[10px] text-slate-400 uppercase font-semibold border-b border-slate-800">
                <tr>
                  <th className="p-3.5">Method & Courier</th>
                  <th className="p-3.5">Delivery Time</th>
                  <th className="p-3.5">Shipping Cost</th>
                  <th className="p-3.5">Free Shipping Above</th>
                  <th className="p-3.5 text-center">COD</th>
                  <th className="p-3.5 text-center">Pickup</th>
                  <th className="p-3.5 text-center">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-300">
                {methods.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-3.5">
                      <span className="font-semibold text-slate-100 block">{m.name}</span>
                      <span className="font-mono text-[10px] text-slate-400">{m.id}</span>
                    </td>
                    <td className="p-3.5 font-medium text-slate-300">
                      {m.estimatedDays}
                    </td>
                    <td className="p-3.5 font-mono font-bold">
                      {m.cost === 0 ? (
                        <span className="text-emerald-400">FREE</span>
                      ) : (
                        <span>{formatPrice(m.cost, 'INR')}</span>
                      )}
                    </td>
                    <td className="p-3.5 font-mono text-emerald-400">
                      {m.freeAbove ? formatPrice(m.freeAbove, 'INR') : '—'}
                    </td>
                    <td className="p-3.5 text-center">
                      <span className={m.codAvailable ? 'text-emerald-400 font-bold' : 'text-slate-600'}>
                        {m.codAvailable ? '✓ Available' : '✕'}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      <span className={m.pickupAvailable ? 'text-emerald-400 font-bold' : 'text-slate-600'}>
                        {m.pickupAvailable ? '✓ Available' : '✕'}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => toggleActive(m)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border transition ${m.active
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : 'bg-slate-800 text-slate-500 border-slate-700'
                          }`}
                      >
                        {m.active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="p-3.5 text-right space-x-2">
                      <button
                        onClick={() => openEditModal(m)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-[11px] transition"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(m.id, m.name)}
                        className="px-2.5 py-1 rounded bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/40 font-semibold text-[11px] transition"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-xl bg-[#0F172A] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>{modalMode === 'create' ? '➕ Add Shipping Method' : '✏️ Edit Shipping Method'}</span>
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white text-lg leading-none"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1 font-semibold">Method Name *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. BlueDart Express Air"
                  className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Cost (Paise)</label>
                  <input
                    type="number"
                    value={formCost}
                    onChange={(e) => setFormCost(e.target.value)}
                    placeholder="0"
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500 font-mono"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Displays as: {parseInt(formCost, 10) === 0 ? 'FREE' : formatPrice(parseInt(formCost, 10) || 0, 'INR')}
                  </span>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Free Delivery Above (Paise)</label>
                  <input
                    type="number"
                    value={formFreeAbove}
                    onChange={(e) => setFormFreeAbove(e.target.value)}
                    placeholder="199900"
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500 font-mono"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Threshold: {formFreeAbove ? formatPrice(parseInt(formFreeAbove, 10) || 0, 'INR') : 'No threshold'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Estimated Delivery SLA</label>
                  <input
                    type="text"
                    value={formEstimatedDays}
                    onChange={(e) => setFormEstimatedDays(e.target.value)}
                    placeholder="2-4 business days"
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Serviceable Zones</label>
                  <input
                    type="text"
                    value={formZones}
                    onChange={(e) => setFormZones(e.target.value)}
                    placeholder="PAN_INDIA, METRO"
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formCodAvailable}
                    onChange={(e) => setFormCodAvailable(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-500 bg-slate-950 border-slate-800 focus:ring-emerald-500"
                  />
                  <span className="font-semibold text-slate-200">Cash on Delivery (COD)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formPickupAvailable}
                    onChange={(e) => setFormPickupAvailable(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-500 bg-slate-950 border-slate-800 focus:ring-emerald-500"
                  />
                  <span className="font-semibold text-slate-200">Local Atelier Pickup</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formActive}
                    onChange={(e) => setFormActive(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-500 bg-slate-950 border-slate-800 focus:ring-emerald-500"
                  />
                  <span className="font-semibold text-slate-200">Active</span>
                </label>
              </div>

              <div className="pt-4 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition shadow-lg shadow-emerald-500/20"
                >
                  {modalMode === 'create' ? 'Create Shipping Method' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
