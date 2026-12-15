import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  deleteInventoryTemplate,
  getInventorySettingsHub,
  resetInventoryTemplates,
  saveInventoryTemplate,
  sendTestInventoryDispatch,
  syncInventorySettingsToSellerPublishedStores,
  updateInventorySettingsConfiguration,
} from '@/lib/data/inventory-settings-service';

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
    const hub = await getInventorySettingsHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/inventory-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load inventory settings' },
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
      const res = await updateInventorySettingsConfiguration(storeId, {
        lowStockThreshold: body.lowStockThreshold,
        criticalStockThreshold: body.criticalStockThreshold,
        stockLockDurationMinutes: body.stockLockDurationMinutes,
        skuPrefix: body.skuPrefix,
        barcodeFormat: body.barcodeFormat,
        allowBackorders: body.allowBackorders,
        autoHideOutOfStock: body.autoHideOutOfStock,
        enableBackInStockNotify: body.enableBackInStockNotify,
        warehouseLocation: body.warehouseLocation,
        syncProviderId: body.syncProviderId,
        syncWebhookOrSheetUrl: body.syncWebhookOrSheetUrl,
        channels: body.channels,
        smtp: body.smtp,
        apiMcp: body.apiMcp,
        autoSyncPublishedStores: body.autoSyncPublishedStores,
      });
      const hub = await getInventorySettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'save_template') {
      const res = await saveInventoryTemplate(storeId, body.template || body);
      const hub = await getInventorySettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'delete_template') {
      const res = await deleteInventoryTemplate(storeId, String(body.eventId || ''));
      const hub = await getInventorySettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'reset_templates') {
      const res = await resetInventoryTemplates(storeId);
      const hub = await getInventorySettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'test_dispatch') {
      const res = await sendTestInventoryDispatch(storeId, {
        channel: body.channel || 'email',
        recipient: body.recipient,
        eventId: body.eventId,
      });
      const hub = await getInventorySettingsHub(storeId);
      return NextResponse.json({ ...res, ...hub, testResult: res });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncInventorySettingsToSellerPublishedStores(storeId);
      const hub = await getInventorySettingsHub(storeId);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    return NextResponse.json({ success: false, error: 'Unsupported inventory settings action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/inventory-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Inventory settings operation failed' },
      { status: 400 }
    );
  }
}
