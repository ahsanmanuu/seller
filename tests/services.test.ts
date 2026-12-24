import { describe, it, expect, beforeAll } from 'vitest';
import { productsService } from '../lib/data/products';
import { inventoryService } from '../lib/data/inventory';
import { ordersService } from '../lib/data/orders';
import { logisticsService } from '../lib/data/logistics';
import { settingsService } from '../lib/data/settings';
import { storeService } from '../lib/data/store';

describe('Phase 2 - Database and Data Access Service Layer', () => {
  describe('Products Service', () => {
    it('should list at least 8 seeded products', async () => {
      const products = await productsService.list();
      expect(products.length).toBeGreaterThanOrEqual(8);
      const first = products[0];
      expect(first).toHaveProperty('name');
      expect(first).toHaveProperty('slug');
      expect(first).toHaveProperty('price');
      expect(first).toHaveProperty('currency');
      expect(first).toHaveProperty('category');
    });

    it('should get a product by slug', async () => {
      const product = await productsService.get('moradabad-pure-brass-diya');
      expect(product).not.toBeNull();
      expect(product?.name).toContain('Moradabad Pure Brass Diya');
      expect(product?.price).toBe(149900);
    });

    it('should support product CRUD lifecycle', async () => {
      const created = await productsService.create({
        name: 'Test Terracotta Kulhad Set',
        slug: 'test-terracotta-kulhad-set',
        description: 'Traditional earthen tea cups.',
        price: 49900,
        currency: 'INR',
        images: '[]',
        category: 'Pottery',
        tags: '["test"]',
        featured: false,
        active: true,
      });
      expect(created.id).toBeDefined();

      const updated = await productsService.update(created.id, { price: 54900 });
      expect(updated?.price).toBe(54900);

      const deleted = await productsService.delete(created.id);
      expect(deleted).toBe(true);
    });
  });

  describe('Inventory Service', () => {
    it('should list inventory records matching all products', async () => {
      const items = await inventoryService.list();
      expect(items.length).toBeGreaterThanOrEqual(8);
      const inStockItem = items.find((i) => i.sku === 'BRS-DIYA-01');
      expect(inStockItem).toBeDefined();
      expect(inStockItem?.stockQuantity).toBe(42);
      expect(inStockItem?.stockStatus).toBe('in_stock');
    });

    it('should find low stock items correctly', async () => {
      const lowStockItems = await inventoryService.list({ stockStatus: 'low_stock' });
      expect(lowStockItems.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Orders Service', () => {
    it('should list at least 5 seeded orders with item details', async () => {
      const orders = await ordersService.list();
      expect(orders.length).toBeGreaterThanOrEqual(5);
      const seeded = orders.find((o) => o.id === 'ord_1001') || orders.find((o) => (o.items?.length ?? 0) >= 1) || orders[0];
      expect(seeded).toHaveProperty('customerName');
      expect(seeded).toHaveProperty('total');
      expect(seeded.items?.length).toBeGreaterThanOrEqual(1);
    });

    it('should get order by id', async () => {
      const [first] = await ordersService.list();
      expect(first).toBeDefined();
      const order = await ordersService.get(first.id);
      expect(order).not.toBeNull();
      expect(order?.customerName).toBe(first.customerName);
      expect(order?.paymentStatus).toBe(first.paymentStatus);
    });
  });

  describe('Logistics Service', () => {
    it('should list at least 3 logistics methods', async () => {
      const methods = await logisticsService.list();
      expect(methods.length).toBeGreaterThanOrEqual(3);
      const blueDart = methods.find((m) => m.name.includes('BlueDart'));
      expect(blueDart).toBeDefined();
      expect(blueDart?.cost).toBe(12000);
      expect(blueDart?.freeAbove).toBe(199900);
    });
  });

  describe('Store Settings Service', () => {
    it('should return default store settings', async () => {
      const settings = await settingsService.get();
      expect(settings).not.toBeNull();
      expect(settings?.storeName).toBe('ArtisanCrafts by Priya');
      expect(settings?.currency).toBe('INR');
      expect(settings?.email).toBe('concierge@artisancrafts.in');
    });
  });

  describe('Store Service', () => {
    it('should return active sample store', async () => {
      const store = await storeService.get('artisancrafts');
      expect(store).not.toBeNull();
      expect(store?.name).toBe('ArtisanCrafts by Priya');
      expect(store?.slug).toBe('artisancrafts');
    });
  });
});

