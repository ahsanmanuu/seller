import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  deleteNotificationTemplate,
  getNotificationHub,
  resetNotificationTemplates,
  saveNotificationTemplate,
  sendTestNotification,
  syncNotificationsToSellerPublishedStores,
  updateNotificationConfiguration,
} from '@/lib/data/notification-service';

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
    const hub = await getNotificationHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/notifications] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load notification settings' },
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
      const res = await updateNotificationConfiguration(storeId, {
        channels: body.channels,
        events: body.events,
        smtp: body.smtp,
        apiMcp: body.apiMcp,
        autoSyncPublishedStores: body.autoSyncPublishedStores,
      });
      const hub = await getNotificationHub(storeId);
      return NextResponse.json({ ...res, ...hub, success: true });
    }

    if (action === 'save_template') {
      const res = await saveNotificationTemplate(storeId, body.template || body);
      const hub = await getNotificationHub(storeId);
      return NextResponse.json({ ...res, ...hub, success: true });
    }

    if (action === 'delete_template') {
      const res = await deleteNotificationTemplate(storeId, String(body.eventId || ''));
      const hub = await getNotificationHub(storeId);
      return NextResponse.json({ ...res, ...hub, success: true });
    }

    if (action === 'reset_templates') {
      const res = await resetNotificationTemplates(storeId);
      const hub = await getNotificationHub(storeId);
      return NextResponse.json({ ...res, ...hub, success: true });
    }

    if (action === 'test_dispatch') {
      const res = await sendTestNotification(storeId, {
        channel: body.channel || 'email',
        recipient: body.recipient,
        eventId: body.eventId,
      });
      const hub = await getNotificationHub(storeId);
      return NextResponse.json({ ...res, ...hub, testResult: res });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncNotificationsToSellerPublishedStores(storeId);
      const hub = await getNotificationHub(storeId);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    return NextResponse.json({ success: false, error: 'Unsupported notification action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/notifications] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Notification operation failed' },
      { status: 400 }
    );
  }
}
