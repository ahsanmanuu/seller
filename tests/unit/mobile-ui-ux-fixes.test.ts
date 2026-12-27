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

  it('uses clean theme-aware buttons, table headers & contrast engine (no global black button boxes) and replaces buyer black top banner', () => {
    const css = read('public/static/platform_theme.css');
    const buyerHtml = read('public/static/user_dashboard.html');
    const buyerPortal = read('components/preview/LiveUserAccountPortal.tsx');
    const globals = read('app/globals.css');

    // Removed blunt global black button hammer & substring [class*="bg-white"] dark-mode bug
    expect(css).not.toContain('UNIFIED DARK BUTTON & HIGH-CONTRAST TEXT ENGINE (SCREEN ONLY)');
    expect(css).not.toContain(':not([class*="bg-white"] *)');
    expect(css).toContain('UNIFIED THEME-AWARE BUTTON, TABLE HEADER & CONTRAST ENGINE (SCREEN ONLY)');
    expect(css).toContain('thead th button');
    expect(css).toContain('background-color: #eef2f7 !important;');
    expect(css).toContain('background-color: #059669 !important;');
    expect(css).toContain('background-color: #4f46e5 !important;');
    expect(css).toContain('background-color: #e11d48 !important;');
    expect(css).toContain("font-variation-settings: 'FILL' 1, 'wght' 600, 'GRAD' 0, 'opsz' 24;");
    expect(globals).toContain('Clean theme-aware table headers, buttons & icons for Next.js Admin / Seller / Buyer portals');

    // Wallet table header in buyer dashboard is now light in Light Mode & dark in Dark Mode
    expect(buyerHtml).toContain('#portal-tab-wallet thead th { background:#eef2f7; color:#0f172a !important;');
    expect(buyerHtml).toContain('html.dark #portal-tab-wallet thead th { background:#1e293b; color:#f1f5f9 !important; }');

    // Buyer top banner no longer black (#0b1220 / bg-slate-900/90)
    expect(buyerHtml).not.toContain('linear-gradient(120deg, #0b1220 0%, #101a2c 55%, #0a2620 100%)');
    expect(buyerHtml).toContain('linear-gradient(125deg, #eff6ff 0%, #e0e7ff 48%, #d1fae5 100%)');
    expect(buyerHtml).toContain('linear-gradient(125deg, #1d4ed8 0%, #4338ca 52%, #0f766e 100%)');
    expect(buyerPortal).toContain('bg-gradient-to-r from-indigo-700 via-blue-700 to-teal-700');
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

  it('fixes Seller mobile Testimonials Pulse overlap, Payment Gateway CONNECTED/SANDBOX opacity bug, Copy Store ID sizing, Orders scroll, and Online pill contrast', () => {
    const dash = read('public/static/seller_dashboard.html');
    const syncJs = read('public/static/sync_engine.js');
    const css = read('public/static/platform_theme.css');

    // Testimonials Pulse stacks vertically below lg with zero pill overlap
    const tpIdx = dash.indexOf('id="seller-testimonials-pulse-card"');
    expect(tpIdx).toBeGreaterThan(-1);
    const tpSnippet = dash.slice(tpIdx, tpIdx + 3600);
    expect(tpSnippet).toContain('flex flex-col lg:flex-row');
    expect(tpSnippet).toContain('w-full lg:flex-1');
    expect(tpSnippet).toContain('min-w-0 overflow-hidden');
    expect(tpSnippet).toContain('self-end lg:self-auto');

    // Removed .replace('bg-', 'text-') bug that turned bg-emerald-500/10 into text-emerald-500/10 (10% opacity invisible text!)
    expect(dash).not.toContain("statusColor.replace('bg-', 'text-')");
    expect(dash).toContain('min-w-[760px]');
    expect(dash).toContain('aria-label="Copy Store ID"');

    // Floating Online pill stays crisp white-on-dark with footer bottom clearance
    expect(syncJs).toContain('id="sync-status-text" class="text-white font-semibold"');
    expect(css).toContain('#sellerhub-sync-hud #sync-status-text');
    expect(css).toContain('button[title="Copy Store ID"]');
    expect(css).toContain('button[title="Copy AWB"]');
  });

  it('keeps ALL Seller mobile sidebars strictly above #seller-mobile-sidebar-backdrop so links remain clickable', () => {
    const css = read('public/static/platform_theme.css');
    const orders = read('public/static/seller_orders.html');
    const dash = read('public/static/seller_dashboard.html');
    const analytics = read('public/static/seller_analytics.html');
    const testimonials = read('public/static/seller_testimonials.html');
    const support = read('public/static/seller_support.html');
    const feedback = read('public/static/seller_feedback.html');

    expect(css).toContain('body > aside:first-of-type');
    expect(css).toContain('aside.fixed.top-0.left-0');
    expect(css).toContain('z-index: 10020 !important;');
    expect(css).toContain('z-index: 10021 !important;');
    expect(css).toContain('pointer-events: auto !important;');
    expect(orders).toContain('id="seller-parent-sidebar" class="fixed top-0 left-0 h-screen w-64 xl:w-72 flex flex-col bg-white/95 dark:bg-[#0c101d]/95 backdrop-blur-2xl border-r border-slate-200 dark:border-white/[0.08] shadow-2xl z-[10020] lg:z-40');
    expect(orders).toContain('aria-label="Copy AWB"');
    expect(dash).toContain('z-[10020] lg:z-40');
    expect(dash).not.toContain('position: relative !important; top: 0 !important; left: 0 !important; width: 100% !important; height: auto !important; max-height: 82dvh');
    expect(analytics).toContain('z-[10020] lg:z-50');
    expect(testimonials).toContain('z-[10020] lg:z-50');
    expect(support).toContain('z-[10020] lg:z-50');
    expect(feedback).toContain('z-[10020] lg:z-50');
  });

  it('fixes Support/Feedback/Promotions 420px mobile gap, blank Send Reminder button, clipped conversion banner & Testimonials mobile layout', () => {
    const css = read('public/static/platform_theme.css');
    const support = read('public/static/seller_support.html');
    const feedback = read('public/static/seller_feedback.html');
    const promos = read('public/static/seller_promotions.html');
    const testimonials = read('public/static/seller_testimonials.html');

    // flex: 1 1 420px is scoped to desktop (>=1024px) so mobile never gets a 420px empty gap
    for (const html of [support, feedback, promos]) {
      expect(html).toContain('@media (min-width: 1024px) {\n    section div.flex-col.lg\\:flex-row > div:first-child { flex: 1 1 420px; min-width: 280px; }');
    }

    // Send Reminder & colored CTA buttons are NOT overridden with white background
    expect(feedback).toContain('button:not([class*="bg-gradient-to-r"]):not([class*="bg-cyan-600"])');
    // Global nowrap rule applies to inline span.font-mono, not block banner divs like #rule-conversion-preview
    expect(css).toContain('span.font-mono.font-bold,');
    expect(css).not.toMatch(/^\.font-mono\.font-bold,/m);
    expect(feedback).toContain('id="rule-conversion-preview" class="w-full min-w-0 max-w-full whitespace-normal break-words');

    // Testimonials search bar gets full width on mobile & stars stay on one line
    expect(testimonials).toContain('w-full sm:flex-1 sm:min-w-[200px]');
    expect(testimonials).toContain('text-amber-500 text-xs mt-0.5 whitespace-nowrap tracking-wide');

    // Promotions Default Pts label never crushes to "D" & Social Media filters wrap cleanly
    const social = read('public/static/seller_social_media.html');
    expect(promos).toContain('<label for="ps-default-pts" class="font-bold whitespace-nowrap shrink-0">Default Pts:</label>');
    expect(promos).toContain('id="promo-search-input"');
    expect(social).toContain("String(a.platform || '').replace(/_/g, ' ')");
    expect(social).toContain('grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto');
  });

  it('fixes Leads eyebrow wrap & Catalog header clipping, missing rule select, URL import header, breadcrumb & floating pills', () => {
    const leads = read('public/static/seller_leads.html');
    const catalog = read('public/static/seller_catalog.html');

    expect(leads).toContain('AI Lead Generation Agent &amp; Competitor Intelligence');
    expect(leads).toContain('break-words whitespace-normal min-w-0');

    // Unclosed <select> bug in renderConditionRows is fixed!
    expect(catalog).toContain('aria-label="Rule field" onchange="window.updateConditionRow');
    expect(catalog).toMatch(/\$\{window\.buildSmartRuleColumnOptions\(r\.column\)\}\s+<\/select>/);
    expect(catalog).toContain('aria-label="Close URL Import modal"');
    expect(catalog).toContain('.Seller-Seller-AiDock .CatalogAiTrigger');
    expect(catalog).toMatch(/#catalog-live-badge\s*\{\s*display:\s*none\s*!important;/);
    expect(catalog).toContain('<span>Quick Search</span>');
    expect(catalog).toContain('class="hover:text-emerald-500 transition font-medium whitespace-nowrap shrink-0">Collections</a>');
  });

  it('prevents Policies Hub tab/badge overlap & Store Ranking mobile header/sort/footer wrapping', () => {
    const policies = read('public/static/seller_policies.html');
    const ranking = read('public/static/store_ranking.html');

    expect(policies).toContain('flex items-center gap-2 text-xs font-semibold w-max min-w-full');
    expect(policies).toContain('hub-tab-btn px-3.5 py-2 rounded-xl transition inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer');
    expect(policies).toContain('Privacy Policy Clauses');
    expect(policies).toContain('+ Add Privacy Clause');

    expect(ranking).toContain('text-xs theme-muted whitespace-nowrap">• Sub-400ms Bharat UPI Checkout');
    expect(ranking).toContain('text-left text-xs sm:text-sm theme-muted max-w-2xl leading-relaxed');
    expect(ranking).toContain('<span class="whitespace-nowrap shrink-0">Sort:</span>');
    expect(ranking).toContain('<span class="whitespace-nowrap">• 0% Platform Commission</span>');
  });

  it('justifies mobile card button bars into 1 row or balanced 2 rows across all Seller pages (zero orphans)', () => {
    const css = read('public/static/platform_theme.css');
    for (const cls of ['.smj-seg-4', '.smj-row-2', '.smj-row-3', '.smj-row-3-cta', '.smj-row-4', '.smj-row-5', '.smj-row-6', '.smj-row-7', '.smj-row-8', '.smj-analytics-toolbar']) {
      expect(css).toContain(cls);
    }
    expect(read('public/static/seller_analytics.html')).toContain('smj-analytics-toolbar');
    expect(read('public/static/seller_analytics.html')).toContain('smj-seg-4');
    expect(read('public/static/seller_testimonials.html')).toContain('smj-row-4');
    expect(read('public/static/seller_payments.html')).toContain('smj-row-4');
    expect(read('public/static/seller_customers.html')).toContain('smj-row-4');
    expect(read('public/static/seller_catalog.html')).toContain('smj-row-4');
    expect(read('public/static/seller_kyc.html')).toContain('smj-row-5');
    expect(read('public/static/seller_wallet.html')).toContain('smj-row-6');
    expect(read('public/static/seller_support.html')).toContain('smj-row-8');
    expect(read('public/static/seller_feedback.html')).toContain('smj-row-7');
    expect(read('public/static/seller_promotions.html')).toContain('smj-row-7');
    expect(read('public/static/seller_leads.html')).toContain('smj-row-8');
    expect(read('public/static/seller_social_media.html')).toContain('smj-row-7');
    expect(read('public/static/seller_orders.html')).toContain('smj-row-3-cta');
    expect(read('public/static/seller_policies.html')).toContain('smj-row-3-cta');
    expect(read('public/static/store_ranking.html')).toContain('smj-row-3');
    expect(read('public/static/seller_dashboard.html')).toContain('smj-row-2');

    // Universal auto-justified mobile button-bar engine for ALL cards, drawers & popups
    expect(css).toContain('UNIVERSAL AUTO-JUSTIFIED MOBILE BUTTON-BAR ENGINE');
    expect(css).toContain(':has(> :is(button, a):nth-child(2):last-child)');
    expect(css).toContain(':has(> :is(button, a):nth-child(5):last-child)');
    expect(css).toContain(':has(> :is(button, a):nth-child(7):last-child)');
    expect(css).toContain('#seller-settings-overlay');
    expect(read('public/static/seller_settings_hub.js')).toContain('smj-row-6 flex flex-wrap items-center gap-2');
    expect(read('public/static/seller_settings_hub.js')).toContain('smj-row-5 flex flex-wrap items-center gap-1.5');
    expect(read('public/static/seller_testimonials.html')).toContain('<div class="smj-row-3 flex flex-wrap items-center gap-2">');
  });

  it('never crushes scrollable min-w tables into 1-letter vertical columns on mobile/tablet', () => {
    const css = read('public/static/platform_theme.css');
    const globals = read('app/globals.css');

    expect(css).not.toContain('table[class*="min-w-"] { min-width: 0 !important; }');
    expect(globals).not.toContain('table[class*="min-w-"] { min-width: 0 !important; }');
    expect(css).toContain('table thead th {');
    expect(css).toContain('#orders-table-body td:last-child button');
  });

  it('prevents clipping/vertical stacking in Seller CRM, KYC Bank Account, and Wallet mobile headers & left-aligns card subtitles', () => {
    const css = read('public/static/platform_theme.css');
    const crm = read('public/static/seller_customers.html');
    const kyc = read('public/static/seller_kyc.html');
    const wallet = read('public/static/seller_wallet.html');

    // Left-alignment preserved against global justify rule
    expect(css).toContain('.text-left,');
    expect(css).toContain('.print-card h2 + p,');

    // Customers CRM header wraps cleanly & buttons never split mid-word
    expect(crm).toContain('flex flex-wrap items-center gap-x-2.5 gap-y-1.5 min-w-0 max-w-full');
    expect(crm).toContain('id="btn-add-customer"');
    expect(crm).toContain('h-9 px-3.5 rounded-xl bg-emerald-600');
    expect(crm).toContain('window.openSeasonalFestivalModal = function (type)');

    // KYC Bank Account & sibling section headers stack on mobile (no 1-letter vertical columns)
    const bankIdx = kyc.indexOf('Bank Account for Store Transactions');
    expect(bankIdx).toBeGreaterThan(-1);
    const bankBlock = kyc.slice(Math.max(0, bankIdx - 750), bankIdx + 500);
    expect(bankBlock).toContain('flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3');
    expect(bankBlock).toContain('min-w-0 flex-1');
    expect(bankBlock).toContain('text-left text-xs text-slate-500');
    expect(kyc).toContain('id="kyc-documents-grid"');
    expect(kyc).toContain('Uploading any image automatically runs lossless WebP compression');

    // Wallet toolbar date inputs stack in 2-col grid on mobile
    expect(wallet).toContain('grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto');
    expect(wallet).toContain('id="btn-print-selected-receipts"');
  });
});
