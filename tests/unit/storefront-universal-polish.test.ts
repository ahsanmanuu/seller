import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { generateStoreCss } from '@/lib/generator/css';

describe('Universal Storefront UX/UI Polish (Builder + Published Stores Parity)', () => {
  it('provides shared theme-aware CSS & reduced-motion-safe JS enhancer', () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), 'public/static/storefront_polish.css'),
      'utf8'
    );
    expect(css).toContain('[data-theme="light"] [data-component-type="faq"]');
    expect(css).toContain('[data-theme="light"] [data-component-type="contact-form"]');
    expect(css).toContain('[data-theme="light"] [data-component-type="product-grid"]');
    expect(css).toContain('.sh-header-scrolled');
    expect(css).toContain('.sh-eyebrow');
    expect(css).toContain('prefers-reduced-motion: reduce');
    // Must not hardcode external origins or backticks
    expect(css).not.toContain('`');
    expect(css).not.toContain('${');

    const js = fs.readFileSync(
      path.resolve(process.cwd(), 'public/static/storefront_polish.js'),
      'utf8'
    );
    expect(js).toContain('IntersectionObserver');
    expect(js).toContain('sh-header-scrolled');
    expect(js).toContain('prefers-reduced-motion');
    expect(js).toContain("data-sovereign-editor-ui");
  });

  it('maps the shared polish 1:1 across Seller Builder, future publishes, and existing published stores', () => {
    const pageRenderer = fs.readFileSync(
      path.resolve(process.cwd(), 'components/preview/PageRenderer.tsx'),
      'utf8'
    );
    expect(pageRenderer).toContain('/static/storefront_polish.css');

    const pubRoute = fs.readFileSync(
      path.resolve(process.cwd(), 'app/published/[...slug]/route.ts'),
      'utf8'
    );
    expect(pubRoute).toContain('storefront_polish.css');
    expect(pubRoute).toContain('storefront_polish.js');

    const htmlGen = fs.readFileSync(
      path.resolve(process.cwd(), 'lib/generator/html.ts'),
      'utf8'
    );
    expect(htmlGen).toContain('/static/storefront_polish.js');

    const generatedCss = generateStoreCss({
      mode: 'light',
      colors: {
        primary: '#0F766E',
        secondary: '#C2410C',
        accent: '#B45309',
        background: '#FAF7F2',
        surface: '#FFFFFF',
        text: '#18181B',
        muted: '#57534E',
        border: '#E7E5E4',
      },
      typography: { fontHeading: 'Cinzel', fontBody: 'Inter', baseSize: '16px' },
    } as any);
    expect(generatedCss).toContain('SellerHub Universal Storefront Design System & UX Polish');
    expect(generatedCss).toContain('.sh-eyebrow');
  });

  it('gives FAQ and Contact Builder components semantic h1 headings and eyebrow pills', () => {
    const engagement = fs.readFileSync(
      path.resolve(process.cwd(), 'components/registry/definitions/engagement.tsx'),
      'utf8'
    );
    expect(engagement).toContain('Concierge &amp; Support');
    expect(engagement).toContain('Assurance &amp; Transparency');
    expect(engagement).toContain('className="sh-eyebrow"');
    expect(engagement).toContain('Quick answers on orders, shipping, returns, warranties, and payments.');
  });
});
