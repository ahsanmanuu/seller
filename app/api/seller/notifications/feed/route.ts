import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  getRealtimeNotificationFeed,
  markStoreAlertsRead,
  pushStoreAlertNotification,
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
    const source = request.nextUrl.searchParams.get('source') || 'ALL';
    const feed = getRealtimeNotificationFeed(storeId, { source });
    return NextResponse.json({ success: true, ...feed });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load notification feed' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || '').trim();

    if (action === 'mark_all_read') {
      const res = markStoreAlertsRead(storeId, { markAll: true });
      return NextResponse.json({ success: true, ...res });
    }

    if (action === 'mark_read') {
      const res = markStoreAlertsRead(storeId, { alertId: String(body.alertId || '') });
      return NextResponse.json({ success: true, ...res });
    }

    if (action === 'push_alert') {
      const res = pushStoreAlertNotification(storeId, {
        source: body.source || 'SYSTEM',
        severity: body.severity || 'INFO',
        title: String(body.title || 'Store Update'),
        message: String(body.message || ''),
        actionUrl: body.actionUrl ? String(body.actionUrl) : undefined,
      });
      const feed = getRealtimeNotificationFeed(storeId);
      return NextResponse.json({ success: true, pushed: res.alert, ...feed });
    }

    return NextResponse.json({ success: false, error: 'Unsupported feed action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Notification feed action failed' },
      { status: 400 }
    );
  }
}
