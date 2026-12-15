import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBuilderStore } from '../stores/builder-store';
import { useEditorStore } from '../stores/editor-store';
import { sampleStoreBlueprint } from '../lib/data/sample-blueprint';
import { PageSettingsTab } from '../components/editor/tabs/PageSettingsTab';
import { ThemeSettingsTab } from '../components/editor/tabs/ThemeSettingsTab';
import { AnatomyDefaultsTab } from '../components/editor/tabs/AnatomyDefaultsTab';
import { RightSidePanel } from '../components/editor/RightSidePanel';
import { PageRenderer } from '../components/preview/PageRenderer';
import { resolveEffectiveStyles, generateThemeCssVariables } from '../lib/theme/inheritance';
import { ComponentNode } from '../lib/schemas/blueprint';

describe('Phase 9: Page Settings, Global Theme Settings & Inheritance Logic', () => {
  beforeEach(() => {
    useBuilderStore.getState().resetBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    useBuilderStore.getState().selectComponent(null);
    useEditorStore.getState().setResponsiveMode('desktop');
    useEditorStore.getState().setSidePanelTab('page');
  });

  // ==============================================================================
  // 1. PANEL RENDERING TESTS
  // ==============================================================================

  it('should render PageSettingsTab with all required identity, layout, background, and SEO fields', () => {
    const page = useBuilderStore.getState().blueprint.pages[0];
    const html = renderToStaticMarkup(
      React.createElement(PageSettingsTab, {
        page,
        onUpdatePage: () => {},
      })
    );

    expect(html).toContain('Page Display Name');
    expect(html).toContain('Route URL Path');
    expect(html).toContain('Browser Tab Title');
    expect(html).toContain('Layout Type');
    expect(html).toContain('Container Max Width');
    expect(html).toContain('Page Background Color');
    expect(html).toContain('Page Background Image URL');
    expect(html).toContain('Section Order');
    expect(html).toContain('Page Component Anatomy Overrides');
    expect(html).toContain('Search Engine Optimization (SEO)');
    expect(html).toContain('SEO Meta Title');
    expect(html).toContain('Meta Description');
    expect(html).toContain('SEO Share Image (og:image)');
  });

  it('should render ThemeSettingsTab with full brand palette, typography, layout, radii, and shadows', () => {
    const theme = useBuilderStore.getState().blueprint.theme;
    const html = renderToStaticMarkup(
      React.createElement(ThemeSettingsTab, {
        theme,
        onUpdateTheme: () => {},
      })
    );

    expect(html).toContain('Global Brand Palette');
    expect(html).toContain('Primary Brand Color');
    expect(html).toContain('Secondary Brand Color');
    expect(html).toContain('Accent Color');
    expect(html).toContain('Success Color');
    expect(html).toContain('Warning Color');
    expect(html).toContain('Danger Color');
    expect(html).toContain('Global Typography');
    expect(html).toContain('Heading Font');
    expect(html).toContain('Body Font');
    expect(html).toContain('Base Font Size');
    expect(html).toContain('Typographic Scale');
    expect(html).toContain('Global Layout &amp; Spacing');
    expect(html).toContain('Section Padding');
    expect(html).toContain('Container Padding');
    expect(html).toContain('Grid Gap');
    expect(html).toContain('Global Radii (Curvature)');
    expect(html).toContain('Button Radius');
    expect(html).toContain('Card Radius');
    expect(html).toContain('Badge Radius');
    expect(html).toContain('Image Radius');
    expect(html).toContain('Global Elevation &amp; Shadows');
    expect(html).toContain('Card Shadow');
    expect(html).toContain('Button Shadow');
  });

  it('should render AnatomyDefaultsTab with header, footer, product card, button, and badge defaults', () => {
    const theme = useBuilderStore.getState().blueprint.theme;
    const html = renderToStaticMarkup(
      React.createElement(AnatomyDefaultsTab, {
        theme,
        onUpdateTheme: () => {},
      })
    );

    expect(html).toContain('Component Anatomy Defaults');
    expect(html).toContain('Header Anatomy');
    expect(html).toContain('Sticky on Scroll');
    expect(html).toContain('Footer Anatomy');
    expect(html).toContain('Product Card Anatomy');
    expect(html).toContain('Button &amp; Badge Anatomy');
    expect(html).toContain('Section Spacing &amp; Container');
  });

  it('should switch between Page Settings, Global Theme, and Anatomy in RightSidePanel when no component is selected', () => {
    // 1. Page tab
    useEditorStore.getState().setSidePanelTab('page');
    let html = renderToStaticMarkup(React.createElement(RightSidePanel));
    expect(html).toContain('Page Display Name');

    // 2. Theme tab
    useEditorStore.getState().setSidePanelTab('theme');
    html = renderToStaticMarkup(React.createElement(RightSidePanel));
    expect(html).toContain('Global Brand Palette');

    // 3. Anatomy tab
    useEditorStore.getState().setSidePanelTab('anatomy');
    html = renderToStaticMarkup(React.createElement(RightSidePanel));
    expect(html).toContain('Component Anatomy Defaults');
  });

  // ==============================================================================
  // 2. CROSS-VERIFICATION SUITE
  // ==============================================================================

  it('Cross-verification: should change global primary color and observe CSS variable update for buttons/badges', () => {
    useBuilderStore.getState().updateTheme({
      colors: {
        ...useBuilderStore.getState().blueprint.theme.colors,
        primary: '#3B82F6', // Royal Sapphire
      },
    });

    const theme = useBuilderStore.getState().blueprint.theme;
    expect(theme.colors.primary).toBe('#3B82F6');

    const cssVars = generateThemeCssVariables(theme);
    expect((cssVars as any)['--color-primary']).toBe('#3B82F6');

    // PageRenderer uses the variable
    const page = useBuilderStore.getState().blueprint.pages[0];
    const html = renderToStaticMarkup(React.createElement(PageRenderer, { page, theme }));
    expect(html).toContain('--color-primary:#3B82F6');
  });

  it('Cross-verification: should change page background and observe only selected page updates', () => {
    // Change home page background to deep emerald obsidian
    useBuilderStore.getState().updatePageSettings('page_home', {
      backgroundColor: '#052E16',
    });

    const homePage = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home');
    const shopPage = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_shop');
    const theme = useBuilderStore.getState().blueprint.theme;

    expect(homePage?.backgroundColor).toBe('#052E16');
    expect(shopPage?.backgroundColor).toBeUndefined(); // Remains default global background

    // Render home page
    const homeHtml = renderToStaticMarkup(React.createElement(PageRenderer, { page: homePage!, theme }));
    expect(homeHtml).toContain('background-color:#052E16');

    // Render shop page
    const shopHtml = renderToStaticMarkup(React.createElement(PageRenderer, { page: shopPage!, theme }));
    expect(shopHtml).toContain(`var(--color-background, ${theme.colors.background})`);
    expect(shopHtml).not.toContain('background-color:#052E16');
  });

  it('Cross-verification: should change product card radius globally and observe all product cards update', () => {
    useBuilderStore.getState().updateTheme({
      layout: {
        ...useBuilderStore.getState().blueprint.theme.layout,
        cardRadius: '24px',
      },
    });

    const theme = useBuilderStore.getState().blueprint.theme;
    expect(theme.layout?.cardRadius).toBe('24px');

    const cssVars = generateThemeCssVariables(theme);
    expect((cssVars as any)['--radius-card']).toBe('24px');

    // Render page containing product cards
    const page = useBuilderStore.getState().blueprint.pages[0];
    const html = renderToStaticMarkup(React.createElement(PageRenderer, { page, theme }));
    expect(html).toContain('--radius-card:24px');
  });

  it('Cross-verification: should override one component radius and verify component-level override takes precedence', () => {
    const page = useBuilderStore.getState().blueprint.pages[0];
    const theme = useBuilderStore.getState().blueprint.theme;

    // Set global button radius to 8px
    useBuilderStore.getState().updateTheme({
      layout: { ...theme.layout, buttonRadius: '8px' },
    });

    const currentTheme = useBuilderStore.getState().blueprint.theme;

    // 1. Component with NO override (inherits global 8px)
    const inheritedButton: ComponentNode = {
      id: 'btn_default',
      type: 'button',
      name: 'Default Button',
      props: { label: 'Default' },
      styles: {}, // no borderRadius override
    };

    const resolvedDefault = resolveEffectiveStyles(inheritedButton, page, currentTheme);
    expect(resolvedDefault.borderRadius).toBe('8px');

    // 2. Component WITH override (beats global)
    const overriddenButton: ComponentNode = {
      id: 'btn_pill',
      type: 'button',
      name: 'Pill Button',
      props: { label: 'Pill' },
      styles: { borderRadius: '9999px' }, // component-level override
    };

    const resolvedOverride = resolveEffectiveStyles(overriddenButton, page, currentTheme);
    expect(resolvedOverride.borderRadius).toBe('9999px');
  });

  it('Cross-verification: should respect 3-tier inheritance order (Component > Page > Global)', () => {
    const theme = useBuilderStore.getState().blueprint.theme;
    theme.layout = { ...theme.layout, cardRadius: '12px' };

    // Page has override for product-card to 20px
    const page = useBuilderStore.getState().blueprint.pages[0];
    page.defaultComponentAnatomy = {
      'product-card': { borderRadius: '20px' },
    };

    // Case A: Component has no styles -> gets page-level 20px
    const nodeA: ComponentNode = {
      id: 'card_a',
      type: 'product-card',
      name: 'Card A',
      props: {},
      styles: {},
    };
    const resolvedA = resolveEffectiveStyles(nodeA, page, theme);
    expect(resolvedA.borderRadius).toBe('20px');

    // Case B: Component has override -> gets component-level 4px (beats page 20px and global 12px)
    const nodeB: ComponentNode = {
      id: 'card_b',
      type: 'product-card',
      name: 'Card B',
      props: {},
      styles: { borderRadius: '4px' },
    };
    const resolvedB = resolveEffectiveStyles(nodeB, page, theme);
    expect(resolvedB.borderRadius).toBe('4px');

    // Case C: New page without page-level override -> gets global 12px
    const blankPage: typeof page = { ...page, defaultComponentAnatomy: {} };
    const resolvedC = resolveEffectiveStyles(nodeA, blankPage, theme);
    expect(resolvedC.borderRadius).toBe('12px');
  });

  it('Cross-verification: should save and isolate SEO fields correctly on PageModel', () => {
    useBuilderStore.getState().updatePageSettings('page_home', {
      seo: {
        title: 'ArtisanCrafts | Handcrafted Indian Royalty Online',
        description: 'Shop certified GI-tagged brassware, Banarasi silks, and generational art.',
        ogImage: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=1200',
        canonical: 'https://artisancrafts.in/',
      },
    });

    const homePage = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home');
    expect(homePage?.seo.title).toBe('ArtisanCrafts | Handcrafted Indian Royalty Online');
    expect(homePage?.seo.description).toContain('Shop certified GI-tagged');
    expect(homePage?.seo.ogImage).toContain('images.unsplash.com');
    expect(homePage?.seo.canonical).toBe('https://artisancrafts.in/');

    // Ensure shop page SEO remains untouched
    const shopPage = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_shop');
    expect(shopPage?.seo.title).not.toBe('ArtisanCrafts | Handcrafted Indian Royalty Online');
  });

  it('Cross-verification: should update layout type and container max-width on page', () => {
    useBuilderStore.getState().updatePageSettings('page_home', {
      layout: 'contained',
      containerWidth: '1024px',
    });

    const page = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home');
    expect(page?.layout).toBe('contained');
    expect(page?.containerWidth).toBe('1024px');

    const theme = useBuilderStore.getState().blueprint.theme;
    const cssVars = generateThemeCssVariables(theme, page);
    expect((cssVars as any)['--max-width']).toBe('1024px');
  });

  it('Cross-verification: should update typographic scale and spacing variables in theme', () => {
    useBuilderStore.getState().updateTheme({
      typography: {
        ...useBuilderStore.getState().blueprint.theme.typography,
        fontScale: '1.333',
        fontSizeBase: '18px',
      },
      layout: {
        ...useBuilderStore.getState().blueprint.theme.layout,
        sectionPadding: '96px 32px',
        gridGap: '32px',
      },
    });

    const theme = useBuilderStore.getState().blueprint.theme;
    expect(theme.typography.fontScale).toBe('1.333');
    expect(theme.typography.fontSizeBase).toBe('18px');
    expect(theme.layout?.sectionPadding).toBe('96px 32px');
    expect(theme.layout?.gridGap).toBe('32px');

    const cssVars = generateThemeCssVariables(theme);
    expect((cssVars as any)['--font-scale']).toBe('1.333');
    expect((cssVars as any)['--font-size-base']).toBe('18px');
    expect((cssVars as any)['--spacing-section']).toBe('96px 32px');
    expect((cssVars as any)['--spacing-gap']).toBe('32px');
  });
});
