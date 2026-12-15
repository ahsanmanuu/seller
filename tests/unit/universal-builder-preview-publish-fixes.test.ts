import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBuilderStore } from '@/stores/builder-store';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { alignAliasedContentProps, syncHtmlOverrideWithProps } from '@/lib/schemas/html-prop-sync';
import { normalizeStoreBlueprint } from '@/lib/schemas/blueprint-normalizer';
import { PageRenderer } from '@/components/preview/PageRenderer';
import { getComponentDefinition } from '@/components/registry';
import { generateStoreCss } from '@/lib/generator/css';
import { generateStoreJs } from '@/lib/generator/js';
import { generateAllHtmlPages } from '@/lib/generator/html';
import { ThemeSchema } from '@/lib/schemas/blueprint';
import { detectSurfaceTone, buildModeSwitchedColors, adaptNodeStylesForMode } from '@/lib/theme/presets';
import { wrapHtmlDocument } from '@/lib/generator/html';
import { buildTailoredBlueprint } from '@/lib/auth/seller-auth';

const LIGHT_THEME = ThemeSchema.parse({
  mode: 'light',
  colors: {
    background: '#FAF7F2',
    surface: '#FFFFFF',
    text: '#0F172A',
    primary: '#059669',
    secondary: '#D97706',
    accent: '#8B5CF6',
  },
  typography: {},
});

describe('Universal Multi-Tenant Preview URL & Component Attribute Parity', () => {
  beforeEach(() => {
    const seeded = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    seeded.store = {
      ...seeded.store,
      id: 'islamic-store',
      slug: 'islamic-store',
      name: 'Noor Islamic Heritage',
      logoUrl: '',
      faviconUrl: '',
    };
    useBuilderStore.getState().resetBlueprint(seeded);
  });

  it('1. Header, Footer, and Announcement Bar edits propagate universally across ALL pages in builder store & export HTML', async () => {
    const store = useBuilderStore.getState();
    const home = store.blueprint.pages.find((p) => p.id === 'page_home')!;
    const shop = store.blueprint.pages.find((p) => p.id === 'page_shop')!;

    const homeHeader = home.sections.find((s) => s.type === 'header')!;
    const homeFooter = home.sections.find((s) => s.type === 'footer')!;
    const homeAnn = home.sections.find((s) => s.type === 'announcement-bar')!;

    // Edit Header props + styles
    useBuilderStore.getState().updateComponentProps(home.id, homeHeader.id, {
      logoText: 'Noor Heritage Gallery',
      navLayout: 'center-nav',
      menuLinks: [
        { label: 'Home', href: '/' },
        { label: 'Calligraphy', href: '/shop' },
        { label: 'FAQ', href: '/faq' },
      ],
      headerCtaText: 'Eid Drops',
      headerCtaUrl: '/shop',
    });
    useBuilderStore.getState().updateComponentStyles(home.id, homeHeader.id, {
      backgroundColor: '#1E293B',
      linkColor: '#FDE68A',
      navHoverColor: '#34D399',
      fontSize: '15px',
      fontWeight: '700',
      textTransform: 'uppercase',
    } as any);

    // Edit Footer from SHOP page (verifying inner-page edits also propagate back to Home & all pages)
    const shopAfterHeader = useBuilderStore.getState().blueprint.pages.find((p) => p.id === shop.id)!;
    const shopHeader = shopAfterHeader.sections.find((s) => s.type === 'header')!;
    expect(shopHeader.props.logoText).toBe('Noor Heritage Gallery');
    expect((shopHeader.styles as any).linkColor).toBe('#FDE68A');
    expect(shopHeader.props.headerCtaText).toBe('Eid Drops');

    const shopFooter = shopAfterHeader.sections.find((s) => s.type === 'footer')!;
    useBuilderStore.getState().updateComponentProps(shop.id, shopFooter.id, {
      col1Heading: 'Noor Islamic Heritage',
      col1Subheading: 'Sacred geometric art & illuminated manuscripts.',
      col2Heading: 'Collections',
      col3Heading: 'Curator Desk',
      col4Heading: 'Community Notes',
      menuLinks: [
        { label: 'Catalog', href: '/shop' },
        { label: 'Calligraphy FAQ', href: '/faq' },
      ],
      showNewsletter: false,
      sectionAlign: 'center',
      copyrightText: '© 2026 Noor Islamic Heritage.',
    });
    useBuilderStore.getState().updateComponentStyles(shop.id, shopFooter.id, {
      backgroundColor: '#14532D',
      headingColor: '#FEF3C7',
      linkColor: '#A7F3D0',
      textColor: '#D1FAE5',
      borderColor: '#059669',
    } as any);

    // Edit Announcement Bar
    if (homeAnn) {
      useBuilderStore.getState().updateComponentProps(home.id, homeAnn.id, {
        message: 'Complimentary Worldwide Calligraphy Shipping',
        textSize: 'lg',
      });
    }

    const updated = useBuilderStore.getState().blueprint;
    const latestHomeFooter = updated.pages.find((p) => p.id === 'page_home')!.sections.find((s) => s.type === 'footer')!;
    expect(latestHomeFooter.props.col1Heading).toBe('Noor Islamic Heritage');
    expect(latestHomeFooter.props.brandName).toBe('Noor Islamic Heritage');
    expect(latestHomeFooter.props.col1Subheading).toBe('Sacred geometric art & illuminated manuscripts.');
    expect(latestHomeFooter.props.tagline).toBe('Sacred geometric art & illuminated manuscripts.');
    expect(latestHomeFooter.props.showNewsletter).toBe(false);
    expect((latestHomeFooter.styles as any).linkColor).toBe('#A7F3D0');

    // Verify published HTML includes synced header/footer across index.html and shop.html
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-publish-test-'));
    try {
      await generateAllHtmlPages(
        tmpDir,
        updated,
        {
          products: [],
          collections: [],
          logistics: [],
          settings: { storeId: 'islamic-store', storeName: 'Noor Islamic Heritage' } as any,
          store: updated.store as any,
        }
      );
      const indexHtml = fs.readFileSync(path.join(tmpDir, 'index.html'), 'utf-8');
      const shopHtml = fs.readFileSync(path.join(tmpDir, 'shop.html'), 'utf-8');
      expect(indexHtml).toContain('Noor Heritage Gallery');
      expect(indexHtml).toContain('Eid Drops');
      expect(indexHtml).toContain('sovereign-mobile-drawer');
      expect(indexHtml).toContain('Sacred geometric art &amp; illuminated manuscripts.');
      expect(indexHtml).toContain('Calligraphy FAQ');
      expect(indexHtml).toContain('Complimentary Worldwide Calligraphy Shipping');
      expect(indexHtml).not.toContain('Subscribe to Newsletter');
      expect(shopHtml).toContain('Noor Heritage Gallery');
      expect(shopHtml).toContain('Sacred geometric art &amp; illuminated manuscripts.');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('2. Reconciles aliased Footer, Hero, and Grid/Collection attributes symmetrically without legacy shadowing', () => {
    const footerSynced = alignAliasedContentProps(
      { tagline: 'Old legacy tagline', col1Subheading: 'Old legacy tagline', brandName: 'OldBrand' },
      { col1Subheading: 'New Artisan Mission', col1Heading: 'Noor Atelier' }
    );
    expect(footerSynced.col1Subheading).toBe('New Artisan Mission');
    expect(footerSynced.tagline).toBe('New Artisan Mission');
    expect(footerSynced.col1Heading).toBe('Noor Atelier');
    expect(footerSynced.brandName).toBe('Noor Atelier');

    const gridSynced = alignAliasedContentProps(
      { cardPosition: 'stretch', cardAlignment: 'left' },
      { cardAlignment: 'center' }
    );
    expect(gridSynced.cardAlignment).toBe('center');
    expect(gridSynced.cardPosition).toBe('center');

    // Editing carousel slides or announcement textSize clears stale HTML overrides cleanly
    const carouselCleared = syncHtmlOverrideWithProps(
      { hasHtmlOverride: true, htmlMarkup: '<div>Old Hero</div>', autoPlay: true },
      { autoPlayInterval: 7000 },
      'carousel'
    );
    expect(carouselCleared.hasHtmlOverride).toBe(false);
    expect(carouselCleared.htmlMarkup).toBeUndefined();

    const annCleared = syncHtmlOverrideWithProps(
      { hasHtmlOverride: true, htmlMarkup: '<div>Old Ann</div>' },
      { textSize: 'xl' },
      'announcement-bar'
    );
    expect(annCleared.hasHtmlOverride).toBe(false);
    expect(annCleared.htmlMarkup).toBeUndefined();
  });

  it('3. Carousel renders all slides & honors interval/dotsStyle/colors in React SSR + JS runtime', () => {
    const def = getComponentDefinition('carousel')!;
    const html = renderToStaticMarkup(
      React.createElement(def.renderer as any, {
        node: {
          id: 'car_1',
          type: 'carousel',
          name: 'Carousel',
          props: {
            autoPlay: true,
            autoPlayInterval: 7000,
            dotsStyle: 'numbers',
            arrowsShape: 'rounded-full',
            transitionEffect: 'fade',
            slides: [
              { title: 'Slide One', subtitle: 'Desc One', imageUrl: 'https://example.com/1.jpg', ctaText: 'Explore One' },
              { title: 'Slide Two', subtitle: 'Desc Two', imageUrl: 'https://example.com/2.jpg', ctaText: 'Explore Two' },
            ],
          },
          styles: {
            backgroundColor: '#1E1B4B',
            headingColor: '#FEF08A',
            ctaBgColor: '#F59E0B',
            ctaTextColor: '#111827',
            accentColor: '#EC4899',
          },
        },
      })
    );
    expect(html).toContain('data-autoplay-interval="7000"');
    expect(html).toContain('data-dots-style="numbers"');
    expect(html).toContain('Slide One');
    expect(html).toContain('Slide Two');
    expect((html.match(/class="carousel-slide /g) || []).length).toBe(2);
    expect((html.match(/data-dot-index="/g) || []).length).toBe(2);

    const js = generateStoreJs({ id: 'islamic-store', slug: 'islamic-store', name: 'Noor Islamic Heritage' });
    expect(js).toContain("c.getAttribute('data-autoplay-interval')");
    expect(js).toContain("c.getAttribute('data-dots-style')");
    expect(js).toContain("cardStyleOpt === 'artisanal'");
    expect(js).toContain("cardStyleOpt === 'neo-brutalist'");
    expect(js).toContain("imageShapeOpt === 'arched'");
    expect(js).toContain("buttonStyleOpt === 'gradient'");
    expect(js).toContain("getAttribute('data-seller-custom') === 'true'");
  });

  it('4. Product Grid, Product Card, Collection List & Layout subsections preserve custom edits and never get crushed by Light Mode CSS', () => {
    const gridDef = getComponentDefinition('product-grid')!;
    const gridHtml = renderToStaticMarkup(
      React.createElement(gridDef.renderer as any, {
        node: {
          id: 'grid_1',
          type: 'product-grid',
          name: 'Grid',
          props: {
            cardStyle: 'artisanal',
            imageShape: 'arched',
            buttonStyle: 'gradient',
            buttonShape: 'rounded-2xl',
            cardAlignment: 'center',
            ctaText: 'Acquire Piece',
            showMrpStrikeThrough: false,
          },
          styles: {
            ctaBgColor: '#E11D48',
            ctaTextColor: '#FFFFFF',
            cardBgColor: '#1C1917',
          },
        },
        dataContext: {
          products: [{ id: 'p1', name: 'Brass Astrolabe', basePrice: 2400, category: 'Instruments', images: ['https://example.com/a.jpg'] }],
        },
      })
    );
    expect(gridHtml).toContain('data-card-style="artisanal"');
    expect(gridHtml).toContain('data-image-shape="arched"');
    expect(gridHtml).toContain('data-button-style="gradient"');
    expect(gridHtml).toContain('data-card-position="center"');
    expect(gridHtml).toContain('justify-items-center');
    expect(gridHtml).toContain('Acquire Piece');

    // Direct edits to standalone Product Card are not shadowed by slot 0 sample product
    const cardDef = getComponentDefinition('product-card')!;
    const cardHtml = renderToStaticMarkup(
      React.createElement(cardDef.renderer as any, {
        node: {
          id: 'card_1',
          type: 'product-card',
          name: 'Card',
          props: {
            productId: 'sample_prod_1',
            name: 'Custom Engraved Qalam',
            price: 3500,
            imageUrl: 'https://example.com/qalam.jpg',
          },
          styles: {},
        },
        dataContext: {
          products: [{ id: 'p_other', name: 'Wrong Sample Product', basePrice: 999 }],
        },
      })
    );
    expect(cardHtml).toContain('Custom Engraved Qalam');
    expect(cardHtml).not.toContain('Wrong Sample Product');

    // Light Theme CSS never clobbers custom CTA colors or hero custom overlay colors
    const lightCss = generateStoreCss(LIGHT_THEME);
    expect(lightCss).toContain('.btn-primary:not([style*="background"])');
    expect(lightCss).toContain('.hero-overlay-title:not([style*="color"])');
    expect(lightCss).toContain('.sovereign-card:not(.sovereign-overlay-card)');
    expect(lightCss).toContain('.sovereign-footer:not([data-align="center"]):not([data-align="right"])');

    // Section container renders both children and subsections
    const secDef = getComponentDefinition('section-container')!;
    const secHtml = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: {
          id: 'p_sub',
          name: 'Test',
          path: '/test',
          title: 'Test',
          seo: { title: 'Test', description: 'Test' },
          layout: 'default',
          sections: [
            {
              id: 'sec_parent',
              type: 'section-container',
              name: 'Parent Section',
              props: { title: 'Outer Heading', headingTag: 'h1' },
              styles: {},
              children: [{ id: 'c1', type: 'rich-text', name: 'Child', props: { content: '<p>From Children</p>' }, styles: {} }],
              subsections: [{ id: 's1', type: 'rich-text', name: 'Sub', props: { content: '<p>From Subsections</p>' }, styles: {} }],
            },
          ],
        },
        theme: LIGHT_THEME,
      })
    );
    expect(secDef).toBeDefined();
    expect(secHtml).toContain('From Children');
    expect(secHtml).toContain('From Subsections');
  });

  it('5. Collection List marks seller-customized cards and preserves tenant isolation through normalizeStoreBlueprint', () => {
    const colDef = getComponentDefinition('collection-list')!;
    const colHtml = renderToStaticMarkup(
      React.createElement(colDef.renderer as any, {
        node: {
          id: 'col_1',
          type: 'collection-list',
          name: 'Collections',
          props: {
            useLiveCollections: true,
            cardShape: 'arched',
            cardSize: 'large',
            collections: [
              { id: 'c_isl', title: 'Calligraphy', imageUrl: '/uploads/my-custom-cover.jpg', description: 'Seller Custom Desc', count: 5 },
            ],
          },
          styles: {},
        },
        dataContext: {
          store: { slug: 'islamic-store', name: 'Noor Islamic Heritage' },
          collections: [
            { id: 'c_isl', title: 'Calligraphy', handle: 'calligraphy', imageUrl: 'https://example.com/old.jpg', description: 'Old Desc', count: 5 },
          ],
        },
      })
    );
    expect(colHtml).toContain('data-seller-custom="true"');
    expect(colHtml).toContain('/uploads/my-custom-cover.jpg');
    expect(colHtml).toContain('Seller Custom Desc');
    expect(colHtml).toContain('sovereign-overlay-card');

    const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    bp.store.slug = 'islamic-store';
    bp.store.name = 'Noor Islamic Heritage';
    const normalized = normalizeStoreBlueprint(bp);
    expect(normalized.store.slug).toBe('islamic-store');
  });

  it('6. Published & future product cards never collapse into a single 260px column, preserve custom dark/light colors, and resolve all image formats', () => {
    const gridDef = getComponentDefinition('product-grid')!;
    const ssrHtml = renderToStaticMarkup(
      React.createElement(gridDef.renderer as any, {
        node: {
          id: 'grid_layout_test',
          type: 'product-grid',
          name: 'Grid',
          props: { columns: 4, columnsMobile: 2, cardStyle: 'bordered' },
          styles: { cardBgColor: '#14337b', headingColor: '#c53030' },
        },
        dataContext: {
          products: [{ id: 'p_img', title: 'Solar Lamp', basePrice: 799, category: 'Lighting', images: '["uploads/islamic-store/products/lamp.jpg"]' }],
        },
      })
    );
    expect(ssrHtml).toContain('sovereign-product-grid-section');
    expect(ssrHtml).toContain('/uploads/islamic-store/products/lamp.jpg');
    expect(ssrHtml).not.toMatch(/<section[^>]*class="(?:[^"]*\s)?product-grid(?:\s|")/);

    const tplHtml = gridDef.exportTemplate!({
      id: 'grid_tpl',
      type: 'product-grid',
      name: 'Grid',
      props: { columns: 3, columnsMobile: 2 },
      styles: {},
    });
    expect(tplHtml).toContain('sovereign-product-grid-section');
    expect(tplHtml).toContain('data-component-type="product-grid"');
    expect(tplHtml).not.toMatch(/<section[^>]*class="(?:[^"]*\s)?product-grid(?:\s|")/);

    const darkCss = generateStoreCss({
      colors: {
        primary: '#10B981',
        secondary: '#F59E0B',
        background: '#090D16',
        surface: '#0F172A',
        text: '#F8FAFC',
        muted: '#94A3B8',
        border: '#1E293B',
      },
      typography: { headingFont: 'Cinzel', bodyFont: 'Plus Jakarta Sans', scale: 1 },
      layout: { borderRadius: '12px', containerWidth: '1280px' },
    } as any);
    expect(darkCss).toContain('.product-grid:not(section):not([data-section-type="product-grid"]):not([data-component-type="product-grid"])');
    expect(darkCss).toContain('.sovereign-products-grid');
    expect(darkCss).toContain('.sovereign-products-grid > *');
    expect(darkCss).toContain('[data-theme="dark"] .sovereign-product-card h3:not([style*="color"])');
    expect(darkCss).toContain('section[style*="--hover-scale"] .sovereign-product-card:hover');

    const js = generateStoreJs({ id: 'islamic-store', slug: 'islamic-store', name: 'Noor Islamic Heritage' });
    expect(js).toContain("const name = prod.title || prod.name || 'Artisan Craft'");
    expect(js).toContain("if (s.startsWith('uploads/')) s = '/' + s");
    expect(js).toContain("rawImgs.startsWith('[')");
  });

  it('7. Preserves footer, section, font & heading colors and surface-tone contrast across Light & Dark themes in Builder, Preview & Published stores', () => {
    expect(detectSurfaceTone('#090D16')).toBe('dark');
    expect(detectSurfaceTone('#01050e')).toBe('dark');
    expect(detectSurfaceTone('#e7ebf3')).toBe('light');
    expect(detectSurfaceTone('transparent')).toBeNull();

    // Switching mode adapts stock footer/section colors while keeping genuinely custom brand colors untouched
    const switchedToLight = buildModeSwitchedColors(
      { background: '#090D16', surface: '#0F172A', text: '#F8FAFC', muted: '#94A3B8', border: '#1E293B', headingColor: '#FFFFFF', h2Color: '#F8FAFC' },
      'light'
    );
    expect(switchedToLight.background).toBe('#FAF7F2');
    expect(switchedToLight.text).toBe('#0F172A');
    expect(switchedToLight.headingColor).toBe('#0F172A');
    expect(switchedToLight.h2Color).toBe('#0F172A');

    const adaptedStockFooter = adaptNodeStylesForMode({ backgroundColor: '#090D16', borderColor: '#1E293B' }, 'footer', 'light', switchedToLight);
    expect(adaptedStockFooter?.backgroundColor).toBe('#FFFFFF');

    const preservedCustomFooter = adaptNodeStylesForMode({ backgroundColor: '#55564d', headingColor: '#ed0707' }, 'footer', 'light', switchedToLight);
    expect(preservedCustomFooter?.backgroundColor).toBe('#55564d');
    expect(preservedCustomFooter?.headingColor).toBe('#ed0707');

    // Footer emits data-surface-tone & custom CSS variables cleanly
    const footerDef = getComponentDefinition('footer')!;
    const darkFooterHtml = renderToStaticMarkup(
      React.createElement(footerDef.renderer as any, {
        node: {
          id: 'foot_dark_1',
          type: 'footer',
          name: 'Footer',
          props: { brandName: 'Noor Store' },
          styles: { backgroundColor: '#01050e', headingColor: '#ed0707', footerLinkColor: '#ebeff4' },
        },
      })
    );
    expect(darkFooterHtml).toContain('data-surface-tone="dark"');
    expect(darkFooterHtml).toContain('--footer-link-color:#ebeff4');
    const tplFooter = footerDef.exportTemplate!({ id: 'f_tpl', type: 'footer', name: 'Footer', props: {}, styles: {} });
    expect(tplFooter).toContain('var(--heading-color');
    expect(tplFooter).toContain('var(--color-surface');

    // Hero without banner does not hardcode white inline text that disappears in Light mode
    const heroDef = getComponentDefinition('hero')!;
    const noBannerHero = renderToStaticMarkup(
      React.createElement(heroDef.renderer as any, {
        node: { id: 'h_nobanner', type: 'hero', name: 'Hero', props: { title: 'Clean Hero', subtitle: 'Readable in light mode', imageUrl: '' }, styles: {} },
      })
    );
    expect(noBannerHero).not.toContain('style="color:#FFFFFF');

    // Generated CSS guards custom colors in both light & dark modes and protects dark/light surface tones
    const ivoryTheme = ThemeSchema.parse({
      mode: 'light',
      colors: { background: '#FAF7F2', surface: '#FFFFFF', text: '#0F172A', primary: '#059669', secondary: '#D97706', accent: '#7C3AED', headingColor: '#1C1917', h2Color: '#D97706' },
      typography: {},
    });
    const lightCss = generateStoreCss(ivoryTheme);
    expect(lightCss).toContain('--color-background: #FAF7F2 !important;');
    expect(lightCss).toContain('[data-theme="dark"] .sovereign-footer:not([style*="background"])');
    expect(lightCss).toContain('[data-theme="light"] .text-slate-300:not([style*="color"]):not([style*="--text-color"])');
    expect(lightCss).toContain('[style*="--h2-color"] h2:not([style*="color"])');
    expect(lightCss).toContain('[data-surface-tone="dark"] .footer-heading');
    expect(lightCss).toContain('[data-surface-tone="light"] h2:not([style*="color"])');

    const wrapped = wrapHtmlDocument({
      title: 'Test Light Store',
      description: 'Test Light Store description',
      bodyHtml: '<main>Body</main>',
      theme: ivoryTheme,
      storeName: 'Noor Store',
      storeSlug: 'noor-store',
    });
    expect(wrapped).toContain('--heading-color: #1C1917;');
    expect(wrapped).toContain('--h2-color: #D97706;');

    const js = generateStoreJs({ id: 'noor-store', slug: 'noor-store', name: 'Noor Store' });
    expect(js).toContain('function syncSurfaceContrastTones()');

    // Registration tailored blueprint pairs dark mode strictly with dark colors (no #F8FAFC light leakage)
    const regBp = buildTailoredBlueprint({
      storeId: 'test_reg_store',
      slug: 'test-reg-store',
      name: 'Test Reg Store',
      email: 'owner@test.com',
      phone: '+91 9876543210',
      themeId: 'royal-jaipur',
      categoryLabel: 'Handicrafts',
      catalogMode: 'clean_blank',
    });
    expect(regBp.theme.mode).toBe('dark');
    expect(regBp.theme.colors.background).toBe('#090D16');
    expect(regBp.theme.colors.text).toBe('#F8FAFC');
  });
});
