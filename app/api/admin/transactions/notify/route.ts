import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getTenantStoreAliases } from '@/lib/security/tenant';
import {
  pushStoreAlertNotification,
  sendReminderEmail,
  dispatchReminderChannelMessage,
} from '@/lib/data/notification-service';
import { listAllKycRecords } from '@/lib/data/kyc-service';
import { getAdminTransactions } from '@/lib/data/admin-transactions-service';

export const dynamic = 'force-dynamic';

// POST /api/admin/transactions/notify { storeId, channel: 'sms'|'whatsapp'|'email' }
// Reports the store's open payment/refund/settlement items via the existing
// Text/WhatsApp/Email dispatch pipelines.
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

    const [kycs, tx] = await Promise.all([listAllKycRecords(), getAdminTransactions(365)]);
    const kyc = kycs.find((k) => wanted.has(String(k.storeId).toLowerCase()));
    const storeRows = tx.rows.filter((r) => wanted.has(r.storeId.toLowerCase()) || wanted.has(r.slug.toLowerCase()));
    if (!kyc && !storeRows.length) {
      return NextResponse.json({ success: false, error: 'Store not found in transactions' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    }
    const storeName = kyc?.storeName || storeRows[0]?.storeName || String(body.storeId);
    const pendingPay = storeRows.filter((r) => r.payment.status === 'pending').length;
    const failedPay = storeRows.filter((r) => r.payment.status === 'failed').length;
    const refunds = storeRows.filter((r) => r.refund).length;
    const openSettle = storeRows.some((r) => r.bankSettle.canSettle);
    const issues: string[] = [];
    if (pendingPay) issues.push(`${pendingPay} payment(s) pending`);
    if (failedPay) issues.push(`${failedPay} payment(s) failed`);
    if (refunds) issues.push(`${refunds} refund(s) to track`);
    if (openSettle) issues.push('payout settlement awaiting completion');

    const phone = kyc?.owner?.phone || storeRows[0]?.owner.phone || '';
    const email = kyc?.owner?.email || storeRows[0]?.owner.email || '';
    if (!issues.length) {
      return NextResponse.json({ success: true, storeId: storeName, channel, sent: false, error: 'no-open-items', problems: [] }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const message =
      `SellerHub Alert: transaction items open at ${storeName}: ${issues.join('; ')}. ` +
      `Please review payments, refunds and payout settlement in your seller finance settings.`;

    type SendResult = { sent: boolean; mode?: string; provider?: string; messageId?: string; previewUrl?: string; error?: string };
    let result: SendResult;
    if (channel === 'email') {
      if (!email) result = { sent: false, error: 'missing-email' };
      else {
        const r = await sendReminderEmail(storeName, { to: email, subject: `Transaction items open at ${storeName} — action needed`, text: message });
        result = { sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId, previewUrl: r.previewUrl };
      }
    } else {
      if (!phone) result = { sent: false, error: 'missing-phone' };
      else {
        const r = dispatchReminderChannelMessage(storeName, { channel, recipient: phone, text: message });
        pushStoreAlertNotification(storeName, {
          source: 'ADMIN',
          severity: 'WARN',
          title: 'Transaction reminder sent',
          message: `${message} (via ${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} to ${phone})`,
          actionUrl: '/seller/finance',
        });
        result = { sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId };
      }
    }
    return NextResponse.json({ success: true, storeId: storeName, channel, problems: issues, ...result }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to notify seller' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
