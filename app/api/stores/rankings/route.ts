import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getStoreRankings, toggleStoreLike } from '@/lib/data/store-ranking-service';
import { isTenantMatch } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

const ALLOWED_SORTS = new Set(['rank', 'sales', 'rating', 'orders', 'likes', 'popularity']);

// Lightweight in-memory throttle per IP (single-instance parity with other public endpoints).
const hits = new Map<string, number[]>();
function rateLimited(key: string, limit: number): boolean {
  const now = Date.now();
  const windowStart = now - 60000;
  const list = (hits.get(key) || []).filter((t) => t > windowStart);
  list.push(now);
  hits.set(key, list);
  return list.length > limit;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawSort = (searchParams.get('sort') || 'rank').toLowerCase();
    const result = await getStoreRankings({
      category: (searchParams.get('category') || 'all').slice(0, 100),
      sort: ALLOWED_SORTS.has(rawSort) ? rawSort : 'rank',
      search: (searchParams.get('search') || '').slice(0, 200),
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error('[GET /api/stores/rankings] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load store rankings' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeSlug = String(body.storeSlug || body.slug || body.storeId || '').trim().slice(0, 200);
    if (!storeSlug) {
      return NextResponse.json(
        { success: false, error: 'storeSlug is required' },
        { status: 400 }
      );
    }
    const action = String(body.action || 'like').trim().toLowerCase();
    if (action !== 'like' && action !== 'unlike') {
      return NextResponse.json(
        { success: false, error: "action must be 'like' or 'unlike'" },
        { status: 400 }
      );
    }

    // Only stores that exist on the leaderboard can receive votes.
    const before = await getStoreRankings();
    const exists = before.rankings.some((s) => isTenantMatch(s.slug, storeSlug) || isTenantMatch(s.id, storeSlug));
    if (!exists) {
      return NextResponse.json({ success: false, error: 'Store not found on leaderboard.' }, { status: 404 });
    }

    const ip = String(request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
    if (rateLimited(`vote:${ip}`, 30)) {
      return NextResponse.json({ success: false, error: 'Too many votes. Please try again shortly.' }, { status: 429 });
    }

    // One counted vote per voter (hashed IP+UA+store): repeat clicks are ignored, switching flips.
    const voterKey = crypto
      .createHash('sha256')
      .update(`${ip}|${String(request.headers.get('user-agent') || '')}|${storeSlug.toLowerCase()}`)
      .digest('hex')
      .slice(0, 32);

    const delta: 1 | -1 = action === 'unlike' ? -1 : 1;
    const likeResult = toggleStoreLike(storeSlug, delta, voterKey);
    const updated = await getStoreRankings();

    return NextResponse.json({
      success: true,
      likedStore: likeResult,
      ...updated,
    });
  } catch (error) {
    console.error('[POST /api/stores/rankings] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update store vote' },
      { status: 500 }
    );
  }
}
