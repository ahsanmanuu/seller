import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { productsService } from '@/lib/data/products';
import { inventoryService } from '@/lib/data/inventory';
import { productGridDefinition, productCardDefinition } from '@/components/registry/definitions/commerce';
import { createDataSnapshot } from '@/lib/generator/data-snapshot';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { ComponentNode } from '@/lib/schemas/blueprint';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

describe('Builder Commerce Data Source & URL Imports Mapping Suite', () => {
  it('1. productsService.list() returns live catalog products including URL imports with normalized rupees and paise prices', async () => {
    const products = await productsService.list();
    expect(products.length).toBeGreaterThan(0);

    const imported = products.find((p) => p.id === 'prod_imp_mwf5dz4a') || products.find((p) => p.importedFrom === 'URL_IMPORT');
    expect(imported).toBeDefined();
    expect(imported?.name).toBeTruthy();
    expect(imported?.title).toBe(imported?.name);
    expect(imported?.basePrice).toBe(34490); // In Rupees
    expect(imported?.price).toBe(3449000); // In Paise
    expect(Array.isArray(imported?.images)).toBe(true);
    expect(imported?.images.length).toBeGreaterThanOrEqual(1);
    expect(imported?.importedFrom).toBe('URL_IMPORT');
  });

  it('2. productsService.list({ importedOnly: true }) filters exclusively to imported products', async () => {
    const importedProducts = await productsService.list({ importedOnly: true });
    expect(importedProducts.length).toBeGreaterThanOrEqual(1);
    for (const p of importedProducts) {
      expect(p.importedFrom === 'URL_IMPORT' || p.id.startsWith('prod_imp_')).toBe(true);
    }
  });

  it('3. inventoryService.list() resolves inventory stock status for catalog and URL-imported products', async () => {
    const inventory = await inventoryService.list();
    expect(inventory.length).toBeGreaterThan(0);

    const impInv = inventory.find((i) => i.productId === 'prod_imp_mwf5dz4a');
    expect(impInv).toBeDefined();
    expect(impInv?.stockQuantity).toBeGreaterThan(0);
    expect(['in_stock', 'low_stock']).toContain(impInv?.stockStatus);
  });

  it('4. productGridDefinition renderer honors node.dataBinding for URL imports and renders badges & formatted INR prices', async () => {
    const products = await productsService.list();
    const inventory = await inventoryService.list();

    const node: ComponentNode = {
      id: 'node_test_grid',
      type: 'product-grid',
      name: 'Curated Showcase',
      props: {
        title: 'Recently Added URL Imports',
        limit: 4,
      },
      styles: {},
      dataBinding: {
        source: 'recent_imports',
        limit: 4,
        sort: 'newest',
        filter: {
          importedOnly: true,
        },
      },
    };

    const rendered = productGridDefinition.renderer({
      node,
      dataContext: {
        products,
        inventory,
        settings: { currency: 'INR' },
      } as any,
    });

    const markup = renderToStaticMarkup(rendered as React.ReactElement);
    expect(markup).toContain('Recently Added URL Imports');
    expect(markup).toContain('Voltas 2026 Model');
    expect(markup).toContain('star');
    expect(markup).toContain('Imported');
    expect(markup).toContain('₹34,490');
    expect(markup).toContain('https://mypbvymvbtbzqwjlytcn.supabase.co');
  });

  it('5. productCardDefinition resolves bound URL-imported product and displays correct pricing and thumbnail', async () => {
    const products = await productsService.list();
    const inventory = await inventoryService.list();

    const node: ComponentNode = {
      id: 'node_test_single_card',
      type: 'product-card',
      name: 'Single Product Card',
      props: {
        productId: 'prod_imp_mwf5dz4a',
      },
      styles: {},
      dataBinding: {
        source: 'products',
        map: {
          productId: 'prod_imp_mwf5dz4a',
        },
      },
    };

    const rendered = productCardDefinition.renderer({
      node,
      dataContext: {
        products,
        inventory,
        settings: { currency: 'INR' },
      } as any,
    });

    const markup = renderToStaticMarkup(rendered as React.ReactElement);
    expect(markup).toContain('Voltas 2026 Model');
    expect(markup).toContain('₹34,490');
    expect(markup).toContain('★ Imported');
  });

  it('6. createDataSnapshot includes URL-imported products and writes them to published store snapshot and static HTML', async () => {
    const snapshot = await createDataSnapshot(sampleStoreBlueprint);
    expect(snapshot.products.length).toBeGreaterThan(0);

    const impProduct = snapshot.products.find((p) => p.id === 'prod_imp_mwf5dz4a');
    expect(impProduct).toBeDefined();
    expect(impProduct?.name).toContain('Voltas 2026 Model');
    expect(impProduct?.importedFrom).toBe('URL_IMPORT');
    expect(impProduct?.price).toBe(3449000);

    // Verify published/artisancrafts/data/products.json & shop.html reflect the published snapshot
    const publishedProductsPath = path.resolve(process.cwd(), 'published', 'artisancrafts', 'data', 'products.json');
    expect(fs.existsSync(publishedProductsPath)).toBe(true);
    const publishedProducts = JSON.parse(fs.readFileSync(publishedProductsPath, 'utf8'));
    const pubImp = publishedProducts.find((p: any) => p.id === 'prod_imp_mwf5dz4a');
    expect(pubImp).toBeDefined();
    expect(pubImp.name).toContain('Voltas 2026 Model');
    expect(pubImp.basePrice).toBe(34490);

    const shopHtmlPath = path.resolve(process.cwd(), 'published', 'artisancrafts', 'shop.html');
    expect(fs.existsSync(shopHtmlPath)).toBe(true);
    const shopHtml = fs.readFileSync(shopHtmlPath, 'utf8');
    expect(shopHtml).toContain('sovereign-products-grid');
    expect(shopHtml).toContain('product.html?id=');
  });
});

