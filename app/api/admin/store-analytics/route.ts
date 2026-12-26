import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { ordersService } from '@/lib/data/orders';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;

  try {
    const safeFetch = <T,>(p: PromiseLike<T>, ms = 6000) =>
      Promise.race([
        Promise.resolve(p).catch(() => ({ data: [] } as any)),
        new Promise<any>((r) => setTimeout(() => r({ data: [] }), ms)),
      ]);

    const [
      storesRes,
      orders,
      productsRes,
      analyticsRes,
      reviewsRes,
      testimonialsRes,
      ticketsRes,
      warrantiesRes,
    ] = await Promise.all([
      isSupabaseConfigured() && supabaseAdmin
        ? safeFetch(supabaseAdmin.from('stores').select('id, slug, name, category, status, is_published'))
        : Promise.resolve({ data: [] }),
      ordersService.list().catch(() => [] as any[]),
      isSupabaseConfigured() && supabaseAdmin
        ? safeFetch(supabaseAdmin.from('products').select('id, store_id, title, base_price, stock_quantity, low_stock_threshold, status'))
        : Promise.resolve({ data: [] }),
      isSupabaseConfigured() && supabaseAdmin
        ? safeFetch(supabaseAdmin.from('store_analytics_events').select('store_id, event_type, visitor_hash, created_at').order('created_at', { ascending: false }).limit(2000))
        : Promise.resolve({ data: [] }),
      isSupabaseConfigured() && supabaseAdmin
        ? safeFetch(supabaseAdmin.from('customer_reviews').select('store_id, overall_rating, product_rating, store_rating, status'))
        : Promise.resolve({ data: [] }),
      isSupabaseConfigured() && supabaseAdmin
        ? safeFetch(supabaseAdmin.from('testimonials').select('store_id, rating, sentiment, author_type, status'))
        : Promise.resolve({ data: [] }),
      isSupabaseConfigured() && supabaseAdmin
        ? safeFetch(supabaseAdmin.from('customer_tickets').select('store_id, status, priority'))
        : Promise.resolve({ data: [] }),
      isSupabaseConfigured() && supabaseAdmin
        ? safeFetch(supabaseAdmin.from('customer_warranties').select('store_id, claim_status, status'))
        : Promise.resolve({ data: [] }),
    ]);

    const storeRows: any[] = Array.isArray(storesRes?.data) ? storesRes.data : [];
    const productRows: any[] = Array.isArray(productsRes?.data) ? productsRes.data : [];
    const eventRows: any[] = Array.isArray(analyticsRes?.data) ? analyticsRes.data : [];
    const reviewRows: any[] = Array.isArray(reviewsRes?.data) ? reviewsRes.data : [];
    const testimonialRows: any[] = Array.isArray(testimonialsRes?.data) ? testimonialsRes.data : [];
    const ticketRows: any[] = Array.isArray(ticketsRes?.data) ? ticketsRes.data : [];
    const warrantyRows: any[] = Array.isArray(warrantiesRes?.data) ? warrantiesRes.data : [];

    const byStore = new Map<string, any>();
    const ensure = (rawId: string, meta?: any) => {
      const slug = normalizeTenantStoreId(rawId, rawId || 'store');
      const k = slug.toLowerCase();
      if (!byStore.has(k)) {
        byStore.set(k, {
          storeId: meta?.id || slug,
          storeSlug: meta?.slug || slug,
          storeName: meta?.name || slug,
          category: meta?.category || 'D2C Store',
          status: meta?.status || 'ACTIVE',
          gmvInr: 0,
          paidRevenueInr: 0,
          ordersCount: 0,
          deliveredCount: 0,
          cancelledCount: 0,
          rtoCount: 0,
          totalSkus: 0,
          inStockSkus: 0,
          lowStockSkus: 0,
          outOfStockSkus: 0,
          inventoryValueInr: 0,
          pageViews: 0,
          addToCart: 0,
          checkoutStarts: 0,
          visitorsSet: new Set<string>(),
          reviewsCount: 0,
          testimonialsCount: 0,
          ratings: [] as number[],
          openTickets: 0,
          openWarranties: 0,
        });
      } else if (meta) {
        const st = byStore.get(k);
        if (meta.name) st.storeName = meta.name;
        if (meta.category) st.category = meta.category;
      }
      return byStore.get(k);
    };

    for (const s of storeRows) ensure(s.slug || s.id, s);

    for (const o of orders as any[]) {
      const st = ensure(String(o.storeId || ''));
      const amt = round2(Number(o.total ?? o.totalAmount ?? 0));
      const status = String(o.status || '').toLowerCase();
      const pay = String(o.paymentStatus || '').toLowerCase();
      st.ordersCount++;
      if (status.includes('cancel')) st.cancelledCount++;
      else if (status.includes('rto') || status.includes('return')) st.rtoCount++;
      else {
        st.gmvInr = round2(st.gmvInr + amt);
        if (status.includes('deliver')) st.deliveredCount++;
        if (pay === 'paid' || pay === 'captured' || pay === 'settled') st.paidRevenueInr = round2(st.paidRevenueInr + amt);
      }
    }

    for (const p of productRows) {
      const st = ensure(String(p.store_id || ''));
      const stock = Number(p.stock_quantity ?? 0);
      const low = Math.max(1, Number(p.low_stock_threshold ?? 5));
      const price = Number(p.base_price ?? 0);
      st.totalSkus++;
      st.inventoryValueInr = round2(st.inventoryValueInr + Math.max(0, stock) * Math.max(0, price));
      if (stock <= 0) st.outOfStockSkus++;
      else {
        st.inStockSkus++;
        if (stock <= low) st.lowStockSkus++;
      }
    }

    for (const ev of eventRows) {
      const st = ensure(String(ev.store_id || ''));
      if (ev.event_type === 'page_view') st.pageViews++;
      if (ev.event_type === 'add_to_cart') st.addToCart++;
      if (ev.event_type === 'checkout_start') st.checkoutStarts++;
      if (ev.visitor_hash) st.visitorsSet.add(String(ev.visitor_hash));
    }

    for (const r of reviewRows) {
      const st = ensure(String(r.store_id || ''));
      st.reviewsCount++;
      const rt = Number(r.product_rating ?? r.overall_rating ?? 0);
      if (rt >= 1 && rt <= 5) st.ratings.push(rt);
    }

    for (const t of testimonialRows) {
      const st = ensure(String(t.store_id || ''));
      st.testimonialsCount++;
      const rt = Number(t.rating || 0);
      if (rt >= 1 && rt <= 5) st.ratings.push(rt);
    }

    for (const tk of ticketRows) {
      const st = ensure(String(tk.store_id || ''));
      if (!['closed', 'resolved'].includes(String(tk.status || '').toLowerCase())) st.openTickets++;
    }

    for (const w of warrantyRows) {
      const st = ensure(String(w.store_id || ''));
      if (['open', 'pending', 'in_review'].includes(String(w.claim_status || '').toLowerCase())) st.openWarranties++;
    }

    const stores = Array.from(byStore.values())
      .map((s) => {
        const uniqueVisitors = s.visitorsSet.size;
        const avgRating = s.ratings.length ? round2(s.ratings.reduce((a: number, b: number) => a + b, 0) / s.ratings.length) : 0;
        const conversionRate = uniqueVisitors > 0 ? round2((s.ordersCount / uniqueVisitors) * 100) : 0;
        const cancelRate = s.ordersCount > 0 ? round2((s.cancelledCount / s.ordersCount) * 100) : 0;
        const rtoRate = s.ordersCount > 0 ? round2((s.rtoCount / s.ordersCount) * 100) : 0;
        const anomalies =
          (s.outOfStockSkus > 0 ? 1 : 0) +
          (s.lowStockSkus > 0 ? 1 : 0) +
          (s.openTickets > 0 ? 1 : 0) +
          (s.openWarranties > 0 ? 1 : 0) +
          (rtoRate >= 10 ? 1 : 0);
        const healthScore = Math.round(
          (Math.max(20, 100 - cancelRate * 1.5 - rtoRate * 1.4) +
            (s.totalSkus === 0 ? 40 : Math.max(20, 100 - s.outOfStockSkus * 15 - s.lowStockSkus * 5)) +
            (s.ratings.length ? (avgRating / 5) * 100 : 85) +
            (uniqueVisitors > 0 ? Math.min(100, 60 + uniqueVisitors) : 50)) /
            4
        );
        return {
          storeId: s.storeId,
          storeSlug: s.storeSlug,
          storeName: s.storeName,
          category: s.category,
          status: s.status,
          gmvInr: s.gmvInr,
          paidRevenueInr: s.paidRevenueInr,
          ordersCount: s.ordersCount,
          deliveredCount: s.deliveredCount,
          cancelledCount: s.cancelledCount,
          rtoCount: s.rtoCount,
          totalSkus: s.totalSkus,
          inStockSkus: s.inStockSkus,
          lowStockSkus: s.lowStockSkus,
          outOfStockSkus: s.outOfStockSkus,
          inventoryValueInr: s.inventoryValueInr,
          pageViews: s.pageViews,
          uniqueVisitors,
          addToCart: s.addToCart,
          checkoutStarts: s.checkoutStarts,
          conversionRate,
          reviewsCount: s.reviewsCount,
          testimonialsCount: s.testimonialsCount,
          avgRating,
          openTickets: s.openTickets,
          openWarranties: s.openWarranties,
          anomalies,
          healthScore,
        };
      })
      .sort((a, b) => b.gmvInr - a.gmvInr || b.inventoryValueInr - a.inventoryValueInr);

    const summary = {
      storesCount: stores.length,
      totalGmvInr: round2(stores.reduce((s, x) => s + x.gmvInr, 0)),
      totalPaidInr: round2(stores.reduce((s, x) => s + x.paidRevenueInr, 0)),
      totalOrders: stores.reduce((s, x) => s + x.ordersCount, 0),
      totalInventoryValueInr: round2(stores.reduce((s, x) => s + x.inventoryValueInr, 0)),
      totalSkus: stores.reduce((s, x) => s + x.totalSkus, 0),
      outOfStockSkus: stores.reduce((s, x) => s + x.outOfStockSkus, 0),
      totalVisitors: stores.reduce((s, x) => s + x.uniqueVisitors, 0),
      totalPageViews: stores.reduce((s, x) => s + x.pageViews, 0),
      totalReviews: stores.reduce((s, x) => s + x.reviewsCount, 0),
      totalTestimonials: stores.reduce((s, x) => s + x.testimonialsCount, 0),
      totalAnomalies: stores.reduce((s, x) => s + x.anomalies, 0),
      avgHealthScore: stores.length
        ? Math.round(stores.reduce((s, x) => s + x.healthScore, 0) / stores.length)
        : 0,
    };

    return NextResponse.json(
      { success: true, summary, stores, supabaseConnected: isSupabaseConfigured(), updatedAt: new Date().toISOString() },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: any) {
    console.error('[GET /api/admin/store-analytics] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to aggregate store analytics' },
      { status: 500 }
    );
  }
}
