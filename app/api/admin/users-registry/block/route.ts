import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { setUserBlockOverride } from '@/lib/data/user-block-service';
import { getUsersRegistry, invalidateUsersRegistryCache } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// POST /api/admin/users-registry/block { userId?, email?, blocked: boolean }
// Persists a SuperAdmin block/unblock override (KV). Buyer login enforces it
// in buyer-auth (blocked accounts cannot sign in).
export async function POST(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const userId = String(body.userId || body.id || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    if (!userId && !email) {
      return NextResponse.json({ success: false, error: 'userId or email is required' }, { status: 400 });
    }
    const blocked = body.blocked !== false;
    const data = await getUsersRegistry();
    const row = (data.rows || []).find(
      (r: any) =>
        (userId && (r.userId === userId || r.email === email)) ||
        (email && r.email === email)
    );
    const keys = [row?.userId || userId, row?.email || email].filter(Boolean) as string[];
    const record = await setUserBlockOverride(keys, blocked, blocked ? 'Blocked by SuperAdmin' : 'Unblocked by SuperAdmin');
    invalidateUsersRegistryCache();
    return NextResponse.json(
      {
        success: true,
        userId: row?.userId || userId,
        email: row?.email || email,
        blocked: record.blocked,
        updatedAt: record.updatedAt,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update user block state' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
