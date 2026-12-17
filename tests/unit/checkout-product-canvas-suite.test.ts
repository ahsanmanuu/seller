import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'vm';

describe('Checkout Experience, Product Details Showcase, and Canvas Toolbar', () => {
  const publishedDir = path.join(process.cwd(), 'published', 'artisancrafts');

  it('should generate product.html with full tabbed navigation (Description, Specifications, Provenance)', () => {
    const productHtmlPath = path.join(publishedDir, 'product.html');
    expect(fs.existsSync(productHtmlPath)).toBe(true);
    const html = fs.readFileSync(productHtmlPath, 'utf8');

    // Tab buttons
    expect(html).toContain('product-tabs-header');
    expect(html).toContain('data-product-tab="desc"');
    expect(html).toContain('data-product-tab="specs"');
    expect(html).toContain('data-product-tab="manufacturing"');

    // Panes
    expect(html).toContain('product-tab-pane-desc');
    expect(html).toContain('product-tab-pane-specs');
    expect(html).toContain('product-tab-pane-manufacturing');
    expect(html).toContain('product-provenance-container');

    // Specifications & trust attributes
    expect(html).toContain('product-specifications-grid');
    expect(html).toContain('product-spec-card');
    expect(html).toContain('product-manufacturing-grid');
    expect(html).toContain('product-warranty-grid');
    expect(html).toContain('product-detail-trust-ribbon');
  });

  it('should include Related Creations from Atelier grid below product details', () => {
    const productHtmlPath = path.join(publishedDir, 'product.html');
    const html = fs.readFileSync(productHtmlPath, 'utf8');

    expect(html).toContain('product-related-creations');
    expect(html).toContain('Related Creations from the Atelier');
    expect(html).toContain('product-related-grid');
  });

  it('should freeze enriched product specifications into data/products.json snapshot', () => {
    const productsJsonPath = path.join(publishedDir, 'data', 'products.json');
    expect(fs.existsSync(productsJsonPath)).toBe(true);
    const products = JSON.parse(fs.readFileSync(productsJsonPath, 'utf8'));

    expect(Array.isArray(products)).toBe(true);
    expect(products.length).toBeGreaterThan(0);

    const p = products.find((item: any) => item.material && item.dimensions && item.weight && item.craftTechnique) || products[0];
    expect(p).toBeDefined();
    expect(p).toHaveProperty('name');
    expect(p).toHaveProperty('description');
    expect(p).toHaveProperty('sku');
    expect(p).toHaveProperty('material');
    expect(p).toHaveProperty('dimensions');
    expect(p).toHaveProperty('weight');
    expect(p).toHaveProperty('origin');
    expect(p).toHaveProperty('craftTechnique');
    expect(p).toHaveProperty('dispatchTime');
  });

  it('should generate checkout.html with saved address selector, map location picker, and billing details', () => {
    const checkoutHtmlPath = path.join(publishedDir, 'checkout.html');
    expect(fs.existsSync(checkoutHtmlPath)).toBe(true);
    const html = fs.readFileSync(checkoutHtmlPath, 'utf8');

    // Saved addresses ribbon & Map picker
    expect(html).toContain('checkout-saved-addresses-list');
    expect(html).toContain('btn-checkout-map-picker');
    expect(html).toContain('checkout-map-modal');

    // Separate billing address toggle & fields
    expect(html).toContain('checkout-same-billing');
    expect(html).toContain('checkout-billing-fields');
    expect(html).toContain('billing-name');
    expect(html).toContain('billing-address');

    // Checkout Recommendations / Upsell Box
    expect(html).toContain('checkout-upsells-box');
    expect(html).toContain('checkout-upsells-list');
  });

  it('should compile valid JavaScript for store.js with checkout steppers and tab interactions', () => {
    const storeJsPath = path.join(publishedDir, 'assets', 'js', 'store.js');
    expect(fs.existsSync(storeJsPath)).toBe(true);
    const js = fs.readFileSync(storeJsPath, 'utf8');

    // Syntax validation via Node VM
    expect(() => new vm.Script(js)).not.toThrow();

    // Contains quantity stepper and delete controls
    expect(js).toContain('checkout-qty-minus');
    expect(js).toContain('checkout-qty-plus');
    expect(js).toContain('checkout-remove-item');

    // Contains saved address logic
    expect(js).toContain('checkoutSavedAddresses');
    expect(js).toContain('checkout-saved-addresses-list');

    // Contains map location picker logic
    expect(js).toContain('checkout-map-modal');
    expect(js).toContain('btn-apply-map-location');

    // Contains product tabs logic
    expect(js).toContain('product-tab-btn');
    expect(js).toContain('product-tab-pane-');
    expect(js).toContain('product-related-grid');

    // Contains checkout upsell recommendations logic
    expect(js).toContain('checkout-upsells-list');
    expect(js).toContain('btn-checkout-upsell-add');
  });
});

