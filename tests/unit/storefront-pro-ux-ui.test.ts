import { describe, expect, it } from 'vitest';
import { announcementBarDefinition, headerDefinition, footerDefinition } from '@/components/registry/definitions/navigation';
import { heroDefinition, customHtmlDefinition, richTextDefinition } from '@/components/registry/definitions/media';
import { testimonialsDefinition, contactFormDefinition, faqDefinition, newsletterDefinition, buttonDefinition } from '@/components/registry/definitions/engagement';
import { productGridDefinition, productCardDefinition, collectionListDefinition, badgeDefinition } from '@/components/registry/definitions/commerce';
import { bootstrapElementDefinition } from '@/components/registry/definitions/bootstrap';
import { generateStoreCss } from '@/lib/generator/css';
import { generateStoreJs } from '@/lib/generator/js';
import { syncHtmlOverrideWithProps } from '@/lib/schemas/html-prop-sync';

function makeNode(type: string, props: Record<string, any> = {}, styles: Record<string, any> = {}) {
  return {
    id: `node_${type}_test`,
    type,
    name: type,
    props,
    styles,
    children: [],
  } as any;
}

describe('Storefront Pro UX/UI & Builder Mappings', () => {
  it('announcement bar exportTemplate renders rotator, closable dismiss, 4x marquee, and Builder controls', () => {
    const controls = announcementBarDefinition.editableControls.map((c) => c.name);
    expect(controls).toContain('dismissPersistence');
    expect(controls).toContain('fontSize');
    const synced = syncHtmlOverrideWithProps(
      { text: 'Hi', hasHtmlOverride: true, htmlMarkup: '<div>old</div>' },
      { dismissPersistence: 'persistent' },
      'announcement-bar'
    );
    expect(synced.hasHtmlOverride).toBe(false);

    const html = announcementBarDefinition.exportTemplate!(
      makeNode('announcement-bar', {
        text: 'Free Insured Shipping Above ₹1,999',
        displayMode: 'rotator',
        messages: ['First Drop Live', 'Free Gift Wrapping'],
        closable: true,
        dismissPersistence: 'persistent',
        fontSize: '13px',
      })
    );
    expect(html).toContain('data-announcement-rotator="true"');
    expect(html).toContain('data-dismiss-persistence="persistent"');
    expect(html).toContain('data-announcement-dismiss="true"');

    const marqueeHtml = announcementBarDefinition.exportTemplate!(
      makeNode('announcement-bar', { text: 'Festive Sale', displayMode: 'marquee' })
    );
    expect(marqueeHtml.match(/Festive Sale/g)?.length).toBeGreaterThanOrEqual(4);

    const staticMediaHtml = announcementBarDefinition.exportTemplate!(
      makeNode('announcement-bar', {
        text: 'Free Insured Shipping',
        displayMode: 'marquee',
        imageUrl: 'https://cdn.example.com/logo.png',
        imagePosition: 'right',
        icon: 'campaign',
        iconPosition: 'left',
        pinMediaStatic: true,
        imageWidth: '120px',
        imageHeight: '40px',
      })
    );
    expect(staticMediaHtml).toContain('data-ann-static-media="left"');
    expect(staticMediaHtml).toContain('data-ann-static-media="right"');
    expect(staticMediaHtml).toContain('max-width:160px;max-height:44px');
    const trackPart = (staticMediaHtml.split('sovereign-ticker-track')[1] || '').split('</div>')[0] || '';
    expect(trackPart).not.toContain('https://cdn.example.com/logo.png');
  });

  it('header exposes navActiveColor & navActiveStyle controls, CSS uses overflow-x: clip, and JS search omits white inline override', () => {
    const controls = headerDefinition.editableControls.map((c) => c.name);
    expect(controls).toContain('navActiveColor');
    expect(controls).toContain('navActiveStyle');

    const headerHtml = headerDefinition.exportTemplate!(
      makeNode('header', { storeName: 'Test Store' }, { navActiveStyle: 'pill', navActiveColor: '#10B981' })
    );
    expect(headerHtml).toContain('data-nav-active-style="pill"');
    expect(headerHtml).toContain('cart-badge');

    const css = generateStoreCss({ mode: 'light', colors: { primary: '#10B981' } } as any);
    expect(css).toContain('overflow-x: clip');
    expect(css).toContain('.search-result-title');
    expect(css).toContain('[data-theme="light"] .sovereign-header-search input::placeholder');
    expect(css).toContain('[data-theme="light"] #sovereign-auth-modal [class*="from-slate-9"]');
    expect(css).toContain('[data-theme="dark"] #sovereign-auth-modal input::placeholder');
    expect(css).toContain('[data-theme="light"] .sovereign-overlay-card h3:not([style*="color"])');
    expect(css).toContain('[data-theme="light"] .sovereign-overlay-card .sovereign-badge-tag:not([style*="color"])');
    expect(css).toContain('padding-bottom: 60px');
    expect(css).toContain('body:not(:has(.sovereign-footer))');
    expect(css).toContain('.sovereign-desktop-nav-link.nav-link-active');
    expect(css).toContain('width: min(380px, calc(100vw - 24px))');

    const js = generateStoreJs({ store: { name: 'Test Store', slug: 'test-store' } });
    expect(js).toContain('role="option"');
    expect(js).toContain('ArrowDown');
    expect(js).toContain('data-dismiss-persistence');
    expect(js).toContain('btn-quick-view');
    expect(js).toContain('sovereign-quickview-modal');
  });

  it('hero adds protective .hero-scrim, testimonials & faq & contact-form export interactive pro markup', () => {
    const heroHtml = heroDefinition.exportTemplate!(
      makeNode('hero', {
        title: 'Summer Drop',
        subtitle: 'Crafted in small batches',
        ctaText: 'Shop Now',
        ctaLink: 'shop.html',
        imageUrl: 'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?w=1200',
      })
    );
    expect(heroHtml).toContain('hero-scrim');
    expect(heroHtml).toContain('sovereign-hero-title');

    const tControls = testimonialsDefinition.editableControls.map((c) => c.name);
    expect(tControls).toContain('layout');
    expect(tControls).toContain('columns');
    expect(tControls).toContain('showRatings');
    expect(tControls).toContain('showAvatars');
    const tHtml = testimonialsDefinition.exportTemplate!(
      makeNode('testimonials', { heading: 'Reviews', showRatings: true, showAvatars: true })
    );
    expect(tHtml).toContain('★');

    const contactHtml = contactFormDefinition.exportTemplate!(
      makeNode('contact-form', { title: 'Write to Us', showPhone: true, submitLabel: 'Send' })
    );
    expect(contactHtml).toContain('id="contact-form-section"');
    expect(contactHtml).toContain('<form');
    expect(contactHtml).toContain('type="email"');

    const faqHtml = faqDefinition.exportTemplate!(
      makeNode('faq', { title: 'FAQ', exclusiveAccordion: true, items: [{ question: 'Shipping?', answer: '3-5 business days.' }] })
    );
    expect(faqHtml).toContain('<details');
    expect(faqHtml).toContain('name="faq-node_faq_test"');
    expect(faqHtml).toContain('faq-item');
    expect(faqHtml).toContain('faq-question');
    expect(faqHtml).toContain('faq-answer');

    const newsHtml = newsletterDefinition.exportTemplate!(
      makeNode('newsletter', { title: 'Join VIP List', buttonText: 'Subscribe' })
    );
    expect(newsHtml).toContain('newsletter-form');
  });

  it('collection & product cards expose Quick View, imageFit, cardStyle, hoverEffect, and clean default clutter', () => {
    const pgControls = productGridDefinition.editableControls.map((c) => c.name);
    expect(pgControls).toContain('showQuickView');
    expect(pgControls).toContain('showDiscountBadge');
    expect(pgControls).toContain('imageFit');
    const syncedGrid = syncHtmlOverrideWithProps(
      { hasHtmlOverride: true, htmlMarkup: '<div>old</div>' },
      { showQuickView: false, imageFit: 'contain' },
      'product-grid'
    );
    expect(syncedGrid.hasHtmlOverride).toBe(false);

    expect(productGridDefinition.defaultProps.showCodBadge).toBe(false);
    expect(productGridDefinition.defaultProps.showDeliveryTime).toBe(false);

    const colControls = collectionListDefinition.editableControls.map((c) => c.name);
    expect(colControls).toContain('cardStyle');
    expect(colControls).toContain('hoverEffect');
    expect(colControls).toContain('showCta');
    expect(colControls).toContain('ctaText');

    const colHtml = collectionListDefinition.exportTemplate!(
      makeNode('collection-list', { cardStyle: 'glass', cardSize: 'square', textPlacement: 'below-image', ctaText: 'Browse' })
    );
    expect(colHtml).toContain('aspect-square');
    expect(colHtml).toContain('Browse');

    const pCardHtml = productCardDefinition.exportTemplate!(
      makeNode('product-card', { productTitle: 'Brass Lamp', name: 'Brass Lamp', price: 249900, comparePrice: 2999, category: 'Decor', imageFit: 'contain' })
    );
    expect(pCardHtml).toContain('object-contain');
    expect(pCardHtml).toContain('Brass Lamp');
  });

  it('footer supports SVG social icons, showPaymentBadges, newsletterLayout, and footerLayout', () => {
    const fControls = footerDefinition.editableControls.map((c) => c.name);
    expect(fControls).toContain('showPaymentBadges');
    expect(fControls).toContain('newsletterLayout');
    expect(fControls).toContain('footerLayout');
    const syncedFooter = syncHtmlOverrideWithProps(
      { hasHtmlOverride: true, htmlMarkup: '<div>old</div>' },
      { newsletterLayout: 'inline', footerLayout: '3-col' },
      'footer'
    );
    expect(syncedFooter.hasHtmlOverride).toBe(false);

    const fHtml = footerDefinition.exportTemplate!(
      makeNode('footer', {
        brandName: 'Test Store',
        showSocialLinks: true,
        instagramUrl: 'https://instagram.com/test',
        showPaymentBadges: true,
        newsletterLayout: 'inline',
        footerLayout: '3-col',
      })
    );
    expect(fHtml).toContain('<svg');
    expect(fHtml).toContain('sovereign-payment-badges');
    expect(fHtml).toContain('UPI');
    expect(fHtml).toContain('data-footer-layout="3-col"');
  });

  it('integrates native <dialog>, Popover API, <details name>, @starting-style, view-transition-name, IntersectionObserver, and price slider', () => {
    const css = generateStoreCss({ mode: 'dark', colors: { primary: '#10B981' } } as any);
    expect(css).toContain('@starting-style');
    expect(css).toContain('allow-discrete');
    expect(css).toContain('view-transition-name');
    expect(css).toContain('@keyframes shimmer');
    expect(css).toContain('[data-animate]');
    expect(css).toContain('--ease-out-expo');

    const js = generateStoreJs({ store: { name: 'Modern Store', slug: 'modern-store' } });
    expect(js).toContain('showModal');
    expect(js).toContain('showPopover');
    expect(js).toContain('IntersectionObserver');
    expect(js).toContain('data-price-range');
    expect(js).toContain('data-hover-src');
    expect(js).toContain('cart-free-shipping-progress');

    const heroVideoHtml = heroDefinition.exportTemplate!(
      makeNode('hero', { title: 'Motion Hero', videoUrl: 'https://cdn.example.com/hero.mp4' })
    );
    expect(heroVideoHtml).toContain('<video autoplay loop muted playsinline');
    expect(heroVideoHtml).toContain('data-animate="fade-up"');

    const heroImgHtml = heroDefinition.exportTemplate!(
      makeNode('hero', { title: 'Hero Image', imageUrl: 'https://cdn.example.com/hero.webp' })
    );
    expect(heroImgHtml).toContain('fetchpriority="high"');

    const gridHtml = productGridDefinition.exportTemplate!(
      makeNode('product-grid', { showPriceFilter: true, hoverImageSwap: true, enableScrollReveal: true })
    );
    expect(gridHtml).toContain('data-price-range');
    expect(gridHtml).toContain('<output data-price-output');
    expect(gridHtml).toContain('data-hover-image-swap="true"');
  });

  it('supports header dropdown, side menu drawer, and pop menu formatting/positioning/sizing/coloring/animation controls', () => {
    const hControls = headerDefinition.editableControls.map((c) => c.name);
    for (const key of [
      'dropdownAlign',
      'dropdownWidth',
      'dropdownAnimation',
      'dropdownBgColor',
      'drawerPosition',
      'drawerWidth',
      'drawerAnimation',
      'drawerBgColor',
      'popMenuPosition',
      'popMenuWidth',
      'popMenuAnimation',
      'popMenuBgColor',
    ]) {
      expect(hControls).toContain(key);
    }

    const css = generateStoreCss({ mode: 'light', colors: { primary: '#10B981' } } as any);
    expect(css).toContain('.sovereign-nav-dropdown');
    expect(css).toContain('data-drawer-position="left"');
    expect(css).toContain('sovereignDrawerLeft');
    expect(css).toContain('sovereignScaleIn');

    const js = generateStoreJs({ store: { name: 'Nav Store', slug: 'nav-store' } });
    expect(js).toContain('.sovereign-dropdown-trigger');
    expect(js).toContain("bar.getAttribute('id')");
  });

  it('isolates CanvasComponentToolbar from HTML component colors and theme overrides', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const toolbarSrc = fs.readFileSync(path.join(process.cwd(), 'components', 'editor', 'CanvasComponentToolbar.tsx'), 'utf-8');
    const globalsSrc = fs.readFileSync(path.join(process.cwd(), 'app', 'globals.css'), 'utf-8');
    expect(toolbarSrc).toContain('data-surface-tone="dark"');
    expect(toolbarSrc).toContain('sovereign-canvas-toolbar');
    expect(toolbarSrc).toContain("isolation: 'isolate'");
    expect(globalsSrc).toContain('[data-page-path] .sovereign-canvas-toolbar');
  });

  it('expands button, bootstrap-element, custom-html, rich-text, and badge customization and export parity', () => {
    const btnControls = buttonDefinition.editableControls.map((c) => c.name);
    for (const k of ['variant', 'size', 'buttonShape', 'icon', 'iconPosition', 'fullWidth', 'openInNewTab', 'blockAlign', 'hoverEffect']) {
      expect(btnControls).toContain(k);
    }
    const btnHtml = buttonDefinition.exportTemplate!(
      makeNode('button', { label: 'Buy Now', linkUrl: '/shop', variant: 'outline', size: 'lg', buttonShape: 'pill', icon: 'shopping_bag', fullWidth: true, openInNewTab: true, blockAlign: 'center' })
    );
    expect(btnHtml).toContain('target="_blank"');
    expect(btnHtml).toContain('shopping_bag');
    expect(btnHtml).toContain('border-radius:9999px');
    expect(btnHtml).toContain('w-full');

    const bsControls = bootstrapElementDefinition.editableControls.map((c) => c.name);
    for (const k of ['title', 'blockAlign', 'hoverEffect', 'backgroundColor', 'headingColor', 'textColor', 'ctaBgColor', 'ctaTextColor', 'padding', 'borderRadius']) {
      expect(bsControls).toContain(k);
    }
    const bsHtml = bootstrapElementDefinition.exportTemplate!(
      makeNode('bootstrap-element', { htmlMarkup: '<h2>Title</h2><p>Body</p><button class="btn">Go</button>', blockAlign: 'center', hoverEffect: 'lift' }, { headingColor: '#F59E0B', textColor: '#E2E8F0', ctaBgColor: '#10B981' })
    );
    expect(bsHtml).toContain('bs-markup-root');
    expect(bsHtml).toContain('color: #F59E0B');
    expect(bsHtml).toContain('translateY(-4px)');

    const chControls = customHtmlDefinition.editableControls.map((c) => c.name);
    expect(chControls).toContain('headingColor');
    expect(chControls).toContain('hoverEffect');
    const chHtml = customHtmlDefinition.exportTemplate!(
      makeNode('custom-html', { rawHtml: '<p>Custom</p>', customJs: 'console.log(1);' }, { padding: '24px' })
    );
    expect(chHtml).toContain('sovereign-custom-html');
    expect(chHtml).toContain('padding:24px');

    const rtControls = richTextDefinition.editableControls.map((c) => c.name);
    expect(rtControls).toContain('headingColor');
    expect(rtControls).toContain('linkColor');

    const badgeControls = badgeDefinition.editableControls.map((c) => c.name);
    expect(badgeControls).toContain('blockAlign');
    const badgeHtml = badgeDefinition.exportTemplate!(
      makeNode('badge', { text: 'Handcrafted', icon: 'verified', variant: 'amber' }, { badgeBgColor: '#78350F' })
    );
    expect(badgeHtml).toContain('material-symbols-outlined');
    expect(badgeHtml).toContain('background-color:#78350F');
  });

  it('uses exclusive auto-collapsing AccordionGroup menus across Builder LeftSidebar and RightSidePanel tabs', () => {
    const fs = require('fs');
    const path = require('path');

    const accordionSrc = fs.readFileSync(
      path.join(process.cwd(), 'components/editor/AccordionGroup.tsx'),
      'utf8'
    );
    expect(accordionSrc).toContain('export function useExclusiveAccordion');
    expect(accordionSrc).toContain('export const AccordionGroup');
    expect(accordionSrc).toContain('prev === key ? null : key');
    expect(accordionSrc).toContain('aria-expanded={expanded}');

    const editorFiles = [
      'components/editor/LeftSidebar.tsx',
      'components/editor/tabs/ContentTab.tsx',
      'components/editor/tabs/DesignTab.tsx',
      'components/editor/tabs/HtmlCodeTab.tsx',
      'components/editor/tabs/AdvancedTab.tsx',
      'components/editor/tabs/DataTab.tsx',
      'components/editor/tabs/AnnouncementBarStudio.tsx',
      'components/editor/tabs/LayoutTab.tsx',
      'components/editor/tabs/PageSettingsTab.tsx',
      'components/editor/tabs/ThemeSettingsTab.tsx',
      'components/editor/tabs/AnatomyDefaultsTab.tsx',
    ];

    for (const relPath of editorFiles) {
      const src = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
      expect(src).toContain('AccordionGroup');
      expect(src).toContain('useExclusiveAccordion');
    }
  });
});
