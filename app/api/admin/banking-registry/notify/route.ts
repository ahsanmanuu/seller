import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getTenantStoreAliases } from '@/lib/security/tenant';
import {
  pushStoreAlertNotification,
  sendReminderEmail,
  dispatchReminderChannelMessage,
} from '@/lib/data/notification-service';
import { getBankingRegistry } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// POST /api/admin/banking-registry/notify { storeId, slug?, channel: 'sms'|'whatsapp'|'email' }
// Reports the store's current banking gaps (bank/UPI/cheque/KYC) to its
// seller via the existing Text/WhatsApp/Email dispatch pipelines.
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

    const data = await getBankingRegistry();
    const row = (data.rows || []).find((r: any) =>
      [r.storeId, r.slug, r.name].some((v: string) => wanted.has(String(v || '').toLowerCase()))
    );
    if (!row) {
      return NextResponse.json(
        { success: false, error: 'Store not found in banking registry' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const issues: string[] = [];
    if (row.bankStatus === 'NOT_ADDED') issues.push('Bank details not added');
    else if (row.bankStatus === 'PENDING') issues.push('Bank verification pending');
    if (!row.docs.cheque) issues.push('Missing Cancelled Cheque');
    if (row.upi.status === 'OFF') issues.push('UPI disabled');
    else if (row.upi.status === 'NONE') issues.push('UPI not connected');
    if (row.kycStatus !== 'VERIFIED') issues.push(`KYC status: ${row.kycStatus}`);
    if (issues.length === 0) {
      return NextResponse.json(
        { success: true, storeId: row.storeId, channel, sent: false, error: 'no-bank-issues', problems: [] },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const message =
      `SellerHub Alert: Banking incomplete at ${row.name}: ${issues.join('; ')}. ` +
      `Please add/verify bank details, upload a cancelled cheque and connect UPI in your Seller Finance/KYC settings.`;
    const seller = row as unknown as { phone: string; email: string };

    type SendResult = { sent: boolean; mode?: string; provider?: string; messageId?: string; previewUrl?: string; error?: string };
    let result: SendResult;
    if (channel === 'email') {
      if (!seller.email) {
        result = { sent: false, error: 'missing-email' };
      } else {
        const r = await sendReminderEmail(row.storeId, {
          to: seller.email,
          subject: `Banking incomplete at ${row.name} — action needed`,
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
          title: 'Banking alert sent',
          message: `${message} (via ${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} to ${seller.phone})`,
          actionUrl: '/seller/kyc',
        });
        result = { sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId };
      }
    }

    return NextResponse.json(
      { success: true, storeId: row.storeId, channel, bankStatus: row.bankStatus, upiStatus: row.upi.status, problems: issues, ...result },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to notify seller' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
