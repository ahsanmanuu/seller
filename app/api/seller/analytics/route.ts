import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import { getTenantStoreAliases, normalizeTenantStoreId } from '@/lib/security/tenant';
import { isSupabaseConfigured, supabaseAdmin, fetchPublishedArtifactFromCloud } from '@/lib/storage/supabase-storage';
import { getLogisticsAggregatorHub } from '@/lib/data/logistics-aggregators-service';
import { getPaymentGatewaysHub } from '@/lib/data/payment-gateways-service';
import { ordersService } from '@/lib/data/orders';

export const dynamic = 'force-dynamic';

type AnomalySeverity = 'CRITICAL' | 'WARNING' | 'INFO';

export interface StoreAnomaly {
  id: string;
  module: string;
  severity: AnomalySeverity;
  title: string;
  detail: string;
  metric: string;
  actionUrl: string;
  actionLabel: string;
}

function getRangeCutoff(range: string): Date | null {
  const now = Date.now();
  if (range === '7d') return new Date(now - 7 * 86_400_000);
  if (range === '30d') return new Date(now - 30 * 86_400_000);
  if (range === '90d') return new Date(now - 90 * 86_400_000);
  return null;
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function escapeCsv(v: unknown): string {
  const s = String(v ?? '');
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function GET(request: NextRequest) {
  try {
    const targetStoreId = resolveSellerTargetStoreId(request, undefined, '');
    if (!targetStoreId) {
      return NextResponse.json({ success: false, error: 'Unauthorized seller session' }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const range = String(searchParams.get('range') || '30d').toLowerCase();
    const format = String(searchParams.get('format') || 'json').toLowerCase();
    const cutoff = getRangeCutoff(range);
    const cutoffMs = cutoff ? cutoff.getTime() : 0;

    // Resolve canonical store record strictly scoped to this seller (SQLite + live Supabase)
    const [dbStore, sbStoreRes] = await Promise.all([
      prisma.store
        .findFirst({ where: { OR: [{ id: targetStoreId }, { slug: targetStoreId }] } })
        .catch(() => null),
      isSupabaseConfigured() && supabaseAdmin
        ? Promise.resolve(
            supabaseAdmin
              .from('stores')
              .select('id, slug, name, category, status, is_published')
              .or(`id.eq.${targetStoreId},slug.eq.${targetStoreId}`)
              .limit(1)
              .maybeSingle()
          ).catch(() => ({ data: null } as any))
        : Promise.resolve({ data: null } as any),
    ]);
    const sbStore: any = sbStoreRes?.data || null;

    const storeId = dbStore?.id || sbStore?.id || targetStoreId;
    const storeSlug = normalizeTenantStoreId(dbStore?.slug || sbStore?.slug || targetStoreId, targetStoreId);
    const storeName = dbStore?.name || sbStore?.name || storeSlug;
    const aliases = Array.from(new Set([storeId, storeSlug, ...getTenantStoreAliases(storeSlug)])).filter(Boolean);

    // Parallel real-time tenant-isolated fetches (zero cross-tenant mixing)
    const [
      ordersRes,
      productsRes,
      sbProductsRes,
      logisticsRes,
      gatewaysRes,
      sbAnalyticsRes,
      sbTestimonialsRes,
      sbReviewsRes,
      sbTicketsRes,
      sbWarrantiesRes,
      sbCustomersRes,
      sbPayoutsRes,
    ] = await Promise.allSettled([
      ordersService.list({ storeId: storeSlug }),
      prisma.product.findMany({
        where: { storeId: { in: aliases } },
        select: {
          id: true,
          name: true,
          price: true,
          active: true,
          category: true,
          updatedAt: true,
          inventory: { select: { stockQuantity: true, lowStockThreshold: true, stockStatus: true } },
        },
      }),
      isSupabaseConfigured() && supabaseAdmin
        ? supabaseAdmin
            .from('products')
            .select('id, store_id, title, base_price, stock_quantity, low_stock_threshold, status, category, updated_at')
            .in('store_id', aliases)
        : Promise.resolve({ data: [] }),
      getLogisticsAggregatorHub(storeSlug),
      getPaymentGatewaysHub(storeSlug),
      isSupabaseConfigured() && supabaseAdmin
        ? supabaseAdmin
            .from('store_analytics_events')
            .select('event_type, path, device_type, visitor_hash, city, created_at')
            .in('store_id', aliases)
            .order('created_at', { ascending: false })
            .limit(1000)
        : Promise.resolve({ data: [] }),
      isSupabaseConfigured() && supabaseAdmin
        ? supabaseAdmin
            .from('testimonials')
            .select('rating, sentiment, author_type, status, created_at')
            .in('store_id', aliases)
        : Promise.resolve({ data: [] }),
      isSupabaseConfigured() && supabaseAdmin
        ? supabaseAdmin
            .from('customer_reviews')
            .select('overall_rating, product_rating, store_rating, status, created_at')
            .in('store_id', aliases)
        : Promise.resolve({ data: [] }),
      isSupabaseConfigured() && supabaseAdmin
        ? supabaseAdmin
            .from('customer_tickets')
            .select('status, priority, created_at')
            .in('store_id', aliases)
        : Promise.resolve({ data: [] }),
      isSupabaseConfigured() && supabaseAdmin
        ? supabaseAdmin
            .from('customer_warranties')
            .select('*')
            .in('store_id', aliases)
        : Promise.resolve({ data: [] }),
      isSupabaseConfigured() && supabaseAdmin
        ? supabaseAdmin
            .from('customers')
            .select('id, email, name, total_spent, orders_count, created_at')
            .in('store_id', aliases)
        : Promise.resolve({ data: [] }),
      isSupabaseConfigured() && supabaseAdmin
        ? supabaseAdmin
            .from('wallet_transactions')
            .select('amount, type, status, created_at')
            .in('store_id', aliases)
        : Promise.resolve({ data: [] }),
    ]);

    const allOrders: any[] = ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value) ? ordersRes.value : [];
    const orders = allOrders.filter((o) => {
      if (!cutoffMs) return true;
      const t = new Date(o.createdAt || o.updatedAt || 0).getTime();
      return !t || t >= cutoffMs;
    });

    // Merge live Supabase public.products with Prisma SQLite (Supabase wins on stock/price after Render spin-down)
    const prismaProducts: any[] = productsRes.status === 'fulfilled' && Array.isArray(productsRes.value) ? productsRes.value : [];
    const sbProducts: any[] =
      sbProductsRes.status === 'fulfilled' && Array.isArray((sbProductsRes.value as any)?.data)
        ? (sbProductsRes.value as any).data
        : [];
    const productMap = new Map<string, any>();
    for (const p of prismaProducts) {
      if (p?.id) productMap.set(String(p.id), p);
    }
    for (const sp of sbProducts) {
      if (!sp?.id) continue;
      const pid = String(sp.id);
      const prev = productMap.get(pid);
      productMap.set(pid, {
        ...(prev || {}),
        id: pid,
        name: String(sp.title || prev?.name || pid),
        price: sp.base_price !== undefined && sp.base_price !== null ? Number(sp.base_price) : Number(prev?.price ?? 0),
        active: String(sp.status || 'ACTIVE').toUpperCase() !== 'INACTIVE' && String(sp.status || 'ACTIVE').toUpperCase() !== 'ARCHIVED',
        category: String(sp.category || prev?.category || 'General'),
        inventory: {
          stockQuantity: sp.stock_quantity !== undefined && sp.stock_quantity !== null ? Number(sp.stock_quantity) : Number(prev?.inventory?.stockQuantity ?? 0),
          lowStockThreshold: sp.low_stock_threshold !== undefined && sp.low_stock_threshold !== null ? Number(sp.low_stock_threshold) : Number(prev?.inventory?.lowStockThreshold ?? 5),
        },
        updatedAt: sp.updated_at || prev?.updatedAt,
      });
    }
    const products: any[] = Array.from(productMap.values());
    const logHub: any = logisticsRes.status === 'fulfilled' ? logisticsRes.value : null;
    const gwHub: any = gatewaysRes.status === 'fulfilled' ? gatewaysRes.value : null;

    const trafficRows: any[] =
      sbAnalyticsRes.status === 'fulfilled' && Array.isArray((sbAnalyticsRes.value as any)?.data)
        ? (sbAnalyticsRes.value as any).data.filter((r: any) => !cutoffMs || new Date(r.created_at || 0).getTime() >= cutoffMs)
        : [];
    const testimonialRows: any[] =
      sbTestimonialsRes.status === 'fulfilled' && Array.isArray((sbTestimonialsRes.value as any)?.data)
        ? (sbTestimonialsRes.value as any).data
        : [];
    const reviewRows: any[] =
      sbReviewsRes.status === 'fulfilled' && Array.isArray((sbReviewsRes.value as any)?.data)
        ? (sbReviewsRes.value as any).data
        : [];
    const ticketRows: any[] =
      sbTicketsRes.status === 'fulfilled' && Array.isArray((sbTicketsRes.value as any)?.data)
        ? (sbTicketsRes.value as any).data
        : [];
    const warrantyRows: any[] =
      sbWarrantiesRes.status === 'fulfilled' && Array.isArray((sbWarrantiesRes.value as any)?.data)
        ? (sbWarrantiesRes.value as any).data
        : [];
    const customerRows: any[] =
      sbCustomersRes.status === 'fulfilled' && Array.isArray((sbCustomersRes.value as any)?.data)
        ? (sbCustomersRes.value as any).data
        : [];
    const walletRows: any[] =
      sbPayoutsRes.status === 'fulfilled' && Array.isArray((sbPayoutsRes.value as any)?.data)
        ? (sbPayoutsRes.value as any).data
        : [];

    // 1. Orders & Revenue Metrics
    let gmvInr = 0;
    let paidRevenueInr = 0;
    let pendingCodInr = 0;
    let cancelledValueInr = 0;
    const statusCounts: Record<string, number> = {
      pending: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
      rto: 0,
    };
    const dailyMap = new Map<string, { date: string; orders: number; revenue: number }>();
    const paymentMix: Record<string, number> = { UPI: 0, CARD: 0, COD: 0, OTHER: 0 };
    const buyerOrderCounts = new Map<string, number>();
    const skuSales = new Map<string, { name: string; qty: number; revenue: number }>();

    for (const o of orders) {
      const amt = round2(Number(o.total ?? o.totalAmount ?? 0));
      const st = String(o.status || 'pending').toLowerCase();
      const pst = String(o.paymentStatus || 'pending').toLowerCase();
      const method = String(o.paymentMethod || o.deliveryMeta?.paymentMethod || (pst === 'pending' ? 'COD' : 'UPI')).toUpperCase();
      const dateKey = new Date(o.createdAt || Date.now()).toISOString().slice(0, 10);

      if (st.includes('cancel')) {
        statusCounts.cancelled++;
        cancelledValueInr += amt;
      } else if (st.includes('rto') || st.includes('return')) {
        statusCounts.rto++;
        cancelledValueInr += amt;
      } else if (st.includes('deliver')) {
        statusCounts.delivered++;
      } else if (st.includes('ship') || st.includes('transit') || st.includes('out_for')) {
        statusCounts.shipped++;
      } else if (st.includes('process') || st.includes('confirm') || st.includes('pack') || st.includes('fulfill')) {
        statusCounts.processing++;
      } else {
        statusCounts.pending++;
      }

      if (!st.includes('cancel')) {
        gmvInr += amt;
        if (pst === 'paid' || pst === 'captured' || pst === 'settled') {
          paidRevenueInr += amt;
        } else {
          pendingCodInr += amt;
        }
      }

      if (method.includes('UPI')) paymentMix.UPI += amt;
      else if (method.includes('CARD') || method.includes('RAZOR') || method.includes('CASHFREE')) paymentMix.CARD += amt;
      else if (method.includes('COD')) paymentMix.COD += amt;
      else paymentMix.OTHER += amt;

      const curDay = dailyMap.get(dateKey) || { date: dateKey, orders: 0, revenue: 0 };
      curDay.orders += 1;
      if (!st.includes('cancel')) curDay.revenue = round2(curDay.revenue + amt);
      dailyMap.set(dateKey, curDay);

      const buyerKey = String(o.email || o.phone || o.customerName || '').trim().toLowerCase();
      if (buyerKey) buyerOrderCounts.set(buyerKey, (buyerOrderCounts.get(buyerKey) || 0) + 1);

      const itemsArr = Array.isArray(o.items) ? o.items : [];
      for (const it of itemsArr) {
        const key = String(it.productId || it.id || it.name || 'item');
        const qty = Math.max(1, Number(it.quantity) || 1);
        const unit = Number(it.unitPrice ?? it.price ?? 0);
        const normUnit = unit >= 100000 && unit % 100 === 0 ? unit / 100 : unit;
        const entry = skuSales.get(key) || { name: String(it.name || key), qty: 0, revenue: 0 };
        entry.qty += qty;
        entry.revenue = round2(entry.revenue + normUnit * qty);
        skuSales.set(key, entry);
      }
    }

    const totalOrders = orders.length;
    const validOrders = Math.max(0, totalOrders - statusCounts.cancelled);
    const aovInr = validOrders > 0 ? round2(gmvInr / validOrders) : 0;
    const fulfillmentRate = totalOrders > 0 ? round2(((statusCounts.delivered + statusCounts.shipped) / Math.max(1, validOrders)) * 100) : 100;
    const rtoRate = totalOrders > 0 ? round2((statusCounts.rto / totalOrders) * 100) : Number(logHub?.kpis?.avgRtoRatePercent || 0);
    const cancellationRate = totalOrders > 0 ? round2((statusCounts.cancelled / totalOrders) * 100) : 0;

    // 2. Customers
    const uniqueOrderBuyers = buyerOrderCounts.size;
    const totalCustomers = Math.max(customerRows.length, uniqueOrderBuyers);
    const repeatBuyers = Array.from(buyerOrderCounts.values()).filter((c) => c >= 2).length;
    const codBlockedCustomers = customerRows.filter((c) => c.cod_blocked).length;

    // 3. Products & Inventory
    let inventoryValueInr = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let activeProducts = 0;
    for (const p of products) {
      if (p.active !== false) activeProducts++;
      const stock = Number(p.inventory?.stockQuantity ?? p.stock ?? 0);
      const lowThreshold = Math.max(1, Number(p.inventory?.lowStockThreshold ?? 5));
      const price = Number(p.price ?? 0);
      const priceInr = price >= 100000 && price % 100 === 0 ? price / 100 : price;
      inventoryValueInr += Math.max(0, stock) * Math.max(0, priceInr);
      if (stock <= 0) outOfStockCount++;
      else if (stock <= lowThreshold) lowStockCount++;
    }
    const topProducts = Array.from(skuSales.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 6);

    // 4. Traffic & Visitors (real Supabase telemetry)
    const pageViews = trafficRows.filter((t) => t.event_type === 'page_view').length;
    const productViews = trafficRows.filter((t) => t.event_type === 'product_view').length;
    const addToCartEvents = trafficRows.filter((t) => t.event_type === 'add_to_cart').length;
    const checkoutStarts = trafficRows.filter((t) => t.event_type === 'checkout_start').length;
    const uniqueVisitors = new Set(trafficRows.map((t) => t.visitor_hash).filter(Boolean)).size;
    const deviceMix = { desktop: 0, mobile: 0, tablet: 0 };
    const topPaths = new Map<string, number>();
    for (const r of trafficRows) {
      const dev = String(r.device_type || 'desktop').toLowerCase();
      if (dev === 'mobile') deviceMix.mobile++;
      else if (dev === 'tablet') deviceMix.tablet++;
      else deviceMix.desktop++;
      const pth = String(r.path || '/');
      topPaths.set(pth, (topPaths.get(pth) || 0) + 1);
    }
    const conversionRate = uniqueVisitors > 0 ? round2((totalOrders / uniqueVisitors) * 100) : 0;

    // 5. Feedback, Ratings & Testimonials
    const positiveTestimonials = testimonialRows.filter((t) => Number(t.rating || 0) >= 4 || String(t.sentiment || '').toUpperCase() === 'POSITIVE').length;
    const negativeTestimonials = testimonialRows.filter((t) => Number(t.rating || 0) <= 2 || String(t.sentiment || '').toUpperCase() === 'NEGATIVE').length;
    const buyerTestimonials = testimonialRows.filter((t) => String(t.author_type || '').toUpperCase() === 'BUYER').length;
    const sellerTestimonials = testimonialRows.filter((t) => String(t.author_type || '').toUpperCase() === 'SELLER').length;
    const allRatings = [
      ...reviewRows.map((r) => Number(r.product_rating ?? r.overall_rating ?? r.rating ?? 0)),
      ...testimonialRows.map((t) => Number(t.rating || 0)),
    ].filter((r) => r >= 1 && r <= 5);
    const positiveReviews = reviewRows.filter((r) => Number(r.product_rating ?? r.overall_rating ?? 0) >= 4).length;
    const negativeReviews = reviewRows.filter((r) => Number(r.product_rating ?? r.overall_rating ?? 0) > 0 && Number(r.product_rating ?? r.overall_rating ?? 0) <= 2).length;
    const avgRating = allRatings.length > 0 ? round2(allRatings.reduce((a, b) => a + b, 0) / allRatings.length) : 0;

    // 6. Warranty & Support
    const openTickets = ticketRows.filter((t) => !['closed', 'resolved'].includes(String(t.status || '').toLowerCase())).length;
    const urgentTickets = ticketRows.filter((t) => String(t.priority || '').toLowerCase() === 'urgent' && !['closed', 'resolved'].includes(String(t.status || '').toLowerCase())).length;
    const openWarrantyClaims = warrantyRows.filter((w) => ['open', 'pending', 'in_review'].includes(String(w.claim_status || '').toLowerCase())).length;

    // 7. Finance & Payouts
    const pendingPayoutsInr = walletRows
      .filter((w) => String(w.status || '').toLowerCase() === 'pending')
      .reduce((s, w) => s + Math.abs(Number(w.amount || 0)), 0);
    const settledPayoutsInr = walletRows
      .filter((w) => ['completed', 'paid', 'settled', 'approved'].includes(String(w.status || '').toLowerCase()))
      .reduce((s, w) => s + Math.abs(Number(w.amount || 0)), 0);

    // 8. Account & Publication Health
    const baseDir = path.resolve(process.cwd(), 'published');
    const isPublished =
      fs.existsSync(path.join(baseDir, storeSlug, 'index.html')) ||
      (!process.env.VITEST ? Boolean(await fetchPublishedArtifactFromCloud(storeSlug, 'index.html').catch(() => null)) : false);
    const enabledGateways = Number(gwHub?.kpis?.enabledCount ?? 0);
    const connectedGateways = Number(gwHub?.kpis?.connectedCount ?? 0);

    // 9. Automated Anomaly Detection Across All Modules
    const anomalies: StoreAnomaly[] = [];
    if (outOfStockCount > 0) {
      anomalies.push({
        id: 'anom_oos',
        module: 'Inventory',
        severity: 'CRITICAL',
        title: `${outOfStockCount} Product${outOfStockCount > 1 ? 's' : ''} Out of Stock`,
        detail: 'Zero-stock SKUs block buyer checkouts and hurt storefront conversion.',
        metric: `${outOfStockCount} SKU`,
        actionUrl: '/seller/catalog?tab=low_stock',
        actionLabel: 'Restock Now',
      });
    }
    if (lowStockCount > 0) {
      anomalies.push({
        id: 'anom_low_stock',
        module: 'Inventory',
        severity: 'WARNING',
        title: `${lowStockCount} Low-Stock SKU${lowStockCount > 1 ? 's' : ''} (≤5 units)`,
        detail: 'Risk of imminent stockout on active products.',
        metric: `${lowStockCount} SKU`,
        actionUrl: '/seller/catalog?tab=low_stock',
        actionLabel: 'Review Catalog',
      });
    }
    if (enabledGateways === 0) {
      anomalies.push({
        id: 'anom_no_gw',
        module: 'Payments',
        severity: 'CRITICAL',
        title: 'No Active Payment Gateway',
        detail: 'Buyers cannot complete checkout until at least one gateway is enabled.',
        metric: '0 Enabled',
        actionUrl: '/seller/payments',
        actionLabel: 'Enable Gateway',
      });
    }
    if (rtoRate >= 10) {
      anomalies.push({
        id: 'anom_rto',
        module: 'Logistics',
        severity: 'CRITICAL',
        title: `Elevated RTO Rate (${rtoRate}%)`,
        detail: 'Enable WhatsApp COD OTP or High-RTO PIN Shield in Logistics Setting.',
        metric: `${rtoRate}%`,
        actionUrl: '/seller?openSettings=logistics',
        actionLabel: 'Tighten COD',
      });
    }
    if (cancellationRate >= 15 && totalOrders >= 3) {
      anomalies.push({
        id: 'anom_cancel',
        module: 'Orders',
        severity: 'WARNING',
        title: `High Cancellation Rate (${cancellationRate}%)`,
        detail: 'Review cancelled order reasons and delivery SLAs.',
        metric: `${cancellationRate}%`,
        actionUrl: '/seller/orders?status=CANCELLED',
        actionLabel: 'Inspect Orders',
      });
    }
    if (urgentTickets > 0) {
      anomalies.push({
        id: 'anom_tickets',
        module: 'Support',
        severity: 'CRITICAL',
        title: `${urgentTickets} Urgent Open Ticket${urgentTickets > 1 ? 's' : ''}`,
        detail: 'Respond quickly to protect SLA and store rating.',
        metric: `${urgentTickets} Urgent`,
        actionUrl: '/seller/support',
        actionLabel: 'Open Support',
      });
    }
    if (openWarrantyClaims > 0) {
      anomalies.push({
        id: 'anom_warranty',
        module: 'Warranty',
        severity: 'WARNING',
        title: `${openWarrantyClaims} Open Warranty Claim${openWarrantyClaims > 1 ? 's' : ''}`,
        detail: 'Pending after-sales claims awaiting seller action.',
        metric: `${openWarrantyClaims} Open`,
        actionUrl: '/seller/orders',
        actionLabel: 'Resolve Claims',
      });
    }
    if (negativeTestimonials > 0) {
      anomalies.push({
        id: 'anom_neg_reviews',
        module: 'Feedback',
        severity: 'WARNING',
        title: `${negativeTestimonials} Negative Testimonial${negativeTestimonials > 1 ? 's' : ''}`,
        detail: 'Follow up with dissatisfied buyers and request updated feedback.',
        metric: `${negativeTestimonials} Flagged`,
        actionUrl: '/seller/testimonials',
        actionLabel: 'View Feedback',
      });
    }
    if (pendingPayoutsInr > 0) {
      anomalies.push({
        id: 'anom_payouts',
        module: 'Finance',
        severity: 'INFO',
        title: `Pending Payout Requests (₹${round2(pendingPayoutsInr).toLocaleString('en-IN')})`,
        detail: 'Buyer wallet payout requests awaiting review.',
        metric: `₹${round2(pendingPayoutsInr)}`,
        actionUrl: '/seller/wallet',
        actionLabel: 'Review Wallet',
      });
    }
    if (!isPublished) {
      anomalies.push({
        id: 'anom_unpub',
        module: 'Account',
        severity: 'INFO',
        title: 'Store Not Yet Published',
        detail: 'Publish your storefront from the Seller Builder to accept live traffic.',
        metric: 'Draft',
        actionUrl: `/builder?store=${encodeURIComponent(storeSlug)}`,
        actionLabel: 'Open Builder',
      });
    }

    // Module health scores (0-100)
    const healthScores = {
      orders: Math.max(20, Math.min(100, Math.round(100 - cancellationRate * 1.6 - rtoRate * 1.4))),
      logistics: Math.max(20, Math.min(100, Math.round(Number(logHub?.kpis?.onTimePct ?? 92) - rtoRate * 0.5))),
      catalog: Math.max(20, Math.min(100, Math.round(products.length === 0 ? 40 : 100 - ((outOfStockCount * 15 + lowStockCount * 6) / Math.max(1, products.length)) * 3))),
      finance: enabledGateways > 0 ? Math.min(100, 75 + connectedGateways * 5) : 25,
      support: Math.max(25, Math.min(100, 100 - urgentTickets * 20 - openTickets * 4)),
      sentiment: allRatings.length > 0 ? Math.round((avgRating / 5) * 100) : 85,
      traffic: uniqueVisitors > 0 ? Math.min(100, 55 + Math.round(Math.min(45, uniqueVisitors / 2))) : 50,
    };
    const overallHealthScore = Math.round(
      Object.values(healthScores).reduce((a, b) => a + b, 0) / Object.keys(healthScores).length
    );

    const timeSeries = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    const payload = {
      success: true,
      storeId,
      storeSlug,
      storeName,
      range,
      generatedAt: new Date().toISOString(),
      overallHealthScore,
      kpis: {
        gmvInr: round2(gmvInr),
        paidRevenueInr: round2(paidRevenueInr),
        pendingCodInr: round2(pendingCodInr),
        totalOrders,
        aovInr,
        fulfillmentRate,
        uniqueVisitors,
        pageViews,
        conversionRate,
        totalCustomers,
        repeatBuyers,
        avgRating,
        totalProducts: products.length,
        inventoryValueInr: round2(inventoryValueInr),
        overallHealthScore,
      },
      orders: {
        total: totalOrders,
        valid: validOrders,
        aovInr,
        cancellationRate,
        rtoRate,
        fulfillmentRate,
        statusCounts,
        paymentMix,
        timeSeries,
      },
      logistics: {
        enabledCarriers: Number(logHub?.kpis?.enabledCount ?? 0),
        totalCarriers: Number(logHub?.kpis?.totalAggregators ?? 0),
        connectedCarriers: Number(logHub?.kpis?.connectedCount ?? 0),
        avgSlaDays: Number(logHub?.kpis?.avgSlaDays ?? 0),
        avgRtoRatePercent: Number(logHub?.kpis?.avgRtoRatePercent ?? 0),
        codEnabled: logHub?.routing?.codEnabled !== false,
        codFeeInr: Number(logHub?.routing?.codFeeInr ?? 0),
        requireCodOtp: Boolean(logHub?.routing?.requireCodOtp),
        freeShippingThreshold: Number(logHub?.routing?.freeShippingThreshold ?? 999),
      },
      customers: {
        total: totalCustomers,
        repeatBuyers,
        codBlocked: codBlockedCustomers,
        uniqueOrderBuyers,
      },
      traffic: {
        pageViews,
        uniqueVisitors,
        productViews,
        addToCartEvents,
        checkoutStarts,
        conversionRate,
        deviceMix,
        topPaths: Array.from(topPaths.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([p, views]) => ({ path: p, views })),
      },
      catalog: {
        totalSkus: products.length,
        activeSkus: activeProducts,
        lowStockCount,
        outOfStockCount,
        inventoryValueInr: round2(inventoryValueInr),
        topProducts,
      },
      finance: {
        gmvInr: round2(gmvInr),
        paidRevenueInr: round2(paidRevenueInr),
        pendingCodInr: round2(pendingCodInr),
        cancelledValueInr: round2(cancelledValueInr),
        pendingPayoutsInr: round2(pendingPayoutsInr),
        settledPayoutsInr: round2(settledPayoutsInr),
        enabledGateways,
        connectedGateways,
      },
      feedback: {
        avgRating,
        totalReviews: reviewRows.length,
        positiveReviews,
        negativeReviews,
        totalTestimonials: testimonialRows.length,
        positiveTestimonials,
        negativeTestimonials,
        buyerTestimonials,
        sellerTestimonials,
      },
      warranty: {
        totalWarranties: warrantyRows.length,
        openClaims: openWarrantyClaims,
        openTickets,
        urgentTickets,
      },
      account: {
        storeName,
        storeSlug,
        storeId,
        isPublished: isPublished || Boolean(sbStore?.is_published),
        category: dbStore?.category || sbStore?.category || 'D2C Store',
        enabledGateways,
        connectedGateways,
      },
      supabaseConnected: isSupabaseConfigured(),
      healthScores,
      anomalies,
    };

    if (format === 'csv') {
      const rows: Array<Array<string | number>> = [
        ['Module', 'Metric', 'Value'],
        ['Store', 'Name', storeName],
        ['Store', 'Slug', storeSlug],
        ['Store', 'Range', range],
        ['Store', 'Overall Health Score', overallHealthScore],
        ['Revenue', 'GMV (INR)', payload.kpis.gmvInr],
        ['Revenue', 'Paid Revenue (INR)', payload.kpis.paidRevenueInr],
        ['Revenue', 'Pending COD (INR)', payload.kpis.pendingCodInr],
        ['Orders', 'Total Orders', totalOrders],
        ['Orders', 'AOV (INR)', aovInr],
        ['Orders', 'Fulfillment Rate (%)', fulfillmentRate],
        ['Orders', 'Cancellation Rate (%)', cancellationRate],
        ['Orders', 'RTO Rate (%)', rtoRate],
        ['Traffic', 'Page Views', pageViews],
        ['Traffic', 'Unique Visitors', uniqueVisitors],
        ['Traffic', 'Conversion Rate (%)', conversionRate],
        ['Customers', 'Total Customers', totalCustomers],
        ['Customers', 'Repeat Buyers', repeatBuyers],
        ['Inventory', 'Total SKUs', products.length],
        ['Inventory', 'Low Stock SKUs', lowStockCount],
        ['Inventory', 'Out of Stock SKUs', outOfStockCount],
        ['Inventory', 'Inventory Value (INR)', payload.catalog.inventoryValueInr],
        ['Feedback', 'Avg Rating', avgRating],
        ['Feedback', 'Testimonials Positive', positiveTestimonials],
        ['Feedback', 'Testimonials Negative', negativeTestimonials],
        ['Support', 'Open Tickets', openTickets],
        ['Warranty', 'Open Claims', openWarrantyClaims],
      ];
      const csv = rows.map((r) => r.map(escapeCsv).join(',')).join('\r\n');
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="store-analytics-${storeSlug}-${range}.csv"`,
        },
      });
    }

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    });
  } catch (err: any) {
    console.error('[GET /api/seller/analytics] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to compute store analytics' },
      { status: 500 }
    );
  }
}
