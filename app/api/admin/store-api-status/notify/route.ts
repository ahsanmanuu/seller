import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getTenantStoreAliases } from '@/lib/security/tenant';
import {
  pushStoreAlertNotification,
  sendReminderEmail,
  dispatchReminderChannelMessage,
} from '@/lib/data/notification-service';
import { getStoreApiStatus } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  instagram: 'Instagram',
  sms: 'SMS/Text',
  email: 'Email',
  aiProviders: 'AI Providers',
  payments: 'Payments',
};

// POST /api/admin/store-api-status/notify { storeId, slug?, channel: 'sms'|'whatsapp'|'email' }
// Reports the store's current API problems (error/partial/disabled channels)
// to its seller via the existing Text/WhatsApp/Email dispatch pipelines.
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

    const to = new Date();
    const from = new Date(to.getTime() - 29 * 86400000);
    const data = await getStoreApiStatus(from, to);
    const row = (data.rows || []).find((r: any) =>
      [r.storeId, r.slug, r.name].some((v: string) => wanted.has(String(v || '').toLowerCase()))
    );
    if (!row) {
      return NextResponse.json(
        { success: false, error: 'Store API status not found for this store' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const problems = Object.entries(row.channels)
      .filter(([, c]: any) => c.status === 'ERROR' || c.status === 'PARTIAL' || c.status === 'OFF')
      .map(([key, c]: any) => `${CHANNEL_LABELS[key] || key}: ${c.status === 'ERROR' ? 'Disconnected' : c.status === 'PARTIAL' ? c.detail : 'Disabled'} (${c.detail})`);
    if (problems.length === 0) {
      return NextResponse.json(
        { success: true, storeId: row.storeId, channel, sent: false, error: 'no-api-issues', problems: [] },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const message =
      `SellerHub Alert: API issues detected at ${row.name}: ${problems.join('; ')}. ` +
      `Please reconnect/fix these APIs in your seller settings.`;
    const seller = row.seller as { phone: string; email: string };

    type SendResult = { sent: boolean; mode?: string; provider?: string; messageId?: string; previewUrl?: string; error?: string };
    let result: SendResult;
    if (channel === 'email') {
      if (!seller.email) {
        result = { sent: false, error: 'missing-email' };
      } else {
        const r = await sendReminderEmail(row.storeId, {
          to: seller.email,
          subject: `API issues detected at ${row.name}`,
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
          severity: 'WARN',
          title: 'Store API alert sent',
          message: `${message} (via ${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} to ${seller.phone})`,
          actionUrl: '/seller/settings',
        });
        result = { sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId };
      }
    }

    return NextResponse.json(
      { success: true, storeId: row.storeId, channel, overall: row.overall, problems, ...result },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to notify seller' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
