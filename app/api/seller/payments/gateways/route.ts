import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest } from '@/lib/security/tenant';
import {
  addPaymentGateway,
  configurePaymentGateway,
  deletePaymentGateway,
  getPaymentGatewaysHub,
  isPlatformAdminGatewayScope,
  resolveSellerStoreGatewayScope,
  syncPaymentGatewaysToSellerPublishedStores,
  testPaymentGatewayConnection,
  updateCheckoutPaymentPreferences,
} from '@/lib/data/payment-gateways-service';

export const dynamic = 'force-dynamic';

function assertNotPlatformAdminScope(rawScope?: string | null): void {
  if (rawScope && isPlatformAdminGatewayScope(rawScope)) {
    const err = new Error(
      'Platform subscription gateways (SuperAdmin -> Seller) cannot be accessed or modified via Seller storefront gateway endpoints.'
    ) as Error & { code?: string };
    err.code = 'PIPELINE_ISOLATION_VIOLATION';
    throw err;
  }
}

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const rawQueryOrBody = String(body?.storeId || request.nextUrl.searchParams.get('storeId') || '').trim();
  assertNotPlatformAdminScope(rawQueryOrBody);

  const explicit = extractStoreIdFromRequest(request, body);
  if (explicit && explicit !== 'store_artisan_01') {
    assertNotPlatformAdminScope(explicit);
    return resolveSellerStoreGatewayScope(explicit);
  }
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) {
    return resolveSellerStoreGatewayScope(cookieStore);
  }
  return resolveSellerStoreGatewayScope(explicit, 'artisancrafts');
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const hub = await getPaymentGatewaysHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    const status = err?.code === 'PIPELINE_ISOLATION_VIOLATION' ? 403 : 500;
    console.error('[GET /api/seller/payments/gateways] Error:', err);
    return NextResponse.json(
      { success: false, code: err?.code, error: err?.message || 'Failed to load payment gateways' },
      { status }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || '').trim();

    if (action === 'add_gateway') {
      const res = await addPaymentGateway(storeId, {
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
        apiBaseUrl: body.apiBaseUrl,
        feeSummary: body.feeSummary,
        supportsUpi: body.supportsUpi,
        supportsCards: body.supportsCards,
        supportsNetbanking: body.supportsNetbanking,
        supportsWallets: body.supportsWallets,
        upsert: Boolean(body.upsert),
      });
      const hub = await getPaymentGatewaysHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'configure') {
      const res = await configurePaymentGateway(storeId, {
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
    const status =
      err?.code === 'PIPELINE_ISOLATION_VIOLATION' ? 403 : err?.code === 'GATEWAY_ALREADY_EXISTS' ? 409 : 400;
    console.error('[POST /api/seller/payments/gateways] Error:', err);
    return NextResponse.json(
      {
        success: false,
        code: err?.code,
        existingGatewayId: err?.existingGatewayId,
        error: err?.message || 'Payment gateway operation failed',
      },
      { status }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const gatewayId = String(body.gatewayId || request.nextUrl.searchParams.get('gatewayId') || '').trim();
    if (!gatewayId) {
      return NextResponse.json({ success: false, error: 'gatewayId is required' }, { status: 400 });
    }
    const res = await deletePaymentGateway(storeId, gatewayId);
    const hub = await getPaymentGatewaysHub(storeId);
    return NextResponse.json({ success: true, ...res, ...hub });
  } catch (err: any) {
    const status = err?.code === 'PIPELINE_ISOLATION_VIOLATION' ? 403 : 400;
    return NextResponse.json({ success: false, code: err?.code, error: err?.message || 'Delete failed' }, { status });
  }
}
