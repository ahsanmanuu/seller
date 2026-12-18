import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import {
  getLeadGenerationHub,
  listAllLeadOverviews,
  syncLeadSettingsToPublishedStores,
} from '@/lib/data/lead-generation-service';

export const dynamic = 'force-dynamic';

const adminGate = requireAdminApiGate;

// GET /api/admin/leads — all stores' lead overviews (counts only, no PII); ?storeId= returns one full hub.
// POST { action:'sync_published', storeId }
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const storeId = request.nextUrl.searchParams.get('storeId') || '';
    if (storeId) {
      const hub = await getLeadGenerationHub(storeId);
      return NextResponse.json({ success: true, ...hub });
    }
    const stores = listAllLeadOverviews();
    return NextResponse.json({
      success: true,
      stores,
      totals: {
        storeCount: stores.length,
        totalLeads: stores.reduce((n, s) => n + s.totalLeads, 0),
        hotLeadsCount: stores.reduce((n, s) => n + s.hotLeadsCount, 0),
        convertedCount: stores.reduce((n, s) => n + s.convertedCount, 0),
        overdueRemindersCount: stores.reduce((n, s) => n + s.overdueRemindersCount, 0),
        pipelineValueInr: stores.reduce((n, s) => n + s.pipelineValueInr, 0),
      },
    });
  } catch (err: any) {
    console.error('[GET /api/admin/leads] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load lead overview' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = String(body.storeId || '').trim();
    if (!storeId) return NextResponse.json({ success: false, error: 'storeId is required' }, { status: 400 });
    if (String(body.action || '').trim() === 'sync_published') {
      const syncedSlugs = await syncLeadSettingsToPublishedStores(storeId);
      return NextResponse.json({ success: true, syncedSlugs });
    }
    return NextResponse.json({ success: false, error: 'Unsupported admin leads action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/admin/leads] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Admin leads operation failed' }, { status: 400 });
  }
}
