import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { StoreBlueprintSchema } from '@/lib/schemas/blueprint';
import { ComponentRenderer } from '@/components/preview/ComponentRenderer';
import { COMPONENT_REGISTRY, getComponentDefinition } from '@/components/registry';

describe('Universal Published Stores & Builder Canvas Studio Suite', () => {
  const publishedDir = path.resolve(process.cwd(), 'published');
  const storeDirs = fs.readdirSync(publishedDir).filter((d) => fs.statSync(path.join(publishedDir, d)).isDirectory());

  it('1. Verifies all 8 published stores exist and contain all 11 canonical pages', () => {
    expect(storeDirs.length).toBeGreaterThanOrEqual(8);

    const requiredPages = [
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
    ];

    for (const store of storeDirs) {
      for (const page of requiredPages) {
        const pagePath = path.join(publishedDir, store, page);
        expect(fs.existsSync(pagePath), `Page ${page} must exist in store ${store}`).toBe(true);
      }
    }
  });

  it('2. Verifies all 8 published stores have Trust Ribbon, Specs Grid & Non-Jumping Carousel in PDP', () => {
    for (const store of storeDirs) {
      const pdpPath = path.join(publishedDir, store, 'product.html');
      const pdpHtml = fs.readFileSync(pdpPath, 'utf-8');
      const productsPath = path.join(publishedDir, store, 'data', 'products.json');
      const storeProducts = fs.existsSync(productsPath) ? JSON.parse(fs.readFileSync(productsPath, 'utf-8')) : [];

      if (Array.isArray(storeProducts) && storeProducts.length > 0 && !pdpHtml.includes('No Products Listed Yet')) {
        // Trust Ribbon
        expect(pdpHtml).toContain('product-detail-trust-ribbon');
        expect(pdpHtml).toContain('Guild Provenance');
        expect(pdpHtml).toContain('Insured Transit');

        // Specifications Grid
        expect(pdpHtml).toContain('product-detail-specs-body');

        // Fixed-aspect square image container and chevrons
        expect(pdpHtml).toContain('id="product-zoom-container"');
        expect(pdpHtml).toContain('aspect-square w-full');
        expect(pdpHtml).toContain('id="product-image-prev"');
        expect(pdpHtml).toContain('id="product-image-next"');
      } else {
        expect(pdpHtml).toContain('sovereign-product-detail-container');
      }

      // Store.js non-jumping smooth scroll
      const jsPath = path.join(publishedDir, store, 'assets/js/store.js');
      const jsCode = fs.readFileSync(jsPath, 'utf-8');
      expect(jsCode).toContain('thumbsContainer.scrollTo');
      expect(jsCode).not.toContain('targetThumb.scrollIntoView');
    }
  });

  it('3. Verifies ComponentRenderer immediately renders HTML & Bootstrap Studio overrides live on canvas', () => {
    const customNode = {
      id: 'node_custom_bs_test',
      type: 'hero',
      name: 'Customized Hero Banner',
      props: {
        hasHtmlOverride: true,
        htmlMarkup: '<div class="custom-card-test"><h2 class="display-4 text-emerald-400">Live Custom Bootstrap Header</h2><p class="lead">Crafted in studio</p></div>',
        bootstrapClasses: 'shadow-lg p-4 bg-slate-900 rounded-4',
        customCss: '.custom-card-test { border: 2px solid #10b981; }',
      },
      styles: { padding: '24px' },
      children: [],
    };

    const rendered = renderToStaticMarkup(
      React.createElement(ComponentRenderer as any, {
        node: customNode as any,
        interactive: true,
      })
    );

    // Verify sanitized HTML markup rendered live
    expect(rendered).toContain('Live Custom Bootstrap Header');
    expect(rendered).toContain('Crafted in studio');
    // Verify Bootstrap classes applied
    expect(rendered).toContain('shadow-lg p-4 bg-slate-900 rounded-4');
    // Verify Scoped Custom CSS rendered
    expect(rendered).toContain('.custom-card-test { border: 2px solid #10b981; }');
  });

  it('4. Verifies sampleStoreBlueprint includes all 11 canonical pages with complete header-to-footer sections', () => {
    const validation = StoreBlueprintSchema.safeParse(sampleStoreBlueprint);
    expect(validation.success).toBe(true);

    const pages = sampleStoreBlueprint.pages;
    expect(pages.length).toBe(11);

    const expectedPageIds = [
      'page_home',
      'page_shop',
      'page_product',
      'page_cart',
      'page_checkout',
      'page_contact',
      'page_about',
      'page_faq',
      'page_account',
      'page_login',
      'page_register',
    ];

    for (const expectedId of expectedPageIds) {
      const page = pages.find((p) => p.id === expectedId);
      expect(page, `Page with ID ${expectedId} must exist in blueprint`).toBeDefined();

      // Verify page has sections
      expect(page!.sections.length).toBeGreaterThanOrEqual(2);

      // Verify Header exists on the page
      const hasHeader = page!.sections.some((s) => s.type === 'header');
      expect(hasHeader, `Page ${expectedId} must contain a header section`).toBe(true);

      // Verify Footer exists on the page
      const hasFooter = page!.sections.some((s) => s.type === 'footer');
      expect(hasFooter, `Page ${expectedId} must contain a footer section`).toBe(true);
    }

    // Specifically verify page_product has the rich product-detail showcase
    const productPage = pages.find((p) => p.id === 'page_product')!;
    const hasPdp = productPage.sections.some((s) => s.type === 'product-detail');
    expect(hasPdp).toBe(true);

    // Specifically verify page_checkout has checkout-summary
    const checkoutPage = pages.find((p) => p.id === 'page_checkout')!;
    const hasCheckout = checkoutPage.sections.some((s) => s.type === 'checkout-summary');
    expect(hasCheckout).toBe(true);

    // Specifically verify page_account has user-account
    const accountPage = pages.find((p) => p.id === 'page_account')!;
    const hasAccount = accountPage.sections.some((s) => s.type === 'user-account');
    expect(hasAccount).toBe(true);
  });

  it('5. Verifies COMPONENT_REGISTRY includes product-detail, user-account, auth-portal, and checkout-form', () => {
    expect(getComponentDefinition('product-detail')).toBeDefined();
    expect(getComponentDefinition('user-account')).toBeDefined();
    expect(getComponentDefinition('auth-portal')).toBeDefined();
    expect(getComponentDefinition('checkout-form')).toBeDefined();
  });
});

