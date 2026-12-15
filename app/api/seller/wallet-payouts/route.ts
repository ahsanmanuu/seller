import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { listPayoutRequests, loadBuyerWalletStore, resolvePayoutRequest } from '@/lib/data/buyer-wallet-store';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const explicit = extractStoreIdFromRequest(request, body);
  if (explicit && explicit !== 'store_artisan_01') return explicit;
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) return normalizeTenantStoreId(cookieStore);
  return explicit || 'artisancrafts';
}

// GET /api/seller/wallet-payouts?storeId= — this store's buyer payout requests.
// POST /api/seller/wallet-payouts { txnId, decision: 'approve'|'reject' }
export async function GET(request: NextRequest) {
  const storeId = resolveTargetStoreId(request);
  const payouts = listPayoutRequests(storeId).map((t) => ({ ...t, amount: Math.abs(Number(t.amount || 0)) }));
  return NextResponse.json(
    { success: true, storeId, count: payouts.length, payouts },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const txnId = String(body.txnId || '');
    const store = loadBuyerWalletStore();
    const existing = store.walletTransactions.find((t) => t.id === txnId);
    if (!existing) return NextResponse.json({ success: false, error: 'Payout request not found' }, { status: 404 });
    if (!isTenantMatch(existing.storeId, storeId)) {
      return NextResponse.json({ success: false, error: 'Payout request does not belong to this store' }, { status: 403 });
    }
    const decision = String(body.decision || '') === 'reject' ? 'reject' : 'approve';
    const txn = resolvePayoutRequest(txnId, decision as any, 'Seller');
    return NextResponse.json({ success: true, payout: { ...txn, amount: Math.abs(Number(txn.amount || 0)) } });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to resolve payout' }, { status: 400 });
  }
}
