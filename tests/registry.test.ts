import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  COMPONENT_REGISTRY,
  getComponentDefinition,
  getRegisteredComponentTypes,
  getComponentsByCategory,
} from '../components/registry';
import { ComponentRenderer } from '../components/preview/ComponentRenderer';
import { SectionRenderer } from '../components/preview/SectionRenderer';
import { PageRenderer } from '../components/preview/PageRenderer';
import { sampleStoreBlueprint } from '../lib/data/sample-blueprint';
import { ComponentNode, PageModel, Theme } from '../lib/schemas/blueprint';

describe('Phase 6: Component Registry Specifications', () => {
  const REQUIRED_25_COMPONENTS = [
    'announcement-bar',
    'header',
    'footer',
    'hero',
    'carousel',
    'image',
    'image-with-text',
    'product-grid',
    'product-card',
    'collection-list',
    'category-tile',
    'badge',
    'button',
    'rich-text',
    'testimonials',
    'newsletter',
    'contact-form',
    'faq',
    'cart-summary',
    'checkout-summary',
    'policy-block',
    'custom-html',
    'section-container',
    'grid-container',
    'column-container',
  ];

  it('should register all 25 core components in the registry', () => {
    const registeredTypes = getRegisteredComponentTypes();
    expect(registeredTypes.length).toBeGreaterThanOrEqual(25);

    for (const type of REQUIRED_25_COMPONENTS) {
      expect(registeredTypes).toContain(type);
      const def = getComponentDefinition(type);
      expect(def, `Component definition for ${type} should exist`).toBeDefined();
    }
  });

  it('should ensure each registered component specifies all required metadata', () => {
    for (const type of REQUIRED_25_COMPONENTS) {
      const def = getComponentDefinition(type)!;

      expect(def.type).toBe(type);
      expect(def.label).toBeTruthy();
      expect(def.category).toBeTruthy();
      expect(def.defaultProps).toBeDefined();
      expect(def.defaultStyles).toBeDefined();
      expect(Array.isArray(def.editableControls)).toBe(true);
      expect(Array.isArray(def.dataBindingSlots)).toBe(true);
      expect(Array.isArray(def.allowedParents)).toBe(true);
      expect(Array.isArray(def.allowedChildren)).toBe(true);
      expect(typeof def.renderer).toBe('function');
      expect(typeof def.exportTemplate).toBe('function');
    }
  });

  it('should support category filtering', () => {
    const navComponents = getComponentsByCategory('navigation');
    expect(navComponents.map((c) => c.type)).toEqual(
      expect.arrayContaining(['announcement-bar', 'header', 'footer'])
    );

    const commerceComponents = getComponentsByCategory('commerce');
    expect(commerceComponents.map((c) => c.type)).toEqual(
      expect.arrayContaining(['product-grid', 'product-card', 'badge', 'cart-summary', 'checkout-summary'])
    );
  });
});

describe('Phase 6: React Preview Renderers & Data Binding', () => {
  const sampleTheme: Theme = {
    preset: 'midnight-bazaar',
    colors: {
      primary: '#10B981',
      secondary: '#F59E0B',
      background: '#090D16',
      surface: '#0F172A',
      text: '#F8FAFC',
      muted: '#94A3B8',
      border: '#1E293B',
      accent: '#8B5CF6',
    },
    typography: {
      fontHeading: "'Cinzel', serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
      fontSizeBase: '16px',
      lineHeightBase: '1.6',
    },
    layout: {
      maxWidth: '1280px',
      borderRadius: '12px',
      spacingScale: 'comfortable',
    },
  };

  const sampleDataContext = {
    settings: {
      storeName: 'Royal Artisans of Jaipur',
      announcementMessage: '✨ Royal Dispatch: Free Insured Shipping Worldwide',
      email: 'concierge@royalartisans.in',
      phone: '+91 98765 43210',
    },
    products: [
      {
        id: 'prod_1',
        name: 'Hand-Hammered Brass Urli',
        price: 249900,
        currency: 'INR',
        images: ['https://example.com/urli.jpg'],
        category: 'Handicrafts',
      },
    ],
    inventory: [{ stockStatus: 'in_stock' }],
    logistics: [{ name: 'BlueDart Air Express', cost: 0 }],
  };

  it('should render ComponentRenderer with data-component-id and data-component-type', () => {
    const node: ComponentNode = {
      id: 'cmp_hero_test',
      type: 'hero',
      name: 'Hero',
      props: { title: 'Authentic Indian Weaves' },
      styles: {},
      children: [],
      visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    };

    const html = renderToStaticMarkup(
      React.createElement(ComponentRenderer, { node, dataContext: sampleDataContext })
    );

    expect(html).toContain('data-component-id="cmp_hero_test"');
    expect(html).toContain('data-component-type="hero"');
    expect(html).toContain('Authentic Indian Weaves');
  });

  it('should bind settings data to Announcement Bar, Header, and Footer', () => {
    // 1. Announcement Bar
    const announcementNode: ComponentNode = {
      id: 'cmp_ann_1',
      type: 'announcement-bar',
      name: 'Announcement',
      props: {},
      styles: {},
      children: [],
      visibility: {},
    };
    const annHtml = renderToStaticMarkup(
      React.createElement(ComponentRenderer, { node: announcementNode, dataContext: sampleDataContext })
    );
    expect(annHtml).toContain('Royal Dispatch: Free Insured Shipping Worldwide');

    // 2. Header
    const headerNode: ComponentNode = {
      id: 'cmp_hdr_1',
      type: 'header',
      name: 'Header',
      props: {},
      styles: {},
      children: [],
      visibility: {},
    };
    const hdrHtml = renderToStaticMarkup(
      React.createElement(ComponentRenderer, { node: headerNode, dataContext: sampleDataContext })
    );
    expect(hdrHtml).toContain('Royal Artisans of Jaipur');

    // 3. Footer
    const footerNode: ComponentNode = {
      id: 'cmp_ftr_1',
      type: 'footer',
      name: 'Footer',
      props: {},
      styles: {},
      children: [],
      visibility: {},
    };
    const ftrHtml = renderToStaticMarkup(
      React.createElement(ComponentRenderer, { node: footerNode, dataContext: sampleDataContext })
    );
    expect(ftrHtml).toContain('Royal Artisans of Jaipur');
    expect(ftrHtml).toContain('concierge@royalartisans.in');
  });

  it('should render data-bound products in Product Grid', () => {
    const gridNode: ComponentNode = {
      id: 'cmp_grid_1',
      type: 'product-grid',
      name: 'Featured Grid',
      props: { title: 'Featured Creations' },
      styles: {},
      children: [],
      visibility: {},
    };

    const html = renderToStaticMarkup(
      React.createElement(ComponentRenderer, { node: gridNode, dataContext: sampleDataContext })
    );

    expect(html).toContain('Featured Creations');
    expect(html).toContain('Hand-Hammered Brass Urli');
    expect(html).toContain('₹2,499');
  });

  it('should handle empty product list gracefully with fallback empty state', () => {
    const gridNode: ComponentNode = {
      id: 'cmp_grid_empty',
      type: 'product-grid',
      name: 'Empty Grid',
      props: { title: 'Empty Collection' },
      styles: {},
      children: [],
      visibility: {},
    };

    const emptyDataContext = { ...sampleDataContext, products: [] };
    const html = renderToStaticMarkup(
      React.createElement(ComponentRenderer, { node: gridNode, dataContext: emptyDataContext })
    );

    expect(html).toContain('No products available');
  });

  it('should handle missing image with ImagePlaceholder SVG fallback', () => {
    const imageNode: ComponentNode = {
      id: 'cmp_img_missing',
      type: 'image',
      name: 'Image without src',
      props: { alt: 'Artwork Missing' },
      styles: {},
      children: [],
      visibility: {},
    };

    const html = renderToStaticMarkup(
      React.createElement(ComponentRenderer, { node: imageNode, dataContext: sampleDataContext })
    );

    expect(html).toContain('Artwork Missing');
    expect(html).toContain('<svg'); // Placeholder SVG rendered
  });

  it('should respect SectionRenderer visibility rules and omit hidden sections', () => {
    const hiddenSection: ComponentNode = {
      id: 'sec_hidden',
      type: 'hero',
      name: 'Secret Hero',
      props: { title: 'You should not see this' },
      styles: {},
      children: [],
      visibility: { hidden: true },
    };

    const html = renderToStaticMarkup(
      React.createElement(SectionRenderer, { section: hiddenSection, dataContext: sampleDataContext })
    );

    expect(html).toBe('');
  });

  it('should inject Theme CSS variables into PageRenderer container', () => {
    const homePage = sampleStoreBlueprint.pages[0];

    const html = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: homePage,
        theme: sampleTheme,
        dataContext: sampleDataContext,
      })
    );

    expect(html).toContain('data-page-id="page_home"');
    expect(html).toContain('--color-primary:#10B981');
    expect(html).toContain('--color-background:#090D16');
    expect(html).toContain('--color-surface:#0F172A');
    expect(html).toContain('--font-heading:');
    expect(html).toContain('Cinzel');
    expect(html).toContain('data-component-id=');
  });

  it('should safely render long text without breaking layout', () => {
    const longString = 'A'.repeat(500);
    const heroNode: ComponentNode = {
      id: 'cmp_hero_long',
      type: 'hero',
      name: 'Long Text Hero',
      props: { title: longString, subtitle: longString },
      styles: {},
      children: [],
      visibility: {},
    };

    const html = renderToStaticMarkup(
      React.createElement(ComponentRenderer, { node: heroNode, dataContext: sampleDataContext })
    );

    expect(html).toContain('break-words');
    expect(html).toContain(longString);
  });

  it('should produce valid semantic HTML from exportTemplate for all 25 components', () => {
    for (const [type, def] of Object.entries(COMPONENT_REGISTRY)) {
      const mockNode: ComponentNode = {
        id: `test_${type}`,
        type,
        name: def.label,
        props: { ...def.defaultProps },
        styles: { ...def.defaultStyles },
        children: [],
        visibility: {},
      };

      const html = def.exportTemplate(mockNode);
      expect(typeof html).toBe('string');
      expect(html.length).toBeGreaterThan(0);
    }
  });
});
