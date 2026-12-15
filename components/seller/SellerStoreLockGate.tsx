'use client';

import React, { useEffect, useState } from 'react';

interface LockStatus {
  locked: boolean;
  storeId?: string;
  storeName?: string;
  ownerName?: string;
  ownerPhotoUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
}

// Frozen-dashboard lock screen shown when SuperAdmin deactivates the store.
// Fails open (renders nothing) on any fetch error so demo/unauthed flows are unaffected.
export default function SellerStoreLockGate() {
  const [status, setStatus] = useState<LockStatus | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () => {
      fetch('/api/seller/lock-status', { cache: 'no-store', credentials: 'same-origin' })
        .then((r) => r.json())
        .then((d) => { if (alive && d && d.success) setStatus(d); })
        .catch(() => {});
    };
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  if (!status?.locked) return null;

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="seller-lock-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-rose-500/30 bg-white p-8 text-center shadow-2xl dark:bg-slate-900">
        <img src="/static/sellerhub-logo.svg" alt="SellerHub" className="mx-auto h-12 w-12 object-contain" />
        <div className="mx-auto mt-5 flex h-16 w-16 items-center justify-center rounded-full bg-rose-500/15 text-rose-500">
          <span className="material-symbols-outlined text-3xl notranslate" translate="no">lock</span>
        </div>
        <h2 id="seller-lock-title" className="mt-4 text-xl font-black tracking-tight text-slate-900 dark:text-white">
          Your store has been locked
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          {status.storeName ? (
            <>
              <span className="font-semibold text-slate-700 dark:text-slate-200">{status.storeName}</span> is currently
              deactivated by SellerHub Super Admin. Your seller dashboard is frozen until the store is reactivated.
            </>
          ) : (
            <>Your seller dashboard is frozen until the store is reactivated by SellerHub Super Admin.</>
          )}
        </p>

        {(status.ownerPhotoUrl || status.ownerName) && (
          <div className="mt-5 flex items-center justify-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-slate-800/70">
            {status.ownerPhotoUrl && (
              <img src={status.ownerPhotoUrl} alt="" className="h-11 w-11 rounded-full object-cover" />
            )}
            <div className="text-left">
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{status.ownerName || 'Store Owner'}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Seller account owner</div>
            </div>
          </div>
        )}

        <div className="mt-5 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left dark:border-slate-700 dark:bg-slate-800/70">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Please contact SellerHub support</div>
          {status.contactPhone && (
            <a href={`tel:${status.contactPhone.replace(/\s+/g, '')}`} className="flex min-h-[36px] items-center gap-2 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300">
              <span className="material-symbols-outlined text-base notranslate" translate="no">call</span> {status.contactPhone}
            </a>
          )}
          {status.contactEmail && (
            <a href={`mailto:${status.contactEmail}`} className="flex min-h-[36px] items-center gap-2 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300">
              <span className="material-symbols-outlined text-base notranslate" translate="no">mail</span> {status.contactEmail}
            </a>
          )}
        </div>

        <p className="mt-4 text-[11px] text-slate-400 dark:text-slate-500">
          Store ID: <span className="font-mono">{status.storeId || '—'}</span> • SellerHub Super Admin
        </p>
      </div>
    </div>
  );
}
