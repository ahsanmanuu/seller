import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { executeCustomerCrmAction, getStoreCustomersTelemetry } from '@/lib/data/customers-service';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const explicit = extractStoreIdFromRequest(request, body);
    const cookieStore = resolveAuthenticatedSellerStoreId(request);
    const storeId =
      cookieStore &&
      (!explicit || explicit === 'artisancrafts' || explicit === 'store_artisan_01' || isTenantMatch(cookieStore, explicit))
        ? normalizeTenantStoreId(cookieStore)
        : explicit && explicit !== 'store_artisan_01'
          ? explicit
          : explicit || 'artisancrafts';

    const action = String(body.action || '').trim();
    if (!action) {
      return NextResponse.json({ success: false, error: 'Action is required.' }, { status: 400 });
    }

    const result = await executeCustomerCrmAction(storeId, action, {
      customerId: body.customerId,
      customerIds: Array.isArray(body.customerIds) ? body.customerIds : undefined,
      noteText: body.noteText,
      tag: body.tag,
      tags: Array.isArray(body.tags) ? body.tags : undefined,
      loyaltyTier: body.loyaltyTier,
      creditDelta: body.creditDelta,
    });

    const refreshed = await getStoreCustomersTelemetry(storeId);
    return NextResponse.json(
      {
        ...result,
        ...refreshed,
      },
      { status: result.success ? 200 : 400 }
    );
  } catch (err: any) {
    console.error('[api/seller/customers/action POST]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to execute CRM action' },
      { status: 500 }
    );
  }
}
