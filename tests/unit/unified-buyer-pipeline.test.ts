import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'node:vm';
import { NextRequest } from 'next/server';
import { generateStoreJs } from '@/lib/generator/js';
import { GET as publishedGet } from '@/app/published/[...slug]/route';
import { GET as storeSubPageGet } from '@/app/store/[slug]/[...page]/route';
import { POST as buyerLogout } from '@/app/api/buyer/auth/logout/route';
import { resolveUnifiedUserPortalRoute } from '@/lib/branding/published-links';
import { publishStorefront } from '@/lib/generator/publish';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';

describe('Unified Landing & Published Store Buyer Account Pipeline', () => {
  const storeId = 'vitest-unified-user-store';
  const pubDir = path.resolve(process.cwd(), 'published', storeId);

  afterAll(() => {
    if (fs.existsSync(pubDir)) {
      fs.rmSync(pubDir, { recursive: true, force: true });
    }
  });

  it('compiles store.js cleanly and bidirectionally syncs sellerhub_buyer_session & /user/* routes', () => {
    const js = generateStoreJs();
    expect(() => new vm.Script(js)).not.toThrow();

    expect(js).toContain('sellerhub_buyer_session');
    expect(js).toContain('sellerhub_buyer_token');
    expect(js).toContain('sellerhub_last_seller_store');
    expect(js).toContain("fetch('/api/buyer/auth/logout', { method: 'POST' })");
    expect(js).toContain("fetch('/api/buyer/auth/login'");
    expect(js).toContain("fetch('/api/buyer/auth/register'");
    expect(js).toContain('/user/orders');
    expect(js).toContain('/user/tickets');
    expect(js).toContain('/user/warranty');
    expect(js).toContain('/user/wallet');
    expect(js).toContain('/user/reviews');
    expect(js).toContain('/user/address-book');
    expect(js).toContain('/user/profile');
  });

  it('maps published and store sub-page user routes cleanly onto landing /user/* pipeline with store context', async () => {
    const expectedMap: Array<[string, string]> = [
      ['dashboard', 'dashboard'],
      ['orders', 'orders'],
      ['tickets', 'tickets'],
      ['warranty', 'warranty'],
      ['wallet', 'wallet'],
      ['reviews', 'reviews'],
      ['profile', 'profile'],
      ['addresses', 'address-book'],
      ['address-book', 'address-book'],
    ];

    for (const [sub, userView] of expectedMap) {
      expect(resolveUnifiedUserPortalRoute(sub)).toBe(userView);

      const pubReq = new NextRequest(`https://seller-j37x.onrender.com/published/${storeId}/${sub}`);
      const pubRes = await publishedGet(pubReq, { params: { slug: [storeId, sub] } });
      expect(pubRes.status).toBe(307);
      expect(pubRes.headers.get('location')).toBe(
        `https://seller-j37x.onrender.com/user/${userView}?store=${storeId}`
      );

      const storeReq = new NextRequest(`https://seller-j37x.onrender.com/store/${storeId}/${sub}`);
      const storeRes = await storeSubPageGet(storeReq, { params: { slug: storeId, page: [sub] } });
      expect(storeRes.status).toBe(307);
      expect(storeRes.headers.get('location')).toBe(
        `https://seller-j37x.onrender.com/user/${userView}?store=${storeId}`
      );
    }
  });

  it('includes unified portal menu items in generated published storefront headers while preserving guest account lock', async () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.store.slug = storeId;
    bp.store.name = 'Unified Guild';
    const res = await publishStorefront({ blueprint: bp, storeId });
    expect(res.success).toBe(true);

    const indexHtml = fs.readFileSync(path.join(pubDir, 'index.html'), 'utf-8');
    expect(indexHtml).toContain('account.html#orders');
    expect(indexHtml).toContain('account.html#tickets');
    expect(indexHtml).toContain('account.html#warranty');
    expect(indexHtml).toContain('account.html#wallet');
    expect(indexHtml).toContain('account.html#reviews');
    expect(indexHtml).toContain('account.html#addresses');
    expect(indexHtml).toContain('account.html#profile');
    expect(indexHtml).toContain('account.html#wishlist');
  }, 25000);

  it('supports store context preservation, avatar rendering, and realtime sync inside user_dashboard.html', () => {
    const dash = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/user_dashboard.html'), 'utf-8');
    expect(dash).toContain('/published/');
    expect(dash).toContain('sellerhub_last_seller_store');
    expect(dash).toContain('sellerhub_buyer_session');
    expect(dash).toContain('sellerhub:realtime');
    expect(dash).toContain('/static/realtime-sync.js');
    expect(dash).not.toContain("const slug = 'artisancrafts';");
  });

  it('clears sovereign_buyer_session cookie on POST /api/buyer/auth/logout', async () => {
    const res = await buyerLogout();
    expect(res.status).toBe(200);
    const setCookie = res.headers.get('set-cookie') || '';
    expect(setCookie).toContain('sovereign_buyer_session=');
    expect(setCookie).toContain('Max-Age=0');
  });

  it('keeps landing page logins on landing page and keeps published store logins on store home page (index.html)', () => {
    const landingHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/landing_page.html'), 'utf-8');
    const loginBlockStart = landingHtml.indexOf('window.handleUserAuthLogin = async');
    const forgotStart = landingHtml.indexOf('window.handleUserForgotSubmit', loginBlockStart);
    expect(loginBlockStart).toBeGreaterThan(-1);
    expect(forgotStart).toBeGreaterThan(loginBlockStart);
    const authSection = landingHtml.slice(loginBlockStart, forgotStart);
    expect(authSection).not.toContain('window.location.href = "/published/"');
    expect(authSection).toContain('window.closeAuthModal()');
    expect(authSection).toContain('window.initHeaderBuyerSession()');

    const js = generateStoreJs();
    expect(js).not.toContain("|| 'account.html'");
    expect(js).toContain("|| 'index.html'");
    expect(js).toContain("window.location.href = 'index.html'");
  });
});
