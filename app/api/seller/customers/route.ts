import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { addManualCustomer, getStoreCustomersTelemetry } from '@/lib/data/customers-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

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
