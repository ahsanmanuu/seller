import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { emitRealtimeEvent } from '@/lib/realtime/event-bus';

export const dynamic = 'force-dynamic';

const ALLOWED_EVENTS = new Set([
  'page_view',
  'product_view',
  'add_to_cart',
  'wishlist_add',
  'checkout_start',
  'order_placed',
  'search',
]);

function detectDevice(ua: string): 'mobile' | 'tablet' | 'desktop' {
  const s = ua.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(s)) return 'tablet';
  if (/mobi|android|iphone|ipod|blackberry|opera mini/.test(s)) return 'mobile';
  return 'desktop';
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || body.store || ''), '');
    if (!storeId) {
      return NextResponse.json({ success: false, error: 'storeId is required' }, { status: 400 });
    }
    const rawType = String(body.eventType || 'page_view').trim().toLowerCase();
    const eventType = ALLOWED_EVENTS.has(rawType) ? rawType : 'page_view';
    const pagePath = String(body.path || '/').slice(0, 240);
    const referrer = body.referrer ? String(body.referrer).slice(0, 320) : null;
    const productId = body.productId ? String(body.productId).slice(0, 120) : null;
    const ua = request.headers.get('user-agent') || '';
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'anon';
    const visitorHash = crypto
      .createHash('sha256')
      .update(`${storeId}:${ip}:${ua.slice(0, 80)}`)
      .digest('hex')
      .slice(0, 20);
    const deviceType = detectDevice(ua);

    if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
      try {
        await supabaseAdmin.from('store_analytics_events').insert({
          store_id: storeId,
          event_type: eventType,
          path: pagePath,
          referrer,
          visitor_hash: visitorHash,
          device_type: deviceType,
          city: body.city ? String(body.city).slice(0, 80) : null,
          state: body.state ? String(body.state).slice(0, 80) : null,
          product_id: productId,
          metadata: body.metadata && typeof body.metadata === 'object' ? body.metadata : {},
        });
      } catch {
        // Non-fatal before migration 036 is executed
      }
    }

    emitRealtimeEvent({
      table: 'store_analytics_events',
      eventType: 'INSERT',
      storeId,
      recordId: visitorHash,
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Track failed' }, { status: 400 });
  }
}
