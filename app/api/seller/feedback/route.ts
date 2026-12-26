import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId, resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  autoRemindDeliveredOrders,
  flushFeedbackStateToSupabase,
  getStoreFeedbackDashboard,
  replyToFeedback,
  sendFeedbackReminder,
  submitCustomerFeedback,
  updateFeedbackSettings,
} from '@/lib/data/feedback-service';
import { createBuyerWalletTransaction } from '@/lib/data/buyer-wallet-store';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  return resolveSellerTargetStoreId(request, body, 'artisancrafts');
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const { searchParams } = new URL(request.url);
    const ratingParam = Number(searchParams.get('rating') || 0);
    const data = await getStoreFeedbackDashboard(storeId, {
      rating: ratingParam >= 1 && ratingParam <= 5 ? ratingParam : undefined,
      status: searchParams.get('status') || 'ALL',
      search: searchParams.get('search') || '',
    });
    return NextResponse.json({ success: true, ...data });
  } catch (err: any) {
    console.error('[GET /api/seller/feedback] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load feedback & ratings' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || '').trim();

    if (action === 'submit_review') {
      const result = submitCustomerFeedback(storeId, {
        productId: body.productId,
        productTitle: body.productTitle,
        orderNumber: body.orderNumber,
        customerName: body.customerName,
        customerEmail: body.customerEmail,
        customerPhone: body.customerPhone,
        rating: Number(body.rating || 5),
        productRating: body.productRating !== undefined ? Number(body.productRating) : undefined,
        storeRating: body.storeRating !== undefined ? Number(body.storeRating) : undefined,
        title: body.title,
        comment: body.comment,
        verifiedPurchase: body.verifiedPurchase !== false,
      });
      await flushFeedbackStateToSupabase(storeId, result.review).catch(() => undefined);
      // Mirror the buyer-route reward: convert points to exact Rupees using seller's rule.
      try {
        if (result.rupeesCredited > 0 && body.customerEmail) {
          createBuyerWalletTransaction({
            email: String(body.customerEmail).trim().toLowerCase(),
            storeId,
            type: 'CASHBACK',
            amount: result.rupeesCredited,
            description: `Review reward: +${result.pointsAwarded} pts = ₹${result.rupeesCredited.toFixed(2)} (${result.pointsPerRupee} pts/₹1) — ${result.review.productTitle}`,
            adjustBalance: true,
            adjustCashback: result.rupeesCredited,
          });
        }
      } catch {}
      const dashboard = await getStoreFeedbackDashboard(storeId);
      return NextResponse.json({ success: true, ...result, ...dashboard });
    }

    if (action === 'reply_review') {
      const review = replyToFeedback(storeId, {
        reviewId: String(body.reviewId || ''),
        sellerReply: body.sellerReply,
        status: body.status,
      });
      await flushFeedbackStateToSupabase(storeId, review).catch(() => undefined);
      const dashboard = await getStoreFeedbackDashboard(storeId);
      return NextResponse.json({ success: true, review, ...dashboard });
    }

    if (action === 'send_reminder') {
      const reminder = sendFeedbackReminder(storeId, {
        customerName: body.customerName,
        customerEmail: body.customerEmail,
        customerPhone: body.customerPhone,
        orderNumber: body.orderNumber,
        productTitle: body.productTitle,
        channels: body.channels,
        customMessage: body.customMessage,
      });
      const dashboard = await getStoreFeedbackDashboard(storeId);
      return NextResponse.json({ success: true, reminder, ...dashboard });
    }

    if (action === 'auto_remind_delivered') {
      const res = await autoRemindDeliveredOrders(storeId);
      const dashboard = await getStoreFeedbackDashboard(storeId);
      return NextResponse.json({ success: true, ...res, ...dashboard });
    }

    if (action === 'update_settings') {
      updateFeedbackSettings(storeId, body.settings || body);
      const dashboard = await getStoreFeedbackDashboard(storeId);
      return NextResponse.json({ success: true, ...dashboard });
    }

    return NextResponse.json({ success: false, error: 'Unsupported feedback action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/feedback] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Feedback operation failed' },
      { status: 400 }
    );
  }
}
