import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { setStoreStatusOverride } from '@/lib/data/store-status-service';

export const dynamic = 'force-dynamic';

// PATCH /api/admin/stores/[storeId]/status { isActive: boolean }
// Persists SuperAdmin activate/deactivate; rankings + seller lock gate read it.
export async function PATCH(request: NextRequest, { params }: { params: { storeId: string } }) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    if (typeof body.isActive !== 'boolean') {
      return NextResponse.json({ success: false, error: 'isActive (boolean) is required' }, { status: 400 });
    }
    const storeId = decodeURIComponent(String(params.storeId || '')).trim();
    if (!storeId) {
      return NextResponse.json({ success: false, error: 'storeId is required' }, { status: 400 });
    }
    const record = await setStoreStatusOverride(storeId, body.isActive);
    return NextResponse.json(
      {
        success: true,
        storeId,
        isActive: record.isActive,
        status: record.isActive ? 'ACTIVE' : 'SUSPENDED',
        updatedAt: record.updatedAt,
        message: record.isActive ? 'Store activated.' : 'Store deactivated. Seller dashboard will show the lock screen.',
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update store status' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
