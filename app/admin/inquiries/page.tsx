'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

interface ContactInquiry {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  topic?: string;
  inquiry: string;
  status: 'unread' | 'contacted' | 'resolved';
  storeId?: string;
  createdAt: string;
  updatedAt?: string;
}

export default function AdminInquiriesPage() {
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'unread' | 'contacted' | 'resolved'>('All');
  const [topicFilter, setTopicFilter] = useState('All');
  const [selectedInquiry, setSelectedInquiry] = useState<ContactInquiry | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<string>('');

  const fetchInquiries = async () => {
    try {
      const res = await fetch('/api/contact');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setInquiries(data.data);
        setLastRefreshed(new Date().toLocaleTimeString());
      }
    } catch (err) {
      console.warn('Failed to fetch inquiries:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInquiries();
    const interval = setInterval(() => {
      if (!document.hidden) fetchInquiries();
    }, 10000);
    const onRt = () => { if (!document.hidden) fetchInquiries(); };
    window.addEventListener('sellerhub:realtime', onRt);
    return () => {
      clearInterval(interval);
      window.removeEventListener('sellerhub:realtime', onRt);
    };
  }, []);

  const handleStatusChange = async (id: string, newStatus: 'unread' | 'contacted' | 'resolved') => {
    setUpdatingId(id);
    try {
      const res = await fetch('/api/contact', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setInquiries((prev) =>
          prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
        );
        if (selectedInquiry && selectedInquiry.id === id) {
          setSelectedInquiry((prev) => (prev ? { ...prev, status: newStatus } : null));
        }
      }
    } catch (err) {
      console.error('Error updating status:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredInquiries = inquiries.filter((inq) => {
    const matchesSearch =
      !searchQuery ||
      inq.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inq.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inq.inquiry.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'All' || inq.status === statusFilter;
    const matchesTopic = topicFilter === 'All' || inq.topic === topicFilter;

    return matchesSearch && matchesStatus && matchesTopic;
  });

  const unreadCount = inquiries.filter((i) => i.status === 'unread').length;
  const contactedCount = inquiries.filter((i) => i.status === 'contacted').length;
  const resolvedCount = inquiries.filter((i) => i.status === 'resolved').length;

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 p-4 md:p-8 font-sans">
      <style jsx>{`
        /* Admin Inquiries Page - Grid/Flex Child Overflow Protection */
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
          min-width: 0;
        }
        section, div, p, span, h1, h2, h3, label, input, button, td, th {
          overflow-wrap: break-word;
          word-break: normal;
        }
        .space-y-4 > *, .space-y-6 > * {
          min-width: 0 !important;
        }
        .grid.grid-cols-4 {
          min-width: 0 !important;
        }
        @media (max-width: 1023px) {
          .flex.flex-wrap, .grid {
            gap: 1rem !important;
          }
          .grid.grid-cols-4 {
            gap: 1rem !important;
          }
        }
        @media (max-width: 767px) {
          .flex.flex-wrap, .grid {
            gap: 0.75rem !important;
          }
          .grid.grid-cols-4 {
            gap: 0.75rem !important;
          }
          .p-4, .p-6 {
            padding: 1rem !important;
          }
        }
      `}</style>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Navigation Breadcrumb & Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <Link href="/builder" className="hover:text-emerald-400">Builder</Link>
              <span>/</span>
              <span className="text-emerald-400">Admin</span>
              <span>/</span>
              <span className="text-white font-semibold">Concierge Inquiries</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold font-heading text-white tracking-tight flex flex-wrap items-center gap-2">
              <span>📬 User &amp; Buyer Inquiries</span>
              <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-full font-mono font-normal">
                Realtime Sync {lastRefreshed && `(${lastRefreshed})`}
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Direct inquiries submitted from your sovereign storefront contact forms.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/builder"
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors"
            >
              ← Back to Builder
            </Link>
            <button
              onClick={fetchInquiries}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
            >
              <span>↻</span>
              <span>Refresh Now</span>
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
            <span className="text-xs text-slate-400">Total Inquiries</span>
            <div className="text-2xl font-bold font-mono text-white mt-1">{inquiries.length}</div>
          </div>
          <div className="bg-slate-900/60 border border-amber-500/30 rounded-xl p-4">
            <span className="text-xs text-amber-400 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
              Unread / Pending
            </span>
            <div className="text-2xl font-bold font-mono text-amber-300 mt-1">{unreadCount}</div>
          </div>
          <div className="bg-slate-900/60 border border-blue-500/30 rounded-xl p-4">
            <span className="text-xs text-blue-400">In Progress / Contacted</span>
            <div className="text-2xl font-bold font-mono text-blue-300 mt-1">{contactedCount}</div>
          </div>
          <div className="bg-slate-900/60 border border-emerald-500/30 rounded-xl p-4">
            <span className="text-xs text-emerald-400">Resolved</span>
            <div className="text-2xl font-bold font-mono text-emerald-300 mt-1">{resolvedCount}</div>
          </div>
        </div>

        {/* Filters and Search Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Search by customer name, email, or message keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
              {(['All', 'unread', 'contacted', 'resolved'] as const).map((status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-2.5 py-1 rounded text-xs capitalize font-medium transition-colors ${
                    statusFilter === status
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none cursor-pointer"
            >
              <option value="All">All Topics</option>
              <option value="general">General Inquiry</option>
              <option value="custom-craft">Bespoke Commission</option>
              <option value="bulk-order">Bulk / Corporate Gifting</option>
              <option value="order-status">Order Logistics</option>
            </select>
          </div>
        </div>

        {/* Inquiries Table & Detail Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className={`${selectedInquiry ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-3`}>
            {loading ? (
              <div className="p-12 text-center text-slate-500 bg-slate-900/40 rounded-xl border border-slate-800">
                Loading inquiries...
              </div>
            ) : filteredInquiries.length === 0 ? (
              <div className="p-12 text-center text-slate-400 bg-slate-900/40 rounded-xl border border-dashed border-slate-800 space-y-2">
                <span className="text-3xl block">📭</span>
                <p className="font-semibold text-sm">No matching inquiries found</p>
                <p className="text-xs text-slate-500">
                  New submissions from the storefront contact form will appear here in real-time.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredInquiries.map((inq) => {
                  const isSelected = selectedInquiry?.id === inq.id;
                  return (
                    <div
                      key={inq.id}
                      onClick={() => setSelectedInquiry(inq)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-slate-800/90 border-emerald-500 shadow-lg shadow-emerald-950/40'
                          : inq.status === 'unread'
                          ? 'bg-slate-900/80 border-amber-500/40 hover:border-amber-400'
                          : 'bg-slate-900/40 border-slate-800/80 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 mb-1.5">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="font-bold text-sm text-white">{inq.fullName}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                              inq.status === 'unread'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : inq.status === 'contacted'
                                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            }`}
                          >
                            {inq.status}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {new Date(inq.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-400 mb-2">
                        <span>✉️ {inq.email}</span>
                        {inq.phone && <span>📞 {inq.phone}</span>}
                        {inq.topic && (
                          <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded text-[10px] font-mono">
                            {inq.topic}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                        {inq.inquiry}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Inquiry Detail Drawer / Panel */}
          {selectedInquiry && (
            <div className="lg:col-span-5 bg-slate-900 border border-slate-700/80 rounded-2xl p-5 space-y-4 shadow-2xl lg:sticky lg:top-20">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-lg">📜</span>
                  <h3 className="font-bold text-sm text-white">Inquiry Dossier</h3>
                </div>
                <button
                  onClick={() => setSelectedInquiry(null)}
                  className="text-slate-400 hover:text-white text-sm p-1 rounded-lg hover:bg-slate-800"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block">
                    Customer / User
                  </label>
                  <p className="text-sm font-bold text-white">{selectedInquiry.fullName}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block">
                      Email Address
                    </label>
                    <a
                      href={`mailto:${selectedInquiry.email}?subject=Response from Artisan Crafts Concierge`}
                      className="text-emerald-400 hover:underline font-mono"
                    >
                      {selectedInquiry.email}
                    </a>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block">
                      Phone Number
                    </label>
                    {selectedInquiry.phone ? (
                      <a href={`tel:${selectedInquiry.phone}`} className="text-slate-200 hover:text-white font-mono">
                        {selectedInquiry.phone}
                      </a>
                    ) : (
                      <span className="text-slate-600">Not provided</span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block">
                    Subject / Topic
                  </label>
                  <span className="inline-block mt-0.5 bg-slate-800 text-emerald-400 px-2.5 py-1 rounded text-xs font-mono">
                    {selectedInquiry.topic || 'General'}
                  </span>
                </div>

                <div>
                  <label className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">
                    Customer Message
                  </label>
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 leading-relaxed text-xs max-h-56 overflow-y-auto whitespace-pre-wrap">
                    {selectedInquiry.inquiry}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <label className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block">
                    Update Concierge Workflow Status
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={updatingId === selectedInquiry.id}
                      onClick={() => handleStatusChange(selectedInquiry.id, 'unread')}
                      className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                        selectedInquiry.status === 'unread'
                          ? 'bg-amber-500 text-slate-950 shadow'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      Unread
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === selectedInquiry.id}
                      onClick={() => handleStatusChange(selectedInquiry.id, 'contacted')}
                      className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                        selectedInquiry.status === 'contacted'
                          ? 'bg-blue-500 text-white shadow'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      Contacted
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === selectedInquiry.id}
                      onClick={() => handleStatusChange(selectedInquiry.id, 'resolved')}
                      className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                        selectedInquiry.status === 'resolved'
                          ? 'bg-emerald-500 text-slate-950 shadow'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      Resolved
                    </button>
                  </div>
                </div>

                <div className="pt-3 flex gap-2">
                  <a
                    href={`mailto:${selectedInquiry.email}?subject=Re: Your Artisan Crafts Inquiry (${selectedInquiry.topic})&body=Dear ${encodeURIComponent(
                      selectedInquiry.fullName
                    )},%0D%0A%0D%0AThank you for reaching out to Artisan Crafts Concierge.%0D%0A%0D%0A`}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-xs text-center shadow-lg transition-all"
                  >
                    Reply via Email →
                  </a>
                  {selectedInquiry.phone && (
                    <a
                      href={`https://wa.me/${selectedInquiry.phone.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center transition-colors"
                      title="Open WhatsApp chat"
                    >
                      💬
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

