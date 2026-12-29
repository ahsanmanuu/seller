import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_MOTION_CONFIG,
  MOTION_EFFECT_META,
  MOTION_PRESETS,
  sanitizeMotionConfig,
} from '@/lib/motion/motion-config';

describe('Universal 10-Effect Motion Engine & Seller Builder Studio', () => {
  it('defines and sanitizes all 10 motion effects, presets, and bounds safely', () => {
    expect(MOTION_EFFECT_META.length).toBe(10);
    const keys = MOTION_EFFECT_META.map((e) => e.key);
    expect(keys).toEqual([
      'toggleSquash',
      'holdToConfirm',
      'magneticButtons',
      'tapPillGlide',
      'skeletonHandoff',
      'buttonToProgress',
      'originAwareMenus',
      'searchExpand',
      'velocityTilt',
      'liquidHearts',
    ]);
    expect(Object.keys(MOTION_PRESETS)).toEqual(['snappy', 'luxury', 'playful', 'minimal']);

    const sanitized = sanitizeMotionConfig({
      preset: 'invalid-preset',
      intensity: 99,
      speedMultiplier: 0.01,
      holdDurationMs: 10,
      magneticStrengthPx: 200,
      tiltMaxDeg: 90,
      heartColor: 'not-a-color',
      effects: { liquidHearts: false },
    });
    expect(sanitized.preset).toBe('snappy');
    expect(sanitized.intensity).toBe(1.5);
    expect(sanitized.speedMultiplier).toBe(0.5);
    expect(sanitized.holdDurationMs).toBe(500);
    expect(sanitized.magneticStrengthPx).toBe(18);
    expect(sanitized.tiltMaxDeg).toBe(14);
    expect(sanitized.heartColor).toBe(DEFAULT_MOTION_CONFIG.heartColor);
    expect(sanitized.effects.liquidHearts).toBe(false);
    expect(sanitized.effects.toggleSquash).toBe(true);
  });

  it('ships mirrored sh_motion.css & sh_motion.js injected across Stitch, Next.js, and published stores', () => {
    const pubCss = fs.readFileSync(path.resolve(process.cwd(), 'public/static/sh_motion.css'), 'utf8');
    const stCss = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/sh_motion.css'), 'utf8');
    const pubJs = fs.readFileSync(path.resolve(process.cwd(), 'public/static/sh_motion.js'), 'utf8');
    const stJs = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/sh_motion.js'), 'utf8');

    expect(pubCss).toBe(stCss);
    expect(pubJs).toBe(stJs);
    expect(pubCss).toContain('prefers-reduced-motion: reduce');
    expect(pubJs).toContain('window.SellerHubMotion');
    expect(pubJs).toContain('burstLiquidHearts');
    expect(pubJs).toContain('glidePillTo');
    expect(pubJs).toContain('openOriginMenu');
    expect(pubJs).toContain('runWithButtonProgress');

    const stitchRenderer = fs.readFileSync(path.resolve(process.cwd(), 'lib/stitch-renderer.ts'), 'utf8');
    const layoutTsx = fs.readFileSync(path.resolve(process.cwd(), 'app/layout.tsx'), 'utf8');
    const pubRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/published/[...slug]/route.ts'), 'utf8');
    const publishTs = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/publish.ts'), 'utf8');
    const themeTab = fs.readFileSync(path.resolve(process.cwd(), 'components/editor/tabs/ThemeSettingsTab.tsx'), 'utf8');

    expect(stitchRenderer).toContain('/static/sh_motion.css');
    expect(stitchRenderer).toContain('/static/sh_motion.js');
    expect(layoutTsx).toContain('/static/sh_motion.css');
    expect(layoutTsx).toContain('/static/sh_motion.js');
    expect(pubRoute).toContain('/static/sh_motion.css');
    expect(pubRoute).toContain('/static/sh_motion.js');
    expect(publishTs).toContain('writeMotionConfigToPublishedDir');
    expect(themeTab).toContain('MotionStudioPanel');
  });
});
