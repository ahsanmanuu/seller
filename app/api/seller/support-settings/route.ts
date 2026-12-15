import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  deleteSupportTemplate,
  getSupportSettingsHub,
  resetSupportTemplates,
  saveSupportTemplate,
  sendTestSupportDispatch,
  syncSupportSettingsToSellerPublishedStores,
  updateSupportSettingsConfiguration,
} from '@/lib/data/support-settings-service';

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
    const hub = await getSupportSettingsHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/support-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load support settings' },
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
      const res = await updateSupportSettingsConfiguration(storeId, {
        whatsappNumber: body.whatsappNumber,
        supportEmail: body.supportEmail,
        workingHours: body.workingHours,
        autoTicketCreation: body.autoTicketCreation,
        aiBotAutonomy: body.aiBotAutonomy,
        slaEscalationHours: body.slaEscalationHours,
        liveChatWidgetProvider: body.liveChatWidgetProvider,
        liveChatWidgetId: body.liveChatWidgetId,
        channels: body.channels,
        smtp: body.smtp,
        apiMcp: body.apiMcp,
        autoSyncPublishedStores: body.autoSyncPublishedStores,
      });
      const hub = await getSupportSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'save_template') {
      const res = await saveSupportTemplate(storeId, body.template || body);
      const hub = await getSupportSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'delete_template') {
      const res = await deleteSupportTemplate(storeId, String(body.eventId || ''));
      const hub = await getSupportSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'reset_templates') {
      const res = await resetSupportTemplates(storeId);
      const hub = await getSupportSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'test_dispatch') {
      const res = await sendTestSupportDispatch(storeId, {
        channel: body.channel || 'email',
        recipient: body.recipient,
        eventId: body.eventId,
      });
      const hub = await getSupportSettingsHub(storeId);
      return NextResponse.json({ ...res, ...hub, testResult: res });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncSupportSettingsToSellerPublishedStores(storeId);
      const hub = await getSupportSettingsHub(storeId);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    return NextResponse.json({ success: false, error: 'Unsupported support settings action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/support-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Support settings operation failed' },
      { status: 400 }
    );
  }
}
