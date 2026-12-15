import { NextRequest, NextResponse } from 'next/server';
import { promotionsService } from '@/lib/data/promotions';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

// GET /api/buyer/promotions?storeId= — active promo codes for the wallet
// promo section (seller-managed offers + platform offers).
export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts', 'artisancrafts');
    const offers = await promotionsService.getPromotionsForStore(storeId);
    const now = Date.now();
    const active = offers
      .filter(
        (o: any) =>
          o.active &&
          /^[A-Za-z0-9_-]{3,32}$/.test(String(o.code || '')) &&
          !/^[=+\-@]/.test(String(o.title || '').trim()) &&
          !String(o.title || '').includes('CMD(') &&
          (!o.expiresAt || new Date(o.expiresAt).getTime() > now)
      )
      .map((o: any) => ({
        id: o.id,
        code: o.code,
        title: o.title,
        description: o.description,
        discountType: o.discountType,
        discountValue: o.discountValue,
        minSpend: o.minSpend || 0,
        maxDiscount: o.maxDiscount || null,
        badge: o.badge || '',
        storeId: o.storeId,
        expiresAt: o.expiresAt || null,
      }));
    return NextResponse.json({ success: true, count: active.length, promotions: active }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load promotions' }, { status: 500 });
  }
}
