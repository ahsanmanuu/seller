import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { MEMBERSHIP_PLAN_RULES, getStoreKyc } from '@/lib/data/kyc-service';
import { listRegisteredStores } from '@/lib/data/registered-stores';
import { registerSellerAndStore } from '@/lib/auth/seller-auth';

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');

describe('Headers consistency, Registered Stores, Mobile Dots, Pricing & 120-Day Starter Plan', () => {
  it('landing, registered-stores, themes, and features share consistent Sign In, Create Store, and #header-buyer-pill', () => {
    for (const f of [
      'stitch-designs/landing_page.html',
      'stitch-designs/registered_stores.html',
      'stitch-designs/themes_showcase.html',
      'stitch-designs/exclusive_features.html',
    ]) {
      const html = read(f);
      const hStart = html.indexOf('<header');
      const hEnd = html.indexOf('</header>', hStart);
      const header = html.slice(hStart, hEnd);

      expect(header, f).toContain('id="header-buyer-pill"');
      expect(header, f).toContain('id="header-signin-btn"');
      expect(header, f).toContain('id="header-cta-btn"');
      expect(header, f).toContain('>Create Store<');
      expect(header, f).not.toContain('Start Free Trial');
      expect(header, f).toContain("window.toggleAuthModal('user')");
      expect(header, f).toContain("window.toggleAuthModal('register')");
    }

    const landing = read('stitch-designs/landing_page.html');
    const drawerStart = landing.indexOf('id="mobile-nav-drawer"');
    const drawer = landing.slice(drawerStart, landing.indexOf('</header>', drawerStart));
    expect(drawer).toContain('href="/registered-stores"');
    expect(drawer).not.toContain('window.openLiveStoresModal()');
  });

  it('platform_theme.css prevents min-height: 36px from distorting slider progress dots on mobile', () => {
    for (const cssPath of ['stitch-designs/platform_theme.css', 'public/static/platform_theme.css']) {
      const css = read(cssPath);
      expect(css, cssPath).toContain('button:not(.slider-dot):not([data-dot]) { min-height: 36px; }');
      expect(css, cssPath).toContain('.slider-dot, button[data-dot]');
      expect(css, cssPath).toContain('min-height: 0 !important');
    }
    const landing = read('stitch-designs/landing_page.html');
    expect(landing).toContain('id="pill-0" aria-label="Slide 1" class="slider-dot h-2 rounded-full');
    expect(landing).toContain('pill.className = "slider-dot h-2 rounded-full');
  });

  it('registered stores directory resolves stores reliably (including disk registry fallback)', async () => {
    const stores = await listRegisteredStores();
    expect(Array.isArray(stores)).toBe(true);
    expect(stores.length).toBeGreaterThan(0);
    expect(stores[0]).toMatchObject({
      id: expect.any(String),
      name: expect.any(String),
      slug: expect.any(String),
      categorySlug: expect.any(String),
    });

    const regHtml = read('stitch-designs/registered_stores.html');
    expect(regHtml).toContain('Promise.allSettled');
    expect(regHtml).toContain('!appliedCats && STORES_CATALOG.length > 0');
  });

  it('landing pricing displays Starter 120 Days, Pro Merchant ₹750, Enterprise Scale ₹5,500 and fits Popular pill on mobile', () => {
    const landing = read('stitch-designs/landing_page.html');
    expect(landing).toContain('Starter Plan');
    expect(landing).toContain('120 Days Free');
    expect(landing).toContain('/ 120 days');
    expect(landing).toContain('id="price-pro-display"');
    expect(landing).toContain('₹750');
    expect(landing).toContain('id="price-ent-display"');
    expect(landing).toContain('₹5,500');
    expect(landing).toContain('Most Popular for Scaling');
    expect(landing).toContain('max-w-[calc(100%-2rem)]');
    expect(landing).toContain('whitespace-nowrap');

    expect(MEMBERSHIP_PLAN_RULES.starter.priceInr).toBe(0);
    expect(MEMBERSHIP_PLAN_RULES.PRO_MERCHANT.priceInr).toBe(750);
    expect(MEMBERSHIP_PLAN_RULES.ENTERPRISE_SWARM.priceInr).toBe(5500);
    expect(MEMBERSHIP_PLAN_RULES.sovereign_enterprise.priceInr).toBe(5500);
  });

  it('registering a new seller auto-activates the default Starter Plan for 120 days', async () => {
    const unique = `starter120_${Date.now()}`;
    const res = await registerSellerAndStore({
      storeName: `Starter Test ${unique}`,
      email: `${unique}@example.com`,
      mobile: '9876501234',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      agreementAccepted: true,
      category: 'heritage',
    });

    expect(res.success).toBe(true);
    expect(res.status).toBe(201);
    expect((res as any).membership?.planType).toBe('starter');
    expect((res as any).membership?.daysRemaining).toBe(120);

    const kyc = await getStoreKyc(res.store.id);
    expect(kyc.membership.planType).toBe('starter');
    expect(kyc.membership.status).toBe('ACTIVE');
    expect(kyc.membership.daysRemaining).toBeGreaterThanOrEqual(119);
    expect(kyc.membership.daysRemaining).toBeLessThanOrEqual(120);
  });

  it('user dashboard wallet/rewards and reviews tabs preserve required hooks with aligned bento grids', () => {
    const dash = read('stitch-designs/user_dashboard.html');
    expect(dash).toContain('id="portal-tab-wallet"');
    expect(dash).toContain('Cashback &amp; Rewards');
    expect(dash).toContain('id="wallet-balance-display"');
    expect(dash).toContain('id="wallet-cashback-display"');
    expect(dash).toContain('id="buyer-promo-list" class="grid grid-cols-1 md:grid-cols-2 gap-3"');
    expect(dash).toContain('id="portal-tab-feedback"');
    expect(dash).toContain('id="feedback-overall-score"');
    expect(dash).toContain('id="feedback-distribution"');
    expect(dash).toContain('id="portal-reviews-feed" class="grid grid-cols-1 md:grid-cols-2 gap-4"');
  });
});
