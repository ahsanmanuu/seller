'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

interface TestimonialRow {
  id: string;
  storeId: string;
  storeName: string;
  authorType: 'BUYER' | 'SELLER';
  authorName: string;
  authorEmail?: string;
  authorLocation?: string;
  authorRole?: string;
  authorAvatarUrl?: string;
  rating: number;
  sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  title?: string;
  statement: string;
  verified: boolean;
  status: 'PUBLISHED' | 'PENDING' | 'HIDDEN' | 'REJECTED';
  featuredLanding: boolean;
  featuredStorefront: boolean;
  sellerReply?: string;
  createdAt: string;
}

interface Summary {
  total: number;
  buyerCount: number;
  sellerCount: number;
  positiveCount: number;
  neutralCount: number;
  negativeCount: number;
  publishedCount: number;
  pendingCount: number;
  hiddenCount: number;
  featuredLandingCount: number;
  avgRating: number;
}

const EMPTY_SUMMARY: Summary = {
  total: 0, buyerCount: 0, sellerCount: 0, positiveCount: 0, neutralCount: 0,
  negativeCount: 0, publishedCount: 0, pendingCount: 0, hiddenCount: 0,
  featuredLandingCount: 0, avgRating: 0,
};

export default function AdminTestimonialsPage() {
  const [rows, setRows] = useState<TestimonialRow[]>([]);
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [sentimentFilter, setSentimentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [toast, setToast] = useState<string>('');
  const [form, setForm] = useState({
    authorType: 'SELLER' as 'SELLER' | 'BUYER',
    storeId: 'platform',
    storeName: 'SellerHub Merchant',
    authorName: '',
    authorRole: '',
    authorLocation: '',
    authorAvatarUrl: '',
    rating: 5,
    title: '',
    statement: '',
    featuredLanding: true,
    featuredStorefront: false,
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        authorType: roleFilter,
        sentiment: sentimentFilter,
        status: statusFilter,
        search,
      });
      const res = await fetch('/api/admin/testimonials?' + qs.toString(), { cache: 'no-store', credentials: 'same-origin' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        setRows(Array.isArray(data.testimonials) ? data.testimonials : []);
        if (data.summary) setSummary(data.summary);
      }
    } catch {}
    finally { setLoading(false); }
  }, [roleFilter, sentimentFilter, statusFilter, search]);

  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 30000);
    const onRt = () => { if (!document.hidden) load(); };
    window.addEventListener('sellerhub:realtime', onRt);
    return () => {
      clearInterval(timer);
      window.removeEventListener('sellerhub:realtime', onRt);
    };
  }, [load]);

  const act = async (payload: Record<string, any>, msg = 'Updated & synced') => {
    try {
      const res = await fetch('/api/admin/testimonials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data?.success) {
        notify(data?.error || 'Action failed');
        return;
      }
      notify(msg);
      load();
    } catch {
      notify('Network error');
    }
  };

  const handleAvatarUpload = async (file?: File | null) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('storeId', form.storeId || 'platform');
    try {
      const res = await fetch('/api/testimonials/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (data?.success && data.url) {
        setForm((p) => ({ ...p, authorAvatarUrl: data.url }));
        notify('Avatar uploaded');
      } else {
        notify(data?.error || 'Upload failed');
      }
    } catch {
      notify('Upload failed');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await act({ action: 'create', ...form, status: 'PUBLISHED' }, 'Testimonial created & synced!');
    setShowCreate(false);
    setForm({
      authorType: 'SELLER', storeId: 'platform', storeName: 'SellerHub Merchant',
      authorName: '', authorRole: '', authorLocation: '', authorAvatarUrl: '',
      rating: 5, title: '', statement: '', featuredLanding: true, featuredStorefront: false,
    });
  };

  const selectedIds = Object.keys(selected).filter((id) => selected[id]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="max-w-[1600px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#0c101d] border border-slate-200 dark:border-white/10 rounded-3xl p-5 sm:p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-indigo-600 dark:text-indigo-400">
              <Link href="/admin" className="hover:underline">← SuperAdmin Console</Link>
              <span>•</span>
              <span>Multi-Tenant Testimonials Governance</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">Testimonials Command Center</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Curate top <strong>Seller &amp; Buyer</strong> testimonials for the parent landing page, and monitor <strong>Buyer-only</strong> storefront reviews across all tenants in real time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setShowCreate(true)} className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer">+ Add Testimonial</button>
            <a href="/api/admin/testimonials?format=csv" target="_blank" className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/10">Export CSV</a>
            <button onClick={() => window.print()} className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/10 cursor-pointer">Print</button>
            <button onClick={load} className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer">Refresh</button>
          </div>
        </div>

        {/* Dynamic Multi-Tenant KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-3">
          {[
            ['Total', summary.total, 'text-slate-900 dark:text-white'],
            ['Positive', summary.positiveCount, 'text-emerald-600 dark:text-emerald-400'],
            ['Negative', summary.negativeCount, 'text-rose-600 dark:text-rose-400'],
            ['Neutral', summary.neutralCount, 'text-amber-600 dark:text-amber-400'],
            ['By Buyers', summary.buyerCount, 'text-sky-600 dark:text-sky-400'],
            ['By Sellers', summary.sellerCount, 'text-purple-600 dark:text-purple-400'],
            ['Landing Live', summary.featuredLandingCount, 'text-teal-600 dark:text-teal-400'],
            ['Pending', summary.pendingCount, 'text-orange-600 dark:text-orange-400'],
            ['Avg Rating', `${summary.avgRating.toFixed(1)} ★`, 'text-indigo-600 dark:text-indigo-400'],
          ].map(([label, val, cls]) => (
            <div key={String(label)} className="p-4 rounded-2xl bg-white dark:bg-[#0c101d] border border-slate-200 dark:border-white/10 shadow-sm">
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{label}</div>
              <div className={`text-xl font-extrabold mt-1 ${cls}`}>{val}</div>
            </div>
          ))}
        </div>

        {/* Toolbar & Bulk Actions */}
        <div className="bg-white dark:bg-[#0c101d] border border-slate-200 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search author, store, statement..." className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
              <option value="ALL">All Roles (Buyer &amp; Seller)</option>
              <option value="SELLER">Sellers Only</option>
              <option value="BUYER">Buyers Only</option>
            </select>
            <select value={sentimentFilter} onChange={(e) => setSentimentFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
              <option value="ALL">All Sentiment</option>
              <option value="POSITIVE">Positive</option>
              <option value="NEUTRAL">Neutral</option>
              <option value="NEGATIVE">Negative</option>
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
              <option value="ALL">All Statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="PENDING">Pending</option>
              <option value="HIDDEN">Hidden</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 text-xs">
              <span className="font-bold">{selectedIds.length} selected:</span>
              <button onClick={() => act({ action: 'bulk_action', ids: selectedIds, op: 'approve' }, 'Approved selected')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">Approve</button>
              <button onClick={() => act({ action: 'bulk_action', ids: selectedIds, op: 'feature_landing' }, 'Featured on landing')} className="px-2.5 py-1 rounded-lg bg-teal-600 text-white font-bold cursor-pointer">Feature Landing</button>
              <button onClick={() => act({ action: 'bulk_action', ids: selectedIds, op: 'hide' }, 'Hidden selected')} className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold cursor-pointer">Hide</button>
              <button onClick={() => act({ action: 'bulk_action', ids: selectedIds, op: 'delete' }, 'Deleted selected')} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer">Delete</button>
              <button onClick={() => setSelected({})} className="ml-auto text-slate-500 hover:underline cursor-pointer">Clear</button>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[920px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-2"><input type="checkbox" checked={rows.length > 0 && selectedIds.length === rows.length} onChange={(e) => {
                    const next: Record<string, boolean> = {};
                    if (e.target.checked) rows.forEach((r) => { next[r.id] = true; });
                    setSelected(next);
                  }} /></th>
                  <th className="py-3 px-3">Author &amp; Avatar</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Store</th>
                  <th className="py-3 px-3">Rating</th>
                  <th className="py-3 px-3">Sentiment</th>
                  <th className="py-3 px-3">Statement</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={9} className="py-10 text-center text-slate-500">Loading testimonials...</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={9} className="py-10 text-center text-slate-500">No testimonials found.</td></tr>
                ) : rows.map((t) => {
                  const initials = (t.authorName || 'U').split(/\s+/).map((x) => x[0] || '').join('').slice(0, 2).toUpperCase();
                  return (
                    <tr key={t.id} className="border-b border-slate-100 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                      <td className="py-3 px-2"><input type="checkbox" checked={Boolean(selected[t.id])} onChange={(e) => setSelected((p) => ({ ...p, [t.id]: e.target.checked }))} /></td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          {t.authorAvatarUrl ? (
                            <img src={t.authorAvatarUrl} alt={t.authorName} className="w-9 h-9 rounded-full object-cover border border-emerald-500/40 shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-500 text-white font-bold text-[11px] flex items-center justify-center shrink-0">{initials}</div>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold truncate max-w-[160px]">{t.authorName}</div>
                            <div className="text-[10px] text-slate-500 truncate max-w-[160px]">{t.authorLocation || t.authorRole || ''}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${t.authorType === 'SELLER' ? 'bg-purple-500/15 text-purple-600 dark:text-purple-300' : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'}`}>{t.authorType}</span></td>
                      <td className="py-3 px-3 text-[11px] font-mono">{t.storeName || t.storeId}</td>
                      <td className="py-3 px-3 text-amber-500 font-bold whitespace-nowrap">{'★'.repeat(t.rating)} ({t.rating})</td>
                      <td className="py-3 px-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${t.sentiment === 'POSITIVE' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : t.sentiment === 'NEGATIVE' ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'}`}>{t.sentiment}</span></td>
                      <td className="py-3 px-3 max-w-[280px]">
                        {t.title && <div className="font-semibold truncate">{t.title}</div>}
                        <div className="text-slate-600 dark:text-slate-300 line-clamp-2">{t.statement}</div>
                      </td>
                      <td className="py-3 px-3"><span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-200 dark:bg-white/10">{t.status}</span></td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button onClick={() => act({ action: t.featuredLanding ? 'unfeature_landing' : 'feature_landing', id: t.id })} className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${t.featuredLanding ? 'bg-teal-600 text-white' : 'bg-slate-200 dark:bg-white/10'}`}>{t.featuredLanding ? '★ Landing' : 'Landing'}</button>
                          {t.status !== 'PUBLISHED' ? (
                            <button onClick={() => act({ action: 'approve', id: t.id })} className="px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-600 text-white cursor-pointer">Approve</button>
                          ) : (
                            <button onClick={() => act({ action: 'hide', id: t.id })} className="px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 cursor-pointer">Hide</button>
                          )}
                          <button onClick={() => { if (confirm('Delete testimonial?')) act({ action: 'delete', id: t.id }, 'Deleted'); }} className="px-2 py-1 rounded-lg text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 cursor-pointer">Del</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Testimonial Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0c101d] border border-slate-200 dark:border-white/10 p-6 space-y-3 text-xs shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Add Testimonial</h2>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">✕</button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select value={form.authorType} onChange={(e) => setForm((p) => ({ ...p, authorType: e.target.value as any, storeId: e.target.value === 'SELLER' ? 'platform' : 'artisancrafts' }))} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                <option value="SELLER">Seller (Landing Page)</option>
                <option value="BUYER">Buyer (Landing + Storefront)</option>
              </select>
              <input value={form.storeId} onChange={(e) => setForm((p) => ({ ...p, storeId: e.target.value }))} placeholder="Store ID / slug" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
              <input required value={form.authorName} onChange={(e) => setForm((p) => ({ ...p, authorName: e.target.value }))} placeholder="Author Name" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
              <input value={form.authorLocation} onChange={(e) => setForm((p) => ({ ...p, authorLocation: e.target.value }))} placeholder="City, State" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
              <input value={form.authorRole} onChange={(e) => setForm((p) => ({ ...p, authorRole: e.target.value }))} placeholder="Role / Title" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
              <select value={form.rating} onChange={(e) => setForm((p) => ({ ...p, rating: Number(e.target.value) }))} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                <option value={5}>5 Stars (Positive)</option>
                <option value={4}>4 Stars (Positive)</option>
                <option value={3}>3 Stars (Neutral)</option>
                <option value={2}>2 Stars (Negative)</option>
                <option value={1}>1 Star (Negative)</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input value={form.authorAvatarUrl} onChange={(e) => setForm((p) => ({ ...p, authorAvatarUrl: e.target.value }))} placeholder="Avatar URL or upload →" className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
              <label className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/10 font-bold cursor-pointer">Upload<input type="file" accept="image/*" className="hidden" onChange={(e) => handleAvatarUpload(e.target.files?.[0])} /></label>
            </div>
            <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="Headline (optional)" className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
            <textarea required minLength={8} rows={3} value={form.statement} onChange={(e) => setForm((p) => ({ ...p, statement: e.target.value }))} placeholder="Testimonial statement..." className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.featuredLanding} onChange={(e) => setForm((p) => ({ ...p, featuredLanding: e.target.checked }))} /> Feature on Parent Landing</label>
              {form.authorType === 'BUYER' && <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.featuredStorefront} onChange={(e) => setForm((p) => ({ ...p, featuredStorefront: e.target.checked }))} /> Feature on Storefront</label>}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">Save &amp; Publish</button>
            </div>
          </form>
        </div>
      )}

      {toast && <div className="fixed bottom-5 right-5 z-[100] px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-2xl">{toast}</div>}
    </div>
  );
}
