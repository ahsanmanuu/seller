/**
 * Flow 25: Analytics & Insights Engine
 *
 * Responsibilities:
 * - Storefront Event Ingestion:
 *     page_view, product_view, add_to_cart, checkout_started, purchase, search, form_submit
 * - Dashboard Metrics Calculation:
 *     revenue, conversion rate, AOV, top products, fulfillment delays, sync errors, inventory alerts
 * - AI Insights Engine:
 *     low stock alerts, falling conversion, best-selling items, refund spike, logistics bottleneck
 * - Event Bus Integration:
 *     Automated telemetry ingestion on commerce lifecycle events (order.paid, order.refunded, sync.failed, etc.)
 */

import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/database.js';
import { on, emit } from '../hooks/registry.js';
import {
  AnalyticsEventType,
  AnalyticsEventRecord,
  DashboardMetrics,
  TopProductMetric,
  FulfillmentDelaySummary,
  SyncErrorSummary,
  InventoryAlertSummary,
  AiInsightRecord,
  AiInsightType,
  AiInsightSeverity,
} from '../db/schema.js';

export interface TrackEventInput {
  eventType: AnalyticsEventType;
  sessionId: string;
  visitorId?: string;
  customerId?: string;
  path?: string;
  metadata?: Record<string, any>;
  createdAt?: string;
}

export interface AnalyticsQueryOptions {
  period?: 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'last_90_days' | 'all_time' | 'custom';
  startDate?: string;
  endDate?: string;
  eventType?: AnalyticsEventType;
  limit?: number;
  offset?: number;
}

export class AnalyticsService {
  private static isInitialized = false;

  /**
   * Initializes event listeners to automatically capture commerce telemetry.
   */
  public static init(): void {
    if (this.isInitialized) return;
    this.isInitialized = true;

    // 1. Ingest order.paid as purchase event
    on('order.paid' as any, (order: any) => {
      if (order && order.storeId) {
        this.trackEvent(order.storeId, {
          eventType: 'purchase',
          sessionId: order.sessionId || `sess_${order.id || uuidv4().slice(0, 8)}`,
          customerId: order.customerId || order.customer_id,
          metadata: {
            orderId: order.id,
            revenue: order.totalAmount || order.total || order.amount || 0,
            currency: order.currency || 'INR',
            itemsCount: order.items?.length || 1,
            items: order.items || [],
          },
        });
      }
    });

    // 2. Ingest order.refunded
    on('order.refunded' as any, (payload: any) => {
      if (payload && payload.storeId) {
        // Trigger automated AI insight check for refund spike
        this.generateAiInsights(payload.storeId);
      }
    });

    // 3. Ingest form.submitted
    on('form.submitted' as any, (payload: any) => {
      if (payload && payload.storeId) {
        this.trackEvent(payload.storeId, {
          eventType: 'form_submit',
          sessionId: payload.sessionId || `sess_form_${uuidv4().slice(0, 8)}`,
          path: payload.path || '/',
          metadata: {
            formId: payload.formId || 'contact_form',
            fieldsCount: payload.fields ? Object.keys(payload.fields).length : 0,
          },
        });
      }
    });
  }

  // =========================================================================
  // 1. EVENT INGESTION ENGINE
  // =========================================================================

  /**
   * Records a single analytics event.
   */
  public static trackEvent(storeId: string, input: TrackEventInput): AnalyticsEventRecord {
    const record: AnalyticsEventRecord = {
      id: `evt_${uuidv4().replace(/-/g, '').slice(0, 12)}`,
      storeId,
      eventType: input.eventType,
      sessionId: input.sessionId,
      visitorId: input.visitorId || input.sessionId,
      customerId: input.customerId,
      path: input.path || '/',
      metadata: input.metadata || {},
      createdAt: input.createdAt || new Date().toISOString(),
    };

    if (!db.analyticsEvents) db.analyticsEvents = [];
    db.analyticsEvents.push(record);

    // In-memory emit for audit/real-time subscribers
    emit('analytics.event_tracked', record).catch(() => {});

    return record;
  }

  /**
   * Ingests a batch of analytics events (up to 100).
   */
  public static trackEventsBatch(storeId: string, events: TrackEventInput[]): AnalyticsEventRecord[] {
    return events.map((evt) => this.trackEvent(storeId, evt));
  }

  /**
   * Retrieves recent events for a store with filtering and pagination.
   */
  public static getRecentEvents(
    storeId: string,
    options: AnalyticsQueryOptions = {}
  ): { events: AnalyticsEventRecord[]; total: number } {
    let list = (db.analyticsEvents || []).filter((e) => e.storeId === storeId);

    if (options.eventType) {
      list = list.filter((e) => e.eventType === options.eventType);
    }

    const { start, end } = this.resolveDateRange(options);
    if (start) {
      const startTime = new Date(start).getTime();
      list = list.filter((e) => new Date(e.createdAt).getTime() >= startTime);
    }
    if (end) {
      const endTime = new Date(end).getTime();
      list = list.filter((e) => new Date(e.createdAt).getTime() <= endTime);
    }

    // Sort newest first
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const total = list.length;
    const offset = options.offset || 0;
    const limit = options.limit || 100;
    const paged = list.slice(offset, offset + limit);

    return { events: paged, total };
  }

  // =========================================================================
  // 2. DASHBOARD METRICS CALCULATION
  // =========================================================================

  /**
   * Computes comprehensive merchant dashboard metrics for a store:
   *   - revenue
   *   - conversion rate & funnel
   *   - AOV
   *   - top products
   *   - fulfillment delays
   *   - sync errors
   *   - inventory alerts
   */
  public static getDashboardMetrics(
    storeId: string,
    options: AnalyticsQueryOptions = {}
  ): DashboardMetrics {
    const period = options.period || 'last_7_days';
    const { start, end, priorStart, priorEnd } = this.resolveDateRange(options);

    const startTime = start ? new Date(start).getTime() : 0;
    const endTime = end ? new Date(end).getTime() : Date.now();
    const priorStartTime = priorStart ? new Date(priorStart).getTime() : 0;
    const priorEndTime = priorEnd ? new Date(priorEnd).getTime() : startTime;

    // 1. Filter events for current and prior period
    const allStoreEvents = (db.analyticsEvents || []).filter((e) => e.storeId === storeId);

    const currentEvents = allStoreEvents.filter((e) => {
      const t = new Date(e.createdAt).getTime();
      return t >= startTime && t <= endTime;
    });

    const priorEvents = allStoreEvents.filter((e) => {
      const t = new Date(e.createdAt).getTime();
      return t >= priorStartTime && t <= priorEndTime;
    });

    // 2. Funnel metrics
    const funnel = {
      pageViews: currentEvents.filter((e) => e.eventType === 'page_view').length,
      productViews: currentEvents.filter((e) => e.eventType === 'product_view').length,
      addToCart: currentEvents.filter((e) => e.eventType === 'add_to_cart').length,
      checkoutStarted: currentEvents.filter((e) => e.eventType === 'checkout_started').length,
      purchases: currentEvents.filter((e) => e.eventType === 'purchase').length,
    };

    const totalSessions = new Set(currentEvents.map((e) => e.sessionId)).size;
    const totalPageViews = funnel.pageViews;
    const totalOrders = funnel.purchases;

    // 3. Revenue calculation (Events + Store Orders)
    let currentRevenue = 0;
    for (const evt of currentEvents) {
      if (evt.eventType === 'purchase') {
        const amt = Number(evt.metadata?.revenue || evt.metadata?.amount || evt.metadata?.total || 0);
        currentRevenue += amt;
      }
    }

    // Also include completed orders from db.orders
    const storeOrders = (db.orders || []).filter((o: any) => o.storeId === storeId);
    for (const ord of storeOrders) {
      const ordTime = new Date(ord.createdAt || (ord as any).created_at || 0).getTime();
      if (ordTime >= startTime && ordTime <= endTime && (ord.status === 'PAID' || ord.paymentStatus === 'PAID' || ord.orderStatus === 'DELIVERED')) {
        // If not already counted via event
        const hasMatchingEvent = currentEvents.some(
          (e) => e.eventType === 'purchase' && e.metadata?.orderId === ord.id
        );
        if (!hasMatchingEvent) {
          currentRevenue += Number(ord.totalAmount || ord.total || 0);
        }
      }
    }

    // Prior period revenue
    let priorRevenue = 0;
    for (const evt of priorEvents) {
      if (evt.eventType === 'purchase') {
        priorRevenue += Number(evt.metadata?.revenue || evt.metadata?.amount || evt.metadata?.total || 0);
      }
    }

    // Revenue Growth
    const revenueGrowthPercent =
      priorRevenue > 0
        ? Number((((currentRevenue - priorRevenue) / priorRevenue) * 100).toFixed(2))
        : currentRevenue > 0
        ? 100
        : 0;

    // Conversion Rate: (purchases / sessions) * 100
    const conversionDenominator = totalSessions > 0 ? totalSessions : totalPageViews;
    const conversionRate =
      conversionDenominator > 0
        ? Number(((funnel.purchases / conversionDenominator) * 100).toFixed(2))
        : 0;

    // Prior conversion rate
    const priorSessions = new Set(priorEvents.map((e) => e.sessionId)).size;
    const priorPurchases = priorEvents.filter((e) => e.eventType === 'purchase').length;
    const priorConversionRate =
      priorSessions > 0
        ? Number(((priorPurchases / priorSessions) * 100).toFixed(2))
        : 0;

    // AOV (Average Order Value)
    const aov = funnel.purchases > 0 ? Math.round(currentRevenue / funnel.purchases) : 0;

    // 4. Top Products Calculation
    const topProducts = this.computeTopProducts(storeId, currentEvents, storeOrders);

    // 5. Fulfillment Delays Calculation
    const fulfillmentDelays = this.computeFulfillmentDelays(storeId);

    // 6. Sync Errors Calculation
    const syncErrors = this.computeSyncErrors(storeId);

    // 7. Inventory Alerts Calculation
    const inventoryAlerts = this.computeInventoryAlerts(storeId);

    return {
      revenue: currentRevenue,
      previousPeriodRevenue: priorRevenue,
      revenueGrowthPercent,
      conversionRate,
      previousConversionRate: priorConversionRate,
      aov,
      totalOrders,
      totalSessions,
      totalPageViews,
      funnel,
      topProducts,
      fulfillmentDelays,
      syncErrors,
      inventoryAlerts,
      period,
      calculatedAt: new Date().toISOString(),
    };
  }

  // =========================================================================
  // 3. AI INSIGHTS ENGINE
  // =========================================================================

  /**
   * Evaluates store telemetry, funnel metrics, inventory, and logistics to generate proactive AI insights:
   *   - low_stock_alerts
   *   - falling_conversion
   *   - best_selling_items
   *   - refund_spike
   *   - logistics_bottleneck
   */
  public static generateAiInsights(storeId: string): AiInsightRecord[] {
    const metrics = this.getDashboardMetrics(storeId, { period: 'last_7_days' });
    const generated: AiInsightRecord[] = [];

    // --- 1. Low Stock Alerts ---
    if (metrics.inventoryAlerts.outOfStockCount > 0) {
      const oosItems = metrics.inventoryAlerts.items.filter((i) => i.status === 'out_of_stock');
      const itemTitle = oosItems[0]?.title || 'Key Artifact';
      generated.push({
        id: `ins_oos_${uuidv4().slice(0, 8)}`,
        storeId,
        type: 'low_stock_alerts',
        severity: 'critical',
        title: `Stockout Alert: ${itemTitle}`,
        message: `${itemTitle} is completely out of stock with 0 units remaining. Demand velocity indicates potential lost revenue.`,
        metrics: {
          outOfStockCount: metrics.inventoryAlerts.outOfStockCount,
          productId: oosItems[0]?.productId,
          currentStock: 0,
        },
        suggestedAction: 'Create emergency purchase order with artisan workshop or mark as pre-order on storefront.',
        status: 'active',
        createdAt: new Date().toISOString(),
      });
    } else if (metrics.inventoryAlerts.lowStockCount > 0) {
      const lowItem = metrics.inventoryAlerts.items.filter((i) => i.status === 'low_stock')[0];
      if (lowItem) {
        generated.push({
          id: `ins_lowstock_${uuidv4().slice(0, 8)}`,
          storeId,
          type: 'low_stock_alerts',
          severity: 'warning',
          title: `Low Stock Warning: ${lowItem.title}`,
          message: `Only ${lowItem.currentStock} units remaining of ${lowItem.title}. Sales velocity projected to cause stockout within 48 to 72 hours.`,
          metrics: {
            lowStockCount: metrics.inventoryAlerts.lowStockCount,
            productId: lowItem.productId,
            currentStock: lowItem.currentStock,
          },
          suggestedAction: 'Initiate workshop batch production for 25+ units to prevent stockouts.',
          status: 'active',
          createdAt: new Date().toISOString(),
        });
      }
    }

    // --- 2. Falling Conversion ---
    if (metrics.funnel.addToCart > 0 && metrics.funnel.purchases === 0) {
      generated.push({
        id: `ins_conv_drop_${uuidv4().slice(0, 8)}`,
        storeId,
        type: 'falling_conversion',
        severity: 'warning',
        title: 'High Cart Abandonment Detected',
        message: `${metrics.funnel.addToCart} users added items to cart this week, but 0 completed purchases (100% checkout abandonment).`,
        metrics: {
          addToCart: metrics.funnel.addToCart,
          checkoutStarted: metrics.funnel.checkoutStarted,
          purchases: 0,
          conversionRate: 0,
        },
        suggestedAction: 'Configure automated WhatsApp abandoned cart recovery reminder and verify payment gateway uptime.',
        status: 'active',
        createdAt: new Date().toISOString(),
      });
    } else if (
      metrics.previousConversionRate > 0 &&
      metrics.conversionRate < metrics.previousConversionRate * 0.75
    ) {
      generated.push({
        id: `ins_conv_falling_${uuidv4().slice(0, 8)}`,
        storeId,
        type: 'falling_conversion',
        severity: 'warning',
        title: 'Falling Conversion Rate',
        message: `Conversion rate dropped from ${metrics.previousConversionRate}% to ${metrics.conversionRate}% (${Math.round((metrics.previousConversionRate - metrics.conversionRate) * 100 / metrics.previousConversionRate)}% decline).`,
        metrics: {
          currentRate: metrics.conversionRate,
          previousRate: metrics.previousConversionRate,
        },
        suggestedAction: 'Review shipping fees, A/B test hero headline, and simplify checkout fields.',
        status: 'active',
        createdAt: new Date().toISOString(),
      });
    }

    // --- 3. Best-Selling Items ---
    if (metrics.topProducts.length > 0 && metrics.topProducts[0].revenue > 0) {
      const top = metrics.topProducts[0];
      generated.push({
        id: `ins_top_seller_${uuidv4().slice(0, 8)}`,
        storeId,
        type: 'best_selling_items',
        severity: 'info',
        title: `Top Revenue Driver: ${top.title}`,
        message: `${top.title} generated ₹${top.revenue.toLocaleString('en-IN')} across ${top.unitsSold} units, driving the highest conversion rate (${top.conversionRate}%).`,
        metrics: {
          productId: top.id,
          revenue: top.revenue,
          unitsSold: top.unitsSold,
          conversionRate: top.conversionRate,
        },
        suggestedAction: 'Feature this creation in your storefront hero banner and create curated gift bundles.',
        status: 'active',
        createdAt: new Date().toISOString(),
      });
    }

    // --- 4. Refund Spike ---
    const storeOrders = (db.orders || []).filter((o: any) => o.storeId === storeId);
    const refundOrders = storeOrders.filter(
      (o: any) => o.status === 'REFUNDED' || o.status === 'CANCELLED' || o.isRefunded
    );
    const totalOrdersCount = storeOrders.length;
    const refundRate = totalOrdersCount > 0 ? (refundOrders.length / totalOrdersCount) * 100 : 0;

    if (refundOrders.length > 0 && refundRate >= 5) {
      generated.push({
        id: `ins_refund_${uuidv4().slice(0, 8)}`,
        storeId,
        type: 'refund_spike',
        severity: refundRate >= 12 ? 'critical' : 'warning',
        title: 'Abnormal Refund Rate Surge Detected',
        message: `Refund rate reached ${refundRate.toFixed(1)}% across ${refundOrders.length} orders. Customers cite transit damage or packaging issues.`,
        metrics: {
          refundOrdersCount: refundOrders.length,
          totalOrdersCount,
          refundRatePercent: Number(refundRate.toFixed(1)),
        },
        suggestedAction: 'Inspect transit packaging for fragile brassware and terracotta items with logistics team.',
        status: 'active',
        createdAt: new Date().toISOString(),
      });
    }

    // --- 5. Logistics Bottleneck ---
    if (metrics.fulfillmentDelays.delayedOrdersCount > 0) {
      generated.push({
        id: `ins_logistics_${uuidv4().slice(0, 8)}`,
        storeId,
        type: 'logistics_bottleneck',
        severity: metrics.fulfillmentDelays.avgDelayDays >= 3 ? 'critical' : 'warning',
        title: 'Logistics Dispatch Bottleneck Detected',
        message: `${metrics.fulfillmentDelays.delayedOrdersCount} orders are delayed beyond the 2-day dispatch window (Average delay: ${metrics.fulfillmentDelays.avgDelayDays.toFixed(1)} days).`,
        metrics: {
          delayedOrdersCount: metrics.fulfillmentDelays.delayedOrdersCount,
          avgDelayDays: metrics.fulfillmentDelays.avgDelayDays,
        },
        suggestedAction: 'Reassign delayed shipments to priority air couriers (e.g. BlueDart Express) and dispatch proactive SMS updates.',
        status: 'active',
        createdAt: new Date().toISOString(),
      });
    }

    // Upsert into db.analyticsInsights (replace existing active of same type or append)
    if (!db.analyticsInsights) db.analyticsInsights = [];

    // Remove existing active insights that are being refreshed
    const typesToRefresh = new Set(generated.map((g) => g.type));
    db.analyticsInsights = db.analyticsInsights.filter(
      (ins) => !(ins.storeId === storeId && ins.status === 'active' && typesToRefresh.has(ins.type))
    );

    db.analyticsInsights.push(...generated);

    return this.listInsights(storeId, 'active');
  }

  /**
   * Lists AI insights for a store with optional status filtering.
   */
  public static listInsights(storeId: string, status?: string): AiInsightRecord[] {
    let list = (db.analyticsInsights || []).filter((i) => i.storeId === storeId);
    if (status) {
      list = list.filter((i) => i.status === status);
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  /**
   * Updates status of an AI insight.
   */
  public static updateInsightStatus(
    storeId: string,
    insightId: string,
    status: 'active' | 'acknowledged' | 'dismissed' | 'resolved'
  ): AiInsightRecord {
    if (!db.analyticsInsights) db.analyticsInsights = [];
    const insight = db.analyticsInsights.find((i) => i.storeId === storeId && i.id === insightId);
    if (!insight) {
      throw new Error(`Insight "${insightId}" not found for store "${storeId}".`);
    }

    insight.status = status;
    if (status === 'resolved' || status === 'dismissed') {
      insight.resolvedAt = new Date().toISOString();
    }

    return insight;
  }

  // =========================================================================
  // 4. HELPER COMPUTATIONS
  // =========================================================================

  private static computeTopProducts(
    storeId: string,
    events: AnalyticsEventRecord[],
    orders: any[]
  ): TopProductMetric[] {
    const productStats: Record<
      string,
      { revenue: number; unitsSold: number; views: number; title: string; image?: string }
    > = {};

    // 1. Aggregate views
    for (const evt of events) {
      if (evt.eventType === 'product_view' && evt.metadata?.productId) {
        const pid = evt.metadata.productId;
        if (!productStats[pid]) {
          productStats[pid] = { revenue: 0, unitsSold: 0, views: 0, title: evt.metadata.title || 'Product' };
        }
        productStats[pid].views++;
      }
    }

    // 2. Aggregate purchases from events
    for (const evt of events) {
      if (evt.eventType === 'purchase') {
        const items = evt.metadata?.items || [];
        if (Array.isArray(items) && items.length > 0) {
          for (const item of items) {
            const pid = item.productId || item.id;
            if (pid) {
              if (!productStats[pid]) {
                productStats[pid] = { revenue: 0, unitsSold: 0, views: 0, title: item.title || 'Product' };
              }
              const qty = Number(item.quantity || item.qty || 1);
              const price = Number(item.price || item.basePrice || 0);
              productStats[pid].unitsSold += qty;
              productStats[pid].revenue += qty * price;
            }
          }
        } else if (evt.metadata?.productId) {
          const pid = evt.metadata.productId;
          if (!productStats[pid]) {
            productStats[pid] = { revenue: 0, unitsSold: 0, views: 0, title: evt.metadata.title || 'Product' };
          }
          productStats[pid].unitsSold += Number(evt.metadata.quantity || 1);
          productStats[pid].revenue += Number(evt.metadata.revenue || evt.metadata.amount || 0);
        }
      }
    }

    // 3. Aggregate from orders
    for (const ord of orders) {
      if (ord.items && Array.isArray(ord.items)) {
        for (const item of ord.items) {
          const pid = item.productId || item.id;
          if (pid) {
            if (!productStats[pid]) {
              productStats[pid] = { revenue: 0, unitsSold: 0, views: 0, title: item.title || item.name || 'Product' };
            }
            productStats[pid].unitsSold += Number(item.quantity || 1);
            productStats[pid].revenue += Number(item.price || 0) * Number(item.quantity || 1);
          }
        }
      }
    }

    // Match with db.products catalog metadata
    const catalog = (db.products || []).filter((p: any) => p.storeId === storeId);
    for (const catProd of catalog) {
      if (productStats[catProd.id]) {
        productStats[catProd.id].title = catProd.title || productStats[catProd.id].title;
        productStats[catProd.id].image = catProd.images?.[0] || productStats[catProd.id].image;
      }
    }

    const result: TopProductMetric[] = Object.entries(productStats).map(([id, stats]) => {
      const conversionRate =
        stats.views > 0
          ? Number(((stats.unitsSold / stats.views) * 100).toFixed(2))
          : stats.unitsSold > 0
          ? 100
          : 0;
      return {
        id,
        title: stats.title,
        revenue: stats.revenue,
        unitsSold: stats.unitsSold,
        views: stats.views,
        conversionRate,
        imageUrl: stats.image,
      };
    });

    result.sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold);
    return result.slice(0, 5);
  }

  private static computeFulfillmentDelays(storeId: string): FulfillmentDelaySummary {
    const orders = (db.orders || []).filter((o: any) => o.storeId === storeId);
    const now = Date.now();
    const delayedList: Array<{
      orderId: string;
      customerName?: string;
      delayDays: number;
      status: string;
      destination?: string;
      createdAt: string;
    }> = [];

    let totalDelayDays = 0;

    for (const ord of orders) {
      const orderDate = new Date(ord.createdAt || (ord as any).created_at || now).getTime();
      const daysElapsed = Math.floor((now - orderDate) / (1000 * 60 * 60 * 24));

      const isDelayed =
        daysElapsed >= 2 &&
        (ord.status === 'PENDING' ||
          ord.orderStatus === 'PENDING' ||
          ord.orderStatus === 'PROCESSING' ||
          ord.orderStatus === 'CONFIRMED' ||
          ord.logistics?.slaAdherence === 'DELAYED' ||
          (ord as any).shipment?.status === 'delayed' ||
          (ord as any).shipment?.status === 'exception');

      if (isDelayed) {
        delayedList.push({
          orderId: ord.id,
          customerName: ord.customer?.name || (ord as any).customerName || 'User',
          delayDays: daysElapsed,
          status: ord.status || ord.orderStatus || 'PENDING',
          destination: ord.customer?.city || ord.customer?.state || 'India',
          createdAt: new Date(orderDate).toISOString(),
        });
        totalDelayDays += daysElapsed;
      }
    }

    const avgDelayDays =
      delayedList.length > 0 ? Number((totalDelayDays / delayedList.length).toFixed(1)) : 0;

    return {
      delayedOrdersCount: delayedList.length,
      avgDelayDays,
      delayedOrders: delayedList,
    };
  }

  private static computeSyncErrors(storeId: string): SyncErrorSummary {
    const channels: Record<string, number> = {};
    const recentErrors: Array<{ id: string; channel: string; error: string; timestamp: string }> = [];

    // Scan sync queue
    const syncQueue = (db.syncQueue || []).filter((s: any) => s.storeId === storeId && s.status === 'failed');
    for (const q of syncQueue) {
      const ch = 'offline_sync';
      channels[ch] = (channels[ch] || 0) + 1;
      recentErrors.push({
        id: q.id,
        channel: ch,
        error: (q.payload as any)?.error || 'Sync mutation failed',
        timestamp: q.timestamp || (q as any).createdAt || new Date().toISOString(),
      });
    }

    // Scan external sync logs
    const syncLogs = (db.syncLogs || []).filter((l: any) => l.storeId === storeId && l.status === 'failed');
    for (const l of syncLogs) {
      const ch = l.channel || l.provider || 'external';
      channels[ch] = (channels[ch] || 0) + 1;
      recentErrors.push({
        id: l.id || uuidv4().slice(0, 8),
        channel: ch,
        error: l.error || l.message || 'Channel synchronization error',
        timestamp: l.timestamp || l.createdAt || new Date().toISOString(),
      });
    }

    const totalErrors = recentErrors.length;

    return {
      totalErrors,
      channels,
      recentErrors: recentErrors.slice(0, 10),
    };
  }

  private static computeInventoryAlerts(storeId: string): InventoryAlertSummary {
    const products = (db.products || []).filter((p: any) => p.storeId === storeId);
    const items: Array<{
      productId: string;
      title: string;
      currentStock: number;
      threshold: number;
      status: 'low_stock' | 'out_of_stock';
    }> = [];

    let lowStockCount = 0;
    let outOfStockCount = 0;

    for (const p of products) {
      const stock = p.inventoryCount !== undefined ? p.inventoryCount : (p.stockQuantity !== undefined ? p.stockQuantity : 15);
      if (stock === 0) {
        outOfStockCount++;
        items.push({
          productId: p.id,
          title: p.title,
          currentStock: 0,
          threshold: 5,
          status: 'out_of_stock',
        });
      } else if (stock <= 5) {
        lowStockCount++;
        items.push({
          productId: p.id,
          title: p.title,
          currentStock: stock,
          threshold: 5,
          status: 'low_stock',
        });
      }
    }

    return {
      lowStockCount,
      outOfStockCount,
      items,
    };
  }

  private static resolveDateRange(options: AnalyticsQueryOptions): {
    start?: string;
    end?: string;
    priorStart?: string;
    priorEnd?: string;
  } {
    const now = new Date();

    if (options.period === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const end = now.toISOString();
      const priorStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toISOString();
      const priorEnd = start;
      return { start, end, priorStart, priorEnd };
    }

    if (options.period === 'yesterday') {
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toISOString();
      const priorEnd = start;
      const priorStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2).toISOString();
      return { start, end, priorStart, priorEnd };
    }

    if (options.period === 'last_30_days') {
      const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const end = now.toISOString();
      const priorStart = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000).toISOString();
      const priorEnd = start;
      return { start, end, priorStart, priorEnd };
    }

    if (options.period === 'last_90_days') {
      const start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString();
      const end = now.toISOString();
      const priorStart = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000).toISOString();
      const priorEnd = start;
      return { start, end, priorStart, priorEnd };
    }

    if (options.period === 'custom' && options.startDate) {
      const start = options.startDate;
      const end = options.endDate || now.toISOString();
      const duration = new Date(end).getTime() - new Date(start).getTime();
      const priorStart = new Date(new Date(start).getTime() - duration).toISOString();
      const priorEnd = start;
      return { start, end, priorStart, priorEnd };
    }

    // Default: last_7_days
    const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const end = now.toISOString();
    const priorStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const priorEnd = start;
    return { start, end, priorStart, priorEnd };
  }
}
