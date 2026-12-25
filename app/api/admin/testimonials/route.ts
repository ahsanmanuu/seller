import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import {
  createTestimonial,
  deleteTestimonial,
  listTestimonials,
  testimonialsToCsv,
  updateTestimonial,
} from '@/lib/data/testimonials-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;

  try {
    const { searchParams } = new URL(request.url);
    const storeId = searchParams.get('storeId') || 'ALL';
    const authorType = (searchParams.get('authorType') || 'ALL').toUpperCase() as any;
    const sentiment = (searchParams.get('sentiment') || 'ALL').toUpperCase() as any;
    const status = (searchParams.get('status') || 'ALL').toUpperCase() as any;
    const search = searchParams.get('search') || '';
    const sort = (searchParams.get('sort') || 'newest') as any;
    const format = (searchParams.get('format') || '').toLowerCase();

    const { testimonials, summary } = await listTestimonials({
      storeId,
      authorType,
      sentiment,
      status,
      search,
      sort,
    });

    if (format === 'csv') {
      const csv = testimonialsToCsv(testimonials);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="all-testimonials-admin.csv"',
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        summary,
        testimonials,
        lastSyncedAt: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    console.error('[GET /api/admin/testimonials] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load admin testimonials' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;

  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '').trim();

    if (action === 'create') {
      const created = await createTestimonial({
        storeId: body.storeId || (body.authorType === 'SELLER' ? 'platform' : 'artisancrafts'),
        storeName: body.storeName,
        authorType: String(body.authorType || 'BUYER').toUpperCase() === 'SELLER' ? 'SELLER' : 'BUYER',
        authorName: body.authorName,
        authorEmail: body.authorEmail,
        authorPhone: body.authorPhone,
        authorLocation: body.authorLocation,
        authorRole: body.authorRole,
        authorAvatarUrl: body.authorAvatarUrl,
        productTitle: body.productTitle,
        rating: Number(body.rating || 5),
        sentiment: body.sentiment,
        title: body.title,
        statement: body.statement,
        verified: body.verified !== false,
        status: body.status || 'PUBLISHED',
        featuredLanding: Boolean(body.featuredLanding),
        featuredStorefront: Boolean(body.featuredStorefront),
        source: 'SUPERADMIN',
      });
      return NextResponse.json({ success: true, testimonial: created }, { status: 201 });
    }

    if (action === 'approve' || action === 'hide' || action === 'reject') {
      const statusMap: Record<string, 'PUBLISHED' | 'HIDDEN' | 'REJECTED'> = {
        approve: 'PUBLISHED',
        hide: 'HIDDEN',
        reject: 'REJECTED',
      };
      const updated = await updateTestimonial(
        String(body.id || ''),
        { status: statusMap[action] },
        { actor: 'ADMIN' }
      );
      if (!updated) return NextResponse.json({ success: false, error: 'Testimonial not found' }, { status: 404 });
      return NextResponse.json({ success: true, testimonial: updated });
    }

    if (action === 'feature_landing' || action === 'unfeature_landing') {
      const updated = await updateTestimonial(
        String(body.id || ''),
        { featuredLanding: action === 'feature_landing' },
        { actor: 'ADMIN' }
      );
      if (!updated) return NextResponse.json({ success: false, error: 'Testimonial not found' }, { status: 404 });
      return NextResponse.json({ success: true, testimonial: updated });
    }

    if (action === 'feature_storefront') {
      const updated = await updateTestimonial(
        String(body.id || ''),
        { featuredStorefront: Boolean(body.featuredStorefront) },
        { actor: 'ADMIN' }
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
          sentiment: body.sentiment,
          title: body.title,
          statement: body.statement,
          status: body.status,
          featuredLanding: body.featuredLanding,
          featuredStorefront: body.featuredStorefront,
          adminNote: body.adminNote,
          verified: body.verified,
        },
        { actor: 'ADMIN' }
      );
      if (!updated) return NextResponse.json({ success: false, error: 'Testimonial not found' }, { status: 404 });
      return NextResponse.json({ success: true, testimonial: updated });
    }

    if (action === 'delete') {
      const ok = await deleteTestimonial(String(body.id || ''), { actor: 'ADMIN' });
      if (!ok) return NextResponse.json({ success: false, error: 'Testimonial not found' }, { status: 404 });
      return NextResponse.json({ success: true, deleted: true });
    }

    if (action === 'bulk_action') {
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
      const op = String(body.op || '').trim();
      let count = 0;
      for (const id of ids) {
        if (op === 'approve') { if (await updateTestimonial(id, { status: 'PUBLISHED' }, { actor: 'ADMIN' })) count++; }
        else if (op === 'hide') { if (await updateTestimonial(id, { status: 'HIDDEN' }, { actor: 'ADMIN' })) count++; }
        else if (op === 'feature_landing') { if (await updateTestimonial(id, { featuredLanding: true }, { actor: 'ADMIN' })) count++; }
        else if (op === 'unfeature_landing') { if (await updateTestimonial(id, { featuredLanding: false }, { actor: 'ADMIN' })) count++; }
        else if (op === 'delete') { if (await deleteTestimonial(id, { actor: 'ADMIN' })) count++; }
      }
      return NextResponse.json({ success: true, affected: count });
    }

    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin testimonial action failed' },
      { status: 400 }
    );
  }
}
