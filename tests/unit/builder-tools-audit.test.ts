import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { getComponentInspectorCapabilities } from '@/lib/editor/inspector-capabilities';
import { buildScopedTypographyCss } from '@/lib/editor/scoped-typography-css';
import { announcementBarDefinition, footerDefinition } from '@/components/registry/definitions/navigation';
import { contactFormDefinition } from '@/components/registry/definitions/engagement';
import { cleanBuilderAttributes } from '@/lib/security/sanitize';

const mkNode = (type: string, props: Record<string, any> = {}, styles: Record<string, any> = {}) => ({
  id: `test_${type}_1`,
  type: type as any,
  name: type,
  props,
  styles,
  children: [],
  visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
  locked: false,
});

describe('Builder tools audit, footer logo, scoped typography, full-width bar & contact geo', () => {
  it('renders announcement bar full-width with zero narrow max-w caps', () => {
    const navSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/navigation.tsx'), 'utf8');
    expect(navSrc).not.toContain('max-w-[240px] sm:max-w-2xl');

    const exportedMarquee = announcementBarDefinition.exportTemplate!(
      mkNode('announcement-bar', { displayMode: 'marquee', message: 'Free Shipping' }),
      {} as any
    );
    expect(exportedMarquee).toContain('w-full max-w-full');
    expect(exportedMarquee).not.toContain('max-w-[240px]');

    const exportedRow = announcementBarDefinition.exportTemplate!(
      mkNode('announcement-bar', { displayMode: 'row', message: 'Festival Sale' }),
      {} as any
    );
    expect(exportedRow).toContain('w-full max-w-full');

    const cssSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/css.ts'), 'utf8');
    expect(cssSrc).toContain('width: 100% !important;');
    expect(cssSrc).toContain('max-width: 100% !important;');
  });

  it('supports footer logo upload and customization props in both ContentTab and exportTemplate', () => {
    const contentSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/tabs/ContentTab.tsx'), 'utf8');
    expect(contentSrc).toContain('Footer Logo &amp; Customization');
    expect(contentSrc).toContain('footerLogoHeight');
    expect(contentSrc).toContain('footerLogoShape');
    expect(contentSrc).toContain('footerLogoAlign');

    const html = footerDefinition.exportTemplate!(
      mkNode('footer', {
        logoUrl: 'https://example.com/logo.png',
        brandName: 'TestStore',
        footerLogoHeight: 48,
        footerLogoShape: 'circle',
        footerLogoAlign: 'center',
        footerLogoBg: '#ffffff',
        footerLogoShowText: false,
      }),
      {} as any
    );
    expect(html).toContain('https://example.com/logo.png');
    expect(html).toContain('height:48px');
    expect(html).toContain('rounded-full');
    expect(html).toContain('justify-center');
    expect(html).toContain('background-color:#ffffff');
    expect(html).not.toContain('sovereign-footer-brand-name');
  });

  it('builds scoped typography CSS for H1-H6, P, and cards that survives cleanBuilderAttributes', () => {
    const css = buildScopedTypographyCss('sec_123', {
      h1Size: 42,
      h1Color: '#ff0000',
      h2Size: '28px',
      pSize: '15px',
      pColor: '#cbd5e1',
      pLineHeight: '1.7',
      cardTitleSize: '18px',
      cardPriceColor: '#10b981',
    });
    expect(css).toContain('.sovereign-node-sec_123 h1{font-size:42px !important;color:#ff0000 !important;}');
    expect(css).toContain('.sovereign-node-sec_123 h2{font-size:28px !important;}');
    expect(css).toContain('.sovereign-node-sec_123 p:not(.sovereign-footer-brand-name):not(.sr-only)');
    expect(css).toContain('.sovereign-node-sec_123 [data-card-title]');
    expect(css).toContain('.sovereign-node-sec_123 [data-card-price]');

    const stripped = cleanBuilderAttributes(`<div class="sovereign-node-sec_123" data-component-id="sec_123"><h2>Hi</h2></div>`);
    expect(stripped).toContain('sovereign-node-sec_123');
    expect(stripped).not.toContain('data-component-id');
  });

  it('auto-maps seller location & coordinates in contact-form exportTemplate without literal JSX braces', () => {
    const html = contactFormDefinition.exportTemplate!(
      mkNode('contact-form', { showMap: true }),
      {
        store: { name: 'Darbhanga Store', city: 'Darbhanga', state: 'Bihar', pincode: '846004', latitude: 26.1542, longitude: 85.8918 },
        settings: { city: 'Darbhanga', state: 'Bihar', pincode: '846004', latitude: 26.1542, longitude: 85.8918 },
      } as any
    );
    expect(html).not.toContain('href={mapUrl}');
    expect(html).toContain('26.1542');
    expect(html).toContain('85.8918');
    expect(html).toContain('Darbhanga');

    const studioSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/tabs/SellerLocationStudio.tsx'), 'utf8');
    expect(studioSrc).toContain('/api/seller/context');
    expect(studioSrc).toContain('/api/geo/reverse');
    expect(studioSrc).toContain('navigator.geolocation');
  });

  it('gates tools strictly by section capabilities across all builder component types', () => {
    const spacerCaps = getComponentInspectorCapabilities(mkNode('spacer'));
    expect(spacerCaps.hasTypography).toBe(false);
    expect(spacerCaps.canEditHeading).toBe(false);
    expect(spacerCaps.canEditParagraph).toBe(false);
    expect(spacerCaps.canEditDataBinding).toBe(false);
    expect(spacerCaps.canEditLocation).toBe(false);

    const dividerCaps = getComponentInspectorCapabilities(mkNode('divider'));
    expect(dividerCaps.hasIconSupport).toBe(false);
    expect(dividerCaps.canEditButtons).toBe(false);
    expect(dividerCaps.canEditLinks).toBe(false);

    const headerCaps = getComponentInspectorCapabilities(mkNode('header'));
    expect(headerCaps.canEditLogo).toBe(true);
    expect(headerCaps.canEditSearch).toBe(true);
    expect(headerCaps.canEditLinks).toBe(true);
    expect(headerCaps.canEditLocation).toBe(false);

    const footerCaps = getComponentInspectorCapabilities(mkNode('footer'));
    expect(footerCaps.canEditLogo).toBe(true);
    expect(footerCaps.canEditHeading).toBe(true);
    expect(footerCaps.canEditParagraph).toBe(true);
    expect(footerCaps.canEditSearch).toBe(false);

    const carouselCaps = getComponentInspectorCapabilities(mkNode('carousel', { slides: [{ title: 'A' }] }));
    expect(carouselCaps.canEditSlides).toBe(true);
    expect(carouselCaps.canEditSearch).toBe(false);
    expect(carouselCaps.canEditLocation).toBe(false);

    const contactCaps = getComponentInspectorCapabilities(mkNode('contact-form'));
    expect(contactCaps.canEditLocation).toBe(true);
    expect(contactCaps.canEditSearch).toBe(false);
    expect(contactCaps.canEditSlides).toBe(false);

    const annCaps = getComponentInspectorCapabilities(mkNode('announcement-bar'));
    expect(annCaps.canEditLinks).toBe(true);
    expect(annCaps.canEditLocation).toBe(false);
    expect(annCaps.canEditFilter).toBe(false);
  });

  it('provides collapsible non-blocking toolbar with capability-gated controls synced to right panels', () => {
    const toolbarSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/CanvasComponentToolbar.tsx'), 'utf8');
    expect(toolbarSrc).toContain('getComponentInspectorCapabilities');
    expect(toolbarSrc).toContain('isCollapsed');
    expect(toolbarSrc).toContain('flipBelow');
    expect(toolbarSrc).toContain('disabled={!t.enabled}');
    expect(toolbarSrc).toContain('disabled={!caps.hasTypography}');
    expect(toolbarSrc).toContain('disabled={!caps.canEditLinks}');
    expect(toolbarSrc).toContain('disabled={!caps.canEditButtons}');
    expect(toolbarSrc).toContain('disabled={!caps.hasIconSupport}');
    expect(toolbarSrc).toContain('Location / GPS');
  });

  it('propagates footer logo universally to save, context, publish, snapshot, invoices, labels & notifications', () => {
    const saveSrc = fs.readFileSync(path.resolve(process.cwd(), 'app/api/store/save/route.ts'), 'utf8');
    expect(saveSrc).toContain('resolveBlueprintBrandLogo');
    expect(saveSrc).toContain('syncStoreLogoToInvoiceSettings');
    expect(saveSrc).toContain('syncStoreLogoToNotificationTemplates');

    const ctxSrc = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/context/route.ts'), 'utf8');
    expect(ctxSrc).toContain('ftrLogo');

    const pubSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/publish.ts'), 'utf8');
    expect(pubSrc).toContain('masterFooterLogo');

    const snapSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/data-snapshot.ts'), 'utf8');
    expect(snapSrc).toContain('masterFooterLogo');

    const invSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/invoice-settings-service.ts'), 'utf8');
    expect(invSrc).toContain('export async function syncStoreLogoToInvoiceSettings');

    const notifSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/notification-service.ts'), 'utf8');
    expect(notifSrc).toContain('export async function syncStoreLogoToNotificationTemplates');

    const publishedRouteSrc = fs.readFileSync(path.resolve(process.cwd(), 'app/published/[...slug]/route.ts'), 'utf8');
    expect(publishedRouteSrc).toContain('sh-universal-bar-fullwidth');
  });
});
