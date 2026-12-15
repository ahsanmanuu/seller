import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  findWarranty,
  listStoreWarranties,
  resolveWarrantyClaim,
  withStatus,
} from '@/lib/data/warranty-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const explicit = extractStoreIdFromRequest(request, body);
  if (explicit && explicit !== 'store_artisan_01') return explicit;
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) return normalizeTenantStoreId(cookieStore);
  return explicit || 'artisancrafts';
}

// GET /api/seller/warranties?storeId= — this store's warranty vault + claims.
// POST /api/seller/warranties {action:'resolve_claim', warrantyId, claimId, resolution, status}
export async function GET(request: NextRequest) {
  const storeId = resolveTargetStoreId(request);
  const warranties = listStoreWarranties(storeId);
  return NextResponse.json(
    { success: true, storeId, count: warranties.length, warranties },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    if (String(body.action || '') !== 'resolve_claim') {
      return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
    }
    const storeId = resolveTargetStoreId(request, body);
    const warrantyId = String(body.warrantyId || '');
    const existing = warrantyId ? findWarranty(warrantyId) : null;
    if (!existing) return NextResponse.json({ success: false, error: 'Warranty not found' }, { status: 404 });
    if (!isTenantMatch(existing.storeId, storeId)) {
      return NextResponse.json({ success: false, error: 'Warranty does not belong to this store' }, { status: 403 });
    }
    const updated = resolveWarrantyClaim(warrantyId, String(body.claimId || ''), {
      resolution: String(body.resolution || ''),
      status: body.status === 'CLOSED' ? 'CLOSED' : 'RESOLVED',
      resolvedBy: String(body.resolvedBy || 'Seller'),
    });
    return NextResponse.json({ success: true, warranty: withStatus(updated) });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to resolve claim' }, { status: 400 });
  }
}
