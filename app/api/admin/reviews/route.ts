import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { prisma } from '@/lib/prisma';
import { findFeedbackReview, flushFeedbackStateToSupabase, hydrateFeedbackFromSupabase, listAllFeedbackReviews, replyToFeedback } from '@/lib/data/feedback-service';

export const dynamic = 'force-dynamic';

const adminGate = requireAdminApiGate;

// GET /api/admin/reviews — all stores' reviews (SuperAdmin moderation).
// POST /api/admin/reviews { action:'reply'|'set_status', reviewId, sellerReply?, status? }
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  await hydrateFeedbackFromSupabase();
  const names = new Map<string, string>();
  try {
    const stores = await prisma.store.findMany({ select: { id: true, slug: true, name: true } });
    for (const s of stores as any[]) {
      if (s.id) names.set(String(s.id), s.name);
      if (s.slug) names.set(String(s.slug), s.name);
    }
  } catch {}
  const reviews = listAllFeedbackReviews().map((r) => ({
    ...r,
    storeName: names.get(String(r.storeId || '')) || r.storeId,
  }));
  return NextResponse.json({ success: true, count: reviews.length, reviews }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const reviewId = String(body.reviewId || '');
    const found = reviewId ? findFeedbackReview(reviewId) : null;
    if (!found) return NextResponse.json({ success: false, error: 'Review not found' }, { status: 404 });
    const action = String(body.action || '');
    if (action === 'reply') {
      const review = replyToFeedback(found.storeId, { reviewId: found.review.id, sellerReply: String(body.sellerReply || '') });
      await flushFeedbackStateToSupabase(found.storeId, review);
      return NextResponse.json({ success: true, review });
    }
    if (action === 'set_status') {
      const status = String(body.status || '').toUpperCase();
      if (!['PUBLISHED', 'PENDING', 'FLAGGED'].includes(status)) {
        return NextResponse.json({ success: false, error: 'Invalid status' }, { status: 400 });
      }
      const review = replyToFeedback(found.storeId, { reviewId: found.review.id, status: status as any });
      await flushFeedbackStateToSupabase(found.storeId, review);
      return NextResponse.json({ success: true, review });
    }
    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Review moderation failed' }, { status: 400 });
  }
}
