import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { generateStoreCss } from '@/lib/generator/css';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import {
  headerDefinition,
  announcementBarDefinition,
  footerDefinition,
} from '@/components/registry/definitions/navigation';
import {
  productGridDefinition,
  productCardDefinition,
  cartSummaryDefinition,
  checkoutSummaryDefinition,
} from '@/components/registry/definitions/commerce';
import {
  heroDefinition,
  carouselDefinition,
} from '@/components/registry/definitions/media';
import {
  storeMapDefinition,
  contactFormDefinition,
} from '@/components/registry/definitions/engagement';
import {
  columnContainerDefinition,
  gridContainerDefinition,
} from '@/components/registry/definitions/layout';

describe('Mobile Responsiveness & Viewport Resilience', () => {
  describe('1. Global CSS Stylesheet Mobile Breakpoints (<640px)', () => {
    const css = generateStoreCss(sampleStoreBlueprint.theme);

    it('enforces overflow-x: hidden and full width boundary on html and body', () => {
      expect(css).toContain('@media (max-width: 639px)');
      expect(css).toContain('overflow-x: hidden !important');
      expect(css).toContain('max-width: 100vw !important');
    });

    it('clamps containers and overrides padding for small screens', () => {
      expect(css).toContain('.container {');
      expect(css).toContain('padding-left: 16px !important');
      expect(css).toContain('padding-right: 16px !important');
      expect(css).toContain('max-width: 100% !important');
    });

    it('clamps header, footer, and hero headline sizes for mobile viewports', () => {
      expect(css).toContain('.sovereign-header {');
      expect(css).toContain('padding: 12px 16px !important');
      expect(css).toContain('.sovereign-footer {');
      expect(css).toContain('padding: 32px 16px !important');
      expect(css).toContain('font-size: 1.75rem !important');
    });

    it('resets media elements, tables, and form inputs from overflowing', () => {
      expect(css).toContain('img, video, svg, canvas, iframe {');
      expect(css).toContain('max-width: 100% !important');
      expect(css).toContain('table {');
      expect(css).toContain('overflow-x: auto !important');
      expect(css).toContain('input, select, textarea {');
      expect(css).toContain('box-sizing: border-box !important');
    });

    it('positions mobile navigation dropdown securely without published theme switcher', () => {
      expect(css).toContain('.sovereign-nav-links.mobile-open {');
      expect(css).not.toContain('.theme-toggle-fixed {');
    });
  });

  describe('2. Navigation Components Mobile Adaptation', () => {
    it('renders announcement bar with text wrapping and responsive padding', () => {
      const Renderer = announcementBarDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'ann_1',
            type: 'announcement-bar',
            name: 'Bar',
            props: { message: 'Festive discounts available for all artisan lovers across the country!' },
            styles: {},
            children: [],
          },
          dataContext: {},
        })
      );

      expect(html).toContain('flex-wrap');
      expect(html).toContain('px-3 sm:px-4');
      expect(html).toContain('max-w-[240px] sm:max-w-2xl');
    });

    it('renders header with mobile toggle button, truncated brand, and responsive padding', () => {
      const Renderer = headerDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'hdr_1',
            type: 'header',
            name: 'Header',
            props: { logoText: 'Royal Brass Heritage of India Workshop & Guild' },
            styles: {},
            children: [],
          },
          dataContext: {},
        })
      );

      expect(html).toContain('mobile-menu-btn');
      expect(html).toContain('truncate');
      expect(html).toContain('max-w-[140px] sm:max-w-xs');
      expect(html).toContain('px-3 sm:px-6');
    });

    it('renders footer with responsive grid and column wrapping', () => {
      const Renderer = footerDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'ftr_1',
            type: 'footer',
            name: 'Footer',
            props: { brandName: 'ArtisanCrafts' },
            styles: {},
            children: [],
          },
          dataContext: {},
        })
      );

      expect(html).toContain('grid-cols-1 sm:grid-cols-2 md:grid-cols-4');
      expect(html).toContain('px-4 sm:px-6');
      expect(html).toContain('flex-col sm:flex-row');
    });
  });

  describe('3. Commerce Components Mobile Adaptation', () => {
    it('renders product grid with 1-column mobile stack and responsive padding', () => {
      const Renderer = productGridDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'grid_1',
            type: 'product-grid',
            name: 'Products',
            props: { title: 'Featured Creations', columns: 4 },
            styles: {},
            children: [],
          },
          dataContext: {
            products: [
              {
                id: 'p1',
                name: 'Handcrafted Mayur Diya with Intricate Bells',
                price: 149900,
                category: 'Brassware',
              },
            ],
          },
        })
      );

      expect(html).toContain('py-10 px-4 sm:py-16 sm:px-6');
      expect(html).toContain('grid-cols-1 sm:grid-cols-2');
      expect(html).toContain('line-clamp-2 break-words');
    });

    it('renders product card with fluid full width containment', () => {
      const Renderer = productCardDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'card_1',
            type: 'product-card',
            name: 'Card',
            props: { name: 'Brass Urli', price: 299900 },
            styles: {},
            children: [],
          },
          dataContext: {},
        })
      );

      expect(html).toContain('w-full max-w-sm');
    });

    it('renders cart summary with stacked items and full-width checkout action on mobile', () => {
      const Renderer = cartSummaryDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'cart_1',
            type: 'cart-summary',
            name: 'Cart',
            props: { title: 'Shopping Cart' },
            styles: {},
            children: [],
          },
          dataContext: {},
        })
      );

      expect(html).toContain('p-3 sm:p-6 overflow-x-hidden');
      expect(html).toContain('flex-col sm:flex-row');
      expect(html).toContain('truncate max-w-[200px] sm:max-w-md');
    });

    it('renders checkout summary with flex-wrap payment tabs and responsive modal', () => {
      const Renderer = checkoutSummaryDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'chk_1',
            type: 'checkout-summary',
            name: 'Checkout',
            props: {},
            styles: {},
            children: [],
          },
          dataContext: {},
        })
      );

      expect(html).toContain('overflow-x-hidden');
      expect(html).toContain('flex flex-wrap gap-2');
      expect(html).toContain('max-w-[calc(100vw-32px)]');
    });
  });

  describe('4. Media & Engagement Components Mobile Adaptation', () => {
    it('renders hero with scaled heading clamp and full-width CTA', () => {
      const Renderer = heroDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'hero_1',
            type: 'hero',
            name: 'Hero',
            props: { title: 'Generational Craftsmanship for Living Royalty' },
            styles: {},
            children: [],
          },
          dataContext: {},
        })
      );

      expect(html).toContain('py-12 px-4 sm:py-20 sm:px-6');
      expect(html).toContain('text-2xl sm:text-4xl md:text-5xl');
      expect(html).toContain('w-full sm:w-auto');
    });

    it('renders carousel with compact mobile padding and scalable image height', () => {
      const Renderer = carouselDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'car_1',
            type: 'carousel',
            name: 'Carousel',
            props: {},
            styles: {},
            children: [],
          },
          dataContext: {},
        })
      );

      expect(html).toContain('p-4 sm:p-8');
      expect(html).toContain('h-48 sm:h-64');
    });

    it('renders store map with vertically stacked layout on mobile', () => {
      const Renderer = storeMapDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'map_1',
            type: 'store-map',
            name: 'Map',
            props: {},
            styles: {},
            children: [],
          },
          dataContext: {},
        })
      );

      expect(html).toContain('py-10 px-4 sm:py-16 sm:px-6');
      expect(html).toContain('grid-cols-1 lg:grid-cols-12');
      expect(html).toContain('min-h-[300px] sm:min-h-[360px]');
    });

    it('renders contact form with compact mobile padding and fluid inputs', () => {
      const Renderer = contactFormDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'contact_1',
            type: 'contact-form',
            name: 'Contact',
            props: {},
            styles: {},
            children: [],
          },
          dataContext: {},
        })
      );

      expect(html).toContain('p-4 sm:p-8');
      expect(html).toContain('overflow-hidden');
    });

    it('wraps column-container direction:row into flex-col sm:flex-row on mobile', () => {
      const Renderer = columnContainerDefinition.renderer;
      const html = renderToString(
        React.createElement(Renderer, {
          node: {
            id: 'col_1',
            type: 'column-container',
            name: 'Row Stack',
            props: { direction: 'row' },
            styles: {},
            children: [],
          },
          dataContext: {},
        })
      );

      expect(html).toContain('flex-col sm:flex-row flex-wrap');
    });
  });
});

