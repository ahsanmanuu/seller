import { NextRequest, NextResponse } from 'next/server';
import {
  createTestimonial,
  getPublicTestimonials,
  toPublicTestimonialDTO,
} from '@/lib/data/testimonials-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import { registerRealtimeCacheInvalidator } from '@/lib/realtime/event-bus';

export const dynamic = 'force-dynamic';

const TESTIMONIALS_CACHE_TTL_MS = 30_000;
const testimonialsCache = new Map<string, { at: number; payload: Record<string, unknown> }>();
registerRealtimeCacheInvalidator(() => {
  testimonialsCache.clear();
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawScope = String(searchParams.get('scope') || '').toLowerCase();
    const storeId = searchParams.get('storeId') || searchParams.get('store') || '';
    const limit = Number(searchParams.get('limit') || 12);

    const scope: 'platform' | 'store' =
      rawScope === 'store' || (rawScope !== 'platform' && rawScope !== 'landing' && Boolean(storeId))
        ? 'store'
        : 'platform';
    const resolvedStoreId = scope === 'store' ? normalizeTenantStoreId(storeId || 'artisancrafts') : 'platform';
    const resolvedLimit = Number.isFinite(limit) ? limit : 12;
    const cacheKey = `${scope}|${resolvedStoreId}|${resolvedLimit}`;

    if (!process.env.VITEST) {
      const hit = testimonialsCache.get(cacheKey);
      if (hit && Date.now() - hit.at < TESTIMONIALS_CACHE_TTL_MS) {
        return NextResponse.json(hit.payload, {
          status: 200,
          headers: { 'Cache-Control': 'public, max-age=15, stale-while-revalidate=120' },
        });
      }
    }

    const data = await getPublicTestimonials({
      scope,
      storeId: resolvedStoreId,
      limit: resolvedLimit,
    });

    const payload = { success: true, ...data };
    if (!process.env.VITEST) {
      if (testimonialsCache.size > 50) testimonialsCache.clear();
      testimonialsCache.set(cacheKey, { at: Date.now(), payload });
    }

    return NextResponse.json(payload, {
      status: 200,
      headers: { 'Cache-Control': 'public, max-age=15, stale-while-revalidate=120' },
    });
  } catch (err: any) {
    console.error('[GET /api/public/testimonials] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load testimonials' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawType = String(body.authorType || 'BUYER').toUpperCase();
    const authorType = rawType === 'SELLER' ? 'SELLER' : 'BUYER';
    const rating = Number(body.rating || 5);
    const statement = String(body.statement || body.comment || body.quote || '').trim();
    const authorName = String(body.authorName || body.name || '').trim();

    if (!authorName) {
      return NextResponse.json({ success: false, error: 'Please enter your name.' }, { status: 400 });
    }
    if (statement.length < 8) {
      return NextResponse.json({ success: false, error: 'Statement must be at least 8 characters.' }, { status: 400 });
    }

    const storeId =
      authorType === 'SELLER'
        ? (body.storeId ? normalizeTenantStoreId(String(body.storeId)) : 'platform')
        : normalizeTenantStoreId(String(body.storeId || body.store || 'artisancrafts'));

    const created = await createTestimonial({
      storeId,
      storeName: body.storeName,
      authorType,
      authorName,
      authorEmail: body.authorEmail || body.email,
      authorPhone: body.authorPhone || body.phone,
      authorLocation: body.authorLocation || body.location || body.city,
      authorRole: body.authorRole || body.role,
      authorAvatarUrl: body.authorAvatarUrl || body.avatarUrl || body.photoUrl,
      productId: body.productId,
      productTitle: body.productTitle,
      orderNumber: body.orderNumber,
      rating,
      title: body.title,
      statement,
      verified: Boolean(body.orderNumber || body.verified),
      // Positive/neutral go live immediately for realtime showcase; negative held for quick moderation
      status: rating >= 3 ? 'PUBLISHED' : 'PENDING',
      featuredLanding: authorType === 'SELLER' && rating >= 4,
      featuredStorefront: authorType === 'BUYER' && rating >= 4,
      source: String(body.source || (authorType === 'SELLER' ? 'LANDING_SELLER' : 'STOREFRONT_BUYER')),
    });

    testimonialsCache.clear();
    return NextResponse.json(
      { success: true, testimonial: toPublicTestimonialDTO(created) },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('[POST /api/public/testimonials] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to submit testimonial' },
      { status: 400 }
    );
  }
}
