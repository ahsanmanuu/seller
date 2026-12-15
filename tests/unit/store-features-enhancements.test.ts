import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { getPromotionsForStore, validatePromoCode } from '@/lib/data/promotions';
import { getConfig, updateConfig } from '@/lib/data/ai-chat-config';
import { collectionListDefinition, categoryTileDefinition } from '@/components/registry/definitions/commerce';
import { generateStoreCss } from '@/lib/generator/css';
import { generateStoreJs } from '@/lib/generator/js';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';

describe('Store Enhancements Suite: Theme, Promos, Categories & AI Concierge', () => {
  describe('1. Store Promotions Engine', () => {
    it('should return available promotions for artisancrafts', async () => {
      const promos = await getPromotionsForStore('artisancrafts');
      expect(promos.length).toBeGreaterThan(0);
      expect(promos.some((p) => p.code === 'FESTIVE2026')).toBe(true);
      expect(promos.some((p) => p.code === 'GIHERITAGE')).toBe(true);
      expect(promos.some((p) => p.code === 'FREESHIP')).toBe(true);
    });

    it('should validate percentage discount promo code correctly', async () => {
      const result = await validatePromoCode('FESTIVE2026', 1000, 0, 'artisancrafts');
      expect(result.valid).toBe(true);
      expect(result.discountAmount).toBe(150); // 15% of 1000
      expect(result.offer?.discountType).toBe('percentage');
    });

    it('should validate fixed discount promo code correctly', async () => {
      const result = await validatePromoCode('ROYAL20', 2000, 0, 'artisancrafts');
      expect(result.valid).toBe(true);
      expect(result.discountAmount).toBe(200); // Fixed 200
      expect(result.offer?.discountType).toBe('fixed');
    });

    it('should reject invalid or expired promo code', async () => {
      const result = await validatePromoCode('INVALIDCODE999', 1000, 0, 'artisancrafts');
      expect(result.valid).toBe(false);
      expect(result.discountAmount).toBe(0);
    });
  });

  describe('2. AI Chat Configuration Studio Service', () => {
    it('should return default AI chat config for artisancrafts', async () => {
      const config = await getConfig('artisancrafts');
      expect(config.storeId).toBe('artisancrafts');
      expect(config.conciergeName).toBeTruthy();
      expect(config.enableVoice).toBe(true);
      expect(config.enableMediaUpload).toBe(true);
      expect(config.quickQuestions.length).toBeGreaterThan(0);
    });

    it('should update and persist AI chat config', async () => {
      const updated = await updateConfig('artisancrafts', {
        personaTone: 'warm-concierge',
        conciergeTitle: 'Master Guild Curator',
      });
      expect(updated.personaTone).toBe('warm-concierge');
      expect(updated.conciergeTitle).toBe('Master Guild Curator');

      const retrieved = await getConfig('artisancrafts');
      expect(retrieved.personaTone).toBe('warm-concierge');
      expect(retrieved.conciergeTitle).toBe('Master Guild Curator');
    });
  });

  describe('3. Category & Collection Registry Controls', () => {
    it('should expose collections control in collectionListDefinition', () => {
      const collectionsCtrl = collectionListDefinition.editableControls.find(
        (c) => c.name === 'collections'
      );
      expect(collectionsCtrl).toBeDefined();
      expect(collectionsCtrl?.type).toBe('collections');
    });

    it('should expose imageUrl control in categoryTileDefinition', () => {
      const imageCtrl = categoryTileDefinition.editableControls.find(
        (c) => c.name === 'imageUrl'
      );
      expect(imageCtrl).toBeDefined();
      expect(imageCtrl?.type).toBe('image');
    });
  });

  describe('4. Published Storefront Assets & Theme High-Contrast', () => {
    it('should include high contrast light and dark theme overrides in generated CSS', () => {
      const css = generateStoreCss(sampleStoreBlueprint.theme);
      // Light theme variables and overrides
      expect(css).toContain('[data-theme="light"]');
      expect(css).toContain('--color-background: #F8FAFC !important;');
      expect(css).toContain('--color-text: #0F172A !important;');
      expect(css).toContain('#checkout-available-promos');
      expect(css).toContain('#sovereign-ai-chat-drawer');

      // Dark theme variables and high-contrast inputs
      expect(css).toContain('[data-theme="dark"]');
      expect(css).toContain('--color-background: #090D16 !important;');
      expect(css).toContain('--color-border: #334155 !important;');
      expect(css).toContain('[data-theme="dark"] input:not');
      expect(css).toContain('background-color: #0B1120 !important;');
      expect(css).toContain('border: 1.5px solid #334155 !important;');
      expect(css).toContain('color: #FFFFFF !important;');
      expect(css).toContain('[data-theme="dark"] input:not([type="search"])::placeholder');
      expect(css).toContain('color: #94A3B8 !important;');
      expect(css).toContain('[data-theme="dark"] select option');
      expect(css).toContain('background-color: #0F172A !important;');

      // High-contrast text and labels in dark theme
      expect(css).toContain('[data-theme="dark"] label');
      expect(css).toContain('[data-theme="dark"] .text-slate-400');
      expect(css).toContain('[data-theme="dark"] .text-slate-500');
      expect(css).toContain('[data-theme="dark"] .product-tab-btn');
    });

    it('should omit visitor theme-toggle JS and sync surface contrast strictly from Builder theme', () => {
      const js = generateStoreJs();
      expect(js).not.toContain('function initThemeToggle()');
      expect(js).not.toContain('sovereign_theme');
      expect(js).toContain('syncSurfaceContrastTones()');
    });

    it('should have AI concierge widget and checkout promo tray without visitor theme toggle in published pages', () => {
      const publishedDir = path.join(process.cwd(), 'published', 'artisancrafts');
      if (fs.existsSync(publishedDir)) {
        const indexHtml = fs.readFileSync(path.join(publishedDir, 'index.html'), 'utf8');
        expect(indexHtml).toContain('id="sovereign-ai-chat-btn"');
        expect(indexHtml).toContain('id="sovereign-ai-chat-drawer"');
        expect(indexHtml).toContain('id="sovereign-chat-mic-btn"');
        expect(indexHtml).toContain('id="sovereign-chat-media-btn"');
        expect(indexHtml).toContain('id="sovereign-chat-tts-toggle"');
        expect(indexHtml).not.toContain('id="sovereign-theme-toggle"');
        expect(indexHtml).not.toContain('sovereign_theme');

        const checkoutHtml = fs.readFileSync(path.join(publishedDir, 'checkout.html'), 'utf8');
        expect(checkoutHtml).toContain('id="checkout-available-promos"');
        expect(checkoutHtml).toContain('id="checkout-active-coupon"');
        expect(checkoutHtml).toContain('id="checkout-coupon-remove"');
        expect(checkoutHtml).toContain('id="checkout-name"');
        expect(checkoutHtml).toContain('id="checkout-address"');

        const productHtml = fs.readFileSync(path.join(publishedDir, 'product.html'), 'utf8');
        expect(productHtml).toContain('product-tab-btn');
        expect(productHtml).toContain('product-tab-pane-desc');
        expect(productHtml).toContain('product-tab-pane-specs');
        expect(productHtml).toContain('product-tab-pane-manufacturing');
        expect(productHtml).toContain('product-provenance-container');
      }
    });
  });
});
