import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getTenantStoreAliases } from '@/lib/security/tenant';
import {
  pushStoreAlertNotification,
  sendReminderEmail,
  dispatchReminderChannelMessage,
} from '@/lib/data/notification-service';
import { getWarrantyRegistry } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// POST /api/admin/warranty-registry/notify { storeId, slug?, channel: 'sms'|'whatsapp'|'email' }
// Reports pending warranty service requests (and near-expiry) to the seller
// via the existing Text/WhatsApp/Email dispatch pipelines.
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
    const wanted = new Set<string>();
    for (const v of [String(body.storeId || ''), String(body.slug || '')]) {
      if (!v.trim()) continue;
      wanted.add(v.trim().toLowerCase());
      for (const a of getTenantStoreAliases(v)) wanted.add(a.toLowerCase());
    }
    if (!wanted.size) {
      return NextResponse.json({ success: false, error: 'storeId is required' }, { status: 400 });
    }

    const data = await getWarrantyRegistry();
    const row = (data.rows || []).find((r: any) =>
      [r.storeId, r.slug, r.name].some((v: string) => wanted.has(String(v || '').toLowerCase()))
    );
    if (!row) {
      return NextResponse.json(
        { success: false, error: 'Store not found in warranty registry' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const issues: string[] = [];
    if (row.servicePending > 0) issues.push(`${row.servicePending} pending service request(s)`);
    if (row.expiryDaysRemaining !== null && row.expiryDaysRemaining >= 0 && row.expiryDaysRemaining <= 30) {
      issues.push(`Latest warranty expires in ${row.expiryDaysRemaining} day(s)`);
    } else if (row.expiryDaysRemaining !== null && row.expiryDaysRemaining < 0) {
      issues.push('Latest warranty expired');
    }
    if (issues.length === 0) {
      return NextResponse.json(
        { success: true, storeId: row.storeId, channel, sent: false, error: 'no-warranty-issues', problems: [] },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const message =
      `SellerHub Alert: Warranty service attention needed at ${row.name}: ${issues.join('; ')}. ` +
      `Latest: “${row.productTitle}” (${row.serialNumber || 'no serial'}) for ${row.user.name}, ` +
      `warranty expiry ${row.warrantyExpiry ? String(row.warrantyExpiry).slice(0, 10) : 'Lifetime'}. Please respond in your Seller Warranty settings.`;
    const seller = row.seller as { phone: string; email: string };

    type SendResult = { sent: boolean; mode?: string; provider?: string; messageId?: string; previewUrl?: string; error?: string };
    let result: SendResult;
    if (channel === 'email') {
      if (!seller.email) {
        result = { sent: false, error: 'missing-email' };
      } else {
        const r = await sendReminderEmail(row.storeId, {
          to: seller.email,
          subject: `Warranty service attention needed at ${row.name}`,
          text: message,
        });
        result = { sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId, previewUrl: r.previewUrl };
      }
    } else {
      if (!seller.phone) {
        result = { sent: false, error: 'missing-phone' };
      } else {
        const r = dispatchReminderChannelMessage(row.storeId, { channel, recipient: seller.phone, text: message });
        pushStoreAlertNotification(row.storeId, {
          source: 'ADMIN',
          severity: row.servicePending ? 'WARN' : 'INFO',
          title: 'Warranty service alert sent',
          message: `${message} (via ${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} to ${seller.phone})`,
          actionUrl: '/seller/support',
        });
        result = { sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId };
      }
    }

    return NextResponse.json(
      { success: true, storeId: row.storeId, channel, problems: issues, ...result },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to notify seller' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
