import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getThemesGallery } from '@/app/api/themes/gallery/route';
import { GET as getThemesPage } from '@/app/themes/route';
import {
  buildBuilderThemesGalleryCatalog,
  buildGalleryThemePreviewBlueprint,
  getGalleryThemeSampleProducts,
} from '@/lib/theme/themes-gallery';
import { THEME_PRESETS_CATALOG } from '@/lib/theme/presets';
import { PRO_STUDIO_THEMES } from '@/lib/theme/studio-themes';
import fs from 'fs';
import path from 'path';

describe('Builder Themes Gallery (/themes) & Sample Store Canvas Pipeline', () => {
  it('exposes every designed Builder theme (5 Pro Animated + 9 Studio Presets) with distinct sample stores and predesigned assets', () => {
    const catalog = buildBuilderThemesGalleryCatalog();
    expect(catalog.length).toBe(THEME_PRESETS_CATALOG.length);

    // Every Pro Studio theme must appear as tier="pro"
    for (const pro of PRO_STUDIO_THEMES) {
      const entry = catalog.find((c) => c.id === pro.id);
      expect(entry).toBeDefined();
      expect(entry?.tier).toBe('pro');
      expect(entry?.sampleStore.heroImage).toBeTruthy();
      expect(entry?.sampleStore.carouselImages).toHaveLength(3);
      expect(entry?.sampleStore.storyImage).toBeTruthy();
      expect(entry?.sampleStore.products.length).toBeGreaterThanOrEqual(4);
    }

    // Distinct sample store slugs per theme
    const uniqueSlugs = new Set(catalog.map((c) => c.sampleStore.slug));
    expect(uniqueSlugs.size).toBe(catalog.length);
  });

  it('builds complete tenant-isolated Home blueprints for all 34 themes with predesigned hero, slider, collections, products, story & footer', () => {
    const catalog = buildBuilderThemesGalleryCatalog();
    expect(catalog.length).toBe(34);
    for (const entry of catalog) {
      const bp = buildGalleryThemePreviewBlueprint(entry.id);
      expect(bp.theme.preset).toBe(entry.id);
      expect(bp.theme.mode).toBe(entry.mode);
      expect(bp.store.slug).toBe(entry.sampleStore.slug);
      expect(bp.store.name).toBe(entry.sampleStore.name);

      const homePage = bp.pages.find((p) => p.id === 'page_home' || p.path === '/');
      expect(homePage).toBeDefined();
      const types = new Set((homePage?.sections || []).map((s) => s.type));
      expect(types.has('announcement-bar')).toBe(true);
      expect(types.has('header')).toBe(true);
      expect(types.has('hero')).toBe(true);
      expect(types.has('carousel')).toBe(true);
      expect(types.has('collection-list')).toBe(true);
      expect(types.has('product-grid')).toBe(true);
      expect(types.has('image-with-text')).toBe(true);
      expect(types.has('footer')).toBe(true);

      const hero = homePage?.sections.find((s) => s.type === 'hero');
      expect(hero?.props?.imageUrl || hero?.props?.backgroundUrl).toBe(entry.sampleStore.heroImage);

      const samples = getGalleryThemeSampleProducts(entry.id);
      expect(samples.length).toBeGreaterThanOrEqual(4);
      expect(samples[0].images[0]).toContain('https://');
    }
  });

  it('GET /api/themes/gallery returns all 34 themes and supports ?themeId=...&blueprint=1', async () => {
    const reqAll = new NextRequest('http://localhost:3000/api/themes/gallery');
    const resAll = await getThemesGallery(reqAll);
    expect(resAll.status).toBe(200);
    const jsonAll = await resAll.json();
    expect(jsonAll.success).toBe(true);
    expect(jsonAll.total).toBe(34);
    expect(jsonAll.proCount).toBe(5);
    expect(jsonAll.studioCount).toBe(29);

    const reqOne = new NextRequest('http://localhost:3000/api/themes/gallery?themeId=cyber-kinetic-neon&blueprint=1');
    const resOne = await getThemesGallery(reqOne);
    expect(resOne.status).toBe(200);
    const jsonOne = await resOne.json();
    expect(jsonOne.success).toBe(true);
    expect(jsonOne.theme.sampleStore.name).toBe('Lumina Spatial Audio');
    expect(jsonOne.blueprint.theme.preset).toBe('cyber-kinetic-neon');
    expect(jsonOne.products.length).toBeGreaterThanOrEqual(4);

    // Spot-check newly added gallery themes
    const reqNew = new NextRequest('http://localhost:3000/api/themes/gallery?themeId=horology-chronograph-dark&blueprint=1');
    const resNew = await getThemesGallery(reqNew);
    expect(resNew.status).toBe(200);
    const jsonNew = await resNew.json();
    expect(jsonNew.success).toBe(true);
    expect(jsonNew.theme.sampleStore.name).toBe('Vacheron Chronos Lab');
    expect(jsonNew.blueprint.theme.preset).toBe('horology-chronograph-dark');
    expect(jsonNew.products.length).toBe(4);
  });

  it('GET /themes renders upgraded HTML with live Home canvas showcase & public/static mirror stays in sync', async () => {
    const res = await getThemesPage(new NextRequest('http://localhost:3000/themes'));
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('/api/themes/gallery');
    expect(html).toContain('id="modal-live-iframe"');
    expect(html).toContain('window.toggleCardLiveIframe');
    expect(html).toContain('window.inspectThemeCanvas');

    const unauthEmbed = await getThemesPage(new NextRequest('http://localhost:3000/themes?embed=admin'));
    expect(unauthEmbed.status).toBe(307);
    expect(unauthEmbed.headers.get('location')).toContain('/admin/login');

    const stitchHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/themes_showcase.html'), 'utf8');
    const staticHtml = fs.readFileSync(path.join(process.cwd(), 'public/static/themes_showcase.html'), 'utf8');
    expect(staticHtml).toBe(stitchHtml);
  });

  it('connects /themes Use Theme -> Seller Registration -> Onboarding -> Visual Builder Canvas end-to-end', () => {
    const themesHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/themes_showcase.html'), 'utf8');
    const landingHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/landing_page.html'), 'utf8');
    const sellerDashHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/seller_dashboard.html'), 'utf8');
    const onboardingHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/onboarding.html'), 'utf8');
    const signupHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/signup.html'), 'utf8');
    const editorShellSrc = fs.readFileSync(path.join(process.cwd(), 'components/editor/EditorShell.tsx'), 'utf8');

    // 1. /themes checks authenticated seller session or launches registration with pinned theme
    expect(themesHtml).toContain('window.useThemeWithSellerPipeline');
    expect(themesHtml).toContain('/?register=seller&selectedTheme=');
    expect(themesHtml).toContain('sellerhub_selected_theme_intent');

    // 2. Landing registration pins the gallery theme and carries next=builder through register & login
    expect(landingHtml).toContain('initThemeSelectionFromUrl');
    expect(landingHtml).toContain('__PINNED_GALLERY_THEME_ID__');
    expect(landingHtml).toContain('&applyTheme=');

    // 3. Signup & Onboarding carry all 34 themes & next=builder into Builder Canvas
    expect(signupHtml).toContain('selectedTheme');
    expect(onboardingHtml).toContain('royal-ivory-light');
    expect(onboardingHtml).toContain('horology-chronograph-dark');
    expect(onboardingHtml).toContain('glacier-mineral-hydration');
    expect(onboardingHtml).toContain('qOb.get(\'next\') === \'builder\'');
    expect(sellerDashHtml).toContain('onboard-selected-gallery-preset');
    expect(sellerDashHtml).toContain('onboard-launch-builder-btn');
    expect(sellerDashHtml).toContain('chola-spices');
    expect(sellerDashHtml).toContain('horology-chronograph-dark');
    expect(sellerDashHtml).toContain('glacier-mineral-hydration');

    // 4. Builder applies full gallery theme & connects all 34 themes in ThemeStudioModal
    const themeModalSrc = fs.readFileSync(path.join(process.cwd(), 'components/editor/ThemeStudioModal.tsx'), 'utf8');
    expect(editorShellSrc).toContain('getGalleryThemeEntry');
    expect(editorShellSrc).toContain('buildGalleryThemePreviewBlueprint');
    expect(editorShellSrc).toContain('applyThemeParam');
    expect(themeModalSrc).toContain('buildBuilderThemesGalleryCatalog');
    expect(themeModalSrc).toContain('buildGalleryThemePreviewBlueprint');
  });
});
