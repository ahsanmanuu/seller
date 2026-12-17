import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { listRegisteredStores } from '@/lib/data/registered-stores';

export const dynamic = 'force-dynamic';

// GET /api/stores/registered - Full registered stores portfolio (Prisma registry)
export async function GET() {
  try {
    let headerReq: { headers?: { get(name: string): string | null } } | undefined;
    try {
      const h = headers();
      if (h && typeof h.get === 'function') {
        headerReq = { headers: h };
      }
    } catch {}
    const stores = await listRegisteredStores(headerReq ? { request: headerReq } : undefined);
    return NextResponse.json({
      success: true,
      count: stores.length,
      stores,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[GET /api/stores/registered] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load registered stores' },
      { status: 500 }
    );
  }
}
