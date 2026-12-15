'use client';

import React, { useState } from 'react';

type MilestoneMap = Partial<Record<string, string>>;
type TrackOrder = {
  id: string;
  orderNumber: string;
  storeName: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  awb: string;
  total: number;
  currency: string;
  createdAt: string | null;
  shippingAddress: { city: string; state: string; postalCode: string } | null;
  items: Array<{ title: string; quantity: number; price: number }>;
  delivery: {
    carrier: string;
    awb: string;
    instructions: string;
    contactPhone: string;
    milestones: MilestoneMap;
    otpStatus: string;
    otpVerifiedAt: string | null;
  } | null;
};

const STAGES = [
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'quality_pass', label: 'Quality' },
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

function fmt(iso?: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export default function TrackPage() {
  const [order, setOrder] = useState('');
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TrackOrder | null>(null);

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch(
        `/api/buyer/orders/track?order=${encodeURIComponent(order.trim())}&contact=${encodeURIComponent(contact.trim())}`,
        { cache: 'no-store' }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Tracking lookup failed');
      setResult(data.order);
    } catch (err: any) {
      setError(err?.message || 'Tracking lookup failed');
    } finally {
      setLoading(false);
    }
  }

  const milestones: MilestoneMap = result?.delivery?.milestones || {};
  let currentIdx = -1;
  STAGES.forEach((s, i) => {
    if (milestones[s.key]) currentIdx = i;
  });
  if (result && currentIdx < 0) {
    const st = `${result.fulfillmentStatus} ${result.status}`.toLowerCase();
    currentIdx = /deliver/.test(st) && !/out/.test(st) ? 4 : /out_for|out for/.test(st) ? 3 : /ship|dispatch|fulfilled/.test(st) ? 2 : /processing/.test(st) ? 1 : 0;
  }
  const pct = currentIdx < 0 ? 0 : (currentIdx / (STAGES.length - 1)) * 80;

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="max-w-3xl mx-auto px-4 py-10 sm:py-16">
        <header className="text-center mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">SellerHub</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold mt-2">Track your parcel</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">Enter your order number and the phone or email used at checkout.</p>
        </header>

        <form onSubmit={lookup} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="track-order" className="block text-xs font-bold mb-1">Order number</label>
              <input id="track-order" value={order} onChange={(e) => setOrder(e.target.value)} required placeholder="e.g. SH-2026-91884" className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm focus:outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label htmlFor="track-contact" className="block text-xs font-bold mb-1">Phone or email</label>
              <input id="track-contact" value={contact} onChange={(e) => setContact(e.target.value)} required placeholder="Phone or email from checkout" className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-emerald-500" />
            </div>
          </div>
          <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-bold cursor-pointer">
            {loading ? 'Tracking…' : 'Track parcel'}
          </button>
          {error && <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
        </form>

        {result && (
          <section className="mt-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-5" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">#{result.orderNumber}</div>
                <div className="text-xs text-slate-500">{result.storeName} • Placed {fmt(result.createdAt)}</div>
              </div>
              <div className="text-right">
                <div className="font-extrabold">₹{Number(result.total || 0).toLocaleString('en-IN')}</div>
                <div className="text-[11px] uppercase tracking-wide text-slate-500">{String(result.fulfillmentStatus || result.status).replace(/_/g, ' ')}</div>
              </div>
            </div>

            <div className="relative flex items-start px-1 pt-1" role="img" aria-label={`Delivery progress: ${STAGES[Math.max(currentIdx, 0)]?.label || ''}`}>
              <div className="absolute left-[10%] right-[10%] top-[24px] h-1.5 rounded-full bg-slate-200 dark:bg-slate-800" />
              <div className="absolute left-[10%] top-[24px] h-1.5 rounded-full bg-emerald-500 transition-all duration-700" style={{ width: `${pct}%`, maxWidth: '80%' }} />
              {STAGES.map((s, i) => {
                const done = i < currentIdx || !!milestones[s.key];
                const current = i === currentIdx && currentIdx < STAGES.length - 1;
                return (
                  <div key={s.key} className="flex-1 flex flex-col items-center text-center relative z-10 min-w-0">
                    <div className={`w-[42px] h-[42px] rounded-full flex items-center justify-center border-2 text-base ${done ? 'bg-emerald-500 border-emerald-600 text-white' : current ? 'bg-white border-emerald-500 text-emerald-600' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-400'}`}>
                      {done && !current ? '✓' : i + 1}
                    </div>
                    <div className={`text-[10px] font-bold mt-1.5 ${done || current ? '' : 'text-slate-400'}`}>{s.label}</div>
                    <div className="text-[9px] text-slate-500 min-h-[12px]">{fmt(milestones[s.key])}</div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-[11px]">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2">
                <div className="font-bold uppercase tracking-wider text-[9px] text-slate-500">Carrier / AWB</div>
                <div className="font-semibold mt-0.5">{result.delivery?.carrier || '—'}{result.awb ? <span className="font-mono block">{result.awb}</span> : null}</div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2">
                <div className="font-bold uppercase tracking-wider text-[9px] text-slate-500">Contact</div>
                <div className="font-semibold mt-0.5">{result.delivery?.contactPhone || '—'}</div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2">
                <div className="font-bold uppercase tracking-wider text-[9px] text-slate-500">Deliver to</div>
                <div className="font-semibold mt-0.5">{result.shippingAddress ? [result.shippingAddress.city, result.shippingAddress.state].filter(Boolean).join(', ') + (result.shippingAddress.postalCode ? ` - ${result.shippingAddress.postalCode}` : '') : '—'}</div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2">
                <div className="font-bold uppercase tracking-wider text-[9px] text-slate-500">Instructions</div>
                <div className="font-semibold mt-0.5">{result.delivery?.instructions || 'Call on arrival.'}</div>
              </div>
            </div>

            {result.delivery?.otpStatus === 'verified' && (
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Delivery confirmed with OTP{result.delivery.otpVerifiedAt ? ` • ${fmt(result.delivery.otpVerifiedAt)}` : ''}</p>
            )}
            {result.delivery?.otpStatus === 'pending' && (
              <p className="text-xs text-slate-600 dark:text-slate-400">Out for delivery — the buyer’s dashboard shows the OTP to share with the delivery partner.</p>
            )}

            <ul className="text-xs space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
              {result.items.map((it, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>{it.title} × {it.quantity}</span>
                  <span className="font-bold">₹{(it.price * it.quantity).toLocaleString('en-IN')}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="text-center text-[11px] text-slate-500 mt-8">
          Signed in? Your orders with live tracking are in your <a href="/user/orders" className="underline font-semibold text-emerald-600 dark:text-emerald-400">dashboard</a>.
        </p>
      </div>
    </main>
  );
}
