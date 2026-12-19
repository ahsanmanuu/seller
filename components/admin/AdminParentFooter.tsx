'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

// Shared parent footer for standalone admin pages (/admin/security, /admin/kyc
// uses its own in-page footer, orders, inventory, ...). Hidden on auth-adjacent
// pages and when embedded in the SuperAdmin console (?embed=admin), where the
// console's own footer is the parent.
const HIDDEN_PREFIXES = ['/admin/login', '/admin/forgot-passkey', '/admin/reset-passkey', '/admin/kyc'];

export default function AdminParentFooter() {
  const pathname = usePathname() || '';
  const [embedded, setEmbedded] = useState(false);
  useEffect(() => {
    try { setEmbedded(new URLSearchParams(window.location.search).get('embed') === 'admin'); } catch {}
  }, []);
  if (embedded) return null;
  if (HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))) return null;

  return (
    <footer className="w-full border-t border-render-violet-border bg-gradient-to-r from-render-bg via-render-bg to-render-bg text-render-text-muted">
      <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-2 px-3 py-3 text-[11px] sm:px-4">
        <span>SellerHub Admin · SuperAdmin Console</span>
        <span className="flex items-center gap-4">
          <a href="/admin" className="transition hover:text-render-text">Console</a>
          <a href="/admin/kyc" className="transition hover:text-render-text">Vendor KYC</a>
          <a href="/admin/security" className="transition hover:text-render-text">Security</a>
          <span>© 2026 SellerHub</span>
        </span>
      </div>
    </footer>
  );
}
