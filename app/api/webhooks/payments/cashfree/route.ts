import { NextRequest, NextResponse } from 'next/server';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';
import { handleCashfreeSubscriptionWebhook } from '@/lib/data/subscription-payment-service';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    await ensureHydratedFromSupabase(true).catch(() => {});
    const rawBody = await request.text();
    const signature = request.headers.get('x-webhook-signature') || '';
    const timestamp = request.headers.get('x-webhook-timestamp') || '';

    const result = await handleCashfreeSubscriptionWebhook({
      rawBody,
      signature,
      timestamp,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err: any) {
    const msg = err?.message || 'Webhook signature verification failed';
    const isAuthErr = /signature|secret|missing/i.test(msg);
    return NextResponse.json(
      { ok: false, error: msg },
      { status: isAuthErr ? 401 : 400 }
    );
  }
}
