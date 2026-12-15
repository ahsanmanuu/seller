import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  addFinanceAdjustment,
  deleteFinanceAdjustment,
  getFinanceAnalyticsHub,
  syncFinanceSettingsToSellerPublishedStores,
  updateFinanceSettingsConfiguration,
} from '@/lib/data/finance-settings-service';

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
    const sp = request.nextUrl.searchParams;
    const hub = await getFinanceAnalyticsHub(storeId, {
      preset: sp.get('preset') || '30d',
      startDate: sp.get('startDate') || undefined,
      endDate: sp.get('endDate') || undefined,
      status: sp.get('status') || 'all',
      channel: sp.get('channel') || 'all',
      search: sp.get('search') || '',
    });
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/finance-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load finance analytics' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || 'save_config').trim();

    if (action === 'save_config') {
      const res = await updateFinanceSettingsConfiguration(storeId, body);
      const hub = await getFinanceAnalyticsHub(storeId, body.filters);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'add_adjustment') {
      const res = await addFinanceAdjustment(storeId, body.adjustment || body);
      const hub = await getFinanceAnalyticsHub(storeId, body.filters);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'delete_adjustment') {
      const res = await deleteFinanceAdjustment(storeId, String(body.adjustmentId || ''));
      const hub = await getFinanceAnalyticsHub(storeId, body.filters);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncFinanceSettingsToSellerPublishedStores(storeId);
      const hub = await getFinanceAnalyticsHub(storeId, body.filters);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    return NextResponse.json({ success: false, error: 'Unsupported finance settings action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/finance-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Finance settings operation failed' },
      { status: 400 }
    );
  }
}
