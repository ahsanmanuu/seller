import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';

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
    } finally {
      if (prev === undefined) delete process.env.CUSTOM_DOMAIN_MAP;
      else process.env.CUSTOM_DOMAIN_MAP = prev;
    }
  });
});
