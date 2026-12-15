import { NextRequest, NextResponse } from 'next/server';
import {
  configurePaymentGateway,
  getAdminPaymentGatewaysOverview,
  getPaymentGatewaysHub,
  syncPaymentGatewaysToSellerPublishedStores,
  testPaymentGatewayConnection,
  updateCheckoutPaymentPreferences,
} from '@/lib/data/payment-gateways-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = request.nextUrl.searchParams.get('storeId');
    if (storeId) {
      const hub = await getPaymentGatewaysHub(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...hub });
    }
    const overview = await getAdminPaymentGatewaysOverview();
    return NextResponse.json({ success: true, ...overview });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin payment gateways fetch failed' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || 'artisancrafts'));
    const action = String(body.action || 'configure').trim();

    if (action === 'test_connection') {
      await testPaymentGatewayConnection(storeId, String(body.gatewayId || ''));
    } else if (action === 'update_checkout_prefs') {
      await updateCheckoutPaymentPreferences(storeId, body.preferences || body);
    } else if (action === 'sync_published') {
      await syncPaymentGatewaysToSellerPublishedStores(storeId);
    } else {
      await configurePaymentGateway(storeId, {
        gatewayId: String(body.gatewayId || ''),
        enabled: body.enabled,
        protocol: body.protocol,
        mode: body.mode,
        merchantKey: body.merchantKey,
        merchantSecret: body.merchantSecret,
        upiVpa: body.upiVpa,
        mcpEndpoint: body.mcpEndpoint,
        webhookUrl: body.webhookUrl,
      });
    }

    const syncedSlugs = await syncPaymentGatewaysToSellerPublishedStores(storeId);
    const hub = await getPaymentGatewaysHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, ...hub });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin payment gateways update failed' },
      { status: 400 }
    );
  }
}
