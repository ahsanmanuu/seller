import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ordersService } from '@/lib/data/orders';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

// GET /api/stores/recent-purchases?storeId=<slug>&limit=6
// Public, redacted recent-purchase feed for social-proof displays.
// Orders are already returned newest-first by ordersService.list().
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const storeParam = String(searchParams.get('storeId') || '').trim();
    const wanted = storeParam ? normalizeTenantStoreId(storeParam, '') : '';
    const limit = Math.min(20, Math.max(1, Number(searchParams.get('limit') || 6) || 6));

    const [allOrders, dbStores] = await Promise.all([
      ordersService.list().catch(() => [] as any[]),
      prisma.store.findMany({ select: { id: true, slug: true, name: true } }).catch(() => [] as any[]),
    ]);

    const storeByKey = new Map<string, { name: string; slug: string }>();
    for (const s of dbStores as any[]) {
      const entry = { name: s.name || s.slug, slug: s.slug || s.id };
      if (s.id) storeByKey.set(String(s.id), entry);
      if (s.slug) storeByKey.set(String(s.slug), entry);
    }

    const matchesStore = (orderStoreId: string) => {
      if (!wanted) return true;
      const candidate = normalizeTenantStoreId(String(orderStoreId || ''), '');
      return candidate === wanted || String(orderStoreId) === wanted;
    };

    const purchases = (allOrders as any[])
      .filter((o) => matchesStore(o.storeId))
      .slice(0, limit)
      .map((o) => {
        const firstItem = Array.isArray(o.items) ? o.items[0] : null;
        const storeInfo =
          storeByKey.get(String(o.storeId || '')) ||
          storeByKey.get(normalizeTenantStoreId(String(o.storeId || ''), '')) ||
          null;
        return {
          id: o.id,
          orderNumber: o.orderNumber || o.id,
          buyerFirstName: String(o.customerName || 'A shopper').trim().split(/\s+/)[0] || 'A shopper',
          city: o.shippingAddress?.city || '',
          productName: firstItem?.product?.name || firstItem?.name || 'Handcrafted product',
          storeName: storeInfo?.name || String(o.storeId || 'SellerHub Store'),
          storeSlug: storeInfo?.slug || normalizeTenantStoreId(String(o.storeId || ''), ''),
          total: Number(o.total || 0),
          currency: o.currency || 'INR',
          createdAt: o.createdAt || null,
        };
      });

    return NextResponse.json({ success: true, count: purchases.length, purchases });
  } catch (err: any) {
    console.error('[GET /api/stores/recent-purchases] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load recent purchases' },
      { status: 500 }
    );
  }
}
