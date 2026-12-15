import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getUsersRegistry } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/users-registry
// Platform-wide buyer registry: purchase metrics, retention, purchase
// score, abandoned carts, wishlist, payment modes, recent order/product.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const data = await getUsersRegistry();
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load users registry' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
