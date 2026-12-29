import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

describe('SuperAdmin stability, race guards, dash fallbacks & mobile button justification', () => {
  const superAdmin = read('public/static/superadmin_console.html');
  const themeCss = read('public/static/platform_theme.css');
  const policiesHtml = read('public/static/seller_policies.html');

  it('guards all 15 SuperAdmin modal hubs against silent-refresh table blinking, error wipes, and out-of-order races', () => {
    const hubs = [
      ['gmv', 'loadGmv'],
      ['so', 'loadStores'],
      ['ts', 'loadTrending'],
      ['ld', 'loadLeads'],
      ['al', 'loadAgentLoad'],
      ['sa', 'loadStoreApi'],
      ['rs', 'loadRegistered'],
      ['kr', 'loadKyc'],
      ['bk', 'loadBanking'],
      ['cp', 'loadComplaints'],
      ['pm', 'loadPremium'],
      ['lc', 'loadLiveChat'],
      ['wr', 'loadWarranty'],
      ['tu', 'loadUsers'],
      ['tx', 'loadTx'],
    ];

    for (const [prefix, fnName] of hubs) {
      const fnIdx = superAdmin.indexOf(`function ${fnName}(silent)`);
      expect(fnIdx, `Missing ${fnName}`).toBeGreaterThan(-1);
      const slice = superAdmin.slice(fnIdx, fnIdx + 3400);
      expect(slice, `${fnName} must increment reqSeq`).toContain('state.reqSeq');
      expect(slice, `${fnName} must compare __reqSeq`).toMatch(/__reqSeq\s*!==\s*state\.reqSeq/);
      expect(
        slice,
        `${fnName} catch must guard table hiding on empty rows`
      ).toMatch(/!state\.rows\s*\|\|\s*!state\.rows\.length/);

      const before = superAdmin.slice(Math.max(0, fnIdx - 1200), fnIdx);
      expect(
        before,
        `${prefix} setLoading must preserve already-loaded rows`
      ).toContain('state.rows.length');
    }
  });

  it('protects Wallet, KYC Queue, Store Rankings, Orders, Testimonials & Analytics from transient wipes and races', () => {
    expect(superAdmin).toContain('var __seq = (st.reqSeq = (st.reqSeq || 0) + 1);');
    expect(superAdmin).toContain('window.__kycQueueSeq');
    expect(superAdmin).toContain('tbody.dataset.hasLiveRows');
    expect(superAdmin).toContain('window.__adminStoresReqSeq');
    expect(superAdmin).toContain('Keeping last synced live stores on screen');
    expect(superAdmin).toContain('var asaReqSeq = 0;');
    expect(superAdmin).toMatch(/window\.ohLoad\s*=\s*async function[\s\S]{0,300}state\.reqSeq/);
    expect(superAdmin).toMatch(/window\.loadAdminTestimonialsPulse\s*=\s*async function[\s\S]{0,300}state\.reqSeq/);
  });

  it('renders em-dash fallbacks for empty cells in tw, kyc, tx, ur, and asa tables', () => {
    expect(superAdmin).toContain("esc(m.status || '—')");
    expect(superAdmin).toContain("esc(p.method || '—')");
    expect(superAdmin).toContain("esc(k.ownerName || '—')");
    expect(superAdmin).toContain("esc(r.owner.phone||'—')");
    expect(superAdmin).toContain("esc(r.membership.status||'—')");
    expect(superAdmin).toContain("esc(r.bankSettle.destination||'—')");
    expect(superAdmin).toContain("esc(st.storeName || '—')");
    expect(superAdmin).toContain("esc(r.productTitle || '—')");
    expect(superAdmin).toContain("esc(r.userName || '—')");
    expect(superAdmin).toContain("esc(r.storeId || '—')");
    expect(superAdmin).toContain("esc(r.storeName || '—')");
  });

  it('extends universal mobile button-bar justification to SuperAdmin and protects scrollable tab strips', () => {
    expect(themeCss).toContain('body.seller-dashboard-body main');
    expect(themeCss).toContain('body.admin-hero-bg main');
    expect(themeCss).toContain('body.admin-hero-bg [id$="-modal"]');
    expect(themeCss).toContain('.overflow-x-auto > div');
    expect(themeCss).toContain('.w-max');
    expect(themeCss).toContain('body.admin-hero-bg #rk-toolbar');
    expect(themeCss).toContain('body.admin-hero-bg #tw-toolbar');
    expect(policiesHtml).toContain('no-smj max-w-6xl mx-auto flex items-center gap-2');
  });

  it('fixes SuperAdmin mobile/tablet sidebar drawer and ships unified centered frosted-glass loaders', () => {
    const themeJs = read('public/static/platform_theme.js');
    const previewLoading = read('app/preview/loading.tsx');
    const buyerPortal = read('components/preview/LiveUserAccountPortal.tsx');
    const globalsCss = read('app/globals.css');

    // SuperAdmin mobile/tablet sidebar fix
    expect(superAdmin).toContain("aside.classList.toggle('open', open);");
    expect(superAdmin).toContain("document.body.classList.toggle('sidebar-open', open);");
    expect(superAdmin).toContain('id="admin-sidebar-backdrop"');
    expect(superAdmin).toContain('z-[9990]');
    expect(superAdmin).toContain('z-[10020]');
    expect(themeCss).toContain('#admin-sidebar:not(.-translate-x-full)');
    expect(themeCss).toContain('@media (max-width: 767px)');
    expect(themeCss).toContain('#admin-sidebar-backdrop');

    // Unified centered loaders across SuperAdmin, Seller, and Buyer
    expect(superAdmin).toContain("z.className='adm-zone-loader'+(compact?' compact':' is-page');");
    expect(themeCss).toContain('.sh-loader-overlay.is-page');
    expect(themeCss).toContain('body .adm-zone-fallback-ring i');
    expect(themeCss).toContain('display: none !important;');
    expect(themeJs).toContain('window.shLoader = {');
    expect(themeJs).toContain('/\\/api\\//.test(url)');
    expect(previewLoading).toContain('sh-loader-overlay is-page');
    expect(buyerPortal).toContain('sh-loader-overlay');
    expect(globalsCss).toContain('.sh-spinner');
  });

  it('hardens SuperAdmin Live overview against fetch-dedupe body reuse, auth races, cold starts & malformed DB rows', () => {
    const overviewSvc = read('lib/data/admin-overview-service.ts');
    const overviewRoute = read('app/api/admin/overview/route.ts');

    // Buffered immutable response snapshot in __admFetchDedupe
    expect(superAdmin).toContain('var bypassDedupe=');
    expect(superAdmin).toContain('new Response(snap.bodyText');
    expect(superAdmin).not.toContain('return p.then(function(r){return r.clone();});');

    // Auth-sync reloads after verifyAdminSessionOnLoad & handleInlineAdminSignIn
    expect(superAdmin).toContain('window.__adminAuthVerified = true;');
    expect(superAdmin).toContain('window.__adminOverviewReqSeq');
    expect(superAdmin).toContain("localStorage.getItem('sh_admin_overview_v1')");
    expect(superAdmin).toContain('id="admin-overview-error-text"');

    // Backend guards
    expect(overviewSvc).toContain('Array.isArray(s.claims)');
    expect(overviewSvc).toContain('Array.isArray(k.locations)');
    expect(overviewSvc).toContain('return { ...overviewCache.data, stale: true };');
    expect(overviewRoute).toContain('OVERVIEW_LOAD_ERROR');
  });

  it('prevents icon stretching, unlocks root stacking context for fixed overlays, and renders mobile notification bell', () => {
    // Strict pure button-bar selector (no blanket width:100% on flex icon boxes!)
    expect(themeCss).toContain(':not(:has(> :not(button):not(a)))');
    expect(themeCss).toContain('body.admin-hero-bg [id$="-modal"]:not(.hidden)');
    expect(themeCss).toContain('body.admin-hero-bg #admin-notif-popover');

    // No backdrop-filter trap on .admin-mesh-bg
    expect(superAdmin).toContain('backdrop-filter: none !important;');
    expect(superAdmin).toContain('body.admin-hero-bg > div.flex-1 { position: relative; z-index: auto; }');

    // Body-mounted full-page loaders for true viewport centering
    expect(superAdmin).toContain('document.body.appendChild(z)');

    // Header notification bell & popover
    expect(superAdmin).toContain('id="admin-notif-btn"');
    expect(superAdmin).toContain('id="admin-notif-popover"');
    expect(superAdmin).toContain('window.toggleAdminNotifications = function');
    expect(superAdmin).toContain('window.renderAdminNotifPopover = function');

    // All 4 newer modals standardized to z-[100001] parent overlay design
    for (const id of ['admin-orders-hub-modal', 'admin-testimonials-hub-modal', 'admin-user-ratings-modal', 'admin-store-analytics-modal']) {
      expect(superAdmin).toMatch(new RegExp(`id="${id}"[^>]*z-\\[100001\\]`));
    }

    // Store Insights modal: pinned top-right close + smj-row-3-cta justified footer
    expect(superAdmin).toContain('aria-label="Close Store Details modal"');
    expect(superAdmin).toContain('smj-row-3-cta flex items-center gap-2 w-full sm:w-auto');

    // Store Analytics modal: parent hub design with toolbar (Print/Share/PDF/CSV/Refresh), KPI strip, 2 charts, collective/individual selection
    expect(superAdmin).toContain('id="asa-sel-badge"');
    expect(superAdmin).toContain('id="asa-select-all"');
    expect(superAdmin).toContain('id="asa-chart-gmv"');
    expect(superAdmin).toContain('id="asa-chart-health"');
    expect(superAdmin).toContain('window.asaPrint = function');
    expect(superAdmin).toContain('window.asaDownloadPdf = function');
    expect(superAdmin).toContain('window.asaExportCsv = function');
    expect(superAdmin).toContain('window.asaShare = async function');
  });

  it('prevents infinite MutationObserver recursion in platform_theme.js shLoader & coalesces Google bar observer', () => {
    const themeJs = read('public/static/platform_theme.js');
    expect(themeJs).toContain('function isOwnLoaderNode(node)');
    expect(themeJs).toContain('.sh-inline-loader, .sh-loader-overlay, .sh-loader-card, .adm-zone-loader, #sh-global-page-loader');
    expect(themeJs).toContain('<div class="sh-loader-label" data-sh-upgraded="1">');
    expect(themeJs).toContain('if (isUpgrading || !node || node.nodeType !== 1) return;');
    expect(themeJs).toContain('const scheduleGoogleBarCheck = (muts) => {');
    expect(themeJs).toContain('if (frame.style.display !== \'none\') frame.style.display = \'none\';');
  });
});
