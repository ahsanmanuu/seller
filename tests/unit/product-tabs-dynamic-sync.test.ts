import { describe, it, expect } from 'vitest';
import React from 'react';
import fs from 'fs';
import path from 'path';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeProductSpecificationProfile } from '@/lib/data/product-specs';
import { productDetailDefinition } from '@/components/registry/definitions/commerce';
import { generateStoreJs } from '@/lib/generator/js';
import { createDataSnapshot } from '@/lib/generator/data-snapshot';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { cleanBuilderAttributes } from '@/lib/security/sanitize';
import { ComponentNode } from '@/lib/schemas/blueprint';

describe('Product Detail Compact Specs, Dynamic Tabs & Inventory Completion Suite', () => {
  it('1. normalizeProductSpecificationProfile strips scraped noise, keeps compact specs short, and partitions tab info', () => {
    const profile = normalizeProductSpecificationProfile({
      id: 'prod_import_sony_01',
      title: 'Sony WH-1000XM5 Wireless Noise Cancelling Headphones',
      category: 'Electronics & Audio',
      brand: 'Sony',
      manufacturer: 'Sony Corporation Tokyo',
      packer: 'Sony India Pvt Ltd',
      importer: 'Sony India Pvt Ltd New Delhi',
      warranty: '1 Year Sony India Warranty',
      warrantyDetails: 'Covers manufacturing defects at authorized service centers',
      returnPolicy: '7-Day Replacement Policy',
      supportPhone: '+91 1800 103 7799',
      supportEmail: 'support@sony.example',
      supportWhatsapp: '+91 9876543210',
      supportHours: 'Mon-Sat 9 AM - 6 PM',
      specifications: {
        'Customer Reviews': '4.7 out of 5 stars',
        'Best Sellers Rank': '#12 in Electronics',
        'Date First Available': '12 May 2022',
        'UNSPSC Code': '43191600',
        'Is Discontinued By Manufacturer': 'No',
        'Driver Size': '30 mm Dynamic',
        'Battery Life': '30 Hours',
        'Connectivity': 'Bluetooth 5.2, USB-C',
        'Weight': '250 g',
        'Dimensions': '22.5 x 17.5 x 7.7 cm',
        'Material': 'Acoustic Polymer & Synthetic Leather',
        'Color': 'Midnight Black',
        'Microphone': '8-Mic Beamforming',
        'Noise Cancellation': 'Auto NC Optimizer',
      },
    });

    // Noisy scraped keys removed
    expect(profile.specifications['Customer Reviews']).toBeUndefined();
    expect(profile.specifications['Best Sellers Rank']).toBeUndefined();
    expect(profile.specifications['Date First Available']).toBeUndefined();
    expect(profile.specifications['UNSPSC Code']).toBeUndefined();
    expect(profile.specifications['Is Discontinued By Manufacturer']).toBeUndefined();

    // Compact specification table is strictly bounded compared to full specification dictionary
    const compactCount = Object.keys(profile.compactSpecifications).length;
    const fullCount = Object.keys(profile.specifications).length;
    expect(compactCount).toBeGreaterThan(0);
    expect(compactCount).toBeLessThanOrEqual(12);
    expect(compactCount).toBeLessThanOrEqual(fullCount);

    // Partitioned tabs populated accurately
    expect(profile.manufacturingInfo['Manufacturer']).toBe('Sony Corporation Tokyo');
    expect(profile.manufacturingInfo['Packer']).toBe('Sony India Pvt Ltd');
    expect(profile.manufacturingInfo['Importer']).toBe('Sony India Pvt Ltd New Delhi');
    expect(profile.warrantyInfo['Warranty']).toBe('1 Year Sony India Warranty');
    expect(profile.warrantyInfo['Warranty Details']).toContain('authorized service centers');
    expect(profile.supportInfo.phone).toBe('+91 1800 103 7799');
    expect(profile.supportInfo.whatsapp).toBe('+91 9876543210');

    expect(profile.tabAvailability).toEqual({
      specs: true,
      manufacturing: true,
      warranty: true,
      contact: true,
    });
  });

  it('2. normalizeProductSpecificationProfile detects missing tab availability when product lacks info', () => {
    const sparse = normalizeProductSpecificationProfile({
      id: 'prod_sparse_01',
      title: 'Minimal Ceramic Bowl',
      category: 'Minimal Home Goods',
      specifications: {},
    });

    expect(sparse.tabAvailability.manufacturing).toBe(false);
    expect(sparse.tabAvailability.warranty).toBe(false);
    expect(sparse.tabAvailability.contact).toBe(false);
  });

  it('3. Builder productDetailDefinition exposes tab controls, renders compact expandable specs, and maps data-* props through cleanBuilderAttributes', () => {
    const controlNames = productDetailDefinition.editableControls.map((c) => c.name);
    expect(controlNames).toContain('defaultActiveTab');
    expect(controlNames).toContain('dynamicTabsOnly');
    expect(controlNames).toContain('compactSpecsLimit');
    expect(controlNames).toContain('showSpecifications');
    expect(controlNames).toContain('showManufacturingTab');
    expect(controlNames).toContain('showWarrantyTab');
    expect(controlNames).toContain('showCallChatTab');
    expect(controlNames).toContain('showCallOption');
    expect(controlNames).toContain('showChatOption');
    expect(controlNames).toContain('supportPhoneOverride');
    expect(controlNames).toContain('supportWhatsappOverride');
    expect(controlNames).toContain('supportEmailOverride');

    const node: ComponentNode = {
      id: 'sec_pd_test',
      type: 'product-detail',
      name: 'Product Detail Showcase',
      props: {
        ...productDetailDefinition.defaultProps,
        defaultActiveTab: 'specs',
        dynamicTabsOnly: true,
        compactSpecsLimit: 4,
        specsTabLabel: 'Tech Specs',
        manufacturingTabLabel: 'Maker Info',
        warrantyTabLabel: 'Protection',
        callChatTabLabel: 'Help Desk',
        supportPhoneOverride: '+91 99999 00000',
        supportWhatsappOverride: '+91 88888 11111',
      },
      styles: {},
    };

    const product = {
      id: 'prod_pd_01',
      title: 'Noise Pro Watch',
      category: 'Electronics',
      price: 3999,
      manufacturer: 'Nexxus Electronics Ltd',
      warranty: '2 Year Replacement Warranty',
      description: 'AMOLED smartwatch with Bluetooth calling.',
      specifications: {
        Display: '1.96" AMOLED',
        Battery: '7 Days',
        Connectivity: 'Bluetooth 5.3',
        Waterproof: 'IP68',
        Sensors: 'SpO2 & Heart Rate',
        Strap: 'Silicone 22mm',
        Compatibility: 'Android & iOS',
      },
    };

    const Renderer = productDetailDefinition.renderer;
    const html = renderToStaticMarkup(
      React.createElement(Renderer, {
        node,
        interactive: false,
        dataContext: {
          products: [product],
          settings: { phone: '+91 1122334455', email: 'care@store.com' },
        },
      })
    );
    const cleaned = cleanBuilderAttributes(html);

    expect(cleaned).not.toContain('data-component-id');
    expect(cleaned).toContain('data-default-tab="specs"');
    expect(cleaned).toContain('data-dynamic-tabs="true"');
    expect(cleaned).toContain('data-compact-specs-limit="4"');
    expect(cleaned).toContain('data-specs-label="Tech Specs"');
    expect(cleaned).toContain('data-manufacturing-label="Maker Info"');
    expect(cleaned).toContain('data-warranty-label="Protection"');
    expect(cleaned).toContain('data-call-chat-label="Help Desk"');
    expect(cleaned).toContain('data-support-phone="+91 99999 00000"');
    expect(cleaned).toContain('data-support-whatsapp="+91 88888 11111"');

    // Compact table shows toggle button for additional specs
    expect(cleaned).toContain('product-specs-toggle-btn');
    expect(cleaned).toContain('Show All Specifications');

    // Dynamic tabs present in static export & renderer
    expect(cleaned).toContain('data-product-tab="specs"');
    expect(cleaned).toContain('data-product-tab="manufacturing"');
    expect(cleaned).toContain('data-product-tab="warranty"');
    expect(cleaned).toContain('data-product-tab="contact"');
    expect(cleaned).toContain('product-contact-call-card');
    expect(cleaned).toContain('product-contact-whatsapp-card');
    expect(cleaned).toContain('product-contact-chat-btn');

    const exported = productDetailDefinition.exportTemplate?.(node) || '';
    expect(exported).toContain('data-compact-specs-limit="4"');
    expect(exported).toContain('product-tab-pane-manufacturing');
    expect(exported).toContain('product-tab-pane-warranty');
    expect(exported).toContain('product-tab-pane-contact');
  });

  it('4. Generated store.js runtime supports compact spec expansion, dynamic tab hiding, and store phone/chat fallback', () => {
    const js = generateStoreJs(sampleStoreBlueprint);

    expect(js).toContain('NOISY_SCRAPE_KEYS');
    expect(js).toContain('renderSpecificationsCards');
    expect(js).toContain('product-specs-toggle-btn');
    expect(js).toContain('data-compact-specs-limit');
    expect(js).toContain('data-dynamic-tabs');
    expect(js).toContain('activateDetailTab');
    expect(js).toContain('product-manufacturing-grid');
    expect(js).toContain('product-warranty-grid');
    expect(js).toContain('product-contact-panel');
    expect(js).toContain('product-contact-chat-btn');
    expect(js).toContain('cachedStoreSettings');
    expect(js).toContain('sovereign-ai-chat-btn');
  });

  it('5. Data snapshot, Seller Catalog modal, and Admin Inventory expose full tab editing & missing-info indicators', async () => {
    const snapshot = await createDataSnapshot(sampleStoreBlueprint);
    expect(snapshot.products.length).toBeGreaterThan(0);
    expect(snapshot.products[0]).toHaveProperty('compactSpecifications');
    expect(snapshot.products[0]).toHaveProperty('manufacturingInfo');
    expect(snapshot.products[0]).toHaveProperty('warrantyInfo');
    expect(snapshot.products[0]).toHaveProperty('supportInfo');

    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'public', 'static', 'seller_catalog.html'), 'utf-8');
    expect(catalogHtml).toContain('edit-badge-mfg');
    expect(catalogHtml).toContain('edit-badge-warranty');
    expect(catalogHtml).toContain('edit-badge-contact');
    expect(catalogHtml).toContain('switchEditDetailTab');
    expect(catalogHtml).toContain('edit-support-phone');
    expect(catalogHtml).toContain('edit-support-whatsapp');
    expect(catalogHtml).toContain('Incomplete Tabs');

    const inventoryPage = fs.readFileSync(path.resolve(process.cwd(), 'app', 'admin', 'inventory', 'page.tsx'), 'utf-8');
    expect(inventoryPage).toContain('modalDetailTab');
    expect(inventoryPage).toContain('formManufacturer');
    expect(inventoryPage).toContain('formWarranty');
    expect(inventoryPage).toContain('formSupportPhone');
    expect(inventoryPage).toContain('formSupportWhatsapp');
    expect(inventoryPage).toContain('Incomplete Tabs');

    const productsApi = fs.readFileSync(path.resolve(process.cwd(), 'app', 'api', 'data', 'products', 'route.ts'), 'utf-8');
    expect(productsApi).toContain('manufacturer');
    expect(productsApi).toContain('warrantyDetails');
    expect(productsApi).toContain('supportWhatsapp');
    expect(productsApi).toContain('warrantyClaimUrl');
    expect(productsApi).toContain('manualUrl');
  });

  it('6. Pro-grade PDP tabs expose style controls, ARIA roles, icons, Light/Dark CSS isolation, and valid JS syntax', async () => {
    const { generateStoreCss } = await import('@/lib/generator/css');
    const styleNames = productDetailDefinition.editableControls
      .filter((c) => c.category === 'styles')
      .map((c) => c.name);
    expect(styleNames).toContain('tabStyle');
    expect(styleNames).toContain('tabAlignment');
    expect(styleNames).toContain('specsLayout');
    expect(styleNames).toContain('tabActiveTextColor');
    expect(styleNames).toContain('specCardBgColor');

    const node: ComponentNode = {
      id: 'sec_pd_pro',
      type: 'product-detail',
      name: 'Product Detail Showcase',
      props: {
        ...productDetailDefinition.defaultProps,
        showTabIcons: true,
        showTabCounts: true,
        showDocumentsTab: true,
      },
      styles: {
        tabStyle: 'pills',
        tabAlignment: 'center',
        specsLayout: 'striped-table',
        tabActiveBgColor: '#059669',
        specCardBgColor: '#F8FAFC',
      },
    };

    const html = renderToStaticMarkup(
      React.createElement(productDetailDefinition.renderer, {
        node,
        interactive: false,
        dataContext: {
          products: [
            {
              id: 'prod_pro_1',
              title: 'Pro Studio Mic',
              category: 'Electronics',
              price: 4999,
              brand: 'Rode',
              manufacturer: 'Rode Audio Pty',
              warranty: '2 Year Warranty',
              warrantyClaimUrl: 'https://example.com/claim',
              manualUrl: 'https://example.com/manual.pdf',
              hsnCode: '85181000',
              gstRate: 18,
              description: 'Broadcast condenser microphone.',
              specifications: { Capsule: '25mm', Pattern: 'Cardioid', Connector: 'USB-C' },
            },
          ],
        },
      })
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('data-tab-style="pills"');
    expect(html).toContain('data-specs-layout="striped-table"');
    expect(html).toContain('--pdp-tab-active-bg:#059669');
    expect(html).toContain('Open Official Warranty Claim Portal');
    expect(html).toContain('Download / View Document');

    const css = generateStoreCss(sampleStoreBlueprint.theme);
    expect(css).toContain(':not(.product-tab-btn):not(#product-specs-toggle-btn):not(#product-contact-chat-btn)');
    expect(css).toContain('[data-tab-style="pills"]');
    expect(css).toContain('[data-tab-style="segmented"]');
    expect(css).toContain('[data-tab-style="cards"]');
    expect(css).toContain('.product-warranty-key');

    const js = generateStoreJs(sampleStoreBlueprint);
    expect(() => new Function(js)).not.toThrow();
    expect(js).toContain('STORE_SETTINGS_UPDATED');
    expect(js).toContain('STORE_BRANDING_UPDATED');
    expect(js).toContain('product-warranty-claim-link');
    expect(js).toContain('product-manual-download-card');
  });

  it('7. Live stitch seller_catalog.html and Excel importer preserve manufacturer vs brand and 4-tab editing', async () => {
    const stitchCatalog = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs', 'seller_catalog.html'), 'utf-8');
    expect(stitchCatalog).toContain('edit-badge-mfg');
    expect(stitchCatalog).toContain('edit-badge-warranty');
    expect(stitchCatalog).toContain('edit-badge-contact');
    expect(stitchCatalog).toContain('edit-warranty-claim-url');
    expect(stitchCatalog).toContain('edit-manual-url');
    expect(stitchCatalog).toContain('Incomplete Tabs');

    const { mapMatrixToCatalogPayloads } = await import('@/lib/import/excel-catalog');
    const imported = mapMatrixToCatalogPayloads([
      ['Title', 'Brand', 'Manufacturer', 'Price', 'Warranty'],
      ['Studio Monitor', 'Yamaha', 'Yamaha Music Corp', '19999', '1 Year'],
    ]);
    expect(imported[0].brand).toBe('Yamaha');
    expect(imported[0].manufacturer).toBe('Yamaha Music Corp');
  });
});
