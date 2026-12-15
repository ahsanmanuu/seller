import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  getLeadGenerationHub,
  listAllLeadOverviews,
  syncLeadSettingsToPublishedStores,
} from '@/lib/data/lead-generation-service';

export const dynamic = 'force-dynamic';

function adminGate(request: NextRequest): NextResponse | null {
  const configured = String(process.env.ADMIN_API_TOKEN || '').trim();
  if (!configured) {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { success: false, error: 'Admin API is disabled until ADMIN_API_TOKEN is configured', code: 'ADMIN_NOT_CONFIGURED' },
        { status: 503 }
      );
    }
    return null;
  }
  const headerToken = String(request.headers.get('x-admin-token') || '').trim();
  const authHeader = String(request.headers.get('authorization') || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const provided = headerToken || bearerToken;
  const a = Buffer.from(configured);
  const b = Buffer.from(provided);
  if (!provided || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json(
      { success: false, error: 'Admin authentication required', code: 'ADMIN_UNAUTHORIZED' },
      { status: 401 }
    );
  }
  return null;
}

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
