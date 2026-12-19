'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePlatformTheme } from '@/components/theme/PlatformThemeProvider';

interface KycDoc { label: string; url: string; mimeType?: string; fileName?: string }
interface KycRow {
  rank: number; storeId: string; slug: string; name: string; url: string; logoUrl: string;
  ownerName: string; phone: string; email: string; locations: string[];
  kycStatus: string; bankStatus: string; bankName: string; bankMasked: string;
  readinessScore: number; documents: KycDoc[]; documentsCount: number;
  docs: { aadhaar: boolean; pan: boolean; cheque: boolean; gst: boolean; licence: boolean };
  missingRequired: string[]; missingOptional: string[]; accountStatus: string;
}
interface KycStats {
  total: number; verified: number; inReview: number; actionRequired: number; unknown: number;
  bankVerified: number; bankPending: number; bankNotAdded: number; completeDocs: number;
  missingAadhaar: number; missingPan: number; missingCheque: number;
}

const fmt = (n: number) => new Intl.NumberFormat('en-IN').format(n || 0);
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const STATUS_STYLE: Record<string, string> = {
  VERIFIED: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
  IN_REVIEW: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
  ACTION_REQUIRED: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40',
};
const STATUS_LABEL: Record<string, string> = { VERIFIED: 'Verified', IN_REVIEW: 'In Review', ACTION_REQUIRED: 'Action Required', UNKNOWN: 'Not Submitted' };

export default function AdminKycPage() {
  const [rows, setRows] = useState<KycRow[]>([]);
  const [stats, setStats] = useState<KycStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState('');
  const [query, setQuery] = useState('');
  const [statusF, setStatusF] = useState('all');
  const [bankF, setBankF] = useState('all');
  const [docsF, setDocsF] = useState('all');
  const [sort, setSort] = useState('priority');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notified, setNotified] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [embedded, setEmbedded] = useState(false);
  const { setThemeMode } = usePlatformTheme();
  const tableWrapRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/admin/kyc-registry', { cache: 'no-store', credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load KYC registry');
      const scrollTop = tableWrapRef.current?.scrollTop || 0;
      setRows(Array.isArray(data.rows) ? data.rows : []);
      setStats(data.stats || null);
      setUpdatedAt(new Date(data.generatedAt || Date.now()).toLocaleTimeString('en-IN'));
      setError('');
      requestAnimationFrame(() => { if (tableWrapRef.current) tableWrapRef.current.scrollTop = scrollTop; });
    } catch (e: any) {
      setError(e?.message || 'Failed to load KYC registry');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const authRes = await fetch('/api/admin/auth', { cache: 'no-store', credentials: 'same-origin' });
        const authData = await authRes.json().catch(() => ({}));
        if (!authRes.ok || !authData.authenticated) {
          window.location.href = '/admin/login?next=/admin/kyc';
          return;
        }
      } catch {}
      load();
    })();
    const t = setInterval(() => { if (!document.hidden) load(true); }, 30000);
    const onRt = () => { if (!document.hidden) load(true); };
    window.addEventListener('sellerhub:realtime', onRt);
    return () => {
      clearInterval(t);
      window.removeEventListener('sellerhub:realtime', onRt);
    };
  }, [load]);

  // Console embed mode (?embed=admin + theme sync from the SuperAdmin shell)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('embed') === 'admin') setEmbedded(true);
      const t = params.get('theme');
      if (t === 'light' || t === 'dark') setThemeMode(t as 'light' | 'dark');
    } catch {}
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d: any = e.data;
      if (d?.type === 'sellerhub-theme-sync' && (d.mode === 'light' || d.mode === 'dark')) setThemeMode(d.mode);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [load]);

  // Embedded: report content height so the parent console scrolls (no inner scrollbar)
  useEffect(() => {
    if (!embedded) return;
    const post = () => {
      try {
        const h = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0);
        window.parent.postMessage({ type: 'sellerhub-embed-height', frameId: 'admin-kyc-frame', height: h }, window.location.origin);
      } catch {}
    };
    post();
    const t = setTimeout(post, 600);
    const ro = typeof ResizeObserver !== 'undefined' && document.body ? new ResizeObserver(() => post()) : null;
    if (ro && document.body) ro.observe(document.body);
    window.addEventListener('resize', post);
    return () => { if (ro) ro.disconnect(); window.removeEventListener('resize', post); clearTimeout(t); };
  }, [embedded, rows, stats, expanded]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (statusF !== 'all' && r.kycStatus !== statusF) return false;
      if (bankF !== 'all' && r.bankStatus !== bankF) return false;
      if (docsF === 'complete' && r.missingRequired.length) return false;
      if (docsF === 'missing-aadhaar' && r.docs.aadhaar) return false;
      if (docsF === 'missing-pan' && r.docs.pan) return false;
      if (docsF === 'missing-cheque' && r.docs.cheque) return false;
      if (!q) return true;
      return [r.storeId, r.slug, r.name, r.ownerName, r.phone, r.email, (r.locations || []).join(' ')].join(' ').toLowerCase().includes(q);
    });
    const prio = (s: string) => (s === 'ACTION_REQUIRED' ? 0 : s === 'IN_REVIEW' ? 1 : s === 'VERIFIED' ? 3 : 2);
    list.sort((a, b) =>
      sort === 'missing' ? b.missingRequired.length - a.missingRequired.length || a.name.localeCompare(b.name)
      : sort === 'readiness' ? a.readinessScore - b.readinessScore || a.name.localeCompare(b.name)
      : sort === 'name' ? a.name.localeCompare(b.name)
      : sort === 'rank' ? a.rank - b.rank
      : prio(a.kycStatus) - prio(b.kycStatus) || b.missingRequired.length - a.missingRequired.length || a.name.localeCompare(b.name));
    return list;
  }, [rows, query, statusF, bankF, docsF, sort]);

  const keyOf = (r: KycRow) => `${r.storeId}|${r.slug}`;
  const targetRows = () => {
    const sel = rows.filter((r) => selected.has(keyOf(r)));
    return sel.length ? sel : visible;
  };

  const toggleSel = (r: KycRow, on: boolean) => setSelected((prev) => {
    const next = new Set(prev);
    if (on) next.add(keyOf(r)); else next.delete(keyOf(r));
    return next;
  });
  const toggleAll = (on: boolean) => setSelected((prev) => {
    const next = new Set(prev);
    visible.forEach((r) => { if (on) next.add(keyOf(r)); else next.delete(keyOf(r)); });
    return next;
  });

  const say = (msg: string) => { setNotice(msg); window.setTimeout(() => setNotice(''), 4500); };

  async function notify(r: KycRow, channel: 'sms' | 'whatsapp' | 'email') {
    const key = `${r.storeId}|${channel}`;
    if (notified[key] || busy[key]) return;
    setBusy((p) => ({ ...p, [key]: true }));
    try {
      const res = await fetch('/api/admin/kyc-registry/notify', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
        body: JSON.stringify({ storeId: r.storeId, slug: r.slug, channel }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.success) throw new Error(d.error || 'notify failed');
      if (!d.sent) {
        say(d.error === 'no-kyc-issues' ? `${r.name}: no open KYC issues right now.`
          : d.error === 'missing-phone' ? `${r.name}: mobile number not on file.`
          : d.error === 'missing-email' ? `${r.name}: email not on file.`
          : `${r.name}: could not notify via ${channel}.`);
        return;
      }
      setNotified((p) => ({ ...p, [key]: true }));
      say(`${channel === 'sms' ? 'SMS' : channel === 'whatsapp' ? 'WhatsApp' : 'Email'} reminder sent to ${r.name}.`);
    } catch (e: any) {
      say(e?.message || 'Notify failed — please retry.');
    } finally {
      setBusy((p) => ({ ...p, [key]: false }));
    }
  }

  function csvFor(list: KycRow[]) {
    const head = ['Rank', 'Store ID', 'Store', 'Location', 'Owner', 'Mobile', 'Email', 'KYC Status', 'Bank Status', 'Bank', 'Readiness %', 'Documents', 'Missing Required', 'Account Status'];
    const q = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = [head.join(',')];
    list.forEach((r) => lines.push([r.rank, r.storeId, r.name, (r.locations || []).join('; '), r.ownerName, r.phone, r.email, r.kycStatus, r.bankStatus, r.bankName, r.readinessScore, r.documentsCount, r.missingRequired.join('; '), r.accountStatus].map(q).join(',')));
    return lines.join('\n');
  }
  function downloadCsv() {
    const list = targetRows();
    const url = URL.createObjectURL(new Blob([csvFor(list)], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a'); a.href = url; a.download = 'vendor-kyc.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 800);
    say(`${list.length} store(s) exported to CSV.`);
  }
  function printReport(pdf = false) {
    const list = targetRows();
    const s = stats || ({} as KycStats);
    const body = list.map((r) => `<tr>${[r.name, r.ownerName || '—', r.phone || '—', r.email || '—', r.kycStatus, r.bankStatus, r.readinessScore + '%', r.missingRequired.join(', ') || 'Complete'].map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Vendor KYC Report</title><style>body{font-family:Arial,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0 0 4px}.bar{height:8px;border-radius:99px;background:linear-gradient(90deg,#f59e0b,#10b981,#06b6d4);margin:10px 0 16px}p{font-size:12px;color:#444}table{border-collapse:collapse;width:100%;font-size:11px}th,td{border:1px solid #ccc;padding:5px 6px;text-align:left}th{background:#fffbeb}</style></head><body><h1>SellerHub — Vendor KYC Report${pdf ? ' (PDF)' : ''}</h1><p>Generated ${new Date().toLocaleString('en-IN')} · ${fmt(s.total || list.length)} stores · ${fmt(s.verified || 0)} verified · ${fmt(s.actionRequired || 0)} action required · ${list.length} row(s) in report</p><div class="bar"></div><table><thead><tr>${['Store', 'Owner', 'Mobile', 'Email', 'KYC Status', 'Bank Status', 'Readiness', 'Missing'].map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></body></html>`;
    const w = window.open('', '_blank');
    if (!w) { say('Print blocked — please allow popups.'); return; }
    w.document.write(html); w.document.close(); w.focus();
    setTimeout(() => w.print(), 350);
    if (pdf) say('In the print window choose “Save as PDF” to download.');
  }
  async function shareReport() {
    const list = targetRows(); const s = stats || ({} as KycStats);
    const text = `SellerHub Vendor KYC — ${fmt(s.total || list.length)} stores · ${fmt(s.verified || 0)} verified · ${fmt(s.inReview || 0)} in review · ${fmt(s.actionRequired || 0)} action required · ${fmt(s.bankVerified || 0)} bank verified · ${list.length} row(s)`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Vendor KYC', text }); return; }
      throw new Error('no-share');
    } catch (e: any) {
      if (e?.name === 'AbortError') return;
      try { await navigator.clipboard.writeText(text); say('Summary copied to clipboard.'); }
      catch { say('Share unavailable in this browser.'); }
    }
  }

  const donut = useMemo(() => {
    if (!stats) return null;
    const segs = [
      { v: stats.verified, c: '#10b981', label: 'Verified' },
      { v: stats.inReview, c: '#f59e0b', label: 'In review' },
      { v: stats.actionRequired, c: '#f43f5e', label: 'Action needed' },
      { v: stats.unknown, c: '#64748b', label: 'Not submitted' },
    ];
    const R = 52, C = 2 * Math.PI * R, sum = segs.reduce((a, x) => a + x.v, 0) || 1;
    let off = 0;
    const paths = segs.map((x) => {
      const len = (x.v / sum) * C; const start = off; off += len;
      return x.v > 0 ? <circle key={x.label} cx="70" cy="70" r={R} fill="none" stroke={x.c} strokeWidth="16" strokeDasharray={`${Math.max(0, len - 2).toFixed(1)} ${C.toFixed(1)}`} strokeDashoffset={(-start).toFixed(1)}><title>{x.label}: {x.v}</title></circle> : null;
    });
    return { segs, paths, pct: stats.total > 0 ? Math.round((stats.verified / stats.total) * 100) : 0 };
  }, [stats]);

  const pipeline = useMemo(() => {
    if (!stats) return [];
    const t = Math.max(1, stats.total);
    const present = (missing: number) => Math.max(0, stats.total - missing);
    return [
      { label: 'KYC verified', v: stats.verified, c: '#10b981' },
      { label: 'Bank verified', v: stats.bankVerified, c: '#06b6d4' },
      { label: 'Documents complete', v: stats.completeDocs, c: '#818cf8' },
      { label: 'Aadhaar on file', v: present(stats.missingAadhaar), c: '#f59e0b' },
      { label: 'PAN on file', v: present(stats.missingPan), c: '#f43f5e' },
      { label: 'Cancelled cheque on file', v: present(stats.missingCheque), c: '#34d399' },
    ].map((x) => ({ ...x, pct: Math.round((x.v / t) * 100) }));
  }, [stats]);

  const docPill = (ok: boolean, label: string) => (
    <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${ok ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300'}`}>{ok ? '✓' : '✕'} {label}</span>
  );

  const statCard = (label: string, value: string, sub: string, color: string) => (
    <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60 p-4">
      <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`mt-1 text-2xl font-black ${color}`}>{value}</div>
      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{sub}</div>
    </div>
  );

  return (
    <main className={`min-h-screen bg-slate-100 text-slate-900 dark:bg-[#090D16] dark:text-slate-100 ${embedded ? 'p-3' : 'p-4 md:p-8'}`}>
      <style>{`@keyframes kycRowIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}#kyc-page-tbody tr{animation:kycRowIn .4s cubic-bezier(.22,1,.36,1) backwards;transition:background-color .15s ease}@media (prefers-reduced-motion: reduce){#kyc-page-tbody tr{animation:none!important}}${embedded ? '#kyc-page-aside,#kyc-page-header,#kyc-page-footer{display:none!important}' : ''}

/* Admin KYC Page - Grid/Flex Child Overflow Protection */
#kyc-page-tbody td,
#kyc-page-tbody th {
  min-width: 0;
  overflow-wrap: break-word;
  word-break: normal;
}

#kyc-page-aside {
  min-width: 0;
  max-width: 100%;
}
#kyc-page-aside > * {
  min-width: 0;
  max-width: 100%;
}

#kyc-page-header {
  min-width: 0;
}
#kyc-page-header > * {
  min-width: 0;
}

.grid {
  min-width: 0 !important;
}
.grid > * {
  min-width: 0 !important;
  max-width: 100% !important;
}

@media (max-width: 1023px) {
  .grid.grid-cols-2, .grid.grid-cols-3, .grid.grid-cols-6 {
    gap: 1rem !important;
  }
}

@media (max-width: 767px) {
  .grid.grid-cols-2, .grid.grid-cols-3, .grid.grid-cols-6 {
    gap: 0.75rem !important;
  }
  .statCard {
    padding: 1rem !important;
  }
}

.table-wrap {
  min-width: 0 !important;
  overflow-x: auto !important;
  -webkit-overflow-scrolling: touch;
}`}</style>
      <div className="mx-auto max-w-[1600px]">
        <div className="flex items-start gap-5">
          <aside id="kyc-page-aside" className="sticky top-20 hidden max-h-[calc(100vh-6rem)] w-60 shrink-0 flex-col gap-1 overflow-y-auto rounded-2xl border border-white/10 bg-gradient-to-b from-[#0d1526] to-[#0a101d] p-3 text-slate-200 shadow-xl lg:flex" aria-label="SuperAdmin sections">
            <div className="flex items-center gap-2.5 px-1.5 pb-3 pt-1">
              <img src="/static/sellerhub-logo.svg" alt="SellerHub Logo" className="h-9 w-9 shrink-0 rounded-xl border border-indigo-400/40 bg-white/10 object-contain p-1.5" />
              <div className="min-w-0 leading-none">
                <div className="truncate text-sm font-extrabold tracking-tight text-white">SellerHub Admin</div>
                <div className="mt-1 text-[9px] font-bold uppercase tracking-widest text-indigo-300">SuperAdmin Console</div>
              </div>
            </div>
            <nav className="space-y-1 text-xs font-semibold">
              <a href="/admin" className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-slate-300 transition hover:bg-white/[0.06] hover:text-white"><span>Overview</span></a>
              <a href="/admin#stores" className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-slate-300 transition hover:bg-white/[0.06] hover:text-white"><span>Registered Stores</span>{stats ? <span className="rounded-full border border-emerald-500/30 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">{fmt(stats.total)} Live</span> : null}</a>
              <a href="/admin#ranking" className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-slate-300 transition hover:bg-white/[0.06] hover:text-white"><span>Store Ranking</span></a>
              <a href="/admin/kyc" aria-current="page" className="flex items-center justify-between gap-2 rounded-xl border-l-4 border-indigo-400 bg-gradient-to-r from-indigo-600/25 via-violet-600/15 to-transparent px-3 py-2.5 text-white shadow-sm"><span>Vendor KYC Queue</span>{stats ? <span className="rounded-full border border-orange-500/30 bg-orange-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-orange-300">{fmt(Math.max(0, stats.total - stats.verified))}</span> : null}</a>
              <a href="/admin#operations" className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-slate-300 transition hover:bg-white/[0.06] hover:text-white"><span>Ops &amp; Payouts</span></a>
              <a href="/admin/security" className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-slate-300 transition hover:bg-white/[0.06] hover:text-white"><span>Security &amp; 2FA</span></a>
            </nav>
            {stats && (
              <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-[11px]">
                <div className="flex items-center justify-between"><span className="text-slate-400">Verified</span><strong className="font-mono text-emerald-300">{fmt(stats.verified)}</strong></div>
                <div className="flex items-center justify-between"><span className="text-slate-400">Action needed</span><strong className="font-mono text-rose-300">{fmt(stats.actionRequired)}</strong></div>
                <div className="flex items-center justify-between"><span className="text-slate-400">Bank verified</span><strong className="font-mono text-cyan-300">{fmt(stats.bankVerified)}</strong></div>
              </div>
            )}
            <a href="/admin" className="mt-4 inline-flex min-h-[36px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-3 text-xs font-bold text-white shadow-md transition hover:brightness-110">← Back to Console</a>
          </aside>
          <div className="min-w-0 flex-1">
        <div id="kyc-page-header" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex flex-wrap items-center gap-3.5 min-w-0">
            <img src="/static/sellerhub-logo.svg" alt="SellerHub Logo" className="h-11 w-11 shrink-0 rounded-2xl border border-indigo-500/30 bg-slate-200 dark:bg-white/10 object-contain p-2" />
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <a href="/admin" className="transition hover:text-slate-900 dark:hover:text-white">Admin Console</a>
                <span>/</span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">Vendor KYC Queue</span>
                <span className="rounded-full border border-indigo-500/30 bg-indigo-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300">ADMIN</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Vendor KYC Queue</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Seller verification, documents and bank readiness · live from the KYC registry · scope: all registered stores</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400" role="status">{updatedAt ? `Updated ${updatedAt} · auto-refresh 30s` : ''}</span>
            <button type="button" onClick={() => load()} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900/70 px-3 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">↻ Refresh</button>
          </div>
        </div>

        {notice && <div className="mt-3 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-200" role="status">{notice}</div>}
        {error && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300" role="alert">
            <span>Could not load KYC registry. {rows.length ? 'Showing last known values.' : ''}</span>
            <button type="button" onClick={() => load()} className="min-h-[32px] rounded-lg bg-rose-600 px-3 text-[11px] font-bold text-white">Retry</button>
          </div>
        )}

        {stats && (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            {statCard('Total Stores', fmt(stats.total), 'registered sellers', 'text-slate-900 dark:text-slate-100')}
            {statCard('Verified', fmt(stats.verified), `${donut?.pct ?? 0}% of stores`, 'text-emerald-700 dark:text-emerald-300')}
            {statCard('In Review', fmt(stats.inReview), 'awaiting decision', 'text-amber-700 dark:text-amber-300')}
            {statCard('Action Needed', fmt(stats.actionRequired), 'seller must fix', 'text-rose-700 dark:text-rose-300')}
            {statCard('Bank Verified', fmt(stats.bankVerified), `${fmt(stats.bankPending)} pending · ${fmt(stats.bankNotAdded)} not added`, 'text-cyan-700 dark:text-cyan-300')}
            {statCard('Docs Complete', fmt(stats.completeDocs), 'all required uploaded', 'text-indigo-700 dark:text-indigo-300')}
          </div>
        )}

        {stats && donut && (
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60 p-4">
              <h2 className="text-[15px] font-extrabold tracking-tight">KYC status distribution</h2>
              <div className="mt-2 flex flex-wrap items-center gap-4">
                <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label={`KYC verified ${donut.pct} percent`} className="shrink-0 text-slate-800 dark:text-slate-100">
                  <g transform="rotate(-90 70 70)">{donut.paths}</g>
                  <text x="70" y="66" textAnchor="middle" fontSize="10" fill="#94a3b8">verified</text>
                  <text x="70" y="84" textAnchor="middle" fontSize="19" fontWeight="800" fill="currentColor">{donut.pct}%</text>
                </svg>
                <div className="min-w-[180px] flex-1 space-y-1.5 text-xs">
                  {donut.segs.map((x) => (
                    <div key={x.label} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: x.c }} />
                      <span className="flex-1 text-slate-600 dark:text-slate-300">{x.label}</span>
                      <strong className="font-mono">{fmt(x.v)}</strong>
                      <span className="w-12 text-right font-mono text-slate-500 dark:text-slate-400">{stats.total ? Math.round((x.v / stats.total) * 100) : 0}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60 p-4">
              <h2 className="text-[15px] font-extrabold tracking-tight">Verification pipeline</h2>
              <div className="mt-3 space-y-2.5">
                {pipeline.map((x, i) => (
                  <div key={x.label} className="flex items-center gap-2 text-[11px]">
                    <span className="w-28 sm:w-44 shrink-0 truncate text-slate-600 dark:text-slate-300" title={x.label}>{x.label}</span>
                    <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <span className="block h-full rounded-full transition-all duration-700" style={{ width: `${x.pct}%`, background: x.c, transitionDelay: `${i * 70}ms` }} />
                    </span>
                    <span className="w-20 shrink-0 text-right font-mono text-slate-600 dark:text-slate-300">{fmt(x.v)} · {x.pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search store, owner, email, mobile…" aria-label="Search KYC registry" className="min-h-[36px] min-w-[170px] flex-1 rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900/70 px-3 text-xs text-slate-900 dark:text-slate-100 outline-none placeholder:text-slate-500 focus:border-indigo-400" />
          <select value={statusF} onChange={(e) => setStatusF(e.target.value)} aria-label="Filter by KYC status" className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-900 text-xs font-semibold">
            <option value="all">All KYC Statuses</option><option value="VERIFIED">Verified</option><option value="IN_REVIEW">In Review</option><option value="ACTION_REQUIRED">Action Required</option><option value="UNKNOWN">Not Submitted</option>
          </select>
          <select value={bankF} onChange={(e) => setBankF(e.target.value)} aria-label="Filter by bank status" className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-900 text-xs font-semibold">
            <option value="all">All Banks</option><option value="VERIFIED">Bank Verified</option><option value="PENDING">Bank Pending</option><option value="NOT_ADDED">Bank Not Added</option>
          </select>
          <select value={docsF} onChange={(e) => setDocsF(e.target.value)} aria-label="Filter by documents" className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-900 text-xs font-semibold">
            <option value="all">All Documents</option><option value="complete">Complete Required</option><option value="missing-aadhaar">Missing Aadhaar</option><option value="missing-pan">Missing PAN</option><option value="missing-cheque">Missing Cheque</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort KYC registry" className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-900 text-xs font-semibold">
            <option value="priority">Sort: Action Needed First</option><option value="missing">Sort: Most Missing Docs</option><option value="readiness">Sort: Lowest Readiness</option><option value="name">Sort: Store A–Z</option><option value="rank">Sort: Rank</option>
          </select>
          <span className="hidden text-[11px] font-bold text-slate-500 dark:text-slate-400 xl:inline">Bulk:</span>
          <span className="text-[11px] font-mono font-bold text-cyan-700 dark:text-cyan-300">{selected.size} selected</span>
          <button type="button" onClick={downloadCsv} className="inline-flex min-h-[36px] items-center rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-500">CSV</button>
          <button type="button" onClick={() => printReport(false)} className="inline-flex min-h-[36px] items-center rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-500">Print</button>
          <button type="button" onClick={() => printReport(true)} className="inline-flex min-h-[36px] items-center rounded-lg bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-500">PDF</button>
          <button type="button" onClick={shareReport} className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900/70 px-3 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">Share</button>
          <span className="ml-auto text-[11px] font-mono text-slate-500 dark:text-slate-400">{fmt(visible.length)} shown · {fmt(rows.length)} total</span>
        </div>

        <div ref={tableWrapRef} className={`mt-3 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40 ${embedded ? 'overflow-x-auto' : 'max-h-[62vh] overflow-auto'}`}>
          {loading && !rows.length ? (
            <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-200 dark:bg-white/5" />)}</div>
          ) : !visible.length ? (
            <div className="p-10 text-center"><p className="font-bold">No stores match.</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Try clearing search or filters.</p></div>
          ) : (
            <table className="w-full min-w-[1180px] border-collapse text-left text-xs" style={{ tableLayout: 'fixed' }}>
              <colgroup>{[3, 4, 14, 12, 10, 15, 20, 10, 12].map((w, i) => <col key={i} style={{ width: `${w}%` }} />)}</colgroup>
              <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-900">
                <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:text-slate-400 [&amp;_th]:whitespace-nowrap">
                  <th className="px-2 py-2.5 text-center"><input type="checkbox" aria-label="Select all visible stores" checked={visible.length > 0 && visible.every((r) => selected.has(keyOf(r)))} onChange={(e) => toggleAll(e.target.checked)} /></th>
                  <th className="px-2 py-2.5 text-center">Rank</th><th className="px-2 py-2.5">Store</th><th className="px-2 py-2.5">Owner</th><th className="px-2 py-2.5">Mobile</th><th className="px-2 py-2.5">Email</th><th className="px-2 py-2.5">Documents</th><th className="px-2 py-2.5 text-center">KYC / Bank</th><th className="px-2 py-2.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody id="kyc-page-tbody" className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                {visible.map((r, i) => {
                  const k = keyOf(r);
                  const isOpen = expanded === k;
                  const nBtn = (channel: 'sms' | 'whatsapp' | 'email', label: string, ok: boolean, cls: string) => {
                    const nk = `${r.storeId}|${channel}`;
                    const done = !!notified[nk];
                    return (
                      <button key={channel} type="button" disabled={done || !ok || busy[nk]} onClick={() => notify(r, channel)} title={done ? 'Reminder sent' : !ok ? 'No contact on file' : `Send reminder via ${label}`} aria-label={`Send reminder via ${label} to ${r.name}`}
                        className={`inline-flex h-7 min-w-0 items-center justify-center overflow-hidden whitespace-nowrap rounded-lg border px-1 text-[10px] font-extrabold leading-none ${cls} ${done ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300' : ''} disabled:opacity-40`}>{done ? '✓ ' : ''}{label}</button>
                    );
                  };
                  return (
                    <React.Fragment key={k}>
                      <tr className="transition-colors odd:bg-slate-50 hover:bg-indigo-500/10 dark:odd:bg-white/[0.02]" style={{ animationDelay: `${Math.min(i * 25, 300)}ms` }}>
                        <td className="px-2 py-2 text-center align-middle"><input type="checkbox" checked={selected.has(k)} onChange={(e) => toggleSel(r, e.target.checked)} aria-label={`Select ${r.name}`} /></td>
                        <td className="px-2 py-2 text-center align-middle font-mono font-bold text-slate-600 dark:text-slate-300">#{r.rank}</td>
                        <td className="px-2 py-2 align-middle">
                          <div className="flex min-w-0 items-center gap-2">
                            {r.logoUrl ? <img src={r.logoUrl} alt="" loading="lazy" className="h-8 w-8 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-white/10" onError={(e) => { (e.currentTarget as HTMLImageElement).remove(); }} /> : null}
                            <div className="min-w-0">
                              <div className="truncate font-bold text-slate-900 dark:text-slate-100" title={r.name}>{r.name}</div>
                              <div className="truncate font-mono text-[10px] text-indigo-700 dark:text-indigo-300">{r.storeId}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2 align-middle">
                          <div className="truncate font-semibold text-slate-800 dark:text-slate-200" title={r.ownerName}>{r.ownerName || '—'}</div>
                          <div className="truncate text-[10px] text-slate-500 dark:text-slate-400" title={(r.locations || []).join('; ')}>{(r.locations || [])[0] || '—'}</div>
                        </td>
                        <td className="whitespace-nowrap px-2 py-2 align-middle text-slate-600 dark:text-slate-300">{r.phone || '—'}</td>
                        <td className="truncate px-2 py-2 align-middle text-slate-600 dark:text-slate-300" title={r.email}>{r.email || '—'}</td>
                        <td className="px-2 py-2 align-middle">
                          <div className="flex flex-wrap gap-1">{docPill(r.docs.aadhaar, 'Aadhaar')}{docPill(r.docs.pan, 'PAN')}{docPill(r.docs.cheque, 'Cheque')}{docPill(r.docs.gst, 'GST')}{docPill(r.docs.licence, 'Licence')}</div>
                          <div className="mt-1 truncate text-[10px] text-slate-500 dark:text-slate-400">{r.documentsCount} uploaded{r.missingRequired.length ? ` · missing: ${r.missingRequired.join(', ')}` : ' · complete'}</div>
                        </td>
                        <td className="px-2 py-2 text-center align-middle">
                          <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-extrabold ${STATUS_STYLE[r.kycStatus] || 'border-slate-500/40 bg-slate-500/15 text-slate-600 dark:text-slate-300'}`}>{STATUS_LABEL[r.kycStatus] || r.kycStatus}</span>
                          <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">{r.bankStatus === 'VERIFIED' ? <span className="font-bold text-emerald-700 dark:text-emerald-300">Bank ✓ {r.bankName || ''}</span> : r.bankStatus === 'PENDING' ? <span className="font-bold text-amber-700 dark:text-amber-300">Bank pending</span> : 'Bank not added'}</div>
                          <div className="mx-auto mt-1 h-1.5 w-14 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full bg-cyan-400 transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, r.readinessScore))}%` }} /></div>
                          <div className="text-[9px] font-mono text-slate-500 dark:text-slate-400">{r.readinessScore}% ready</div>
                        </td>
                        <td className="px-2 py-2 align-middle">
                          <div className="grid grid-cols-3 gap-1">
                            {nBtn('sms', 'SMS', !!r.phone, 'border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-500/25')}
                            {nBtn('whatsapp', 'Wtsp', !!r.phone, 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25')}
                            {nBtn('email', 'Email', !!r.email, 'border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 hover:bg-fuchsia-500/25')}
                          </div>
                          <button type="button" onClick={() => setExpanded(isOpen ? null : k)} aria-expanded={isOpen} className="mt-1 inline-flex h-7 w-full items-center justify-center whitespace-nowrap overflow-hidden rounded-lg border border-indigo-400/40 bg-indigo-500/15 text-[11px] font-bold leading-none text-indigo-700 dark:text-indigo-200 hover:bg-indigo-500/25">
                            {isOpen ? 'Hide Documents' : `Documents (${r.documentsCount})`}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-indigo-500/[0.06]">
                          <td colSpan={9} className="px-3 py-2.5">
                            {r.documents?.length ? (
                              <div className="flex flex-wrap gap-1.5">
                                {r.documents.map((d, di) => (
                                  <a key={di} href={d.url} target="_blank" rel="noopener noreferrer" title={d.fileName || d.label} className="inline-flex max-w-[260px] items-center gap-1 truncate rounded-lg border border-slate-300 dark:border-white/15 bg-slate-200 dark:bg-white/5 px-2 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 hover:bg-slate-200 dark:bg-white/10">
                                    ⧉ <span className="truncate">{d.label}{d.fileName ? ` · ${d.fileName}` : ''}</span>
                                  </a>
                                ))}
                              </div>
                            ) : <span className="text-[11px] text-slate-500 dark:text-slate-400">No documents uploaded yet{r.missingRequired.length ? ` — missing: ${r.missingRequired.join(', ')}` : ''}.</span>}
                            {(r.missingOptional || []).length > 0 && <div className="mt-1.5 text-[10px] text-slate-500 dark:text-slate-400">Optional not uploaded: {r.missingOptional.join(', ')}</div>}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">Stats scope: all registered stores (same source as the KYC Registry popup). Reminders use the existing seller notify pipeline; settlement/KYC review actions remain in the SuperAdmin console.</p>
          </div>
        </div>
        <footer id="kyc-page-footer" className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>SellerHub Admin · Vendor KYC Queue{updatedAt ? ` · Updated ${updatedAt}` : ''}</span>
          <span className="flex items-center gap-3">
            <a href="/admin" className="hover:text-slate-900 dark:hover:text-white">Console</a>
            <a href="/admin#ranking" className="hover:text-slate-900 dark:hover:text-white">Store Ranking</a>
            <a href="/admin/security" className="hover:text-slate-900 dark:hover:text-white">Security</a>
            <span>© 2026 SellerHub</span>
          </span>
        </footer>
      </div>
    </main>
  );
}
