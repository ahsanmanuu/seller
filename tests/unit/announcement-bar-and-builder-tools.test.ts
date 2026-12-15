import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getComponentDefinition } from '@/components/registry';
import { normalizeAnnouncementItems } from '@/components/registry/definitions/navigation';
import { getComponentInspectorCapabilities } from '@/lib/editor/inspector-capabilities';
import { getSectionTemplates } from '@/lib/editor/section-templates';
import { canAcceptChildren, validateNesting } from '@/lib/schemas/nesting-rules';
import { syncHtmlOverrideWithProps } from '@/lib/schemas/html-prop-sync';
import { generateStoreCss } from '@/lib/generator/css';
import { generateStoreJs } from '@/lib/generator/js';
import { PageRenderer } from '@/components/preview/PageRenderer';
import { ThemeSchema } from '@/lib/schemas/blueprint';

const DEFAULT_THEME = ThemeSchema.parse({
  colors: {},
  typography: {},
});

describe('Announcement Bar Multi-Element & Builder Inspector Controls', () => {
  it('1. Renders multiple HTML components, images, icons, texts, promo chips & countdown in static split mode', () => {
    const def = getComponentDefinition('announcement-bar')!;
    expect(def).toBeDefined();

    const html = renderToStaticMarkup(
      React.createElement(def.renderer as any, {
        node: {
          id: 'ann_multi_1',
          type: 'announcement-bar',
          name: 'Announcement Bar',
          props: {
            displayMode: 'split',
            barPlacement: 'sticky-top',
            barHeight: '56px',
            maxWidth: '1280px',
            closable: true,
            items: [
              {
                id: 'item_html_1',
                kind: 'html',
                slot: 'left',
                htmlMarkup: '<span class="badge bg-warning">VIP {{store.name}}</span><script>alert(1)</script>',
                customCss: '.vip { font-weight: 800; }',
              },
              {
                id: 'item_img_1',
                kind: 'image',
                slot: 'left',
                imageUrl: 'https://example.com/offer-badge.png',
                imageAlt: 'Festival Seal',
                imageWidth: '32px',
                imageHeight: '32px',
                imageShape: 'circle',
                text: 'Festival Edition',
              },
              {
                id: 'item_icon_1',
                kind: 'icon',
                slot: 'center',
                icon: 'verified',
                iconSize: '20px',
                iconColor: '#10B981',
                iconPosition: 'left',
                text: '100% Authentic & Insured',
                italic: true,
                underline: true,
                textTransform: 'uppercase',
              },
              {
                id: 'item_promo_1',
                kind: 'promo',
                slot: 'right',
                promoCode: 'SAVE20',
                countdownLabel: 'Ends in',
                countdownTarget: '2099-12-31T23:59:00',
                ctaText: 'Shop Now',
                linkUrl: '/shop',
                ctaStyle: 'solid',
              },
            ],
          },
          styles: {
            backgroundColor: '#0F172A',
            color: '#F8FAFC',
          },
        },
        dataContext: {
          store: { name: 'Aurelia Crafts' },
        },
      })
    );

    expect(html).toContain('data-display-mode="split"');
    expect(html).toContain('data-bar-placement="sticky-top"');
    expect(html).toContain('VIP Aurelia Crafts');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('https://example.com/offer-badge.png');
    expect(html).toContain('verified');
    expect(html).toContain('100% Authentic &amp; Insured');
    expect(html).toContain('font-style:italic');
    expect(html).toContain('text-decoration:underline');
    expect(html).toContain('data-promo-copy="SAVE20"');
    expect(html).toContain('data-ann-countdown="2099-12-31T23:59:00"');
    expect(html).toContain('data-announcement-dismiss="ann_multi_1"');
  });

  it('2. Renders multiple items across marquee ticker and rotator slider modes + exportTemplate', () => {
    const def = getComponentDefinition('announcement-bar')!;
    const node = {
      id: 'ann_rot_1',
      type: 'announcement-bar',
      name: 'Announcement Bar',
      props: {
        displayMode: 'rotator',
        rotatorInterval: 5,
        showArrows: true,
        items: [
          { id: 'r1', kind: 'text', text: 'First Notice: Express Delivery' },
          { id: 'r2', kind: 'html', htmlMarkup: '<strong>Second HTML Offer</strong>' },
        ],
      },
      styles: {},
    };

    const rotHtml = renderToStaticMarkup(React.createElement(def.renderer as any, { node }));
    expect(rotHtml).toContain('data-announcement-rotator="ann_rot_1"');
    expect(rotHtml).toContain('data-ann-prev="ann_rot_1"');
    expect(rotHtml).toContain('data-ann-next="ann_rot_1"');
    expect(rotHtml).toContain('First Notice: Express Delivery');
    expect(rotHtml).toContain('Second HTML Offer');

    const marqueeNode = {
      ...node,
      props: { ...node.props, displayMode: 'marquee', scrollSpeed: 15 },
    };
    const exported = def.exportTemplate(marqueeNode as any);
    expect(exported).toContain('sovereign-ticker-track');
    expect(exported).toContain('First Notice: Express Delivery');
    expect(exported).toContain('Second HTML Offer');

    const normalizedLegacy = normalizeAnnouncementItems({
      props: { message: 'Legacy Single Message', icon: 'local_shipping' },
    });
    expect(normalizedLegacy).toHaveLength(1);
    expect(normalizedLegacy[0].text).toBe('Legacy Single Message');
  });

  it('3. Registers icon-box component, renders formatted graphic block & exposes templates', () => {
    const iconBoxDef = getComponentDefinition('icon-box')!;
    expect(iconBoxDef).toBeDefined();

    const html = renderToStaticMarkup(
      React.createElement(iconBoxDef.renderer as any, {
        node: {
          id: 'ib_1',
          type: 'icon-box',
          props: {
            icon: 'workspace_premium',
            title: 'Master Heritage Quality',
            subtitle: 'Insured worldwide express courier',
            iconPlacement: 'right',
            iconShape: 'circle',
            ctaText: 'Learn More',
            linkUrl: '/about',
          },
          styles: { iconSize: '32px', iconColor: '#10B981' },
        },
      })
    );

    expect(html).toContain('sovereign-icon-box');
    expect(html).toContain('workspace_premium');
    expect(html).toContain('Master Heritage Quality');
    expect(html).toContain('flex-row-reverse');

    const templates = getSectionTemplates('All');
    expect(templates.some((t) => t.type === 'icon-box')).toBe(true);
    expect(templates.some((t) => t.id === 'tmpl_announcement_static_multi')).toBe(true);
  });

  it('4. Enables nesting HTML/Image/Icon/Button children inside announcement-bar & clears overrides cleanly', () => {
    expect(canAcceptChildren('announcement-bar')).toBe(true);
    expect(validateNesting('announcement-bar', 'custom-html').allowed).toBe(true);
    expect(validateNesting('announcement-bar', 'image').allowed).toBe(true);
    expect(validateNesting('announcement-bar', 'icon-box').allowed).toBe(true);
    expect(validateNesting('announcement-bar', 'hero').allowed).toBe(false);

    const renderedPageHtml = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        theme: DEFAULT_THEME,
        page: {
          id: 'page_home',
          name: 'Home',
          path: '/',
          title: 'Home',
          seo: { title: 'Home', description: '' },
          layout: 'default',
          sections: [
            {
              id: 'ann_with_child',
              type: 'announcement-bar',
              name: 'Announcement Bar',
              props: { displayMode: 'row', message: 'Main Bar Notice' },
              styles: {},
              children: [
                {
                  id: 'child_html_1',
                  type: 'custom-html',
                  name: 'Child HTML',
                  props: { rawHtml: '<span class="child-pill">Nested HTML Child</span>' },
                  styles: {},
                  children: [],
                  visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
                  locked: false,
                },
              ],
              visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
              locked: false,
            },
          ],
        },
      })
    );

    expect(renderedPageHtml).toContain('Main Bar Notice');
    expect(renderedPageHtml).toContain('Nested HTML Child');

    const cleared = syncHtmlOverrideWithProps(
      { hasHtmlOverride: true, htmlMarkup: '<div>old</div>' },
      { displayMode: 'split', items: [] },
      'announcement-bar'
    );
    expect(cleared.hasHtmlOverride).toBe(false);
    expect(cleared.htmlMarkup).toBeUndefined();
  });

  it('5. Inspector capabilities unlock sizing, positioning, placement, icon & image controls properly', () => {
    const annCaps = getComponentInspectorCapabilities({
      id: 'a1',
      type: 'announcement-bar',
      name: 'Announcement Bar',
      props: { message: 'Hi', imageUrl: '' },
      styles: {},
      visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    });
    expect(annCaps.hasIconSupport).toBe(true);
    expect(annCaps.hasImageFit).toBe(true);
    expect(annCaps.hasSizingSupport).toBe(true);
    expect(annCaps.hasPositioningSupport).toBe(true);
    expect(annCaps.hasPlacementSupport).toBe(true);
    expect(annCaps.hasHtmlStudioSupport).toBe(true);

    const bsCaps = getComponentInspectorCapabilities({
      id: 'b1',
      type: 'bootstrap-element',
      name: 'Bootstrap',
      props: {},
      styles: {},
      visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    });
    expect(bsCaps.isHtmlComponent).toBe(true);
    expect(bsCaps.hasImageFit).toBe(true);
    expect(bsCaps.hasSizingSupport).toBe(true);
    expect(bsCaps.hasPositioningSupport).toBe(true);
    expect(bsCaps.hasPlacementSupport).toBe(true);
  });

  it('6. Storefront CSS & JS runtime support multi-element announcement bar placement, rotator, countdown & promo copy', () => {
    const css = generateStoreCss(DEFAULT_THEME);
    expect(css).toContain('.sovereign-announcement-bar[data-bar-placement="fixed-top"]');
    expect(css).toContain('.sovereign-ann-html-item');

    const js = generateStoreJs({ store: { slug: 'test-store' } } as any);
    expect(js).toContain('initAnnouncementBarsRuntime');
    expect(js).toContain('data-announcement-rotator');
    expect(js).toContain('data-promo-copy');
    expect(js).toContain('data-ann-countdown');
    expect(js).toContain('data-announcement-dismiss');
  });

  it('7. Applies Announcement Bar text size and emits H1-H6 sizes, custom heading colors & resizing on sections and subsections', () => {
    const annDef = getComponentDefinition('announcement-bar')!;
    const annHtml = renderToStaticMarkup(
      React.createElement(annDef.renderer as any, {
        node: {
          id: 'ann_sz_1',
          type: 'announcement-bar',
          name: 'Announcement Bar',
          props: {
            displayMode: 'row',
            textSize: '19px',
            message: 'Large Custom Size Bar',
          },
          styles: { fontSize: '19px' },
        },
      })
    );
    expect(annHtml).toContain('--ann-font-size:19px');
    expect(annHtml).toContain('font-size:19px');
    expect(annHtml).not.toContain('text-xs md:text-sm');

    const sectionDef = getComponentDefinition('section-container')!;
    const gridDef = getComponentDefinition('grid-container')!;
    const renderedTree = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        theme: {
          ...DEFAULT_THEME,
          colors: { ...DEFAULT_THEME.colors, h1Color: '#F43F5E' },
          typography: { ...DEFAULT_THEME.typography, h1Size: '42px', h4Size: '20px' },
        },
        page: {
          id: 'page_headings',
          name: 'Headings Test',
          path: '/headings',
          title: 'Headings Test',
          seo: { title: 'Headings Test', description: '' },
          layout: 'default',
          sections: [
            {
              id: 'sec_h1',
              type: 'section-container',
              name: 'Main Section',
              props: { title: 'Custom H1 Section Title', subtitle: 'Section subtitle', headingTag: 'h1' },
              styles: {
                width: '85%',
                minHeight: '320px',
                h1Size: '44px',
                h1Color: '#10B981',
                h5Size: '15px',
                h5Color: '#F59E0B',
                h6Size: '12px',
                h6Color: '#A855F7',
                linkColor: '#38BDF8',
              },
              children: [
                {
                  id: 'sub_grid_1',
                  type: 'grid-container',
                  name: 'Subsection Grid',
                  props: { title: 'Subsection H4 Heading', headingTag: 'h4', columns: 2 },
                  styles: { width: '50%', h4Size: '22px', h4Color: '#EC4899' },
                  children: [],
                  visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
                  locked: false,
                },
              ],
              visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
              locked: false,
            },
          ],
        },
      })
    );

    expect(sectionDef).toBeDefined();
    expect(gridDef).toBeDefined();
    expect(renderedTree).toContain('sovereign-canvas-typography-css');
    expect(renderedTree).toContain('--h1-size:44px');
    expect(renderedTree).toContain('--h1-color:#10B981');
    expect(renderedTree).toContain('--h5-size:15px');
    expect(renderedTree).toContain('--h5-color:#F59E0B');
    expect(renderedTree).toContain('--h6-size:12px');
    expect(renderedTree).toContain('--h6-color:#A855F7');
    expect(renderedTree).toContain('--link-color:#38BDF8');
    expect(renderedTree).toContain('width:85%');
    expect(renderedTree).toContain('min-height:320px');
    expect(renderedTree).toContain('<h1');
    expect(renderedTree).toContain('Custom H1 Section Title');
    expect(renderedTree).toContain('--h4-size:22px');
    expect(renderedTree).toContain('--h4-color:#EC4899');
    expect(renderedTree).toContain('<h4');
    expect(renderedTree).toContain('Subsection H4 Heading');

    const css = generateStoreCss(DEFAULT_THEME);
    expect(css).toContain('[style*="--h1-size"] h1');
    expect(css).toContain('[style*="--h6-color"] h6');
    expect(css).toContain('[style*="--link-color"]');
    expect(css).toContain('.sovereign-announcement-bar[style*="--ann-font-size"]');
  });
});
