import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId, resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  autoDispatchPendingRecords,
  createInvoiceOrDispatchRecord,
  deleteInvoiceOrDispatchRecord,
  dispatchInvoiceRecord,
  getInvoiceSettingsHub,
  syncInvoiceSettingsToSellerPublishedStores,
  updateInvoiceOrDispatchRecord,
  updateInvoiceSettingsConfiguration,
} from '@/lib/data/invoice-settings-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  return resolveSellerTargetStoreId(request, body, 'artisancrafts');
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const sp = request.nextUrl.searchParams;
    const hub = await getInvoiceSettingsHub(storeId, {
      status: sp.get('status') || 'all',
      search: sp.get('search') || '',
    });
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/invoice-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load invoice settings' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const res = await updateInvoiceSettingsConfiguration(storeId, body);
    const hub = await getInvoiceSettingsHub(storeId);
    return NextResponse.json({ success: true, ...res, ...hub });
  } catch (err: any) {
    console.error('[PUT /api/seller/invoice-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update invoice settings' },
      { status: 400 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || 'save_config').trim();

    if (action === 'save_config') {
      const res = await updateInvoiceSettingsConfiguration(storeId, body);
      const hub = await getInvoiceSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'create_record') {
      const res = await createInvoiceOrDispatchRecord(storeId, body.record || body);
      const hub = await getInvoiceSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'update_record') {
      const res = await updateInvoiceOrDispatchRecord(storeId, String(body.recordId || ''), body.patch || body);
      const hub = await getInvoiceSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'delete_record') {
      const res = await deleteInvoiceOrDispatchRecord(storeId, String(body.recordId || ''));
      const hub = await getInvoiceSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'dispatch_order') {
      const res = await dispatchInvoiceRecord(storeId, String(body.recordId || ''), body.courier);
      const hub = await getInvoiceSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'auto_dispatch_pending') {
      const res = await autoDispatchPendingRecords(storeId);
      const hub = await getInvoiceSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncInvoiceSettingsToSellerPublishedStores(storeId);
      const hub = await getInvoiceSettingsHub(storeId);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    return NextResponse.json({ success: false, error: 'Unsupported invoice settings action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/invoice-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Invoice settings operation failed' },
      { status: 400 }
    );
  }
}
