import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getStoreRankings, buildRankingsCsv } from '@/lib/data/store-ranking-service';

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

export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category') || 'all';
    const sort = searchParams.get('sort') || 'rank';
    const search = searchParams.get('search') || '';

    const result = await getStoreRankings({ category, sort, search });
    const csv = buildRankingsCsv(result.rankings);
    const dateStamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="sellerhub-store-rankings-${dateStamp}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('[GET /api/admin/stores/export/csv] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to export store rankings CSV' },
      { status: 500 }
    );
  }
}
