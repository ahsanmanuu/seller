'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

// Parent navigation for standalone admin pages (/admin/orders, /admin/inventory,
// /admin/ai-chat, /admin/logistics, /admin/inquiries, /admin/store-settings, ...).
// The SuperAdmin console (/admin) is a route-handler HTML page with its own
// header/sidebar and is unaffected. Auth-adjacent pages hide the bar.
const HIDDEN_PREFIXES = ['/admin/login', '/admin/forgot-passkey', '/admin/reset-passkey'];

const SECTION_LABELS: Array<{ prefix: string; label: string }> = [
  { prefix: '/admin/store-settings', label: 'Store Settings' },
  { prefix: '/admin/security', label: 'Security & 2FA' },
  { prefix: '/admin/kyc', label: 'Vendor KYC' },
  { prefix: '/admin/orders', label: 'Orders' },
  { prefix: '/admin/inventory', label: 'Inventory' },
  { prefix: '/admin/logistics', label: 'Logistics' },
  { prefix: '/admin/inquiries', label: 'Inquiries' },
  { prefix: '/admin/ai-chat', label: 'AI Chat' },
];

const NAV_LINKS = [
  { label: 'Console', href: '/admin', match: (p: string) => p === '/admin' },
  { label: 'Ranking', href: '/admin#ranking', match: () => false },
  { label: 'Stores', href: '/admin#stores', match: () => false },
  { label: 'Ops & Support', href: '/admin#operations', match: (p: string) => ['/admin/orders', '/admin/inventory', '/admin/logistics', '/admin/inquiries', '/admin/ai-chat'].some((x) => p.startsWith(x)) },
  { label: 'Security', href: '/admin#security', match: (p: string) => p.startsWith('/admin/security') },
  { label: 'Vendor KYC', href: '/admin/kyc', match: (p: string) => p.startsWith('/admin/kyc') },
];

export default function AdminParentBar() {
  const pathname = usePathname() || '';
  const [embedded, setEmbedded] = useState(false);
  useEffect(() => {
    try { setEmbedded(new URLSearchParams(window.location.search).get('embed') === 'admin'); } catch {}
  }, []);
  if (embedded) return null;
  if (HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))) return null;

  const section = SECTION_LABELS.find((s) => pathname.startsWith(s.prefix))?.label || 'Admin';

  return (
    <header
      id="admin-parent-bar"
      className="sticky top-0 z-50 w-full border-b border-render-violet-border bg-gradient-to-r from-render-bg via-render-bg to-render-bg text-render-text shadow-lg"
    >
      <div className="mx-auto flex h-14 max-w-[1800px] items-center gap-3 px-3 sm:px-4">
        <a href="/admin" className="flex min-w-0 items-center gap-2.5" aria-label="SellerHub Admin — back to console">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-render-violet-border bg-render-surface p-1.5">
            <img src="/static/sellerhub-logo.svg" alt="SellerHub Logo" className="h-full w-full object-contain" />
          </span>
          <span className="hidden min-w-0 flex-col leading-none sm:flex">
            <span className="truncate text-sm font-extrabold tracking-tight text-render-text-inverse">SellerHub Admin</span>
            <span className="mt-0.5 text-[10px] font-bold text-render-violet-dark">{section}</span>
          </span>
        </a>

        <nav aria-label="Admin sections" className="ml-2 hidden min-w-0 flex-1 items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const active = link.match(pathname);
            return (
              <a
                key={link.href + link.label}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-[36px] items-center whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-gradient-to-r from-render-violet to-render-violet-dark text-render-text-inverse shadow-sm'
                    : 'text-render-text-muted hover:bg-render-surface hover:text-render-text'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        <a
          href="/admin"
          className="ml-auto inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-render-violet to-render-violet-dark px-3 py-1.5 text-xs font-bold text-render-text-inverse shadow-md transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-render-violet lg:ml-0"
        >
          ← Back to Console
        </a>
      </div>
    </header>
  );
}
