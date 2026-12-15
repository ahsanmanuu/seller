import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  broadcastPromoToCustomers,
  createStorePromo,
  deleteStorePromo,
  getStorePromoDashboard,
  redeemPromoAndAwardPoints,
  sendPromoReminder,
  toggleStorePromo,
  updatePromoAutomationSettings,
} from '@/lib/data/promo-campaign-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const explicit = extractStoreIdFromRequest(request, body);
  if (explicit && explicit !== 'store_artisan_01') {
    return explicit;
  }
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) {
    return normalizeTenantStoreId(cookieStore);
  }
  return explicit || 'artisancrafts';
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const { searchParams } = new URL(request.url);
    const data = await getStorePromoDashboard(storeId, {
      status: searchParams.get('status') || 'ALL',
      type: searchParams.get('type') || 'ALL',
      search: searchParams.get('search') || '',
    });
    return NextResponse.json({ success: true, ...data });
  } catch (err: any) {
    console.error('[GET /api/seller/promotions] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load offers & promotions' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || '').trim();

    if (action === 'create_promo') {
      const promo = createStorePromo(storeId, {
        code: body.code,
        title: body.title,
        description: body.description,
        discountType: body.discountType,
        discountValue: Number(body.discountValue ?? 10),
        minSpend: Number(body.minSpend ?? 0),
        maxDiscount: body.maxDiscount ? Number(body.maxDiscount) : undefined,
        bonusPointsOnRedeem:
          body.bonusPointsOnRedeem !== undefined ? Number(body.bonusPointsOnRedeem) : undefined,
        usageLimit: body.usageLimit ? Number(body.usageLimit) : 500,
        targetSegment: body.targetSegment,
        expiresAt: body.expiresAt,
      });
      const dashboard = await getStorePromoDashboard(storeId);
      return NextResponse.json({ success: true, promo, ...dashboard });
    }

    if (action === 'toggle_promo') {
      const promo = toggleStorePromo(storeId, String(body.promoId || ''));
      const dashboard = await getStorePromoDashboard(storeId);
      return NextResponse.json({ success: true, promo, ...dashboard });
    }

    if (action === 'delete_promo') {
      deleteStorePromo(storeId, String(body.promoId || ''));
      const dashboard = await getStorePromoDashboard(storeId);
      return NextResponse.json({ success: true, ...dashboard });
    }

    if (action === 'send_reminder') {
      const reminder = sendPromoReminder(storeId, {
        promoId: String(body.promoId || ''),
        customerName: body.customerName,
        customerEmail: body.customerEmail,
        customerPhone: body.customerPhone,
        channels: body.channels,
        customMessage: body.customMessage,
      });
      const dashboard = await getStorePromoDashboard(storeId);
      return NextResponse.json({ success: true, reminder, ...dashboard });
    }

    if (action === 'broadcast_promo') {
      const res = await broadcastPromoToCustomers(storeId, {
        promoId: String(body.promoId || ''),
        channels: body.channels,
      });
      const dashboard = await getStorePromoDashboard(storeId);
      return NextResponse.json({ success: true, ...res, ...dashboard });
    }

    if (action === 'redeem_promo') {
      const res = redeemPromoAndAwardPoints(storeId, {
        promoCode: String(body.promoCode || ''),
        customerName: body.customerName,
        customerEmail: body.customerEmail,
      });
      const dashboard = await getStorePromoDashboard(storeId);
      return NextResponse.json({ success: true, ...res, ...dashboard });
    }

    if (action === 'update_settings') {
      updatePromoAutomationSettings(storeId, body.settings || body);
      const dashboard = await getStorePromoDashboard(storeId);
      return NextResponse.json({ success: true, ...dashboard });
    }

    return NextResponse.json({ success: false, error: 'Unsupported promo action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/promotions] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Promotion operation failed' },
      { status: 400 }
    );
  }
}
