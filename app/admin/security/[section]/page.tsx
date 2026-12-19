'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

interface AuditEvent {
  id: string;
  event: string;
  email: string;
  details?: string;
  timestamp: string;
}

interface SessionInfo {
  email: string;
  role: string;
  issuedAt: string;
  expiresAt: string;
  twoFaEnabled: boolean;
}

export default function AdminSecuritySectionPage() {
  const params = useParams();
  const router = useRouter();
  const section = String(params?.section || 'audit').toLowerCase();

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Passkey rotation form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const authRes = await fetch('/api/admin/auth', { cache: 'no-store', credentials: 'same-origin' });
        const authData = await authRes.json().catch(() => ({}));
        if (!authRes.ok || !authData.authenticated) {
          router.replace(`/admin/login?next=/admin/security/${encodeURIComponent(section)}`);
          return;
        }
        const auditRes = await fetch('/api/admin/audit', { cache: 'no-store', credentials: 'same-origin' });
        const auditData = await auditRes.json().catch(() => ({}));
        if (auditRes.ok && auditData.success) {
          setSession(auditData.session || null);
          setEvents(Array.isArray(auditData.events) ? auditData.events : []);
        }
      } catch {
        setError('Could not load security telemetry.');
      } finally {
        setLoading(false);
      }
    })();
  }, [router, section]);

  const handlePasskeyRotate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (newPassword.length < 8) {
      setError('New passkey must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passkeys do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'change_password',
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Passkey rotation failed.');
      setSuccess(data.message || 'SuperAdmin passkey updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setError(err?.message || 'Passkey rotation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeSession = async () => {
    await fetch('/api/admin/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ action: 'logout' }),
    });
    router.replace('/admin/login');
  };

  const titles: Record<string, string> = {
    '2fa': 'Two-Factor Authentication',
    passkey: 'Master Passkey Rotation',
    sessions: 'Active SuperAdmin Sessions',
    audit: 'Authentication Audit Log',
  };

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <img src="/static/sellerhub-logo.svg" alt="SellerHub Logo" className="w-10 h-10 object-contain rounded-xl bg-white/10 p-1.5 border border-indigo-500/30 shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <Link href="/admin" className="hover:text-white transition">Admin Console</Link>
                <span>/</span>
                <Link href="/admin/security" className="hover:text-white transition">Security</Link>
                <span>/</span>
                <span className="text-indigo-400 font-mono font-bold uppercase">{section}</span>
              </div>
              <h1 className="text-2xl font-bold text-white tracking-tight mt-0.5">
                {titles[section] || 'SuperAdmin Security'}
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/security" className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition">
              Security Hub
            </Link>
            <Link href="/admin" className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition">
              ← Back to Console
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['2fa', 'passkey', 'sessions', 'audit'] as const).map((tab) => (
            <Link
              key={tab}
              href={`/admin/security/${tab}`}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold border transition ${
                section === tab
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              {tab.toUpperCase()}
            </Link>
          ))}
        </div>

        {(error || success) && (
          <div className={`p-4 rounded-xl text-sm font-medium ${error ? 'bg-rose-500/15 border border-rose-500/30 text-rose-300' : 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'}`}>
            {error || success}
          </div>
        )}

        {loading ? (
          <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center text-sm text-slate-400">
            Loading SuperAdmin security telemetry…
          </div>
        ) : section === 'passkey' ? (
          <form onSubmit={handlePasskeyRotate} className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 max-w-lg">
            <h2 className="text-base font-bold text-white">Rotate SuperAdmin Master Passkey</h2>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1">Current Master Passkey</label>
              <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1">New Master Passkey (8+ chars)</label>
              <input type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1">Confirm New Passkey</label>
              <input type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm font-mono" />
            </div>
            <button type="submit" disabled={submitting} className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs uppercase tracking-wider disabled:opacity-50 cursor-pointer">
              {submitting ? 'Rotating…' : 'Update Master Passkey'}
            </button>
          </form>
        ) : section === 'sessions' ? (
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">Current Authenticated Session</h2>
                <p className="text-xs text-slate-400 mt-0.5">Signed with HMAC-SHA256 HttpOnly cookie (`sellerhub_admin_session`)</p>
              </div>
              <button onClick={handleRevokeSession} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer">
                Revoke &amp; Sign Out
              </button>
            </div>
            {session && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 min-w-0"><span className="text-slate-400 block">Root Email</span><span className="text-white font-bold break-all">{session.email}</span></div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800"><span className="text-slate-400 block">Role &amp; 2FA</span><span className="text-emerald-400 font-bold">{session.role} • {session.twoFaEnabled ? '2FA Enforced' : '2FA Optional'}</span></div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800"><span className="text-slate-400 block">Issued At</span><span className="text-slate-200">{new Date(session.issuedAt).toLocaleString()}</span></div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800"><span className="text-slate-400 block">Expires At</span><span className="text-slate-200">{new Date(session.expiresAt).toLocaleString()}</span></div>
              </div>
            )}
          </div>
        ) : section === '2fa' ? (
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white">TOTP Two-Factor Authentication Status</h2>
            <p className="text-sm text-slate-400">
              Current Status: <span className={`font-mono font-bold ${session?.twoFaEnabled ? 'text-emerald-400' : 'text-amber-400'}`}>{session?.twoFaEnabled ? 'ENABLED (RFC 6238 TOTP Active)' : 'NOT CONFIGURED'}</span>
            </p>
            <Link href="/admin/security" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
              Configure / Manage 2FA in Security Vault →
            </Link>
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white">Recent Admin Authentication Events</h2>
            {events.length === 0 ? (
              <p className="text-xs text-slate-400">No authentication audit events recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {events.slice(0, 50).map((ev) => (
                  <div key={ev.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded font-bold ${ev.event.includes('FAILED') ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'}`}>{ev.event}</span>
                      <span className="text-white">{ev.email}</span>
                      {ev.details && <span className="text-slate-400">• {ev.details}</span>}
                    </div>
                    <span className="text-slate-500">{new Date(ev.timestamp).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
