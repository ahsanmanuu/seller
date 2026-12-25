import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId, resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  addCustomLogisticsAggregator,
  calculateLiveShippingQuotes,
  configureLogisticsAggregator,
  deleteLogisticsAggregator,
  getLogisticsAggregatorHub,
  pullAggregatorEnvIntoStore,
  restoreDefaultLogisticsAggregators,
  testAggregatorConnection,
  updateLogisticsAggregatorMeta,
  updateLogisticsRouting,
} from '@/lib/data/logistics-aggregators-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  return resolveSellerTargetStoreId(request, body, 'artisancrafts');
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const hub = await getLogisticsAggregatorHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/logistics/aggregators] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load logistics aggregators' },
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
      const aggregator = await configureLogisticsAggregator(storeId, {
        aggregatorId: String(body.aggregatorId || ''),
        enabled: body.enabled,
        protocol: body.protocol,
        environment: body.environment,
        priorityRank: body.priorityRank !== undefined ? Number(body.priorityRank) : undefined,
        apiBaseUrl: body.apiBaseUrl,
        sandboxBaseUrl: body.sandboxBaseUrl,
        productionBaseUrl: body.productionBaseUrl,
        mcpEndpoint: body.mcpEndpoint,
        webhookUrl: body.webhookUrl,
        accountEmail: body.accountEmail,
        apiKey: body.apiKey,
        apiSecret: body.apiSecret,
        credentials: body.credentials && typeof body.credentials === 'object' ? body.credentials : undefined,
      });
      const hub = await getLogisticsAggregatorHub(storeId);
      return NextResponse.json({ success: true, aggregator, ...hub });
    }

    if (action === 'add_custom') {
      const aggregator = await addCustomLogisticsAggregator(storeId, {
        id: body.id,
        name: String(body.name || ''),
        shortCode: body.shortCode,
        category: body.category,
        protocol: body.protocol,
        environment: body.environment,
        avgSlaDays: body.avgSlaDays !== undefined ? Number(body.avgSlaDays) : undefined,
        rtoRatePercent: body.rtoRatePercent !== undefined ? Number(body.rtoRatePercent) : undefined,
        baseRateInr: body.baseRateInr !== undefined ? Number(body.baseRateInr) : undefined,
        serviceablePincodesLabel: body.serviceablePincodesLabel,
        sandboxBaseUrl: body.sandboxBaseUrl,
        productionBaseUrl: body.productionBaseUrl,
        apiBaseUrl: body.apiBaseUrl,
        mcpEndpoint: body.mcpEndpoint,
        webhookUrl: body.webhookUrl,
        homeUrl: body.homeUrl,
        signupUrl: body.signupUrl,
        docsUrl: body.docsUrl,
        enabled: body.enabled,
        accountEmail: body.accountEmail,
        apiKey: body.apiKey,
        apiSecret: body.apiSecret,
        credentials: body.credentials && typeof body.credentials === 'object' ? body.credentials : undefined,
      });
      const hub = await getLogisticsAggregatorHub(storeId);
      return NextResponse.json({ success: true, aggregator, ...hub });
    }

    if (action === 'update') {
      const aggregator = await updateLogisticsAggregatorMeta(storeId, {
        aggregatorId: String(body.aggregatorId || ''),
        name: body.name,
        shortCode: body.shortCode,
        category: body.category,
        protocol: body.protocol,
        environment: body.environment,
        priorityRank: body.priorityRank !== undefined ? Number(body.priorityRank) : undefined,
        avgSlaDays: body.avgSlaDays !== undefined ? Number(body.avgSlaDays) : undefined,
        rtoRatePercent: body.rtoRatePercent !== undefined ? Number(body.rtoRatePercent) : undefined,
        baseRateInr: body.baseRateInr !== undefined ? Number(body.baseRateInr) : undefined,
        serviceablePincodesLabel: body.serviceablePincodesLabel,
        apiBaseUrl: body.apiBaseUrl,
        sandboxBaseUrl: body.sandboxBaseUrl,
        productionBaseUrl: body.productionBaseUrl,
        mcpEndpoint: body.mcpEndpoint,
        webhookUrl: body.webhookUrl,
        homeUrl: body.homeUrl,
        signupUrl: body.signupUrl,
        docsUrl: body.docsUrl,
        enabled: body.enabled,
        accountEmail: body.accountEmail,
        apiKey: body.apiKey,
        apiSecret: body.apiSecret,
        credentials: body.credentials && typeof body.credentials === 'object' ? body.credentials : undefined,
      });
      const hub = await getLogisticsAggregatorHub(storeId);
      return NextResponse.json({ success: true, aggregator, ...hub });
    }

    if (action === 'delete') {
      const removed = await deleteLogisticsAggregator(storeId, String(body.aggregatorId || ''));
      const hub = await getLogisticsAggregatorHub(storeId);
      return NextResponse.json({ success: true, deletedId: removed.deletedId, ...hub });
    }

    if (action === 'restore_defaults') {
      const hub = await restoreDefaultLogisticsAggregators(storeId);
      return NextResponse.json({ success: true, ...hub });
    }

    if (action === 'pull_env') {
      const aggregator = await pullAggregatorEnvIntoStore(storeId, String(body.aggregatorId || ''));
      const hub = await getLogisticsAggregatorHub(storeId);
      return NextResponse.json({ success: true, aggregator, ...hub });
    }

    if (action === 'toggle') {
      const aggregator = await configureLogisticsAggregator(storeId, {
        aggregatorId: String(body.aggregatorId || ''),
        enabled: Boolean(body.enabled),
      });
      const hub = await getLogisticsAggregatorHub(storeId);
      return NextResponse.json({ success: true, aggregator, ...hub });
    }

    if (action === 'test_connection') {
      const aggregator = await testAggregatorConnection(storeId, String(body.aggregatorId || ''));
      const hub = await getLogisticsAggregatorHub(storeId);
      return NextResponse.json({ success: true, aggregator, ...hub });
    }

    if (action === 'update_routing') {
      await updateLogisticsRouting(storeId, body.routing || body);
      const hub = await getLogisticsAggregatorHub(storeId);
      return NextResponse.json({ success: true, ...hub });
    }

    if (action === 'rate_quote') {
      const quotes = await calculateLiveShippingQuotes(storeId, {
        originPincode: String(body.originPincode || '110001'),
        destPincode: String(body.destPincode || '400001'),
        weightGrams: Number(body.weightGrams || 500),
        cod: Boolean(body.cod),
      });
      return NextResponse.json({ success: true, quotes });
    }

    return NextResponse.json({ success: false, error: 'Unsupported logistics action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/logistics/aggregators] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Logistics operation failed' },
      { status: 400 }
    );
  }
}
