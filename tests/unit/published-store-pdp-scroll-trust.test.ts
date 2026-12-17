import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { productGridDefinition, productCardDefinition } from '@/components/registry/definitions/commerce';
import { createDataSnapshot } from '@/lib/generator/data-snapshot';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { ComponentNode } from '@/lib/schemas/blueprint';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

describe('Published Store PDP, Progressive Infinite Scroll, Trust Features & Specs Suite', () => {
  const publishedDir = path.resolve(process.cwd(), 'published', 'artisancrafts');
  const productsJsonPath = path.join(publishedDir, 'data', 'products.json');
  const productHtmlPath = path.join(publishedDir, 'product.html');
  const storeJsPath = path.join(publishedDir, 'assets', 'js', 'store.js');

  it('1. published/artisancrafts/data/products.json preserves enriched specifications and trust fields for URL-imported products', () => {
    expect(fs.existsSync(productsJsonPath)).toBe(true);
    const raw = fs.readFileSync(productsJsonPath, 'utf-8');
    const products = JSON.parse(raw);
    expect(Array.isArray(products)).toBe(true);
    expect(products.length).toBeGreaterThan(0);

    const imported = products.find((p: any) => p.id === 'prod_imp_mwf5dz4a') || products.find((p: any) => p.importedFrom === 'URL_IMPORT' && p.giTagStatus);
    expect(imported).toBeDefined();

    // Verify strike-through comparePrice / baseMrp is present and greater than selling price
    expect(imported.price).toBeGreaterThan(0);
    expect(imported.comparePrice).toBeGreaterThan(imported.price);
    expect(imported.baseMrp).toBeGreaterThan(imported.basePrice);

    // Verify rich e-commerce trust features
    expect(imported.warranty).toBeTruthy();
    expect(imported.returnPolicy).toBeTruthy();
    expect(imported.isCodAvailable).toBe(true);
    expect(imported.dispatchTime).toBeTruthy();
    expect(imported.deliveryTime).toBeTruthy();
    expect(imported.storeAssuredTag).toBeTruthy();
    expect(imported.materialIcon).toBeTruthy();

    // Verify Provenance fields
    expect(imported.material).toBeTruthy();
    expect(imported.craftTechnique).toBeTruthy();
    expect(imported.origin).toBeTruthy();
    expect(imported.giTagStatus).toBeTruthy();
    expect(imported.artisanGuild).toBeTruthy();
    expect(imported.careInstructions).toBeTruthy();
    expect(imported.certifiedPurity).toBeTruthy();

    // Verify specifications dictionary is preserved and not omitted
    expect(imported.specifications).toBeDefined();
    expect(typeof imported.specifications).toBe('object');
    expect(Object.keys(imported.specifications).length).toBeGreaterThanOrEqual(10);
    expect(imported.specifications['Material']).toBeTruthy();
    expect(imported.specifications['Dimensions']).toBeTruthy();
    expect(imported.specifications['Warranty']).toBeTruthy();
    expect(imported.specifications['Return Policy']).toBeTruthy();
  });

  it('2. product.html has all required PDP elements: strike-through MRP, savings badge, trust ribbon, delivery estimate, dynamic specs grid, and provenance container', () => {
    expect(fs.existsSync(productHtmlPath)).toBe(true);
    const html = fs.readFileSync(productHtmlPath, 'utf-8');

    // Strike-through MRP & savings
    expect(html).toContain('product-detail-compare-price');
    expect(html).toContain('product-detail-discount-badge');
    expect(html).toContain('product-detail-savings-amount');

    // Trust ribbon
    expect(html).toContain('product-detail-trust-ribbon');
    expect(html).toContain('product-trust-assured');
    expect(html).toContain('product-trust-return');
    expect(html).toContain('product-trust-cod');
    expect(html).toContain('product-trust-warranty');

    // Express delivery date estimate
    expect(html).toContain('product-delivery-estimate-card');
    expect(html).toContain('product-delivery-date');
    expect(html).toContain('product-dispatch-subtext');

    // Dynamic specifications grid & provenance container
    expect(html).toContain('product-specifications-grid');
    expect(html).toContain('product-provenance-container');
    expect(html).toContain('provenance-gi-title');
  });

  it('3. store.js implements progressive loading skeleton shadow, infinite scroll, dynamic "View All" context, and PDP dynamic hydration', () => {
    expect(fs.existsSync(storeJsPath)).toBe(true);
    const js = fs.readFileSync(storeJsPath, 'utf-8');

    // Progressive loading shadow skeleton
    expect(js).toContain('sovereign-progressive-loader');
    expect(js).toContain('product-skeleton-card');
    expect(js).toContain('animate-pulse');

    // Infinite scroll with IntersectionObserver and scroll sentinel
    expect(js).toContain('sovereign-scroll-sentinel');
    expect(js).toContain('IntersectionObserver');

    // Context-aware "View All" link
    expect(js).toContain('View All');
    expect(js).toContain('Showing all');
    expect(js).toContain('View All Products');

    // PDP hydration logic
    expect(js).toContain('product-detail-discount-badge');
    expect(js).toContain('product-detail-savings-amount');
    expect(js).toContain('product-trust-assured');
    expect(js).toContain('product-trust-return');
    expect(js).toContain('product-trust-cod');
    expect(js).toContain('product-trust-warranty');
    expect(js).toContain('product-specifications-grid');
    expect(js).toContain('product-provenance-container');
    expect(js).toContain('product-delivery-date');
  });

  it('4. Builder commerce definitions provide configurable trust props and render strike-through MRP, savings, material icons, and trust badges', () => {
    // Check productGridDefinition defaultProps controls
    expect(productGridDefinition.defaultProps.showMrpStrikeThrough).toBeDefined();
    expect(productGridDefinition.defaultProps.showAssuredTag).toBeDefined();
    expect(productGridDefinition.defaultProps.showMaterialIcon).toBeDefined();
    expect(productGridDefinition.defaultProps.showCodBadge).toBeDefined();
    expect(productGridDefinition.defaultProps.showDeliveryTime).toBeDefined();
    expect(productGridDefinition.defaultProps.showReturnBadge).toBeDefined();
    expect(productGridDefinition.defaultProps.showWarrantyBadge).toBeDefined();

    // Check productCardDefinition defaultProps controls
    expect(productCardDefinition.defaultProps.showMrpStrikeThrough).toBeDefined();
    expect(productCardDefinition.defaultProps.showAssuredTag).toBeDefined();
    expect(productCardDefinition.defaultProps.showMaterialIcon).toBeDefined();
    expect(productCardDefinition.defaultProps.showCodBadge).toBeDefined();
    expect(productCardDefinition.defaultProps.showReturnBadge).toBeDefined();
    expect(productCardDefinition.defaultProps.showWarrantyBadge).toBeDefined();

    // Verify renderer produces markup with trust and MRP features
    const mockProduct = {
      id: 'mock_test_pdp',
      name: 'Moradabad Royal Brass Aftaba',
      price: 450000,
      basePrice: 4500,
      comparePrice: 620000,
      baseMrp: 6200,
      currency: 'INR',
      category: 'Brassware & Metal Craft',
      images: ['https://example.com/brass.jpg'],
      material: 'Moradabad Brass',
      materialIcon: '🪙',
      warranty: '1-Year Warranty',
      returnPolicy: '7-Day Returns',
      isCodAvailable: true,
      dispatchTime: 'Dispatches in 24 hrs',
      deliveryTime: 'Free Delivery in 3-5 days',
      storeAssuredTag: 'Artisan Assured',
    };

    const node: ComponentNode = {
      id: 'test_commerce_grid',
      type: 'product-grid',
      name: 'Test Grid',
      props: {
        showMrpStrikeThrough: true,
        showAssuredTag: true,
        showMaterialIcon: true,
        showCodBadge: true,
        showDeliveryTime: true,
        showReturnBadge: true,
        showWarrantyBadge: true,
      },
      styles: {},
    };

    const rendered = productGridDefinition.renderer({
      node,
      dataContext: {
        products: [mockProduct],
        inventory: [{ productId: 'mock_test_pdp', stockQuantity: 15, stockStatus: 'in_stock' }],
        settings: { currency: 'INR' },
      } as any,
    });

    const markup = renderToStaticMarkup(rendered as React.ReactElement);
    expect(markup).toContain('Moradabad Royal Brass Aftaba');
    expect(markup).toContain('₹4,500'); // Selling price
    expect(markup).toContain('₹6,200'); // Strike-through MRP
    expect(markup).toContain('-27%'); // Savings discount badge on card
    expect(markup).toContain('Artisan Assured'); // Assured shield
    expect(markup).toContain('auto_awesome'); // Material icon
    expect(markup).toContain('Moradabad Brass');
    expect(markup).toContain('COD'); // COD badge
    expect(markup).toContain('Ships 24–48h'); // Dispatch timeline
    expect(markup).toContain('7-Day Easy Returns'); // Return policy badge
  });

  it('5. dataSnapshot pipeline automatically calculates effectiveMrpRupees and enriches all artisan provenance and trust fields', async () => {
    const snapshot = await createDataSnapshot(sampleStoreBlueprint);
    expect(snapshot.products.length).toBeGreaterThan(0);

    for (const prod of snapshot.products) {
      expect(prod.price).toBeGreaterThan(0);
      expect(prod.effectiveMrpRupees).toBeGreaterThanOrEqual(prod.priceRupees || Math.round(prod.price / 100));
      expect(prod.storeAssuredTag).toBeTruthy();
      expect(prod.materialIcon).toBeTruthy();
      expect(prod.returnPolicy).toBeTruthy();
      expect(prod.dispatchTime).toBeTruthy();
      expect(prod.deliveryTime).toBeTruthy();
      expect(prod.isCodAvailable).toBeDefined();
      expect(prod.specifications).toBeDefined();
    }
  });
});
