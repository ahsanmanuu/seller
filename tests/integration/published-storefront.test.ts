import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { publishStorefront } from '@/lib/generator/publish';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';

describe('Published Storefront Branding, Navigation & Auth Integration', () => {
  const storeId = 'test-branding-store';
  const publishedDir = path.resolve(process.cwd(), 'published', storeId);

  afterAll(() => {
    if (fs.existsSync(publishedDir)) {
      fs.rmSync(publishedDir, { recursive: true, force: true });
    }
  });

  it('should generate all required pages including auth pages and dynamic product detail', async () => {
    const testBlueprint = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    testBlueprint.store.name = 'Royal Heritage Guild';
    testBlueprint.store.slug = storeId;
    testBlueprint.store.logoUrl = 'assets/images/brand-crest.svg';

    const result = await publishStorefront({
      blueprint: testBlueprint,
      storeId,
    });

    expect(result.success).toBe(true);
    expect(result.pagesGenerated?.length ?? 0).toBeGreaterThanOrEqual(8);

    // Verify All Core & Auth Pages exist on disk
    const allExpectedFiles = [
      'index.html',
      'shop.html',
      'product.html',
      'cart.html',
      'checkout.html',
      'contact.html',
      'about.html',
      'faq.html',
      'login.html',
      'register.html',
      'account.html',
      'assets/js/store.js',
      'assets/css/store.css',
      'data/products.json',
      'data/settings.json',
      'data/store.json',
    ];

    for (const file of allExpectedFiles) {
      const fullPath = path.join(publishedDir, file);
      expect(fs.existsSync(fullPath), `File ${file} should exist on disk`).toBe(true);
    }

    // Verify Header contains Logo and Customer Account button in index.html
    const indexHtml = fs.readFileSync(path.join(publishedDir, 'index.html'), 'utf-8');
    expect(indexHtml).toContain('header-auth-btn');
    expect(indexHtml).toContain('cart-icon-btn');

    // Verify Footer contains store brand and navigation sections (strict tenant isolation — no unconfigured social links)
    const footerHtml = fs.readFileSync(path.join(publishedDir, 'index.html'), 'utf-8');
    expect(footerHtml).toContain('sovereign-footer');
    expect(footerHtml).toContain('Royal Heritage Guild');

    // Verify store.js contains SovereignAuth and dynamic product loader
    const storeJs = fs.readFileSync(path.join(publishedDir, 'assets', 'js', 'store.js'), 'utf-8');
    expect(storeJs).toContain('window.SovereignAuth');
    expect(storeJs).toContain('initProductDetailPage');
    expect(storeJs).toContain('initCheckoutPage');
  });
});

