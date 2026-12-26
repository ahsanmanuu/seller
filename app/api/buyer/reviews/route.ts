import { NextRequest, NextResponse } from 'next/server';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { ordersService } from '@/lib/data/orders';
import { getOrderDelivery } from '@/lib/data/order-delivery-service';
import { createBuyerWalletTransaction } from '@/lib/data/buyer-wallet-store';
import {
  convertPointsToRupees,
  flushFeedbackStateToSupabase,
  getStoreFeedbackDashboard,
  hydrateFeedbackFromSupabase,
  listAllFeedbackReviews,
  listBuyerFeedbackReviews,
  submitCustomerFeedback,
} from '@/lib/data/feedback-service';

export const dynamic = 'force-dynamic';

function resolveEmail(request: NextRequest, body?: any): string {
  let email = String(body?.email || new URL(request.url).searchParams.get('email') || '').trim().toLowerCase();
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const cookieToken = request.cookies.get('sovereign_buyer_session')?.value || '';
  const verified = (bearer ? verifyBuyerToken(bearer) : null) || (cookieToken ? verifyBuyerToken(cookieToken) : null);
  if (verified?.email) email = verified.email.toLowerCase();
  return email;
}

// GET /api/buyer/reviews?email= — buyer's reviews + platform rating stats + reward config
export async function GET(request: NextRequest) {
  try {
    await hydrateFeedbackFromSupabase();
    const email = resolveEmail(request);
    const reviews = email ? listBuyerFeedbackReviews(email) : [];
    // Exclude dummy/junk seed rows (spreadsheet-injection names/titles and
    // exact duplicates) so every stat and card on the page is real data.
    const isJunkReview = (r: any) => {
      const n = String(r.customerName || '').trim();
      const t = String(r.title || '').trim();
      return /^[=+\-@]/.test(n) || /^fb_/i.test(n) || n.includes('CMD(') || /^[=+\-@]/.test(t) || t.includes('CMD(');
    };
    const seenKeys = new Set<string>();
    const all = listAllFeedbackReviews()
      .filter((r) => r.status === 'PUBLISHED' && !isJunkReview(r))
      .filter((r) => {
        const key = [r.customerEmail || '', r.title || '', r.comment || ''].join('|').toLowerCase();
        if (seenKeys.has(key)) return false;
        seenKeys.add(key);
        return true;
      });
    const avg = all.length ? all.reduce((s, r) => s + Number(r.rating || 0), 0) / all.length : 0;
    const distribution: Record<string, number> = { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 };
    for (const r of all) {
      const key = String(Math.max(1, Math.min(5, Math.round(Number(r.rating || 5)))));
      distribution[key] = (distribution[key] || 0) + 1;
    }
    const verifiedCount = all.filter((r) => r.verifiedPurchase).length;
    let recentPublished: any[] = all
      .filter((r) => !/^[=+\-@]/.test(String(r.customerName || '').trim()) && !String(r.customerName || '').includes('CMD('))
      .slice(0, 6);
    try {
      const { prisma } = await import('@/lib/prisma');
      const stores = await prisma.store.findMany({ select: { id: true, slug: true, name: true } });
      const names = new Map<string, string>();
      for (const s of stores as any[]) {
        if (s.id) names.set(String(s.id), s.name);
        if (s.slug) names.set(String(s.slug), s.name);
      }
      recentPublished = recentPublished.map((r) => ({ ...r, storeName: names.get(String(r.storeId || '')) || r.storeId }));
    } catch {}
    let reward = {
      bonusPointsPerReview: 50,
      verifiedBonusPoints: 25,
      pointsPerRupee: 10,
      minRedeemPoints: 50,
      maxRedeemRupeesPerOrder: 500,
      totalReviewPoints: 75,
      totalReviewRupees: 7.5,
    };
    try {
      const reqStoreId = String(new URL(request.url).searchParams.get('storeId') || '').trim();
      const dash = await getStoreFeedbackDashboard(reqStoreId || (reviews[0]?.storeId) || 'artisancrafts');
      if (dash?.settings) {
        const base = Number(dash.settings.bonusPointsPerReview ?? 50);
        const ver = Number(dash.settings.verifiedBonusPoints ?? 25);
        const rate = Math.max(0.01, Number(dash.settings.pointsPerRupee || 10));
        const totalPts = base + ver;
        reward = {
          bonusPointsPerReview: base,
          verifiedBonusPoints: ver,
          pointsPerRupee: rate,
          minRedeemPoints: Number(dash.settings.minRedeemPoints ?? 50),
          maxRedeemRupeesPerOrder: Number(dash.settings.maxRedeemRupeesPerOrder ?? 500),
          totalReviewPoints: totalPts,
          totalReviewRupees: convertPointsToRupees(totalPts, rate),
        };
      }
    } catch {}
    return NextResponse.json(
      {
        success: true,
        reviews,
        stats: { avgRating: Number(avg.toFixed(2)), totalPublished: all.length, verifiedCount, distribution },
        recentPublished,
        reward,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load reviews' }, { status: 500 });
  }
}

// POST /api/buyer/reviews { orderNumber, productId, rating, title, comment, email }
// Only for successfully delivered items of the buyer's own orders.
// Awards reward points into the buyer wallet (cashback) on verified reviews.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = resolveEmail(request, body);
    if (!email) return NextResponse.json({ success: false, error: 'Buyer email is required' }, { status: 400 });

    const orderRef = String(body.orderNumber || body.orderId || '').trim();
    const productId = String(body.productId || '').trim();
    if (!orderRef || !productId) {
      return NextResponse.json({ success: false, error: 'Select a delivered item to review' }, { status: 400 });
    }

    const orders = (await ordersService.list().catch(() => [] as any[])) as any[];
    const order = orders.find((o) => {
      if (o.id !== orderRef && o.orderNumber !== orderRef) return false;
      const addrEmail = typeof o.shippingAddress === 'object' && o.shippingAddress ? o.shippingAddress.email : '';
      const ordEmail = String(o.email || addrEmail || '').trim().toLowerCase();
      return Boolean(ordEmail) && ordEmail === email;
    });
    if (!order) return NextResponse.json({ success: false, error: 'Order not found for this buyer' }, { status: 404 });

    await hydrateFeedbackFromSupabase(order.storeId || 'artisancrafts');

    const delivery = getOrderDelivery(order.id);
    const stateStr = `${order.fulfillmentStatus || ''} ${order.status || ''}`.toLowerCase();
    const isDelivered = Boolean(delivery?.milestones?.delivered) || (/delivered/.test(stateStr) && !/out_for|out for/.test(stateStr));
    if (!isDelivered) {
      return NextResponse.json({ success: false, error: 'Reviews open once your order is delivered.' }, { status: 403 });
    }

    const item = (Array.isArray(order.items) ? order.items : []).find(
      (it: any) => String(it.productId || it.product?.id || '') === productId
    );
    if (!item) {
      return NextResponse.json({ success: false, error: 'That product is not part of this order.' }, { status: 400 });
    }

    // Idempotent: one rewarded review per buyer + order + product
    const existing = listBuyerFeedbackReviews(email).find(
      (r) => r.orderNumber === (order.orderNumber || order.id) && String(r.productId || '') === productId
    );
    if (existing) {
      return NextResponse.json({ success: true, duplicate: true, review: existing, pointsAwarded: 0 });
    }

    const customerName = String(body.customerName || order.customerName || email.split('@')[0]);
    const addr = typeof order.shippingAddress === 'object' && order.shippingAddress ? order.shippingAddress : {};
    const customerLocation = String(
      body.customerLocation || [addr.city, addr.state].filter(Boolean).join(', ') || ''
    ).trim();
    const productRating = Number(body.productRating ?? body.rating ?? 5);
    const storeRating = Number(body.storeRating ?? body.rating ?? productRating);
    const result = submitCustomerFeedback(order.storeId || 'artisancrafts', {
      productId,
      productTitle: item.product?.name || item.name || productId,
      orderNumber: order.orderNumber || order.id,
      customerName,
      customerEmail: email,
      customerPhone: body.customerPhone || order.phone,
      customerLocation,
      rating: Math.round((productRating + storeRating) / 2),
      productRating,
      storeRating,
      title: String(body.title || ''),
      comment: String(body.comment || ''),
      verifiedPurchase: true,
    });
    await flushFeedbackStateToSupabase(order.storeId || 'artisancrafts', result.review).catch(() => undefined);

    // Reward points -> converted to exact INR equivalent & credited to buyer wallet cashback
    let walletTxn = null;
    if (result.rupeesCredited > 0) {
      try {
        walletTxn = createBuyerWalletTransaction({
          email,
          storeId: order.storeId || 'artisancrafts',
          type: 'CASHBACK',
          amount: result.rupeesCredited,
          description: `Review reward: +${result.pointsAwarded} pts = ₹${result.rupeesCredited.toFixed(2)} (${result.pointsPerRupee} pts/₹1) — ${result.review.productTitle}`,
          orderId: order.id,
          adjustBalance: true,
          adjustCashback: result.rupeesCredited,
        });
      } catch {}
    }

    return NextResponse.json(
      {
        success: true,
        review: result.review,
        pointsAwarded: result.pointsAwarded,
        rupeesCredited: result.rupeesCredited,
        pointsPerRupee: result.pointsPerRupee,
        totalPoints: result.totalCustomerPoints,
        totalRupees: result.totalCustomerRupees,
        walletTransaction: walletTxn,
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to submit review' }, { status: 400 });
  }
}
