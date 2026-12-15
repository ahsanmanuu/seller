import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBuilderStore } from '@/stores/builder-store';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { normalizeStoreBlueprint } from '@/lib/schemas/blueprint-normalizer';
import { getComponentInspectorCapabilities } from '@/lib/editor/inspector-capabilities';
import { syncHtmlOverrideWithProps } from '@/lib/schemas/html-prop-sync';
import { resolveEffectiveNode } from '@/lib/theme/inheritance';
import { handleCanvasDropEvent } from '@/lib/editor/canvas-dnd';
import { getComponentDefinition } from '@/components/registry';
import { generateStoreCss } from '@/lib/generator/css';
import { generateStoreJs } from '@/lib/generator/js';
import { generateAllHtmlPages } from '@/lib/generator/html';
import { createDataSnapshot } from '@/lib/generator/data-snapshot';
import { copyAssets } from '@/lib/generator/assets';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { DataBindingSchema } from '@/lib/schemas/blueprint';
import { resolveDataBoundNode, interpolateDataPlaceholders } from '@/lib/editor/data-binding';
import { ComponentRenderer } from '@/components/preview/ComponentRenderer';

describe('Builder & Storefront Comprehensive Fixes', () => {
  beforeEach(() => {
    const fresh = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    useBuilderStore.getState().resetBlueprint(fresh);
  });

  it('reports accurate capabilities for collections, product cards, category tiles, and HTML nodes', () => {
    const colCap = getComponentInspectorCapabilities({
      id: 'col_1',
      type: 'collection-list',
      name: 'Collections',
      props: {},
      styles: {},
    } as any);
    expect(colCap.isCardComponent).toBe(true);
    expect(colCap.hasImageFit).toBe(true);

    const tileCap = getComponentInspectorCapabilities({
      id: 'tile_1',
      type: 'category-tile',
      name: 'Category Tile',
      props: {},
      styles: {},
    } as any);
    expect(tileCap.isCardComponent).toBe(true);
    expect(tileCap.hasIconSupport).toBe(true);
    expect(tileCap.hasImageFit).toBe(true);

    const htmlCap = getComponentInspectorCapabilities({
      id: 'html_1',
      type: 'bootstrap-element',
      name: 'HTML Element',
      props: {},
      styles: {},
    } as any);
    expect(htmlCap.isHtmlComponent).toBe(true);
    expect(htmlCap.isCardComponent).toBe(false);
    expect(htmlCap.supportsHoverDynamics).toBe(false);
  });

  it('safely syncs props without $1/$2 backreference corruption and clears overrides when structured placement props change', () => {
    const synced = syncHtmlOverrideWithProps(
      {
        headline: 'Old Headline',
        htmlMarkup: '<section><h1>Old Headline</h1></section>',
        hasHtmlOverride: true,
      },
      { headline: 'Save $100 Today $& Fast' },
      'custom-promo'
    );
    expect(synced.htmlMarkup).toContain('<h1>Save $100 Today $&amp; Fast</h1>');

    const clearedCol = syncHtmlOverrideWithProps(
      {
        hasHtmlOverride: true,
        htmlMarkup: '<section>Legacy HTML</section>',
      },
      { cardAlignment: 'center', sectionAlign: 'center' },
      'collection-list'
    );
    expect(clearedCol.hasHtmlOverride).toBe(false);
    expect(clearedCol.htmlMarkup).toBeUndefined();
  });

  it('enforces locked component guards, prevents parent-into-descendant drop loss, and supports responsive styles', () => {
    const store = useBuilderStore.getState();
    const pageId = store.blueprint.pages[0].id;
    const addedSection = store.addSection(pageId, {
      id: 'sec_nested_parent',
      type: 'section-container',
      name: 'Parent Container',
      props: {},
      styles: {},
      children: [
        {
          id: 'child_row_1',
          type: 'grid-container',
          name: 'Inner Row',
          props: { gridColumns: '2' },
          styles: {},
          children: [],
        } as any,
      ],
    } as any);

    expect(addedSection.id).toBe('sec_nested_parent');

    // Prevent dropping parent into its own descendant (must not delete the subtree)
    useBuilderStore.getState().moveComponent(pageId, 'sec_nested_parent', 'child_row_1', 0);
    const afterInvalidMove = useBuilderStore
      .getState()
      .blueprint.pages[0].sections.find((s) => s.id === 'sec_nested_parent');
    expect(afterInvalidMove).toBeDefined();
    expect(afterInvalidMove?.children?.[0]?.id).toBe('child_row_1');

    // Lock parent and verify destructive edits are ignored
    useBuilderStore.getState().toggleComponentLock(pageId, 'sec_nested_parent');
    const countBeforeLockedDelete = useBuilderStore.getState().blueprint.pages[0].sections.length;
    useBuilderStore.getState().removeComponent(pageId, 'sec_nested_parent');
    expect(useBuilderStore.getState().blueprint.pages[0].sections.length).toBe(countBeforeLockedDelete);

    // Verify responsive styles update and merge per viewport
    useBuilderStore.getState().updateComponentResponsiveStyles(pageId, 'child_row_1', {
      mobile: {
        padding: '12px',
        textAlign: 'center',
      },
    });
    const updatedParent = useBuilderStore
      .getState()
      .blueprint.pages[0].sections.find((s) => s.id === 'sec_nested_parent')!;
    const child = updatedParent.children![0];
    const resolvedMobile = resolveEffectiveNode(child, useBuilderStore.getState().blueprint.pages[0], useBuilderStore.getState().blueprint.theme, 'mobile');
    const resolvedDesktop = resolveEffectiveNode(child, useBuilderStore.getState().blueprint.pages[0], useBuilderStore.getState().blueprint.theme, 'desktop');

    expect(resolvedMobile.styles.padding).toBe('12px');
    expect(resolvedMobile.styles.textAlign).toBe('center');
    expect(resolvedDesktop.styles.padding).not.toBe('12px');
  });

  it('preserves user-reordered Hero section position in normalizeStoreBlueprint', () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    const home = bp.pages[0];
    const heroIdx = home.sections.findIndex((s: any) => s.type === 'hero');
    const gridIdx = home.sections.findIndex((s: any) => s.type === 'product-grid');
    if (heroIdx >= 0 && gridIdx > heroIdx) {
      const hero = home.sections.splice(heroIdx, 1)[0];
      home.sections.splice(gridIdx, 0, hero);
      home.sectionOrder = home.sections.map((s: any) => s.id);
    }

    const normalized = normalizeStoreBlueprint(bp);
    const normHome = normalized.pages[0];
    const newHeroIdx = normHome.sections.findIndex((s: any) => s.type === 'hero');
    const newGridIdx = normHome.sections.findIndex((s: any) => s.type === 'product-grid');
    expect(newHeroIdx).toBeGreaterThan(newGridIdx);
  });

  it('supports canvas drop insertion inside nested containers and fallback sibling reorder on leaf nodes', () => {
    const page = useBuilderStore.getState().blueprint.pages[0];
    useBuilderStore.getState().addSection(page.id, {
      id: 'dnd_container_box',
      type: 'section-container',
      name: 'Container',
      props: {},
      styles: {},
      children: [
        {
          id: 'dnd_leaf_btn',
          type: 'button',
          name: 'Action Button',
          props: { text: 'Shop Now' },
          styles: {},
        } as any,
      ],
    } as any);

    const updatedPage = useBuilderStore.getState().blueprint.pages[0];
    const containerNode = updatedPage.sections.find((s) => s.id === 'dnd_container_box')!;
    const leafNode = containerNode.children![0];

    const fakeEvent = {
      dataTransfer: {
        getData: (type: string) =>
          type === 'application/sovereign-section-template'
            ? JSON.stringify({
                id: 'tmpl_badge_drop',
                type: 'badge',
                name: 'New Badge',
                category: 'Typography',
                description: 'Drop badge',
                icon: 'star',
                defaultProps: { text: 'New Badge' },
              })
            : '',
      },
      clientY: 999,
      currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 40 }) },
      preventDefault: () => {},
      stopPropagation: () => {},
    } as any;

    const ok = handleCanvasDropEvent(fakeEvent, leafNode);
    expect(ok).toBe(true);
    const containerAfterDrop = useBuilderStore
      .getState()
      .blueprint.pages[0].sections.find((s) => s.id === 'dnd_container_box')!;
    expect(containerAfterDrop.children?.length).toBe(2);
    expect(containerAfterDrop.children?.[1]?.type).toBe('badge');
  });

  it('renders collection-list placement options and emits matching product-grid data-* attrs and CSS/JS support', async () => {
    const colDef = getComponentDefinition('collection-list')!;
    const colHtml = colDef.exportTemplate({
      id: 'col_test',
      type: 'collection-list',
      name: 'Collections',
      props: {
        title: 'Curated Collections',
        sectionAlign: 'center',
        cardAlignment: 'center',
        cardTextAlign: 'center',
        collections: [
          { title: 'Festive Brass', handle: 'festive-brass', count: 12, description: 'Brassware' },
        ],
      },
      styles: { cardBgColor: '#1e293b', cardRadius: '20px' },
    } as any);
    expect(colHtml).toContain('text-center');
    expect(colHtml).toContain('items-center');
    expect(colHtml).toContain('background-color:#1e293b');

    const gridDef = getComponentDefinition('product-grid')!;
    const gridHtml = gridDef.exportTemplate({
      id: 'grid_test',
      type: 'product-grid',
      name: 'Grid',
      props: {
        cardStyle: 'glass',
        imageShape: 'portrait',
        imageHoverEffect: 'lift',
        cardPosition: 'center',
        cardTextAlign: 'center',
        badgePlacement: 'bottom-right',
        wishlistButtonPosition: 'bottom-right',
        ctaPosition: 'full-width',
        ctaText: 'Acquire',
        categoryFilter: 'Decor',
        warrantyText: '5-Yr Craft Guarantee',
        returnPolicyText: '14D Returns',
      },
      styles: { cardBgColor: '#111827' },
    } as any);
    expect(gridHtml).toContain('data-card-style="glass"');
    expect(gridHtml).toContain('data-image-shape="portrait"');
    expect(gridHtml).toContain('data-card-position="center"');
    expect(gridHtml).toContain('data-card-text-align="center"');
    expect(gridHtml).toContain('data-cta-position="full-width"');
    expect(gridHtml).toContain('data-category-filter="Decor"');
    expect(gridHtml).toContain('data-warranty-text="5-Yr Craft Guarantee"');

    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    const css = generateStoreCss(bp.theme);
    expect(css).toContain('[style*="--img-object-fit"] img');
    expect(css).toContain('[data-theme="light"] .sovereign-header:not([style*="background"])');
    expect(css).toContain('[data-theme="light"] .sovereign-footer:not([style*="background"])');
    expect(css).toContain('[data-theme="light"] .sovereign-product-card:not([style*="background"])');

    const js = generateStoreJs(bp);
    expect(() => new Function(js)).not.toThrow();
    expect(js).toContain('gds.cardStyle');
    expect(js).toContain('gds.ctaPosition');
    expect(js).toContain('gds.badgePlacement');
    expect(js).toContain('gds.wishlistPosition');
  });

  it('propagates master header/footer and emits responsive CSS rules in generated static HTML pages', async () => {
    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    const homeHeader = bp.pages[0].sections.find((s: any) => s.type === 'header');
    homeHeader.props.logoText = 'MASTER BRAND HEADER';
    homeHeader.styles = { ...(homeHeader.styles || {}), backgroundColor: '#123456' };
    homeHeader.responsiveStyles = {
      mobile: { padding: '8px', textAlign: 'center' },
    };

    const homeFooter = bp.pages[0].sections.find((s: any) => s.type === 'footer');
    homeFooter.props.brandName = 'MASTER FOOTER STUDIO';
    homeFooter.props.youtubeUrl = 'https://youtube.com/@masterstudio';

    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-chrome-resp-'));
    try {
      const snapshot = await createDataSnapshot(bp);
      await generateAllHtmlPages(tmpOut, bp, snapshot);

      const indexHtml = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
      const shopHtml = fs.readFileSync(path.join(tmpOut, 'shop.html'), 'utf8');
      const privacyHtml = fs.readFileSync(path.join(tmpOut, 'privacy.html'), 'utf8');

      expect(indexHtml).toContain('<style id="sovereign-responsive-styles">');
      expect(indexHtml).toContain('@media (max-width: 639px)');
      expect(indexHtml).toContain('padding: 8px !important;');
      expect(indexHtml).toContain('data-theme="light"');
      expect(indexHtml).toContain('<html lang="en" data-theme="light" data-bs-theme="light"');

      expect(shopHtml).toContain('MASTER BRAND HEADER');
      expect(shopHtml).toContain('#123456');
      expect(privacyHtml).toContain('MASTER BRAND HEADER');
      expect(privacyHtml).toContain('MASTER FOOTER STUDIO');
      expect(privacyHtml).toContain('https://youtube.com/@masterstudio');
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });

  it('enforces Supabase schema consistency and tenant isolation in blueprint fallback storage', async () => {
    const schemaPath = path.resolve(process.cwd(), 'scripts', 'supabase_schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    expect(schemaSql).toContain('ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS social_links');
    expect(schemaSql).not.toContain("USING (auth.uid()::text = buyer_id OR auth.uid() IS NOT NULL)");
    expect(schemaSql).not.toContain('is_approved = true');
    expect(schemaSql).toContain("upper(coalesce(status, 'APPROVED')) = 'APPROVED'");

    // Requesting a non-existent custom store should NOT return ArtisanCrafts fallback
    const isolatedRes = await blueprintStorage.load({ storeId: 'nonexistent-custom-tenant-xyz' });
    expect(isolatedRes.success).toBe(true);
    expect(isolatedRes.data?.storeId).toBe('nonexistent-custom-tenant-xyz');
    expect(isolatedRes.data?.blueprint.store.slug).toBe('nonexistent-custom-tenant-xyz');
    expect(isolatedRes.data?.blueprint.store.name).not.toBe('ArtisanCrafts');
  });

  it('keeps SSR publish renderers and registry definitions free of top-level use-client directives', () => {
    const ssrModules = [
      'components/preview/PageRenderer.tsx',
      'components/preview/SectionRenderer.tsx',
      'components/preview/ComponentRenderer.tsx',
      'components/registry/index.ts',
      'components/registry/definitions/bootstrap.tsx',
      'components/registry/definitions/commerce.tsx',
      'components/registry/definitions/navigation.tsx',
      'components/registry/definitions/engagement.tsx',
      'components/registry/definitions/layout.tsx',
      'components/registry/definitions/media.tsx',
    ];
    for (const relPath of ssrModules) {
      const src = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
      expect(src.trimStart().startsWith("'use client'") || src.trimStart().startsWith('"use client"')).toBe(false);
    }
  });

  it('preserves uploaded collection images, derives dynamic category texts, and supports full collection formatting & placement', async () => {
    const def = getComponentDefinition('collection-list');
    expect(def).toBeTruthy();

    const controlNames = (def?.editableControls || []).map((c) => c.name);
    expect(controlNames).toEqual(
      expect.arrayContaining([
        'textPlacement',
        'imageFit',
        'imagePosition',
        'overlayOpacity',
        'showHeader',
        'showExploreLink',
        'exploreLinkText',
        'exploreLinkUrl',
        'countLabel',
        'maxItems',
      ])
    );

    // 1. Dynamic category derivation when live collections are empty
    const renderedDynamic = renderToStaticMarkup(
      React.createElement(def!.renderer as any, {
        node: {
          id: 'col_dyn',
          type: 'collection-list',
          props: {
            title: 'Shop by Category',
            textPlacement: 'below-image',
            countLabel: 'Items',
            showDescription: true,
            useLiveCollections: true,
          },
          styles: { gap: '20px' },
        },
        dataContext: {
          collections: [],
          products: [
            { id: 'p1', title: 'Prayer Mat', category: 'Prayer Mats', coverImageUrl: '/uploads/test/mat.png' },
            { id: 'p2', title: 'Attar Bottle', category: 'Attar', coverImageUrl: '/uploads/test/attar.png' },
          ],
        },
      })
    );
    expect(renderedDynamic).toContain('Prayer Mats');
    expect(renderedDynamic).toContain('Explore 1 curated Prayer Mats piece');
    expect(renderedDynamic).toContain('/uploads/test/mat.png');
    expect(renderedDynamic).toContain('1 Items');

    // 2. Seller-uploaded collection image & custom text override live collection
    const renderedMerged = renderToStaticMarkup(
      React.createElement(def!.renderer as any, {
        node: {
          id: 'col_merge',
          type: 'collection-list',
          props: {
            useLiveCollections: true,
            showDescription: true,
            collections: [
              {
                id: 'col_1',
                title: 'Prayer Mats',
                description: 'Custom handwoven velvet mats',
                badgeText: 'Featured',
                imageUrl: '/uploads/islamic-store/media/custom-mat.png',
                count: 8,
              },
            ],
          },
          styles: {},
        },
        dataContext: {
          collections: [
            {
              id: 'col_1',
              title: 'Prayer Mats',
              descriptionHtml: '<p>Old description</p>',
              imageUrl: 'https://example.com/old.jpg',
              productsCount: 3,
            },
          ],
        },
      })
    );
    expect(renderedMerged).toContain('/uploads/islamic-store/media/custom-mat.png');
    expect(renderedMerged).toContain('Custom handwoven velvet mats');
    expect(renderedMerged).toContain('Featured');

    // 3. Non-Artisan tenant store never leaks template collections alongside seller collections
    const renderedTenantIsolated = renderToStaticMarkup(
      React.createElement(def!.renderer as any, {
        node: {
          id: 'col_iso',
          type: 'collection-list',
          props: {
            useLiveCollections: true,
            collections: [
              { title: 'Cast Brass & Bronze', count: 18, imageUrl: 'https://example.com/brass.jpg' },
              { title: 'Heritage Weaves & Silks', count: 24, imageUrl: 'https://example.com/silk.jpg' },
            ],
          },
          styles: {},
        },
        dataContext: {
          store: { id: 'islamic-store', slug: 'islamic-store', name: 'Islamic Store' },
          collections: [
            { id: 'c_hot', title: 'HOT Selling', imageUrl: '/uploads/islamic-store/banners/hot.jpeg', productsCount: 1 },
          ],
        },
      })
    );
    expect(renderedTenantIsolated).toContain('HOT Selling');
    expect(renderedTenantIsolated).not.toContain('Cast Brass &amp; Bronze');
    expect(renderedTenantIsolated).not.toContain('Heritage Weaves &amp; Silks');

    // 4. copyAssets copies referenced /uploads/... collection files into published outputDir
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'col-assets-'));
    const fakeUploadDir = path.join(process.cwd(), 'public', 'uploads', '__vitest_col_tmp__');
    fs.mkdirSync(fakeUploadDir, { recursive: true });
    const fakeFile = path.join(fakeUploadDir, 'cat-thumb.png');
    fs.writeFileSync(fakeFile, 'fake-png-data');
    try {
      await copyAssets(tmpRoot, null, {
        pages: [{ sections: [{ props: { collections: [{ imageUrl: '/uploads/__vitest_col_tmp__/cat-thumb.png' }] } }] }],
      });
      expect(fs.existsSync(path.join(tmpRoot, 'uploads', '__vitest_col_tmp__', 'cat-thumb.png'))).toBe(true);
    } finally {
      fs.rmSync(fakeUploadDir, { recursive: true, force: true });
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('supports HTML/Bootstrap insertion, data resource bindings, positioning styles, and custom HTML attributes', () => {
    // 1. DataBindingSchema validates expanded sources
    expect(() =>
      DataBindingSchema.parse({ source: 'collections', limit: 6, sort: 'name_asc', fallback: 'hide_component' })
    ).not.toThrow();
    expect(() =>
      DataBindingSchema.parse({ source: 'store', fallback: 'show_empty_state' })
    ).not.toThrow();

    // 2. Placeholder & resource resolution for Bootstrap/HTML and settings/logistics
    const ctx = {
      store: { name: 'Al-Noor Crafts', currency: 'INR' },
      settings: { storeName: 'Al-Noor Crafts', email: 'care@alnoor.test' },
      products: [{ id: 'p1', title: 'Silk Mat', basePrice: 1200, coverImageUrl: '/uploads/m.png' }],
      collections: [{ id: 'c1', title: 'Eid Special', productsCount: 4 }],
      logistics: [{ name: 'Express Air', freeAbove: 999 }],
    };
    const interpolated = interpolateDataPlaceholders(
      '<div>{{store.name}} - {{products.count}} items - {{product.0.title}} ({{product.0.price}})</div>',
      ctx,
      { source: 'products' }
    );
    expect(interpolated).toContain('Al-Noor Crafts - 1 items - Silk Mat');

    const { hiddenByFallback } = resolveDataBoundNode(
      {
        id: 'empty_grid',
        type: 'product-grid',
        name: 'Grid',
        props: {},
        styles: {},
        dataBinding: { source: 'products', filter: { featured: true }, fallback: 'hide_component' },
      },
      ctx
    );
    expect(hiddenByFallback).toBe(true);

    // 3. ComponentRenderer applies positioning (position, top, left, zIndex, alignSelf) & custom attributes onto bootstrap-element
    const renderedBs = renderToStaticMarkup(
      React.createElement(ComponentRenderer, {
        node: {
          id: 'bs_pos_1',
          type: 'bootstrap-element',
          name: 'Hero Badge',
          props: {
            htmlMarkup: '<div class="badge bg-primary">{{store.name}} · {{collections.count}} collections</div>',
            bootstrapClasses: 'shadow-sm',
            customCss: '.custom-bs-rule { opacity: 0.9; }',
          },
          styles: {
            position: 'sticky',
            top: '16px',
            left: '8px',
            zIndex: 55,
            alignSelf: 'center',
            paddingTop: '12px',
          } as any,
          customAttributes: {
            'data-track': 'promo-banner',
            'aria-label': 'Store Promo',
            role: 'region',
          },
          dataBinding: { source: 'store' },
          children: [],
        },
        dataContext: ctx,
      })
    );
    expect(renderedBs).toContain('position:sticky');
    expect(renderedBs).toContain('top:16px');
    expect(renderedBs).toContain('left:8px');
    expect(renderedBs).toContain('z-index:55');
    expect(renderedBs).toContain('align-self:center');
    expect(renderedBs).toContain('padding-top:12px');
    expect(renderedBs).toContain('data-track="promo-banner"');
    expect(renderedBs).toContain('aria-label="Store Promo"');
    expect(renderedBs).toContain('Al-Noor Crafts · 1 collections');
  });

  it('provides Announcement Bar customization, HTML block placement, and static-mode image placement options', () => {
    // 1. Announcement bar static content alignment, sticky barPlacement, CTA style, and icon
    const annDef = getComponentDefinition('announcement-bar');
    expect(annDef).toBeTruthy();
    const annControls = (annDef?.editableControls || []).map((c) => c.name);
    expect(annControls).toEqual(
      expect.arrayContaining(['contentAlignment', 'barPlacement', 'ctaStyle', 'showBadge', 'showCta', 'icon'])
    );
    const annHtml = renderToStaticMarkup(
      React.createElement(annDef!.renderer as any, {
        node: {
          id: 'ann_custom_1',
          type: 'announcement-bar',
          name: 'Announcement',
          props: {
            message: 'Eid Free Delivery',
            scrollMode: false,
            contentAlignment: 'between',
            barPlacement: 'sticky-top',
            ctaStyle: 'pill',
            ctaText: 'Shop',
            icon: 'local_shipping',
          },
          styles: { backgroundColor: '#111827', color: '#ffffff' },
          children: [],
        },
        dataContext: {},
      })
    );
    expect(annHtml).toContain('sticky top-0');
    expect(annHtml).toContain('justify-between');
    expect(annHtml).toContain('rounded-full');
    expect(annHtml).toContain('Eid Free Delivery');

    // 2. Single Image static-mode placement (imageAlign, imageWidth, objectPosition, objectFit, captionPosition)
    const imgDef = getComponentDefinition('image');
    expect(imgDef).toBeTruthy();
    const imgControls = (imgDef?.editableControls || []).map((c) => c.name);
    expect(imgControls).toEqual(
      expect.arrayContaining(['imageAlign', 'imageWidth', 'aspectRatio', 'objectFit', 'objectPosition', 'captionPosition'])
    );
    const imgHtml = renderToStaticMarkup(
      React.createElement(imgDef!.renderer as any, {
        node: {
          id: 'img_static_1',
          type: 'image',
          name: 'Single Image',
          props: {
            src: '/uploads/test/banner.jpg',
            alt: 'Atelier Banner',
            imageAlign: 'center',
            imageWidth: '75%',
            aspectRatio: '16/9',
            objectFit: 'contain',
            objectPosition: 'top left',
            caption: 'Craft Studio',
            captionPosition: 'overlay-bottom',
          },
          styles: {},
          children: [],
        },
        dataContext: {},
      })
    );
    expect(imgHtml).toContain('data-image-align="center"');
    expect(imgHtml).toContain('margin-left:auto');
    expect(imgHtml).toContain('margin-right:auto');
    expect(imgHtml).toContain('width:75%');
    expect(imgHtml).toContain('object-fit:contain');
    expect(imgHtml).toContain('object-position:top left');
    expect(imgHtml).toContain('Craft Studio');

    // 3. Image with Text supports top/bottom static placement & objectPosition
    const iwtDef = getComponentDefinition('image-with-text');
    expect(iwtDef).toBeTruthy();
    const iwtHtml = renderToStaticMarkup(
      React.createElement(iwtDef!.renderer as any, {
        node: {
          id: 'iwt_top_1',
          type: 'image-with-text',
          name: 'Image With Text',
          props: {
            title: 'Static Stacked Image',
            imageUrl: '/uploads/test/hero.jpg',
            imagePosition: 'top',
            imageFit: 'cover',
            imageFocalPosition: 'bottom',
          },
          styles: {},
          children: [],
        },
        dataContext: {},
      })
    );
    expect(iwtHtml).toContain('data-image-position="top"');
    expect(iwtHtml).toContain('object-position:bottom');

    // 4. Custom HTML block supports static placement controls
    const customHtmlDef = getComponentDefinition('custom-html');
    expect(customHtmlDef).toBeTruthy();
    const customCtrlNames = (customHtmlDef?.editableControls || []).map((c) => c.name);
    expect(customCtrlNames).toEqual(expect.arrayContaining(['blockAlign', 'bootstrapClasses', 'customCss', 'customJs']));
    const customRendered = renderToStaticMarkup(
      React.createElement(customHtmlDef!.renderer as any, {
        node: {
          id: 'chtml_1',
          type: 'custom-html',
          name: 'Custom HTML',
          props: { rawHtml: '<p>Hi</p>', blockAlign: 'center' },
          styles: { maxWidth: '768px' },
          children: [],
        },
        dataContext: {},
      })
    );
    expect(customRendered).toContain('margin-left:auto');
    expect(customRendered).toContain('margin-right:auto');
  });

  it('isolates multi-tenant seller sessions, context resolution, builder edits, and published storefront URLs', async () => {
    const {
      SELLER_SESSION_COOKIE,
      signSellerToken,
      verifySellerToken,
      resolveAuthenticatedSellerStoreId,
    } = await import('@/lib/auth/seller-auth');
    const { GET: getSellerContext } = await import('@/app/api/seller/context/route');
    const { GET: redirectBuilder } = await import('@/app/seller/builder/route');
    const { publishStorefront } = await import('@/lib/generator/publish');
    const { NextRequest } = await import('next/server');
    const { prisma } = await import('@/lib/prisma');

    const slugB = 'test-tenant-iso-b';
    const tokenB = signSellerToken({ email: 'sellerb@example.com', storeId: slugB });
    const verified = verifySellerToken(tokenB);
    expect(verified?.storeId).toBe(slugB);
    expect(verifySellerToken(`${tokenB}tampered`)).toBeNull();

    // Seed Store B with a custom edit and publish to verified slug URL
    const bpB = normalizeStoreBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    bpB.store = {
      ...bpB.store,
      id: `id_${slugB}`,
      slug: slugB,
      name: 'Noor Heritage Atelier',
    };
    useBuilderStore.getState().resetBlueprint(bpB);
    const homePage = useBuilderStore.getState().blueprint.pages[0];
    const heroSection = homePage.sections.find((s) => s.type === 'hero');
    expect(heroSection).toBeTruthy();

    useBuilderStore.getState().updateComponentProps(homePage.id, heroSection!.id, {
      headline: 'Exclusive Noor Heritage Craft 2026',
    });
    const editedBp = useBuilderStore.getState().blueprint;

    try {
      // Save Store B blueprint, then verify seller context with Store B cookie resolves Store B (NOT another store)
      const saveB = await blueprintStorage.save({ storeId: slugB, blueprint: editedBp });
      expect(saveB.success).toBe(true);

      const reqCookie = new NextRequest('http://localhost:3000/api/seller/context', {
        headers: { cookie: `${SELLER_SESSION_COOKIE}=${encodeURIComponent(tokenB)}` },
      });
      expect(resolveAuthenticatedSellerStoreId(reqCookie)).toBe(slugB);

      const ctxRes = await getSellerContext(reqCookie);
      const ctxJson = await ctxRes.json();
      expect(ctxJson.store.slug).toBe(slugB);
      expect(ctxJson.store.name).toBe('Noor Heritage Atelier');
      expect(ctxJson.builderUrl).toBe(`/builder?store=${slugB}`);

      // Redirect /seller/builder preserves the authenticated seller store query param
      const redirRes = await redirectBuilder(
        new NextRequest('http://localhost:3000/seller/builder', {
          headers: { cookie: `${SELLER_SESSION_COOKIE}=${encodeURIComponent(tokenB)}` },
        })
      );
      expect(redirRes.headers.get('location')).toBe(`http://localhost:3000/builder?store=${slugB}`);

      // Even if internal storeRecord.id (`id_test-tenant-iso-b`) is passed to publishStorefront,
      // canonical publish directory & URL MUST match the store slug (`test-tenant-iso-b`) and include edits!
      const pubRes = await publishStorefront({
        blueprint: editedBp,
        storeId: `id_${slugB}`,
      });
      expect(pubRes.success).toBe(true);
      expect(pubRes.storeId).toBe(slugB);
      expect(pubRes.url).toBe(`http://localhost:4100/${slugB}`);
      const publishedIndex = fs.readFileSync(path.join(process.cwd(), 'published', slugB, 'index.html'), 'utf-8');
      expect(publishedIndex).toContain('Exclusive Noor Heritage Craft 2026');
    } finally {
      // Clean up temporary tenant artifacts & DB rows
      try {
        await prisma.publishedDeployment.deleteMany({ where: { storeId: { in: [slugB, `id_${slugB}`] } } });
        await prisma.blueprintRecord.deleteMany({ where: { storeId: { in: [slugB, `id_${slugB}`] } } });
        await prisma.store.deleteMany({ where: { OR: [{ slug: slugB }, { id: `id_${slugB}` }] } });
      } catch {}
      try {
        fs.rmSync(path.join(process.cwd(), 'published', slugB), { recursive: true, force: true });
        fs.rmSync(path.join(process.cwd(), 'lib/data/fallback/blueprints', `${slugB}.json`), { force: true });
        fs.rmSync(path.join(process.cwd(), 'lib/data/fallback/blueprints', `id_${slugB}.json`), { force: true });
      } catch {}
    }
  });

  it('strips foreign Artisan presets and collections from non-Artisan ContentTab, normalizer, and section insertion', async () => {
    const { ContentTab } = await import('@/components/editor/tabs/ContentTab');
    const { SECTION_TEMPLATES, createComponentFromTemplate } = await import('@/lib/editor/section-templates');

    const colTemplate = SECTION_TEMPLATES.find((t) => t.type === 'collection-list');
    expect(colTemplate).toBeTruthy();

    // 1. Setup a non-Artisan seller store
    const nonArtisanBp = normalizeStoreBlueprint({
      ...JSON.parse(JSON.stringify(sampleStoreBlueprint)),
      store: {
        ...sampleStoreBlueprint.store,
        id: 'islamic-store',
        slug: 'islamic-store',
        name: 'Al-Noor Islamic Store',
      },
    });
    useBuilderStore.getState().resetBlueprint(nonArtisanBp);

    const colNodeFromTemplate = createComponentFromTemplate(colTemplate!);
    const added = useBuilderStore.getState().addSection(nonArtisanBp.pages[0].id, colNodeFromTemplate);
    expect(added).toBeTruthy();
    expect(added?.props?.collections).toEqual([]);
    expect(added?.props?.useLiveCollections).toBe(true);

    // 2. Even if stale Artisan placeholder cards are passed in props, ContentTab & normalizeStoreBlueprint hide/strip them
    const pollutedNode = {
      ...added!,
      props: {
        ...added!.props,
        collections: [
          { id: 'col_brass', title: 'Cast Brass & Bronze', count: 18, imageUrl: 'https://example.com/brass.jpg' },
          { id: 'col_silk', title: 'Heritage Weaves & Silks', count: 24, imageUrl: 'https://example.com/silk.jpg' },
          { id: 'col_custom_prayer', title: 'Prayer Rugs', count: 9, imageUrl: '/uploads/islamic-store/media/rug.jpg' },
        ],
      },
    };

    const htmlNonArtisan = renderToStaticMarkup(
      React.createElement(ContentTab, {
        node: pollutedNode as any,
        pageId: nonArtisanBp.pages[0].id,
        onUpdateProps: () => {},
      })
    );

    expect(htmlNonArtisan).not.toContain('Quick Add From Artisan Photo Presets');
    expect(htmlNonArtisan).not.toContain('Brass &amp; Bell Metal');
    expect(htmlNonArtisan).not.toContain('Banarasi Handloom Silk');
    expect(htmlNonArtisan).not.toContain('Royal Kundan Jewelry');
    expect(htmlNonArtisan).not.toContain('Cast Brass &amp; Bronze');
    expect(htmlNonArtisan).not.toContain('Heritage Weaves &amp; Silks');
    expect(htmlNonArtisan).toContain('Quick Add From Al-Noor Islamic Store Collections &amp; Categories');
    expect(htmlNonArtisan).toContain('Prayer Rugs');

    // 3. Normalizing polluted blueprint removes foreign Artisan template items permanently
    const cleanedBp = normalizeStoreBlueprint({
      ...nonArtisanBp,
      pages: [
        {
          ...nonArtisanBp.pages[0],
          sections: [pollutedNode as any],
        },
        ...nonArtisanBp.pages.slice(1),
      ],
    });
    const normalizedColNode = cleanedBp.pages[0].sections.find((s) => s.type === 'collection-list');
    expect((normalizedColNode?.props?.collections || []).map((c: any) => c.title)).toEqual(['Prayer Rugs']);

    // 4. Legacy ArtisanCrafts store retains its heritage Artisan presets intact
    const artisanBp = normalizeStoreBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    useBuilderStore.getState().resetBlueprint(artisanBp);
    const htmlArtisan = renderToStaticMarkup(
      React.createElement(ContentTab, {
        node: colNodeFromTemplate as any,
        pageId: artisanBp.pages[0].id,
        onUpdateProps: () => {},
      })
    );
    expect(htmlArtisan).toContain('Quick Add From Artisan Photo Presets');
    expect(htmlArtisan).toContain('Cast Brass &amp; Bronze');
  });
});
