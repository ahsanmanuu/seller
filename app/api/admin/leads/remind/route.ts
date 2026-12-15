import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import {
  pushStoreAlertNotification,
  sendReminderEmail,
  dispatchReminderChannelMessage,
} from '@/lib/data/notification-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

type Channel = 'inapp' | 'sms' | 'whatsapp' | 'email';
type Audience = 'buyer' | 'seller';

const CHANNELS: Channel[] = ['inapp', 'sms', 'whatsapp', 'email'];

// POST /api/admin/leads/remind
// Legacy (no channel/audience): abandoned-cart in-app alerts to BOTH buyer
// (BUYER feed) and seller (ADMIN alert) — unchanged existing workflow.
// Extended: { channel: 'sms'|'whatsapp'|'email'|'inapp', audience: 'buyer'|'seller',
//   buyerName?, buyerPhone?, buyerEmail?, sellerName?, sellerPhone?, sellerEmail?,
//   cartValuePaise?, storeName? }
// Email uses the store SMTP pipeline; SMS/WhatsApp use the store provider queue.
export async function POST(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const rawStoreId = String(body.storeId || body.slug || '').trim();
    if (!rawStoreId) {
      return NextResponse.json({ success: false, error: 'storeId is required' }, { status: 400 });
    }
    const storeId = normalizeTenantStoreId(rawStoreId, rawStoreId);
    const storeName = String(body.storeName || '').trim();
    const cartValue = Number(body.cartValuePaise || 0);
    const cartTxt = cartValue > 0 ? ` (cart value ₹${(cartValue / 100).toLocaleString('en-IN')})` : '';
    const cartSentence = cartValue > 0 ? ` worth ₹${(cartValue / 100).toLocaleString('en-IN')}` : '';

    const channelRaw = String(body.channel || 'inapp').trim().toLowerCase() as Channel;
    const channel: Channel = CHANNELS.includes(channelRaw) ? channelRaw : 'inapp';
    const audienceRaw = String(body.audience || '').trim().toLowerCase();

    const people: Record<Audience, { name: string; phone: string; email: string }> = {
      buyer: {
        name: String(body.buyerName || '').trim(),
        phone: String(body.buyerPhone || '').trim(),
        email: String(body.buyerEmail || '').trim(),
      },
      seller: {
        name: String(body.sellerName || '').trim(),
        phone: String(body.sellerPhone || '').trim(),
        email: String(body.sellerEmail || '').trim(),
      },
    };

    const buyerText = (body.buyerName ? `Hi ${body.buyerName}, ` : 'Hi, ') +
      `your cart${cartSentence} at ${storeName || 'SellerHub'} is waiting! Complete your checkout soon before prices or stock change.`;
    const sellerText = `SellerHub Admin reminder: a buyer${body.buyerName ? ` (${body.buyerName})` : ''} has a cart${cartSentence} waiting at ${storeName || 'your store'}. Please follow up to complete the sale.`;

    type Result = {
      audience: Audience;
      channel: Channel;
      sent: boolean;
      mode?: string;
      provider?: string;
      alertId?: string;
      messageId?: string;
      previewUrl?: string;
      error?: string;
    };
    const results: Result[] = [];

    const sendTo = async (audience: Audience): Promise<Result> => {
      const person = people[audience];
      const isBuyer = audience === 'buyer';
      const text = isBuyer ? buyerText : sellerText;
      if (channel === 'inapp') {
        // Legacy both-audience in-app behaviour preserved verbatim when
        // audience is omitted; single-audience uses the same alert feeds.
        const legacyBoth = !audienceRaw;
        const alert = pushStoreAlertNotification(storeId, {
          source: isBuyer ? 'BUYER' : 'ADMIN',
          severity: isBuyer ? 'INFO' : 'WARN',
          title: isBuyer
            ? 'Complete your purchase'
            : legacyBoth
              ? 'Abandoned cart reminder sent'
              : 'Buyer reminder requested',
          message: isBuyer
            ? `${person.name ? `${person.name}, your cart is waiting!` : 'Your cart is waiting!'} You left items in your cart${cartTxt}. Complete your checkout soon before prices or stock change.`
            : legacyBoth
              ? `SellerHub Admin sent an abandoned-cart reminder${people.buyer.email ? ` to ${people.buyer.email}` : ''}${cartTxt}. Follow up with the buyer to complete checkout.`
              : `SellerHub Admin sent a reminder to the buyer${people.buyer.email ? ` (${people.buyer.email})` : ''}${cartTxt}. Follow up to complete the sale.`,
          actionUrl: '/seller/customers',
        });
        return { audience, channel, sent: true, mode: 'inapp', alertId: alert.alert.id };
      }
      if (channel === 'email') {
        if (!person.email) return { audience, channel, sent: false, error: 'missing-email' };
        const subject = isBuyer
          ? `Your cart is waiting at ${storeName || 'SellerHub'}`
          : `Abandoned cart reminder — ${storeName || 'your store'}`;
        const r = await sendReminderEmail(storeId, { to: person.email, subject, text });
        return { audience, channel, sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId, previewUrl: r.previewUrl };
      }
      // sms | whatsapp via store provider queue
      if (!person.phone) return { audience, channel, sent: false, error: 'missing-phone' };
      const r = dispatchReminderChannelMessage(storeId, { channel, recipient: person.phone, text });
      // Mirror into the in-app feeds too, so seller/buyer see the reminder
      // in their existing notification centres (additive, same pipeline).
      pushStoreAlertNotification(storeId, {
        source: isBuyer ? 'BUYER' : 'ADMIN',
        severity: isBuyer ? 'INFO' : 'WARN',
        title: isBuyer ? 'Reminder sent on WhatsApp/SMS' : 'Buyer reminder sent',
        message: `${text} (via ${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} to ${person.phone})`,
        actionUrl: '/seller/customers',
      });
      return { audience, channel, sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId };
    };

    const audiences: Audience[] =
      audienceRaw === 'buyer' || audienceRaw === 'seller' ? [audienceRaw] : ['buyer', 'seller'];
    for (const a of audiences) results.push(await sendTo(a));

    const byAud = (a: Audience) => results.find((r) => r.audience === a);
    const buyerR = byAud('buyer');
    const sellerR = byAud('seller');
    return NextResponse.json(
      {
        success: true,
        storeId,
        channel,
        results,
        // Legacy response fields (existing UI/tests) preserved for in-app sends.
        sellerNotified: !!sellerR?.sent,
        buyerNotified: !!buyerR?.sent,
        sellerAlertId: sellerR?.alertId,
        buyerAlertId: buyerR?.alertId,
        message:
          channel === 'inapp' && audiences.length === 2
            ? 'Reminder sent to buyer and seller.'
            : results
                .map((r) => `${r.audience}: ${r.sent ? `sent via ${r.channel} (${r.mode || r.channel})` : `not sent (${r.error || 'failed'})`}`)
                .join(' '),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to send reminder' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
