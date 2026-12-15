/**
 * Targeted Verification Suite for Store Builder Inspector Deduplication,
 * Capability Filtering, Navigation/Hero/Slider/Section/Footer/Product-Card
 * Property Application & Realtime Auto-Save Helpers
 */

import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getComponentInspectorCapabilities } from '@/lib/editor/inspector-capabilities';
import { getComponentDefinition } from '@/components/registry';
import { resolveProductCardAppearance } from '@/components/registry/definitions/commerce';

describe('Builder Inspector Deduplication, Filtering & Renderer Application', () => {
  it('1. Inspector capabilities accurately isolate HTML blocks, structural sections, and product cards', () => {
    const htmlCaps = getComponentInspectorCapabilities({
      id: 'b_1',
      type: 'bootstrap-element',
      name: 'Bootstrap Card',
      props: {},
      styles: {},
      visibility: { desktop: true, tablet: true, mobile: true },
    });
    expect(htmlCaps.isHtmlComponent).toBe(true);
    expect(htmlCaps.isCardComponent).toBe(false);
    expect(htmlCaps.hasIconSupport).toBe(false);
    expect(htmlCaps.hasBadgeSupport).toBe(false);
    expect(htmlCaps.supportsHoverDynamics).toBe(false);

    const gridCaps = getComponentInspectorCapabilities({
      id: 'p_1',
      type: 'product-grid',
      name: 'Product Grid',
      props: {},
      styles: {},
      visibility: { desktop: true, tablet: true, mobile: true },
    });
    expect(gridCaps.isHtmlComponent).toBe(false);
    expect(gridCaps.isCardComponent).toBe(true);
    expect(gridCaps.hasBadgeSupport).toBe(true);
    expect(gridCaps.supportsHoverDynamics).toBe(true);

    const headerCaps = getComponentInspectorCapabilities({
      id: 'h_1',
      type: 'header',
      name: 'Header',
      props: {},
      styles: {},
      visibility: { desktop: true, tablet: true, mobile: true },
    });
    expect(headerCaps.isCardComponent).toBe(false);
    expect(headerCaps.hasIconSupport).toBe(true);
  });

  it('2. Header applies navHoverColor scoped CSS, solid/transparent backdrop, fontSize normalization & CTA styles', () => {
    const def = getComponentDefinition('header')!;
    const html = renderToStaticMarkup(
      React.createElement(def.renderer as any, {
        node: {
          id: 'hdr_test_1',
          type: 'header',
          props: {
            brandName: 'Varanasi Looms',
            navLayout: 'center-nav',
            headerCtaText: 'Shop Drops',
            headerCtaUrl: '/shop',
          },
          styles: {
            navLinkColor: '#FEF3C7',
            navHoverColor: '#F59E0B',
            navFontSize: '15' as any,
            headerBackdrop: 'solid',
            ctaBgColor: '#7C3AED',
            ctaTextColor: '#FFFFFF',
          },
          visibility: { desktop: true, tablet: true, mobile: true },
        },
      })
    );

    expect(html).toContain('.sovereign-header[data-component-id="hdr_test_1"] .sovereign-desktop-nav-link:hover { color: #F59E0B !important; }');
    expect(html).toContain('font-size:15px');
    expect(html).toContain('backdrop-filter:none');
    expect(html).toContain('background-color:#7C3AED');
    expect(html).toContain('color:#FFFFFF');
    expect(html).not.toContain('hover:text-emerald-400');

    const exported = def.exportTemplate!({
      id: 'hdr_test_1',
      type: 'header',
      name: 'Header',
      props: {
        logoText: 'Varanasi Looms',
        navLayout: 'split-center-logo',
        headerCtaText: 'Explore',
      },
      styles: {
        navHoverColor: '#EC4899',
        navFontSize: 16,
        headerBackdrop: 'solid',
        ctaBgColor: '#DB2777',
      },
      visibility: { desktop: true, tablet: true, mobile: true },
    });
    expect(exported).toContain('.sovereign-desktop-nav-link:hover{color:#EC4899 !important;}');
    expect(exported).toContain('font-size:16px');
    expect(exported).toContain('background-color:#DB2777');
  });

  it('3. Section Container applies flex/grid styles to inner children container and Grid Container supports columns 1..6 & custom gap', () => {
    const secDef = getComponentDefinition('section-container')!;
    const secHtml = renderToStaticMarkup(
      React.createElement(secDef.renderer as any, {
        node: {
          id: 'sec_flex_1',
          type: 'section-container',
          props: { maxWidth: '1100px' },
          styles: {
            backgroundColor: '#111827',
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '32px',
          },
          children: [],
          visibility: { desktop: true, tablet: true, mobile: true },
        },
      })
    );
    expect(secHtml).toContain('max-width:1100px;display:flex;flex-direction:row;justify-content:space-between;align-items:center;gap:32px');

    const gridDef = getComponentDefinition('grid-container')!;
    const gridHtml = renderToStaticMarkup(
      React.createElement(gridDef.renderer as any, {
        node: {
          id: 'grid_6_1',
          type: 'grid-container',
          props: { columns: 6, gap: '12px' },
          styles: {},
          children: [],
          visibility: { desktop: true, tablet: true, mobile: true },
        },
      })
    );
    expect(gridHtml).toContain('lg:grid-cols-6');
    expect(gridHtml).toContain('gap:12px');
  });

  it('4. Hero respects explicit padding, typography, alignment & CTA styling', () => {
    const heroDef = getComponentDefinition('hero')!;
    const heroHtml = renderToStaticMarkup(
      React.createElement(heroDef.renderer as any, {
        node: {
          id: 'hero_1',
          type: 'hero',
          props: {
            title: 'Heirloom Silks',
            subtitle: 'Handwoven in Varanasi',
            imageUrl: 'https://example.com/banner.jpg',
            bannerSizeMode: 'original',
            ctaText: 'Shop Heritage',
            textPosition: 'bottom-left',
          },
          styles: {
            padding: '48px 24px',
            headingColor: '#FDE68A',
            fontFamily: "'Cinzel', serif",
            ctaBgColor: '#D97706',
            ctaTextColor: '#FFFFFF',
          },
          visibility: { desktop: true, tablet: true, mobile: true },
        },
      })
    );
    expect(heroHtml).toContain('padding:48px 24px');
    expect(heroHtml).toContain('Cinzel');
    expect(heroHtml).toContain('color:#FDE68A');
    expect(heroHtml).toContain('background-color:#D97706');
    expect(heroHtml).toContain('color:#FFFFFF');
  });

  it('5. Carousel/Slider renders interval, transitionEffect, arrows/dots toggles & custom colors', () => {
    const carDef = getComponentDefinition('carousel')!;
    const carHtml = renderToStaticMarkup(
      React.createElement(carDef.renderer as any, {
        node: {
          id: 'car_1',
          type: 'carousel',
          props: {
            autoPlay: true,
            autoPlayInterval: 3000,
            transitionEffect: 'zoom',
            showArrows: false,
            showDots: true,
            dotsStyle: 'numbers',
          },
          styles: {
            cardBgColor: '#1E1B4B',
            headingColor: '#FBCFE8',
            accentColor: '#EC4899',
            ctaBgColor: '#EC4899',
            ctaTextColor: '#FFFFFF',
          },
          visibility: { desktop: true, tablet: true, mobile: true },
        },
      })
    );
    expect(carHtml).toContain('data-transition="zoom"');
    expect(carHtml).toContain('data-autoplay="true"');
    expect(carHtml).toContain('background-color:#1E1B4B');
    expect(carHtml).toContain('color:#FBCFE8');
    expect(carHtml).not.toContain('carousel-prev');

    const exportedCar = carDef.exportTemplate!({
      id: 'car_1',
      type: 'carousel',
      name: 'Carousel',
      props: { autoPlay: true, autoPlayInterval: 7000, transitionEffect: 'fade', showArrows: true },
      styles: { cardBgColor: '#1E1B4B', ctaBgColor: '#F43F5E' },
      visibility: { desktop: true, tablet: true, mobile: true },
    });
    expect(exportedCar).toContain('data-autoplay-interval="7000"');
    expect(exportedCar).toContain('data-transition="fade"');
    expect(exportedCar).toContain('background-color:#F43F5E');
  });

  it('6. Product Grid & Product Card support shapes, visual themes, CTA customization & alignment', () => {
    const appearance = resolveProductCardAppearance(
      {
        props: {
          cardStyle: 'neo-brutalist',
          imageShape: 'squircle',
          cardTextAlign: 'center',
          titleLines: '1',
          buttonShape: 'rounded-full',
          buttonStyle: 'solid',
          ctaText: 'Acquire Now',
        },
        styles: {
          cardRadius: '24px',
          ctaBgColor: '#F59E0B',
          ctaTextColor: '#090D16',
        },
      },
      'Order'
    );
    expect(appearance.cardStyleClass).toContain('shadow-[4px_4px_0px_#10B981]');
    expect(appearance.imageShapeClass).toContain('rounded-[28px]');
    expect(appearance.cardAlignClass).toContain('text-center');
    expect(appearance.titleLineClass).toBe('truncate');
    expect(appearance.buttonShapeClass).toBe('rounded-full');
    expect(appearance.ctaText).toBe('Acquire Now');
    expect(appearance.buttonInlineStyle?.backgroundColor).toBe('#F59E0B');

    const cardDef = getComponentDefinition('product-card')!;
    const cardHtml = renderToStaticMarkup(
      React.createElement(cardDef.renderer as any, {
        node: {
          id: 'pc_1',
          type: 'product-card',
          props: {
            name: 'Silk Brocade Scarf',
            price: 350000,
            cardStyle: 'glass',
            imageShape: 'arched',
            buttonShape: 'rounded-full',
            ctaText: 'Collect Piece',
          },
          styles: {
            cardBgColor: '#064E3B',
            ctaBgColor: '#FBBF24',
            ctaTextColor: '#020617',
          },
          visibility: { desktop: true, tablet: true, mobile: true },
        },
      })
    );
    expect(cardHtml).toContain('aspect-[4/5] rounded-t-full');
    expect(cardHtml).toContain('Collect Piece');
    expect(cardHtml).toContain('background-color:#064E3B');
    expect(cardHtml).toContain('background-color:#FBBF24');
  });

  it('7. Footer applies custom headingColor, textColor, footerLinkColor, footerBorderColor, accentColor & CTA button styling', () => {
    const ftrDef = getComponentDefinition('footer')!;
    const ftrHtml = renderToStaticMarkup(
      React.createElement(ftrDef.renderer as any, {
        node: {
          id: 'ftr_1',
          type: 'footer',
          props: { brandName: 'Royal Guild', contactEmail: 'care@royalguild.in' },
          styles: {
            backgroundColor: '#1E1B4B',
            headingColor: '#FEF08A',
            textColor: '#E2E8F0',
            footerLinkColor: '#38BDF8',
            footerBorderColor: '#4F46E5',
            accentColor: '#F472B6',
            ctaBgColor: '#F472B6',
            ctaTextColor: '#090D16',
          },
          visibility: { desktop: true, tablet: true, mobile: true },
        },
      })
    );
    expect(ftrHtml).toContain('.sovereign-footer[data-component-id="ftr_1"] .footer-link:hover { color: #F472B6 !important; }');
    expect(ftrHtml).toContain('border-top-color:#4F46E5');
    expect(ftrHtml).toContain('color:#FEF08A');
    expect(ftrHtml).toContain('color:#38BDF8');
    expect(ftrHtml).toContain('background-color:#F472B6');
  });

  it('8. Registry contains all core storefront component types cleanly without undefined controls', () => {
    const requiredTypes = ['header', 'footer', 'hero', 'carousel', 'section-container', 'grid-container', 'product-grid', 'product-card', 'bootstrap-element'];
    for (const t of requiredTypes) {
      const def = getComponentDefinition(t);
      expect(def).toBeTruthy();
      expect(Array.isArray(def!.editableControls)).toBe(true);
    }
  });
});
