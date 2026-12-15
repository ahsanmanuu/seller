import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import fs from 'fs';
import path from 'path';
import { headerDefinition } from '@/components/registry/definitions/navigation';
import { heroDefinition } from '@/components/registry/definitions/media';

describe('Builder Multi-Device Responsive Viewports (Mobile, Tablet, Desktop)', () => {
  const sampleHeaderNode = {
    id: 'test_header',
    type: 'header',
    name: 'Header',
    props: {
      logoText: 'Varanasi Weavers',
      showSearch: true,
      showCart: true,
      showWishlist: true,
      showUserAccount: true,
      signInLabel: 'Sign In',
      cartLabel: 'Cart',
      wishlistLabel: 'Wishlist',
      menuLinks: [
        { label: 'Home', href: '/' },
        { label: 'Shop', href: '/shop' },
        { label: 'Story', href: '/about' },
        { label: 'FAQ', href: '/faq' },
        { label: 'Contact', href: '/contact' },
      ],
    },
    styles: {},
    children: [],
  };

  it('1. should adapt header cleanly for simulated mobile viewport (390px)', () => {
    const html = renderToString(
      React.createElement(headerDefinition.renderer, {
        node: sampleHeaderNode,
        dataContext: {},
        activeViewport: 'mobile',
      })
    );

    // Mobile menu button is visible
    expect(html).toContain('mobile-menu-btn flex');
    // Horizontal navigation links are hidden from top bar
    expect(html).toContain('sovereign-nav-links hidden');
    // Nav items have whitespace-nowrap preventing vertical letter wrapping
    expect(html).toContain('whitespace-nowrap');
    // Top bar search is hidden from the cramped top row
    expect(html).toContain('sovereign-header-search');
    // Dedicated mobile search row is visible
    expect(html).toContain('sovereign-mobile-search-row');
    // Text labels are hidden (sr-only) to prevent overflowing out of phone
    expect(html).toContain('id="header-auth-label" class="sr-only"');
    expect(html).toContain('class="sr-only">Wishlist</span>');
    expect(html).toContain('class="sr-only">Cart</span>');
  });

  it('2. should adapt header cleanly for simulated tablet viewport (768px)', () => {
    const html = renderToString(
      React.createElement(headerDefinition.renderer, {
        node: sampleHeaderNode,
        dataContext: {},
        activeViewport: 'tablet',
      })
    );

    // Mobile menu button is visible on tablet
    expect(html).toContain('mobile-menu-btn flex');
    // Horizontal nav links are hidden to avoid squishing words letter-by-letter
    expect(html).toContain('sovereign-nav-links hidden');
    // Compact top search is displayed
    expect(html).toContain('flex w-28 sm:w-36');
    // Mobile search row below header is hidden
    expect(html).toContain('sovereign-mobile-search-row');
    // Button labels are sr-only to maintain clean luxury spacing
    expect(html).toContain('id="header-auth-label" class="sr-only"');
  });

  it('3. should adapt header cleanly for simulated laptop/desktop viewport (>=1024px)', () => {
    const html = renderToString(
      React.createElement(headerDefinition.renderer, {
        node: sampleHeaderNode,
        dataContext: {},
        activeViewport: 'desktop',
      })
    );

    // Mobile menu button is hidden on desktop
    expect(html).toContain('mobile-menu-btn hidden');
    // Primary nav links are displayed horizontally
    expect(html).toContain('sovereign-nav-links flex');
    // Full width top search is visible
    expect(html).toContain('flex w-32 md:w-40 lg:w-48');
    // Action button labels are visible inline
    expect(html).toContain('id="header-auth-label" class="inline"');
    expect(html).toContain('class="inline">Wishlist</span>');
    expect(html).toContain('class="inline">Cart</span>');
  });

  it('4. should adapt hero typography across mobile, tablet and desktop', () => {
    const heroNode = {
      id: 'test_hero',
      type: 'hero',
      name: 'Hero',
      props: {
        title: 'Generational Masterpieces',
        subtitle: 'Bespoke handcrafts curated for living elegance.',
      },
      styles: {},
      children: [],
    };

    const mobileHtml = renderToString(
      React.createElement(heroDefinition.renderer, {
        node: heroNode,
        dataContext: {},
        activeViewport: 'mobile',
      })
    );
    expect(mobileHtml).toContain('text-2xl sm:text-3xl');

    const tabletHtml = renderToString(
      React.createElement(heroDefinition.renderer, {
        node: heroNode,
        dataContext: {},
        activeViewport: 'tablet',
      })
    );
    expect(tabletHtml).toContain('text-3xl sm:text-4xl');

    const desktopHtml = renderToString(
      React.createElement(heroDefinition.renderer, {
        node: heroNode,
        dataContext: {},
        activeViewport: 'desktop',
      })
    );
    expect(desktopHtml).toContain('text-2xl sm:text-4xl md:text-5xl');
  });

  it('5. should have scoped CSS rules and container containment in globals.css and CanvasStage', () => {
    const globalsCss = fs.readFileSync(path.resolve(process.cwd(), 'app/globals.css'), 'utf-8');
    expect(globalsCss).toContain('[data-viewport="mobile"]');
    expect(globalsCss).toContain('[data-viewport="tablet"]');
    expect(globalsCss).toContain('[data-viewport="desktop"]');
    expect(globalsCss).toContain('[data-viewport="mobile"] .mobile-menu-btn');
    expect(globalsCss).toContain('[data-viewport="mobile"] .sovereign-nav-links:not(.mobile-open)');
    expect(globalsCss).toContain('[data-viewport="mobile"] .sovereign-nav-item');
    expect(globalsCss).toContain('white-space: nowrap !important');

    const canvasStageCode = fs.readFileSync(
      path.resolve(process.cwd(), 'components/editor/CanvasStage.tsx'),
      'utf-8'
    );
    expect(canvasStageCode).toContain('data-viewport={currentViewport}');
    expect(canvasStageCode).toContain('activeViewport={currentViewport}');
    expect(canvasStageCode).toContain('overflow-hidden');
  });
});

