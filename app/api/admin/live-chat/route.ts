import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getLiveChatRegistry } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/live-chat
// Per-store live-chat load: sessions, served-by-seller vs denied/unattended,
// AI chat sessions, latest ticket + complainant.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const data = await getLiveChatRegistry();
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load live chat registry' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
