'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

export default function AdminForgotPasskeyPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'request' | 'sent' | 'verify' | 'reset'>('request');
  const [token, setToken] = useState('');
  const [newPasskey, setNewPasskey] = useState('');
  const [confirmPasskey, setConfirmPasskey] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [devToken, setDevToken] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('token');
    if (t) {
      setToken(t);
      setStep('verify');
    }
  }, []);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const res = await fetch('/api/admin/forgot-passkey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request', email: email.trim().toLowerCase() }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Request failed');

      setSuccess(data.message);
      if (data.devToken) setDevToken(data.devToken);
      setStep('sent');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/admin/forgot-passkey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', email: email.trim().toLowerCase(), token }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Verification failed');

      setStep('reset');
      setSuccess('Token verified. Enter your new passkey.');
    } catch (err: any) {
      setError(err.message);
      setStep('request');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasskey = async (e: React.FormEvent) => {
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
        body: JSON.stringify({
          action: 'reset',
          email: email.trim().toLowerCase(),
          token,
          newPasskey,
        }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Reset failed');

      setSuccess(data.message);
      setTimeout(() => {
        window.location.href = '/admin/login';
      }, 2000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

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
        <Link href="/admin/login" className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition focus-visible-ring">
          ← Back to Sign In
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-6" role="main">
        <div className="auth-card-rise w-full max-w-md rounded-3xl p-[1.5px] bg-gradient-to-br from-indigo-500/50 via-violet-500/30 to-amber-500/50 shadow-2xl" role="region" aria-labelledby="recovery-heading">
          <div className="w-full h-full rounded-[calc(1.5rem-1.5px)] bg-white/95 dark:bg-[#0b1020]/95 backdrop-blur-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[11px] font-mono font-bold">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" aria-hidden="true"></span>
                <span>Passkey Recovery</span>
              </div>
              <span className="text-[11px] font-mono text-slate-400" aria-hidden="true">Encrypted Link • 30min Expiry</span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500/15 via-orange-500/15 to-rose-500/15 border border-amber-500/30 flex items-center justify-center shadow-lg shadow-amber-500/15 shrink-0 p-2" aria-hidden="true">
                <span className="material-symbols-outlined text-amber-500 text-3xl notranslate" translate="no">key_off</span>
              </div>
              <div>
                <h1 id="recovery-heading" className="font-display font-bold text-xl text-slate-900 dark:text-white tracking-tight">Recover SuperAdmin Access</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Enter your registered email to receive a secure reset link.</p>
              </div>
            </div>

            {(error || success) && (
              <div className={`p-3 rounded-xl flex items-start gap-2 ${
                error ? 'bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-300' :
                'bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
              }`} role="alert" aria-live="assertive">
                <span className="material-symbols-outlined text-base shrink-0 mt-0.5 notranslate" translate="no" aria-hidden="true">
                  {error ? 'error_outline' : 'check_circle'}
                </span>
                <span className="text-xs font-semibold">{error || success}</span>
              </div>
            )}

            {devToken && step === 'sent' && (
              <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                <p className="font-semibold mb-1">Development Mode Token:</p>
                <code className="break-all">{devToken}</code>
                <p className="mt-1 opacity-75">Use this token at <code>/admin/reset-passkey?token=...</code></p>
              </div>
            )}

            {step === 'request' && (
              <form onSubmit={handleRequestReset} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300" htmlFor="recovery-email">SuperAdmin Email</label>
                  <div className="relative flex items-center">
                    <span className="material-symbols-outlined text-base text-indigo-500 absolute left-3.5 notranslate" translate="no" aria-hidden="true">alternate_email</span>
                    <input
                      id="recovery-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="superadmin@sellerhub.in"
                      required
                      autoComplete="email"
                      autoCapitalize="off"
                      spellCheck={false}
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-white placeholder-slate-400 text-sm font-mono focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25 transition-all focus-visible-ring"
                      aria-describedby="email-hint"
                    />
                  </div>
                  <p id="email-hint" className="text-[11px] text-slate-500 dark:text-slate-400">Reset link will be sent to this address</p>
                </div>

                <button
                  type="submit"
                  disabled={loading || !validateEmail(email)}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:brightness-110 active:scale-[0.985] text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/30 transition-all cursor-pointer flex items-center justify-center gap-2 focus-visible-ring disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-busy={loading}
                >
                  <span className="material-symbols-outlined text-base notranslate" translate="no" aria-hidden="true">send</span>
                  <span>{loading ? 'Sending secure link…' : 'Send Recovery Link'}</span>
                  <span className="material-symbols-outlined text-base notranslate" translate="no" aria-hidden="true">arrow_forward</span>
                </button>
              </form>
            )}

            {step === 'sent' && (
              <div className="space-y-4 text-center">
                <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                  <span className="material-symbols-outlined text-emerald-500 text-4xl notranslate" translate="no">mark_email_read</span>
                </div>
                <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">Check Your Email</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  A secure reset link has been sent to <strong className="text-slate-900 dark:text-white">{email}</strong>.
                  The link expires in 30 minutes.
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Didn&apos;t receive it? Check spam folder or{' '}
                  <button
                    type="button"
                    onClick={() => setStep('request')}
                    className="underline hover:no-underline text-indigo-600 dark:text-indigo-400 focus-visible-ring"
                  >
                    request again
                  </button>
                </p>
                <Link
                  href="/admin/login"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 text-xs font-bold hover:border-indigo-500 transition focus-visible-ring"
                >
                  <span className="material-symbols-outlined text-base notranslate" translate="no" aria-hidden="true">arrow_back</span>
                  Back to Sign In
                </Link>
              </div>
            )}

            {step === 'verify' && (
              <form onSubmit={handleVerifyToken} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Reset Token</label>
                  <div className="relative flex items-center">
                    <span className="material-symbols-outlined text-base text-violet-500 absolute left-3.5 notranslate" translate="no" aria-hidden="true">vpn_key</span>
                    <input
                      type="text"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder="Paste reset token from email"
                      required
                      autoComplete="one-time-code"
                      spellCheck={false}
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-white placeholder-slate-400 text-sm font-mono focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-all focus-visible-ring"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Enter the token from the recovery email</p>
                </div>

                <button
                  type="submit"
                  disabled={loading || !token}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:brightness-110 active:scale-[0.985] text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-indigo-600/30 transition-all cursor-pointer flex items-center justify-center gap-2 focus-visible-ring disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-busy={loading}
                >
                  <span className="material-symbols-outlined text-base notranslate" translate="no" aria-hidden="true">verified</span>
                  <span>{loading ? 'Verifying…' : 'Verify Token'}</span>
                  <span className="material-symbols-outlined text-base notranslate" translate="no" aria-hidden="true">arrow_forward</span>
                </button>
              </form>
            )}

            {step === 'reset' && (
              <form onSubmit={handleResetPasskey} className="space-y-4" noValidate>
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

            <div className="pt-3 border-t border-slate-200 dark:border-white/10 text-center text-[11px] text-slate-500 dark:text-slate-400">
              <Link href="/admin/login" className="underline hover:no-underline text-indigo-600 dark:text-indigo-400 focus-visible-ring">
                ← Back to Sign In
              </Link>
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