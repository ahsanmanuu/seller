import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  addStoreLocation,
  getStoreKyc,
  MEMBERSHIP_PLAN_RULES,
  removeStoreLocation,
  saveKycBankSettings,
  saveKycOwnerInfo,
  setDefaultStoreLocation,
  submitKycForVerification,
  updateStoreLocation,
  updateStoreMembership,
} from '@/lib/data/kyc-service';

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
    const kyc = await getStoreKyc(storeId);
    return NextResponse.json({
      success: true,
      kyc,
      membershipPlans: MEMBERSHIP_PLAN_RULES,
      lastSyncedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[GET /api/seller/kyc] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load KYC data' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || '').trim();

    let kyc;
    if (action === 'save_owner') {
      kyc = await saveKycOwnerInfo(storeId, body.owner || body);
    } else if (action === 'save_bank') {
      kyc = await saveKycBankSettings(storeId, body.bank || body);
    } else if (action === 'add_location') {
      kyc = await addStoreLocation(storeId, body.location || body);
    } else if (action === 'update_location') {
      kyc = await updateStoreLocation(storeId, String(body.locationId || ''), body.location || body);
    } else if (action === 'delete_location') {
      kyc = await removeStoreLocation(storeId, String(body.locationId || ''));
    } else if (action === 'set_default_location') {
      kyc = await setDefaultStoreLocation(storeId, String(body.locationId || ''));
    } else if (action === 'update_membership') {
      kyc = await updateStoreMembership(storeId, body.membership || body);
    } else if (action === 'submit_kyc') {
      kyc = await submitKycForVerification(storeId);
    } else {
      return NextResponse.json({ success: false, error: 'Unsupported KYC action' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      kyc,
      membershipPlans: MEMBERSHIP_PLAN_RULES,
      lastSyncedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[POST /api/seller/kyc] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'KYC update failed' },
      { status: 400 }
    );
  }
}
