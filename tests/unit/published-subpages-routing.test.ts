import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { GET as publishedGet } from '@/app/published/[...slug]/route';
import { GET as storeSubPageGet } from '@/app/store/[slug]/[...page]/route';
import { publishStorefront } from '@/lib/generator/publish';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import {
  normalizePublishedHtmlLinks,
  normalizePublishedInternalHref,
  resolvePublishedPageTarget,
} from '@/lib/branding/published-links';

describe('Published Storefront Sub-Pages & Render 404 Prevention', () => {
  const storeId = 'vitest-subpages-store';
  const pubDir = path.resolve(process.cwd(), 'published', storeId);

  afterAll(() => {
    if (fs.existsSync(pubDir)) {
      fs.rmSync(pubDir, { recursive: true, force: true });
    }
  });

  it('normalizes internal root-relative and extensionless hrefs cleanly inside published HTML', () => {
    expect(normalizePublishedInternalHref('/shop', storeId)).toBe('shop.html');
    expect(normalizePublishedInternalHref('/story', storeId)).toBe('story.html');
    expect(normalizePublishedInternalHref('/about', storeId)).toBe('about.html');
    expect(normalizePublishedInternalHref('/contact', storeId)).toBe('contact.html');
    expect(normalizePublishedInternalHref('/faq', storeId)).toBe('faq.html');
    expect(normalizePublishedInternalHref('/cart', storeId)).toBe('cart.html');
    expect(normalizePublishedInternalHref('/checkout', storeId)).toBe('checkout.html');
    expect(normalizePublishedInternalHref('/wishlist', storeId)).toBe('wishlist.html');
    expect(normalizePublishedInternalHref('/product/diya_01', storeId)).toBe('product.html?id=diya_01');
    expect(normalizePublishedInternalHref('/collections/brass', storeId)).toBe('shop.html?collection=brass');
    expect(normalizePublishedInternalHref('http://localhost:4100/vitest-subpages-store/about', storeId)).toBe('about.html');
    expect(normalizePublishedInternalHref('https://instagram.com/brand', storeId)).toBe('https://instagram.com/brand');

    const html = '<a href="/shop">Shop</a><a href="/story">Story</a><a href="/contact">Contact</a>';
    const normalized = normalizePublishedHtmlLinks(html, storeId);
    expect(normalized).toContain('href="shop.html"');
    expect(normalized).toContain('href="story.html"');
    expect(normalized).toContain('href="contact.html"');
  });

  it('resolves extensionless sub-page aliases cleanly', () => {
    expect(resolvePublishedPageTarget('shop').fileName).toBe('shop.html');
    expect(resolvePublishedPageTarget('story')).toMatchObject({
      fileName: 'story.html',
      fallbackFiles: ['about.html'],
    });
    expect(resolvePublishedPageTarget('about').fileName).toBe('about.html');
    expect(resolvePublishedPageTarget('contact').fileName).toBe('contact.html');
    expect(resolvePublishedPageTarget('product/brass-urli')).toMatchObject({
      fileName: 'product.html',
      queryAdditions: { id: 'brass-urli' },
    });
  });

  it('generates story.html and wishlist.html alongside core pages with zero /shop or /story href leaks', async () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.store.slug = storeId;
    bp.store.name = 'Vitest Subpages Guild';

    const result = await publishStorefront({ blueprint: bp, storeId });
    expect(result.success).toBe(true);

    for (const page of [
      'index.html',
      'shop.html',
      'about.html',
      'story.html',
      'contact.html',
      'faq.html',
      'cart.html',
      'checkout.html',
      'product.html',
      'login.html',
      'register.html',
      'account.html',
      'wishlist.html',
      'privacy.html',
      'terms.html',
      'transit-insurance.html',
    ]) {
      expect(fs.existsSync(path.join(pubDir, page))).toBe(true);
    }

    const indexHtml = fs.readFileSync(path.join(pubDir, 'index.html'), 'utf-8');
    expect(indexHtml).not.toContain('href="/shop"');
    expect(indexHtml).not.toContain('href="/story"');
    expect(indexHtml).toContain('/static/realtime-sync.js');
    expect(indexHtml).toContain('/static/cookie-consent.js');
  }, 25000);

  it('serves /published/<slug>/<page>.html and redirects extensionless /published/<slug>/<page> & /store/<slug>/<page> cleanly', async () => {
    for (const sub of ['shop', 'about', 'story', 'contact', 'faq', 'cart', 'checkout', 'wishlist']) {
      // 1. Extensionless /published/<slug>/<sub> -> 307 to <sub>.html
      const extlessReq = new NextRequest(`https://seller-j37x.onrender.com/published/${storeId}/${sub}`);
      const extlessRes = await publishedGet(extlessReq, { params: { slug: [storeId, sub] } });
      expect(extlessRes.status).toBe(307);
      expect(extlessRes.headers.get('location')).toBe(
        `https://seller-j37x.onrender.com/published/${storeId}/${sub}.html`
      );

      // 2. Canonical /published/<slug>/<sub>.html -> 200 HTML
      const htmlReq = new NextRequest(`https://seller-j37x.onrender.com/published/${storeId}/${sub}.html`);
      const htmlRes = await publishedGet(htmlReq, { params: { slug: [storeId, `${sub}.html`] } });
      expect(htmlRes.status).toBe(200);
      const body = await htmlRes.text();
      expect(body).not.toContain('href="/shop"');
      expect(body).not.toContain('href="/story"');

      // 3. /store/<slug>/<sub> -> 307 to /published/<slug>/<sub>.html
      const storeReq = new NextRequest(`https://seller-j37x.onrender.com/store/${storeId}/${sub}`);
      const storeRes = await storeSubPageGet(storeReq, { params: { slug: storeId, page: [sub] } });
      expect(storeRes.status).toBe(307);
      expect(storeRes.headers.get('location')).toBe(
        `https://seller-j37x.onrender.com/published/${storeId}/${sub}.html`
      );
    }
  });

  it('self-heals after Render ephemeral disk wipe when published/<slug> folder is deleted', async () => {
    // Delete local published directory to simulate Render sleep/restart wiping ephemeral disk
    fs.rmSync(pubDir, { recursive: true, force: true });
    expect(fs.existsSync(pubDir)).toBe(false);

    // Direct request to a sub-page on Render must auto-rehydrate instead of returning 404
    const shopReq = new NextRequest(`https://seller-j37x.onrender.com/published/${storeId}/shop.html`);
    const shopRes = await publishedGet(shopReq, { params: { slug: [storeId, 'shop.html'] } });
    expect(shopRes.status).toBe(200);
    const shopHtml = await shopRes.text();
    expect(shopHtml.length).toBeGreaterThan(500);

    // Companion sub-pages and /store/<slug>/<page> also resolve cleanly after rehydration
    for (const sub of ['about', 'story', 'contact', 'faq']) {
      const subRes = await publishedGet(
        new NextRequest(`https://seller-j37x.onrender.com/published/${storeId}/${sub}.html`),
        { params: { slug: [storeId, `${sub}.html`] } }
      );
      expect(subRes.status).toBe(200);

      const routeRes = await storeSubPageGet(
        new NextRequest(`https://seller-j37x.onrender.com/store/${storeId}/${sub}`),
        { params: { slug: storeId, page: [sub] } }
      );
      expect(routeRes.status).toBe(307);
      expect(routeRes.headers.get('location')).toBe(
        `https://seller-j37x.onrender.com/published/${storeId}/${sub}.html`
      );
    }
  });
});
