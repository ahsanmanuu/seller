/**
 * Step 12 — Flow 25: Analytics & Insights Test Suite
 *
 * Comprehensive end-to-end and unit tests verifying:
 *   1. Events Tracking System:
 *        - All 7 event types: page_view, product_view, add_to_cart, checkout_started, purchase, search, form_submit
 *        - Batch event ingestion
 *        - Recent events query with filtering, period dates, and pagination
 *   2. Dashboard Metrics Engine:
 *        - revenue & revenue growth calculation
 *        - conversion rate & full funnel telemetry (page_views -> purchases)
 *        - AOV (Average Order Value)
 *        - top products ranked by revenue, volume, and view conversion
 *        - fulfillment delays detection (>2 days SLA window)
 *        - sync errors telemetry (channels breakdown & recent errors)
 *        - inventory alerts (low stock <=5 and out of stock = 0)
 *   3. AI Insights Engine:
 *        - low stock alerts (critical stockout & warning thresholds)
 *        - falling conversion (cart abandonment spike detection)
 *        - best-selling items (top revenue driver identification)
 *        - refund spike (abnormal refund surge alert)
 *        - logistics bottleneck (dispatch delays & courier escalation)
 *        - insight status lifecycle (active -> acknowledged -> resolved / dismissed)
 *   4. Event Bus Telemetry:
 *        - order.paid auto-records purchase event
 *        - form.submitted auto-records form_submit event
 *   5. HTTP API Integration:
 *        - POST /api/storefront/:identifier/events
 *        - POST /api/storefront/:identifier/events/batch
 *        - GET /api/seller/analytics/:storeId/dashboard
 *        - GET /api/seller/analytics/:storeId/events
 *        - GET /api/seller/analytics/:storeId/insights
 *        - POST /api/seller/analytics/:storeId/insights/generate
 *        - PATCH /api/seller/analytics/:storeId/insights/:insightId
 */

process.env.NODE_ENV = 'test';
process.env.SKIP_PRODUCTION_CONFIG_CHECK = 'true';
process.env.RATE_LIMIT_ENABLED = 'false';

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AnalyticsService } from '../services/analyticsService.js';
import { analyticsRouter } from '../routes/analyticsRoutes.js';
import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';
import { Store } from '../db/schema.js';

describe('Flow 25: Analytics & Insights', () => {
  const storeId = 'store_analytics_test_25';
  const storeSlug = 'heritage-analytics';

  // In-memory HTTP route dispatch helper
  async function dispatchAnalyticsRoute(
    method: string,
    urlPath: string,
    options: {
      query?: Record<string, any>;
      body?: any;
      role?: 'staff' | 'admin' | 'owner' | 'viewer';
      isPublic?: boolean;
    } = {}
  ) {
    return new Promise<{ status: number; headers: Record<string, string>; body: any }>((resolve) => {
      const [pathOnly, queryStr] = urlPath.split('?');
      const query = { ...(options.query || {}) };
      if (queryStr) {
        new URLSearchParams(queryStr).forEach((v, k) => {
          query[k] = v;
        });
      }

      const role = options.role || 'staff';
      const req: any = {
        method,
        url: pathOnly,
        query,
        body: options.body || {},
        headers: options.isPublic ? {} : { 'x-store-id': storeId },
        params: {},
        auth: options.isPublic ? undefined : { userId: 'usr_merchant_25', role },
        tenant: options.isPublic ? undefined : { storeId, role, memberId: 'mem_25' },
      };

      let statusCode = 200;
      const headers: Record<string, string> = {};

      const res: any = {
        statusCode: 200,
        status(code: number) {
          statusCode = code;
          this.statusCode = code;
          return this;
        },
        setHeader(k: string, v: string) {
          headers[k.toLowerCase()] = v;
          return this;
        },
        getHeader(k: string) {
          return headers[k.toLowerCase()];
        },
        json(data: any) {
          resolve({ status: statusCode, headers, body: data });
        },
        send(data: any) {
          resolve({
            status: statusCode,
            headers,
            body: typeof data === 'object' ? data : { raw: data },
          });
        },
      };

      analyticsRouter(req, res, (err: any) => {
        resolve({
          status: err ? 500 : 404,
          headers,
          body: err ? { error: err.message } : { error: 'Route not found' },
        });
      });
    });
  }

  beforeEach(() => {
    // Reset database state & collections
    db.stores = [];
    db.products = [];
    db.orders = [];
    db.analyticsEvents = [];
    db.analyticsInsights = [];
    db.syncQueue = [];
    db.syncLogs = [];

    // Initialize analytics event bus listeners
    AnalyticsService.init();

    // 1. Seed Store
    const testStore: Store = {
      id: storeId,
      name: 'Heritage Royal Crafts',
      slug: storeSlug,
      owner_id: 'usr_merchant_25',
      status: 'ACTIVE',
      currency: 'INR',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as any;
    db.stores.push(testStore);

    // 2. Seed Products
    db.products.push(
      {
        id: 'prod_mayur_diya',
        storeId,
        title: 'Imperial Mayur Brass Diya',
        basePrice: 2499,
        inventoryCount: 3, // Low stock alert (<= 5)
        stockQuantity: 3,
        status: 'ACTIVE',
      } as any,
      {
        id: 'prod_jaipur_vase',
        storeId,
        title: 'Jaipur Hand-Painted Pottery Vase',
        basePrice: 1899,
        inventoryCount: 28, // Healthy stock
        stockQuantity: 28,
        status: 'ACTIVE',
      } as any,
      {
        id: 'prod_brass_thali',
        storeId,
        title: 'Royal Antique Brass Thali',
        basePrice: 3499,
        inventoryCount: 0, // Out of stock alert (= 0)
        stockQuantity: 0,
        status: 'ACTIVE',
      } as any
    );
  });

  // =========================================================================
  // 1. EVENTS TRACKING SYSTEM
  // =========================================================================
  describe('1. Events Tracking System', () => {
    it('tracks all 7 event types: page_view, product_view, add_to_cart, checkout_started, purchase, search, form_submit', () => {
      const sessionId = 'sess_patron_01';

      // 1. page_view
      const e1 = AnalyticsService.trackEvent(storeId, {
        eventType: 'page_view',
        sessionId,
        path: '/',
        metadata: { title: 'Home Showcase', device: 'desktop' },
      });
      assert.ok(e1.id.startsWith('evt_'));
      assert.equal(e1.eventType, 'page_view');
      assert.equal(e1.path, '/');

      // 2. product_view
      const e2 = AnalyticsService.trackEvent(storeId, {
        eventType: 'product_view',
        sessionId,
        path: '/products/prod_mayur_diya',
        metadata: { productId: 'prod_mayur_diya', title: 'Imperial Mayur Brass Diya', price: 2499 },
      });
      assert.equal(e2.eventType, 'product_view');
      assert.equal(e2.metadata.productId, 'prod_mayur_diya');

      // 3. add_to_cart
      const e3 = AnalyticsService.trackEvent(storeId, {
        eventType: 'add_to_cart',
        sessionId,
        metadata: { productId: 'prod_mayur_diya', quantity: 2, price: 2499, total: 4998 },
      });
      assert.equal(e3.eventType, 'add_to_cart');
      assert.equal(e3.metadata.total, 4998);

      // 4. checkout_started
      const e4 = AnalyticsService.trackEvent(storeId, {
        eventType: 'checkout_started',
        sessionId,
        metadata: { cartTotal: 4998, itemsCount: 2 },
      });
      assert.equal(e4.eventType, 'checkout_started');

      // 5. purchase
      const e5 = AnalyticsService.trackEvent(storeId, {
        eventType: 'purchase',
        sessionId,
        metadata: {
          orderId: 'ord_101',
          revenue: 4998,
          items: [{ productId: 'prod_mayur_diya', quantity: 2, price: 2499 }],
        },
      });
      assert.equal(e5.eventType, 'purchase');
      assert.equal(e5.metadata.revenue, 4998);

      // 6. search
      const e6 = AnalyticsService.trackEvent(storeId, {
        eventType: 'search',
        sessionId,
        metadata: { query: 'brass diya', resultsCount: 4 },
      });
      assert.equal(e6.eventType, 'search');
      assert.equal(e6.metadata.query, 'brass diya');

      // 7. form_submit
      const e7 = AnalyticsService.trackEvent(storeId, {
        eventType: 'form_submit',
        sessionId,
        path: '/contact',
        metadata: { formId: 'bespoke_inquiry', fieldsCount: 3 },
      });
      assert.equal(e7.eventType, 'form_submit');

      assert.equal(db.analyticsEvents.length, 7);
    });

    it('ingests batch of analytics events in a single transaction', () => {
      const batch = AnalyticsService.trackEventsBatch(storeId, [
        { eventType: 'page_view', sessionId: 'sess_batch_1', path: '/' },
        { eventType: 'page_view', sessionId: 'sess_batch_1', path: '/catalog' },
        { eventType: 'search', sessionId: 'sess_batch_1', metadata: { query: 'vase' } },
      ]);

      assert.equal(batch.length, 3);
      assert.equal(db.analyticsEvents.length, 3);
      assert.equal(batch[2].eventType, 'search');
    });

    it('queries recent events with eventType filter and pagination', () => {
      for (let i = 0; i < 15; i++) {
        AnalyticsService.trackEvent(storeId, {
          eventType: i % 2 === 0 ? 'page_view' : 'product_view',
          sessionId: `sess_${i}`,
        });
      }

      // Filter by page_view
      const pageViews = AnalyticsService.getRecentEvents(storeId, { eventType: 'page_view', limit: 10 });
      assert.equal(pageViews.total, 8);
      assert.ok(pageViews.events.every((e) => e.eventType === 'page_view'));

      // Pagination
      const page1 = AnalyticsService.getRecentEvents(storeId, { limit: 5, offset: 0 });
      const page2 = AnalyticsService.getRecentEvents(storeId, { limit: 5, offset: 5 });
      assert.equal(page1.events.length, 5);
      assert.equal(page2.events.length, 5);
      assert.notEqual(page1.events[0].id, page2.events[0].id);
    });
  });

  // =========================================================================
  // 2. DASHBOARD METRICS CALCULATION
  // =========================================================================
  describe('2. Dashboard Metrics Engine', () => {
    it('accurately calculates revenue, conversion rate, AOV and funnel metrics', () => {
      // Simulate 100 page views across 50 sessions
      for (let i = 0; i < 50; i++) {
        const sId = `sess_funnel_${i}`;
        AnalyticsService.trackEvent(storeId, { eventType: 'page_view', sessionId: sId });
        AnalyticsService.trackEvent(storeId, { eventType: 'page_view', sessionId: sId });

        // 20 product views
        if (i < 20) {
          AnalyticsService.trackEvent(storeId, {
            eventType: 'product_view',
            sessionId: sId,
            metadata: { productId: 'prod_mayur_diya', title: 'Imperial Mayur Brass Diya' },
          });
        }

        // 10 add to carts
        if (i < 10) {
          AnalyticsService.trackEvent(storeId, {
            eventType: 'add_to_cart',
            sessionId: sId,
            metadata: { productId: 'prod_mayur_diya', quantity: 1, price: 2499 },
          });
        }

        // 6 checkout started
        if (i < 6) {
          AnalyticsService.trackEvent(storeId, { eventType: 'checkout_started', sessionId: sId });
        }

        // 4 purchases
        if (i < 4) {
          AnalyticsService.trackEvent(storeId, {
            eventType: 'purchase',
            sessionId: sId,
            metadata: {
              orderId: `ord_${i}`,
              revenue: 2499,
              items: [{ productId: 'prod_mayur_diya', quantity: 1, price: 2499 }],
            },
          });
        }
      }

      const metrics = AnalyticsService.getDashboardMetrics(storeId, { period: 'last_7_days' });

      // Revenue: 4 * 2499 = 9996
      assert.equal(metrics.revenue, 9996);
      assert.equal(metrics.totalOrders, 4);
      assert.equal(metrics.totalSessions, 50);
      assert.equal(metrics.totalPageViews, 100);

      // Conversion rate: (4 purchases / 50 sessions) * 100 = 8.00%
      assert.equal(metrics.conversionRate, 8);

      // AOV: 9996 / 4 = 2499
      assert.equal(metrics.aov, 2499);

      // Funnel
      assert.equal(metrics.funnel.pageViews, 100);
      assert.equal(metrics.funnel.productViews, 20);
      assert.equal(metrics.funnel.addToCart, 10);
      assert.equal(metrics.funnel.checkoutStarted, 6);
      assert.equal(metrics.funnel.purchases, 4);
    });

    it('identifies and ranks top products with revenue, volume, and view conversion', () => {
      // Product 1 views & purchases
      for (let i = 0; i < 10; i++) {
        AnalyticsService.trackEvent(storeId, {
          eventType: 'product_view',
          sessionId: `sess_${i}`,
          metadata: { productId: 'prod_mayur_diya', title: 'Imperial Mayur Brass Diya' },
        });
      }
      AnalyticsService.trackEvent(storeId, {
        eventType: 'purchase',
        sessionId: 'sess_p1',
        metadata: {
          items: [{ productId: 'prod_mayur_diya', title: 'Imperial Mayur Brass Diya', quantity: 5, price: 2499 }],
        },
      });

      // Product 2 views & purchases
      for (let i = 0; i < 5; i++) {
        AnalyticsService.trackEvent(storeId, {
          eventType: 'product_view',
          sessionId: `sess_v2_${i}`,
          metadata: { productId: 'prod_jaipur_vase', title: 'Jaipur Hand-Painted Pottery Vase' },
        });
      }
      AnalyticsService.trackEvent(storeId, {
        eventType: 'purchase',
        sessionId: 'sess_p2',
        metadata: {
          items: [{ productId: 'prod_jaipur_vase', title: 'Jaipur Hand-Painted Pottery Vase', quantity: 2, price: 1899 }],
        },
      });

      const metrics = AnalyticsService.getDashboardMetrics(storeId, { period: 'last_7_days' });
      assert.ok(metrics.topProducts.length >= 2);

      // Top product should be Mayur Diya: 5 * 2499 = 12495
      assert.equal(metrics.topProducts[0].id, 'prod_mayur_diya');
      assert.equal(metrics.topProducts[0].revenue, 12495);
      assert.equal(metrics.topProducts[0].unitsSold, 5);
      assert.equal(metrics.topProducts[0].views, 10);
      assert.equal(metrics.topProducts[0].conversionRate, 50);

      // Second product
      assert.equal(metrics.topProducts[1].id, 'prod_jaipur_vase');
      assert.equal(metrics.topProducts[1].revenue, 3798);
      assert.equal(metrics.topProducts[1].unitsSold, 2);
    });

    it('detects fulfillment delays for orders pending past 2 days SLA window', () => {
      const now = Date.now();
      const threeDaysAgo = new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString();
      const fourDaysAgo = new Date(now - 4 * 24 * 60 * 60 * 1000).toISOString();
      const oneHourAgo = new Date(now - 60 * 60 * 1000).toISOString();

      // Delayed orders
      db.orders.push(
        {
          id: 'ord_delay_1',
          storeId,
          orderStatus: 'CONFIRMED',
          status: 'CONFIRMED',
          createdAt: threeDaysAgo,
          customer: { name: 'Aarav Patel', city: 'Ahmedabad' },
        } as any,
        {
          id: 'ord_delay_2',
          storeId,
          orderStatus: 'PROCESSING',
          status: 'PROCESSING',
          createdAt: fourDaysAgo,
          customer: { name: 'Kavita Menon', city: 'Kochi' },
        } as any,
        // On time order (1 hour ago)
        {
          id: 'ord_ontime_1',
          storeId,
          orderStatus: 'PENDING',
          status: 'PENDING',
          createdAt: oneHourAgo,
          customer: { name: 'Rohit Sharma', city: 'Mumbai' },
        } as any
      );

      const metrics = AnalyticsService.getDashboardMetrics(storeId, { period: 'last_7_days' });
      assert.equal(metrics.fulfillmentDelays.delayedOrdersCount, 2);
      assert.ok(metrics.fulfillmentDelays.avgDelayDays >= 3);
      assert.equal(metrics.fulfillmentDelays.delayedOrders[0].orderId, 'ord_delay_1');
      assert.equal(metrics.fulfillmentDelays.delayedOrders[1].orderId, 'ord_delay_2');
    });

    it('summarizes external channel sync errors', () => {
      db.syncLogs.push(
        { id: 'log_1', storeId, channel: 'shopify', status: 'failed', error: 'Rate limit exceeded 429' },
        { id: 'log_2', storeId, channel: 'shopify', status: 'failed', error: 'Authentication token expired' },
        { id: 'log_3', storeId, channel: 'amazon', status: 'failed', error: 'SKU barcode mismatch' }
      );

      const metrics = AnalyticsService.getDashboardMetrics(storeId, { period: 'last_7_days' });
      assert.equal(metrics.syncErrors.totalErrors, 3);
      assert.equal(metrics.syncErrors.channels['shopify'], 2);
      assert.equal(metrics.syncErrors.channels['amazon'], 1);
    });

    it('summarizes low stock and out of stock inventory alerts', () => {
      const metrics = AnalyticsService.getDashboardMetrics(storeId, { period: 'last_7_days' });
      assert.equal(metrics.inventoryAlerts.outOfStockCount, 1); // prod_brass_thali (0 units)
      assert.equal(metrics.inventoryAlerts.lowStockCount, 1); // prod_mayur_diya (3 units)
      assert.equal(metrics.inventoryAlerts.items.length, 2);
    });
  });

  // =========================================================================
  // 3. AI INSIGHTS ENGINE
  // =========================================================================
  describe('3. AI Insights Engine (All 5 Categories)', () => {
    it('Insight 1: generates low_stock_alerts (out of stock and critical low stock)', () => {
      const insights = AnalyticsService.generateAiInsights(storeId);
      const stockoutInsight = insights.find((i) => i.type === 'low_stock_alerts');

      assert.ok(stockoutInsight);
      assert.equal(stockoutInsight?.severity, 'critical');
      assert.ok(stockoutInsight?.title.includes('Stockout Alert'));
      assert.ok(stockoutInsight?.message.includes('0 units remaining'));
      assert.ok(stockoutInsight?.suggestedAction);
    });

    it('Insight 2: generates falling_conversion on high cart abandonment', () => {
      // Simulate 8 add to carts and 0 purchases
      for (let i = 0; i < 8; i++) {
        AnalyticsService.trackEvent(storeId, {
          eventType: 'add_to_cart',
          sessionId: `sess_abandon_${i}`,
          metadata: { productId: 'prod_mayur_diya' },
        });
      }

      const insights = AnalyticsService.generateAiInsights(storeId);
      const abandonmentInsight = insights.find((i) => i.type === 'falling_conversion');

      assert.ok(abandonmentInsight);
      assert.equal(abandonmentInsight?.severity, 'warning');
      assert.ok(abandonmentInsight?.title.includes('Cart Abandonment'));
      assert.ok(abandonmentInsight?.message.includes('100% checkout abandonment'));
      assert.ok(abandonmentInsight?.suggestedAction?.includes('WhatsApp'));
    });

    it('Insight 3: generates best_selling_items highlighting top revenue driver', () => {
      AnalyticsService.trackEvent(storeId, {
        eventType: 'product_view',
        sessionId: 'sess_view',
        metadata: { productId: 'prod_mayur_diya', title: 'Imperial Mayur Brass Diya' },
      });
      AnalyticsService.trackEvent(storeId, {
        eventType: 'purchase',
        sessionId: 'sess_pur',
        metadata: {
          items: [{ productId: 'prod_mayur_diya', title: 'Imperial Mayur Brass Diya', quantity: 6, price: 2499 }],
        },
      });

      const insights = AnalyticsService.generateAiInsights(storeId);
      const topSellerInsight = insights.find((i) => i.type === 'best_selling_items');

      assert.ok(topSellerInsight);
      assert.equal(topSellerInsight?.severity, 'info');
      assert.ok(topSellerInsight?.title.includes('Top Revenue Driver'));
      assert.ok(topSellerInsight?.message.includes('Imperial Mayur Brass Diya'));
      assert.ok(topSellerInsight?.suggestedAction?.includes('hero banner'));
    });

    it('Insight 4: generates refund_spike when refund rate surges above threshold (>5%)', () => {
      // 10 total orders, 2 refunds = 20% refund rate
      for (let i = 0; i < 8; i++) {
        db.orders.push({
          id: `ord_paid_${i}`,
          storeId,
          orderStatus: 'DELIVERED',
          status: 'DELIVERED',
          createdAt: new Date().toISOString(),
        } as any);
      }
      for (let i = 0; i < 2; i++) {
        db.orders.push({
          id: `ord_refund_${i}`,
          storeId,
          orderStatus: 'REFUNDED',
          status: 'REFUNDED',
          isRefunded: true,
          createdAt: new Date().toISOString(),
        } as any);
      }

      const insights = AnalyticsService.generateAiInsights(storeId);
      const refundInsight = insights.find((i) => i.type === 'refund_spike');

      assert.ok(refundInsight);
      assert.equal(refundInsight?.severity, 'critical');
      assert.ok(refundInsight?.title.includes('Refund Rate Surge'));
      assert.ok(refundInsight?.message.includes('20.0%'));
      assert.ok(refundInsight?.suggestedAction?.includes('transit packaging'));
    });

    it('Insight 5: generates logistics_bottleneck on fulfillment dispatch delays', () => {
      const now = Date.now();
      const fourDaysAgo = new Date(now - 4 * 24 * 60 * 60 * 1000).toISOString();

      db.orders.push({
        id: 'ord_delay_express',
        storeId,
        orderStatus: 'PROCESSING',
        status: 'PROCESSING',
        createdAt: fourDaysAgo,
        customer: { name: 'Aditi Deshmukh', city: 'Nagpur' },
      } as any);

      const insights = AnalyticsService.generateAiInsights(storeId);
      const logisticsInsight = insights.find((i) => i.type === 'logistics_bottleneck');

      assert.ok(logisticsInsight);
      assert.equal(logisticsInsight?.severity, 'critical'); // >= 3 days
      assert.ok(logisticsInsight?.title.includes('Logistics Dispatch Bottleneck'));
      assert.ok(logisticsInsight?.suggestedAction?.includes('BlueDart'));
    });

    it('manages AI insight status lifecycle: active -> acknowledged -> resolved', () => {
      AnalyticsService.generateAiInsights(storeId);
      const activeList = AnalyticsService.listInsights(storeId, 'active');
      assert.ok(activeList.length > 0);

      const insightId = activeList[0].id;

      // 1. Acknowledge
      const acked = AnalyticsService.updateInsightStatus(storeId, insightId, 'acknowledged');
      assert.equal(acked.status, 'acknowledged');

      // 2. Resolve
      const resolved = AnalyticsService.updateInsightStatus(storeId, insightId, 'resolved');
      assert.equal(resolved.status, 'resolved');
      assert.ok(resolved.resolvedAt);

      // Verify list filters
      const remainingActive = AnalyticsService.listInsights(storeId, 'active');
      assert.ok(!remainingActive.some((i) => i.id === insightId));

      const resolvedList = AnalyticsService.listInsights(storeId, 'resolved');
      assert.ok(resolvedList.some((i) => i.id === insightId));
    });
  });

  // =========================================================================
  // 4. COMMERCE EVENT BUS INTEGRATION
  // =========================================================================
  describe('4. Commerce Event Bus Auto-Ingestion', () => {
    it('automatically records purchase event when order.paid is emitted', async () => {
      await emit('order.paid' as any, {
        id: 'ord_bus_paid_1',
        storeId,
        totalAmount: 5999,
        items: [{ productId: 'prod_mayur_diya', quantity: 2, price: 2499 }],
      });

      const events = AnalyticsService.getRecentEvents(storeId, { eventType: 'purchase' });
      assert.equal(events.total, 1);
      assert.equal(events.events[0].metadata.orderId, 'ord_bus_paid_1');
      assert.equal(events.events[0].metadata.revenue, 5999);
    });

    it('automatically records form_submit event when form.submitted is emitted', async () => {
      await emit('form.submitted' as any, {
        storeId,
        formId: 'custom_corporate_gifting',
        path: '/corporate',
        fields: { company: 'Tata Trust', budget: '500000' },
      });

      const events = AnalyticsService.getRecentEvents(storeId, { eventType: 'form_submit' });
      assert.equal(events.total, 1);
      assert.equal(events.events[0].path, '/corporate');
      assert.equal(events.events[0].metadata.formId, 'custom_corporate_gifting');
    });
  });

  // =========================================================================
  // 5. HTTP API INTEGRATION
  // =========================================================================
  describe('5. HTTP API Endpoints', () => {
    it('POST /api/storefront/:identifier/events tracks single event publicly', async () => {
      const res = await dispatchAnalyticsRoute('POST', `/storefront/${storeSlug}/events`, {
        isPublic: true,
        body: {
          eventType: 'page_view',
          sessionId: 'sess_http_pub_1',
          path: '/collections/heritage',
          metadata: { device: 'mobile' },
        },
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.event.eventType, 'page_view');
      assert.equal(res.body.event.path, '/collections/heritage');
    });

    it('POST /api/storefront/:identifier/events/batch tracks batch events publicly', async () => {
      const res = await dispatchAnalyticsRoute('POST', `/storefront/${storeSlug}/events/batch`, {
        isPublic: true,
        body: {
          events: [
            { eventType: 'page_view', sessionId: 'sess_batch_http', path: '/' },
            { eventType: 'product_view', sessionId: 'sess_batch_http', metadata: { productId: 'prod_mayur_diya' } },
          ],
        },
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.count, 2);
    });

    it('GET /api/seller/analytics/:storeId/dashboard returns computed metrics', async () => {
      AnalyticsService.trackEvent(storeId, {
        eventType: 'purchase',
        sessionId: 'sess_rev',
        metadata: { revenue: 4999 },
      });

      const res = await dispatchAnalyticsRoute('GET', `/seller/analytics/${storeId}/dashboard?period=last_7_days`);
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.metrics.revenue, 4999);
      assert.ok(res.body.metrics.funnel);
      assert.ok(res.body.metrics.topProducts);
    });

    it('GET /api/seller/analytics/:storeId/events streams event history', async () => {
      AnalyticsService.trackEvent(storeId, { eventType: 'search', sessionId: 'sess_stream', metadata: { query: 'brass' } });

      const res = await dispatchAnalyticsRoute('GET', `/seller/analytics/${storeId}/events?eventType=search`);
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.total, 1);
      assert.equal(res.body.events[0].metadata.query, 'brass');
    });

    it('POST /api/seller/analytics/:storeId/insights/generate & GET /insights', async () => {
      const genRes = await dispatchAnalyticsRoute('POST', `/seller/analytics/${storeId}/insights/generate`);
      assert.equal(genRes.status, 201);
      assert.equal(genRes.body.success, true);
      assert.ok(genRes.body.count > 0);

      const listRes = await dispatchAnalyticsRoute('GET', `/seller/analytics/${storeId}/insights?status=active`);
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.success, true);
      assert.ok(listRes.body.insights.length > 0);
    });

    it('PATCH /api/seller/analytics/:storeId/insights/:insightId updates insight status', async () => {
      AnalyticsService.generateAiInsights(storeId);
      const activeInsights = AnalyticsService.listInsights(storeId, 'active');
      const targetId = activeInsights[0].id;

      const res = await dispatchAnalyticsRoute('PATCH', `/seller/analytics/${storeId}/insights/${targetId}`, {
        body: { status: 'acknowledged' },
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.insight.status, 'acknowledged');
    });
  });
});
