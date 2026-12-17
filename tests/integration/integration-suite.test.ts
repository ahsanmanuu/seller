import { describe, it, expect } from 'vitest';
import path from 'path';
import fs from 'fs';
import { sampleStoreBlueprint } from '../../lib/data/sample-blueprint';
import { generateBlueprintPipeline } from '../../lib/ai/generate-blueprint';
import { blueprintStorage } from '../../lib/data/blueprint-storage';
import { publishStorefront } from '../../lib/generator/publish';
import { productsService } from '../../lib/data/products';
import { inventoryService } from '../../lib/data/inventory';
import { ordersService } from '../../lib/data/orders';
import { logisticsService } from '../../lib/data/logistics';
import { settingsService } from '../../lib/data/settings';
import { bindProductGrid, bindStockBadge } from '../../lib/data/binding';

describe('Phase 15: Integration Test Suite', () => {
  const integrationStoreId = 'int_test_sovereign_store';

  // ============================================================================
  // 1. Chat Answers to Blueprint Generation
  // ============================================================================
  describe('1. Chat Answers to Blueprint Generation', () => {
    it('should generate a complete, validated StoreBlueprint from normalized chat answers', async () => {
      const mockAnswers = {
        storeName: 'Kashmir Pashmina & Walnut Craft Guild',
        category: 'Fashion',
        description: 'Authentic GI-certified hand-woven pashmina shawls and walnut wood carvings direct from Srinagar guilds.',
        primaryColor: '#B45309',
        themeStyle: 'heritage-gold',
        targetAudience: 'Connoisseurs of luxury Indian heritage handlooms',
      };

      const result = await generateBlueprintPipeline({
        answers: mockAnswers,
        provider: 'mock',
      });

      expect(result.blueprint).toBeDefined();
      expect(result.blueprint.store.name).toContain('Kashmir');
      expect(result.blueprint.pages.length).toBeGreaterThanOrEqual(1);
      expect(result.blueprint.theme.colors.primary).toBeDefined();
    });
  });

  // ============================================================================
  // 2. Save and Load Blueprint Persistence
  // ============================================================================
  describe('2. Save and Load Blueprint Persistence', () => {
    it('should persist blueprint envelope and retrieve latest saved state with versioning', async () => {
      const testBlueprint = JSON.parse(JSON.stringify(sampleStoreBlueprint));
      testBlueprint.store.name = 'Integration Artisan Test Store';
      testBlueprint.store.slug = integrationStoreId;

      // 1. Save
      const saveRes = await blueprintStorage.save({
        storeId: integrationStoreId,
        blueprint: testBlueprint,
        dataSourceMode: 'sample',
        selectedPageId: 'page_home',
      });

      expect(saveRes.success).toBe(true);
      expect(saveRes.storeId).toBe(integrationStoreId);
      expect(saveRes.version).toBeGreaterThanOrEqual(1);

      // 2. Load
      const loadRes = await blueprintStorage.load({
        storeId: integrationStoreId,
      });

      expect(loadRes.success).toBe(true);
      expect(loadRes.data).toBeDefined();
      if (loadRes.data) {
        expect(loadRes.data.blueprint.store.name).toBe('Integration Artisan Test Store');
        expect(loadRes.data.dataSourceMode).toBe('sample');
      }
    });
  });

  // ============================================================================
  // 3. Publish Blueprint Pipeline
  // ============================================================================
  describe('3. Publish Blueprint Pipeline', () => {
    it('should freeze blueprint and compile all 8 HTML pages, CSS, JS, and data snapshots', async () => {
      const result = await publishStorefront({
        blueprint: sampleStoreBlueprint,
        storeId: integrationStoreId,
      });

      expect(result.success).toBe(true);
      expect(result.pagesGenerated?.length ?? 0).toBeGreaterThanOrEqual(8);
      expect(result.url).toContain(integrationStoreId);

      const pubDir = path.join(process.cwd(), 'published', integrationStoreId);

      // Verify files generated on disk
      expect(fs.existsSync(path.join(pubDir, 'index.html'))).toBe(true);
      expect(fs.existsSync(path.join(pubDir, 'shop.html'))).toBe(true);
      expect(fs.existsSync(path.join(pubDir, 'assets/css/store.css'))).toBe(true);
      expect(fs.existsSync(path.join(pubDir, 'assets/js/store.js'))).toBe(true);
      expect(fs.existsSync(path.join(pubDir, 'data/products.json'))).toBe(true);
      expect(fs.existsSync(path.join(pubDir, 'data/settings.json'))).toBe(true);
    });
  });

  // ============================================================================
  // 4. Admin CRUD APIs
  // ============================================================================
  describe('4. Admin CRUD Data Services', () => {
    it('should support full Product CRUD operations', async () => {
      // 1. List
      const initialProducts = await productsService.list();
      expect(initialProducts.length).toBeGreaterThan(0);

      // 2. Create
      const newProduct = await productsService.create({
        name: 'Royal Bidriware Silver Vase',
        slug: `royal-bidriware-silver-vase-${Date.now()}`,
        description: 'Authentic zinc and copper alloy inlaid with pure silver wire from Bidar.',
        price: 349900,
        comparePrice: 399900,
        category: 'Metalware',
        currency: 'INR',
        images: JSON.stringify(['/images/placeholder.svg']),
        tags: JSON.stringify(['artisan', 'silver']),
        featured: false,
        active: true,
      });

      expect(newProduct.id).toBeDefined();
      expect(newProduct.name).toBe('Royal Bidriware Silver Vase');

      // 3. Update
      const updated = await productsService.update(newProduct.id, {
        price: 329900,
      });
      expect(updated?.price).toBe(329900);

      // 4. Delete
      const deleted = await productsService.delete(newProduct.id);
      expect(deleted).toBe(true);
    });

    it('should support Inventory stock updates', async () => {
      const inventory = await inventoryService.list();
      expect(inventory.length).toBeGreaterThan(0);

      const firstItem = inventory[0];
      const updatedItem = await inventoryService.update(firstItem.id, {
        stockQuantity: 2,
        stockStatus: 'low_stock',
      });

      expect(updatedItem?.stockStatus).toBe('low_stock');
      expect(updatedItem?.stockQuantity).toBe(2);
    });

    it('should support Orders status management', async () => {
      const orders = await ordersService.list();
      expect(orders.length).toBeGreaterThan(0);

      const firstOrder = orders[0];
      const updatedOrder = await ordersService.update(firstOrder.id, {
        status: 'processing',
        fulfillmentStatus: 'packed',
      });

      expect(updatedOrder?.status).toBe('processing');
      expect(updatedOrder?.fulfillmentStatus).toBe('packed');
    });

    it('should support Logistics methods and Store Settings management', async () => {
      // Logistics
      const logistics = await logisticsService.list();
      expect(logistics.length).toBeGreaterThan(0);

      // Store Settings
      const settings = await settingsService.get();
      expect(settings).toBeDefined();

      const updatedSettings = await settingsService.update(settings?.id || 'default_settings', {
        storeName: 'Sovereign Artisan Guild of India',
        email: 'guild@artisancrafts.in',
      });
      expect(updatedSettings?.storeName).toBe('Sovereign Artisan Guild of India');

      // Restore default store settings for test isolation
      await settingsService.update(settings?.id || 'default_settings', {
        storeName: 'ArtisanCrafts by Priya',
        email: 'concierge@artisancrafts.in',
      });
    });
  });

  // ============================================================================
  // 5. Data Binding Integration
  // ============================================================================
  describe('5. Data Binding Service Integration', () => {
    it('should bind products and inventory seamlessly into product grid structures', async () => {
      const products = await productsService.list();
      const inventory = await inventoryService.list();

      const boundGrid = bindProductGrid(products, inventory, 'all', 4);
      expect(boundGrid.length).toBeLessThanOrEqual(4);

      boundGrid.forEach((p) => {
        expect(p.stockStatus).toBeDefined();
        expect(p.formattedPrice).toContain('₹');
      });
    });
  });
});


