import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { buildLeadsOverview, buildTrendingStores } from '@/lib/data/admin-overview-service';
import { buildEscrowLedger, DEFAULT_ESCROW_CONFIG } from '@/lib/data/admin-escrow-service';
import { buildAdminTransactions } from '@/lib/data/admin-transactions-service';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const sha = (rel: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, rel))).digest('hex');

describe('Seller mobile notification popover & SuperAdmin mobile UI/UX fixes', () => {
  it('keeps static and stitch-designs mirrors byte-synced', () => {
    for (const file of [
      'superadmin_console.html',
      'platform_theme.css',
      'platform_theme.js',
      'seller_orders.html',
    ]) {
      expect(sha(`public/static/${file}`)).toBe(sha(`stitch-designs/${file}`));
    }
  });

  it('prevents left-edge clipping of seller notification popover on mobile via CSS and JS body portal', () => {
    const css = read('public/static/platform_theme.css');
    const js = read('public/static/platform_theme.js');
    const ordersHtml = read('public/static/seller_orders.html');
    const policiesHtml = read('public/static/seller_policies.html');

    expect(css).toContain('#seller-notifications-popover');
    expect(css).toContain('position: fixed !important;');
    expect(css).toContain('left: 12px !important;');
    expect(css).toContain('right: 12px !important;');
    expect(css).toContain('max-width: calc(100vw - 24px) !important;');

    expect(js).toContain('function positionSellerNotifPopover(pop)');
    expect(js).toContain('document.body.appendChild(pop)');
    expect(js).toContain('window.positionSellerNotifPopover = positionSellerNotifPopover;');

    expect(ordersHtml).toContain('window.positionSellerNotifPopover(pop)');
    expect(policiesHtml).toContain('window.positionSellerNotifPopover(pop)');
  });

  it('stacks SuperAdmin overview pulse cards cleanly without pill overlap on mobile', () => {
    const html = read('public/static/superadmin_console.html');
    for (const cardId of [
      'kpi-orders-hub-card',
      'admin-testimonials-pulse-card',
      'admin-user-ratings-card',
      'admin-store-analytics-card',
    ]) {
      const idx = html.indexOf(`id="${cardId}"`);
      expect(idx).toBeGreaterThan(-1);
      const snippet = html.slice(idx, idx + 7000);
      expect(snippet).toContain('flex flex-col lg:flex-row');
      expect(snippet).toContain('w-full lg:flex-1');
      expect(snippet).toContain('min-w-0 overflow-hidden');
      expect(snippet).toContain('self-end lg:self-auto');
    }
  });

  it('pins SuperAdmin modal close buttons top-right and hardens mobile headers/toolbars', () => {
    const html = read('public/static/superadmin_console.html');
    expect(html).toContain('id="admin-mobile-modal-fix"');
    expect(html).toContain('#gmv-close-btn');
    expect(html).toContain('#so-close-btn');
    expect(html).toContain('#ld-close-btn');
    expect(html).toContain('#al-close-btn');
    expect(html).toContain('padding-right: 2.75rem !important;');
    expect(html).toContain('#so-donut');
    // Fixed Tailwind typo on #so-close-btn and added horizontal scroll on #al-table-wrap
    expect(html).not.toContain('bg-surface_container hover:bg-surface-container_high');
    expect(html).toContain('id="so-close-btn" aria-label="Close stores list" class="w-10 h-10 rounded-xl bg-surface-container hover:bg-surface-container-high');
    expect(html).toContain('<div id="al-table-wrap" class="hidden overflow-x-auto">');
  });

  it('deduplicates stores by both id and slug in buildLeadsOverview', () => {
    const from = new Date('2026-12-01T00:00:00Z');
    const to = new Date('2026-12-31T23:59:59Z');
    const result = buildLeadsOverview({
      rankings: [
        { id: 'store-uuid-1', slug: 'lko', name: 'LKO Store', owner: { name: 'Owner', phone: '', email: '' } },
      ],
      kycs: [],
      orders: [
        { storeId: 'store-uuid-1', orderNumber: 'SOV-1', total: 500, createdAt: '2026-12-10T10:00:00Z', status: 'DELIVERED' },
        { storeId: 'lko', orderNumber: 'SOV-2', total: 700, createdAt: '2026-12-11T10:00:00Z', status: 'CONFIRMED' },
      ],
      leadsByStore: new Map([
        ['store-uuid-1', { channels: { WHATSAPP: 2 }, total: 2, latestLead: null }],
      ]),
      from,
      to,
    });
    expect(result.rows.length).toBe(1);
    expect(result.stats.stores).toBe(1);
    expect(result.stats.orders).toBe(2);
    expect(result.stats.totalLeads).toBe(2);
  });

  it('normalizes rupee-denominated SOV orders to paise in buildEscrowLedger (fixes 100x ₹25 bug)', () => {
    const now = new Date('2026-12-26T12:00:00Z');
    const ledger = buildEscrowLedger({
      orders: [
        { id: '1', orderNumber: 'SOV-921086', total: 427, createdAt: '2026-12-25T10:00:00Z', items: [{ price: 39900, quantity: 1 }] },
        { id: '2', orderNumber: 'SOV-633465', total: 184, createdAt: '2026-12-25T11:00:00Z', items: [{ price: 3400, quantity: 1 }] },
        { id: '3', orderNumber: 'SOV-263181', total: 1850, createdAt: '2026-12-25T12:00:00Z', items: [{ price: 185000, quantity: 1 }] },
      ],
      payouts: [],
      config: DEFAULT_ESCROW_CONFIG,
      days: 30,
      now,
    });
    expect(ledger.totals.grossPaise).toBe(246100);
    expect(ledger.totals.commissionPaise).toBe(Math.round(246100 * 0.025));
    expect(ledger.totals.tcsPaise).toBe(2461);
    expect(ledger.totals.tdsPaise).toBe(2461);
    expect(ledger.totals.netPayoutPaise).toBe(246100 - Math.round(246100 * 0.025) - 2461 - 2461);
  });

  it('does not multiply paise item prices by 100 when shipping widens total delta (fixes ₹3,400 toothbrush bug)', () => {
    const from = new Date('2026-12-01T00:00:00Z');
    const to = new Date('2026-12-31T23:59:59Z');
    const trending = buildTrendingStores({
      rankings: [
        { id: 'tkart', slug: 'tkart', name: 'tkart' },
        { id: 'lko', slug: 'lko', name: 'lko' },
      ],
      kycs: [],
      orders: [
        { id: 'o1', orderNumber: 'SOV-633465', storeId: 'tkart', total: 184, createdAt: '2026-12-25T10:00:00Z', items: [{ productId: 'tb1', title: 'Kids Manual Toothbrush', price: 3400, quantity: 1 }] },
        { id: 'o2', orderNumber: 'SOV-263181', storeId: 'lko', total: 1850, createdAt: '2026-12-25T11:00:00Z', items: [{ productId: 'kh1', title: 'khameera', price: 185000, quantity: 1 }] },
      ],
      from,
      to,
    });
    const tkartRow = trending.rows.find((r) => r.slug === 'tkart');
    expect(tkartRow?.topProduct.revenuePaise).toBe(3400);
    expect(trending.rows[0].slug).toBe('lko');
    expect(trending.rows[0].topProduct.revenuePaise).toBe(185000);
    expect(trending.stats.topSharePercent).toBeLessThanOrEqual(100);
  });

  it('hardens SuperAdmin footer contrast, pulse card opacity, KYC table scroll, inbound monitor wrap, and ov-stores-sub2', () => {
    const html = read('public/static/superadmin_console.html');
    expect(html).toContain('footer.admin-solid-footer');
    expect(html).toContain('background: rgba(255, 255, 255, 0.96) !important;');
    expect(html).toContain('min-w-[680px]');
    expect(html).toContain('Swipe table →');
    expect(html).toContain('min-h-[110px] max-h-[280px] lg:min-h-[240px]');
    expect(html).toContain("set('ov-stores-sub2'");
  });

  it('normalizes rupee-denominated SOV orders to paise in buildAdminTransactions (fixes 100x ₹20 Paid bug)', () => {
    const now = new Date('2026-12-26T12:00:00Z');
    const tx = buildAdminTransactions({
      orders: [
        { id: '1', orderNumber: 'SOV-921086', storeId: 'darbhnag', total: 427, paymentStatus: 'paid', createdAt: '2026-12-25T10:00:00Z', items: [{ price: 39900, quantity: 1 }] },
        { id: '2', orderNumber: 'SOV-633465', storeId: 'tkart', total: 184, paymentStatus: 'paid', createdAt: '2026-12-25T11:00:00Z', items: [{ price: 3400, quantity: 1 }] },
        { id: '3', orderNumber: 'SOV-263181', storeId: 'lko', total: 1850, paymentStatus: 'paid', createdAt: '2026-12-25T12:00:00Z', items: [{ price: 185000, quantity: 1 }] },
      ],
      kycs: [],
      payouts: [],
      adjustments: [],
      defaultAccounts: {},
      days: 30,
      now,
    });
    expect(tx.stats.paidPaise).toBe(246100);
  });

  it('pins close buttons on newer hub modals, fixes User Ratings toolbar, and prevents RANK header wrapping', () => {
    const html = read('public/static/superadmin_console.html');
    expect(html).toContain('#admin-user-ratings-modal button[aria-label^="Close "]');
    expect(html).toContain('#admin-store-analytics-modal button[aria-label^="Close "]');
    expect(html).toContain('#admin-orders-hub-modal button[aria-label^="Close "]');
    expect(html).toContain('#admin-testimonials-hub-modal button[aria-label^="Close "]');
    expect(html).toContain('#admin-user-ratings-modal #ur-count-badge');
    expect(html).toContain('#transactions-modal div:has(> #tx-search)');
    expect(html).toContain('#ts-download');
    expect(html).toContain('#ts-refresh');
    expect(html).toContain('#ts-table-wrap');
    expect(html).toContain('#so-docs-close');
    expect(html).toContain('[role="dialog"] thead th');
    expect(html).toContain('overflow-wrap: normal !important;');
  });

  it('applies unified dark button contrast engine across portals and replaces buyer black top banner', () => {
    const css = read('public/static/platform_theme.css');
    const buyerHtml = read('public/static/user_dashboard.html');
    const buyerPortal = read('components/preview/LiveUserAccountPortal.tsx');
    const globals = read('app/globals.css');

    // Global screen-only dark button engine with semantic deep colors & :where() specificity guard
    expect(css).toContain('UNIFIED DARK BUTTON & HIGH-CONTRAST TEXT ENGINE (SCREEN ONLY)');
    expect(css).toContain(':where(button:not(.admin-kpi-card)');
    expect(css).toContain('background-color: #0f172a !important;');
    expect(css).toContain('background-color: #1e293b !important;');
    expect(css).toContain('background-color: #065f46 !important;');
    expect(css).toContain('background-color: #312e81 !important;');
    expect(css).toContain('background-color: #881337 !important;');
    expect(css).toContain(':not(.theme-body)');
    expect(globals).toContain('Unified high-contrast dark buttons for Next.js Admin / Seller / Buyer portals');

    // Buyer top banner no longer black (#0b1220 / bg-slate-900/90)
    expect(buyerHtml).not.toContain('linear-gradient(120deg, #0b1220 0%, #101a2c 55%, #0a2620 100%)');
    expect(buyerHtml).toContain('linear-gradient(125deg, #eff6ff 0%, #e0e7ff 48%, #d1fae5 100%)');
    expect(buyerHtml).toContain('linear-gradient(125deg, #1d4ed8 0%, #4338ca 52%, #0f766e 100%)');
    expect(buyerPortal).toContain('bg-gradient-to-r from-indigo-700 via-blue-700 to-teal-700');

    // Universal icon & text contrast engine (filled bold icons + dark light-mode hues + bright dark-mode hues)
    expect(css).toContain('UNIVERSAL ICON & TEXT CONTRAST ENGINE (LIGHT + DARK MODES)');
    expect(css).toContain("font-variation-settings: 'FILL' 1, 'wght' 600, 'GRAD' 0, 'opsz' 24;");
    expect(css).toContain('.text-slate-200, .text-slate-300, .text-slate-400, .text-slate-500');
    expect(css).toContain('.text-indigo-200, .text-indigo-300, .text-indigo-400, .text-indigo-500');
    expect(css).toContain('color: #e2e8f0 !important;');
    expect(buyerHtml).toContain('text-white font-bold text-xs shadow" id="customer-nav-avatar"');
  });

  it('standardizes uniform vertical spacing across footer column items (a, button, plain li)', () => {
    const css = read('public/static/platform_theme.css');
    const buyerHtml = read('public/static/user_dashboard.html');
    const globals = read('app/globals.css');

    expect(buyerHtml).not.toContain('footer a { padding-top: 10px; padding-bottom: 10px; display: inline-block; }');
    expect(css).toContain('footer:not(.sovereign-footer) ul {');
    expect(css).toContain('gap: 0.625rem !important;');
    expect(css).toContain('footer:not(.sovereign-footer) ul > li > a,');
    expect(css).toContain('footer:not(.sovereign-footer) ul > li > button {');
    expect(globals).toContain('footer:not(.sovereign-footer) ul {');
  });
});
