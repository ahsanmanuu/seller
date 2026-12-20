import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';

export const dynamic = 'force-dynamic';

// POST /api/admin/orders/notify
// Prepares/logs an individual reminder to either Seller or Customer via email, sms, or whatsapp.
export async function POST(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;

  try {
    const body = await request.json().catch(() => ({}));
    const target = body?.target === 'seller' ? 'seller' : 'customer';
    const channel = ['email', 'sms', 'whatsapp'].includes(String(body?.channel || '').toLowerCase())
      ? String(body.channel).toLowerCase()
      : 'email';
    const orderNumber = String(body?.orderNumber || body?.orderId || '').trim();
    const productName = String(body?.productName || 'your order').trim();
    const recipientEmail = String(body?.email || '').trim();
    const recipientPhone = String(body?.phone || '').replace(/[^\d+]/g, '');
    const storeName = String(body?.storeName || 'SellerHub Store').trim();
    const status = String(body?.status || 'IN_PROCESS').trim();

    if (channel === 'email' && !recipientEmail) {
      return NextResponse.json({ success: false, error: `Missing ${target} email on file.` }, { status: 400 });
    }
    if ((channel === 'sms' || channel === 'whatsapp') && !recipientPhone) {
      return NextResponse.json({ success: false, error: `Missing ${target} mobile number on file.` }, { status: 400 });
    }

    const message =
      target === 'seller'
        ? `SellerHub Admin Reminder (${storeName}): Please review and update fulfillment for Order #${orderNumber} (${productName}). Current status: ${status}.`
        : `Hi from ${storeName} via SellerHub: Update on your Order #${orderNumber} (${productName}). Current status: ${status}. Reach out if you need help.`;

    const subject = `Order #${orderNumber} Update — ${storeName}`;
    const digitsOnly = recipientPhone.replace(/\D/g, '');
    const waNumber = digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;

    const actionUrl =
      channel === 'email'
        ? `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
        : channel === 'sms'
          ? `sms:${encodeURIComponent(recipientPhone)}?body=${encodeURIComponent(message)}`
          : `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;

    if (isSupabaseConfigured() && supabaseAdmin && body?.storeId) {
      try {
        await supabaseAdmin.from('store_notifications').insert({
          store_id: String(body.storeId),
          source: 'ADMIN_ORDER_REMINDER',
          severity: 'INFO',
          title: `Reminder sent to ${target} (${channel.toUpperCase()})`,
          message,
          created_at: new Date().toISOString(),
        });
      } catch {}
    }

    return NextResponse.json({
      success: true,
      target,
      channel,
      orderNumber,
      actionUrl,
      message,
      mode: 'direct_launch',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to prepare reminder' },
      { status: 500 }
    );
  }
}
