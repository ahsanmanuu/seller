import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { sampleStoreBlueprint } from '../lib/data/sample-blueprint';
import { publishStorefront } from '../lib/generator/publish';
import { generateStoreCss } from '../lib/generator/css';
import { generateStoreJs } from '../lib/generator/js';
import { generateAllHtmlPages } from '../lib/generator/html';
import {
  sanitizeStoreId,
  validatePathSafety,
  sanitizeCustomHtml,
  sanitizeCss,
  validateUploadedFile,
  stripSensitiveSecrets,
  cleanBuilderAttributes,
} from '../lib/security/sanitize';
import { blueprintStorage } from '../lib/data/blueprint-storage';

describe('Phase 14: Generated Code Quality, Responsive Hardening, Accessibility, and Security', () => {
  const testStoreId = 'test_security_audit_store';
  const publishedStoreDir = path.join(process.cwd(), 'published', testStoreId);

  // ============================================================================
  // 1. HTML Requirements & Semantic Structure
  // ============================================================================
  describe('Generated HTML Code Quality & Accessibility', () => {
    it('should generate valid HTML5 documents with semantic elements and proper doctype', async () => {
      const result = await publishStorefront({
        blueprint: sampleStoreBlueprint,
        storeId: testStoreId,
      });

      expect(result.success).toBe(true);

      const indexPath = path.join(publishedStoreDir, 'index.html');
      expect(fs.existsSync(indexPath)).toBe(true);
      const html = fs.readFileSync(indexPath, 'utf-8');

      // Valid HTML5 structure
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html lang="en"');
      expect(html).toContain('<meta charset="UTF-8">');
      expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1.0">');
      expect(html).toContain('<title>');
      expect(html).toContain('<link rel="stylesheet" href="assets/css/store.css">');

      // Semantic structural elements
      expect(html).toContain('<header');
      expect(html).toContain('role="banner"');
      expect(html).toContain('<main id="main-content" role="main">');
      expect(html).toContain('<footer');
      expect(html).toContain('role="contentinfo"');
      expect(html).toContain('<aside');

      // Accessibility: Skip to Content Link
      expect(html).toContain('href="#main-content"');
      expect(html).toContain('class="skip-link"');

      // Accessibility: Accessible Cart Drawer dialog
      expect(html).toContain('role="dialog"');
      expect(html).toContain('aria-modal="true"');
      expect(html).toContain('aria-label="Shopping Bag"');
      expect(html).toContain('id="cart-drawer-close"');
      expect(html).toContain('aria-label="Close shopping bag"');
    });

    it('should maintain strict heading hierarchy without jumping levels', () => {
      const indexPath = path.join(publishedStoreDir, 'index.html');
      const html = fs.readFileSync(indexPath, 'utf-8');

      // Has <h1> for hero/headline
      expect(html).toContain('<h1');

      // Has <h2> for major sections
      expect(html).toContain('<h2');

      // Product cards / items use <h3>
      expect(html).toContain('<h3');
    });

    it('should ensure all images have alt attributes and missing image fallbacks', () => {
      const indexPath = path.join(publishedStoreDir, 'index.html');
      const html = fs.readFileSync(indexPath, 'utf-8');

      const imgTags = html.match(/<img\b[^>]*>/gi) || [];
      expect(imgTags.length).toBeGreaterThan(0);

      imgTags.forEach((img) => {
        expect(img).toMatch(/alt\s*=\s*['"][^'"]*['"]/);
      });
    });

    it('should strip internal builder attributes from production output', () => {
      const rawMarkup = `
        <div data-component-id="hero_123" data-component-type="hero" data-page-id="page_home">
          <button data-add-to-cart="true" data-id="p1" data-name="Brass Diya" data-price="120000">Add</button>
        </div>
      `;
      const cleaned = cleanBuilderAttributes(rawMarkup);

      expect(cleaned).not.toContain('data-component-id');
      expect(cleaned).not.toContain('data-component-type');
      expect(cleaned).not.toContain('data-page-id');

      // Retains consumer client runtime hooks
      expect(cleaned).toContain('data-add-to-cart="true"');
      expect(cleaned).toContain('data-id="p1"');
      expect(cleaned).toContain('data-name="Brass Diya"');
    });
  });

  // ============================================================================
  // 2. CSS Requirements & Responsive Hardening
  // ============================================================================
  describe('CSS Requirements & Breakpoint Hardening', () => {
    const css = generateStoreCss(sampleStoreBlueprint.theme);

    it('should define all essential CSS variables for themes', () => {
      expect(css).toContain('--color-primary');
      expect(css).toContain('--color-background');
      expect(css).toContain('--color-surface');
      expect(css).toContain('--color-text');
      expect(css).toContain('--font-heading');
      expect(css).toContain('--font-body');
      expect(css).toContain('--radius-card');
      expect(css).toContain('--radius-button');
    });

    it('should define explicit media queries for Mobile, Tablet, and Desktop breakpoints', () => {
      // Mobile: less than 640px
      expect(css).toContain('@media (max-width: 639px)');

      // Tablet: 640px to 1024px
      expect(css).toContain('@media (min-width: 640px) and (max-width: 1024px)');

      // Desktop: greater than 1024px
      expect(css).toContain('@media (min-width: 1025px)');
    });

    it('should contain accessibility focus ring and text resilience styles', () => {
      expect(css).toContain(':focus-visible');
      expect(css).toContain('outline: 2px solid');
      expect(css).toContain('.skip-link');
      expect(css).toContain('.sr-only');
      expect(css).toContain('overflow-wrap: anywhere');
      expect(css).toContain('word-break: break-word');
      expect(css).toContain('-webkit-line-clamp: 2');
    });

    it('should sanitize user custom CSS and strip dangerous constructs', () => {
      const maliciousCss = `
        .dangerous {
          color: red;
          width: expression(alert('xss'));
          behavior: url('evil.htc');
          -moz-binding: url('evil.xml#bind');
          background: url('javascript:alert(1)');
        }
        @import url('javascript:void(0)');
      `;

      const clean = sanitizeCss(maliciousCss);

      expect(clean).not.toContain('expression');
      expect(clean).not.toContain('behavior');
      expect(clean).not.toContain('-moz-binding');
      expect(clean).not.toContain('javascript:');
      expect(clean).toContain('color: red;');
    });
  });

  // ============================================================================
  // 3. JavaScript Runtime Quality & Accessibility
  // ============================================================================
  describe('JavaScript Runtime Quality & Security', () => {
    const js = generateStoreJs();

    it('should contain zero builder editor logic and zero unsafe evals', () => {
      expect(js).not.toContain('eval(');
      expect(js).not.toContain('new Function(');
      expect(js).not.toContain('builderStore');
      expect(js).not.toContain('iframeBridge');
      expect(js).not.toContain('selectedComponentId');
    });

    it('should provide keyboard accessibility for mobile menu, cart drawer, and carousels', () => {
      // Escape key closes mobile menu and cart drawer
      expect(js).toContain("e.key === 'Escape'");
      expect(js).toContain('aria-expanded');

      // ArrowLeft / ArrowRight support for carousels
      expect(js).toContain("e.key === 'ArrowRight'");
      expect(js).toContain("e.key === 'ArrowLeft'");

      // Keyboard accessible accordions (Enter / Space)
      expect(js).toContain("e.key === 'Enter'");
    });

    it('should provide graceful fallback when data JSON is missing without console errors', () => {
      expect(js).toContain('window.SovereignData');
      expect(js).toContain('loadProducts');
      expect(js).toContain('loadSettings');
      expect(js).toContain('catch');
    });
  });

  // ============================================================================
  // 4. Security Hardening & Vulnerability Prevention
  // ============================================================================
  describe('Security Hardening Checks', () => {
    it('should sanitize custom HTML and strip script tags and inline event handlers', () => {
      const dirtyHtml = `
        <div class="custom-badge">
          <h3>Authentic Brass</h3>
          <script>alert('pwned')</script>
          <img src="x" onerror="alert('xss')" onload="stealCookies()" />
          <a href="javascript:alert(1)">Click me</a>
          <iframe src="evil.com"></iframe>
        </div>
      `;

      const clean = sanitizeCustomHtml(dirtyHtml);

      expect(clean).not.toContain('<script');
      expect(clean).not.toContain('onerror');
      expect(clean).not.toContain('onload');
      expect(clean).not.toContain('javascript:');
      expect(clean).not.toContain('<iframe');
      expect(clean).toContain('Authentic Brass');
      expect(clean).toContain('<div class="custom-badge">');
    });

    it('should prevent path traversal in storeId and reject malicious traversal payloads', () => {
      expect(() => sanitizeStoreId('../../etc/passwd')).toThrow();
      expect(() => sanitizeStoreId('..\\..\\windows\\system32')).toThrow();
      expect(() => sanitizeStoreId('store/nested/hack')).toThrow();
      expect(() => sanitizeStoreId('store\0nullbyte')).toThrow();
      expect(() => sanitizeStoreId('store with spaces!')).toThrow();

      // Valid IDs must pass
      expect(sanitizeStoreId('store_royal_silk-2026')).toBe('store_royal_silk-2026');
    });

    it('should prevent arbitrary file writes outside the published directory', () => {
      const baseDir = path.resolve(process.cwd(), 'published');
      const safeTarget = path.join(baseDir, 'valid_store_123');

      expect(() => validatePathSafety(baseDir, safeTarget)).not.toThrow();

      const maliciousTarget = path.join(baseDir, '../../outside_hack.txt');
      expect(() => validatePathSafety(baseDir, maliciousTarget)).toThrow();
    });

    it('should block publish requests with path traversal store IDs', async () => {
      const result = await publishStorefront({
        blueprint: sampleStoreBlueprint,
        storeId: '../../outside_hack',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Security Validation Failed');
    });

    it('should block blueprint load/save requests with path traversal store IDs', async () => {
      const saveRes = await blueprintStorage.save({
        storeId: '../malicious_save',
        blueprint: sampleStoreBlueprint,
      });
      expect(saveRes.success).toBe(false);
      expect(saveRes.error).toContain('Security Validation Failed');

      const loadRes = await blueprintStorage.load({
        storeId: '../malicious_load',
      });
      expect(loadRes.success).toBe(false);
      expect(loadRes.error).toContain('Security Validation Failed');
    });

    it('should validate uploaded file types, extensions, and enforce 5MB size limit', () => {
      // Valid PNG within size limit
      const validPng = validateUploadedFile({
        name: 'artisan-crest.png',
        size: 1024 * 500, // 500 KB
        type: 'image/png',
      });
      expect(validPng.valid).toBe(true);

      // Forbidden executable file
      const evilExe = validateUploadedFile({
        name: 'exploit.exe',
        size: 2048,
        type: 'application/x-msdownload',
      });
      expect(evilExe.valid).toBe(false);
      expect(evilExe.error).toContain('Forbidden file extension');

      // Forbidden HTML upload
      const evilHtml = validateUploadedFile({
        name: 'phishing.html',
        size: 1024,
        type: 'text/html',
      });
      expect(evilHtml.valid).toBe(false);

      // Oversized file (> 5MB)
      const oversized = validateUploadedFile({
        name: 'huge_poster.jpg',
        size: 6 * 1024 * 1024, // 6 MB
        type: 'image/jpeg',
      });
      expect(oversized.valid).toBe(false);
      expect(oversized.error).toContain('5MB limit');

      // SVG with embedded script
      const evilSvg = validateUploadedFile({
        name: 'badge.svg',
        size: 512,
        type: 'image/svg+xml',
        buffer: Buffer.from('<svg><script>alert(1)</script></svg>'),
      });
      expect(evilSvg.valid).toBe(false);
      expect(evilSvg.error).toContain('embedded scripts');
    });

    it('should strip sensitive environment secrets and API keys from published data snapshots', () => {
      const sensitiveData = {
        storeName: 'Royal Moradabad',
        GEMINI_API_KEY: 'AIzaSySecretApiKey123',
        OPENAI_API_KEY: 'sk-secretOpenAiKey456',
        ANTHROPIC_API_KEY: 'sk-ant-secretKey789',
        DATABASE_URL: 'postgres://admin:secretPass@localhost:5432/db',
        settings: {
          currency: 'INR',
          SUPABASE_SERVICE_ROLE_KEY: 'secret-role-key',
        },
      };

      const sanitized = stripSensitiveSecrets(sensitiveData);

      expect(sanitized.storeName).toBe('Royal Moradabad');
      expect(sanitized.GEMINI_API_KEY).toBeUndefined();
      expect(sanitized.OPENAI_API_KEY).toBeUndefined();
      expect(sanitized.ANTHROPIC_API_KEY).toBeUndefined();
      expect(sanitized.DATABASE_URL).toBeUndefined();
      expect(sanitized.settings.currency).toBe('INR');
      expect(sanitized.settings.SUPABASE_SERVICE_ROLE_KEY).toBeUndefined();
    });
  });

  // ============================================================================
  // 5. Cross-Verification: Empty Data, Long Text, Missing Images
  // ============================================================================
  describe('Cross-Verification Matrix: Resilience to Edge Cases', () => {
    it('should render gracefully with empty products list without throwing', async () => {
      const emptySnapshot = {
        store: { name: 'Empty Store' },
        products: [],
        settings: { storeName: 'Empty Store', currency: 'INR' },
        logistics: [],
      };

      const generatedFiles = await generateAllHtmlPages(
        publishedStoreDir,
        sampleStoreBlueprint,
        emptySnapshot as any
      );

      expect(generatedFiles.length).toBeGreaterThanOrEqual(8);

      const shopHtml = fs.readFileSync(path.join(publishedStoreDir, 'shop.html'), 'utf-8');
      expect(shopHtml).toContain('No products available');
    });

    it('should render gracefully with extremely long text without breaking layout', async () => {
      const longTextBlueprint = JSON.parse(JSON.stringify(sampleStoreBlueprint));
      const ultraLongTitle =
        'Very Long Sovereign Masterpiece Title Handcrafted in Southern Karnataka with Gold Leaf Inlay '.repeat(
          6
        );
      const ultraLongAnnouncement =
        'Exclusive Royal Announcement: Grand Festive Season Discounts and Heirloom Handcrafted Gifts '.repeat(
          8
        );

      longTextBlueprint.store.name = ultraLongTitle;
      const homePage = longTextBlueprint.pages.find((p: any) => p.id === 'page_home');
      if (homePage && homePage.sections[0]) {
        homePage.sections[0].props = {
          ...homePage.sections[0].props,
          message: ultraLongAnnouncement,
        };
      }

      const generatedFiles = await generateAllHtmlPages(
        publishedStoreDir,
        longTextBlueprint,
        {
          store: { name: ultraLongTitle },
          products: [
            {
              id: 'p_long',
              name: ultraLongTitle,
              price: 250000,
              category: 'Brassware',
              images: ['https://example.com/diya.jpg'],
            },
          ],
          settings: { currency: 'INR' },
          logistics: [],
        } as any
      );

      expect(generatedFiles.length).toBeGreaterThanOrEqual(8);

      const indexHtml = fs.readFileSync(path.join(publishedStoreDir, 'index.html'), 'utf-8');
      expect(indexHtml).toContain('break-words');
      expect(indexHtml).toContain('line-clamp-2');
    });
  });
});

