import { NextRequest, NextResponse } from 'next/server';
import {
  getBuyerNotificationPreferences,
  getRealtimeNotificationFeed,
  pushStoreAlertNotification,
  renderBuyerNotificationPreview,
} from '@/lib/data/notification-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts');
    const prefs = getBuyerNotificationPreferences(storeId);
    const feed = getRealtimeNotificationFeed(storeId, { source: 'BUYER' });
    return NextResponse.json({
      success: true,
      ...prefs,
      buyerAlerts: feed.alerts.slice(0, 10),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load buyer notification preferences' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(
      String(body.storeId || extractStoreIdFromRequest(request, body) || 'artisancrafts')
    );
    const preview = renderBuyerNotificationPreview(storeId, {
      eventId: body.eventId,
      customerName: body.customerName,
      orderId: body.orderId,
      amountInr: body.amountInr ? Number(body.amountInr) : undefined,
    });
    const pushed = pushStoreAlertNotification(storeId, {
      source: 'BUYER',
      severity: 'INFO',
      title: `Buyer Notification (${preview.eventId})`,
      message: `${String(body.customerName || 'Buyer')} triggered ${preview.eventId}${body.orderId ? ` for ${body.orderId}` : ''}.`,
      actionUrl: '/seller/orders',
    });
    return NextResponse.json({ success: true, dispatched: true, alert: pushed.alert, ...preview });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Buyer notification dispatch failed' },
      { status: 400 }
    );
  }
}
