import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';
import { POST as publishRoutePost } from '@/app/api/store/publish/route';
import { GET as storeRootGet } from '@/app/store/route';
import { GET as storeSlugGet } from '@/app/store/[slug]/route';
import { GET as publishedGet } from '@/app/published/[...slug]/route';
import { GET as adminGet } from '@/app/admin/route';
import { safeExternalRedirect, resolveExternalOriginForRedirect } from '@/lib/branding/safe-redirect';
import { normalizePublishedStoreHref, resolvePublishedStoreUrl } from '@/lib/branding/store-url';
import { listRegisteredStores } from '@/lib/data/registered-stores';
import { GET as sellerContextGet } from '@/app/api/seller/context/route';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { signSellerToken, SELLER_SESSION_COOKIE } from '@/lib/auth/seller-auth';
import { blueprintStorage } from '@/lib/data/blueprint-storage';

describe('Multi-Tenant Store Publish URL Isolation & Context Resolution', () => {
  it('1. /api/store/publish ignores foreign blueprint.store.slug and publishes to the caller store URL', async () => {
    const loaded = await blueprintStorage.load({ storeId: 'islamic-store' });
    expect(loaded.success).toBe(true);
    const pollutedBp = JSON.parse(JSON.stringify(loaded.data?.blueprint || sampleStoreBlueprint));
    // Simulate stale foreign slug stuck inside blueprint payload
    pollutedBp.store.slug = 'dtech-cart';

    const req = new NextRequest('http://localhost:3000/api/store/publish?storeId=islamic-store', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        storeId: 'islamic-store',
        blueprint: pollutedBp,
      }),
    });

    const res = await publishRoutePost(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.storeId).toBe('islamic-store');
    expect(json.data.storeSlug).toBe('islamic-store');
    expect(json.data.url).toBe('http://localhost:3000/published/islamic-store/index.html');
    expect(json.data.localStoreUrl).toBe('/published/islamic-store/index.html');
  }, 25000);

  it('2. /api/store/publish honors signed seller session cookie when body has stale artisancrafts slug and no query param', async () => {
    const loaded = await blueprintStorage.load({ storeId: 'delhi-store' });
    expect(loaded.success).toBe(true);
    const staleBp = JSON.parse(JSON.stringify(loaded.data?.blueprint || sampleStoreBlueprint));
    staleBp.store.slug = 'artisancrafts';

    const token = signSellerToken({ email: 'i@gmail.com', storeId: 'delhi-store' });
    const req = new NextRequest('http://localhost:3000/api/store/publish', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: `${SELLER_SESSION_COOKIE}=${encodeURIComponent(token)}`,
      },
      body: JSON.stringify({
        storeId: 'artisancrafts',
        blueprint: staleBp,
      }),
    });

    const res = await publishRoutePost(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.storeId).toBe('delhi-store');
    expect(json.data.url).toBe('http://localhost:3000/published/delhi-store/index.html');
  }, 25000);

  it('3. /store and /store/[slug] isolate redirects strictly per session/slug and never leak another tenant store', async () => {
    const token = signSellerToken({ email: 'islamic@gmail.com', storeId: 'islamic-store' });
    const storeReq = new NextRequest('http://localhost:3000/store', {
      headers: { cookie: `${SELLER_SESSION_COOKIE}=${encodeURIComponent(token)}` },
    });
    const storeRes = await storeRootGet(storeReq);
    expect(storeRes.status).toBe(307);
    expect(storeRes.headers.get('location')).toContain('/published/islamic-store/index.html');

    const ctxReq = new NextRequest('http://localhost:3000/api/seller/context', {
      headers: { cookie: `${SELLER_SESSION_COOKIE}=${encodeURIComponent(token)}` },
    });
    const ctxRes = await sellerContextGet(ctxReq);
    const ctxJson = await ctxRes.json();
    expect(ctxJson.authenticated).toBe(true);
    expect(ctxJson.store.slug).toBe('islamic-store');
    expect(ctxJson.publishedUrl).toBe('http://localhost:3000/published/islamic-store/index.html');

    // Visiting an unpublished /store/<slug> must open THAT store's preview sandbox, never another seller's store
    const missingSlugReq = new NextRequest('http://localhost:3000/store/unpublished-brand-xyz');
    const missingSlugRes = await storeSlugGet(missingSlugReq, { params: { slug: 'unpublished-brand-xyz' } });
    expect(missingSlugRes.status).toBe(307);
    expect(missingSlugRes.headers.get('location')).toContain('/preview/index.html?store=unpublished-brand-xyz');
  });

  it('4. Builder TopToolbar, EditorShell, Dashboard, and Theme Studio enforce authenticated session precedence and STORE_PUBLISHED sync', () => {
    const editorShell = fs.readFileSync(path.resolve(process.cwd(), 'components', 'editor', 'EditorShell.tsx'), 'utf-8');
    expect(editorShell).toContain('!explicitParam && ctxJson.authenticated');
    expect(editorShell).toContain('window.history.replaceState');

    const topToolbar = fs.readFileSync(path.resolve(process.cwd(), 'components', 'editor', 'TopToolbar.tsx'), 'utf-8');
    expect(topToolbar).toContain('lockedStoreId');
    expect(topToolbar).toContain('/api/store/publish?storeId=');
    expect(topToolbar).toContain("type: 'STORE_PUBLISHED'");

    const dashboardHtml = fs.readFileSync(path.resolve(process.cwd(), 'public', 'static', 'seller_dashboard.html'), 'utf-8');
    expect(dashboardHtml).toContain('initializeActiveStoreContext');
    expect(dashboardHtml).toContain('/api/seller/');

    const themeStudioHtml = fs.readFileSync(path.resolve(process.cwd(), 'public', 'static', 'theme_studio.html'), 'utf-8');
    expect(themeStudioHtml).not.toContain("fetch('/api/themes/store/store_artisan_01/");
    expect(themeStudioHtml).toContain('studioStoreSlug');
  });

  it('5. SSR publish renderer avoids "use client" client-reference proxy objects in registry/skeleton', () => {
    const skeletonSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'components', 'registry', 'definitions', 'skeleton.tsx'),
      'utf-8'
    );
    expect(skeletonSrc).not.toMatch(/^\s*['"]use client['"]/);

    const navSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'components', 'registry', 'definitions', 'navigation.tsx'),
      'utf-8'
    );
    expect(navSrc).not.toContain("from 'next/link'");

    const compRendererSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'components', 'preview', 'ComponentRenderer.tsx'),
      'utf-8'
    );
    expect(compRendererSrc).toContain("typeof CanvasComponentToolbar === 'function'");

    const commerceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'components', 'registry', 'definitions', 'commerce.tsx'),
      'utf-8'
    );
    expect(commerceSrc).toContain("typeof LiveCartSummary === 'function'");
    expect(commerceSrc).toContain("typeof LiveCheckoutSummary === 'function'");
    expect(commerceSrc).toContain("typeof LiveUserAccountPortal === 'function'");
  });

  it('6. resolves both local and Render origins to unified /published/<slug>/index.html and rewrites legacy localhost:4100 URLs', async () => {
    const localReq = new NextRequest('http://localhost:3000/api/store/publish', {
      headers: { host: 'localhost:3000' },
    });
    expect(resolvePublishedStoreUrl('artisancrafts', { request: localReq })).toBe(
      'http://localhost:3000/published/artisancrafts/index.html'
    );
    const renderReq = new NextRequest('https://seller-j37x.onrender.com/api/store/publish', {
      headers: {
        host: 'seller-j37x.onrender.com',
        'x-forwarded-proto': 'https',
        'x-forwarded-host': 'seller-j37x.onrender.com',
      },
    });
    expect(resolvePublishedStoreUrl('artisancrafts', { request: renderReq })).toBe(
      'https://seller-j37x.onrender.com/published/artisancrafts/index.html'
    );
    // Legacy localhost:4100 persisted URLs must rewrite to /published/artisancrafts/index.html locally AND on Render
    expect(
      normalizePublishedStoreHref('http://localhost:4100/artisancrafts', 'artisancrafts')
    ).toBe('/published/artisancrafts/index.html');

    const origRender = process.env.RENDER;
    process.env.RENDER = 'true';
    try {
      expect(
        normalizePublishedStoreHref('http://localhost:4100/artisancrafts', 'artisancrafts')
      ).toBe('/published/artisancrafts/index.html');
    } finally {
      if (origRender === undefined) delete process.env.RENDER;
      else process.env.RENDER = origRender;
    }

    // Bare /published/artisancrafts must redirect to /published/artisancrafts/index.html
    const bareReq = new NextRequest('https://seller-j37x.onrender.com/published/artisancrafts');
    const bareRes = await publishedGet(bareReq, { params: { slug: ['artisancrafts'] } });
    expect(bareRes.status).toBe(307);
    expect(bareRes.headers.get('location')).toBe(
      'https://seller-j37x.onrender.com/published/artisancrafts/index.html'
    );
  });

  it('7. safeExternalRedirect and Render routes never emit https://localhost:10000 in Location headers', async () => {
    // 7a. Render proxy forwards x-forwarded-host alongside internal https://localhost:10000 request.url
    const forwardedReq = new NextRequest('https://localhost:10000/store/artisancrafts', {
      headers: {
        host: 'localhost:10000',
        'x-forwarded-host': 'seller-j37x.onrender.com',
        'x-forwarded-proto': 'https',
      },
    });
    expect(resolveExternalOriginForRedirect(forwardedReq)).toBe('https://seller-j37x.onrender.com');
    const storeFwdRes = await storeSlugGet(forwardedReq, { params: { slug: 'artisancrafts' } });
    expect(storeFwdRes.status).toBe(307);
    expect(storeFwdRes.headers.get('location')).toBe(
      'https://seller-j37x.onrender.com/published/artisancrafts/index.html'
    );

    const adminFwdReq = new NextRequest('https://localhost:10000/admin', {
      headers: {
        host: 'localhost:10000',
        'x-forwarded-host': 'seller-j37x.onrender.com',
        'x-forwarded-proto': 'https',
      },
    });
    const adminFwdRes = await adminGet(adminFwdReq);
    expect(adminFwdRes.status).toBe(307);
    expect(adminFwdRes.headers.get('location')).toBe('https://seller-j37x.onrender.com/admin/login?next=/admin');

    // 7b. Missing x-forwarded-host while RENDER=true on internal port 10000 must still never leak localhost:10000
    const origRender = process.env.RENDER;
    const origExtUrl = process.env.RENDER_EXTERNAL_URL;
    const origPubBase = process.env.NEXT_PUBLIC_PUBLISHED_BASE_URL;
    const origAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    process.env.RENDER = 'true';
    delete process.env.RENDER_EXTERNAL_URL;
    delete process.env.NEXT_PUBLIC_PUBLISHED_BASE_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    try {
      const bareInternalReq = new NextRequest('https://localhost:10000/published/artisancrafts', {
        headers: { host: 'localhost:10000' },
      });
      const bareInternalRes = await publishedGet(bareInternalReq, { params: { slug: ['artisancrafts'] } });
      expect(bareInternalRes.status).toBe(307);
      const loc = bareInternalRes.headers.get('location') || '';
      expect(loc).not.toContain('localhost:10000');
      expect(loc).toBe('/published/artisancrafts/index.html');

      const directRedirectRes = safeExternalRedirect('/published/artisancrafts/index.html', bareInternalReq);
      expect(directRedirectRes.headers.get('location')).toBe('/published/artisancrafts/index.html');
    } finally {
      if (origRender === undefined) delete process.env.RENDER;
      else process.env.RENDER = origRender;
      if (origExtUrl === undefined) delete process.env.RENDER_EXTERNAL_URL;
      else process.env.RENDER_EXTERNAL_URL = origExtUrl;
      if (origPubBase === undefined) delete process.env.NEXT_PUBLIC_PUBLISHED_BASE_URL;
      else process.env.NEXT_PUBLIC_PUBLISHED_BASE_URL = origPubBase;
      if (origAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = origAppUrl;
    }
  });

  it('8. listRegisteredStores & HTML portals unify Visit Store URL with Published Store URL', async () => {
    const stores = await listRegisteredStores();
    const artisan = stores.find((s) => s.slug === 'artisancrafts');
    expect(artisan).toBeTruthy();
    if (artisan && artisan.isPublished) {
      expect(artisan.publishedUrl).toBeTruthy();
      expect(artisan.storefrontUrl).toBe(artisan.publishedUrl);
    }

    const regHtml = fs.readFileSync(path.resolve(process.cwd(), 'public', 'static', 'registered_stores.html'), 'utf-8');
    expect(regHtml).toContain('window.resolveVisitStoreHref');
    expect(regHtml).not.toContain('href="/store/${encodeURIComponent(store.slug)}"');

    const superadminHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'superadmin_console.html'),
      'utf-8'
    );
    expect(superadminHtml).toContain('window.__resolveVisitStoreUrl');

    const landingHtml = fs.readFileSync(path.resolve(process.cwd(), 'public', 'static', 'landing_page.html'), 'utf-8');
    expect(landingHtml).not.toContain('localhost:4100');
    expect(landingHtml).toContain('/published/');
    expect(landingHtml).not.toContain('href="/store/artisancrafts"');
  });
});
