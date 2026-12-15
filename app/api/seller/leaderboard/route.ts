import { NextRequest, NextResponse } from 'next/server';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import { getSellerLeaderboardHub } from '@/lib/data/seller-leaderboard-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveSellerTargetStoreId(request, undefined, 'artisancrafts');
    const hub = await getSellerLeaderboardHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/leaderboard] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load seller leaderboard' }, { status: 500 });
  }
}

// POST {action:'refresh'} — recompute now (rankings are always computed live) and record today's snapshot.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveSellerTargetStoreId(request, body, 'artisancrafts');
    const hub = await getSellerLeaderboardHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[POST /api/seller/leaderboard] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to refresh leaderboard' }, { status: 500 });
  }
}
