import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';
import { computePlanBillingPricing } from '@/lib/data/kyc-service';
import { listPlatformSubscriptionPaymentGateways } from '@/lib/data/payment-gateways-service';
import {
  createSubscriptionPaymentOrder,
  getSubscriptionPaymentOrder,
  verifySubscriptionPaymentOrder,
} from '@/lib/data/subscription-payment-service';

export const dynamic = 'force-dynamic';

function resolveSellerStoreScope(request: NextRequest, body?: Record<string, any>): string {
  const authStoreId = resolveAuthenticatedSellerStoreId({
    headers: request.headers,
    cookies: request.cookies,
  });
  const requested = extractStoreIdFromRequest(request, body);
  if (requested && requested !== 'store_artisan_01') {
    return normalizeTenantStoreId(requested);
  }
  if (authStoreId) {
    return normalizeTenantStoreId(authStoreId);
  }
  return 'artisancrafts';
}

export async function GET(request: NextRequest) {
  try {
    await ensureHydratedFromSupabase(false).catch(() => {});
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get('orderId');
    const planId = searchParams.get('planId') || 'PRO_MERCHANT';
    const billingCycle = searchParams.get('billingCycle') || 'MONTHLY';

    if (orderId) {
      const order = await getSubscriptionPaymentOrder(orderId);
      if (!order) {
        return NextResponse.json(
          { success: false, error: `Subscription order '${orderId}' not found.` },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, order });
    }

    const [pricing, gateways] = await Promise.all([
      Promise.resolve(computePlanBillingPricing(planId, billingCycle)),
      listPlatformSubscriptionPaymentGateways().catch(() => []),
    ]);

    return NextResponse.json({
      success: true,
      pricing,
      paymentGateways: gateways,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to compute subscription checkout quote' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureHydratedFromSupabase(false).catch(() => {});
    const body = await request.json().catch(() => ({}));
    const action = String(body?.action || 'create_order').toLowerCase();

    if (action === 'verify') {
      const orderId = String(body?.orderId || body?.paymentOrderId || '').trim();
      if (!orderId) {
        return NextResponse.json(
          { success: false, error: 'orderId is required for verification.' },
          { status: 400 }
        );
      }
      const result = await verifySubscriptionPaymentOrder({
        orderId,
        utrReference: body?.utrReference ? String(body.utrReference) : undefined,
        razorpayPaymentId: body?.razorpayPaymentId ? String(body.razorpayPaymentId) : undefined,
        razorpaySignature: body?.razorpaySignature ? String(body.razorpaySignature) : undefined,
      });
      return NextResponse.json(
        {
          success: result.verified,
          ...result,
        },
        { status: result.verified ? 200 : 402 }
      );
    }

    const storeId = resolveSellerStoreScope(request, body);
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || request.headers.get('host');
    const origin =
      request.headers.get('origin') ||
      (forwardedProto && forwardedHost ? `${forwardedProto}://${forwardedHost}` : '') ||
      (() => {
        try {
          return new URL(request.url).origin;
        } catch {
          return '';
        }
      })();

    const created = await createSubscriptionPaymentOrder({
      storeId,
      planId: String(body?.planId || 'PRO_MERCHANT'),
      billingCycle: body?.billingCycle ? String(body.billingCycle) : undefined,
      durationMonths:
        typeof body?.durationMonths === 'number' ? body.durationMonths : undefined,
      gatewayId: String(body?.paymentGatewayId || body?.gatewayId || ''),
      kind: body?.kind === 'RENEW' ? 'RENEW' : 'UPGRADE',
      idempotencyKey: body?.idempotencyKey ? String(body.idempotencyKey) : undefined,
      returnUrl: body?.returnUrl ? String(body.returnUrl) : undefined,
      origin,
    });

    return NextResponse.json({
      success: true,
      ...created,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        failureCode: err?.failureCode || err?.code || 'CHECKOUT_INIT_FAILED',
        actionHint: err?.actionHint || 'Check SuperAdmin Payment Gateway credentials or choose another active gateway.',
        error: err?.message || 'Unable to initiate subscription payment checkout.',
      },
      { status: err?.statusCode || 400 }
    );
  }
}
