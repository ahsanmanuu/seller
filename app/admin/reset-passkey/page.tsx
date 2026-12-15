'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function AdminResetPasskeyForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token, setToken] = useState('');
  const [newPasskey, setNewPasskey] = useState('');
  const [confirmPasskey, setConfirmPasskey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    const t = searchParams.get('token');
    if (t) {
      setToken(t);
      verifyToken(t);
    } else {
      setError('Invalid or missing reset token');
    }
  }, [searchParams]);

  const verifyToken = async (t: string) => {
    try {
      const res = await fetch('/api/admin/forgot-passkey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', token: t }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Token verification failed');
      setVerified(true);
    } catch (err: any) {
      setError(err.message);
      setVerified(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPasskey.length < 8) {
      setError('Passkey must be at least 8 characters');
      return;
    }
    if (newPasskey !== confirmPasskey) {
      setError('Passkeys do not match');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/admin/forgot-passkey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset', token, newPasskey }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Reset failed');

      setSuccess(data.message);
      setTimeout(() => {
        router.push('/admin/login');
      }, 2000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#060913] text-slate-900 dark:text-slate-100 flex flex-col justify-between font-sans antialiased relative overflow-x-hidden transition-colors duration-300">
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10" style={{ backgroundImage: 'radial-gradient(rgba(99, 102, 241, 0.14) 1px, transparent 1px)', backgroundSize: '24px 24px' }} aria-hidden="true">
        <div className="absolute top-4 left-4 flex items-center gap-2 text-[10px] font-mono text-slate-400 dark:text-slate-500">
          <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true"></span>
          <span>Secure Recovery Channel</span>
        </div>
      </div>

      <header className="w-full max-w-5xl mx-auto px-5 py-4 flex items-center justify-between" role="banner">
        <a href="/" className="flex items-center gap-2.5 group focus-visible-ring rounded-xl p-1.5" aria-label="SellerHub Home">
          <div className="w-10 h-10 rounded-2xl bg-white/90 dark:bg-white/10 border border-slate-200 dark:border-white/15 flex items-center justify-center shadow-lg shadow-indigo-500/15 group-hover:scale-105 transition-transform p-1.5">
            <img src="/static/sellerhub-logo.svg" alt="" className="w-full h-full object-contain" aria-hidden="true" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white">SellerHub</span>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30">OS v2.5 • ADMIN</span>
          </div>
        </a>
        <a href="/admin/login" className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition focus-visible-ring">
          ← Back to Sign In
        </a>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-6" role="main">
        <div className="auth-card-rise w-full max-w-md rounded-3xl p-[1.5px] bg-gradient-to-br from-emerald-500/50 via-teal-500/30 to-cyan-500/50 shadow-2xl" role="region" aria-labelledby="reset-heading">
          <div className="w-full h-full rounded-[calc(1.5rem-1.5px)] bg-white/95 dark:bg-[#0b1020]/95 backdrop-blur-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[11px] font-mono font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true"></span>
                <span>Passkey Reset</span>
              </div>
              <span className="text-[11px] font-mono text-slate-400" aria-hidden="true">Token Verified • Secure</span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/15 via-teal-500/15 to-cyan-500/15 border border-emerald-500/30 flex items-center justify-center shadow-lg shadow-emerald-500/15 shrink-0 p-2" aria-hidden="true">
                <span className="material-symbols-outlined text-emerald-500 text-3xl notranslate" translate="no">lock_reset</span>
              </div>
              <div>
                <h1 id="reset-heading" className="font-display font-bold text-xl text-slate-900 dark:text-white tracking-tight">Set New Master Passkey</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Your reset token is valid. Enter a strong new passkey.</p>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-300 flex items-start gap-2" role="alert" aria-live="assertive">
                <span className="material-symbols-outlined text-base shrink-0 mt-0.5 notranslate" translate="no" aria-hidden="true">error_outline</span>
                <span className="text-xs font-semibold">{error}</span>
              </div>
            )}

            {success && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300 flex items-start gap-2" role="status" aria-live="polite">
                <span className="material-symbols-outlined text-base shrink-0 mt-0.5 notranslate" translate="no" aria-hidden="true">check_circle</span>
                <span className="text-xs font-semibold">{success}</span>
              </div>
            )}

            {verified && !success && (
              <form onSubmit={handleReset} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300" htmlFor="new-passkey">New Master Passkey</label>
                  <div className="relative flex items-center">
                    <span className="material-symbols-outlined text-base text-emerald-500 absolute left-3.5 notranslate" translate="no" aria-hidden="true">lock_reset</span>
                    <input
                      id="new-passkey"
                      type="password"
                      value={newPasskey}
                      onChange={(e) => setNewPasskey(e.target.value)}
                      placeholder="Enter new passkey (8+ characters)"
                      required
                      autoComplete="new-password"
                      minLength={8}
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-white placeholder-slate-400 text-sm font-mono focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/25 transition-all focus-visible-ring"
                      aria-describedby="passkey-requirements"
                    />
                  </div>
                  <p id="passkey-requirements" className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">Min 8 chars • Case sensitive • Special chars allowed</p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300" htmlFor="confirm-passkey">Confirm New Passkey</label>
                  <div className="relative flex items-center">
                    <span className="material-symbols-outlined text-base text-emerald-500 absolute left-3.5 notranslate" translate="no" aria-hidden="true">lock_reset</span>
                    <input
                      id="confirm-passkey"
                      type="password"
                      value={confirmPasskey}
                      onChange={(e) => setConfirmPasskey(e.target.value)}
                      placeholder="Confirm new passkey"
                      required
                      autoComplete="new-password"
                      minLength={8}
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-white placeholder-slate-400 text-sm font-mono focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/25 transition-all focus-visible-ring"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || newPasskey.length < 8 || newPasskey !== confirmPasskey}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 active:scale-[0.985] text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-emerald-500/30 transition-all cursor-pointer flex items-center justify-center gap-2 focus-visible-ring disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-busy={loading}
                >
                  <span className="material-symbols-outlined text-base notranslate" translate="no" aria-hidden="true">check_circle</span>
                  <span>{loading ? 'Resetting…' : 'Reset Passkey & Sign In'}</span>
                  <span className="material-symbols-outlined text-base notranslate" translate="no" aria-hidden="true">arrow_forward</span>
                </button>
              </form>
            )}

            {!verified && !error && (
              <div className="flex items-center justify-center py-8">
                <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" aria-hidden="true"></div>
                <span className="sr-only">Verifying token…</span>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 dark:border-white/10 text-center text-[11px] text-slate-500 dark:text-slate-400">
              <a href="/admin/login" className="underline hover:no-underline text-indigo-600 dark:text-indigo-400 focus-visible-ring">
                ← Back to Sign In
              </a>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-[11px] text-slate-500 font-mono" role="contentinfo">
        SellerHub SuperAdmin Recovery • Secure encrypted links
      </footer>

      <style jsx global>{`
        @keyframes authCardRise {
          0% { opacity: 0; transform: translateY(18px) scale(0.97); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .auth-card-rise { animation: authCardRise 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .focus-visible-ring:focus-visible {
          outline: none;
          box-shadow: 0 0 0 2px #6366f1, 0 0 0 4px #f8fafc;
        }
        .dark .focus-visible-ring:focus-visible {
          box-shadow: 0 0 0 2px #6366f1, 0 0 0 4px #0b1020;
        }
        @media (prefers-reduced-motion: reduce) {
          .auth-card-rise { animation: none !important; }
        }
      `}</style>
    </div>
  );
}

export default function AdminResetPasskeyPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950"><p className="text-sm text-slate-500">Loading…</p></div>}>
      <AdminResetPasskeyForm />
    </Suspense>
  );
}