import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { prisma } from '@/lib/prisma';
import { listPayoutRequests, resolvePayoutRequest } from '@/lib/data/buyer-wallet-store';
import { listSellerPayoutRequests, resolveSellerPayout } from '@/lib/data/wallet-service';

export const dynamic = 'force-dynamic';

const adminGate = requireAdminApiGate;

async function withStoreNames(txns: any[]) {
  const names = new Map<string, string>();
  try {
    const stores = await prisma.store.findMany({ select: { id: true, slug: true, name: true } });
    for (const s of stores as any[]) {
      if (s.id) names.set(String(s.id), s.name);
      if (s.slug) names.set(String(s.slug), s.name);
    }
  } catch {}
  return txns.map((t) => ({ ...t, amount: Math.abs(Number(t.amount || 0)), storeName: names.get(String(t.storeId || '')) || t.storeId }));
}

// GET /api/admin/wallet-payouts — all buyer payout requests (SuperAdmin desk).
// GET /api/admin/wallet-payouts?kind=seller[&storeId=] — seller settlement payouts.
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  const kind = String(request.nextUrl.searchParams.get('kind') || '');
  if (kind === 'seller') {
    const storeId = request.nextUrl.searchParams.get('storeId') || undefined;
    const payouts = listSellerPayoutRequests(storeId);
    return NextResponse.json(
      { success: true, kind: 'seller', count: payouts.length, payouts },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }
  const payouts = await withStoreNames(listPayoutRequests());
  return NextResponse.json({ success: true, count: payouts.length, payouts }, { headers: { 'Cache-Control': 'no-store' } });
}

// POST /api/admin/wallet-payouts { txnId, decision: 'approve'|'reject' }
export async function POST(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    if (String(body.kind || '') === 'seller') {
      const storeId = String(body.storeId || '');
      if (!storeId) {
        return NextResponse.json({ success: false, error: 'storeId is required for seller payouts' }, { status: 400 });
      }
      const sellerDecision = String(body.decision || '') === 'fail' ? 'fail' : 'complete';
      const payout = resolveSellerPayout(storeId, String(body.payoutId || ''), sellerDecision as any);
      if (!payout) {
        return NextResponse.json({ success: false, error: 'Seller payout not found' }, { status: 404 });
      }
      return NextResponse.json({ success: true, kind: 'seller', payout });
    }
    const decision = String(body.decision || '') === 'reject' ? 'reject' : 'approve';
    const txn = resolvePayoutRequest(String(body.txnId || ''), decision as any, 'SellerHub Admin');
    return NextResponse.json({ success: true, payout: { ...txn, amount: Math.abs(Number(txn.amount || 0)) } });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to resolve payout' }, { status: 400 });
  }
}
