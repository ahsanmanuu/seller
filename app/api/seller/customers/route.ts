import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { addManualCustomer, getStoreCustomersTelemetry } from '@/lib/data/customers-service';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const explicit = extractStoreIdFromRequest(request, body);
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  // Signed session wins when the explicit id is missing/default/stale-other
  // tenant, so a logged-in seller never silently queries another store.
  if (
    cookieStore &&
    (!explicit || explicit === 'artisancrafts' || explicit === 'store_artisan_01' || isTenantMatch(cookieStore, explicit))
  ) {
    return normalizeTenantStoreId(cookieStore);
  }
  if (explicit && explicit !== 'store_artisan_01') {
    return explicit;
  }
  return explicit || 'artisancrafts';
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const data = await getStoreCustomersTelemetry(storeId);
    return NextResponse.json({
      success: true,
      ...data,
    });
  } catch (err: any) {
    console.error('[api/seller/customers GET]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load customer telemetry' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();

    if (!name || name.length < 2 || !email || !email.includes('@')) {
      return NextResponse.json(
        { success: false, error: 'Valid customer name and email are required.' },
        { status: 400 }
      );
    }

    const created = await addManualCustomer(storeId, {
      name,
      email,
      phone: body.phone,
      city: body.city,
      state: body.state,
      pincode: body.pincode,
      addressLine1: body.addressLine1,
      loyaltyTier: body.loyaltyTier,
      tags: Array.isArray(body.tags) ? body.tags : undefined,
      note: body.note,
    });

    const refreshed = await getStoreCustomersTelemetry(storeId);
    return NextResponse.json(
      {
        success: true,
        message: `Customer ${name} added to CRM.`,
        customerId: created.customerId,
        ...refreshed,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('[api/seller/customers POST]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to add customer' },
      { status: 500 }
    );
  }
}
