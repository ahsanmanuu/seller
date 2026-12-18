import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  configurePaymentGateway,
  getPaymentGatewaysHub,
  syncPaymentGatewaysToSellerPublishedStores,
  testPaymentGatewayConnection,
  updateCheckoutPaymentPreferences,
} from '@/lib/data/payment-gateways-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const explicit = extractStoreIdFromRequest(request, body);
  if (explicit && explicit !== 'store_artisan_01') {
    return explicit;
  }
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) {
    return normalizeTenantStoreId(cookieStore);
  }
  return explicit || 'artisancrafts';
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const hub = await getPaymentGatewaysHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/payments/gateways] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load payment gateways' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || '').trim();

    if (action === 'configure') {
      const res = await configurePaymentGateway(storeId, {
        gatewayId: String(body.gatewayId || ''),
        enabled: body.enabled,
        protocol: body.protocol,
        mode: body.mode,
        appId: body.appId,
        merchantKey: body.merchantKey,
        merchantSecret: body.merchantSecret,
        upiVpa: body.upiVpa,
        mcpEndpoint: body.mcpEndpoint,
        webhookUrl: body.webhookUrl,
      });
      const hub = await getPaymentGatewaysHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'toggle') {
      const res = await configurePaymentGateway(storeId, {
        gatewayId: String(body.gatewayId || ''),
        enabled: Boolean(body.enabled),
      });
      const hub = await getPaymentGatewaysHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'test_connection') {
      const res = await testPaymentGatewayConnection(storeId, String(body.gatewayId || ''));
      const hub = await getPaymentGatewaysHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncPaymentGatewaysToSellerPublishedStores(storeId);
      const hub = await getPaymentGatewaysHub(storeId);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    if (action === 'update_checkout_prefs') {
      const res = await updateCheckoutPaymentPreferences(storeId, body.preferences || body);
      const hub = await getPaymentGatewaysHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    return NextResponse.json({ success: false, error: 'Unsupported payment gateway action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/payments/gateways] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Payment gateway operation failed' },
      { status: 400 }
    );
  }
}
