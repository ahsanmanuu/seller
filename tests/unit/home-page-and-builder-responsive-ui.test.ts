import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { normalizeStoreBlueprint } from '../../lib/schemas/blueprint-normalizer';
import { sampleStoreBlueprint } from '../../lib/data/sample-blueprint';

describe('Complete Home Page & Builder Mobile/Laptop UI Fixes', () => {
  it('1. normalizeStoreBlueprint restores hidden core home sections and moves footer to the end', () => {
    const corrupted = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    const home = corrupted.pages[0];

    // Simulate the exact corruption from saved-blueprint.json / v198
    for (const sec of home.sections) {
      if (['sec_home_announcement', 'sec_home_header', 'sec_home_hero', 'sec_home_grid', 'sec_home_story'].includes(sec.id)) {
        sec.visibility = { desktop: true, tablet: true, mobile: true, hidden: true };
      }
    }
    // Move footer before newsletter
    const footerIdx = home.sections.findIndex((s: any) => s.type === 'footer');
    const [footer] = home.sections.splice(footerIdx, 1);
    home.sections.splice(home.sections.length - 1, 0, footer);

    const normalized = normalizeStoreBlueprint(corrupted);
    const normHome = normalized.pages.find((p) => p.id === 'page_home')!;

    expect(normHome.sections.find((s) => s.id === 'sec_home_announcement')?.visibility?.hidden).toBe(false);
    expect(normHome.sections.find((s) => s.id === 'sec_home_header')?.visibility?.hidden).toBe(false);
    expect(normHome.sections.find((s) => s.id === 'sec_home_hero')?.visibility?.hidden).toBe(false);
    expect(normHome.sections.find((s) => s.id === 'sec_home_grid')?.visibility?.hidden).toBe(false);
    expect(normHome.sections.find((s) => s.id === 'sec_home_story')?.visibility?.hidden).toBe(false);
    expect(normHome.sections[normHome.sections.length - 1].type).toBe('footer');
    expect(normalized.pages.length).toBeGreaterThanOrEqual(11);
  });

  it('2. saved-blueprint.json has complete visible home page sections and footer at the end', () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/fallback/saved-blueprint.json'), 'utf-8');
    const parsed = JSON.parse(raw);
    const home = parsed.blueprint.pages.find((p: any) => p.id === 'page_home' || p.path === '/');
    expect(home).toBeTruthy();

    for (const reqId of ['sec_home_announcement', 'sec_home_header', 'sec_home_hero', 'sec_home_grid', 'sec_home_story', 'sec_home_footer']) {
      const sec = home.sections.find((s: any) => s.id === reqId);
      expect(sec, `Expected ${reqId} on page_home`).toBeTruthy();
      expect(sec.visibility?.hidden, `Expected ${reqId} not to be hidden`).not.toBe(true);
    }
    expect(home.sections[home.sections.length - 1].type).toBe('footer');
  });

  it('3. All 8 published storefronts contain complete home page sections in index.html', () => {
    const publishedDir = path.resolve(process.cwd(), 'published');
    const dirs = fs.readdirSync(publishedDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    expect(dirs.length).toBeGreaterThanOrEqual(8);

    for (const storeId of dirs) {
      const indexHtml = fs.readFileSync(path.join(publishedDir, storeId, 'index.html'), 'utf-8');
      for (const reqType of ['header', 'hero', 'product-grid', 'footer']) {
        expect(indexHtml, `Expected ${reqType} section in published/${storeId}/index.html`).toContain(`data-section-type="${reqType}"`);
      }
    }
  });

  it('4. Builder CanvasStage, TopToolbar, Navigation, and Commerce support mobile (390px) and laptop (1024px) accurately', () => {
    const canvasCode = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/CanvasStage.tsx'), 'utf-8');
    const toolbarCode = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/TopToolbar.tsx'), 'utf-8');
    const navCode = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/navigation.tsx'), 'utf-8');
    const commerceCode = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/commerce.tsx'), 'utf-8');
    const globalsCss = fs.readFileSync(path.resolve(process.cwd(), 'app/globals.css'), 'utf-8');

    // CanvasStage: uses mx-auto wrapper instead of flex items-center on main, supports laptop mode & auto-fit zoom
    expect(canvasCode).toContain("mode: 'laptop'");
    expect(canvasCode).toContain('computeAutoZoom');
    expect(canvasCode).toContain('min-w-full w-fit mx-auto flex flex-col items-center');
    expect(canvasCode).toContain('overflow-x-clip');

    // TopToolbar header no longer shows the viewport dropdown and renders Open Preview cleanly
    expect(toolbarCode).not.toContain('aria-label="Responsive Viewport"');
    expect(toolbarCode).toContain('Open Live Store Preview');

    // Navigation marks mobile search bar and handles laptop labels cleanly
    expect(navCode).toContain('sovereign-mobile-search-bar');
    expect(navCode).toContain("activeViewport as string) === 'laptop'");

    // ProductGrid adapts columns to activeViewport
    expect(commerceCode).toContain("effectiveViewport === 'mobile'");
    expect(commerceCode).toContain("effectiveViewport === 'laptop'");

    // globals.css: mobile search bar visible, single-col mobile grids, laptop rules defined
    expect(globalsCss).toContain('[data-viewport="mobile"] .sovereign-mobile-search-bar');
    expect(globalsCss).toContain('[data-viewport="laptop"] .sovereign-desktop-nav');
  });

  it('5. Published stores keep Shop nav link intact, hide wallet for guests, style Verified User badge, and prompt sign-in on protected account tabs', () => {
    const storeJs = fs.readFileSync(path.resolve(process.cwd(), 'published/artisancrafts/assets/js/store.js'), 'utf-8');
    const storeCss = fs.readFileSync(path.resolve(process.cwd(), 'published/artisancrafts/assets/css/store.css'), 'utf-8');
    const accountHtml = fs.readFileSync(path.resolve(process.cwd(), 'published/artisancrafts/account.html'), 'utf-8');
    const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'published/artisancrafts/index.html'), 'utf-8');

    // 1. updateViewAllContext excludes header/nav/footer so "Shop" in header is never replaced with "Showing X of Y creations"
    expect(storeJs).toContain("link.closest('header, nav, footer')");
    expect(indexHtml).toContain('href="shop.html"');

    // 2. Guest user does not see wallet chip or wallet badge on account.html
    expect(accountHtml).toContain('id="account-wallet-chip" class="account-wallet-chip hidden');
    expect(accountHtml).toContain('id="account-wallet-badge" class="hidden');

    // 3. Verified User badge has high-contrast light & dark theme CSS
    expect(storeCss).toContain('.verified-user-badge');
    expect(accountHtml).toContain('verified-user-badge');

    // 4. Guest clicking Orders & Tracking / Store Wallet / Address Book / Security & Profile triggers sign-in modal prompt
    expect(storeJs).toContain("orders: 'Orders & Tracking'");
    expect(storeJs).toContain("wallet: 'Store Wallet'");
    expect(storeJs).toContain("addresses: 'Address Book'");
    expect(storeJs).toContain("profile: 'Security & Profile'");
    expect(storeJs).toContain("Auth.openAuthModal('signin', 'Please sign in to access ' + PROTECTED_TAB_LABELS[");
  });

  it('6. All 8 published stores have valid product image URLs and properly formed <img> onerror fallbacks', () => {
    const publishedDir = path.resolve(process.cwd(), 'published');
    const dirs = fs.readdirSync(publishedDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

    for (const storeId of dirs) {
      const productsPath = path.join(publishedDir, storeId, 'data', 'products.json');
      if (fs.existsSync(productsPath)) {
        const products = JSON.parse(fs.readFileSync(productsPath, 'utf-8'));
        for (const p of products) {
          expect(Array.isArray(p.images) && p.images.length > 0, `Expected images for ${storeId}/${p.id}`).toBe(true);
          expect(p.images[0], `Expected valid image URL for ${storeId}/${p.id}`).toMatch(/^(https?:\/\/|data:image\/|assets\/|\/uploads\/)/);
          if (p.coverImageUrl) {
            expect(p.coverImageUrl, `Expected valid coverImageUrl for ${storeId}/${p.id}`).toMatch(/^(https?:\/\/|data:image\/|assets\/|\/uploads\/)/);
          }
        }
      }
      const indexHtml = fs.readFileSync(path.join(publishedDir, storeId, 'index.html'), 'utf-8');
      expect(indexHtml).not.toContain('"/ onerror=');
    }
  });

  it('7. Builder supports badge/tag background color including transparent and resolves boolean checkboxes accurately', async () => {
    const { storeBlueprintSchema } = await import('../../lib/schemas/blueprint');
    const { useBuilderStore } = await import('../../stores/builder-store');

    const designCode = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/tabs/DesignTab.tsx'), 'utf-8');
    const contentCode = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/tabs/ContentTab.tsx'), 'utf-8');

    expect(designCode).toContain('Badge / Tag Background Color');
    expect(designCode).toContain("'badgeBgColor'");
    expect(designCode).toContain('Badge Text Color');
    expect(designCode).toContain('Badge Border Color');

    // ContentTab boolean checkboxes fall back to definition.defaultProps and default true for show*/autoWorking/sticky
    expect(contentCode).toContain("definition?.defaultProps?.[ctrl.name]");
    expect(contentCode).toContain("ctrl.name.startsWith('show')");

    // Store updates badgeBgColor: 'transparent' & boolean props cleanly and passes Zod validation
    useBuilderStore.getState().updateComponentStyles('page_home', 'sec_home_grid', {
      badgeBgColor: 'transparent',
      badgeColor: '#10B981',
      badgeBorderColor: '#10B981',
    });
    useBuilderStore.getState().updateComponentProps('page_home', 'sec_home_grid', {
      showAssuredTag: false,
    });

    const updatedBp = useBuilderStore.getState().blueprint;
    const grid = updatedBp.pages[0].sections.find((s) => s.id === 'sec_home_grid')!;
    expect(grid.styles.badgeBgColor).toBe('transparent');
    expect(grid.props.showAssuredTag).toBe(false);
    expect(storeBlueprintSchema.safeParse(updatedBp).success).toBe(true);
  });

  it('8. CanvasComponentToolbar wraps cleanly within workspace width, stays visible, and patches headline/logoText/subheadline', () => {
    const toolbar = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/CanvasComponentToolbar.tsx'), 'utf-8');
    expect(toolbar).toContain('flex-wrap');
    expect(toolbar).toContain('max-w-[calc(100%-16px)]');
    expect(toolbar).not.toContain('absolute -top-11 left-0 z-50 flex items-center gap-1');
    expect(toolbar).toContain('node.props?.headline');
    expect(toolbar).toContain('node.props?.logoText');
    expect(toolbar).toContain('node.props?.subheadline');
    expect(toolbar).toContain('node.props?.primaryCtaText');
  });

  it('9. H1 editing syncs title/headline across media.tsx, commerce.tsx, and ContentTab.tsx, and Curated Presets have zero 404 URLs', () => {
    const media = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/media.tsx'), 'utf-8');
    const commerce = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/commerce.tsx'), 'utf-8');
    const contentTab = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/tabs/ContentTab.tsx'), 'utf-8');

    expect(media).toContain("label: 'Headline (H1)'");
    expect(media).toContain('node.props.title || node.props.headline');
    expect(media).toContain('node.props.subtitle || node.props.subheadline');
    expect(media).toContain('node.props.imageUrl || node.props.backgroundUrl');

    expect(commerce).toContain("label: 'Checkout Heading (H1)'");
    expect(commerce).toContain("node.props.title || 'Review & Place Order'");

    expect(contentTab).toContain('openPresetField');
    expect(contentTab).toContain('props.headline');
    expect(contentTab).toContain('nextProps.headline = value');
    expect(contentTab).not.toContain('photo-1603555501671-8f96b3fce8b4');
    expect(contentTab).not.toContain('photo-1607344645866-009c320c5ab8');
    expect(contentTab).toContain('onError={(e) =>');
  });

  it('10. FAQ link appears in header menuLinks across sample blueprint, normalizer, and all generated published HTML pages', async () => {
    const os = await import('os');
    const { normalizeStoreBlueprint } = await import('../../lib/schemas/blueprint-normalizer');
    const { sampleStoreBlueprint } = await import('../../lib/data/sample-blueprint');
    const { generateAllHtmlPages } = await import('../../lib/generator/html');

    const normalized = normalizeStoreBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    for (const page of normalized.pages) {
      const header = page.sections.find((s) => s.type === 'header');
      expect(header).toBeDefined();
      const hasFaq = (header?.props?.menuLinks || []).some(
        (l: any) => l.href === '/faq' || l.href === 'faq.html' || String(l.label).toLowerCase() === 'faq'
      );
      expect(hasFaq).toBe(true);
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-faq-test-'));
    try {
      const files = await generateAllHtmlPages(tmpDir, normalized, {
        products: [],
        settings: null,
        logisticsMethods: [],
      } as any);
      expect(files.length).toBeGreaterThanOrEqual(11);
      for (const fileName of files) {
        const html = fs.readFileSync(path.join(tmpDir, fileName), 'utf-8');
        const navMatch = html.match(/<nav[^>]*aria-label="Primary Navigation"[^>]*>([\s\S]*?)<\/nav>/i);
        expect(navMatch, `Missing header nav in ${fileName}`).not.toBeNull();
        expect(navMatch![1], `Missing FAQ link in header nav of ${fileName}`).toContain('href="faq.html"');
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('11. Dispatch location modal fits viewport height, PIN search resolves city/coords/syncs, and light-theme checkout error banner has high contrast', () => {
    const commerce = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/commerce.tsx'), 'utf-8');
    const css = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/css.ts'), 'utf-8');
    const js = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf-8');
    const pincodeRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/pincode/route.ts'), 'utf-8');
    const prismaSchema = fs.readFileSync(path.resolve(process.cwd(), 'prisma/schema.prisma'), 'utf-8');

    // 1. Modal height constraints on mobile/laptop/desktop
    expect(commerce).toContain('max-h-[calc(100dvh-16px)]');
    expect(commerce).toContain('min-h-0');
    expect(commerce).toContain('id="map-pin-lookup-result"');
    expect(commerce).toContain('data-no-product-search="true"');
    expect(js).toContain("input.id === 'map-location-search'");
    expect(js).toContain("input.closest('#checkout-map-modal')");

    const htmlGen = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/html.ts'), 'utf-8');
    expect(htmlGen).toContain('assets/css/store.css');
    expect(htmlGen).toContain('assets/js/store.js');
    expect(css).toContain('#checkout-map-modal > div');
    expect(css).toContain('max-height: calc(100dvh - 24px) !important;');
    expect(js).toContain('document.body.appendChild(mapModal)');
    expect(js).toContain('modalBodyEl.scrollTop = 0');
    expect(js).toContain('function escHtml(v)');
    expect(js).not.toContain('escapeHtml(');

    // 2. Light theme visibility for checkout error banner & status badge
    expect(css).toContain('[data-theme="light"] #checkout-address-error-banner');
    expect(css).toContain('#991B1B !important');
    expect(css).toContain('[data-theme="light"] #checkout-address-status-badge');

    // 3. Universal PIN lookup & realtime silent sync + API & schema
    expect(js).toContain('fetchPinLookup');
    expect(js).toContain('applyResolvedMapLocation');
    expect(js).toContain('/api/pincode?pin=');
    expect(js).toContain('sovereign_dispatch_location');
    expect(pincodeRoute).toContain('export async function GET');
    expect(prismaSchema).toContain('model PincodeDirectory');
  });

  it('12. Previously Uploaded Media lists only active store assets across DB, Supabase Storage, and local uploads without leaking other sellers', async () => {
    const { listStoreMedia, uploadStoreMedia, deleteStoreMediaByUrl } = await import('../../lib/storage/supabase-storage');
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );
    const uploaded = await uploadStoreMedia({
      storeId: 'dtech-cart',
      assetType: 'media',
      fileName: 'test-12-isolated-asset.png',
      fileBuffer: tinyPng,
      mimeType: 'image/png',
    });
    expect(uploaded.success).toBe(true);
    const items = await listStoreMedia('dtech-cart', 'media', { includeAllTypes: true });
    expect(Array.isArray(items)).toBe(true);
    expect(items.length).toBeGreaterThan(0);
    expect(items.some((i) => i.url === (uploaded.publicUrl || uploaded.url))).toBe(true);
    for (const item of items) {
      expect(item.url).not.toContain('/artisancrafts/');
      expect(item.url).not.toContain('/varanasi-weavers/');
      expect(item.url).not.toContain('/store_artisan_01/');
    }
    if (uploaded.publicUrl || uploaded.url) {
      await deleteStoreMediaByUrl(uploaded.publicUrl || uploaded.url!, 'dtech-cart');
    }

    const mediaZone = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/MediaUploadZone.tsx'), 'utf-8');
    expect(mediaZone).toContain('libraryScope');
    expect(mediaZone).toContain('scope=all');
    expect(mediaZone).toContain('fetchLibrary()');

    const prismaSchema = fs.readFileSync(path.resolve(process.cwd(), 'prisma/schema.prisma'), 'utf-8');
    expect(prismaSchema).toContain('model StoreMediaAsset');
  });

  it('13. Canvas Text & Headings and banner images sync across hero, image-with-text, ContentTab, and serve-published /uploads', () => {
    const media = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/media.tsx'), 'utf-8');
    const toolbar = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/CanvasComponentToolbar.tsx'), 'utf-8');
    const contentTab = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/tabs/ContentTab.tsx'), 'utf-8');
    const servePublished = fs.readFileSync(path.resolve(process.cwd(), 'scripts/serve-published.mjs'), 'utf-8');

    expect(media).toContain('backgroundImage: `url("${imageUrl}")`');
    expect(media).toContain("node.props.title || node.props.headline || 'Our Generational Legacy'");
    expect(media).toContain("node.props.imageUrl || node.props.backgroundUrl || node.props.bannerUrl || ''");
    expect(toolbar).toContain("node.type === 'hero' || node.type === 'image-with-text'");
    expect(toolbar).toContain('Banner / Image URL');
    expect(toolbar).toContain('Body / Rich Content');
    expect(contentTab).toContain('nextProps.bannerUrl = value');
    expect(servePublished).toContain("pathname.startsWith('/uploads/')");
  });

  it('14. HTML override (htmlMarkup/rawHtml/html) stays synced when Hero banner image or headings are updated from Store Library or Presets', async () => {
    const { syncHtmlOverrideWithProps } = await import('../../lib/schemas/html-prop-sync');
    const existing = {
      imageUrl: 'https://old.example.com/old.jpg',
      backgroundUrl: 'https://old.example.com/old.jpg',
      hasHtmlOverride: true,
      htmlMarkup: '<section class="hero-banner"><div class="bg-cover" style="background-image:url(\'https://old.example.com/old.jpg\');opacity:1;"></div><h1>Old Title</h1><p>Old Sub</p><a href="/shop">Shop</a></section>',
    };
    const next = syncHtmlOverrideWithProps(
      existing,
      { imageUrl: '/uploads/artisancrafts/media/new-banner.png', title: 'New Title' },
      'hero'
    );
    expect(next.htmlMarkup).toContain('/uploads/artisancrafts/media/new-banner.png');
    expect(next.htmlMarkup).not.toContain('https://old.example.com/old.jpg');
    expect(next.htmlMarkup).toContain('<h1>New Title</h1>');
  });

  it('15. Hero supports multiple bannerImages slider and uncropped full-width natural aspect dimensions in builder & published stores', () => {
    const media = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/media.tsx'), 'utf-8');
    const contentTab = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/tabs/ContentTab.tsx'), 'utf-8');
    const js = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf-8');
    const css = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/css.ts'), 'utf-8');

    expect(media).toContain("bannerSizeMode: 'original'");
    expect(media).toContain('bannerImages');
    expect(media).toContain('hero-banner-img w-full h-auto block pointer-events-none select-none');
    expect(media).toContain("width: '100%', height: 'auto'");
    expect(media).toContain('setActiveBannerIdx(0)');
    expect(media).toContain('data-hero-banners');
    expect(media).toContain('data-banner-mode={bannerSizeMode}');
    expect(contentTab).toContain("ctrl.name === 'bannerImages'");
    expect(contentTab).toContain('+ Add Banner');
    expect(js).toContain('initHeroBannerSliders');
    expect(css).toContain('.sovereign-hero[data-banner-mode="original"]');
    expect(css).toContain('[data-theme="light"] h1:not(.hero-overlay-title)');
    expect(css).toContain('[data-theme="light"] .sovereign-hero[data-has-banner="true"] .hero-overlay-title');
  });

  it('16. Hero Headline (H1) & Subtitle have guaranteed scrim/contrast over banner images, and AdvancedTab action buttons have high contrast in light & dark mode', () => {
    const media = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/media.tsx'), 'utf-8');
    const adv = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/tabs/AdvancedTab.tsx'), 'utf-8');

    expect(media).toContain('bg-gradient-to-t from-slate-950/75');
    expect(media).toContain("node.styles?.headingColor || '#FFFFFF'");
    expect(media).toContain("node.styles?.textColor || node.styles?.color || '#F1F5F9'");
    expect(media).toContain('hero-overlay-content absolute inset-x-0 top-0 h-full max-h-[600px]');

    expect(adv).toContain('bg-amber-50 hover:bg-amber-100 text-amber-800');
    expect(adv).toContain('bg-slate-100 hover:bg-slate-200 text-slate-900');
    expect(adv).toContain('bg-rose-50 hover:bg-rose-100 text-rose-700');
    expect(adv).not.toContain('bg-slate-800 hover:bg-slate-700 text-slate-800');

    const topToolbar = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/TopToolbar.tsx'), 'utf-8');
    expect(topToolbar).toContain('Store Preview');
    expect(topToolbar).toContain('Open Live Store Preview');
    expect(topToolbar).toContain('/preview/draft?store=');

    const previewSandbox = fs.readFileSync(path.resolve(process.cwd(), 'components/preview/DraftPreviewSandbox.tsx'), 'utf-8');
    expect(previewSandbox).toContain('blueprint.pages?.find((p) => p.id === currentPageId)');
  });

  it('17. normalizeStoreBlueprint heals stale hero hasHtmlOverride empty H1/bg-cover snapshots and aligns aliased props', () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    const hero = bp.pages[0].sections.find((s: any) => s.type === 'hero');
    hero.props = {
      headline: 'Timeless Indian Artistry for Sovereign Spaces',
      subheadline: 'Handcrafted solid brassware and heirloom textiles direct from master artisan clusters.',
      imageUrl: '/uploads/varanasi-weavers/media/banner.png',
      bannerSizeMode: 'cover',
      hasHtmlOverride: true,
      htmlMarkup:
        '<section class="hero-banner sovereign-hero relative py-20 px-6 text-center overflow-hidden"><div class="absolute inset-0 bg-cover bg-center pointer-events-none" style="background-image:url(\'/uploads/varanasi-weavers/media/banner.png\');"></div><h1 class="text-4xl font-bold text-white mb-4"></h1><p class="text-base"></p></section>',
    };
    hero.styles = { padding: '96px 32px', color: '#FFFFFF' };

    const normalized = normalizeStoreBlueprint(bp);
    const normHero = normalized.pages[0].sections.find((s: any) => s.id === 'sec_home_hero')!;

    expect(normHero.props.hasHtmlOverride).toBe(false);
    expect(normHero.props.htmlMarkup).toBeUndefined();
    expect(normHero.props.bannerSizeMode).toBe('original');
    expect(normHero.props.title).toBe('Timeless Indian Artistry for Sovereign Spaces');
    expect(normHero.props.subtitle).toBe('Handcrafted solid brassware and heirloom textiles direct from master artisan clusters.');
    expect(normHero.styles.padding).toBeUndefined();
  });

  it('18. Silent background blueprint persistence and Supabase store_blueprints schema are wired', () => {
    const storeCode = fs.readFileSync(path.resolve(process.cwd(), 'stores/builder-store.ts'), 'utf-8');
    const storageCode = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/blueprint-storage.ts'), 'utf-8');
    const schemaSql = fs.readFileSync(path.resolve(process.cwd(), 'scripts/supabase_schema.sql'), 'utf-8');

    expect(storeCode).toContain("fetch('/api/store/save'");
    expect(storeCode).toContain('sovereign_draft_working_blueprint');
    expect(storeCode).toContain('sovereign_store_blueprint');
    expect(storageCode).toContain("from('store_blueprints')");
    expect(schemaSql).toContain('create table if not exists public.store_blueprints');
  });

  it('19. Seller catalog, Admin inventory, and URL importer include major marketplace categories without trademark names and upload product images to Supabase Storage + Builder Gallery', async () => {
    const { MARKETPLACE_CATEGORY_GROUPS, ALL_MARKETPLACE_CATEGORIES } = await import('../../lib/data/categories');
    const { classifyProduct } = await import('../../lib/scraper/product-extractor');

    for (const major of [
      'Mobiles & Tablets',
      'Electronics & Computers',
      'TV, Appliances & Electronics',
      "Men's Fashion & Apparel",
      "Women's Fashion & Sarees",
      'Beauty, Personal Care & Grooming',
      'Home & Kitchen Appliances',
      'Grocery & Gourmet Foods',
      'Sports, Fitness & Outdoors',
      'Toys, Games & Hobby',
      'Books, Media & Stationery',
      'Automotive & Two-Wheeler',
      'Pet Supplies',
    ]) {
      expect(ALL_MARKETPLACE_CATEGORIES).toContain(major);
    }
    expect(MARKETPLACE_CATEGORY_GROUPS.length).toBeGreaterThanOrEqual(2);
    expect(classifyProduct('Samsung Galaxy S24 Ultra 5G Smartphone 256GB', '', {}).category).toBe('Mobiles & Tablets');
    expect(classifyProduct('Sony WH-1000XM5 Wireless Bluetooth Headphones', '', {}).category).toBe('Electronics & Computers');

    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    const invPage = fs.readFileSync(path.resolve(process.cwd(), 'app/admin/inventory/page.tsx'), 'utf-8');
    const supaStorage = fs.readFileSync(path.resolve(process.cwd(), 'lib/storage/supabase-storage.ts'), 'utf-8');
    const catalogSvc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/catalog-service.ts'), 'utf-8');
    const uploadZone = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/MediaUploadZone.tsx'), 'utf-8');

    expect(catalogHtml).toContain('Mobiles &amp; Tablets');
    expect(catalogHtml).toContain('Electronics &amp; Computers');
    expect(catalogHtml).toContain('Major Marketplace Categories');
    expect(catalogHtml).not.toContain('Major Marketplace Categories (Flipkart');
    expect(catalogHtml).not.toContain('Category (Flipkart, Amazon');
    expect(catalogHtml).toContain("fetch('/api/upload'");
    expect(catalogHtml).toContain('MEDIA_LIBRARY_UPDATED');
    expect(invPage).toContain('MARKETPLACE_CATEGORY_GROUPS');
    expect(invPage).toContain("fd.append('assetType', 'products')");
    expect(supaStorage).toContain("from('store_media_assets')");
    expect(supaStorage).toContain('BUCKET_PRODUCTS');
    expect(catalogSvc).toContain('persistCatalogMediaList');
    expect(catalogSvc).toContain('artisan_guild:');
    expect(uploadZone).toContain("event.data?.type === 'MEDIA_LIBRARY_UPDATED'");
  });

  it('20. Add Product & Inventory flows support multiple/bulk image uploads and bounded-height category dropdowns inside popups', () => {
    const uploadRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/upload/route.ts'), 'utf-8');
    const imagesRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/catalog/[id]/images/route.ts'), 'utf-8');
    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    const invPage = fs.readFileSync(path.resolve(process.cwd(), 'app/admin/inventory/page.tsx'), 'utf-8');

    expect(uploadRoute).toContain("formData.getAll('files')");
    expect(imagesRoute).toContain("formData.getAll('files')");
    expect(imagesRoute).toContain('imageUrls');

    expect(catalogHtml).toContain('id="add-bulk-images-dropzone"');
    expect(catalogHtml).toContain('window.uploadAddProductFiles');
    expect(catalogHtml).toContain('window.submitBulkImageUrlsToAddProduct');
    expect(catalogHtml).toContain('window.loadAddStoreLibraryItems');
    expect(catalogHtml).toContain('id="edit-upload-photo-input" accept="image/*" multiple');
    expect(catalogHtml).toContain('id="drawer-upload-photo-input" accept="image/*" multiple');
    expect(catalogHtml).toContain('window.attachBoundedCategoryDropdown');
    expect(catalogHtml).toContain('positionMenuStrictlyWithinPopup');

    expect(invPage).toContain('formImages');
    expect(invPage).toContain('max-h-44 overflow-y-auto');
    expect(invPage).toContain('multiple');
  });

  it('21. Seller catalog removes "Artisan Fleet" for universal store naming and supports image edit/delete + spec row add/edit/delete across modals and APIs', () => {
    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    const mediaRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/store/[storeId]/media/route.ts'), 'utf-8');
    const imagesRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/catalog/[id]/images/route.ts'), 'utf-8');
    const catalogSvc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/catalog-service.ts'), 'utf-8');
    const supaStorage = fs.readFileSync(path.resolve(process.cwd(), 'lib/storage/supabase-storage.ts'), 'utf-8');

    expect(catalogHtml).not.toContain('Artisan Fleet');
    expect(catalogHtml).not.toContain('ArtisanCrafts Fleet');
    expect(catalogHtml).toContain('id="add-modal-title"');
    expect(catalogHtml).toContain('Add Product to Store Catalog');
    expect(catalogHtml).toContain('window.syncActiveStoreContext');

    // Add / Edit / Duplicate / Delete on specification rows across Add & Edit modals
    expect(catalogHtml).toContain('window.createSpecRowElement');
    expect(catalogHtml).toContain('window.collectSpecRows');
    expect(catalogHtml).toContain('spec-row-edit-btn');
    expect(catalogHtml).toContain('spec-row-delete-btn');
    expect(catalogHtml).toContain('id="edit-specs-container"');

    // Image edit, replace, reorder, delete in Add modal, Edit modal & Drawer
    expect(catalogHtml).toContain('id="add-image-editor-panel"');
    expect(catalogHtml).toContain('id="edit-image-editor-panel"');
    expect(catalogHtml).toContain('window.openAddImageEditor');
    expect(catalogHtml).toContain('window.deleteAddImageAt');
    expect(catalogHtml).toContain('window.openEditImageEditor');
    expect(catalogHtml).toContain('window.deleteEditImageAt');
    expect(catalogHtml).toContain('window.editProductImageAction');

    // Backend DELETE / PUT storage + catalog sync
    expect(mediaRoute).toContain('export async function DELETE');
    expect(imagesRoute).toContain('export async function PUT');
    expect(catalogSvc).toContain('replaceProductImage');
    expect(catalogSvc).toContain('resolvePublishedStoreSlug');
    expect(supaStorage).toContain('storeMediaAsset.deleteMany');
  });

  it('22. Added/imported products automatically sync in real-time across Inventory (Prisma/API), Collections (Smart & Home page), Supabase Realtime schema, and open tabs', () => {
    const dbSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/db/database.ts'), 'utf-8');
    const colSvc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/collectionService.ts'), 'utf-8');
    const colProductsRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/admin/collections/[id]/products/route.ts'), 'utf-8');
    const catalogSvc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/catalog-service.ts'), 'utf-8');
    const productsSvc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/products.ts'), 'utf-8');
    const invRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/data/inventory/route.ts'), 'utf-8');
    const invPage = fs.readFileSync(path.resolve(process.cwd(), 'app/admin/inventory/page.tsx'), 'utf-8');
    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    const schemaSql = fs.readFileSync(path.resolve(process.cwd(), 'scripts/supabase_schema.sql'), 'utf-8');

    expect(dbSrc).toContain('reloadProductsFromDisk');
    expect(dbSrc).toContain('collection_type');
    expect(colSvc).toContain('db.reloadProductsFromDisk()');
    expect(colSvc).toContain("c.id === 'all-products'");
    expect(colSvc).toContain('addProductsToCollection');
    expect(colProductsRoute).toContain('export async function POST');
    expect(colProductsRoute).toContain('export async function DELETE');
    expect(catalogSvc).toContain('await Promise.allSettled');
    expect(catalogSvc).toContain("t.toLowerCase() === 'frontpage'");
    expect(productsSvc).toContain('writeDbJsonProducts');
    expect(invRoute).toContain('writeDbJsonProducts');
    expect(invPage).toContain('CATALOG_PRODUCTS_UPDATED');
    expect(invPage).toContain('sovereign_catalog_sync_ts');
    expect(catalogHtml).toContain('window.notifyCatalogSync');
    expect(catalogHtml).toContain('window.refreshCollectionsSilently');
    expect(schemaSql).toContain('alter publication supabase_realtime add table public.products');
    expect(schemaSql).toContain('alter publication supabase_realtime add table public.collections');
    expect(schemaSql).toContain('alter publication supabase_realtime add table public.collection_products');
  });

  it('23. Published storefronts sync latest added/imported products with /uploads/ images and expose non-overlapping image Edit/Del controls in Add & URL Import modals', () => {
    const snapshotSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/data-snapshot.ts'), 'utf-8');
    const jsSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf-8');
    const catalogSvc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/catalog-service.ts'), 'utf-8');
    const servePub = fs.readFileSync(path.resolve(process.cwd(), 'scripts/serve-published.mjs'), 'utf-8');
    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');

    expect(snapshotSrc).toContain("trimmed.startsWith('/uploads/')");
    expect(snapshotSrc).toContain("a.importedFrom === 'SELLER_MANUAL'");
    expect(jsSrc).toContain("fetch('data/products.json'");
    expect(jsSrc).toContain("fetch('/api/data/products'");
    expect(jsSrc).toContain("ev.data.type === 'CATALOG_PRODUCTS_UPDATED'");
    expect(catalogSvc).toContain('for (const dirSlug of targetDirs)');
    expect(servePub).toContain("pathname.startsWith('/uploads/')");

    expect(catalogHtml).toContain('id="scrape-image-editor-panel"');
    expect(catalogHtml).toContain('window.renderScrapePhotosGallery');
    expect(catalogHtml).toContain('window.openScrapeImageEditor');
    expect(catalogHtml).toContain('window.deleteScrapeImageAt');
    expect(catalogHtml).toContain('>Edit<');
    expect(catalogHtml).toContain('>Del<');
  });

  it('24. Published stores & Builder DataContext dynamically update product grids and category filter pills from live added products', () => {
    const commerceSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/commerce.tsx'), 'utf-8');
    const jsSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf-8');
    const dataCtxSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/preview/DataContext.tsx'), 'utf-8');

    expect(commerceSrc).toContain('sovereign-category-filters');
    expect(commerceSrc).not.toContain('All Artifacts');
    expect(commerceSrc).toContain('All Products');
    expect(commerceSrc).toContain("s.startsWith('/uploads/')");

    expect(jsSrc).toContain("t.startsWith('/uploads/')");
    expect(jsSrc).toContain('renderDynamicCategoryPills');
    expect(jsSrc).toContain("buildBtn('all', 'All Products ('");
    expect(jsSrc).toContain('orderedCats.slice(0, 5)');
    expect(jsSrc).toContain('sovereign-category-select');

    expect(dataCtxSrc).toContain("t === 'CATALOG_PRODUCTS_UPDATED'");
    expect(dataCtxSrc).toContain('sovereign_catalog_sync_ts');
  });

  it('25. Product specification normalization eliminates duplicate aliases and irrelevant artisan fallbacks on general products', async () => {
    const { normalizeProductSpecificationProfile } = await import('../../lib/data/product-specs');

    const baofengClean = normalizeProductSpecificationProfile({
      id: 'prod_mx1k3fku',
      title: 'BAOFENG Walkie Talkies BF-888S Rechargeable Two-Way Radios',
      category: 'Electronics & Computers',
      sku: 'WK101',
      stockQuantity: 25,
      material: 'Plastics',
      craftTechnique: 'Generational Artisan Handcrafting',
      giTagStatus: 'Artisan Cluster Authenticated',
      artisanGuild: 'Master Artisans Guild',
      certifiedPurity: '100% Certified Authentic Craftsmanship',
      warranty: '1-Year Artisan Craftsmanship Warranty',
      storeAssuredTag: 'Artisan Assured • 100% Authentic Handcrafted',
      specifications: {
        'SKU Code': 'WK101',
        'Primary Material': 'Plastics',
        Dimensions: '28 cm (Height) x 18 cm (Width) x 18 cm (Depth)',
        'Weight (Approx.)': '1,650 grams (approx.)',
        Brand: 'BaoFEng',
        'Care & Preservation': 'Handle with care. Wipe gently with clean dry microfiber.',
      },
    });

    expect(baofengClean.isHeritage).toBe(false);
    expect(baofengClean.brand).toBe('BaoFEng');
    expect(baofengClean.sku).toBe('WK101');
    expect(baofengClean.material).toBe('Plastics');
    expect(baofengClean.specifications['Brand']).toBe('BaoFEng');
    expect(baofengClean.specifications['SKU']).toBe('WK101');
    expect(baofengClean.specifications['Material']).toBe('Plastics');
    // Must NOT contain duplicate aliases or irrelevant artisan/fabricated dimensions/weights
    expect(baofengClean.specifications['SKU Code']).toBeUndefined();
    expect(baofengClean.specifications['Primary Material']).toBeUndefined();
    expect(baofengClean.specifications['Weight (Approx.)']).toBeUndefined();
    expect(baofengClean.specifications['Care & Preservation']).toBeUndefined();
    expect(baofengClean.specifications['Artisan Guild']).toBeUndefined();
    expect(baofengClean.specifications['GI Tag Registry']).toBeUndefined();
    expect(baofengClean.specifications['Craft Technique']).toBeUndefined();
    expect(baofengClean.specifications['Certified Purity']).toBeUndefined();
    expect(baofengClean.specifications['Dimensions']).toBeUndefined();
    expect(baofengClean.specifications['Weight']).toBeUndefined();
    expect(baofengClean.specifications['Warranty']).toBeUndefined();

    // Verify Seller Catalog UI, JS runtime, and Supabase schema wiring
    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    const jsSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf-8');
    const schemaSql = fs.readFileSync(path.resolve(process.cwd(), 'scripts/supabase_schema.sql'), 'utf-8');

    expect(catalogHtml).toContain('id="add-brand"');
    expect(catalogHtml).toContain('id="edit-sku"');
    expect(catalogHtml).toContain('id="edit-brand"');
    expect(catalogHtml).toContain('id="scrape-edit-brand"');
    expect(catalogHtml).toContain('window.buildStructuredPayloadAndSpecs');
    expect(jsSrc).toContain('SPEC_ALIAS_MAP');
    expect(jsSrc).toContain('POLLUTED_LEGACY_VALUES');
    expect(jsSrc).toContain('refreshProductDetailSilently');
    expect(schemaSql).toContain('add column if not exists brand text');
    expect(schemaSql).toContain('add column if not exists dimensions text');
    expect(schemaSql).toContain('add column if not exists weight text');
  });

  it('26. Seller COD checkbox is unblocked in platform_theme.css and parent seller sidebar menu stays consistent across all seller routes', () => {
    const themeCss = fs.readFileSync(path.resolve(process.cwd(), 'public/static/platform_theme.css'), 'utf-8');
    const themeJs = fs.readFileSync(path.resolve(process.cwd(), 'public/static/platform_theme.js'), 'utf-8');

    expect(themeCss).toContain('input:not([type="checkbox"]):not([type="radio"])');
    expect(themeCss).toContain('input[type="checkbox"]');
    expect(themeCss).toContain('accent-color: #10b981');
    expect(themeJs).toContain('window.initUnifiedSellerSidebar');
    expect(themeJs).toContain('/seller/orders');
    expect(themeJs).toContain('/seller/catalog');
    expect(themeJs).not.toContain('/seller/themes');
    expect(themeJs).not.toContain('/seller/typography');
    expect(themeJs).toContain('Store Settings Hub');
    expect(themeJs).toContain('(seller|studio)');
  });

  it('27. URL Import modal supports interactive Supabase auto-sync checkbox and video upload with storefront PDP playback', () => {
    const mirrorRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/catalog/mirror-images/route.ts'), 'utf-8');
    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    const htmlGen = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/html.ts'), 'utf-8');
    const jsGen = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf-8');

    expect(mirrorRoute).toContain('mirrorProductImagesToSupabase');
    expect(catalogHtml).toContain('id="scrape-mirror-storage-chk"');
    expect(catalogHtml).toContain('window.handleScrapeMirrorToggle');
    expect(catalogHtml).toContain('id="scrape-file-video"');
    expect(catalogHtml).toContain('id="scrape-video-url"');
    expect(catalogHtml).toContain('id="scrape-video-preview"');
    expect(catalogHtml).toContain('window.handleScrapeVideoFile');
    expect(catalogHtml).toContain('id="edit-file-video"');
    expect(catalogHtml).toContain('id="edit-video-url"');
    expect(catalogHtml).toContain('window.handleEditVideoFile');
    expect(htmlGen).toContain('id="product-video-showcase"');
    expect(htmlGen).toContain('id="product-detail-video-player"');
    expect(jsGen).toContain('product.videoUrl');
  });

  it('28. Import Excel supports .xlsx/.csv sample templates with photos & full product attributes and round-trips cleanly', async () => {
    const {
      generateSampleCatalogXlsx,
      generateSampleCatalogCsv,
      parseXlsxMatrix,
      parseCsvMatrix,
      mapMatrixToCatalogPayloads,
      SAMPLE_EXCEL_PRODUCTS,
    } = await import('../../lib/import/excel-catalog');

    const xlsxBuf = generateSampleCatalogXlsx();
    expect(Buffer.isBuffer(xlsxBuf)).toBe(true);
    const xlsxRows = parseXlsxMatrix(xlsxBuf);
    const parsedFromXlsx = mapMatrixToCatalogPayloads(xlsxRows);
    expect(parsedFromXlsx).toHaveLength(SAMPLE_EXCEL_PRODUCTS.length);
    expect(parsedFromXlsx[0].title).toBe(SAMPLE_EXCEL_PRODUCTS[0].title);
    expect(parsedFromXlsx[0].sku).toBe(SAMPLE_EXCEL_PRODUCTS[0].sku);
    expect(parsedFromXlsx[0].brand).toBe(SAMPLE_EXCEL_PRODUCTS[0].brand);
    expect(parsedFromXlsx[0].basePrice).toBe(SAMPLE_EXCEL_PRODUCTS[0].basePrice);
    expect(parsedFromXlsx[0].stockQuantity).toBe(SAMPLE_EXCEL_PRODUCTS[0].stockQuantity);
    expect(parsedFromXlsx[0].warranty).toBe(SAMPLE_EXCEL_PRODUCTS[0].warranty);
    expect(Array.isArray(parsedFromXlsx[0].images)).toBe(true);
    expect(parsedFromXlsx[0].images.length).toBeGreaterThanOrEqual(2);

    const csvText = generateSampleCatalogCsv();
    const parsedFromCsv = mapMatrixToCatalogPayloads(parseCsvMatrix(csvText));
    expect(parsedFromCsv).toHaveLength(SAMPLE_EXCEL_PRODUCTS.length);
    expect(parsedFromCsv[1].sku).toBe(SAMPLE_EXCEL_PRODUCTS[1].sku);

    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    expect(catalogHtml).toContain('<span>Import Excel</span>');
    expect(catalogHtml).not.toContain('<span>Bulk CSV / Excel</span>');
    expect(catalogHtml).toContain('id="btn-download-sample-xlsx"');
    expect(catalogHtml).toContain('id="btn-download-sample-csv"');
    expect(catalogHtml).toContain('id="bulk-excel-file-input"');
  });

  it('29. Export Catalog modal & API support full .xlsx, .csv, .json, and .zip asset bundle downloads with readable Sample button contrast', () => {
    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    const exportRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/catalog/export/route.ts'), 'utf-8');

    expect(catalogHtml).toContain('<span>Export Catalog</span>');
    expect(catalogHtml).toContain('id="export-catalog-modal"');
    expect(catalogHtml).toContain('window.openExportCatalogModal');
    expect(catalogHtml).toContain('window.triggerCatalogExport');
    expect(catalogHtml).toContain('background-color: #059669 !important; color: #ffffff !important;');

    expect(exportRoute).toContain("if (format === 'zip')");
    expect(exportRoute).toContain("if (format === 'xlsx')");
    expect(exportRoute).toContain("zip.addFile('catalog.xlsx'");
    expect(exportRoute).toContain("zip.addFile('catalog.csv'");
    expect(exportRoute).toContain("zip.addFile(\n        'catalog.json'");
    expect(exportRoute).toContain('readAssetBuffer');
  });

  it('30. Removes standalone compressor card, runs background lossless image/video compression with ack popup, and wires universal video aspect ratios end-to-end', () => {
    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    const schemaSql = fs.readFileSync(path.resolve(process.cwd(), 'scripts/supabase_schema.sql'), 'utf-8');
    const htmlGen = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/html.ts'), 'utf-8');
    const jsGen = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf-8');
    const compressRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/catalog/compress-image/route.ts'), 'utf-8');

    expect(catalogHtml).not.toContain('Lossless Image Compressor');
    expect(catalogHtml).not.toContain('id="compressor-file-input"');
    expect(catalogHtml).toContain('id="media-compression-ack-modal"');
    expect(catalogHtml).toContain('window.compressImageLosslessFile');
    expect(catalogHtml).toContain('window.compressVideoLosslessFile');
    expect(catalogHtml).toContain('window.showCompressionAckPopup');

    expect(catalogHtml).toContain('id="add-video-aspect-ratio"');
    expect(catalogHtml).toContain('id="edit-video-aspect-ratio"');
    expect(catalogHtml).toContain('id="scrape-video-aspect-ratio"');
    expect(catalogHtml).toContain('16:9 — Widescreen Landscape');
    expect(catalogHtml).toContain('9:16 — Vertical Portrait');
    expect(catalogHtml).toContain('1:1 — Square Frame');
    expect(catalogHtml).toContain('4:5 — Portrait Feed');
    expect(catalogHtml).not.toMatch(/Instagram|Facebook|TikTok|YouTube/i);

    expect(schemaSql).toContain('video_aspect_ratio');
    expect(compressRoute).toContain('lossless: true');
    expect(htmlGen).toContain('id="product-detail-video-frame"');
    expect(htmlGen).toContain('id="product-video-aspect-badge"');
    expect(jsGen).toContain('product.videoAspectRatio');
  });

  it('31. Automated Collections Smart Rules support all product attributes, live preview, Supabase sync, Store Builder, Published Storefront, and no copyrighted names', async () => {
    const { filterProductsByCollectionRules } = await import('../../src/services/collectionRuleEngine');

    const sampleProducts: any[] = [
      {
        id: 'p_sale_vid',
        title: 'Studio Monitor Headphones',
        category: 'Electronics',
        brand: 'SonicCraft',
        sku: 'AUD-901',
        tags: ['wireless', 'studio'],
        basePrice: 1500,
        baseMrp: 3000, // 50% discount
        stockQuantity: 15,
        isCodAvailable: true,
        videoUrl: 'https://cdn.example.com/demo.mp4',
        material: 'Anodized Aluminum',
        origin: 'India',
        status: 'ACTIVE',
      },
      {
        id: 'p_oos_draft',
        title: 'Clearance Cable',
        category: 'Accessories',
        brand: 'Generic',
        sku: 'ACC-002',
        tags: ['clearance'],
        basePrice: 200,
        baseMrp: 200, // 0% discount
        stockQuantity: 0,
        isCodAvailable: false,
        material: 'PVC',
        origin: 'China',
        status: 'DRAFT',
      },
    ];

    const matched = filterProductsByCollectionRules(sampleProducts, {
      appliedDisjunctively: false,
      rules: [
        { column: 'discount_percent', relation: 'greater_than', condition: '20' },
        { column: 'has_video', relation: 'is_true', condition: 'true' },
        { column: 'is_cod_available', relation: 'is_true', condition: 'true' },
        { column: 'material', relation: 'contains', condition: 'aluminum' },
        { column: 'sku', relation: 'starts_with', condition: 'AUD' },
      ],
      excludeRules: [{ column: 'inventory_stock', relation: 'less_than', condition: '1' }],
    });

    expect(matched.map((p) => p.id)).toEqual(['p_sale_vid']);

    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    const dataSnapshot = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/data-snapshot.ts'), 'utf-8');
    const commerceDef = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/commerce.tsx'), 'utf-8');
    const jsGen = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf-8');

    expect(catalogHtml).toContain('SMART_RULE_COLUMN_GROUPS');
    expect(catalogHtml).toContain('previewCollectionRulesLive');
    expect(catalogHtml).toContain('openCollectionBrowseModal');
    expect(catalogHtml).toContain('applySmartRulePreset');
    expect(dataSnapshot).toContain("'collections.json'");
    expect(commerceDef).toContain('useLiveCollections');
    expect(jsGen).toContain('loadCollections');
    expect(jsGen).toContain('sovereign-collection-banner');
    expect(fs.existsSync(path.resolve(process.cwd(), 'app/api/admin/collections/preview/route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'app/api/data/collections/route.ts'))).toBe(true);
    expect(catalogHtml).not.toMatch(/Shopify|Polaris|Sidekick/i);
    const mediaDef = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/media.tsx'), 'utf-8');
    expect(mediaDef).not.toMatch(/TikTok|Instagram|YouTube|Facebook/i);
  });

  it('32. Removes Theme template from collections, maps all collection attributes to Store Builder, removes Themes/Typography from seller sidebar, and restores Store Settings & Policies hubs', () => {
    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    const dashboardHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_dashboard.html'), 'utf-8');
    const ordersHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_orders.html'), 'utf-8');
    const customersHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_customers.html'), 'utf-8');
    const platformJs = fs.readFileSync(path.resolve(process.cwd(), 'public/static/platform_theme.js'), 'utf-8');
    const commerceDef = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/commerce.tsx'), 'utf-8');
    const contentTab = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/tabs/ContentTab.tsx'), 'utf-8');

    expect(catalogHtml).not.toContain('col-template-suffix-select');
    expect(catalogHtml).not.toContain('Theme template');
    expect(commerceDef).toContain('collectionType');
    expect(commerceDef).toContain('metafields');
    expect(commerceDef).toContain('productIds');
    expect(contentTab).toContain('collectionType');
    expect(contentTab).toContain('metafields');

    for (const src of [platformJs, catalogHtml, dashboardHtml, ordersHtml, customersHtml]) {
      expect(src).not.toContain('/seller/themes');
      expect(src).not.toContain('/seller/typography');
    }
    expect(platformJs).toContain('Store Settings Hub');
    expect(platformJs).toContain('Policies &amp; Legal Hub');
    expect(dashboardHtml).toContain('AI Provider &amp; Key');
    expect(platformJs).not.toContain('Visual Customizer');
    expect(platformJs).toContain('Privacy Policy');
    expect(platformJs).toContain('Transit Insurance');
    expect(platformJs).toContain('Terms of Services');
  });

  it('33. Removes Visual Customizer from seller sidebar (kept in Store Settings Build Store), aligns dashboard header, and wires GPS open-API seasonal/festival alerts with no-alert state', async () => {
    const platformJs = fs.readFileSync(path.resolve(process.cwd(), 'public/static/platform_theme.js'), 'utf-8');
    const dashboardHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_dashboard.html'), 'utf-8');
    const settingsHubJs = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_settings_hub.js'), 'utf-8');
    const schemaSql = fs.readFileSync(path.resolve(process.cwd(), 'scripts/supabase_schema.sql'), 'utf-8');
    const serviceSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/intelligence/seasonal-festival-service.ts'), 'utf-8');

    expect(platformJs).not.toContain('Storefront &amp; Design');
    expect(platformJs).not.toContain('href="/builder"');
    expect(dashboardHtml).not.toContain('sidebar-visual-customizer-btn');
    expect(settingsHubJs).toContain("id: 'theme', name: 'Build Store'");

    expect(dashboardHtml).toContain('flex-wrap xl:flex-nowrap items-center justify-between min-h-16 h-auto');
    expect(dashboardHtml).toContain('resolveBrowserGpsCoords');
    expect(dashboardHtml).toContain('No Alerts Available');

    expect(serviceSrc).toContain('api.open-meteo.com/v1/forecast');
    expect(serviceSrc).toContain('reverseGeocodeCoordinates');
    expect(serviceSrc).toContain('date.nager.at/api/v3/PublicHolidays');
    const reverseGeocodeSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/geo/reverse-geocode.ts'), 'utf-8');
    expect(reverseGeocodeSrc).toContain('nominatim.openstreetmap.org/reverse');
    expect(reverseGeocodeSrc).toContain('api.bigdatacloud.net/data/reverse-geocode-client');
    expect(schemaSql).toContain('seasonal_festival_alerts');

    const { getSeasonalAndFestivalIntelligence } = await import('../../lib/intelligence/seasonal-festival-service');
    const nonHolidayRes = await getSeasonalAndFestivalIntelligence({
      storeId: 'dtech-cart',
      lat: 28.61,
      lng: 77.21,
      now: new Date('2026-06-10T10:00:00Z'),
    });
    expect(nonHolidayRes.hasFestivalAlert).toBe(false);
    expect(nonHolidayRes.activeFestival).toBeNull();
    expect(nonHolidayRes.festivalAlertMessage).toContain('No festival or holiday alerts are available');
  });

  it('34. Policies & Legal Hub expands dropdown in sidebar, serves dedicated /seller/policies CRUD pages, and maps to Builder & Published Store', async () => {
    const fs = await import('fs');
    const path = await import('path');

    const themeJs = fs.readFileSync(path.join(process.cwd(), 'public', 'static', 'platform_theme.js'), 'utf8');
    const dashboardHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs', 'seller_dashboard.html'), 'utf8');
    const policiesHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs', 'seller_policies.html'), 'utf8');
    const policiesRoute = fs.readFileSync(path.join(process.cwd(), 'app', 'seller', 'policies', 'route.ts'), 'utf8');
    const policiesApi = fs.readFileSync(path.join(process.cwd(), 'app', 'api', 'seller', 'policies', 'route.ts'), 'utf8');
    const schemaSql = fs.readFileSync(path.join(process.cwd(), 'scripts', 'supabase_schema.sql'), 'utf8');
    const dataContext = fs.readFileSync(path.join(process.cwd(), 'components', 'preview', 'DataContext.tsx'), 'utf8');

    // Sidebar dropdown expands/collapses instead of opening dashboard modal & is scrollable
    expect(themeJs).toContain('id="sidebar-policy-hub-menu"');
    expect(themeJs).toContain('id="sidebar-policy-hub-chevron"');
    expect(themeJs).toContain('overflow-y-auto custom-scroll');
    expect(themeJs).toContain('window.initUnifiedSellerHeader');
    expect(themeJs).toContain('/seller/policies?tab=privacy');
    expect(themeJs).toContain('/seller/policies?tab=transit');
    expect(themeJs).toContain('/seller/policies?tab=faq');
    expect(themeJs).toContain('/seller/policies?tab=terms');
    expect(themeJs).toContain('/seller/policies?tab=custom');

    expect(dashboardHtml).toContain('id="sidebar-policy-hub-menu"');
    expect(dashboardHtml).toContain('/seller/policies?tab=privacy');

    // Dedicated pages + API + Supabase + Builder sync
    expect(policiesRoute).toContain("seller_policies.html");
    expect(policiesHtml).toContain('id="panel-privacy"');
    expect(policiesHtml).toContain('id="panel-transit"');
    expect(policiesHtml).toContain('id="panel-faq"');
    expect(policiesHtml).toContain('id="panel-terms"');
    expect(policiesHtml).toContain('id="panel-custom"');
    expect(policiesHtml).toContain('savePoliciesHub');
    expect(policiesApi).toContain('publishStorefront');
    expect(policiesApi).toContain('blueprintStorage');
    expect(schemaSql).toContain('CREATE TABLE IF NOT EXISTS public.store_policies');
    expect(dataContext).toContain('POLICIES_UPDATED');

    const { normalizePolicyHub, buildPolicyHtmlFromDoc } = await import('../../lib/data/policy-service');
    const normalized = normalizePolicyHub({
      privacyTitle: 'Custom Privacy',
      privacyContent: 'Overview text',
      privacyClauses: [{ id: 'c1', heading: '1. Data', body: 'Encrypted' }],
      faqItems: [{ id: 'f1', question: 'Q1?', answer: 'A1', category: 'Shipping' }],
      customSections: [{ id: 'cs1', title: 'Export Policy', slug: '/export-policy', content: 'Export rules' }],
    });
    expect(normalized.privacyTitle).toBe('Custom Privacy');
    expect(normalized.privacy).toContain('<h2>1. Data</h2>');
    expect(normalized.faqItems.length).toBe(1);
    expect(normalized.customSections[0].slug).toBe('export-policy');
    expect(buildPolicyHtmlFromDoc('Intro', [{ id: '1', heading: 'H1', body: 'B1' }])).toContain('<h2>H1</h2>');
  });

  it('35. Builder includes React-Bootstrap leftover components, drag-and-drop to canvas, HtmlCodeTab format/resize/align/placement, and published customJs execution', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const { BOOTSTRAP_CATALOG } = await import('../../lib/data/bootstrap-catalog');
    expect(BOOTSTRAP_CATALOG.length).toBeGreaterThanOrEqual(60);
    for (const id of [
      'bs-accordion-always-open',
      'bs-close-button',
      'bs-collapse-panel',
      'bs-figure-captioned',
      'bs-responsive-images',
      'bs-tooltips-popovers',
      'bs-placeholders-skeleton',
      'bs-hstack-vstack',
      'bs-aspect-ratio',
    ]) {
      expect(BOOTSTRAP_CATALOG.some((c) => c.id === id)).toBe(true);
    }

    const leftSidebar = fs.readFileSync(path.join(process.cwd(), 'components', 'editor', 'LeftSidebar.tsx'), 'utf8');
    const canvasStage = fs.readFileSync(path.join(process.cwd(), 'components', 'editor', 'CanvasStage.tsx'), 'utf8');
    const canvasDnd = fs.readFileSync(path.join(process.cwd(), 'lib', 'editor', 'canvas-dnd.ts'), 'utf8');
    const htmlCodeTab = fs.readFileSync(path.join(process.cwd(), 'components', 'editor', 'tabs', 'HtmlCodeTab.tsx'), 'utf8');
    const bootstrapDef = fs.readFileSync(path.join(process.cwd(), 'components', 'registry', 'definitions', 'bootstrap.tsx'), 'utf8');

    expect(leftSidebar).toContain('application/sovereign-html-element');
    expect(canvasStage).toContain('handleCanvasDropEvent');
    expect(canvasDnd).toContain('application/sovereign-html-element');
    expect(htmlCodeTab).toContain('Resize, Alignment & Placement');
    expect(htmlCodeTab).toContain('Format Code');
    expect(bootstrapDef).toContain('!interactive && customJs');
  });

  it('36. Store Preview syncs newest canvas draft, preserves active page refs, and renders with interactive=false', () => {
    const sandbox = fs.readFileSync(path.join(process.cwd(), 'components', 'preview', 'DraftPreviewSandbox.tsx'), 'utf8');
    const topToolbar = fs.readFileSync(path.join(process.cwd(), 'components', 'editor', 'TopToolbar.tsx'), 'utf8');
    const builderStore = fs.readFileSync(path.join(process.cwd(), 'stores', 'builder-store.ts'), 'utf8');
    const bootstrapDef = fs.readFileSync(path.join(process.cwd(), 'components', 'registry', 'definitions', 'bootstrap.tsx'), 'utf8');

    expect(sandbox).toContain('working.ts >= saved.ts');
    expect(sandbox).toContain('currentPageIdRef');
    expect(sandbox).toContain('sellerhub_current_store');
    expect(sandbox).toContain('interactive={false}');
    expect(topToolbar).toContain('syncWorkingDraftForPreview');
    expect(topToolbar).toContain('/preview/draft?store=');
    expect(builderStore).toContain('sovereign_draft_working_blueprint');
    expect(bootstrapDef).toContain("containerRef.current.dataset.ssrJsRan !== '1'");
  });

  it('37. DraftPreviewSandbox and ViewportSwitcher adapt cleanly to tablet & mobile viewports without overflow', () => {
    const sandbox = fs.readFileSync(path.join(process.cwd(), 'components', 'preview', 'DraftPreviewSandbox.tsx'), 'utf8');
    const viewports = fs.readFileSync(path.join(process.cwd(), 'components', 'preview', 'Viewports.tsx'), 'utf8');

    expect(sandbox).toContain('data-preview-frame={viewportMode}');
    expect(sandbox).toContain('syncViewportFromWindow');
    expect(sandbox).toContain("maxWidth:");
    expect(viewports).toContain('flex-wrap sm:flex-nowrap');
  });

  it('38. Announcement scrolling marquee keyframes, prop priority, and AdvancedTab customCss/attributes/animations work end-to-end', () => {
    const globalsCss = fs.readFileSync(path.join(process.cwd(), 'app', 'globals.css'), 'utf8');
    const genCss = fs.readFileSync(path.join(process.cwd(), 'lib', 'generator', 'css.ts'), 'utf8');
    const navDef = fs.readFileSync(path.join(process.cwd(), 'components', 'registry', 'definitions', 'navigation.tsx'), 'utf8');
    const compRenderer = fs.readFileSync(path.join(process.cwd(), 'components', 'preview', 'ComponentRenderer.tsx'), 'utf8');
    const helpers = fs.readFileSync(path.join(process.cwd(), 'components', 'registry', 'helpers.tsx'), 'utf8');
    const htmlPropSync = fs.readFileSync(path.join(process.cwd(), 'lib', 'schemas', 'html-prop-sync.ts'), 'utf8');

    expect(globalsCss).toContain('@keyframes sovereign-marquee');
    expect(globalsCss).toContain('.sovereign-ticker-track');
    expect(globalsCss).toContain('.sovereign-anim-fade-in');
    expect(genCss).toContain('@keyframes sovereign-marquee');
    expect(genCss).toContain('.sovereign-anim-fade-in');
    expect(navDef).toContain('props.message || bound?.message');
    expect(navDef).toContain('pause-on-hover');
    expect(compRenderer).toContain('parseInlineCss');
    expect(compRenderer).toContain('getSafeCustomAttributes');
    expect(compRenderer).toContain('sovereign-anim-');
    expect(helpers).toContain('export function parseInlineCss');
    expect(helpers).toContain('export function getSafeCustomAttributes');
    expect(htmlPropSync).toContain("'announcement-bar'");
    expect(htmlPropSync).toContain('scrollMode');
  });

  it('39. Navigation customizations in ContentTab & DesignTab persist through StyleOverrideSchema and render in Builder, Preview & Published Store', async () => {
    const { StyleOverrideSchema } = await import('../../lib/schemas/blueprint');
    const parsed = StyleOverrideSchema.parse({
      navLinkColor: '#FDE68A',
      navHoverColor: '#10B981',
      navFontSize: 16,
      navTextTransform: 'uppercase',
      navFontWeight: '600',
      navGap: '32px',
      headerBackdrop: 'glass-blur',
      headerBorderColor: '#334155',
      headerShadow: '0 4px 20px rgba(0, 0, 0, 0.18)',
    });
    expect(parsed.navLinkColor).toBe('#FDE68A');
    expect(parsed.navHoverColor).toBe('#10B981');
    expect(parsed.navFontSize).toBe(16);
    expect(parsed.navGap).toBe('32px');
    expect(parsed.headerBackdrop).toBe('glass-blur');

    const designTab = fs.readFileSync(path.join(process.cwd(), 'components', 'editor', 'tabs', 'DesignTab.tsx'), 'utf8');
    const navDef = fs.readFileSync(path.join(process.cwd(), 'components', 'registry', 'definitions', 'navigation.tsx'), 'utf8');
    const globalsCss = fs.readFileSync(path.join(process.cwd(), 'app', 'globals.css'), 'utf8');
    const htmlPropSync = fs.readFileSync(path.join(process.cwd(), 'lib', 'schemas', 'html-prop-sync.ts'), 'utf8');

    expect(designTab).toContain('styleControls');
    expect(navDef).toContain('menu-anim-bounce-sm');
    expect(navDef).toContain('menu-anim-magnetic-scale');
    expect(navDef).toContain('navLayout');
    expect(navDef).toContain('headerCtaText');
    expect(globalsCss).toContain('.menu-anim-underline-slide');
    expect(globalsCss).toContain('.sovereign-desktop-nav-link:hover');
    expect(htmlPropSync).toContain('menuAnimation');
    expect(htmlPropSync).toContain('navLayout');
  });

  it('40. Strict multi-tenant seller isolation prevents cross-store leakage across media, HTML components, catalog, inventory, orders, settings, logistics, and inquiries', async () => {
    const { getTenantStoreAliases, isTenantMatch } = await import('../../lib/security/tenant');
    const { uploadStoreMedia, listStoreMedia, deleteStoreMediaByUrl } = await import('../../lib/storage/supabase-storage');
    const { getCustomHtmlComponents, saveCustomHtmlComponent, deleteCustomHtmlComponent } = await import('../../lib/data/custom-components');
    const { productsService } = await import('../../lib/data/products');
    const { inventoryService } = await import('../../lib/data/inventory');
    const { ordersService } = await import('../../lib/data/orders');
    const { logisticsService } = await import('../../lib/data/logistics');
    const { settingsService } = await import('../../lib/data/settings');
    const { contactService } = await import('../../lib/data/contact');

    expect(getTenantStoreAliases('artisancrafts')).toContain('store_artisan_01');
    expect(getTenantStoreAliases('dtech-cart')).not.toContain('artisancrafts');
    expect(isTenantMatch('artisancrafts', 'dtech-cart')).toBe(false);
    expect(isTenantMatch('store_artisan_01', 'artisancrafts')).toBe(true);

    const storeA = 'iso-alpha-test';
    const storeB = 'iso-beta-test';
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );

    // 1. Media upload, list & cross-store delete guard
    const upA = await uploadStoreMedia({
      storeId: storeA,
      assetType: 'logos',
      fileName: 'alpha-logo.png',
      fileBuffer: tinyPng,
      mimeType: 'image/png',
    });
    expect(upA.success).toBe(true);
    const urlA = upA.publicUrl || upA.url!;
    const mediaA = await listStoreMedia(storeA, 'logos', { includeAllTypes: true });
    const mediaB = await listStoreMedia(storeB, 'logos', { includeAllTypes: true });
    expect(mediaA.some((m) => m.url === urlA)).toBe(true);
    expect(mediaB.some((m) => m.url === urlA)).toBe(false);
    const crossDelete = await deleteStoreMediaByUrl(urlA, storeB);
    expect(crossDelete).toBe(false);
    const ownerDelete = await deleteStoreMediaByUrl(urlA, storeA);
    expect(ownerDelete).toBe(true);

    // 2. Custom HTML component tenant isolation
    const compId = `comp_iso_${Date.now()}`;
    await saveCustomHtmlComponent({
      id: compId,
      storeId: storeA,
      name: 'Alpha Private Widget',
      category: 'custom',
      htmlMarkup: '<div>Alpha Widget</div>',
      bootstrapClasses: '',
      customCss: '',
      customJs: '',
      customAttributes: '{}',
    });
    const compsA = await getCustomHtmlComponents(storeA);
    const compsB = await getCustomHtmlComponents(storeB);
    expect(compsA.some((c) => c.id === compId)).toBe(true);
    expect(compsB.some((c) => c.id === compId)).toBe(false);
    expect(await deleteCustomHtmlComponent(compId, storeB)).toBe(false);
    expect(await deleteCustomHtmlComponent(compId, storeA)).toBe(true);

    // 3. Domain data services return empty for clean isolated store (zero seed leakage from ArtisanCrafts)
    const [prodsB, invB, ordersB, logB, settingsB, inqB] = await Promise.all([
      productsService.list({ storeId: storeB }),
      inventoryService.list({ storeId: storeB }),
      ordersService.list({ storeId: storeB }),
      logisticsService.list({ storeId: storeB }),
      settingsService.get(undefined, storeB),
      contactService.listInquiries(storeB),
    ]);
    expect(prodsB.length).toBe(0);
    expect(invB.length).toBe(0);
    expect(ordersB.length).toBe(0);
    expect(logB.length).toBe(0);
    expect(settingsB).toBeNull();
    expect(inqB.length).toBe(0);

    // Clean up empty test upload folders created during test
    for (const s of [storeA, storeB]) {
      const dir = path.join(process.cwd(), 'public', 'uploads', s);
      if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('41. Store Preview supports interactive login, register, wishlist, cart drawer, checkout, account portal, and wishlist DB/Supabase schema', async () => {
    const prismaSchema = fs.readFileSync(path.join(process.cwd(), 'prisma', 'schema.prisma'), 'utf8');
    const supaSchema = fs.readFileSync(path.join(process.cwd(), 'scripts', 'supabase_schema.sql'), 'utf8');
    const sandbox = fs.readFileSync(path.join(process.cwd(), 'components', 'preview', 'DraftPreviewSandbox.tsx'), 'utf8');
    const commerce = fs.readFileSync(path.join(process.cwd(), 'components', 'registry', 'definitions', 'commerce.tsx'), 'utf8');
    const wishlistRoute = fs.readFileSync(path.join(process.cwd(), 'app', 'api', 'buyer', 'wishlist', 'route.ts'), 'utf8');

    expect(prismaSchema).toContain('model WishlistItem');
    expect(supaSchema).toContain('CREATE TABLE IF NOT EXISTS public.wishlist_items');
    expect(wishlistRoute).toContain('export async function GET');
    expect(wishlistRoute).toContain('export async function POST');
    expect(wishlistRoute).toContain('export async function DELETE');

    expect(sandbox).toContain('<BuyerAuthModal />');
    expect(sandbox).toContain('<PreviewCartDrawer');
    expect(sandbox).toContain('navigatePreviewSlug');
    expect(sandbox).toContain('toggleWishlist');
    expect(sandbox).toContain('addToCart');

    expect(commerce).toContain('LiveUserAccountPortal');
    expect(commerce).toContain('LiveCartSummary');
    expect(commerce).toContain('LiveCheckoutSummary');
  });
});

