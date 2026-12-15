import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'fs';
import path from 'path';
import { PRO_STUDIO_THEMES, applyStudioThemeToBlueprint } from '@/lib/theme/studio-themes';
import { THEME_PRESETS_CATALOG } from '@/lib/theme/presets';
import { StoreBlueprintSchema } from '@/lib/schemas/blueprint';
import { normalizeStoreBlueprint } from '@/lib/schemas/blueprint-normalizer';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { PageRenderer } from '@/components/preview/PageRenderer';
import { generateStoreCss } from '@/lib/generator/css';
import { publishStorefront } from '@/lib/generator/publish';

describe('5 Pro Animated Storefront Themes & Canvas/Published Parity', () => {
  it('defines 5 distinct Pro Themes registered in both PRO_STUDIO_THEMES and THEME_PRESETS_CATALOG', () => {
    expect(PRO_STUDIO_THEMES).toHaveLength(5);

    const effectPresets = new Set<string>();
    const backgrounds = new Set<string>();
    const primaries = new Set<string>();

    for (const theme of PRO_STUDIO_THEMES) {
      expect(THEME_PRESETS_CATALOG.some((p) => p.id === theme.id)).toBe(true);
      effectPresets.add(String(theme.effects.themeEffectPreset));
      backgrounds.add(theme.colors.background);
      primaries.add(theme.colors.primary);
    }

    expect(effectPresets.size).toBe(5);
    expect(backgrounds.size).toBe(5);
    expect(primaries.size).toBe(5);
  });

  it('builds complete tenant-isolated 12-page animated blueprints with all required components and Canvas/CSS parity', () => {
    const customSellerBlueprint = {
      ...JSON.parse(JSON.stringify(sampleStoreBlueprint)),
      store: {
        id: 'store_velvet_loom',
        slug: 'velvet-loom',
        name: 'Velvet Loom Studio',
        category: 'Apparel & Lifestyle',
        currency: 'INR',
        locale: 'en-IN',
        contactEmail: 'hello@velvetloom.in',
        contactPhone: '+91 98111 22233',
      },
    };

    for (const studioTheme of PRO_STUDIO_THEMES) {
      const themed = applyStudioThemeToBlueprint(customSellerBlueprint, studioTheme.id, 'full');
      const normalized = normalizeStoreBlueprint(themed);

      const parsed = StoreBlueprintSchema.safeParse(normalized);
      expect(parsed.success).toBe(true);

      // Tenant isolation check
      expect(normalized.store.name).toBe('Velvet Loom Studio');
      expect(normalized.store.slug).toBe('velvet-loom');

      // 12 connected pages including /wishlist, /login, /register, /account
      const paths = normalized.pages.map((p) => p.path);
      for (const reqPath of ['/', '/shop', '/wishlist', '/product/:id', '/cart', '/checkout', '/account', '/login', '/register', '/about', '/faq', '/contact']) {
        expect(paths).toContain(reqPath);
      }

      // Home page has announcement, header, hero, slider (carousel), sections+subsections+badges+tags, collection cards, products, testimonials, footer
      const home = normalized.pages.find((p) => p.path === '/')!;
      const homeTypes = home.sections.map((s) => s.type);
      for (const reqType of ['announcement-bar', 'header', 'hero', 'carousel', 'section-container', 'collection-list', 'product-grid', 'testimonials', 'newsletter', 'footer']) {
        expect(homeTypes).toContain(reqType);
      }

      const sectionBlock = home.sections.find((s) => s.type === 'section-container')!;
      expect(sectionBlock.children?.[0]?.type).toBe('grid-container');
      expect(sectionBlock.children?.[0]?.children?.length).toBeGreaterThanOrEqual(3);
      const nestedBadge = sectionBlock.children?.[0]?.children?.[0]?.children?.find((c) => c.type === 'badge');
      expect(nestedBadge).toBeTruthy();

      // Canvas PageRenderer emits matching theme mode, effect attribute, and CSS variables
      const canvasHtml = renderToStaticMarkup(
        React.createElement(PageRenderer, {
          page: home,
          theme: normalized.theme,
          interactive: true,
        })
      );
      expect(canvasHtml).toContain(`data-theme="${studioTheme.mode}"`);
      expect(canvasHtml).toContain(`data-theme-effect="${studioTheme.effects.themeEffectPreset}"`);
      expect(canvasHtml).toContain('--spacing-grid-gap');

      // Compiled published CSS contains matching theme tokens and effect selectors
      const compiledCss = generateStoreCss(normalized.theme);
      expect(compiledCss).toContain(studioTheme.colors.primary);
      expect(compiledCss).toContain(`[data-theme-effect="${studioTheme.effects.themeEffectPreset}"]`);
    }
  });

  it('publishes all 12 connected pages including wishlist.html with live reveal refresh & Builder Theme Studio wiring', async () => {
    const baseBp = {
      ...JSON.parse(JSON.stringify(sampleStoreBlueprint)),
      store: {
        id: 'store_theme_verify_5',
        slug: 'theme-verify-5',
        name: 'Zenith B2C Lab',
        currency: 'INR',
        locale: 'en-IN',
      },
    };
    const themedBp = normalizeStoreBlueprint(applyStudioThemeToBlueprint(baseBp, 'cyber-kinetic-neon', 'full'));
    const pubResult = await publishStorefront({
      blueprint: themedBp,
      storeId: 'theme-verify-5',
    });

    expect(pubResult.success).toBe(true);
    expect(pubResult.pagesGenerated).toContain('index.html');
    expect(pubResult.pagesGenerated).toContain('wishlist.html');
    expect(pubResult.pagesGenerated).toContain('login.html');
    expect(pubResult.pagesGenerated).toContain('register.html');
    expect(pubResult.pagesGenerated).toContain('account.html');

    const indexHtml = fs.readFileSync(path.join(pubResult.outputDir!, 'index.html'), 'utf8');
    expect(indexHtml).toContain('data-theme-effect="kinetic-pulse"');
    expect(indexHtml).toContain('Cormorant+Garamond');

    const wishlistHtml = fs.readFileSync(path.join(pubResult.outputDir!, 'wishlist.html'), 'utf8');
    expect(wishlistHtml).toContain('id="sovereign-account-portal"');

    const storeJs = fs.readFileSync(path.join(pubResult.outputDir!, 'assets/js/store.js'), 'utf8');
    expect(storeJs).toContain('window.sovereignRefreshReveal');
    expect(storeJs).toContain('wishlist.html');

    // Clean up test publish directory
    try {
      fs.rmSync(pubResult.outputDir!, { recursive: true, force: true });
    } catch {}

    // Verify Builder UI wiring
    const topToolbarSrc = fs.readFileSync(path.join(process.cwd(), 'components/editor/TopToolbar.tsx'), 'utf8');
    const editorShellSrc = fs.readFileSync(path.join(process.cwd(), 'components/editor/EditorShell.tsx'), 'utf8');
    const builderStoreSrc = fs.readFileSync(path.join(process.cwd(), 'stores/builder-store.ts'), 'utf8');
    expect(topToolbarSrc).toContain('toolbar-pro-themes-btn');
    expect(editorShellSrc).toContain('ThemeStudioModal');
    expect(builderStoreSrc).toContain('applyStudioTheme');
  });
});
