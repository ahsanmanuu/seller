import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getAdminTransactions } from '@/lib/data/admin-transactions-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/transactions?days=30 — SuperAdmin transactions desk:
// order payments joined with store membership, refunds, seller payout
// settlement state. Read-only; settlement resolves via wallet-payouts.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const days = Number(request.nextUrl.searchParams.get('days') || 30) || 30;
    const data = await getAdminTransactions(days);
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load transactions' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
