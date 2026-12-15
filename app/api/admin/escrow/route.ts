import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getEscrowLedger, updateEscrowConfig } from '@/lib/data/admin-escrow-service';

export const dynamic = 'force-dynamic';

// GET  /api/admin/escrow?days=30 — platform finance ledger (gross, refunds,
// commission income, expenses, profit/loss, GST on commission, TCS/TDS,
// net seller payout) + daily series + distribution. Read-only over orders/payouts.
// POST /api/admin/escrow { commissionPercent, gstOnCommissionPercent, tcsPercent, tdsPercent }
//      — update platform GST/statutory rates (validated, persisted).
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const days = Number(request.nextUrl.searchParams.get('days') || 30) || 30;
    const data = await getEscrowLedger(days);
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load escrow ledger' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function POST(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    updateEscrowConfig(body?.rates || body || {});
    const days = Number(body?.days || 30) || 30;
    const data = await getEscrowLedger(days);
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update escrow rates' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
