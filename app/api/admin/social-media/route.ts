import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  getSocialMediaHub,
  listAllSocialMediaOverviews,
  processDueScheduledSocialPosts,
  syncSocialMediaToSellerPublishedStores,
} from '@/lib/data/social-media-service';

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

// GET /api/admin/social-media — all stores' social overviews; ?storeId= returns one full hub.
// POST { action:'sync_published'|'process_scheduled', storeId }
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const storeId = request.nextUrl.searchParams.get('storeId') || '';
    if (storeId) {
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...hub });
    }
    const stores = listAllSocialMediaOverviews();
    return NextResponse.json({
      success: true,
      stores,
      totals: {
        storeCount: stores.length,
        totalPosts: stores.reduce((n, s) => n + s.totalPosts, 0),
        unreadMessagesCount: stores.reduce((n, s) => n + s.unreadMessagesCount, 0),
        totalLikes: stores.reduce((n, s) => n + s.totalLikes, 0),
      },
    });
  } catch (err: any) {
    console.error('[GET /api/admin/social-media] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load social media overview' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = String(body.storeId || '').trim();
    if (!storeId) return NextResponse.json({ success: false, error: 'storeId is required' }, { status: 400 });
    const action = String(body.action || '').trim();
    if (action === 'sync_published') {
      const syncedSlugs = await syncSocialMediaToSellerPublishedStores(storeId);
      return NextResponse.json({ success: true, syncedSlugs });
    }
    if (action === 'process_scheduled') {
      const publishedCount = await processDueScheduledSocialPosts(storeId);
      return NextResponse.json({ success: true, publishedCount });
    }
    return NextResponse.json({ success: false, error: 'Unsupported admin social-media action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/admin/social-media] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Admin social-media operation failed' }, { status: 400 });
  }
}
