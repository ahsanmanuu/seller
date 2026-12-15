import { NextRequest, NextResponse } from 'next/server';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import { getSeasonalAndFestivalIntelligence } from '@/lib/intelligence/seasonal-festival-service';

export const dynamic = 'force-dynamic';

function clientIpOf(request: NextRequest): string | undefined {
  return String(request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || undefined;
}

// Cookie-scoped seasonal intelligence (canonical): weather forecast, festival
// calendar, sales velocity and courier SLA for the signed-in seller's store,
// at explicit GPS lat/lng when provided.
export async function GET(request: NextRequest) {
  try {
    const storeId = resolveSellerTargetStoreId(request, undefined, 'artisancrafts');
    const sp = request.nextUrl.searchParams;
    const latRaw = sp.get('lat');
    const lngRaw = sp.get('lng');
    const lat = latRaw !== null ? Number(latRaw) : undefined;
    const lng = lngRaw !== null ? Number(lngRaw) : undefined;
    const result = await getSeasonalAndFestivalIntelligence({
      storeId,
      lat: lat !== undefined && isFinite(lat) && Math.abs(lat) <= 90 ? lat : undefined,
      lng: lng !== undefined && isFinite(lng) && Math.abs(lng) <= 180 ? lng : undefined,
      clientIp: clientIpOf(request),
    });
    return NextResponse.json(result);
  } catch (err: any) {
    console.error('[GET /api/seller/seasonal-intelligence] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load seasonal intelligence' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveSellerTargetStoreId(request, body, 'artisancrafts');
    const lat = body?.lat !== undefined ? Number(body.lat) : undefined;
    const lng = body?.lng !== undefined ? Number(body.lng) : undefined;
    const result = await getSeasonalAndFestivalIntelligence({
      storeId,
      lat: lat !== undefined && isFinite(lat) && Math.abs(lat) <= 90 ? lat : undefined,
      lng: lng !== undefined && isFinite(lng) && Math.abs(lng) <= 180 ? lng : undefined,
      clientIp: clientIpOf(request),
    });
    return NextResponse.json(result);
  } catch (err: any) {
    console.error('[POST /api/seller/seasonal-intelligence] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to sync seasonal intelligence' }, { status: 500 });
  }
}
