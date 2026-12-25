import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  computeTestimonialSummary,
  createTestimonial,
  deleteTestimonial,
  listTestimonials,
  syncPublishedStoreTestimonials,
  testimonialsToCsv,
  updateTestimonial,
} from '@/lib/data/testimonials-service';

export const dynamic = 'force-dynamic';

function resolveSellerStore(request: NextRequest, body?: any): string {
  const explicit = extractStoreIdFromRequest(request, body);
  if (explicit && explicit !== 'store_artisan_01') return normalizeTenantStoreId(explicit);
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) return normalizeTenantStoreId(cookieStore);
  return explicit || 'artisancrafts';
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveSellerStore(request);
    const { searchParams } = new URL(request.url);
    const authorType = (searchParams.get('authorType') || 'ALL').toUpperCase() as any;
    const sentiment = (searchParams.get('sentiment') || 'ALL').toUpperCase() as any;
    const status = (searchParams.get('status') || 'ALL').toUpperCase() as any;
    const search = searchParams.get('search') || '';
    const sort = (searchParams.get('sort') || 'newest') as any;
    const minRating = Number(searchParams.get('minRating') || 0) || undefined;
    const format = (searchParams.get('format') || '').toLowerCase();

    const { testimonials, summary } = await listTestimonials({
      storeId,
      authorType,
      sentiment,
      status,
      search,
      sort,
      minRating,
    });

    if (format === 'csv') {
      const csv = testimonialsToCsv(testimonials);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="testimonials-${storeId}.csv"`,
        },
      });
    }

    const buyerTestimonials = testimonials.filter((t) => t.authorType === 'BUYER');
    const sellerTestimonials = testimonials.filter((t) => t.authorType === 'SELLER');

    return NextResponse.json(
      {
        success: true,
        storeId,
        summary,
        buyerSummary: computeTestimonialSummary(buyerTestimonials),
        testimonials,
        buyerTestimonials,
        sellerTestimonials,
        lastSyncedAt: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    console.error('[GET /api/seller/testimonials] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load testimonials' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveSellerStore(request, body);
    const action = String(body.action || 'create_seller_testimonial').trim();

    if (action === 'create_seller_testimonial' || action === 'create_buyer_testimonial') {
      const isSellerPost = action === 'create_seller_testimonial';
      const created = await createTestimonial({
        storeId,
        storeName: body.storeName || storeId,
        authorType: isSellerPost ? 'SELLER' : 'BUYER',
        authorName: body.authorName || body.name || (isSellerPost ? 'Store Owner' : 'Verified Buyer'),
        authorEmail: body.authorEmail || body.email,
        authorPhone: body.authorPhone || body.phone,
        authorLocation: body.authorLocation || body.location || body.city,
        authorRole: body.authorRole || body.role || (isSellerPost ? 'Merchant Partner' : 'Verified Buyer'),
        authorAvatarUrl: body.authorAvatarUrl || body.avatarUrl,
        productTitle: body.productTitle,
        orderNumber: body.orderNumber,
        rating: Number(body.rating || 5),
        title: body.title,
        statement: body.statement,
        verified: true,
        status: isSellerPost ? 'PUBLISHED' : (Number(body.rating || 5) >= 3 ? 'PUBLISHED' : 'PENDING'),
        featuredLanding: isSellerPost && Number(body.rating || 5) >= 4,
        featuredStorefront: !isSellerPost && Boolean(body.featuredStorefront ?? (Number(body.rating || 5) >= 4)),
        source: isSellerPost ? 'SELLER_DASHBOARD' : 'SELLER_IMPORTED_BUYER',
      });
      return NextResponse.json({ success: true, testimonial: created }, { status: 201 });
    }

    if (action === 'reply') {
      const updated = await updateTestimonial(
        String(body.id || ''),
        { sellerReply: String(body.reply || body.sellerReply || '') },
        { actor: 'SELLER', storeId }
      );
      if (!updated) return NextResponse.json({ success: false, error: 'Testimonial not found' }, { status: 404 });
      return NextResponse.json({ success: true, testimonial: updated });
    }

    if (action === 'toggle_featured') {
      const updated = await updateTestimonial(
        String(body.id || ''),
        { featuredStorefront: Boolean(body.featuredStorefront) },
        { actor: 'SELLER', storeId }
      );
      if (!updated) return NextResponse.json({ success: false, error: 'Testimonial not found' }, { status: 404 });
      return NextResponse.json({ success: true, testimonial: updated });
    }

    if (action === 'set_status') {
      const status = String(body.status || 'PUBLISHED').toUpperCase() as any;
      const updated = await updateTestimonial(
        String(body.id || ''),
        { status },
        { actor: 'SELLER', storeId }
      );
      if (!updated) return NextResponse.json({ success: false, error: 'Testimonial not found' }, { status: 404 });
      return NextResponse.json({ success: true, testimonial: updated });
    }

    if (action === 'update') {
      const updated = await updateTestimonial(
        String(body.id || ''),
        {
          authorName: body.authorName,
          authorLocation: body.authorLocation,
          authorRole: body.authorRole,
          authorAvatarUrl: body.authorAvatarUrl,
          rating: body.rating,
          title: body.title,
          statement: body.statement,
        },
        { actor: 'SELLER', storeId }
      );
      if (!updated) return NextResponse.json({ success: false, error: 'Testimonial not found' }, { status: 404 });
      return NextResponse.json({ success: true, testimonial: updated });
    }

    if (action === 'delete') {
      const ok = await deleteTestimonial(String(body.id || ''), { actor: 'SELLER', storeId });
      if (!ok) return NextResponse.json({ success: false, error: 'Testimonial not found' }, { status: 404 });
      return NextResponse.json({ success: true, deleted: true });
    }

    if (action === 'sync_published') {
      const synced = await syncPublishedStoreTestimonials(storeId);
      return NextResponse.json({ success: true, synced });
    }

    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err: any) {
    const status = /forbidden/i.test(String(err?.message || '')) ? 403 : 400;
    return NextResponse.json(
      { success: false, error: err?.message || 'Testimonial action failed' },
      { status }
    );
  }
}
