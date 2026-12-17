import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ComponentRenderer } from '../components/preview/ComponentRenderer';
import { SectionRenderer } from '../components/preview/SectionRenderer';
import { ComponentNode } from '../lib/schemas/blueprint';
import {
  bindProductGrid,
  bindProductCard,
  bindStockBadge,
  bindAnnouncementBar,
  bindHeader,
  bindFooter,
  bindContactForm,
  bindCartSummary,
  fetchStorefrontData,
  setSnapshotData,
  clearSnapshotData,
  sampleSettings,
} from '../lib/data/binding';
import { productsService, ProductData } from '../lib/data/products';
import { inventoryService } from '../lib/data/inventory';
import { ordersService } from '../lib/data/orders';
import { logisticsService } from '../lib/data/logistics';
import { settingsService } from '../lib/data/settings';

describe('Phase 11: Admin Data Pages & Live Data Population', () => {
  beforeEach(() => {
    clearSnapshotData();
  });

  afterAll(async () => {
    const s = await settingsService.get();
    if (s) {
      await settingsService.update(s.id, {
        storeName: 'ArtisanCrafts by Priya',
        email: 'concierge@artisancrafts.in',
        currency: 'INR',
      });
    }
  });

  // ==============================================================================
  // 1. ADMIN SERVICES CRUD TESTS
  // ==============================================================================
  describe('Admin Services CRUD & Repositories', () => {
    it('should list products and support creating a new product', async () => {
      const initialProducts = await productsService.list();
      expect(Array.isArray(initialProducts)).toBe(true);
      expect(initialProducts.length).toBeGreaterThan(0);

      const created = await productsService.create({
        name: 'Royal Bidriware Vase',
        slug: `royal-bidriware-vase-${Date.now()}`,
        description: 'Authentic handcrafted silver inlay Bidriware vase from Bidar artisans.',
        price: 499900,
        currency: 'INR',
        category: 'Handicrafts',
        featured: true,
        active: true,
        images: '[]',
        tags: '[]',
      });

      expect(created).toBeDefined();
      expect(created.name).toBe('Royal Bidriware Vase');
      expect(created.price).toBe(499900);
      expect(created.category).toBe('Handicrafts');
    });

    it('should update and query inventory records', async () => {
      const inventoryList = await inventoryService.list();
      expect(Array.isArray(inventoryList)).toBe(true);
      expect(inventoryList.length).toBeGreaterThan(0);

      const targetId = inventoryList[0].id;
      const updated = await inventoryService.update(targetId, {
        stockQuantity: 0,
        stockStatus: 'out_of_stock',
      });

      expect(updated).toBeDefined();
      expect(updated?.stockQuantity).toBe(0);
      expect(updated?.stockStatus).toBe('out_of_stock');
    });

    it('should list orders and support order status transitions', async () => {
      const orders = await ordersService.list();
      expect(Array.isArray(orders)).toBe(true);
      expect(orders.length).toBeGreaterThan(0);

      const firstOrder = orders[0];
      const updatedOrder = await ordersService.update(firstOrder.id, {
        status: 'shipped',
        fulfillmentStatus: 'shipped',
      });

      expect(updatedOrder).toBeDefined();
      expect(updatedOrder?.status).toBe('shipped');
      expect(updatedOrder?.fulfillmentStatus).toBe('shipped');
    });

    it('should list logistics methods and manage delivery SLAs', async () => {
      const methods = await logisticsService.list();
      expect(Array.isArray(methods)).toBe(true);
      expect(methods.length).toBeGreaterThan(0);

      const newMethod = await logisticsService.create({
        name: 'Delhivery Same-Day Metro Express',
        cost: 25000,
        estimatedDays: 'Within 24 Hours',
        freeAbove: 349900,
        zones: 'NCR, MUMBAI, BENGALURU',
        codAvailable: true,
        pickupAvailable: true,
        active: true,
      });

      expect(newMethod).toBeDefined();
      expect(newMethod.name).toBe('Delhivery Same-Day Metro Express');
      expect(newMethod.freeAbove).toBe(349900);
    });

    it('should read and update store settings', async () => {
      const settings = await settingsService.get();
      expect(settings).toBeDefined();
      expect(settings?.storeName).toBeDefined();

      const updated = await settingsService.update(settings!.id || 'settings_default', {
        storeName: 'Royal Artisans Guild',
        email: 'concierge@royalguild.in',
      });

      expect(updated).toBeDefined();
      expect(updated?.storeName).toBe('Royal Artisans Guild');
      expect(updated?.email).toBe('concierge@royalguild.in');
    });
  });

  // ==============================================================================
  // 2. DATA BINDING HELPERS SPECIFICATION
  // ==============================================================================
  describe('Data Binding Service (lib/data/binding.ts)', () => {
    const mockProducts: ProductData[] = [
      {
        id: 'prod_test_1',
        name: 'Handcrafted Pashmina Shawl',
        slug: 'handcrafted-pashmina',
        description: 'Authentic pure cashmere pashmina.',
        price: 850000,
        currency: 'INR',
        category: 'Textiles',
        images: JSON.stringify(['https://example.com/pashmina.jpg']),
        tags: '[]',
        active: true,
        featured: true,
      },
      {
        id: 'prod_test_2',
        name: 'Terracotta Floral Vase',
        slug: 'terracotta-vase',
        description: 'Handcrafted terracotta vase.',
        price: 120000,
        currency: 'INR',
        category: 'Ceramics',
        images: JSON.stringify(['https://example.com/vase.jpg']),
        tags: '[]',
        active: true,
        featured: false,
      },
    ];

    it('should bind product grid with category filter and price formatting', () => {
      const gridAll = bindProductGrid(mockProducts, [], undefined, 10, 'INR');
      expect(gridAll).toHaveLength(2);
      expect(gridAll[0].formattedPrice).toContain('8,500');

      const gridFiltered = bindProductGrid(mockProducts, [], 'Textiles', 10, 'INR');
      expect(gridFiltered).toHaveLength(1);
      expect(gridFiltered[0].name).toBe('Handcrafted Pashmina Shawl');
    });

    it('should bind product card with warehouse stock status and comparative price', () => {
      const card = bindProductCard(
        { id: 'prod_1', name: 'Silk Stole', price: 250000, comparePrice: 350000 },
        { stockStatus: 'low_stock' },
        'INR'
      );

      expect(card.stockStatus).toBe('low_stock');
      expect(card.formattedPrice).toContain('2,500');
      expect(card.formattedComparePrice).toContain('3,500');
    });

    it('should bind stock badge to Sold Out when out of stock', () => {
      const soldOutBadge = bindStockBadge('out_of_stock', true);
      expect(soldOutBadge.text).toBe('Sold Out');
      expect(soldOutBadge.variant).toBe('danger');

      const lowStockBadge = bindStockBadge('low_stock', false);
      expect(lowStockBadge.text).toBe('Low Stock');
      expect(lowStockBadge.variant).toBe('warning');

      const featuredBadge = bindStockBadge('in_stock', true);
      expect(featuredBadge.text).toBe('Featured Masterwork');
      expect(featuredBadge.variant).toBe('royal');
    });

    it('should dynamically calculate free shipping in announcement bar and cart summary', () => {
      const announcement = bindAnnouncementBar(
        { storeName: 'Kashmir Crafts' },
        [{ id: 'log_std', name: 'Standard', cost: 10000, estimatedDays: '3 days', freeAbove: 299900, zones: 'ALL', codAvailable: true, pickupAvailable: false, active: true }]
      );
      expect(announcement.message).toContain('2,999');

      const cartSummary = bindCartSummary(
        [{ price: 200000, quantity: 1 }],
        [{ id: 'log_courier', name: 'Courier', cost: 15000, estimatedDays: '2 days', freeAbove: 250000, zones: 'ALL', codAvailable: true, pickupAvailable: false, active: true }],
        'INR'
      );
      expect(cartSummary.shippingCost).toBe(15000);
      expect(cartSummary.freeShippingRemaining).toBe(50000);
      expect(cartSummary.formattedShipping).toContain('15,000');

      // Free shipping threshold reached
      const cartFree = bindCartSummary(
        [{ price: 300000, quantity: 1 }],
        [{ id: 'log_courier', name: 'Courier', cost: 15000, estimatedDays: '2 days', freeAbove: 250000, zones: 'ALL', codAvailable: true, pickupAvailable: false, active: true }],
        'INR'
      );
      expect(cartFree.shippingCost).toBe(0);
      expect(cartFree.formattedShipping).toBe('FREE');
    });

    it('should bind header and footer with settings data', () => {
      const header = bindHeader(
        { storeName: 'Artisan Heritage', logoUrl: 'https://cdn.example.com/logo.png' }
      );
      expect(header.storeName).toBe('Artisan Heritage');
      expect(header.logoUrl).toBe('https://cdn.example.com/logo.png');

      const footer = bindFooter(
        {
          storeName: 'Artisan Heritage',
          email: 'care@artisanheritage.com',
          phone: '+91 99999 88888',
          socialLinks: JSON.stringify({ instagram: 'https://instagram.com/artisan' }),
        }
      );
      expect(footer.storeName).toBe('Artisan Heritage');
      expect(footer.email).toBe('care@artisanheritage.com');
      expect(footer.socialLinks.instagram).toBe('https://instagram.com/artisan');
    });
  });

  // ==============================================================================
  // 3. CROSS-VERIFICATION MATRIX (PREVIEW HYDRATION)
  // ==============================================================================
  describe('Cross-Verification Matrix: Admin Edits to Preview Hydration', () => {
    // 1. Add new product and verify it appears in editor product grid preview
    it('Matrix 1: Newly added product appears in rendered product-grid', () => {
      const gridNode: ComponentNode = {
        id: 'cmp_matrix_grid',
        type: 'product-grid',
        name: 'Product Grid',
        props: { columns: 3, limit: 6 },
        styles: {},
        children: [],
        visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
      };

      const testDataContext = {
        products: [
          {
            id: 'prod_exclusive_carpet',
            name: 'Hand-Knotted Kashmiri Silk Carpet',
            price: 7500000,
            currency: 'INR',
            category: 'Carpets',
            images: ['https://example.com/carpet.jpg'],
          },
        ],
        inventory: [{ productId: 'prod_exclusive_carpet', stockStatus: 'in_stock', stockQuantity: 3 }],
        logistics: [],
        settings: sampleSettings,
      };

      const html = renderToStaticMarkup(
        React.createElement(ComponentRenderer, { node: gridNode, dataContext: testDataContext as any })
      );

      expect(html).toContain('Hand-Knotted Kashmiri Silk Carpet');
      expect(html).toContain('75,000');
    });

    // 2. Set product out of stock and verify badge changes
    it('Matrix 2: Out of stock inventory status renders Sold Out badge in product card and grid', () => {
      const gridNode: ComponentNode = {
        id: 'cmp_out_of_stock_grid',
        type: 'product-grid',
        name: 'Product Grid',
        props: { columns: 2, limit: 4 },
        styles: {},
        children: [],
        visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
      };

      const testDataContext = {
        products: [
          {
            id: 'prod_sold_out',
            name: 'Antique Chola Bronze Nataraja',
            price: 15000000,
            currency: 'INR',
            category: 'Sculpture',
            images: ['https://example.com/nataraja.jpg'],
          },
        ],
        inventory: [{ productId: 'prod_sold_out', stockStatus: 'out_of_stock', stockQuantity: 0 }],
        logistics: [],
        settings: sampleSettings,
      };

      const html = renderToStaticMarkup(
        React.createElement(ComponentRenderer, { node: gridNode, dataContext: testDataContext as any })
      );

      expect(html).toContain('Antique Chola Bronze Nataraja');
      expect(html).toContain('Out of Stock');
    });

    // 3. Change free shipping threshold and verify shipping announcement banner updates
    it('Matrix 3: Changing logistics free shipping threshold updates announcement-bar banner', () => {
      const announcementNode: ComponentNode = {
        id: 'cmp_announcement',
        type: 'announcement-bar',
        name: 'Announcement Bar',
        props: {},
        styles: {},
        children: [],
        visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
      };

      const customLogisticsContext = {
        products: [],
        inventory: [],
        logistics: [
          {
            id: 'log_express',
            name: 'Express Courier',
            cost: 15000,
            freeAbove: 499900, // 4,999 INR
            estimatedDays: '1-2 days',
            zones: 'ALL',
            codAvailable: true,
            pickupAvailable: false,
            active: true,
          },
        ],
        settings: {
          ...sampleSettings,
          announcementMessage: '', // Left blank to test auto logistics threshold banner
        },
      };

      const html = renderToStaticMarkup(
        React.createElement(ComponentRenderer, { node: announcementNode, dataContext: customLogisticsContext as any })
      );

      expect(html).toContain('4,999');
      expect(html).toContain('Shipping on all orders over');
    });

    // 4. Change store email / contact and verify footer / contact updates
    it('Matrix 4: Changing store email & phone updates Footer component', () => {
      const footerNode: ComponentNode = {
        id: 'cmp_footer',
        type: 'footer',
        name: 'Footer',
        props: {},
        styles: {},
        children: [],
        visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
      };

      const contactContext = {
        products: [],
        inventory: [],
        logistics: [],
        settings: {
          ...sampleSettings,
          storeName: 'Jaipur Jewels Emporium',
          email: 'vip-concierge@jaipurjewels.in',
          phone: '+91 141 260 0000',
        },
      };

      const html = renderToStaticMarkup(
        React.createElement(ComponentRenderer, { node: footerNode, dataContext: contactContext as any })
      );

      expect(html).toContain('Jaipur Jewels Emporium');
      expect(html).toContain('vip-concierge@jaipurjewels.in');
      expect(html).toContain('+91 141 260 0000');
    });

    // 5. Change currency and verify price formatting updates
    it('Matrix 5: Changing currency to USD formats product prices with $ symbol', () => {
      const gridNode: ComponentNode = {
        id: 'cmp_usd_grid',
        type: 'product-grid',
        name: 'Product Grid',
        props: { columns: 2, limit: 4 },
        styles: {},
        children: [],
        visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
      };

      const usdDataContext = {
        products: [
          {
            id: 'prod_usd_item',
            name: 'Pashmina Stole',
            price: 199, // $199.00 (USD units)
            currency: 'USD',
            category: 'Textiles',
          },
        ],
        inventory: [{ productId: 'prod_usd_item', stockStatus: 'in_stock' }],
        logistics: [],
        settings: {
          ...sampleSettings,
          currency: 'USD',
        },
      };

      const html = renderToStaticMarkup(
        React.createElement(ComponentRenderer, { node: gridNode, dataContext: usdDataContext as any })
      );

      expect(html).toContain('$199');
    });

    // 6. Current template editing receives auto data population
    it('Matrix 6: SectionRenderer automatically passes DataContext to child components', () => {
      const sectionWithGrid: ComponentNode = {
        id: 'sec_products',
        type: 'section-container',
        name: 'Featured Collection',
        props: { title: 'Featured Collection' },
        styles: {},
        visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
        children: [
          {
            id: 'grid_inside_section',
            type: 'product-grid',
            name: 'Products',
            props: { title: 'Featured Collection', limit: 4 },
            styles: {},
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
        ],
      };

      const dataContext = {
        products: [
          {
            id: 'prod_auto_pop',
            name: 'Blue Pottery Ceramic Plate',
            price: 89900,
            currency: 'INR',
            category: 'Pottery',
          },
        ],
        inventory: [{ productId: 'prod_auto_pop', stockStatus: 'in_stock' }],
        logistics: [],
        settings: sampleSettings,
      };

      const html = renderToStaticMarkup(
        React.createElement(SectionRenderer, { section: sectionWithGrid, dataContext: dataContext as any })
      );

      expect(html).toContain('Featured Collection');
      expect(html).toContain('Blue Pottery Ceramic Plate');
      expect(html).toContain('899');
    });
  });

  // ==============================================================================
  // 4. DATA MODES (SAMPLE, LIVE, SNAPSHOT)
  // ==============================================================================
  describe('Data Source Modes & Refresh Capability', () => {
    it('should support sample mode default fallback data', async () => {
      const data = await fetchStorefrontData('sample');
      expect(data.mode).toBe('sample');
      expect(data.settings.storeName).toBeDefined();
      expect(Array.isArray(data.products)).toBe(true);
    });

    it('should freeze point-in-time snapshot and maintain isolation from live updates', async () => {
      const snapshot = await fetchStorefrontData('sample');
      const frozenSettings = { ...snapshot.settings, storeName: 'Frozen Sovereign Time Capsule' };
      const frozenSnapshot = { ...snapshot, settings: frozenSettings };

      setSnapshotData(frozenSnapshot);

      // Verify that fetchStorefrontData in snapshot mode returns the frozen snapshot
      const retrieved = await fetchStorefrontData('snapshot');
      expect(retrieved.mode).toBe('snapshot');
      expect(retrieved.settings.storeName).toBe('Frozen Sovereign Time Capsule');

      // Clear snapshot and verify reversion
      clearSnapshotData();
      const fresh = await fetchStorefrontData('sample');
      expect(fresh.settings.storeName).not.toBe('Frozen Sovereign Time Capsule');
    });
  });
});
