import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import http from 'http';
import { sampleStoreBlueprint } from '../lib/data/sample-blueprint';
import { publishStorefront } from '../lib/generator/publish';
import { generateStoreCss } from '../lib/generator/css';
import { generateStoreJs } from '../lib/generator/js';
import { startServer } from '../scripts/serve-published.mjs';
import { saveCatalogProduct, deleteCatalogProduct } from '../lib/data/catalog-service';
import { logisticsService } from '../lib/data/logistics';

describe('Phase 13: Publish Pipeline and Localhost Server', () => {
  const testStoreId = 'store_test_publisher';
  const publishedOutputDir = path.join(process.cwd(), 'published', testStoreId);
  let activeServers: http.Server[] = [];
  let seededProductId: string | null = null;
  let seededLogisticsId: string | null = null;

  afterAll(async () => {
    // Close any opened test servers
    for (const server of activeServers) {
      try {
        server.close();
      } catch {}
    }
    if (seededProductId) {
      try { await deleteCatalogProduct(seededProductId, testStoreId); } catch {}
    }
    if (seededLogisticsId) {
      try { await logisticsService.delete(seededLogisticsId, testStoreId); } catch {}
    }
  });

  // ==============================================================================
  // 1. GENERATED ASSETS & STRUCTURE SPECIFICATION
  // ==============================================================================
  describe('Generated Publish Output Verification', () => {
    it('should compile all required HTML pages, CSS, JS, assets, and data JSON files', async () => {
      const blueprint = JSON.parse(JSON.stringify(sampleStoreBlueprint));
      blueprint.store.slug = testStoreId;
      blueprint.store.name = 'Varanasi Royal Brocades';

      const result = await publishStorefront({
        blueprint,
        storeId: testStoreId,
        customPort: 4100,
      });

      expect(result.success).toBe(true);
      expect(result.url).toBe(`/published/${testStoreId}/index.html`);
      expect(result.outputDir).toBe(publishedOutputDir);

      // 1. Verify All 8 Required HTML Pages exist
      const requiredHtmlPages = [
        'index.html',
        'shop.html',
        'product.html',
        'cart.html',
        'checkout.html',
        'contact.html',
        'about.html',
        'faq.html',
      ];

      for (const pageName of requiredHtmlPages) {
        const filePath = path.join(publishedOutputDir, pageName);
        expect(fs.existsSync(filePath), `Expected ${pageName} to exist`).toBe(true);
        const htmlContent = fs.readFileSync(filePath, 'utf-8');
        expect(htmlContent).toContain('<!DOCTYPE html>');
        expect(htmlContent).toContain('<link rel="stylesheet" href="assets/css/store.css">');
        expect(htmlContent).toContain('<script src="assets/js/store.js"></script>');
      }

      // 2. Verify Stylesheet exists
      const cssPath = path.join(publishedOutputDir, 'assets', 'css', 'store.css');
      expect(fs.existsSync(cssPath)).toBe(true);

      // 3. Verify JavaScript Runtime exists
      const jsPath = path.join(publishedOutputDir, 'assets', 'js', 'store.js');
      expect(fs.existsSync(jsPath)).toBe(true);

      // 4. Verify Assets/Images exist
      const imagesDir = path.join(publishedOutputDir, 'assets', 'images');
      expect(fs.existsSync(path.join(imagesDir, 'brand-crest.svg'))).toBe(true);
      expect(fs.existsSync(path.join(imagesDir, 'favicon.svg'))).toBe(true);

      // 5. Verify Data JSON files exist
      const dataDir = path.join(publishedOutputDir, 'data');
      expect(fs.existsSync(path.join(dataDir, 'store.json'))).toBe(true);
      expect(fs.existsSync(path.join(dataDir, 'products.json'))).toBe(true);
      expect(fs.existsSync(path.join(dataDir, 'settings.json'))).toBe(true);
      expect(fs.existsSync(path.join(dataDir, 'logistics.json'))).toBe(true);
    });

    it('should generate standalone JS without builder or editor dependencies', () => {
      const js = generateStoreJs();
      expect(js).toContain('window.SovereignCart');
      expect(js).toContain('initCarousels');
      expect(js).toContain('initFaqAccordions');
      expect(js).toContain('initMobileMenu');
      expect(js).toContain('initProductFilters');

      // Zero builder logic
      expect(js).not.toContain('useBuilderStore');
      expect(js).not.toContain('useEditorStore');
      expect(js).not.toContain('EditorShell');
      expect(js).not.toContain('RightSidePanel');
    });
  });

  // ==============================================================================
  // 2. CROSS-VERIFICATION MATRIX
  // ==============================================================================
  describe('Cross-Verification Matrix: Publish Pipeline Real-time Fidelity', () => {
    // 1. Edit hero text, save, publish, verify published HTML contains new text
    it('Matrix 1: Edit hero text, publish, verify published index.html contains updated text', async () => {
      const blueprint = JSON.parse(JSON.stringify(sampleStoreBlueprint));
      blueprint.store.slug = testStoreId;

      const updatedHeroTitle = 'Royal Moradabad Hand-Hammered Brass Collectibles';
      const homePage = blueprint.pages.find((p: any) => p.id === 'page_home' || p.path === '/');
      const heroSection = homePage.sections.find((s: any) => s.type === 'hero');
      heroSection.props.title = updatedHeroTitle;

      await publishStorefront({
        blueprint,
        storeId: testStoreId,
      });

      const indexPath = path.join(publishedOutputDir, 'index.html');
      const indexHtml = fs.readFileSync(indexPath, 'utf-8');
      expect(indexHtml).toContain(updatedHeroTitle);
    });

    // 2. Change primary color, publish, verify CSS variable updated
    it('Matrix 2: Change primary color, publish, verify CSS variable updated in store.css', async () => {
      const seededProd = await saveCatalogProduct(
        {
          id: `pub_test_prod_${Date.now()}`,
          title: 'Publisher Verification Brass Lamp',
          category: 'Handicrafts & Brass',
          basePrice: 1899,
          baseMrp: 2499,
          description: 'Tenant-scoped product seeded for publish pipeline snapshot verification.',
          stockQuantity: 12,
        },
        testStoreId
      );
      seededProductId = seededProd.id;

      const seededLog = await logisticsService.create({
        storeId: testStoreId,
        name: 'Publisher Express Air (BlueDart)',
        estimatedDays: '2-4 Days',
        cost: 12000,
        freeAbove: 199900,
        codAvailable: true,
        pickupAvailable: false,
        zones: ['All India'],
        active: true,
      });
      seededLogisticsId = seededLog.id;

      const blueprint = JSON.parse(JSON.stringify(sampleStoreBlueprint));
      blueprint.store.slug = testStoreId;

      const customPrimaryColor = '#7C3AED'; // Deep Violet
      blueprint.theme.colors.primary = customPrimaryColor;

      await publishStorefront({
        blueprint,
        storeId: testStoreId,
      });

      const cssPath = path.join(publishedOutputDir, 'assets', 'css', 'store.css');
      const storeCss = fs.readFileSync(cssPath, 'utf-8');
      expect(storeCss).toContain(`--color-primary: ${customPrimaryColor}`);
    });

    // 3. Add product grid, publish, verify products render from JSON / data snapshot
    it('Matrix 3: Products snapshot JSON is generated and rendered in storefront', async () => {
      const productsJsonPath = path.join(publishedOutputDir, 'data', 'products.json');
      expect(fs.existsSync(productsJsonPath)).toBe(true);

      const products = JSON.parse(fs.readFileSync(productsJsonPath, 'utf-8'));
      expect(Array.isArray(products)).toBe(true);
      expect(products.length).toBeGreaterThan(0);
      expect(products[0].name).toBeDefined();
      expect(products[0].price).toBeDefined();

      const shopPath = path.join(publishedOutputDir, 'shop.html');
      const shopHtml = fs.readFileSync(shopPath, 'utf-8');
      expect(shopHtml).toContain(products[0].name);
    });

    // 4. Verify Inventory/Logistics/Store Settings data appear in published store
    it('Matrix 4: Inventory, Logistics, and Settings data are correctly frozen into published snapshot', () => {
      const settingsPath = path.join(publishedOutputDir, 'data', 'settings.json');
      const logisticsPath = path.join(publishedOutputDir, 'data', 'logistics.json');

      expect(fs.existsSync(settingsPath)).toBe(true);
      expect(fs.existsSync(logisticsPath)).toBe(true);

      const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      expect(settings.currency).toBeDefined();

      const logistics = JSON.parse(fs.readFileSync(logisticsPath, 'utf-8'));
      expect(Array.isArray(logistics)).toBe(true);
      expect(logistics.length).toBeGreaterThan(0);
      expect(logistics[0].name).toBeDefined();
    });

    // 5. Port conflict is handled
    it('Matrix 5: Local server handles port conflicts by binding to next available port', async () => {
      // 1. Occupy port 4150
      const dummyServer = http.createServer((_, res) => res.end('occupied'));
      await new Promise<void>((resolve) => dummyServer.listen(4150, () => resolve()));
      activeServers.push(dummyServer);

      // 2. Start server requesting busy port 4150
      const { server, port, url } = await startServer(4150);
      activeServers.push(server);

      expect(port).toBe(4151); // Bumped to 4151
      expect(url).toBe('http://localhost:4151');
    });

    // 6. Invalid blueprint is blocked before publish
    it('Matrix 6: Invalid blueprint is blocked with actionable error message', async () => {
      const invalidBlueprint = {
        store: { name: 'Faulty' },
      } as any;

      const res = await publishStorefront({
        blueprint: invalidBlueprint,
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Cannot publish invalid blueprint');
      expect(Array.isArray(res.validationErrors)).toBe(true);
    });
  });
});

