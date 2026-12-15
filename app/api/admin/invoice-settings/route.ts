import { NextRequest, NextResponse } from 'next/server';
import {
  autoDispatchPendingRecords,
  dispatchInvoiceRecord,
  getAdminInvoiceSettingsOverview,
  getInvoiceSettingsHub,
  syncInvoiceSettingsToSellerPublishedStores,
  updateInvoiceSettingsConfiguration,
} from '@/lib/data/invoice-settings-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = request.nextUrl.searchParams.get('storeId');
    if (storeId) {
      const hub = await getInvoiceSettingsHub(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...hub });
    }
    const overview = await getAdminInvoiceSettingsOverview();
    return NextResponse.json({ success: true, ...overview });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin invoice settings fetch failed' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || 'artisancrafts'));
    const action = String(body.action || 'update_config').trim();

    if (action === 'dispatch') {
      const res = await dispatchInvoiceRecord(
        storeId,
        String(body.recordId || ''),
        body.courierName ? String(body.courierName) : undefined
      );
      return NextResponse.json({ success: true, ...res });
    }
    if (action === 'auto_dispatch') {
      const res = await autoDispatchPendingRecords(storeId);
      return NextResponse.json({ success: true, ...res });
    }
    if (action === 'sync_published') {
      const syncedSlugs = await syncInvoiceSettingsToSellerPublishedStores(storeId);
      return NextResponse.json({ success: true, syncedSlugs });
    }

    await updateInvoiceSettingsConfiguration(storeId, body);
    const syncedSlugs = await syncInvoiceSettingsToSellerPublishedStores(storeId);
    const hub = await getInvoiceSettingsHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, ...hub });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin invoice settings update failed' },
      { status: 400 }
    );
  }
}
