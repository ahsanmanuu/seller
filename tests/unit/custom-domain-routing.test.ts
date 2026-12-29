import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import { resolvePublishedStoreUrl } from '@/lib/branding/store-url';

describe('Custom domain routing middleware (dtechcart.in -> tkart)', () => {
  it('rewrites apex dtechcart.in root to /published/tkart/index.html', async () => {
    const req = new NextRequest('https://dtechcart.in/', {
      headers: { host: 'dtechcart.in' },
    });
    const res = await middleware(req);
    expect(res.headers.get('x-middleware-rewrite')).toContain('/published/tkart/index.html');
  });

  it('rewrites www.dtechcart.in root to /published/tkart/index.html', async () => {
    const req = new NextRequest('https://www.dtechcart.in/', {
      headers: { host: 'www.dtechcart.in' },
    });
    const res = await middleware(req);
    expect(res.headers.get('x-middleware-rewrite')).toContain('/published/tkart/index.html');
  });

  it('redirects ugly /published/<slug>/index.html and /store/<slug> URLs cleanly on custom domains', async () => {
    const uglyHome = new NextRequest('https://dtechcart.in/published/tkart/index.html', {
      headers: { host: 'dtechcart.in' },
    });
    const homeRes = await middleware(uglyHome);
    expect(homeRes.status).toBe(308);
    expect(homeRes.headers.get('location')).toBe('https://dtechcart.in/');

    const uglyBare = new NextRequest('https://dtechcart.in/published/tkart', {
      headers: { host: 'dtechcart.in' },
    });
    const bareRes = await middleware(uglyBare);
    expect(bareRes.status).toBe(308);
    expect(bareRes.headers.get('location')).toBe('https://dtechcart.in/');

    const uglyShop = new NextRequest('https://dtechcart.in/published/tkart/shop.html?cat=tech', {
      headers: { host: 'dtechcart.in' },
    });
    const shopRes = await middleware(uglyShop);
    expect(shopRes.status).toBe(308);
    expect(shopRes.headers.get('location')).toBe('https://dtechcart.in/shop?cat=tech');

    const uglyIndex = new NextRequest('https://dtechcart.in/index.html', {
      headers: { host: 'dtechcart.in' },
    });
    const idxRes = await middleware(uglyIndex);
    expect(idxRes.status).toBe(308);
    expect(idxRes.headers.get('location')).toBe('https://dtechcart.in/');

    const uglyStore = new NextRequest('https://dtechcart.in/store/tkart/cart', {
      headers: { host: 'dtechcart.in' },
    });
    const storeRes = await middleware(uglyStore);
    expect(storeRes.status).toBe(308);
    expect(storeRes.headers.get('location')).toBe('https://dtechcart.in/cart');

    // Assets under /published/tkart/assets/ must NOT redirect
    const assetReq = new NextRequest('https://dtechcart.in/published/tkart/assets/css/store.css', {
      headers: { host: 'dtechcart.in' },
    });
    const assetRes = await middleware(assetReq);
    expect(assetRes.status).not.toBe(308);
    expect(assetRes.headers.get('location')).toBeNull();
  });

  it('rewrites subpages, product routes, and collections cleanly', async () => {
    const shopReq = new NextRequest('https://dtechcart.in/shop.html?cat=tech', {
      headers: { host: 'dtechcart.in' },
    });
    const shopRes = await middleware(shopReq);
    expect(shopRes.headers.get('x-middleware-rewrite')).toContain('/published/tkart/shop.html?cat=tech');

    const prodReq = new NextRequest('https://dtechcart.in/product/item-42', {
      headers: { host: 'dtechcart.in' },
    });
    const prodRes = await middleware(prodReq);
    expect(prodRes.headers.get('x-middleware-rewrite')).toContain('/store/tkart/product/item-42');

    const colReq = new NextRequest('https://dtechcart.in/collections/festive', {
      headers: { host: 'dtechcart.in' },
    });
    const colRes = await middleware(colReq);
    expect(colRes.headers.get('x-middleware-rewrite')).toContain('/store/tkart/collections/festive');
  });

  it('keeps reserved platform paths and Render host untouched', async () => {
    const apiReq = new NextRequest('https://dtechcart.in/api/health', {
      headers: { host: 'dtechcart.in' },
    });
    expect((await middleware(apiReq)).headers.get('x-middleware-rewrite')).toBeNull();

    const sellerReq = new NextRequest('https://dtechcart.in/seller', {
      headers: { host: 'dtechcart.in' },
    });
    expect((await middleware(sellerReq)).headers.get('x-middleware-rewrite')).toBeNull();

    const renderReq = new NextRequest('https://seller-j37x.onrender.com/', {
      headers: { host: 'seller-j37x.onrender.com' },
    });
    expect((await middleware(renderReq)).headers.get('x-middleware-rewrite')).toBeNull();
  });

  it('supports dynamic CUSTOM_DOMAIN_MAP overrides for future stores', async () => {
    const prev = process.env.CUSTOM_DOMAIN_MAP;
    process.env.CUSTOM_DOMAIN_MAP = JSON.stringify({ 'mybrand.in': 'lko' });
    try {
      const req = new NextRequest('https://www.mybrand.in/', {
        headers: { host: 'www.mybrand.in' },
      });
      const res = await middleware(req);
      expect(res.headers.get('x-middleware-rewrite')).toContain('/published/lko/index.html');

      const uglyFuture = new NextRequest('https://mybrand.in/published/lko/index.html', {
        headers: { host: 'mybrand.in' },
      });
      const futureRes = await middleware(uglyFuture);
      expect(futureRes.status).toBe(308);
      expect(futureRes.headers.get('location')).toBe('https://mybrand.in/');
    } finally {
      if (prev === undefined) delete process.env.CUSTOM_DOMAIN_MAP;
      else process.env.CUSTOM_DOMAIN_MAP = prev;
    }
  });

  it('resolves clean URLs on custom domains and /published/<slug>/ on platform hosts', () => {
    const customReq = new NextRequest('https://dtechcart.in/', { headers: { host: 'dtechcart.in' } });
    expect(resolvePublishedStoreUrl('tkart', { request: customReq })).toBe('https://dtechcart.in/');
    expect(resolvePublishedStoreUrl('tkart', { request: customReq, page: 'shop.html' })).toBe('https://dtechcart.in/shop');
    expect(resolvePublishedStoreUrl('tkart', { customDomain: 'myshop.in' })).toBe('https://myshop.in/');

    const renderReq = new NextRequest('https://seller-j37x.onrender.com/', { headers: { host: 'seller-j37x.onrender.com' } });
    expect(resolvePublishedStoreUrl('tkart', { request: renderReq })).toBe('https://seller-j37x.onrender.com/published/tkart/index.html');
  });

  it('exempts /api/storefront/track from CSRF blocking so public beacon analytics never 403', async () => {
    const trackReq = new NextRequest('https://dtechcart.in/api/storefront/track', {
      method: 'POST',
      headers: { host: 'dtechcart.in', 'content-type': 'application/json', origin: 'https://dtechcart.in' },
      body: JSON.stringify({ storeId: 'tkart', event: 'page_view' }),
    });
    const res = await middleware(trackReq);
    expect(res.status).not.toBe(403);
  });

  it('uses callback replacers when injecting assetShim into </head> so $\' never corrupts HTML', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const src = fs.readFileSync(path.resolve(process.cwd(), 'app/published/[...slug]/route.ts'), 'utf-8');
    expect(src).toContain('html.replace(/<\\/head>/i, () => `${assetShim}\\n</head>`)');
    expect(src).not.toContain('html.replace(/<\\/head>/i, `${assetShim}\\n</head>`)');
  });
});
