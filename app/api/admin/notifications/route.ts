import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminNotificationsOverview,
  getNotificationHub,
  getRealtimeNotificationFeed,
  pushStoreAlertNotification,
  syncNotificationsToSellerPublishedStores,
  updateNotificationConfiguration,
} from '@/lib/data/notification-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = request.nextUrl.searchParams.get('storeId');
    const mode = request.nextUrl.searchParams.get('mode');
    if (storeId && mode === 'feed') {
      const feed = getRealtimeNotificationFeed(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...feed });
    }
    if (storeId) {
      const hub = await getNotificationHub(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...hub });
    }
    const overview = await getAdminNotificationsOverview();
    return NextResponse.json({ success: true, ...overview });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin notifications fetch failed' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || 'artisancrafts'));
    const action = String(body.action || 'update_config').trim();

    if (action === 'broadcast_alert') {
      const pushed = pushStoreAlertNotification(storeId, {
        source: 'ADMIN',
        severity: body.severity || 'WARN',
        title: String(body.title || 'Platform Admin Notice'),
        message: String(body.message || 'Admin updated store notification compliance.'),
        actionUrl: body.actionUrl ? String(body.actionUrl) : '/seller?openSettings=notification',
      });
      return NextResponse.json({ success: true, ...pushed });
    }

    await updateNotificationConfiguration(storeId, body);
    pushStoreAlertNotification(storeId, {
      source: 'ADMIN',
      severity: 'INFO',
      title: 'Admin Updated Notification Policy',
      message: 'Notification channels & compliance settings synced by Admin.',
      actionUrl: '/seller?openSettings=notification',
    });
    const syncedSlugs = await syncNotificationsToSellerPublishedStores(storeId);
    const hub = await getNotificationHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, ...hub });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin notifications update failed' },
      { status: 400 }
    );
  }
}
