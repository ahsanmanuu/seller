import { NextRequest, NextResponse } from 'next/server';
import {
  configurePaymentGateway,
  addPaymentGateway,
  deletePaymentGateway,
  getAdminPaymentGatewaysOverview,
  getPaymentGatewaysHub,
  PLATFORM_ADMIN_GATEWAYS_SCOPE,
  syncPaymentGatewaysToSellerPublishedStores,
  testPaymentGatewayConnection,
  updateCheckoutPaymentPreferences,
} from '@/lib/data/payment-gateways-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

function resolveAdminGatewayScope(raw?: string | null): string {
  const clean = String(raw || '').trim();
  if (!clean || clean === PLATFORM_ADMIN_GATEWAYS_SCOPE || clean.toLowerCase() === 'platform') {
    return PLATFORM_ADMIN_GATEWAYS_SCOPE;
  }
  return normalizeTenantStoreId(clean);
}

export async function GET(request: NextRequest) {
  try {
    const rawStoreId = request.nextUrl.searchParams.get('storeId');
    const overview = await getAdminPaymentGatewaysOverview(rawStoreId || PLATFORM_ADMIN_GATEWAYS_SCOPE);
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
    const storeId = resolveAdminGatewayScope(body.storeId);
    const action = String(body.action || 'configure').trim();

    let testResult: any = undefined;
    if (action === 'test_connection') {
      const tested = await testPaymentGatewayConnection(storeId, String(body.gatewayId || ''));
      testResult = tested.testResult;
    } else if (action === 'update_checkout_prefs') {
      await updateCheckoutPaymentPreferences(storeId, body.preferences || body);
    } else if (action === 'sync_published') {
      await syncPaymentGatewaysToSellerPublishedStores(storeId);
    } else if (action === 'add_gateway') {
      await addPaymentGateway(storeId, {
        gatewayId: String(body.gatewayId || body.name || ''),
        name: String(body.name || body.gatewayId || ''),
        shortCode: body.shortCode,
        protocol: body.protocol,
        mode: body.mode,
        enabled: body.enabled,
        appId: body.appId,
        merchantKey: body.merchantKey,
        merchantSecret: body.merchantSecret,
        webhookSecret: body.webhookSecret,
        saltIndex: body.saltIndex,
        website: body.website,
        payeeName: body.payeeName,
        upiVpa: body.upiVpa,
        mcpEndpoint: body.mcpEndpoint,
        webhookUrl: body.webhookUrl,
        supportsUpi: body.supportsUpi,
        supportsCards: body.supportsCards,
        supportsNetbanking: body.supportsNetbanking,
        supportsWallets: body.supportsWallets,
        homeUrl: body.homeUrl,
        signupUrl: body.signupUrl,
        docsUrl: body.docsUrl,
        apiBaseUrl: body.apiBaseUrl,
        feeSummary: body.feeSummary,
        isFreeSetup: body.isFreeSetup,
        upsert: Boolean(body.upsert),
      });
    } else {
      await configurePaymentGateway(storeId, {
        gatewayId: String(body.gatewayId || ''),
        name: body.name,
        shortCode: body.shortCode,
        feeSummary: body.feeSummary,
        enabled: body.enabled,
        protocol: body.protocol,
        mode: body.mode,
        appId: body.appId,
        merchantKey: body.merchantKey,
        merchantSecret: body.merchantSecret,
        webhookSecret: body.webhookSecret,
        saltIndex: body.saltIndex,
        website: body.website,
        payeeName: body.payeeName,
        upiVpa: body.upiVpa,
        mcpEndpoint: body.mcpEndpoint,
        webhookUrl: body.webhookUrl,
        apiBaseUrl: body.apiBaseUrl,
        supportsUpi: body.supportsUpi,
        supportsCards: body.supportsCards,
        supportsNetbanking: body.supportsNetbanking,
        supportsWallets: body.supportsWallets,
      });
    }

    const syncedSlugs = await syncPaymentGatewaysToSellerPublishedStores(storeId);
    const hub = await getPaymentGatewaysHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, testResult, ...hub });
  } catch (err: any) {
    const status = err?.code === 'GATEWAY_ALREADY_EXISTS' ? 409 : 400;
    return NextResponse.json(
      {
        success: false,
        code: err?.code || undefined,
        existingGatewayId: err?.existingGatewayId || undefined,
        error: err?.message || 'Admin payment gateways update failed',
      },
      { status }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveAdminGatewayScope(
      body.storeId || request.nextUrl.searchParams.get('storeId')
    );
    const gatewayId = String(
      body.gatewayId || request.nextUrl.searchParams.get('gatewayId') || ''
    ).trim();
    if (!gatewayId) {
      return NextResponse.json({ success: false, error: 'gatewayId is required' }, { status: 400 });
    }
    const result = await deletePaymentGateway(storeId, gatewayId);
    const hub = await getPaymentGatewaysHub(storeId);
    return NextResponse.json({ success: true, ...result, ...hub });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin payment gateway delete failed' },
      { status: 400 }
    );
  }
}
