import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { getStoreStatusOverride } from '@/lib/data/store-status-service';
import { getStoreKyc } from '@/lib/data/kyc-service';
import { settingsService } from '@/lib/data/settings';

export const dynamic = 'force-dynamic';

// GET /api/seller/lock-status — is the signed-in seller's store deactivated
// by SuperAdmin? Powers the frozen-dashboard lock screen in seller pages.
export async function GET(request: NextRequest) {
  try {
    const authedStoreId = resolveAuthenticatedSellerStoreId(request as any);
    if (!authedStoreId) {
      return NextResponse.json(
        { success: true, locked: false, authenticated: false },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }
    const storeId = authedStoreId;
    const override = await getStoreStatusOverride(storeId);
    const locked = override !== null && override.isActive === false;
    let storeName = '';
    let ownerName = '';
    let ownerPhotoUrl = '';
    try {
      const kyc = await getStoreKyc(storeId);
      storeName = kyc?.storeName || '';
      ownerName = kyc?.owner?.fullName || '';
      ownerPhotoUrl = kyc?.owner?.profilePhotoUrl || '';
    } catch {}
    let contactEmail = '';
    let contactPhone = '';
    try {
      const settings: any = await settingsService.get(undefined, storeId);
      contactEmail = settings?.email || '';
      contactPhone = settings?.phone || '';
    } catch {}
    contactEmail = String(process.env.SUPPORT_EMAIL || contactEmail || 'support@sellerhub.in');
    contactPhone = String(process.env.SUPPORT_PHONE || contactPhone || '');
    return NextResponse.json(
      { success: true, locked, storeId, storeName, ownerName, ownerPhotoUrl, contactEmail, contactPhone },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, locked: false, error: err?.message || 'Lock status unavailable' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
