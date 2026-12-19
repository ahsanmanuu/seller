'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

interface TwoFAState {
  enabled: boolean;
  secret?: string;
  otpAuthUrl?: string;
  backupCodes?: string[];
  loading: boolean;
  step: 'idle' | 'setup' | 'verify' | 'disable' | 'backup';
  error: string;
  success: string;
}

export default function AdminSecurityPage() {
  const [state, setState] = useState<TwoFAState>({
    enabled: false,
    loading: true,
    step: 'idle',
    error: '',
    success: '',
  });
  const [verifyToken, setVerifyToken] = useState('');
  const [disableToken, setDisableToken] = useState('');
  const [copiedCodes, setCopiedCodes] = useState<Set<number>>(new Set());

  useEffect(() => {
    (async () => {
      try {
        const authRes = await fetch('/api/admin/auth', { cache: 'no-store', credentials: 'same-origin' });
        const authData = await authRes.json().catch(() => ({}));
        if (!authRes.ok || !authData.authenticated) {
          window.location.href = '/admin/login?next=/admin/security';
          return;
        }
      } catch {}
      check2FAStatus();
    })();
  }, []);

  const check2FAStatus = async () => {
    try {
      const res = await fetch('/api/admin/2fa', { credentials: 'same-origin' });
      const data = await res.json();
      if (res.ok && data.success) {
        setState(prev => ({ ...prev, enabled: data.enabled, loading: false }));
      } else {
        setState(prev => ({ ...prev, loading: false }));
      }
    } catch {
      setState(prev => ({ ...prev, loading: false }));
    }
  };

  const startSetup = async () => {
    setState(prev => ({ ...prev, error: '', success: '', step: 'setup', loading: true }));
    try {
      const res = await fetch('/api/admin/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'setup' }),
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Setup failed');
      setState(prev => ({
        ...prev,
        secret: data.secret,
        otpAuthUrl: data.otpAuthUrl,
        backupCodes: data.backupCodes,
        step: 'verify',
        loading: false,
      }));
    } catch (err: any) {
      setState(prev => ({ ...prev, error: err.message, loading: false, step: 'idle' }));
    }
  };

  const verifySetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setState(prev => ({ ...prev, error: '', loading: true }));
    try {
      const res = await fetch('/api/admin/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', token: verifyToken }),
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      setState(prev => ({
        ...prev,
        enabled: true,
        step: 'backup',
        success: data.message,
        backupCodes: data.backupCodes,
        loading: false,
      }));
    } catch (err: any) {
      setState(prev => ({ ...prev, error: err.message, loading: false }));
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setState(prev => ({ ...prev, error: '', loading: true }));
    try {
      const res = await fetch('/api/admin/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'disable', currentToken: disableToken }),
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Disable failed');
      setState(prev => ({
        ...prev,
        enabled: false,
        step: 'idle',
        success: data.message,
        secret: undefined,
        otpAuthUrl: undefined,
        backupCodes: undefined,
        loading: false,
      }));
    } catch (err: any) {
      setState(prev => ({ ...prev, error: err.message, loading: false }));
    }
  };

  const copyBackupCode = (index: number, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCodes(prev => new Set([...prev, index]));
    setTimeout(() => setCopiedCodes(prev => {
      const next = new Set(prev);
      next.delete(index);
      return next;
    }), 2000);
  };

  const copyAllBackupCodes = () => {
    const all = state.backupCodes?.join('\n') || '';
    navigator.clipboard.writeText(all);
    setState(prev => ({ ...prev, success: 'All backup codes copied to clipboard' }));
  };

  const downloadBackupCodes = () => {
    const content = `SellerHub SuperAdmin 2FA Backup Codes\nGenerated: ${new Date().toISOString()}\n\n${state.backupCodes?.join('\n') || ''}\n\nStore these securely. Each code can be used once.`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sellerhub-2fa-backup-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 p-4 md:p-8">
      <style jsx>{`
        /* Admin Security Page - Grid/Flex Child Overflow Protection */
        .min-h-screen {
          min-width: 0 !important;
        }
        .max-w-3xl {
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
        section, div, p, span, h1, h2, h3, label, input, button {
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
          section, .p-6 {
            padding: 1rem !important;
          }
        }
      `}</style>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3.5">
            <img src="/static/sellerhub-logo.svg" alt="SellerHub Logo" className="w-11 h-11 object-contain rounded-2xl bg-white/10 p-2 border border-indigo-500/30 shrink-0" />
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                <Link href="/admin" className="hover:text-white transition">Admin Console</Link>
                <span>/</span>
                <span className="text-emerald-400 font-medium">Security</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">OS v2.5 • ADMIN</span>
              </div>
              <h1 className="text-2xl font-bold text-white tracking-tight">SellerHub SuperAdmin Security</h1>
              <p className="text-sm text-slate-400 mt-1">
                Manage two-factor authentication, passkey rotation, and active sessions.
              </p>
            </div>
          </div>
          <Link
            href="/admin"
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
          >
            ← Back to Console
          </Link>
        </div>

        {(state.error || state.success) && (
          <div className={`p-4 rounded-xl flex items-start gap-3 ${
            state.error ? 'bg-rose-500/15 border border-rose-500/30 text-rose-300' :
            'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
          }`} role="alert" aria-live="assertive">
            <span className="material-symbols-outlined text-lg shrink-0 mt-0.5 notranslate" translate="no" aria-hidden="true">
              {state.error ? 'error_outline' : 'check_circle'}
            </span>
            <span className="text-sm">{state.error || state.success}</span>
          </div>
        )}

        {/* 2FA Section */}
        <section className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6" aria-labelledby="twofa-heading">
          <div className="flex items-center justify-between">
            <h2 id="twofa-heading" className="text-base font-bold text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400 notranslate" translate="no">verified_user</span>
              Two-Factor Authentication (2FA)
            </h2>
            {state.enabled && (
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true"></span>
                Enabled
              </span>
            )}
          </div>

          <p className="text-sm text-slate-400">
            Add an extra layer of security to your SuperAdmin account. Requires authenticator app (Google Authenticator, Authy, 1Password, etc.).
          </p>

          {!state.enabled && state.step === 'idle' && (
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/50 text-center">
              <span className="material-symbols-outlined text-4xl text-slate-600 dark:text-slate-400 block mb-2 notranslate" translate="no">shield</span>
              <h3 className="font-semibold text-white mb-1">2FA Not Enabled</h3>
              <p className="text-sm text-slate-400 mb-4">Enable 2FA to protect your account with a time-based code from your authenticator app.</p>
              <button
                onClick={startSetup}
                disabled={state.loading}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-emerald-500/20 disabled:opacity-50"
              >
                {state.loading ? 'Initializing…' : 'Enable 2FA'}
              </button>
            </div>
          )}

          {state.step === 'setup' && state.secret && state.otpAuthUrl && (
            <div className="space-y-4 p-4 rounded-xl bg-slate-950 border border-slate-800/50">
              <h3 className="font-semibold text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-indigo-400 notranslate" translate="no">qr_code_scanner</span>
                Step 1: Scan QR Code
              </h3>
              <p className="text-sm text-slate-400">Open your authenticator app and scan this QR code, or manually enter the secret key.</p>

              <div className="flex flex-col items-center gap-4">
                <div className="p-4 bg-white rounded-xl inline-block">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(state.otpAuthUrl)}`}
                    alt="QR code for 2FA setup"
                    className="w-48 h-48"
                  />
                </div>
                <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 w-full max-w-xs">
                  <p className="text-xs text-slate-400 mb-1">Manual Entry Key:</p>
                  <code className="text-sm font-mono text-white break-all bg-slate-950 px-2 py-1 rounded">{state.secret}</code>
                </div>
              </div>

              <h3 className="font-semibold text-white flex items-center gap-2 mt-6">
                <span className="material-symbols-outlined text-indigo-400 notranslate" translate="no">verified</span>
                Step 2: Verify Code
              </h3>
              <p className="text-sm text-slate-400">Enter the 6-digit code from your authenticator app to complete setup.</p>

              <form onSubmit={verifySetup} className="flex items-center gap-3 max-w-xs">
                <input
                  type="text"
                  value={verifyToken}
                  onChange={(e) => setVerifyToken(e.target.value)}
                  placeholder="000000"
                  maxLength={6}
                  required
                  autoComplete="one-time-code"
                  className="flex-1 px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-white text-center text-xl font-mono tracking-widest focus:outline-none focus:border-emerald-500 transition"
                  aria-label="6-digit authenticator code"
                />
                <button
                  type="submit"
                  disabled={state.loading || verifyToken.length !== 6}
                  className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                >
                  {state.loading ? 'Verifying…' : 'Verify & Enable'}
                </button>
              </form>
            </div>
          )}

          {state.step === 'backup' && state.backupCodes && state.backupCodes.length > 0 && (
            <div className="space-y-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-500 notranslate" translate="no">warning</span>
                <h3 className="font-semibold text-amber-300">Save Your Backup Codes</h3>
              </div>
              <p className="text-sm text-slate-400">
                Store these codes securely. Each code can be used <strong>once</strong> if you lose access to your authenticator app.
              </p>

              <div className="grid grid-cols-2 gap-2">
                {state.backupCodes.map((code, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => copyBackupCode(index, code)}
                    className={`p-3 rounded-lg bg-slate-900 border border-slate-800 text-center transition ${
                      copiedCodes.has(index)
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'text-white hover:border-slate-700'
                    }`}
                    aria-label={`Backup code ${index + 1}: ${code}${copiedCodes.has(index) ? ' (copied)' : ''}`}
                  >
                    <span className="font-mono text-lg tracking-wider">{code}</span>
                    {copiedCodes.has(index) && (
                      <span className="block text-[10px] text-emerald-400 mt-1">Copied!</span>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-800/50">
                <button
                  onClick={copyAllBackupCodes}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
                >
                  <span className="material-symbols-outlined text-base notranslate" translate="no">content_copy</span>
                  Copy All
                </button>
                <button
                  onClick={downloadBackupCodes}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
                >
                  <span className="material-symbols-outlined text-base notranslate" translate="no">download</span>
                  Download
                </button>
              </div>

              <p className="text-xs text-slate-500">
                <span className="font-semibold">Important:</span> Backup codes are shown only once. Download or copy them now.
              </p>
            </div>
          )}

          {state.enabled && state.step === 'idle' && (
            <div className="space-y-4 pt-4 border-t border-slate-800">
              <h3 className="font-semibold text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-400 notranslate" translate="no">security</span>
                2FA Management
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                  <h4 className="font-medium text-white mb-1">Authenticator App</h4>
                  <p className="text-sm text-slate-400 mb-3">Your 2FA codes are generated by your authenticator app.</p>
                  <Link
                    href="/admin/security/2fa"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
                  >
                    <span className="material-symbols-outlined text-base notranslate" translate="no">settings</span>
                    Manage
                  </Link>
                </div>

                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                  <h4 className="font-medium text-white mb-1">Backup Codes</h4>
                  <p className="text-sm text-slate-400 mb-3">
                    {state.backupCodes && state.backupCodes.length > 0
                      ? `${state.backupCodes.length} unused codes remaining`
                      : 'No backup codes available'}
                  </p>
                  <Link
                    href="/admin/security/2fa"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
                  >
                    <span className="material-symbols-outlined text-base notranslate" translate="no">key</span>
                    View Codes
                  </Link>
                </div>
              </div>

              <form onSubmit={handleDisable} className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30">
                <h4 className="font-medium text-rose-300 mb-2">Disable 2FA</h4>
                <p className="text-sm text-slate-400 mb-3">Enter a current 2FA code to disable two-factor authentication.</p>
                <div className="flex items-center gap-3 max-w-xs">
                  <input
                    type="text"
                    value={disableToken}
                    onChange={(e) => setDisableToken(e.target.value)}
                    placeholder="000000"
                    maxLength={6}
                    required
                    autoComplete="one-time-code"
                    className="flex-1 px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-white text-center text-xl font-mono tracking-widest focus:outline-none focus:border-rose-500 transition"
                    aria-label="6-digit authenticator code"
                  />
                  <button
                    type="submit"
                    disabled={state.loading || disableToken.length !== 6}
                    className="px-4 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs transition disabled:opacity-50"
                  >
                    {state.loading ? 'Disabling…' : 'Disable 2FA'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {state.step === 'disable' && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-center">
              <span className="material-symbols-outlined text-4xl text-rose-500 block mb-2 notranslate" translate="no">warning</span>
              <h3 className="font-semibold text-white mb-1">Disable 2FA</h3>
              <p className="text-sm text-slate-400 mb-4">Enter a current 2FA code from your authenticator app to disable two-factor authentication.</p>
              <form onSubmit={handleDisable} className="flex items-center justify-center gap-3 max-w-xs mx-auto">
                <input
                  type="text"
                  value={disableToken}
                  onChange={(e) => setDisableToken(e.target.value)}
                  placeholder="000000"
                  maxLength={6}
                  required
                  autoComplete="one-time-code"
                  className="flex-1 px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-white text-center text-xl font-mono tracking-widest focus:outline-none focus:border-rose-500 transition"
                  aria-label="6-digit authenticator code"
                />
                <button
                  type="submit"
                  disabled={state.loading || disableToken.length !== 6}
                  className="px-6 py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs transition shadow-lg shadow-rose-500/20 disabled:opacity-50"
                >
                  {state.loading ? 'Disabling…' : 'Disable 2FA'}
                </button>
              </form>
              <button
                onClick={() => {
                  setDisableToken('');
                  setState(prev => ({ ...prev, step: 'idle' }));
                }}
                className="mt-4 text-sm underline hover:no-underline text-slate-400"
              >
                Cancel
              </button>
            </div>
          )}
        </section>

        {/* Passkey Rotation */}
        <section className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6" aria-labelledby="passkey-heading">
          <h2 id="passkey-heading" className="text-base font-bold text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-indigo-400 notranslate" translate="no">key_rotation</span>
            Master Passkey Rotation
          </h2>
          <p className="text-sm text-slate-400">Rotate your master passkey periodically for enhanced security.</p>
          <Link
            href="/admin/security/passkey"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-indigo-500/20"
          >
            <span className="material-symbols-outlined text-base notranslate" translate="no">refresh</span>
            Rotate Passkey
          </Link>
        </section>

        {/* Active Sessions */}
        <section className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6" aria-labelledby="sessions-heading">
          <h2 id="sessions-heading" className="text-base font-bold text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-purple-400 notranslate" translate="no">devices</span>
            Active Sessions
          </h2>
          <p className="text-sm text-slate-400">View and revoke active admin sessions across devices.</p>
          <Link
            href="/admin/security/sessions"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
          >
            <span className="material-symbols-outlined text-base notranslate" translate="no">devices</span>
            Manage Sessions
          </Link>
        </section>

        {/* Audit Log */}
        <section className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6" aria-labelledby="audit-heading">
          <h2 id="audit-heading" className="text-base font-bold text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-amber-400 notranslate" translate="no">history</span>
            Authentication Audit Log
          </h2>
          <p className="text-sm text-slate-400">View login attempts, 2FA events, and security changes.</p>
          <Link
            href="/admin/security/audit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
          >
            <span className="material-symbols-outlined text-base notranslate" translate="no">visibility</span>
            View Audit Log
          </Link>
        </section>
      </div>

      <style jsx global>{`
        .focus-visible-ring:focus-visible {
          outline: none;
          box-shadow: 0 0 0 2px #6366f1, 0 0 0 4px #0b1020;
        }
      `}</style>
    </div>
  );
}