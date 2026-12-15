import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { normalizeStoreBlueprint } from '@/lib/schemas/blueprint-normalizer';
import {
  buildBrandMonogramSvg,
  formatBrowserTabTitle,
  getStoreMonogram,
  resolveBlueprintBrandAssets,
} from '@/lib/branding/store-branding';
import { publishStorefront } from '@/lib/generator/publish';
import { syncStoreBrandingEverywhere } from '@/lib/branding/server-branding-sync';
import { prisma } from '@/lib/prisma';

const ONE_PIXEL_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('Store Browser Tab Name, Logo & Favicon Propagation', () => {
  beforeEach(() => {
    // No global state mutation needed; each test uses unique store slugs
  });

  it('1. strips leaked ArtisanCrafts titles/SEO metadata for non-artisan stores and formats tab titles with store name', () => {
    const cloned = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    cloned.store = {
      ...cloned.store,
      id: 'id_test-tab-alpha',
      slug: 'test-tab-alpha',
      name: 'Noor Heritage Atelier',
      category: 'Luxury Home Decor',
      logoUrl: '',
      faviconUrl: '/favicon.ico',
    };

    const normalized = normalizeStoreBlueprint(cloned);
    expect(normalized.store.faviconUrl).toBe('');
    expect(normalized.store.description).not.toMatch(/ArtisanCrafts/i);

    const homePage = normalized.pages.find((p) => p.path === '/');
    const shopPage = normalized.pages.find((p) => p.path === '/shop');
    expect(homePage?.title).toContain('Noor Heritage Atelier');
    expect(homePage?.title).not.toMatch(/ArtisanCrafts/i);
    expect(homePage?.seo?.title).toContain('Noor Heritage Atelier');
    expect(homePage?.seo?.title).not.toMatch(/ArtisanCrafts/i);
    expect(shopPage?.seo?.title).not.toMatch(/ArtisanCrafts/i);

    const computedTitle = formatBrowserTabTitle({
      pageTitle: 'ArtisanCrafts - Handcrafted Royal Brassware & Handloom',
      seoTitle: 'ArtisanCrafts - Handcrafted Royal Brassware & Handloom',
      storeName: 'Noor Heritage Atelier',
      storeSlug: 'test-tab-alpha',
      pageName: 'Home',
      pagePath: '/',
      category: 'Luxury Home Decor',
    });
    expect(computedTitle).toBe('Noor Heritage Atelier — Luxury Home Decor');
    expect(getStoreMonogram('Islamic Store')).toBe('IS');
    expect(getStoreMonogram('DELHI STORE')).toBe('DS');

    const monogramSvg = buildBrandMonogramSvg({
      storeName: 'Islamic Store',
      storeSlug: 'islamic-store',
      primaryColor: '#10B981',
    });
    expect(monogramSvg).toContain('>IS</text>');
    expect(monogramSvg).not.toContain('>S</text>');
  });

  it('2. future publishing writes store name title, real PNG favicon, monogram fallback, webmanifest, and store.js hydration', async () => {
    const slug = 'test-brand-tab-future';
    const bp = normalizeStoreBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    bp.store = {
      ...bp.store,
      id: slug,
      slug,
      name: 'Kashi Handloom Collective',
      category: 'Heritage Silks',
      logoUrl: ONE_PIXEL_PNG_DATA_URI,
      faviconUrl: '',
    };
    bp.pages = bp.pages.map((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.type === 'header'
          ? { ...s, props: { ...s.props, logoUrl: ONE_PIXEL_PNG_DATA_URI, logoText: 'Kashi Handloom Collective' } }
          : s
      ),
    }));

    try {
      const pubRes = await publishStorefront({ blueprint: bp, storeId: slug });
      expect(pubRes.success).toBe(true);
      expect(pubRes.storeId).toBe(slug);

      const pubDir = path.join(process.cwd(), 'published', slug);
      const indexHtml = fs.readFileSync(path.join(pubDir, 'index.html'), 'utf-8');
      const shopHtml = fs.readFileSync(path.join(pubDir, 'shop.html'), 'utf-8');
      const svgFav = fs.readFileSync(path.join(pubDir, 'assets', 'images', 'favicon.svg'), 'utf-8');
      const webManifest = JSON.parse(fs.readFileSync(path.join(pubDir, 'site.webmanifest'), 'utf-8'));

      // Browser tab title includes real store name and never leaks ArtisanCrafts
      expect(indexHtml).toMatch(/<title>Kashi Handloom Collective[^<]*<\/title>/);
      expect(indexHtml).not.toMatch(/<title>[^<]*ArtisanCrafts[^<]*<\/title>/i);
      expect(shopHtml).toMatch(/<title>Kashi Handloom Collective[^<]*<\/title>/);

      // Materialized PNG favicon + monogram SVG fallback with KH initials
      expect(fs.existsSync(path.join(pubDir, 'assets', 'images', 'store-favicon.png'))).toBe(true);
      expect(indexHtml).toContain('assets/images/store-favicon.png');
      expect(indexHtml).toContain('rel="apple-touch-icon"');
      expect(indexHtml).toContain('window.__SOVEREIGN_STORE__');
      expect(svgFav).toContain('>KH</text>');
      expect(webManifest.name).toBe('Kashi Handloom Collective');

      // Runtime JS includes dynamic browser tab & BroadcastChannel sync
      const storeJs = fs.readFileSync(path.join(pubDir, 'assets', 'js', 'store.js'), 'utf-8');
      expect(storeJs).toContain('applyBrowserTabBranding');
      expect(storeJs).toContain('STORE_BRANDING_UPDATED');
    } finally {
      try {
        await prisma.publishedDeployment.deleteMany({ where: { storeId: slug } });
        await prisma.blueprintRecord.deleteMany({ where: { storeId: slug } });
        await prisma.storeSettings.deleteMany({ where: { storeId: slug } });
        await prisma.store.deleteMany({ where: { OR: [{ slug }, { id: slug }] } });
      } catch {}
      try {
        fs.rmSync(path.join(process.cwd(), 'published', slug), { recursive: true, force: true });
        fs.rmSync(path.join(process.cwd(), 'lib/data/fallback/blueprints', `${slug}.json`), { force: true });
      } catch {}
    }
  }, 25000);

  it('3. syncStoreBrandingEverywhere silently updates already-published HTML, favicon, settings, and Seller Context', async () => {
    const slug = 'test-brand-tab-already-pub';
    const bp = normalizeStoreBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    bp.store = {
      ...bp.store,
      id: slug,
      slug,
      name: 'Old Name Store',
      category: 'Apparel',
      logoUrl: '',
      faviconUrl: '',
    };

    try {
      const pubRes = await publishStorefront({ blueprint: bp, storeId: slug });
      expect(pubRes.success).toBe(true);

      // Simulate seller updating Store Name & uploading Favicon/Logo from Dashboard/Builder
      const syncRes = await syncStoreBrandingEverywhere({
        storeId: slug,
        storeSlug: slug,
        storeName: 'Zayka Royal Spices',
        logoUrl: ONE_PIXEL_PNG_DATA_URI,
        faviconUrl: ONE_PIXEL_PNG_DATA_URI,
        category: 'Gourmet Spices',
        primaryColor: '#D97706',
      });
      expect(syncRes.publishedSynced).toBe(true);

      const pubDir = path.join(process.cwd(), 'published', slug);
      const updatedIndex = fs.readFileSync(path.join(pubDir, 'index.html'), 'utf-8');
      const storeSnapshot = JSON.parse(fs.readFileSync(path.join(pubDir, 'data', 'store.json'), 'utf-8'));
      const settingsSnapshot = JSON.parse(fs.readFileSync(path.join(pubDir, 'data', 'settings.json'), 'utf-8'));

      expect(updatedIndex).toMatch(/<title>Zayka Royal Spices[^<]*<\/title>/);
      expect(updatedIndex).toContain('assets/images/store-favicon.png');
      expect(storeSnapshot.name).toBe('Zayka Royal Spices');
      expect(storeSnapshot.logoUrl).toBe(ONE_PIXEL_PNG_DATA_URI);
      expect(settingsSnapshot.storeName).toBe('Zayka Royal Spices');
      expect(settingsSnapshot.faviconUrl).toBe(ONE_PIXEL_PNG_DATA_URI);

      const { GET: getSellerContext } = await import('@/app/api/seller/context/route');
      const { NextRequest } = await import('next/server');
      const ctxRes = await getSellerContext(new NextRequest(`http://localhost:3000/api/seller/context?store=${slug}`));
      const ctxJson = await ctxRes.json();
      expect(ctxJson.store.name).toBe('Zayka Royal Spices');
      expect(ctxJson.store.logoUrl).toBe(ONE_PIXEL_PNG_DATA_URI);
      expect(ctxJson.store.faviconUrl).toBe(ONE_PIXEL_PNG_DATA_URI);

      const { blueprintStorage } = await import('@/lib/data/blueprint-storage');
      const reloaded = await blueprintStorage.load({ storeId: slug });
      expect(reloaded.success).toBe(true);
      expect(reloaded.data?.blueprint.store.name).toBe('Zayka Royal Spices');
      expect(reloaded.data?.blueprint.store.logoUrl).toBe(ONE_PIXEL_PNG_DATA_URI);

      const resolvedAssets = resolveBlueprintBrandAssets(reloaded.data!.blueprint, settingsSnapshot);
      expect(resolvedAssets.storeName).toBe('Zayka Royal Spices');
      expect(resolvedAssets.logoUrl).toBe(ONE_PIXEL_PNG_DATA_URI);
      expect(resolvedAssets.faviconUrl).toBe(ONE_PIXEL_PNG_DATA_URI);
    } finally {
      try {
        await prisma.publishedDeployment.deleteMany({ where: { storeId: slug } });
        await prisma.blueprintRecord.deleteMany({ where: { storeId: slug } });
        await prisma.storeSettings.deleteMany({ where: { storeId: slug } });
        await prisma.store.deleteMany({ where: { OR: [{ slug }, { id: slug }] } });
      } catch {}
      try {
        fs.rmSync(path.join(process.cwd(), 'published', slug), { recursive: true, force: true });
        fs.rmSync(path.join(process.cwd(), 'lib/data/fallback/blueprints', `${slug}.json`), { force: true });
      } catch {}
    }
  }, 25000);

  it('4. propagates store name across all pages & AI chat without ArtisanCrafts leaks and removes visitor theme toggle from published output', async () => {
    const { synthesizeBlueprintFromAnswers } = await import('@/lib/ai/blueprint-generator');
    const { aiChatConfigService } = await import('@/lib/data/ai-chat-config');
    const { generateStoreCss } = await import('@/lib/generator/css');
    const { generateStoreJs } = await import('@/lib/generator/js');

    const bp = synthesizeBlueprintFromAnswers({
      'store.name': 'Crescent Books',
      'store.category': 'Books & Stationery',
      'store.contactEmail': 'care@crescentbooks.com',
      'store.requiredPages': ['home', 'shop', 'product', 'cart', 'contact'],
    });
    expect(bp.store.name).toBe('Crescent Books');
    for (const pg of bp.pages) {
      const hdr = pg.sections.find((s) => s.type === 'header');
      const ftr = pg.sections.find((s) => s.type === 'footer');
      if (hdr) expect(hdr.props.logoText).toBe('Crescent Books');
      if (ftr) {
        expect(ftr.props.brandName).toBe('Crescent Books');
        expect(ftr.props.col1Heading).toBe('Crescent Books');
        expect(ftr.props.contactEmail).toBe('care@crescentbooks.com');
      }
      expect(pg.title).toContain('Crescent Books');
    }

    const chatCfg = await aiChatConfigService.getConfig('crescent-books');
    expect(chatCfg.handoverWhatsapp).toBe('');
    expect(chatCfg.quickQuestions.join(' ')).not.toContain('Brassware');

    const css = generateStoreCss(bp.theme);
    const js = generateStoreJs(bp);
    expect(css).not.toContain('.theme-toggle-fixed');
    expect(css).not.toContain('#sovereign-theme-toggle');
    expect(js).not.toContain('function initThemeToggle');
    expect(js).not.toContain('sovereign_theme');
  });
});
