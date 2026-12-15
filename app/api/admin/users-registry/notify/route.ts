import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import {
  pushStoreAlertNotification,
  sendReminderEmail,
  dispatchReminderChannelMessage,
} from '@/lib/data/notification-service';
import { getUsersRegistry } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// POST /api/admin/users-registry/notify { userId?, email?, channel: 'sms'|'whatsapp'|'email' }
// Sends the buyer a re-engagement reminder (abandoned cart first, otherwise
// a win-back nudge) via the existing Text/WhatsApp/Email pipelines.
export async function POST(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const channelRaw = String(body.channel || '').trim().toLowerCase();
    if (!['sms', 'whatsapp', 'email'].includes(channelRaw)) {
      return NextResponse.json(
        { success: false, error: 'channel must be sms, whatsapp or email' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    const channel = channelRaw as 'sms' | 'whatsapp' | 'email';
    const userId = String(body.userId || body.id || '').trim();
    const email = String(body.email || body.userEmail || '').trim().toLowerCase();
    if (!userId && !email) {
      return NextResponse.json({ success: false, error: 'userId or email is required' }, { status: 400 });
    }

    const data = await getUsersRegistry();
    const row = (data.rows || []).find(
      (r: any) => (userId && r.userId === userId) || (email && r.email === email)
    );
    if (!row) {
      return NextResponse.json(
        { success: false, error: 'User not found in users registry' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    if (row.blocked) {
      return NextResponse.json(
        { success: true, userId: row.userId, channel, sent: false, error: 'user-blocked' },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const firstName = String(row.name || '').split(' ')[0] || 'there';
    const inr = (paise: number) => `₹${(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
    const message =
      row.abandonedCarts > 0
        ? `Hi ${firstName}, your cart (${row.abandonedCarts} item(s) worth ${inr(row.abandonedValuePaise)}) is waiting at SellerHub! Complete your checkout soon before prices or stock change.${row.recentProduct ? ` Recent interest: ${row.recentProduct.title}.` : ''}`
        : `Hi ${firstName}, we miss you at SellerHub! You have ${row.wishlistCount} item(s) in your wishlist` +
          `${row.recentProduct ? ` and recently viewed ${row.recentProduct.title}` : ''}. Come back and explore what's new.`;

    type SendResult = { sent: boolean; mode?: string; provider?: string; messageId?: string; previewUrl?: string; error?: string };
    let result: SendResult;
    if (channel === 'email') {
      if (!row.email) {
        result = { sent: false, error: 'missing-email' };
      } else {
        const r = await sendReminderEmail(row.storeId || 'artisancrafts', {
          to: row.email,
          subject: row.abandonedCarts > 0 ? 'Your SellerHub cart is waiting' : 'We miss you at SellerHub',
          text: message,
        });
        result = { sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId, previewUrl: r.previewUrl };
      }
    } else {
      if (!row.phone) {
        result = { sent: false, error: 'missing-phone' };
      } else {
        const r = dispatchReminderChannelMessage(row.storeId || 'artisancrafts', { channel, recipient: row.phone, text: message });
        pushStoreAlertNotification(row.storeId || 'artisancrafts', {
          source: 'BUYER',
          severity: 'INFO',
          title: 'SellerHub reminder sent',
          message: `${message} (via ${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} to ${row.phone})`,
          actionUrl: '/seller/customers',
        });
        result = { sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId };
      }
    }

    return NextResponse.json(
      { success: true, userId: row.userId, email: row.email, channel, abandonedCarts: row.abandonedCarts, ...result },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to notify user' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
