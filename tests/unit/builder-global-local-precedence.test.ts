import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBuilderStore } from '@/stores/builder-store';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { PageRenderer } from '@/components/preview/PageRenderer';
import { convertStylesToCss } from '@/components/registry/helpers';
import { interpolateDataPlaceholders } from '@/lib/editor/data-binding';
import { COMPONENT_REGISTRY } from '@/components/registry';
import { generateStoreCss } from '@/lib/generator/css';
import {
  resolveEffectiveStyles,
  resolveEffectiveNode,
  generateThemeCssVariables,
} from '@/lib/theme/inheritance';
import { generateAllHtmlPages } from '@/lib/generator/html';
import { generateStoreJs } from '@/lib/generator/js';
import { createDataSnapshot } from '@/lib/generator/data-snapshot';
import { StorefrontCommerceAdapter } from '@/src/services/storefrontCommerceAdapter';
import { CollectionService } from '@/src/services/collectionService';
import { db } from '@/src/db/database';
import { useBuyerAuthStore } from '@/stores/buyer-auth-store';
import {
  checkSellerExists,
  registerSellerAndStore,
  loginSeller,
  discardSellerOnboarding,
} from '@/lib/auth/seller-auth';
import { loginBuyer } from '@/lib/auth/buyer-auth';
import { DataContextProvider, usePreviewData } from '@/components/preview/DataContext';
import { PageModel, Theme } from '@/lib/schemas/blueprint';

describe('Builder Global vs Local Precedence & Multi-Tenant Isolation', () => {
  beforeEach(() => {
    useBuilderStore.getState().resetBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    useBuilderStore.getState().selectComponent(null);
  });

  it('enforces 3-tier precedence (Component > Page > Global) across styles and anatomy props', () => {
    const baseTheme: Theme = {
      ...sampleStoreBlueprint.theme,
      anatomyDefaults: {
        ...sampleStoreBlueprint.theme.anatomyDefaults,
        header: {
          sticky: true,
          showSearch: true,
          showCart: true,
          layout: 'logo-left-nav-right',
        },
        productCard: {
          cardRadius: '20px',
          cardShadow: '0 10px 25px rgba(0,0,0,0.2)',
        },
        button: {
          buttonRadius: '14px',
          buttonShadow: 'none',
          fontWeight: '600',
        },
        sectionSpacing: 'spacious',
      },
    };

    const page: PageModel = {
      ...sampleStoreBlueprint.pages[0],
      containerWidth: '1024px',
      defaultComponentAnatomy: {
        header: {
          sticky: false,
          showSearch: false,
        },
        'product-card': {
          cardRadius: '8px',
        },
        button: {
          fontWeight: '700',
        },
      },
    };

    // Tier 3 (Global) -> Tier 2 (Page) -> Tier 1 (Component) for Header
    const headerInherited = resolveEffectiveNode(
      { id: 'hdr1', type: 'header', name: 'Header 1', props: {}, styles: {} },
      page,
      baseTheme
    );
    expect(headerInherited.props.sticky).toBe(false); // Page overrides Global
    expect(headerInherited.props.showSearch).toBe(false); // Page overrides Global
    expect(headerInherited.props.showCart).toBe(true); // Falls back to Global
    expect(headerInherited.props.navLayout).toBe('logo-left-nav-right'); // Falls back to Global

    const headerLocalOverride = resolveEffectiveNode(
      { id: 'hdr2', type: 'header', name: 'Header 2', props: { sticky: true, showSearch: true }, styles: {} },
      page,
      baseTheme
    );
    expect(headerLocalOverride.props.sticky).toBe(true); // Local overrides Page + Global
    expect(headerLocalOverride.props.showSearch).toBe(true); // Local overrides Page + Global

    // Product Card: Local > Page > Global
    const cardPageFallback = resolveEffectiveStyles(
      { id: 'card1', type: 'product-card', name: 'Card 1', props: {}, styles: {} },
      page,
      baseTheme
    );
    expect(cardPageFallback.cardRadius).toBe('8px'); // Page overrides Global 20px
    expect(cardPageFallback.cardShadow).toBe('0 10px 25px rgba(0,0,0,0.2)'); // Inherited Global shadow

    const cardLocal = resolveEffectiveStyles(
      { id: 'card2', type: 'product-card', name: 'Card 2', props: {}, styles: { cardRadius: '2px' } },
      page,
      baseTheme
    );
    expect(cardLocal.cardRadius).toBe('2px'); // Local overrides Page 8px

    // Section Container: Page containerWidth + Global spacious padding
    const sectionResolved = resolveEffectiveNode(
      { id: 'sec1', type: 'section-container', name: 'Section 1', props: {}, styles: {} },
      page,
      baseTheme
    );
    expect(sectionResolved.props.maxWidth).toBe('1024px');
    expect(sectionResolved.styles.padding).toBe('96px 32px');
  });

  it('prevents section/container backgroundColor and borderColor from leaking into child product-cards', () => {
    const containerCss = convertStylesToCss({
      backgroundColor: '#123456',
      borderColor: '#654321',
    }) as Record<string, string>;

    // Must set inline backgroundColor / borderColor only, NEVER --card-bg or --card-border
    expect(containerCss.backgroundColor).toBe('#123456');
    expect(containerCss.borderColor).toBe('#654321');
    expect(containerCss['--card-bg']).toBeUndefined();
    expect(containerCss['--card-border']).toBeUndefined();

    // Explicit cardBgColor / cardBorderColor still maps to --card-bg / --card-border
    const cardCss = convertStylesToCss({
      cardBgColor: '#ffffff',
      cardBorderColor: '#e2e8f0',
    }) as Record<string, string>;
    expect(cardCss['--card-bg']).toBe('#ffffff');
    expect(cardCss['--card-border']).toBe('#e2e8f0');
  });

  it('emits unified CSS variables and lets addPage / updateTheme inherit Global Theme cleanly', () => {
    const bp = useBuilderStore.getState().blueprint;
    const firstPage = bp.pages[0];
    const vars = generateThemeCssVariables(
      {
        ...bp.theme,
        typography: { ...bp.theme.typography, fontSizeBase: '18px' },
        layout: { ...bp.theme.layout, maxWidth: '1400px', sectionPadding: '72px 24px', containerPadding: '20px' },
      },
      { ...firstPage, containerWidth: '1100px' }
    ) as Record<string, string>;

    expect(vars['--font-size-base']).toBe('18px');
    expect(vars['--font-base-size']).toBe('18px');
    expect(vars['--max-width']).toBe('1100px');
    expect(vars['--spacing-section']).toBe('72px 24px');
    expect(vars['--spacing-section-y']).toBe('72px');
    expect(vars['--spacing-container-x']).toBe('20px');

    // addPage creates page inheriting backgroundColor ('' instead of hardcoded dark hex)
    const newPage = useBuilderStore.getState().addPage({
      name: 'Lookbook',
      path: '/lookbook',
      title: 'Lookbook',
    });
    expect(newPage.backgroundColor).toBe('');

    // Switching Global Theme light <-> dark preserves deliberate custom page background while clearing stock background
    const customPage = useBuilderStore.getState().addPage({
      name: 'Atelier',
      path: '/atelier',
      title: 'Atelier',
      backgroundColor: '#2a1810',
    });
    const homeId = useBuilderStore.getState().blueprint.pages[0].id;
    useBuilderStore.getState().updatePageSettings(homeId, { backgroundColor: '#090D16' });

    useBuilderStore.getState().updateTheme({
      colors: {
        ...bp.theme.colors,
        background: '#F8FAFC',
        surface: '#FFFFFF',
        text: '#0F172A',
        border: '#E2E8F0',
      },
      anatomyDefaults: {
        productCard: { cardRadius: '18px' },
      },
    });

    const updated = useBuilderStore.getState().blueprint;
    const updatedHome = updated.pages.find((p) => p.id === homeId)!;
    const updatedAtelier = updated.pages.find((p) => p.id === customPage.id)!;

    expect(updatedHome.backgroundColor).toBe(''); // Stock dark bg cleared to inherit Global Light
    expect(updatedAtelier.backgroundColor).toBe('#2a1810'); // Custom local page bg preserved
    expect(updated.theme.anatomyDefaults?.productCard?.cardRadius).toBe('18px');
    expect(updated.theme.anatomyDefaults?.header).toBeDefined(); // Deep merge preserved sibling anatomy keys
  });

  it('renders PageRenderer with 3-tier resolved styles/props and localized contained wrapper', () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.theme.anatomyDefaults = {
      ...bp.theme.anatomyDefaults,
      sectionSpacing: 'spacious',
    };
    bp.pages[0].layout = 'contained';
    bp.pages[0].containerWidth = '1120px';

    const html = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: bp.pages[0],
        theme: bp.theme,
        interactive: false,
      })
    );

    expect(html).toContain('--max-width:1120px');
    expect(html).toContain('max-width:1120px');
  });

  it('renders Builder theme strictly on load without visitor theme-toggle overrides', async () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.theme = {
      ...bp.theme,
      mode: 'light',
      colors: {
        ...bp.theme.colors,
        background: '#FAF5EE',
        surface: '#FFFDF9',
        text: '#1C1917',
      },
    };
    bp.pages[0].backgroundColor = '#EFE6D8';
    bp.pages[0].containerWidth = '1080px';

    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-theme-test-'));
    try {
      const snapshot = await createDataSnapshot(bp);
      await generateAllHtmlPages(tmpOut, bp, snapshot);
      const indexHtml = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');

      expect(indexHtml).toContain('--color-background: #EFE6D8;');
      expect(indexHtml).toContain('--max-width: 1080px;');
      expect(indexHtml).toContain('<html lang="en" data-theme="light" data-bs-theme="light"');
      expect(indexHtml).not.toContain('id="sovereign-theme-toggle"');
      expect(indexHtml).not.toContain('data-user-toggled');
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });

  it('propagates productCard.showBadge, showRating, imageAspect, and productDetail anatomy defaults cleanly', () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.theme.anatomyDefaults = {
      ...bp.theme.anatomyDefaults,
      header: { sticky: false, showSearch: false, showCart: false },
      productCard: { showBadge: false, showRating: false, imageAspect: '4:5', cardRadius: '20px' },
      productDetail: { zoomEnabled: false, zoomMode: 'modal-lightbox', thumbnailLayout: 'left-strip' },
    };

    const headerResolved = resolveEffectiveNode(bp.pages[0].sections.find((s: any) => s.type === 'header'), bp.pages[0], bp.theme);
    expect(headerResolved.props.sticky).toBe(false);
    expect(headerResolved.props.showSearch).toBe(false);
    expect(headerResolved.props.showCart).toBe(false);

    const gridResolved = resolveEffectiveNode(
      { id: 'pg_1', type: 'product-grid', name: 'Grid', props: {}, styles: {} },
      bp.pages[0],
      bp.theme
    );
    expect(gridResolved.props.showBadge).toBe(false);
    expect(gridResolved.props.showRating).toBe(false);
    expect(gridResolved.props.imageShape).toBe('portrait');
    expect(gridResolved.styles.cardRadius).toBe('20px');

    const detailResolved = resolveEffectiveNode(
      { id: 'pd_1', type: 'product-detail', name: 'Detail', props: {}, styles: {} },
      bp.pages[0],
      bp.theme
    );
    expect(detailResolved.props.zoomEnabled).toBe(false);
    expect(detailResolved.props.zoomMode).toBe('modal-lightbox');
    expect(detailResolved.props.thumbnailLayout).toBe('left-strip');
  });

  it('handles canvas drag-and-drop insertion for HTML elements and node reordering', async () => {
    const { handleCanvasDropEvent } = await import('@/lib/editor/canvas-dnd');
    const page = useBuilderStore.getState().blueprint.pages[0];
    const initialCount = page.sections.length;

    const fakeDataTransfer = {
      getData: (type: string) =>
        type === 'application/sovereign-html-element'
          ? JSON.stringify({
              name: 'Promo Banner HTML',
              htmlMarkup: '<div class="p-4">Hello HTML</div>',
              bootstrapClasses: 'rounded-xl',
            })
          : '',
    };
    const fakeEvent = {
      dataTransfer: fakeDataTransfer,
      clientY: 999,
      currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 100 }) },
      preventDefault: () => {},
      stopPropagation: () => {},
    } as any;

    const ok = handleCanvasDropEvent(fakeEvent, page.sections[1]);
    expect(ok).toBe(true);
    const updatedSections = useBuilderStore.getState().blueprint.pages[0].sections;
    expect(updatedSections.length).toBe(initialCount + 1);
    expect(updatedSections[2].type).toBe('bootstrap-element');
    expect(updatedSections[2].name).toBe('Promo Banner HTML');
  });

  it('generates published HTML with brand-specific Live Support, text cursor on header search, and modern prominent logo auth modal', async () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.store.name = 'Varanasi Weavers';
    bp.store.slug = 'varanasi-weavers';
    bp.store.logoUrl = 'https://example.com/varanasi-logo.png';
    bp.pages[0].sections = bp.pages[0].sections.map((s: any) =>
      s.type === 'header' ? { ...s, props: { ...s.props, logoUrl: 'https://example.com/varanasi-logo.png' } } : s
    );

    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-pub-ui-'));
    try {
      const snapshot = await createDataSnapshot(bp);
      await generateAllHtmlPages(tmpOut, bp, snapshot);
      const indexHtml = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
      const privacyHtml = fs.readFileSync(path.join(tmpOut, 'privacy.html'), 'utf8');

      // Live Support brand name (no Atelier Concierge)
      expect(indexHtml).toContain('Varanasi Weavers Live Support');
      expect(indexHtml).toContain('Varanasi Weavers Support');
      expect(privacyHtml).toContain('Contact Varanasi Weavers Support');
      expect(privacyHtml).not.toContain('Contact Atelier Concierge');

      // Header search input uses cursor-text (not cursor-pointer)
      expect(indexHtml).toMatch(/id="header-search-[^"]+"[^>]*cursor-text/);

      // Modern auth modal with prominent logo stage and segmented tabs
      expect(indexHtml).toContain('https://example.com/varanasi-logo.png');
      expect(indexHtml).toContain('h-10 sm:h-12 w-auto max-w-[190px] object-contain');
      expect(indexHtml).toContain('id="auth-tab-btn-signin"');
      expect(indexHtml).toContain('id="auth-tab-btn-register"');
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });

  it('renders and applies header logoPosition, actionsPosition, actionsOrder, and product card position controls', async () => {
    const { ContentTab } = await import('@/components/editor/tabs/ContentTab');
    const { getComponentDefinition } = await import('@/components/registry');

    const headerDef = getComponentDefinition('header')!;
    const headerNode: any = {
      id: 'hdr_pos_1',
      type: 'header',
      name: 'Header',
      props: {
        ...headerDef.defaultProps,
        logoPosition: 'center',
        actionsPosition: 'left',
        actionsOrder: 'cart-wishlist-signin-search',
      },
      styles: {},
    };

    const headerInspectorHtml = renderToStaticMarkup(
      React.createElement(ContentTab, {
        node: headerNode,
        pageId: 'page_home',
        onUpdateProps: () => {},
      })
    );
    expect(headerInspectorHtml).toContain('Logo Position');
    expect(headerInspectorHtml).toContain('Sign In / Wishlist / Cart Side');
    expect(headerInspectorHtml).toContain('Search / Sign In / Wishlist / Cart Order');

    const HeaderRenderer = headerDef.renderer;
    const headerCanvasHtml = renderToStaticMarkup(
      React.createElement(HeaderRenderer, { node: headerNode, interactive: false })
    );
    expect(headerCanvasHtml).toContain('order-2 mx-auto');
    expect(headerCanvasHtml).toContain('order-first mr-2');
    expect(headerCanvasHtml).toContain('order:4');

    const headerExportHtml = headerDef.exportTemplate(headerNode);
    expect(headerExportHtml).toContain('data-logo-position="center"');
    expect(headerExportHtml).toContain('order:4;');

    const gridDef = getComponentDefinition('product-grid')!;
    const gridNode: any = {
      id: 'pg_pos_1',
      type: 'product-grid',
      name: 'Product Grid',
      props: {
        ...gridDef.defaultProps,
        cardPosition: 'center',
        wishlistButtonPosition: 'bottom-right',
        ctaPosition: 'full-width',
        badgePlacement: 'bottom-right',
      },
      styles: {},
    };

    const gridInspectorHtml = renderToStaticMarkup(
      React.createElement(ContentTab, {
        node: gridNode,
        pageId: 'page_home',
        onUpdateProps: () => {},
      })
    );
    expect(gridInspectorHtml).toContain('Card Position / Grid Alignment');
    expect(gridInspectorHtml).toContain('Wishlist Heart Position');
    expect(gridInspectorHtml).toContain('Action Button Position');

    const GridRenderer = gridDef.renderer;
    const gridCanvasHtml = renderToStaticMarkup(
      React.createElement(GridRenderer, {
        node: gridNode,
        interactive: false,
        dataContext: {
          products: [
            {
              id: 'p_test_1',
              title: 'Test Craft',
              basePrice: 1500,
              category: 'Brass',
              images: ['https://example.com/p1.jpg'],
              featured: true,
            },
          ],
        },
      })
    );
    expect(gridCanvasHtml).toContain('justify-items-center');
    expect(gridCanvasHtml).toContain('bottom-2.5 right-2.5');
    expect(gridCanvasHtml).toContain('flex-col items-stretch');
  });

  it('enables announcement-bar marquee scrolling by default for new and edited stores and toggles cleanly', async () => {
    const { getComponentDefinition } = await import('@/components/registry');
    const annDef = getComponentDefinition('announcement-bar')!;
    const AnnRenderer = annDef.renderer;

    // 1. Default when scrollMode is omitted (existing/new store setup)
    const defaultHtml = renderToStaticMarkup(
      React.createElement(AnnRenderer, {
        node: { id: 'ann_1', type: 'announcement-bar', name: 'Ann', props: { message: 'Sale Live!' }, styles: {} },
        interactive: false,
      })
    );
    expect(defaultHtml).toContain('sovereign-ticker-track');
    expect(defaultHtml).toContain('sovereign-marquee 20s linear infinite');

    // 2. Custom speed & direction
    const customHtml = renderToStaticMarkup(
      React.createElement(AnnRenderer, {
        node: {
          id: 'ann_2',
          type: 'announcement-bar',
          name: 'Ann',
          props: { message: 'Edited!', scrollMode: true, scrollSpeed: 12, direction: 'right' },
          styles: {},
        },
        interactive: false,
      })
    );
    expect(customHtml).toContain('sovereign-marquee 12s linear infinite');
    expect(customHtml).toContain('animation-direction:reverse');

    // 3. Explicitly disabled
    const staticHtml = renderToStaticMarkup(
      React.createElement(AnnRenderer, {
        node: {
          id: 'ann_3',
          type: 'announcement-bar',
          name: 'Ann',
          props: { message: 'Static!', scrollMode: false },
          styles: {},
        },
        interactive: false,
      })
    );
    expect(staticHtml).not.toContain('sovereign-ticker-track');
  });

  it('isolates buyer-auth-store localStorage keys per storeId', () => {
    const storeMap = new Map<string, string>();
    const originalWindow = (globalThis as any).window;
    const originalLocalStorage = (globalThis as any).localStorage;

    const mockLocalStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => { storeMap.set(k, String(v)); },
      removeItem: (k: string) => { storeMap.delete(k); },
      clear: () => { storeMap.clear(); },
    };

    try {
      (globalThis as any).window = {
        location: { search: '?store=alpha-boutique', pathname: '/alpha-boutique' },
        localStorage: mockLocalStorage,
      };
      (globalThis as any).localStorage = mockLocalStorage;

      storeMap.set('sovereign_auth_token_alpha-boutique', 'tok-alpha');
      storeMap.set('sovereign_auth_user_alpha-boutique', JSON.stringify({ id: 'u1', email: 'a@alpha.com', name: 'Alpha Buyer', storeId: 'alpha-boutique' }));
      storeMap.set('sovereign_auth_token_beta-crafts', 'tok-beta');
      storeMap.set('sovereign_auth_user_beta-crafts', JSON.stringify({ id: 'u2', email: 'b@beta.com', name: 'Beta Buyer', storeId: 'beta-crafts' }));

      useBuyerAuthStore.getState().initSession();
      expect(useBuyerAuthStore.getState().token).toBe('tok-alpha');
      expect(useBuyerAuthStore.getState().user?.email).toBe('a@alpha.com');

      // Switching active store in URL isolates session to beta-crafts
      (globalThis as any).window.location = { search: '?store=beta-crafts', pathname: '/beta-crafts' };
      useBuyerAuthStore.getState().initSession();
      expect(useBuyerAuthStore.getState().token).toBe('tok-beta');
      expect(useBuyerAuthStore.getState().user?.email).toBe('b@beta.com');

      // Logout only clears beta-crafts keys, leaving alpha-boutique intact
      useBuyerAuthStore.getState().logout();
      expect(storeMap.get('sovereign_auth_token_beta-crafts')).toBeUndefined();
      expect(storeMap.get('sovereign_auth_token_alpha-boutique')).toBe('tok-alpha');
    } finally {
      (globalThis as any).window = originalWindow;
      (globalThis as any).localStorage = originalLocalStorage;
    }
  });

  it('does not leak artisancrafts fallback products, settings, or logistics into a newly registered store snapshot', async () => {
    const newStoreId = `fresh-tenant-${Date.now()}`;
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.store = {
      ...bp.store,
      name: 'Fresh Tenant Store',
      slug: newStoreId,
      logo: '',
      favicon: '',
    };

    const snapshot = await createDataSnapshot(bp);
    expect(snapshot.products).toEqual([]);
    expect(snapshot.logistics).toEqual([]);
    expect(snapshot.settings.storeName).toBe('Fresh Tenant Store');
    expect(snapshot.settings.storeId).toBe(newStoreId);
    expect(snapshot.store.slug).toBe(newStoreId);
    expect(snapshot.settings.contactEmail).not.toBe('concierge@artisancrafts.in');
  });

  it('prevents cross-store product fallback in StorefrontCommerceAdapter and prevents khameera seeding in unrelated stores', async () => {
    const unrelatedStoreId = `unrelated-store-${Date.now()}`;
    const originalCollectionsCount = db.collections.length;

    CollectionService.ensureSeedData(unrelatedStoreId);
    const seededForUnrelated = db.collections.filter((c: any) => c.storeId === unrelatedStoreId);
    expect(seededForUnrelated).toEqual([]);
    expect(db.collections.length).toBe(originalCollectionsCount);

    const products = await StorefrontCommerceAdapter.listProducts(unrelatedStoreId);
    expect(products).toEqual([]);
  });

  it('scopes coupon, subscribers, and chat history keys per store in generated HTML and JS without visitor theme switcher', async () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.store = {
      ...bp.store,
      name: 'Loom & Clay',
      slug: 'loom-and-clay',
    };

    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-tenant-html-'));
    try {
      const snapshot = await createDataSnapshot(bp);
      await generateAllHtmlPages(tmpOut, bp, snapshot);
      const homeHtml = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
      expect(homeHtml).toContain('<meta name="store-slug" content="loom-and-clay">');
      expect(homeHtml).not.toContain('sovereign_theme_');
      expect(homeHtml).not.toContain('id="sovereign-theme-toggle"');
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }

    const runtimeJs = generateStoreJs(bp);
    expect(runtimeJs).toContain("getStoreKey('sovereign_coupon_code')");
    expect(runtimeJs).toContain("getStoreKey('sovereign_coupon_pct')");
    expect(runtimeJs).toContain("getStoreKey('sovereign_subscribers')");
    expect(runtimeJs).toContain("sessionStorage.getItem(getStoreKey('sovereign_chat_history'))");
  });

  it('isolates seller registration and login per store without blocking on demo phone +91 98765 43210 or merging credentials', async () => {
    const ts = Date.now();
    const emailA = `seller-a-${ts}@brand-alpha.test`;
    const emailB = `seller-b-${ts}@brand-beta.test`;
    const storeNameA = `Brand Alpha ${ts}`;
    const storeNameB = `Brand Beta ${ts}`;
    let storeIdA = '';
    let storeIdB = '';

    try {
      // 1. Checking existence with demo phone +91 98765 43210 and a fresh email must NOT collide with ArtisanCrafts by Priya
      const preCheck = await checkSellerExists({ email: emailA, phone: '+91 98765 43210' });
      expect(preCheck.exists).toBe(false);

      // 2. Register Store A and Store B independently even when both use +91 98765 43210
      const regA = await registerSellerAndStore({
        storeName: storeNameA,
        email: emailA,
        mobile: '+91 98765 43210',
        password: 'AlphaSecret123',
        confirmPassword: 'AlphaSecret123',
        agreementAccepted: true,
      });
      expect(regA.success).toBe(true);
      expect(regA.status).toBe(201);
      storeIdA = regA.store?.id || '';
      expect(storeIdA).toBeTruthy();

      const regB = await registerSellerAndStore({
        storeName: storeNameB,
        email: emailB,
        mobile: '+91 98765 43210',
        password: 'BetaSecret456',
        confirmPassword: 'BetaSecret456',
        agreementAccepted: true,
      });
      expect(regB.success).toBe(true);
      expect(regB.status).toBe(201);
      storeIdB = regB.store?.id || '';
      expect(storeIdB).toBeTruthy();
      expect(storeIdB).not.toBe(storeIdA);

      // 3. Sign in with newly registered Store A & Store B credentials succeeds and stays strictly isolated
      const loginA = await loginSeller({ email: emailA, password: 'AlphaSecret123' });
      expect(loginA.success).toBe(true);
      expect(loginA.store?.id).toBe(storeIdA);

      const loginB = await loginSeller({ email: emailB, password: 'BetaSecret456' });
      expect(loginB.success).toBe(true);
      expect(loginB.store?.id).toBe(storeIdB);

      // Cross-store password must fail
      const crossLogin = await loginSeller({ email: emailB, password: 'AlphaSecret123' });
      expect(crossLogin.success).toBe(false);
      expect(crossLogin.status).toBe(401);

      // Duplicate registration with the same emailA must be blocked cleanly
      const dupRegA = await registerSellerAndStore({
        storeName: `${storeNameA} Copy`,
        email: emailA,
        mobile: '+91 98765 43210',
        password: 'AlphaSecret123',
        confirmPassword: 'AlphaSecret123',
        agreementAccepted: true,
      });
      expect(dupRegA.success).toBe(false);
      expect(dupRegA.status).toBe(409);
      expect(dupRegA.code).toBe('SELLER_ALREADY_EXISTS');
    } finally {
      if (storeIdA) await discardSellerOnboarding({ storeId: storeIdA, email: emailA });
      if (storeIdB) await discardSellerOnboarding({ storeId: storeIdB, email: emailB });
    }
  }, 30000);

  it('prevents onboarding dashboard flash, isolates seller profile avatar, and bounds profile modal height across viewports', () => {
    for (const relPath of [
      ['stitch-designs', 'seller_dashboard.html'],
      ['public', 'static', 'seller_dashboard.html'],
    ]) {
      const dashboardHtml = fs.readFileSync(path.join(process.cwd(), ...relPath), 'utf8');

      // 1. Early onboarding lock prevents dashboard flash before wizard opens
      expect(dashboardHtml).toContain('html.sellerhub-onboarding-lock body > *:not(#new-seller-onboarding-modal):not(#seller-toast)');
      expect(dashboardHtml).toContain("document.documentElement.classList.add('sellerhub-onboarding-lock')");
      expect(dashboardHtml).toContain("document.documentElement.classList.remove('sellerhub-onboarding-lock')");

      // 2. No hardcoded Priya Sharma avatar URL in sidebar, header, or profile modal HTML
      expect(dashboardHtml).not.toContain('AB6AXuAMbP1LK4X8q4vybo4RUr7mgajjFsUIscUUfHfrFWyXksTjcqNCMyac4mRR4ohR1qUQ61po5XWAhnbjLhiVD3g9BlGMpCDVU7vt2H1tszbF2blEkG1xuS9ovGPqRc1R5qZRFSOlLe94M6wSyhUXCovhz0NANP6mWfl8xefNwrxgPyybszub8cfK-rkUD3NK7_sTbxNB4_MZicXLjkAX7FYLzvtJRqfL0T_247BlsMnsn6vtbldcTOWRlyPA-Qmlte-LNFutemRAVmA');
      expect(dashboardHtml).toContain('id="sidebar-avatar-initials"');
      expect(dashboardHtml).toContain('setProfileAvatarDOM');

      // 3. Profile modal uses bounded viewport height (calc(100dvh - 24px)) and flex-1 min-h-0 scrolling + no hardcoded demo KYC/bank
      expect(dashboardHtml).toContain('max-height: calc(100dvh - 24px)');
      expect(dashboardHtml).toContain('#merchant-profile-modal-card');
      expect(dashboardHtml).toContain('#merchant-profile-modal-body');
      expect(dashboardHtml).toContain('flex-1 min-h-0 overflow-y-auto overscroll-contain');
      expect(dashboardHtml).not.toContain('Priya Sharma Enterprises Pvt Ltd');
      expect(dashboardHtml).toContain('id="profile-gstin" type="text" value=""');
      expect(dashboardHtml).toContain('id="profile-store-id"');
    }

    const masterCommonJs = fs.readFileSync(
      path.join(process.cwd(), 'public', 'static', 'master_common.js'),
      'utf8'
    );
    expect(masterCommonJs).toContain('sellerhub_merchant_profile_${sid}');
    expect(masterCommonJs).not.toContain("localStorage.getItem('sellerhub_merchant_profile')");
    expect(masterCommonJs).not.toContain("'27AABCU9603R1ZM'");
  });

  it('authenticates both seller and user/buyer cleanly and keeps demo passkey out of default DOM', async () => {
    for (const relPath of [
      ['stitch-designs', 'landing_page.html'],
      ['public', 'static', 'landing_page.html'],
    ]) {
      const landingHtml = fs.readFileSync(path.join(process.cwd(), ...relPath), 'utf8');
      expect(landingHtml).toContain('id="auth-password" type="password"');
      expect(landingHtml).toContain('window.quickFillCredentials()');
      expect(landingHtml).not.toContain('value="sellerhub-secure-passkey"');
    }

    const demoSeller = await loginSeller({
      email: 'priya@artisancrafts.in',
      password: 'sellerhub-secure-passkey',
    });
    expect(demoSeller.success).toBe(true);
    expect(demoSeller.store?.id).toBe('artisancrafts');

    const demoBuyer = await loginBuyer({
      email: 'user.demo@artisancrafts.in',
      password: 'SovereignUser2026!',
      storeId: 'artisancrafts',
    });
    expect(demoBuyer.success).toBe(true);
    expect(demoBuyer.user?.storeId).toBe('artisancrafts');
  });

  it('produces identical initial SSR and client HTML in DataContextProvider + Footer even when URL/localStorage specifies another store', () => {
    const FooterProbe: React.FC = () => {
      const ctx = usePreviewData();
      const footerNode = sampleStoreBlueprint.pages[0].sections.find((s) => s.type === 'footer')!;
      return React.createElement(PageRenderer, {
        page: { ...sampleStoreBlueprint.pages[0], sections: [footerNode] },
        theme: sampleStoreBlueprint.theme,
        dataContext: ctx,
        interactive: false,
      });
    };

    const originalWindow = (globalThis as any).window;
    const originalLocalStorage = (globalThis as any).localStorage;
    try {
      // 1. Server render (window undefined)
      (globalThis as any).window = undefined;
      (globalThis as any).localStorage = undefined;
      const serverHtml = renderToStaticMarkup(
        React.createElement(DataContextProvider, {
          initialMode: 'live',
          children: React.createElement(FooterProbe),
        })
      );

      // 2. Client initial hydration render (window has ?store=islamic-store)
      const mockStorage = {
        getItem: (k: string) => (k === 'sellerhub_current_store' ? JSON.stringify({ id: 'islamic-store', slug: 'islamic-store', name: 'Islamic Store' }) : null),
        setItem: () => {},
        removeItem: () => {},
        clear: () => {},
      };
      (globalThis as any).window = {
        location: { search: '?store=islamic-store', pathname: '/preview/draft' },
        localStorage: mockStorage,
      };
      (globalThis as any).localStorage = mockStorage;

      const clientInitialHtml = renderToStaticMarkup(
        React.createElement(DataContextProvider, {
          initialMode: 'live',
          children: React.createElement(FooterProbe),
        })
      );

      expect(clientInitialHtml).toBe(serverHtml);
    } finally {
      (globalThis as any).window = originalWindow;
      (globalThis as any).localStorage = originalLocalStorage;
    }
  });

  it('preserves customAttributes, responsiveStyles, subsections, and squircle iconShape across schema validation and blueprintStorage persistence', async () => {
    const { storeBlueprintSchema } = await import('@/lib/schemas/blueprint');
    const { blueprintStorage } = await import('@/lib/data/blueprint-storage');

    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    const slug = `test-attr-${Date.now()}`;
    bp.store.id = slug;
    bp.store.slug = slug;
    bp.customCss = '.sovereign-hero { letter-spacing: 0.02em; }';
    bp.pages[0].sections[2] = {
      ...bp.pages[0].sections[2],
      customAttributes: { 'data-track': 'hero-cta', 'aria-label': 'Hero' },
      styles: {
        ...(bp.pages[0].sections[2].styles || {}),
        paddingTop: '12px',
        hoverScale: '1.03',
        ctaBgColor: '#D97706',
        ctaTextColor: '#FFFFFF',
      },
      props: {
        ...(bp.pages[0].sections[2].props || {}),
        iconShape: 'squircle',
        responsiveStyles: { mobile: { padding: '16px' } },
        subsections: [{ id: 'sub_1', title: 'Highlight' }],
      },
    };

    const parsed = storeBlueprintSchema.safeParse(bp);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const heroSec = parsed.data.pages[0].sections[2] as any;
      expect(heroSec.customAttributes['data-track']).toBe('hero-cta');
      expect(heroSec.styles.paddingTop).toBe('12px');
      expect(heroSec.styles.hoverScale).toBe('1.03');
      expect(heroSec.props.iconShape).toBe('squircle');
      expect(heroSec.props.responsiveStyles.mobile.padding).toBe('16px');
      expect(heroSec.props.subsections[0].id).toBe('sub_1');
    }

    const fallbackPath = path.join(process.cwd(), 'lib', 'data', 'fallback', 'blueprints', `${slug}.json`);
    try {
      const saveRes = await blueprintStorage.save({ storeId: slug, blueprint: bp, dataSourceMode: 'live' });
      expect(saveRes.success).toBe(true);
      const loadRes = await blueprintStorage.load({ storeId: slug });
      expect(loadRes.success).toBe(true);
      const loadedHero = loadRes.data?.blueprint.pages[0].sections[2] as any;
      expect(loadedHero.customAttributes['data-track']).toBe('hero-cta');
      expect(loadedHero.props.iconShape).toBe('squircle');
      expect(loadedHero.props.subsections[0].id).toBe('sub_1');
    } finally {
      if (fs.existsSync(fallbackPath)) fs.unlinkSync(fallbackPath);
    }
  });

  it('preserves HTML overrides across normalizer/prop updates, normalizes nested children, and scopes card borderColor inheritance', async () => {
    const { normalizeStoreBlueprint } = await import('@/lib/schemas/blueprint-normalizer');
    const { syncHtmlOverrideWithProps } = await import('@/lib/schemas/html-prop-sync');

    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.theme.anatomyDefaults = {
      ...bp.theme.anatomyDefaults,
      card: { borderColor: '#FF00AA' },
    };

    const buttonResolved = resolveEffectiveStyles(
      { id: 'btn_1', type: 'button', name: 'Btn', props: { label: 'Buy' }, styles: {} },
      bp.pages[0],
      bp.theme
    );
    expect(buttonResolved.borderColor).toBeUndefined();

    const cardResolved = resolveEffectiveStyles(
      { id: 'card_1', type: 'product-card', name: 'Card', props: {}, styles: {} },
      bp.pages[0],
      bp.theme
    );
    expect(cardResolved.borderColor).toBe('#FF00AA');

    const nextHtmlProps = syncHtmlOverrideWithProps(
      {
        hasHtmlOverride: true,
        htmlMarkup: '<div class="custom">Keep Me</div>',
        title: 'Old Headline',
      },
      { title: 'Old Headline', subtitle: 'Updated Subtitle' },
      'hero'
    );
    expect(nextHtmlProps.htmlMarkup).toBe('<div class="custom">Keep Me</div>');
    expect(nextHtmlProps.hasHtmlOverride).toBe(true);

    bp.pages[0].sections.push({
      id: 'sec_nested_wrap',
      type: 'section-container',
      name: 'Wrapper',
      props: { maxWidth: '1280px' },
      styles: {},
      children: [
        {
          id: 'child_hero_alias',
          type: 'hero',
          name: 'Nested Hero',
          props: { headline: 'Nested Artisan Heading' },
          styles: {},
        },
        {
          id: 'child_raw_html',
          type: 'bootstrap-element',
          name: 'Nested Bootstrap',
          props: { htmlMarkup: '<div class="alert alert-success">Custom</div>' },
          styles: {},
        },
      ],
    });

    const normalized = normalizeStoreBlueprint(bp);
    const home = normalized.pages.find((p) => p.id === 'page_home')!;
    const wrapper = home.sections.find((s) => s.id === 'sec_nested_wrap')!;
    expect(wrapper.children?.[0].props.title).toBe('Nested Artisan Heading');
    expect(wrapper.children?.[1].props.htmlMarkup).toBe('<div class="alert alert-success">Custom</div>');
  });

  it('keeps sectionOrder synced on move/add and preserves published custom HTML JS, header/footer hover CSS, and custom pages', async () => {
    const { findNodeParentAndIndex } = await import('@/stores/builder-store');
    const { generateStoreCss } = await import('@/lib/generator/css');

    const store = useBuilderStore.getState();
    store.resetBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    const pageId = 'page_home';
    const added = store.addSection(pageId, {
      type: 'bootstrap-element',
      name: 'Custom Promo Card',
      props: {
        htmlMarkup: '<div class="promo-box">Launch Offer</div>',
        customJs: 'container.setAttribute("data-js-mounted", "yes");',
        customAttributes: { 'data-promo': 'spring-drop' },
      },
      styles: { hoverScale: '1.04', ctaBgColor: '#F59E0B', ctaTextColor: '#111827' },
    });
    expect(added.id).toBeTruthy();

    const curPage = useBuilderStore.getState().blueprint.pages.find((p) => p.id === pageId)!;
    const placement = findNodeParentAndIndex(curPage.sections, added.id);
    expect(placement?.parentId).toBeNull();

    // Test custom user page generation + bootstrap-element JS + header/footer hover survival
    const bp = JSON.parse(JSON.stringify(useBuilderStore.getState().blueprint));
    bp.pages.push({
      id: 'page_lookbook',
      name: 'Lookbook',
      path: '/lookbook',
      title: 'Artisan Lookbook',
      sections: [
        JSON.parse(JSON.stringify(bp.pages[0].sections.find((s: any) => s.type === 'header')!)),
        {
          id: 'sec_lookbook_custom',
          type: 'bootstrap-element',
          name: 'Lookbook Strip',
          customAttributes: { 'data-lookbook': 'edition-2026' },
          props: {
            htmlMarkup: '<section class="p-4">Lookbook Strip</section>',
            customJs: 'container.dataset.mounted = "true";',
          },
          styles: {},
        },
        JSON.parse(JSON.stringify(bp.pages[0].sections.find((s: any) => s.type === 'footer')!)),
      ],
    });

    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-attr-publish-'));
    try {
      const snapshot = await createDataSnapshot(bp);
      const emitted = await generateAllHtmlPages(tmpOut, bp, snapshot);
      expect(emitted).toContain('lookbook.html');

      const lookbookHtml = fs.readFileSync(path.join(tmpOut, 'lookbook.html'), 'utf8');
      expect(lookbookHtml).toContain('data-bootstrap-id="sec_lookbook_custom"');
      expect(lookbookHtml).toContain('data-lookbook="edition-2026"');
      expect(lookbookHtml).toContain('.sovereign-header-');
      expect(lookbookHtml).toContain('.sovereign-footer-');

      const storeCss = generateStoreCss(bp.theme, '.custom-banner { color: #10B981; }');
      expect(storeCss).toContain('--hover-scale');
      expect(storeCss).toContain('--card-bg');
      expect(storeCss).toContain('--cta-bg');
      expect(storeCss).toContain('.custom-banner { color: #10B981; }');

      const storeJs = generateStoreJs(bp);
      expect(storeJs).toContain('hasSsrCards');
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });

  it('renders complete non-empty texts across published stores without truncation or missing default fallbacks', async () => {
    const { getComponentDefinition } = await import('@/components/registry');
    const { generateStoreCss } = await import('@/lib/generator/css');

    const longTitle = 'Handcrafted Sovereign Brass Urli Bowl with Antique Engraved Lotus Border Limited Edition 2026';
    const longMaterial = 'Pure Kansa Bell Metal Hand-Hammered Food-Safe Lacquered Finish';
    const longCategory = 'Heritage Brassware Ceremonial Decor Collection';
    const longBrand = 'ArtisanCrafts Royal Heritage Cooperative Studio';
    const longAnnouncement = 'Complimentary Insured Express Delivery on Orders Above ₹2,999 — Authentic GI-Tagged Crafts';
    const longCollectionDesc =
      'A'.repeat(210) + ' — Complete unbroken collection description beyond 180 characters.';

    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.store.name = longBrand;
    const home = bp.pages.find((p: any) => p.id === 'page_home')!;
    const ann = home.sections.find((s: any) => s.type === 'announcement-bar')!;
    ann.props.scrollMode = false;
    ann.props.message = longAnnouncement;
    const hdr = home.sections.find((s: any) => s.type === 'header')!;
    hdr.props.logoText = longBrand;
    delete hdr.props.logoUrl;
    const testSec = home.sections.find((s: any) => s.type === 'testimonials')!;
    delete testSec.props.reviews;
    const gridSec = home.sections.find((s: any) => s.type === 'product-grid')!;
    delete gridSec.props.titleLines;

    const shop = bp.pages.find((p: any) => p.id === 'page_shop')!;
    const colSec = shop.sections.find((s: any) => s.type === 'collection-list')!;
    delete colSec.props.collections;

    const prodPage = bp.pages.find((p: any) => p.id === 'page_product')!;
    const faqSec = prodPage.sections.find((s: any) => s.type === 'faq')!;
    delete faqSec.props.items;

    const fakeSnapshot = {
      products: [
        {
          id: 'prod_complete_text_1',
          name: longTitle,
          title: longTitle,
          category: longCategory,
          material: longMaterial,
          price: 4999,
          basePrice: 4999,
          comparePrice: 5999,
          baseMrp: 5999,
          images: ['https://example.com/urli.jpg'],
          featured: true,
        },
      ],
      collections: [
        {
          id: 'col_complete_1',
          title: 'Royal Brassware Archive',
          handle: 'royal-brassware-archive',
          descriptionHtml: `<p>${longCollectionDesc}</p>`,
          productsCount: 1,
          productIds: ['prod_complete_text_1'],
        },
      ],
      inventory: [],
      reviews: [],
      faqItems: [],
      coupons: [],
    };

    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-complete-text-'));
    try {
      await generateAllHtmlPages(tmpOut, bp, fakeSnapshot as any);
      const indexHtml = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
      const shopHtml = fs.readFileSync(path.join(tmpOut, 'shop.html'), 'utf8');
      const productHtml = fs.readFileSync(path.join(tmpOut, 'product.html'), 'utf8');

      // 1. Default fallbacks populated when blueprint omits reviews / collections / faq items
      const testimonialsDef = getComponentDefinition('testimonials')!;
      const faqDef = getComponentDefinition('faq')!;
      const colListDef = getComponentDefinition('collection-list')!;
      expect(indexHtml).toContain(testimonialsDef.defaultProps.reviews[0].author);
      expect(indexHtml).toContain(testimonialsDef.defaultProps.reviews[0].text);
      expect(productHtml).toContain(faqDef.defaultProps.items[0].question);
      expect(productHtml).toContain(faqDef.defaultProps.items[0].answer);
      expect(shopHtml).toContain('Royal Brassware Archive');

      // Also verify static collection-list export fallback when no live collections exist
      const fallbackShopHtml = colListDef.exportTemplate({
        id: 'sec_shop_collections',
        type: 'collection-list',
        name: 'Collections',
        props: { title: 'Collections' },
        styles: {},
      });
      expect(fallbackShopHtml).toContain(colListDef.defaultProps.collections[0].title);

      // 2. Complete texts emitted without width-cap truncation or 180-char slice
      expect(indexHtml).toContain(longAnnouncement);
      expect(indexHtml).toContain(longBrand);
      expect(indexHtml).toContain(longTitle);
      expect(indexHtml).toContain(longMaterial);
      expect(indexHtml).toContain(longCategory);
      expect(indexHtml).not.toContain('truncate max-w-[170px]');
      expect(indexHtml).not.toContain('truncate max-w-[240px]');
      expect(indexHtml).not.toContain('truncate max-w-[160px]');

      const storeJs = generateStoreJs(bp);
      expect(storeJs).not.toContain(".slice(0, 180)");
      expect(storeJs).not.toContain('truncate max-w-[170px]');

      const storeCss = generateStoreCss(bp.theme);
      expect(storeCss).toContain('.sovereign-announcement-bar');
      expect(storeCss).toContain('height: auto !important;');
      expect(storeCss).toContain(':not([data-explicit-title-lines])');
      expect(storeCss).toContain('.hero-banner[data-banner-mode="original"] .hero-overlay-content');
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });

  it('starts default cart empty in published stores without seeded products or hardcoded suggestions', async () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.store.id = 'islamic-store';
    bp.store.slug = 'islamic-store';
    bp.store.name = 'Islamic Store';

    const storeJs = generateStoreJs(bp);
    expect(storeJs).not.toContain('Royal Banarasi Silk Zari Saree');
    expect(storeJs).not.toContain('Moradabad Pure Brass Diya (Grand)');
    expect(storeJs).toContain('sovereign_cart_user_modified');
    expect(storeJs).toContain('window.SOVEREIGN_PRODUCTS');

    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-empty-cart-'));
    try {
      const snapshot = await createDataSnapshot(bp);
      await generateAllHtmlPages(tmpOut, bp, snapshot);
      const cartHtml = fs.readFileSync(path.join(tmpOut, 'cart.html'), 'utf8');
      expect(cartHtml).not.toContain('Heritage Bell Metal Urli');
      expect(cartHtml).not.toContain('₹2,999.00');
      expect(cartHtml).toContain('id="sovereign-cart-page-container" class="hidden');
      expect(cartHtml).toContain('id="sovereign-cart-page-empty" class="mt-8');
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });

  it('shows only listed store products on product detail and checkout pages and hides suggestion sections when no more products exist', async () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.store.id = 'islamic-store';
    bp.store.slug = 'islamic-store';
    bp.store.name = 'Islamic Store';

    const storeJs = generateStoreJs(bp);
    expect(() => new Function(storeJs)).not.toThrow();
    expect(storeJs).toContain('__sovereignAddToCartWired');
    expect(storeJs).toContain('detailHandled');
    expect(storeJs).not.toContain('Handcrafted Heritage Artifact');
    expect(storeJs).not.toContain('suggestions.push.apply(suggestions, products.slice(0, 2))');
    expect(storeJs).toContain('relatedSection.classList.add(\'hidden\')');
    expect(storeJs).toContain('upsellsBoxEl.classList.add(\'hidden\')');

    const singleProductSnapshot = {
      store: { id: 'islamic-store', slug: 'islamic-store', name: 'Islamic Store' },
      products: [
        {
          id: 'prod_islamic_single_1',
          name: 'Calligraphy Wall Art',
          title: 'Calligraphy Wall Art',
          category: 'Home Decor',
          price: 199900,
          basePrice: 1999,
          images: ['/uploads/islamic-store/products/art.jpg'],
        },
      ],
      collections: [],
      settings: {},
      logistics: [],
    };

    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-no-dummy-'));
    try {
      await generateAllHtmlPages(tmpOut, bp, singleProductSnapshot as any);
      const checkoutHtml = fs.readFileSync(path.join(tmpOut, 'checkout.html'), 'utf8');
      const productHtml = fs.readFileSync(path.join(tmpOut, 'product.html'), 'utf8');

      expect(checkoutHtml).not.toContain('Royal Brass Urli with Bells');
      expect(checkoutHtml).not.toContain('₹2,999.00');
      expect(checkoutHtml).toContain('id="checkout-upsells-box" class="hidden');
      expect(productHtml).not.toContain('Royal Mayura Brass Diya Oil Lamp');
      expect(productHtml).toContain('Calligraphy Wall Art');
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });

  it('resolves store logos cleanly for buyer login/register panels, published auth modals, and branding sync', async () => {
    const { resolveStoreAuthBrand } = await import('@/lib/branding/store-branding');
    const { copyAssets } = await import('@/lib/generator/assets');
    const { syncPublishedStoreDirectoryBranding } = await import('@/lib/branding/server-branding-sync');

    // 1. Filters sample Artisan logo placeholder on other tenant stores & falls back to previewData/settings
    const bpNoHeaderLogo = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bpNoHeaderLogo.store.id = 'zardozi-couture';
    bpNoHeaderLogo.store.slug = 'zardozi-couture';
    bpNoHeaderLogo.store.name = 'Zardozi Couture';
    bpNoHeaderLogo.store.logoUrl = '/assets/logo.svg';
    bpNoHeaderLogo.pages = bpNoHeaderLogo.pages.map((p: any) => ({
      ...p,
      sections: p.sections.map((s: any) =>
        s.type === 'header' ? { ...s, props: { ...s.props, logoUrl: '/assets/logo.svg' } } : s
      ),
    }));

    const resolvedFromPreviewSettings = resolveStoreAuthBrand({
      blueprint: bpNoHeaderLogo,
      previewData: {
        store: { name: 'Zardozi Couture', logoUrl: 'uploads/zardozi/logo.png' },
        settings: { logoUrl: 'uploads/zardozi/logo.png' },
      },
    });
    expect(resolvedFromPreviewSettings.storeName).toBe('Zardozi Couture');
    expect(resolvedFromPreviewSettings.logoUrl).toBe('/uploads/zardozi/logo.png');
    expect(resolvedFromPreviewSettings.monogramSvgUri).toContain('data:image/svg+xml;utf8,');

    // 2. When no raster logo exists at all, still provides crisp monogram crest SVG for Login/Register panels
    const resolvedFallbackOnly = resolveStoreAuthBrand({
      blueprint: bpNoHeaderLogo,
      previewData: { store: { name: 'Zardozi Couture' }, settings: {} },
    });
    expect(resolvedFallbackOnly.logoUrl).toBe('');
    expect(decodeURIComponent(resolvedFallbackOnly.monogramSvgUri)).toContain('ZC');

    // 3. Published HTML emission includes visible #sovereign-auth-logo-wrap when custom logo set,
    //    and falls back to store monogram SVG crest when no custom logo set, then syncs on update
    const testSlug = `vitest-auth-logo-${Date.now()}`;
    const pubOut = path.resolve(process.cwd(), 'published', testSlug);
    fs.mkdirSync(pubOut, { recursive: true });
    bpNoHeaderLogo.store.id = testSlug;
    bpNoHeaderLogo.store.slug = testSlug;
    try {
      const snapshot = await createDataSnapshot(bpNoHeaderLogo);
      const manifestNoLogo = await copyAssets(pubOut, '', bpNoHeaderLogo, snapshot, {
        storeName: 'Zardozi Couture',
        storeSlug: testSlug,
      });
      await generateAllHtmlPages(pubOut, bpNoHeaderLogo, snapshot, manifestNoLogo);

      const indexNoLogo = fs.readFileSync(path.join(pubOut, 'index.html'), 'utf8');
      const loginNoLogo = fs.readFileSync(path.join(pubOut, 'login.html'), 'utf8');
      expect(indexNoLogo).toContain('id="sovereign-auth-logo-fallback" class="inline-flex');
      expect(indexNoLogo).toContain('id="sovereign-auth-crest-img" src="assets/images/favicon.svg');
      expect(loginNoLogo).toContain('assets/images/favicon.svg');
      expect(loginNoLogo).toContain('Zardozi Couture');

      // Now publish/sync a real uploaded SVG/data URI logo via syncPublishedStoreDirectoryBranding
      const dataLogo = 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2240%22%20height%3D%2240%22%3E%3Crect%20width%3D%2240%22%20height%3D%2240%22%20fill%3D%22%2310b981%22%2F%3E%3C%2Fsvg%3E';
      const syncResult = await syncPublishedStoreDirectoryBranding(testSlug, {
        storeName: 'Zardozi Couture Atelier',
        logoUrl: dataLogo,
        blueprint: bpNoHeaderLogo,
      });
      expect(syncResult.updated).toBe(true);
      expect(syncResult.pagesUpdated).toBeGreaterThan(0);

      const indexAfterSync = fs.readFileSync(path.join(pubOut, 'index.html'), 'utf8');
      expect(indexAfterSync).toContain('id="sovereign-auth-logo-wrap" class="inline-flex');
      expect(indexAfterSync).toMatch(/id="sovereign-auth-logo-img"[^>]*src="assets\/images\/custom-logo\.svg/);
      expect(indexAfterSync).toContain('Zardozi Couture Atelier');

      const storeJs = generateStoreJs(bpNoHeaderLogo);
      expect(() => new Function(storeJs)).not.toThrow();
      expect(storeJs).toContain('sovereign-auth-logo-img');
      expect(storeJs).toContain('sovereign-auth-logo-wrap');
    } finally {
      fs.rmSync(pubOut, { recursive: true, force: true });
    }
  });

  it('verifies fixed builder attributes, controls, SSR parity, asset extraction, and static generator hooks', async () => {
    // 1. Header transparent backdrop overrides surface bg + active route indicator
    const headerDef = COMPONENT_REGISTRY['header'];
    const headerHtml = renderToStaticMarkup(
      React.createElement(headerDef.renderer, {
        node: {
          id: 'hdr_trans',
          type: 'header',
          name: 'Header',
          props: {
            brandName: 'Test Store',
            headerBackdrop: 'transparent',
            activePageHighlight: 'underline',
            menuLinks: [{ label: 'Shop', href: '/shop.html' }],
          },
          styles: {},
        },
        dataContext: { activePath: '/shop.html', store: { name: 'Test Store', slug: 'test-store' } },
        interactive: false,
      })
    );
    expect(headerHtml).toContain('data-sovereign-id="hdr_trans"');
    expect(headerHtml).toContain('data-nav-active-style="underline"');
    expect(headerHtml).toContain('nav-link-active');

    // 2. Announcement bar emits data-dismiss-persistence & data-sovereign-id across modes
    const annDef = COMPONENT_REGISTRY['announcement-bar'];
    const annHtml = renderToStaticMarkup(
      React.createElement(annDef.renderer, {
        node: {
          id: 'ann_rot',
          type: 'announcement-bar',
          name: 'Announcement',
          props: {
            layout: 'rotator',
            dismissPersistence: 'persistent',
            announcements: ['Sale 20% Off', 'Free Express Shipping'],
          },
          styles: {},
        },
        interactive: false,
      })
    );
    expect(annHtml).toContain('data-sovereign-id="ann_rot"');
    expect(annHtml).toContain('data-dismiss-persistence="persistent"');

    // 3. Button respects size without defaultStyles override & never nests <button> inside <a>
    const btnDef = COMPONENT_REGISTRY['button'];
    expect(btnDef.defaultStyles.padding).toBeUndefined();
    const btnHtml = renderToStaticMarkup(
      React.createElement(btnDef.renderer, {
        node: {
          id: 'btn_lg',
          type: 'button',
          name: 'CTA',
          props: { label: 'Shop Now', linkUrl: '/shop.html', size: 'lg' },
          styles: {},
        },
        interactive: false,
      })
    );
    expect(btnHtml).toContain('<a ');
    expect(btnHtml).not.toContain('<button');
    expect(btnHtml).toContain('font-size:15px');

    // 4. Product card does NOT invent fake 1.35x MRP & product-grid exposes imageFit + price slider
    const cardDef = COMPONENT_REGISTRY['product-card'];
    const cardHtml = renderToStaticMarkup(
      React.createElement(cardDef.renderer, {
        node: {
          id: 'pc_1',
          type: 'product-card',
          name: 'Product Card',
          props: { name: 'Ceramic Vase', price: 1200, showMrpStrikeThrough: true },
          styles: {},
        },
        interactive: false,
      })
    );
    expect(cardHtml).not.toContain('line-through');

    const gridDef = COMPONENT_REGISTRY['product-grid'];
    const gridHtml = renderToStaticMarkup(
      React.createElement(gridDef.renderer, {
        node: {
          id: 'pg_1',
          type: 'product-grid',
          name: 'Product Grid',
          props: { imageFit: 'contain', showPriceFilter: true, columnsMobile: 2 },
          styles: {},
        },
        dataContext: {
          products: [{ id: 'p1', title: 'Bowl', basePrice: 850, category: 'Pottery', images: ['/uploads/bowl.jpg'] }],
          inventory: [],
        },
        interactive: false,
      })
    );
    expect(gridHtml).toContain('--img-object-fit:contain');
    expect(gridHtml).toContain('data-price-range="true"');
    expect(gridHtml).toContain('grid-cols-2');

    // 5. Store CSS respects --img-object-fit custom property
    const generatedCss = generateStoreCss(sampleStoreBlueprint.theme);
    expect(generatedCss).toContain('object-fit: var(--img-object-fit, cover)');

    // 6. Data binding interpolates products.list, collections.list, settings.contact
    const boundStr = interpolateDataPlaceholders(
      'Items: {{products.list}} | Cols: {{collections.list}} | Contact: {{settings.contact}}',
      {
        products: [{ id: 'p1', title: 'Silk Saree' }],
        collections: [{ id: 'c1', title: 'Handloom' }],
        settings: { email: 'care@example.com', phone: '+91 90000 00000' },
      }
    );
    expect(boundStr).toContain('Silk Saree');
    expect(boundStr).toContain('Handloom');
    expect(boundStr).toContain('care@example.com');

    // 7. Store JS preserves sovereign runtime hooks and uses dynamic getStoreSlug()
    const jsOutput = generateStoreJs(sampleStoreBlueprint);
    expect(() => new Function(jsOutput)).not.toThrow();
    expect(jsOutput).toContain('[data-sovereign-type="hero"]');
    expect(jsOutput).toContain('[data-sovereign-type="collection-list"]');
    expect(jsOutput).toContain('storeId: getStoreSlug()');

    // 8. Header action buttons, search bar, CTA & badges expose and render custom colors cleanly
    const headerControls = headerDef.editableControls.map((c) => c.name);
    expect(headerControls).toContain('actionBtnBgColor');
    expect(headerControls).toContain('actionBtnTextColor');
    expect(headerControls).toContain('ctaBgColor');
    expect(headerControls).toContain('ctaTextColor');
    const coloredHeaderHtml = renderToStaticMarkup(
      React.createElement(headerDef.renderer, {
        node: {
          id: 'hdr_colors',
          type: 'header',
          name: 'Header',
          props: { brandName: 'Color Store', headerCtaText: 'VIP Access' },
          styles: {
            actionBtnBgColor: '#1E1B4B',
            actionBtnTextColor: '#FDE68A',
            actionBtnBorderColor: '#6366F1',
            ctaBgColor: '#DC2626',
            ctaTextColor: '#FFFFFF',
            badgeBgColor: '#F59E0B',
            badgeColor: '#000000',
          } as any,
        },
        interactive: false,
      })
    );
    expect(coloredHeaderHtml).toContain('--action-btn-bg:#1E1B4B');
    expect(coloredHeaderHtml).toContain('background-color:#1E1B4B');
    expect(coloredHeaderHtml).toContain('color:#FDE68A');
    expect(coloredHeaderHtml).toContain('background-color:#DC2626');
    expect(generatedCss).toContain('var(--action-btn-bg');

    // 9. Modern frosted glass slideshow indicators render on Hero & Carousel & sync in JS
    const heroDef = COMPONENT_REGISTRY['hero'];
    const heroSlidesHtml = renderToStaticMarkup(
      React.createElement(heroDef.renderer, {
        node: {
          id: 'hero_slides',
          type: 'hero',
          name: 'Hero',
          props: {
            title: 'Spring Atelier',
            bannerImages: ['https://example.com/1.jpg', 'https://example.com/2.jpg'],
          },
          styles: {},
        },
        interactive: false,
      })
    );
    expect(heroSlidesHtml).toContain('hero-indicator-dock');
    expect(heroSlidesHtml).toContain('data-hero-counter="true"');
    expect(heroSlidesHtml).toContain('01 / 02');

    const carouselDef = COMPONENT_REGISTRY['carousel'];
    const carouselSlidesHtml = renderToStaticMarkup(
      React.createElement(carouselDef.renderer, {
        node: {
          id: 'car_slides',
          type: 'carousel',
          name: 'Carousel',
          props: { showArrows: true, showDots: true },
          styles: {},
        },
        interactive: false,
      })
    );
    expect(carouselSlidesHtml).toContain('carousel-indicator-dock');
    expect(carouselSlidesHtml).toContain('data-carousel-counter="true"');
    expect(jsOutput).toContain('[data-hero-counter]');
    expect(jsOutput).toContain('[data-carousel-counter]');

    // 10. Section/Subsection/HTML text/button/link resize & color vars + toolbar contrast protection
    const varsCss = convertStylesToCss({
      fontSize: '19px',
      buttonFontSize: '15px',
      linkFontSize: '14px',
      linkColor: '#38BDF8',
      ctaBgColor: '#7C3AED',
      ctaTextColor: '#FFFFFF',
    } as any);
    expect((varsCss as any)['--font-size']).toBe('19px');
    expect((varsCss as any)['--btn-font-size']).toBe('15px');
    expect((varsCss as any)['--link-font-size']).toBe('14px');
    expect((varsCss as any)['--link-color']).toBe('#38BDF8');
    expect((varsCss as any)['--cta-bg']).toBe('#7C3AED');

    const bsDef = COMPONENT_REGISTRY['bootstrap-element'];
    const bsHtml = renderToStaticMarkup(
      React.createElement(bsDef.renderer, {
        node: {
          id: 'bs_1',
          type: 'bootstrap-element',
          name: 'BS',
          props: { htmlMarkup: '<div><p>Body</p><a href="#">Link</a><button class="btn">Go</button></div>' },
          styles: {
            fontSize: '18px',
            linkColor: '#F59E0B',
            linkFontSize: '15px',
            ctaBgColor: '#E11D48',
            ctaTextColor: '#FFFFFF',
            buttonFontSize: '16px',
          } as any,
        },
        interactive: false,
      })
    );
    expect(bsHtml).toContain('font-size: 18px !important;');
    expect(bsHtml).toContain('font-size: 15px !important;');
    expect(bsHtml).toContain('background-color: #E11D48 !important;');
    expect(generatedCss).toContain('[style*="--btn-font-size"]');
    expect(generatedCss).toContain('[style*="--link-font-size"]');
  });

  it('floats CanvasComponentToolbar compactly above cards without covering them and propagates card styles', async () => {
    const { CanvasComponentToolbar } = await import('@/components/editor/CanvasComponentToolbar');

    const cardNode = {
      id: 'pc_compact_1',
      type: 'product-card',
      name: 'Product Card',
      props: { title: 'Silk Kurta', price: 2499, cardTextAlign: 'center' },
      styles: {
        cardBgColor: '#1E293B',
        cardColor: '#F8FAFC',
        cardPadding: '24px 32px',
        h3Size: '20px',
      },
    } as any;

    const toolbarHtml = renderToStaticMarkup(
      React.createElement(CanvasComponentToolbar, {
        node: cardNode,
        label: 'Product Card',
      })
    );
    expect(toolbarHtml).toContain('data-compact-card="true"');
    expect(toolbarHtml).toContain('bottom-[calc(100%+6px)]');
    expect(toolbarHtml).toContain('flex-nowrap');
    expect(toolbarHtml).toContain('More');

    const gridToolbarHtml = renderToStaticMarkup(
      React.createElement(CanvasComponentToolbar, {
        node: {
          id: 'pg_wide_1',
          type: 'product-grid',
          name: 'Product Grid',
          props: {},
          styles: {},
        } as any,
        label: 'Product Grid',
      })
    );
    expect(gridToolbarHtml).toContain('data-compact-card="false"');
    expect(gridToolbarHtml).toContain('sticky top-2');

    const cardDef = COMPONENT_REGISTRY['product-card'];
    const cardHtml = renderToStaticMarkup(
      React.createElement(cardDef.renderer, {
        node: cardNode,
        interactive: true,
      })
    );
    expect(cardHtml).toContain('font-size:20px');
    expect(cardHtml).toContain('padding:24px 32px');
    expect(cardHtml).toContain('background-color:#1E293B');
    expect(cardHtml).toContain('text-center');
  });

  it('supports individual H1-H6 typography, text decorations, and individual card text styles across canvas and generator CSS', async () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    const css = generateStoreCss(bp);

    const vars = convertStylesToCss({
      h1Size: '42px',
      h2Size: '30px',
      h3Size: '22px',
      h4Size: '18px',
      h5Size: '16px',
      h6Size: '14px',
      h1Color: '#F43F5E',
      h2Color: '#38BDF8',
      h3Color: '#10B981',
      h4TextDecoration: 'underline',
      textDecoration: 'underline overline',
      textDecorationStyle: 'wavy',
      textDecorationColor: '#F59E0B',
      textDecorationThickness: '2px',
      cardTitleSize: '21px',
      cardTitleColor: '#E2E8F0',
      cardTitleDecoration: 'underline',
      cardPriceSize: '19px',
      cardPriceColor: '#22C55E',
      cardPriceDecoration: 'none',
      cardSubtitleSize: '12px',
      cardSubtitleColor: '#94A3B8',
    } as any);

    expect((vars as any)['--h1-size']).toBe('42px');
    expect((vars as any)['--h4-size']).toBe('18px');
    expect((vars as any)['--h6-size']).toBe('14px');
    expect((vars as any)['--h1-color']).toBe('#F43F5E');
    expect((vars as any)['--h4-decoration']).toBe('underline');
    expect((vars as any)['--text-decoration']).toBe('underline overline');
    expect((vars as any)['--text-decoration-style']).toBe('wavy');
    expect((vars as any)['--text-decoration-color']).toBe('#F59E0B');
    expect((vars as any)['--text-decoration-thickness']).toBe('2px');
    expect((vars as any)['--card-title-size']).toBe('21px');
    expect((vars as any)['--card-price-size']).toBe('19px');
    expect((vars as any)['--card-price-color']).toBe('#22C55E');

    expect(css).toContain('[style*="--h4-size"] h4');
    expect(css).toContain('[style*="--h6-color"] h6');
    expect(css).toContain('[style*="--text-decoration"] p');
    expect(css).toContain('text-decoration-style: var(--text-decoration-style, solid) !important;');
    expect(css).toContain('[style*="--card-title-size"]');
    expect(css).toContain('[style*="--card-price-color"]');
    expect(css).toContain('[style*="--font-family"]');
    expect(css).toContain('[style*="--font-weight"]');
    expect(css).toContain('[style*="--text-align"]');

    const typoVars = convertStylesToCss({
      fontFamily: "'Space Grotesk', sans-serif",
      fontWeight: '700',
      textAlign: 'center',
    } as any);
    expect((typoVars as any)['--font-family']).toBe("'Space Grotesk', sans-serif");
    expect((typoVars as any)['--font-weight']).toBe('700');
    expect((typoVars as any)['--text-align']).toBe('center');

    const colDef = COMPONENT_REGISTRY['collection-list'];
    const colHtml = renderToStaticMarkup(
      React.createElement(colDef.renderer, {
        node: {
          id: 'col_adv_1',
          type: 'collection-list',
          name: 'Collections',
          props: {
            layout: 'bento-spotlight',
            cardShape: 'diamond-soft',
            hoverEffect: 'glow',
            cardSize: 'cinema',
            textPlacement: 'floating-pill',
            maxItems: 2,
            countLabel: 'Works',
          },
          dataBinding: { source: 'collections', limit: 12 },
          styles: {},
        } as any,
        interactive: false,
      })
    );
    expect(colHtml).toContain('data-layout="bento-spotlight"');
    expect(colHtml).toContain('data-card-shape="diamond-soft"');
    expect(colHtml).toContain('data-card-size="cinema"');
    expect(colHtml).toContain('data-text-placement="floating-pill"');
    expect(colHtml).toContain('data-max-items="2"');
    expect(colHtml).toContain('aspect-[21/9]');
    expect(colHtml).toContain('Works');

    const cardDef = COMPONENT_REGISTRY['product-card'];
    const cardHtml = renderToStaticMarkup(
      React.createElement(cardDef.renderer, {
        node: {
          id: 'pc_h2_1',
          type: 'product-card',
          name: 'Product Card',
          props: { title: 'Brass Diya', price: 999, headingTag: 'h2' },
          styles: {
            h2Color: '#38BDF8',
            h2Size: '26px',
            cardPriceColor: '#F59E0B',
            cardPriceSize: '18px',
          } as any,
        },
        interactive: true,
      })
    );
    expect(cardHtml).toContain('<h2');
    expect(cardHtml).toContain('data-card-title="true"');
    expect(cardHtml).toContain('data-card-price="true"');
    expect(cardHtml).toContain('color:#38BDF8');
    expect(cardHtml).toContain('font-size:26px');
    expect(cardHtml).toContain('color:#F59E0B');
    expect(cardHtml).toContain('font-size:18px');
  });
});
