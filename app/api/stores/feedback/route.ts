import { NextResponse } from 'next/server';
import { listRegisteredStores } from '@/lib/data/registered-stores';

export const dynamic = 'force-dynamic';

// GET /api/stores/feedback - Lightweight feedback telemetry map keyed by store id
export async function GET() {
  try {
    const stores = await listRegisteredStores();
    const map: Record<string, unknown> = {};
    for (const s of stores) {
      map[s.id] = s.feedback;
    }
    return NextResponse.json(map);
  } catch (err: any) {
    console.error('[GET /api/stores/feedback] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load feedback telemetry' },
      { status: 500 }
    );
  }
}
