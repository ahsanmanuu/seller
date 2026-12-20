import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  calculateLiveShippingQuotes,
  configureLogisticsAggregator,
  getLogisticsAggregatorHub,
  testAggregatorConnection,
  updateLogisticsRouting,
} from '@/lib/data/logistics-aggregators-service';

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
        priorityRank: body.priorityRank !== undefined ? Number(body.priorityRank) : undefined,
        apiBaseUrl: body.apiBaseUrl,
        mcpEndpoint: body.mcpEndpoint,
        webhookUrl: body.webhookUrl,
        accountEmail: body.accountEmail,
        apiKey: body.apiKey,
        apiSecret: body.apiSecret,
      });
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
