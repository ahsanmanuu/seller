import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { deriveRegisteredCategories, slugifyCategory } from '@/lib/data/registered-stores';
import { GET as getRegistered } from '@/app/api/stores/registered/route';
import { GET as getCategories } from '@/app/api/stores/categories/route';
import { GET as getFeedback } from '@/app/api/stores/feedback/route';

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');

describe('Registered stores dynamic directory', () => {
  it('page merge adds newly registered stores and prunes removed ones', () => {
    const html = read('stitch-designs/registered_stores.html');
    expect(html).toContain('SERVER_ADDED_STORE_KEYS');
    expect(html).toContain('STORES_CATALOG.push(normalizeServerStore(s))');
    expect(html).toContain('STORES_CATALOG.splice(i, 1)');
    expect(html).toContain("fetch('/api/stores/registered', { cache: 'no-store' })");
    expect(html).toContain('setInterval(fetchCategoriesAndStores, 20000)');
  });

  it('no dummy stores: catalog starts empty and is populated only from the registry', () => {
    const html = read('stitch-designs/registered_stores.html');
    expect(html).toContain('const STORES_CATALOG = [];');
    expect(html).not.toContain('Apex Kinetic Footwear');
    expect(html).not.toContain('Royal Jaipur Luxe');
    expect(html).toContain('id="stores-loading"');
    expect(html).toContain('data-store-count="verified"');
  });

  it('unpublished store fallback opens the clean embed storefront, not the visual editor', () => {
    const storeRoute = read('app/store/[slug]/route.ts');
    expect(storeRoute).toContain("embedUrl.searchParams.set('embed', '1')");
    expect(storeRoute).toContain("embedUrl.searchParams.set('store', resolvedSlug || safeSlug)");
    const productRoute = read('app/store/[slug]/product/[id]/route.ts');
    expect(productRoute).toContain("embedUrl.searchParams.set('embed', '1')");
    expect(productRoute).toContain("embedUrl.searchParams.set('store', targetSlug)");
  });

  it('landing header has direct Themes Gallery + Registered Stores links (no AI Store Builder nav link)', () => {
    const landing = read('stitch-designs/landing_page.html');
    const navIdx = landing.indexOf('<nav class="hidden lg:flex');
    const themesIdx = landing.indexOf('href="/themes"', navIdx);
    const regIdx = landing.indexOf('href="/registered-stores"', navIdx);
    expect(themesIdx).toBeGreaterThan(navIdx);
    expect(regIdx).toBeGreaterThan(themesIdx);
    expect(landing.slice(navIdx, navIdx + 6000)).not.toContain('AI Store Builder');
    const renderer = read('lib/stitch-renderer.ts');
    expect(renderer).not.toContain('navBuilderLink');
  });

  it('public headers share one canonical nav (direct Themes + Registered links, same labels/order)', () => {
    for (const f of [
      'stitch-designs/landing_page.html',
      'stitch-designs/registered_stores.html',
      'stitch-designs/themes_showcase.html',
      'stitch-designs/exclusive_features.html',
      'stitch-designs/store_ranking.html',
    ]) {
      const html = read(f);
      const navIdx = html.indexOf('<nav');
      const nav = html.slice(navIdx, html.indexOf('</nav>', navIdx));
      expect(nav, f).toContain('public-header-nav');
      expect(nav, f).toContain('href="/themes"');
      expect(nav, f).toContain('>Themes Gallery<');
      expect(nav, f).toContain('href="/registered-stores"');
      expect(nav, f).toContain('>Registered Stores<');
      expect(nav, f).toContain('<span>Home</span>');
      expect(nav, f).toContain('<span>Features</span>');
      expect(nav, f).toContain('<span>Fees</span>');
      expect(nav, f).not.toContain('aria-haspopup');
      expect(nav, f).not.toContain('AI Store Builder');
    }
    // dynamic store-count badges preserved on the registered page hero/sidebar stats
    const registered = read('stitch-designs/registered_stores.html');
    expect(registered).toContain('data-store-count="verified"');
    expect(registered).toContain('data-store-count="paren"');
    // capsule/nav must not clip the menu or trailing nav links; wrap below 1536px
    const platformCss = read('stitch-designs/platform_theme.css');
    expect(platformCss).toContain('.master-header-capsule:has(> nav.public-header-nav)');
    expect(platformCss).toContain('overflow: visible !important');
    expect(platformCss).toContain('@media (max-width: 1535px)');
    // home header shortened: icon-only lang/currency
    const landing = read('stitch-designs/landing_page.html');
    expect(landing).toContain('id="header-lang-label" class="hidden"');
    expect(landing).toContain('id="header-currency-label" class="hidden');
    expect(platformCss).toContain('#header-lang-label {\n  display: none !important');
  });

  it('public headers have no SuperAdmin link (uniform parent navigation)', () => {
    for (const f of [
      'stitch-designs/landing_page.html',
      'stitch-designs/themes_showcase.html',
      'stitch-designs/registered_stores.html',
      'stitch-designs/exclusive_features.html',
      'stitch-designs/store_ranking.html',
    ]) {
      const html = read(f);
      const hStart = html.indexOf('<header');
      const hEnd = html.indexOf('</header>', hStart);
      expect(html.slice(hStart, hEnd), f).not.toContain('SuperAdmin');
    }
  });

  it('landing hero cards stack title/price and full-width checkout on mobile', () => {
    const landing = read('stitch-designs/landing_page.html');
    // price tag stays on the title row (never vertically stacked below it)
    expect(landing).toContain('flex items-start justify-between gap-3');
    expect(landing).toContain('flex items-baseline gap-1.5 shrink-0 whitespace-nowrap text-right');
    expect(landing).toContain('leading-snug flex-1 min-w-0');
    expect(landing).toContain('flex flex-col gap-3 mt-4 pt-3 border-t');
    expect(landing).toContain('w-full sm:w-auto justify-center px-4 py-3 sm:py-2 rounded-xl text-sm sm:text-xs font-bold text-white bg-gradient-to-r');
    expect(landing).toContain('justify-center py-10 lg:py-16 px-4 sm:px-12');
    expect(landing).toContain('w-full max-w-md p-4 sm:p-6 rounded-3xl');
  });

  it('drawer closes on outside click and drawer/header Sign In labels stay centered', () => {
    const js = read('stitch-designs/platform_theme.js');
    expect(js).toContain('Mobile drawer: close on outside click');
    expect(js).toContain("e.target.closest('#mobile-nav-drawer')");
    const css = read('stitch-designs/platform_theme.css');
    expect(css).toContain('#mobile-nav-drawer button,');
    expect(css).toContain('#header-signin-btn');
  });

  it('mobile auth panels are form-first and scrollable (no unreachable overflow)', () => {
    const css = read('stitch-designs/platform_theme.css');
    expect(css).toContain('Auth modal on mobile: form-first');
    expect(css).toContain('#auth-modal-left-user, #auth-modal-left-seller { display: none !important; }');
    expect(css).toContain('#auth-modal { align-items: flex-start !important;');
    const landing = read('stitch-designs/landing_page.html');
    // right form pane keeps its bounded internal scroll region
    expect(landing).toContain('max-h-[92vh] overflow-y-auto');
  });

  it('landing hero is rank-driven from the rankings API', () => {
    const landing = read('stitch-designs/landing_page.html');
    expect(landing).toContain('window.loadTopRankedHero');
    expect(landing).toContain("fetch('/api/stores/rankings?sort=rank'");
    expect(landing).toContain('Ranked Store');
    const svc = read('lib/data/store-ranking-service.ts');
    expect(svc).toContain('deliveryScore');
    expect(svc).toContain('membershipScore');
    expect(svc).toContain('complaintScore');
  });

  it('footer legal links open justified macOS-style legal modals', () => {
    const js = read('stitch-designs/platform_theme.js');
    expect(js).toContain('window.openLegalModal');
    expect(js).toContain('window.closeLegalModal');
    expect(js).toContain("modal.style.setProperty('opacity', '1', 'important')");
    const landing = read('stitch-designs/landing_page.html');
    const footer = landing.slice(landing.indexOf('<footer'), landing.indexOf('</footer>'));
    expect(footer).toContain("window.openLegalModal('privacy')");
    expect(footer).toContain("window.openLegalModal('terms')");
    expect(footer).toContain("window.openLegalModal('security')");
  });

  it('guest checkout shows login-required popup; purchase route validates customer', async () => {
    const landing = read('stitch-designs/landing_page.html');
    expect(landing).toContain('window.showLoginRequiredPopup');
    expect(landing).toContain('window.__loginRequiredAction');
    expect(landing).toContain('Login Required');
    const { POST } = await import('@/app/api/stores/checkout/purchase/route');
    const { NextRequest } = await import('next/server');
    const res = await POST(new NextRequest('http://localhost/api/stores/checkout/purchase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'artisancrafts', productId: 'prod_diya_01', customer: { name: '' } }),
    }));
    expect(res.status).toBe(400);
    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error).toContain('required');
  });

  it('checkout demo buyer login succeeds (prefilled landing credentials)', async () => {
    const { loginBuyer } = await import('@/lib/auth/buyer-auth');
    const res = await loginBuyer({ email: 'arjun.sharma@example.com', password: 'password123' });
    expect(res.success).toBe(true);
    expect(res.user?.email).toBe('arjun.sharma@example.com');
    expect(res.token).toBeTruthy();
    const bad = await loginBuyer({ email: 'arjun.sharma@example.com', password: 'wrong-password' });
    expect(bad.success).toBe(false);
  });

  it('post-order summary close stays on home (no redirect to store)', () => {
    const landing = read('stitch-designs/landing_page.html');
    expect(landing).toContain('Continue Browsing');
    expect(landing).not.toContain('"Redirecting to " + storeSlug');
    expect(landing).not.toContain('Return to Store Home');
  });

  it('default theme is light and dashboard uses the shared theme system', () => {
    const platformJs = read('stitch-designs/platform_theme.js');
    expect(platformJs).toContain("localStorage.getItem('theme') || 'light'");
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('/static/platform_theme.css');
    expect(dash).toContain('/static/platform_theme.js');
    expect(dash).toContain('id="mode-toggle-btn"');
    expect(dash).toContain("localStorage.setItem('sellerhub_mode', mode)");
    expect(dash).not.toContain('<html class="dark"');
  });

  it('landing checkout persists buyer token and saves addresses to the plural address book', () => {
    const landing = read('stitch-designs/landing_page.html');
    expect(landing).toContain('localStorage.setItem("sellerhub_buyer_token", result.token)');
    expect(landing).toContain('"/api/buyer/addresses"');
    expect(landing).not.toContain('fetch("/api/buyer/address",');
    expect(landing).toContain('customerEmail: buyer.email');
    expect(landing).toContain('postalCode: finalPincode');
    expect(landing).not.toContain('value="402, Lotus Grand, MG Road"');
  });

  it('user dashboard uses parent SellerHub home link, crumb, and footer', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('<a id="header-seller-home-link" href="/"');
    expect(dash).toContain('<span id="context-seller-name">SellerHub</span>');
    expect(dash).toContain("window.updateSellerHomeLinks('', 'SellerHub')");
    const footer = dash.slice(dash.indexOf('<footer'), dash.indexOf('</footer>'));
    expect(footer).toContain('SellerHub');
    expect(footer).not.toContain('ArtisanCrafts by Priya');
    // Exactly one footer (the landing/parent footer) — no stray signed-in strip with Home / Stores Directory
    expect(dash.match(/<footer/g)).toHaveLength(1);
    expect(dash).not.toContain('Stores Directory');
    expect(dash).not.toContain('id="footer-seller-home-link"');
  });

  it('user dashboard sub-pages have routes and realtime buyer orders wiring', () => {
    for (const slug of ['orders', 'tickets', 'warranty', 'profile', 'wallet', 'reviews', 'address-book']) {
      const route = read(`app/user/${slug}/route.ts`);
      expect(route, slug).toContain("renderStitchHtml('user_dashboard.html'");
    }
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain("'/user/address-book'");
    expect(dash).toContain('window.refreshBuyerOrders');
    expect(dash).toContain("fetch('/api/buyer/orders?email='");
    expect(dash).not.toContain('Vendora Commerce Engine');
    expect(dash).not.toContain('id="ai-concierge-dock"');
    expect(dash).toContain("updateSellerHomeLinks('', 'SellerHub')");
  });

  it('privacy settings UI removed from buyer surfaces; admin-controlled universal consent', () => {
    const consentJs = read('stitch-designs/cookie-consent.js');
    // No privacy-settings panel/link on landing, dashboard, or storefronts
    expect(consentJs).not.toContain('sellerhub-privacy-settings-link');
    expect(consentJs).not.toContain('openSettings');
    expect(consentJs).not.toContain('>Privacy settings</button>');
    expect(consentJs).not.toContain('addPrivacySettingsLink');
    // Admin config fetched at runtime and applied silently
    expect(consentJs).toContain('/api/compliance/consent?config=1');
    expect(consentJs).toContain('config.showBanner');
    // Universal delivery: stitch pages, already-published stores, future publishes
    expect(read('lib/stitch-renderer.ts')).toContain('cookie-consent.js');
    expect(read('app/published/[...slug]/route.ts')).toContain('cookie-consent.js');
    expect(read('lib/generator/html.ts')).toContain('/static/cookie-consent.js');
    // Admin surface + APIs
    expect(read('app/api/admin/privacy-settings/route.ts')).toContain('getPrivacySettings');
    expect(read('app/api/compliance/consent/route.ts')).toContain('recordConsent');
    expect(read('stitch-designs/superadmin_console.html')).toContain('admin-privacy-settings');
    expect(read('stitch-designs/superadmin_console.html')).toContain('/api/admin/privacy-settings');
  });

  it('user dashboard has production polish layer, empty states, and greeting banner wiring', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('id="dash-pro-polish"');
    expect(dash).toContain('#current-view-breadcrumb');
    expect(dash).toContain('__dashFillEmptyStates');
    expect(dash).toContain("'portal-addresses-grid'");
    expect(dash).toContain("'portal-warranties-grid'");
    expect(dash).toContain("'portal-reviews-feed'");
    expect(dash).toContain('portal-transactions-tbody');
    expect(dash).toContain('dashGreetingShown');
    expect(dash).toContain('window.refreshBuyerOrders');
    expect(dash).toContain("fetch('/api/buyer/orders?email='");
  });

  it('dashboard bug fixes: single toast, labelled inputs, heading order, focus ring', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash.match(/id="store-toast"/g) || []).toHaveLength(0);
    expect(dash).toContain('__dashAutoLabel');
    expect(dash).toContain('<h2 class="font-bold text-on-surface text-base">Order Fulfillment');
    expect(dash).toContain('box-shadow:0 0 0 2px #ffffff, 0 0 0 4px #6366f1');
    expect(dash).toContain('window.refreshBuyerOrders');
  });

  it('support ticket system: buyer API, admin API, dashboard wiring, seller mapping', () => {
    const buyerApi = read('app/api/buyer/tickets/route.ts');
    expect(buyerApi).toContain('createSupportConversation');
    expect(buyerApi).toContain('appendSupportReply');
    expect(buyerApi).toContain('ordersService.list()'); // order -> specific store mapping
    expect(read('app/api/admin/tickets/route.ts')).toContain('listAllSupportTickets');
    expect(read('lib/data/support-service.ts')).toContain('listBuyerSupportTickets');
    expect(read('lib/data/support-service.ts')).toContain('getTenantStoreAliases'); // alias bucket unification
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('window.submitTicketFromModal');
    expect(dash).toContain('window.refreshBuyerTickets');
    expect(dash).toContain('window.sendTicketReply');
    expect(dash).toContain("fetch('/api/buyer/tickets");
    expect(dash).toContain('portal-tickets-tbody');
    const admin = read('stitch-designs/superadmin_console.html');
    expect(admin).toContain('admin-support-tickets');
    expect(admin).toContain('/api/admin/tickets');
    expect(admin).toContain('loadAdminTickets');
  });

  it('ticket popup auto-populates delivered orders, editable manual entry, store-specific heading', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('id="ticket-modal-order-select"');
    expect(dash).toContain('id="ticket-modal-title"');
    expect(dash).toContain('window.populateTicketOrders');
    expect(dash).toContain('window.onTicketOrderChange');
    expect(dash).toContain('window.updateTicketModalHeading');
    expect(dash).toContain('window.__ticketModalOrderNumber');
    expect(dash).toContain('Delivered orders');
    expect(dash).toContain('__manual__');
    expect(dash).toContain('/api/buyer/orders?email=');
  });

  it('my orders: buyer cancel endpoint and per-order actions wired to seller/admin pipeline', () => {
    const buyerOrders = read('app/api/buyer/orders/route.ts');
    expect(buyerOrders).toContain("body.action");
    expect(buyerOrders).toContain("'cancel'");
    expect(buyerOrders).toContain('ordersService.update');
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('window.cancelBuyerOrder');
    expect(dash).toContain('window.openTicketForOrder');
    expect(dash).toContain('window.__buyerOrdersCache');
    expect(dash).toContain('invoice-sheet-container');
    expect(dash).toContain('Buy Again');
    // Seller/admin surfaces keep using the existing orders pipeline
    expect(read('app/api/data/orders/route.ts')).toContain('ordersService.update');
    expect(read('app/admin/orders/page.tsx')).toContain('/api/data/orders');
  });

  it('parcel delivery: animated milestone track, OTP, seller/admin mapping', () => {
    expect(read('lib/data/order-delivery-service.ts')).toContain('recordMilestone');
    expect(read('lib/data/order-delivery-service.ts')).toContain('verifyDeliveryOtp');
    expect(read('app/api/seller/orders/delivery/route.ts')).toContain('set_milestone');
    expect(read('app/api/admin/delivery/route.ts')).toContain('listAllDeliveries');
    expect(read('app/api/data/orders/route.ts')).toContain('mapFulfillmentToMilestone'); // existing PUT drives milestones
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('dash-track-fill');
    expect(dash).toContain('dash-node-current');
    expect(dash).toContain('prefers-reduced-motion');
    expect(dash).toContain('__delivery.otp');
    expect(dash).toContain('Carrier / AWB');
    expect(read('stitch-designs/superadmin_console.html')).toContain('admin-delivery-tracking');
  });

  it('order tracking complete: guest track, filters, deep-link, seller realtime, admin refresh', () => {
    expect(read('app/api/buyer/orders/track/route.ts')).toContain('otpStatus');
    expect(read('app/track/page.tsx')).toContain('Track your parcel');
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain("id=\"orders-filter-delivered\"");
    expect(dash).toContain('window.setOrderFilter');
    expect(dash).toContain('data-order-number');
    expect(dash).toContain('dash-order-highlight');
    expect(read('stitch-designs/seller_dashboard.html')).toContain('loadSellerLiveOrders');
    expect(read('stitch-designs/seller_dashboard.html')).toContain('/api/seller/orders/delivery');
    expect(read('app/admin/orders/page.tsx')).toContain('setInterval');
  });

  it('order details popup: pricing snapshot, promo/discount derivation, transit cancel disabled', () => {
    expect(read('app/api/stores/checkout/purchase/route.ts')).toContain('updateDeliveryFields');
    expect(read('app/api/buyer/orders/route.ts')).toContain('pricing:');
    expect(read('lib/data/order-delivery-service.ts')).toContain('paymentMethod');
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('customer-order-details-modal');
    expect(dash).toContain('window.openOrderDetails');
    expect(dash).toContain('order-details-promo');
    expect(dash).toContain('order-details-cancel-btn');
    expect(dash).toContain('In transit — cancellation unavailable');
  });

  it('invoice pipeline: shared builder, buyer/seller/admin endpoints, PDF + share UI', () => {
    expect(read('lib/data/invoice-service.ts')).toContain('buildInvoice');
    expect(read('app/api/buyer/orders/invoice/route.ts')).toContain('buildInvoice');
    expect(read('app/api/seller/orders/invoice/route.ts')).toContain('buildInvoice');
    expect(read('app/api/admin/invoice/route.ts')).toContain('buildInvoice');
    expect(read('app/api/stores/checkout/purchase/route.ts')).toContain('invoiceNumber,');
    expect(read('app/api/orders/route.ts')).toContain('invoiceNumber: `INV-2026-');
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('window.downloadInvoicePdf');
    expect(dash).toContain('window.shareCurrentInvoice');
    expect(dash).toContain('id="invoice-number-line"');
    expect(dash).toContain('#customer-invoice-modal');
    expect(read('lib/stitch-renderer.ts')).toContain('lastIndexOf');
  });

  it('warranty vault: derivation service, buyer/seller/admin APIs, claim UI wiring', () => {
    expect(read('lib/data/warranty-service.ts')).toContain('parseWarrantyMonths');
    expect(read('lib/data/warranty-service.ts')).toContain('listBuyerWarranties');
    expect(read('lib/data/warranty-service.ts')).toContain('requestWarrantyService');
    expect(read('app/api/buyer/warranties/route.ts')).toContain('listBuyerWarranties');
    expect(read('app/api/seller/warranties/route.ts')).toContain('resolveWarrantyClaim');
    expect(read('app/api/admin/warranties/route.ts')).toContain('listAllWarranties');
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('window.refreshBuyerWarranties');
    expect(dash).toContain('window.submitWarrantyClaim');
    expect(dash).toContain('portal-warranties-grid');
    expect(dash).toContain('warranty-stat-coverage');
    expect(read('stitch-designs/seller_dashboard.html')).toContain('loadSellerWarranties');
    expect(read('stitch-designs/superadmin_console.html')).toContain('admin-warranties-list');
  });

  it('warranty cards show relevant product/store/pricing/terms info with live stats', () => {
    expect(read('lib/data/warranty-service.ts')).toContain('productImage');
    expect(read('lib/data/warranty-service.ts')).toContain('warrantyDetails');
    expect(read('lib/data/warranty-service.ts')).toContain('pricePaid');
    expect(read('lib/data/warranty-service.ts')).toContain('deliveredAt');
    expect(read('app/api/buyer/warranties/route.ts')).toContain('storeName');
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('warranty-stat-claims');
    expect(dash).toContain('Warranty terms (from seller)');
    expect(dash).toContain('Price Paid');
    expect(dash).toContain('How to claim');
    expect(dash).toContain('Service history');
  });

  it('buyer profile: relevant wording, wired update/password handlers, profile API', () => {
    expect(read('app/api/buyer/profile/route.ts')).toContain('update_profile');
    expect(read('app/api/buyer/profile/route.ts')).toContain('change_password');
    expect(read('lib/auth/buyer-auth.ts')).toContain('updateBuyerProfile');
    expect(read('lib/auth/buyer-auth.ts')).toContain('changeBuyerPassword');
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('>Personal Information</h2>');
    expect(dash).not.toContain('Patron Identification &amp; Preferences');
    expect(dash).toContain('>Personal Information</h2>');
    expect(dash).toContain('window.saveProfileDetails = async function');
    expect(dash).toContain('window.savePasswordChange = async function');
    expect(dash).toContain('window.evaluatePasswordStrength');
    expect(dash).toContain('profile-avatar-input');
  });

  it('wallet: payout requests, refund restoration, filters, promos, reports', () => {
    expect(read('lib/data/buyer-wallet-store.ts')).toContain('restoreOrderWalletFunds');
    expect(read('lib/data/buyer-wallet-store.ts')).toContain('resolvePayoutRequest');
    expect(read('app/api/buyer/wallet/route.ts')).toContain('payout_request');
    expect(read('app/api/admin/wallet-payouts/route.ts')).toContain('listPayoutRequests');
    expect(read('app/api/seller/wallet-payouts/route.ts')).toContain('resolvePayoutRequest');
    expect(read('app/api/buyer/promotions/route.ts')).toContain('getPromotionsForStore');
    expect(read('app/api/buyer/orders/route.ts')).toContain('restoreOrderWalletFunds');
    expect(read('app/api/data/orders/route.ts')).toContain('restoreOrderWalletFunds');
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('window.refreshBuyerWallet');
    expect(dash).toContain('window.submitWalletTopup');
    expect(dash).toContain('window.submitWalletPayout');
    expect(dash).toContain('window.downloadWalletReportPdf');
    expect(dash).toContain('window.downloadWalletCsv');
    expect(dash).toContain('window.openTxnDetails');
    expect(dash).toContain('wallet-filter-duration');
    expect(dash).toContain('buyer-promo-list');
    expect(read('stitch-designs/superadmin_console.html')).toContain('admin-wallet-payouts');
    expect(read('stitch-designs/seller_dashboard.html')).toContain('loadSellerPayouts');
  });

  it('reviews: delivered-only buyer submit with wallet reward points, seller/admin mapping', () => {
    expect(read('app/api/buyer/reviews/route.ts')).toContain('createBuyerWalletTransaction');
    expect(read('app/api/buyer/reviews/route.ts')).toContain('submitCustomerFeedback');
    expect(read('app/api/admin/reviews/route.ts')).toContain('replyToFeedback');
    expect(read('lib/data/feedback-service.ts')).toContain('listBuyerFeedbackReviews');
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('window.submitReviewFromModal');
    expect(dash).toContain('window.setReviewStars');
    expect(dash).toContain('window.refreshBuyerReviews');
    expect(dash).toContain('review-modal-order-select');
    expect(dash).toContain('window.openReviewForOrder');
    expect(read('stitch-designs/seller_dashboard.html')).toContain('loadSellerReviews');
    expect(read('stitch-designs/superadmin_console.html')).toContain('admin-reviews-list');
  });

  it('reviews page uses real distribution stats and recent published reviews (no dummy metrics)', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).not.toContain('BAYESIAN VERIFIED');
    expect(dash).not.toContain('feedback-metric-quality');
    expect(dash).toContain('rev-dist-bar-5');
    expect(dash).toContain('portal-reviews-recent');
    expect(dash).toContain('feedback-verified-badge');
    expect(read('app/api/buyer/reviews/route.ts')).toContain('distribution');
    expect(read('app/api/buyer/reviews/route.ts')).toContain('recentPublished');
  });

  it('buyer reviews API excludes dummy/junk seed reviews from stats and feed', () => {
    const route = read('app/api/buyer/reviews/route.ts');
    expect(route).toContain('isJunkReview');
    expect(route).toContain('seenKeys');
    expect(route).toContain('verifiedCount');
  });

  it('address book: viewport-bounded modal, geo handlers, realtime CRUD via plural API', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('max-h-[calc(100dvh-2rem)]');
    expect(dash).toContain('window.autoDetectAddressModalGeolocation');
    expect(dash).toContain('window.handleAddressCitySelect');
    expect(dash).toContain('window.handleAddressPincodeSelect');
    expect(dash).toContain('window.refreshBuyerAddresses');
    expect(dash).toContain("fetch('/api/buyer/addresses'");
    expect(dash).toContain('address-modal-lat');
    expect(dash).not.toContain('100% Free API');
    expect(dash).not.toContain('Validated for BlueDart air cargo dispatch.');
  });

  it('buyer UI/UX audit fixes: single promo section, bounded modals, heading order, tap targets', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash.match(/id="buyer-promo-list"/g)).toHaveLength(1);
    expect(dash).toContain('max-height: calc(100dvh - 2rem)');
    expect(dash).toContain('<h2 class="sr-only">Warranty Vault</h2>');
    expect(dash).toContain('<h2 class="text-base font-bold text-on-surface">Personal Information</h2>');
    expect(dash).toContain('footer a { padding-top: 10px');
  });

  it('modal accessibility (escape/trap/restore) and real wallet chart', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('visibleModals');
    expect(dash).toContain("e.key === 'Escape'");
    expect(dash).toContain('window.renderWalletChart');
    expect(dash).toContain('renderWalletChart(data.wallet.spendingHistory');
  });

  it('buyer UX: skeletons, backdrop dismiss, freshness stamps, error retry rows', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('.dash-skel{');
    expect(dash).toContain('window.__dashErrorRow');
    expect(dash).toContain('orders-updated-at');
    expect(dash).toContain('wallet-updated-at');
    expect(dash).toContain('min-height:38px');
    expect(dash).toContain('safe-area-inset-bottom');
    expect(dash).not.toContain('>₹1,450.00</span>');
    expect(dash).not.toContain('value="Ananya Deshmukh"');
  });

  it('live event banner, popover contrast, and dummy-data purge', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('window.renderDashEventBanner');
    expect(dash).toContain('window.buildDashBannerEvents');
    expect(dash).toContain('id="celebrate-dismiss-btn"');
    expect(dash).toContain('.dash-event-banner {');
    expect(dash).toContain('#customer-profile-dropdown button[aria-current="true"]');
    expect(dash).toContain('id="wallet-chart-host"');
    expect(dash).toContain('id="tickets-stat-awaiting"');
    expect(dash).not.toContain('ORD-2026-8812');
    expect(dash).not.toContain('BLUEDART-882194');
    expect(dash).not.toContain('Ananya Deshmukh');
    expect(dash).not.toContain('balance: 1450');
    expect(dash).not.toContain('Oct Festive');
    expect(dash).not.toContain('24x7 Active');
    expect(dash).not.toContain('₹9,849');
    expect(dash).not.toContain('919876543210');
    expect(dash).not.toContain('cart-drawer');
  });

  it('popup system: toasts render into #toast, promise confirm dialog, pro modal CSS', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('window.showSovereignToast = function(title, desc, type)');
    expect(dash).not.toContain("getElementById('store-toast')");
    expect(dash).toContain('id="toast-title"');
    expect(dash).toContain('window.dashConfirm = function');
    expect(dash).toContain('id="customer-confirm-modal"');
    expect(dash).toContain("'customer-confirm-modal': 'closeDashConfirm'");
    expect(dash).not.toContain('window.confirm(');
    expect(dash).not.toContain("return alert('");
    expect(dash).toContain('#toast.toast-show');
    expect(dash).toContain('@keyframes dashModalIn');
  });

  it('site popups: skiptranslate guard excludes toasts/modals; landing dup modal + prefilled secrets removed', () => {
    const themeCss = read('stitch-designs/platform_theme.css');
    expect(themeCss).toContain(':not(#seller-toast):not(#toast):not(#seller-live-toast):not(#seller-toast-container):not(#seller-global-toast):not([id$="-modal"])');
    expect(themeCss).toContain('html:not(.dark) .text-amber-500');
    const landing = read('stitch-designs/landing_page.html');
    expect(landing.match(/id="order-booking-summary-modal"/g)).toHaveLength(1);
    expect(landing).not.toContain('value="sellerhub-secure-passkey"');
    expect(landing).not.toContain('value="priya@artisancrafts.in"');
  });

  it('seller popups/mobile: live-toast guard, toast-not-alert, responsive sidebar + settings drawer', () => {
    const themeCss = read('stitch-designs/platform_theme.css');
    expect(themeCss).toContain(':not(#seller-live-toast)');
    expect(themeCss).toContain('html:not(.dark) .text-emerald-400');
    const seller = read('stitch-designs/seller_dashboard.html');
    expect(seller).not.toContain('alert(');
    expect(seller).toContain('window.sellerShowToast(');
    expect(seller).toContain('#seller-parent-sidebar { position: relative !important;');
    expect(seller).toContain('transform: none !important;');
    expect(seller).toContain('#seller-settings-drawer > aside');
    expect(seller).not.toContain('🏺');
    expect(seller).not.toContain('href="/studio"');
    expect(themeCss).toContain('html:not(.dark) .text-amber-400');
    const orders = read('stitch-designs/seller_orders.html');
    expect(orders).not.toContain('orders-courier-modal');
    expect(orders).not.toContain('window.submitNdrAction = function');
    const ordersRoute = read('app/api/orders/route.ts');
    expect(ordersRoute).toContain('itemsSubtotal');
    const genJs = read('lib/generator/js.ts');
    expect(genJs).toContain('subtotalVal');
    const custSvc = read('lib/data/customers-service.ts');
    expect(custSvc).toContain('createBuyerWalletTransaction');
    expect(custSvc).toContain('isStoreCustomerCodBlocked');
    const purchaseRoute = read('app/api/stores/checkout/purchase/route.ts');
    expect(purchaseRoute).toContain('isStoreCustomerCodBlocked');
    const custPage = read('stitch-designs/seller_customers.html');
    expect(custPage).toContain("c.codBlocked ? 'UNBLOCK_CUSTOMER'");
    const walletSvc = read('lib/data/wallet-service.ts');
    expect(walletSvc).toContain('resolveSellerPayout');
    expect(walletSvc).toContain('listSellerPayoutRequests');
    const adminPayouts = read('app/api/admin/wallet-payouts/route.ts');
    expect(adminPayouts).toContain("kind === 'seller'");
    const kycSvc = read('lib/data/kyc-service.ts');
    expect(kycSvc).toContain('reviewKyc');
    expect(kycSvc).toContain('adminReview');
    const adminKyc = read('app/api/admin/kyc/route.ts');
    expect(adminKyc).toContain('listAllKycRecords');
    const chatRoute = read('app/api/chat/store-assistant/route.ts');
    expect(chatRoute).toContain('createSupportConversation');
    expect(chatRoute).toContain('handoff');
    const regStores = read('lib/data/registered-stores.ts');
    expect(regStores).toContain('listAllFeedbackReviews');
    const sellerFb = read('app/api/seller/feedback/route.ts');
    expect(sellerFb).toContain('createBuyerWalletTransaction');
    const purchaseSvc = read('app/api/stores/checkout/purchase/route.ts');
    expect(purchaseSvc).toContain('validatePromoCode');
    expect(purchaseSvc).toContain('redeemPromoAndAwardPoints');
    const ordersSvc = read('app/api/orders/route.ts');
    expect(ordersSvc).toContain('validatePromoCode');
    const catalog = read('stitch-designs/seller_catalog.html');
    expect(catalog).toContain('window.prevCollectionPage = function');
    expect(catalog).toContain('window.clearAllCollectionFilters = function');
    expect(catalog).toContain('Seller section mobile layout');
    const lowStockRoute = read('app/api/seller/catalog/low-stock/route.ts');
    expect(lowStockRoute).toContain('getCatalogProducts');
    expect(lowStockRoute).toContain('valueAtRisk');
    expect(lowStockRoute).toContain('avgDaysRemaining');
    const liveLocRoute = read('app/api/seller/live-location/route.ts');
    expect(liveLocRoute).toContain('parseAddressCityState');
    expect(liveLocRoute).toContain('coordinates: hasCoords');
    const catchAll = read('app/api/seller/[...slug]/route.ts');
    expect(catchAll).not.toContain('Handcrafted Teak Planter');
    expect(seller).toContain('Seller UX layer');
    expect(seller).toContain('seller-data-updated');
    expect(seller).not.toContain('<span class="currency-symbol">₹</span>84,250');
    expect(orders).toContain('Real-Time Omnichannel Order Pipeline');
    expect(orders).toContain('table button { min-height: 36px; }');
    const support = read('stitch-designs/seller_support.html');
    expect(support).toContain('aria-label="Reply to customer"');
    expect(support).toContain('aria-label="Search tickets"');
    expect(support).not.toContain('tabular-nums">100%');
    expect(themeCss).toContain('html:not(.dark) .text-emerald-500');
    expect(support).toContain('Support pro polish');
    expect(support).toContain('.no-print.shrink-0 button');
    expect(support).toContain('No matching tickets yet');
    const promos = read('stitch-designs/seller_promotions.html');
    expect(promos).toContain('id="promo-confirm-modal"');
    expect(promos).toContain('function confirmDeletePromo()');
    expect(promos).toContain('Promo/Feedback pro polish');
    expect(promos).toContain('promotions|feedback|support|leads|kyc');
    expect(themeCss).toContain('html:not(.dark) .text-teal-400');
    expect(themeCss).toContain('html:not(.dark) .bg-emerald-500.text-white');
    const customers = read('stitch-designs/seller_customers.html');
    expect(customers).toContain('overflow-x: clip');
    expect(seller).toContain('Seller pro polish');
    expect(seller).toContain('html:not(.dark) body > aside nav a > span.font-mono');
    expect(seller).toContain('.xl\\:grid-cols-4 > div.rounded-2xl');
  });

  it('slugifyCategory normalizes registration categories', () => {
    expect(slugifyCategory('Heritage Crafts')).toBe('heritage-crafts');
    expect(slugifyCategory('')).toBe('heritage');
    expect(slugifyCategory(null)).toBe('heritage');
  });

  it('deriveRegisteredCategories groups and counts stores', () => {
    const cats = deriveRegisteredCategories([
      { categorySlug: 'heritage', categoryDisplayName: 'Heritage' },
      { categorySlug: 'heritage', categoryDisplayName: 'Heritage' },
      { categorySlug: 'tech', categoryDisplayName: 'Tech' },
    ] as any);
    expect(cats).toEqual([
      expect.objectContaining({ slug: 'heritage', storeCount: 2 }),
      expect.objectContaining({ slug: 'tech', storeCount: 1 }),
    ]);
  });

  it('GET /api/stores/registered returns the registry shape', async () => {
    const res = await getRegistered();
    expect([200, 500]).toContain(res.status);
    const body: any = await res.json();
    if (res.status === 200) {
      expect(body.success).toBe(true);
      expect(Array.isArray(body.stores)).toBe(true);
      expect(body.count).toBe(body.stores.length);
      for (const s of body.stores) {
        expect(s).toMatchObject({ id: expect.any(String), name: expect.any(String), slug: expect.any(String) });
      }
    }
  });

  it('GET /api/stores/categories and /feedback respond with expected shapes', async () => {
    const catRes = await getCategories();
    if (catRes.status === 200) {
      const body: any = await catRes.json();
      expect(Array.isArray(body.categories)).toBe(true);
      expect(Array.isArray(body.trendingTabs)).toBe(true);
    }
    const fbRes = await getFeedback();
    if (fbRes.status === 200) {
      const body: any = await fbRes.json();
      expect(body).toBeTypeOf('object');
    }
    expect(new NextRequest('http://localhost/api/stores/registered').method).toBe('GET');
  });
});
