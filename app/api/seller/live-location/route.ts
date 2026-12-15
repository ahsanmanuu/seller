import { NextRequest, NextResponse } from 'next/server';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { settingsService } from '@/lib/data/settings';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

// GET /api/seller/live-location[?lat=&lng=] — store location for the seller
// telemetry capsule. City/state are parsed from the store's saved address
// (settings/blueprint, existing storage); coordinates come from explicit
// GPS query params, blueprint coordinates, or a city-centroid lookup.
// Response keeps the legacy fields (location/node/latencyMs) and adds the
// structured { city, state, coordinates:{latitude,longitude} } the
// dashboard widget consumes.

const STATE_KEYS = new Set([
  'up', 'uttar pradesh', 'rj', 'rajasthan', 'dl', 'delhi', 'mh', 'maharashtra',
  'ka', 'karnataka', 'tn', 'tamil nadu', 'ts', 'tg', 'telangana', 'wb', 'west bengal',
  'gj', 'gujarat', 'kl', 'kerala', 'pb', 'punjab', 'hr', 'haryana', 'br', 'bihar',
  'mp', 'madhya pradesh', 'cg', 'chhattisgarh', 'od', 'orissa', 'odisha', 'as', 'assam',
  'ap', 'andhra pradesh', 'ar', 'arunachal pradesh', 'ga', 'goa', 'hp', 'himachal pradesh',
  'jh', 'jharkhand', 'uk', 'uttarakhand', 'jk', 'jammu and kashmir', 'ladakh',
  'mn', 'manipur', 'ml', 'meghalaya', 'mz', 'mizoram', 'nl', 'nagaland', 'py', 'puducherry',
  'sk', 'sikkim', 'tr', 'tripura', 'an', 'andaman and nicobar islands', 'ch', 'chandigarh',
  'dn', 'dadra and nagar haveli',
]);

const CITY_COORDS: Record<string, [number, number]> = {
  jaipur: [26.9124, 75.7873],
  delhi: [28.6139, 77.209],
  'new delhi': [28.6139, 77.209],
  mumbai: [19.076, 72.8777],
  bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946],
  chennai: [13.0827, 80.2707],
  hyderabad: [17.385, 78.4867],
  kolkata: [22.5726, 88.3639],
  pune: [18.5204, 73.8567],
  ahmedabad: [23.0225, 72.5714],
  surat: [21.1702, 72.8311],
  kochi: [9.9312, 76.2673],
  chandigarh: [30.7333, 76.7794],
  patna: [25.5941, 85.1376],
  darbhanga: [26.1542, 85.8919],
  lucknow: [26.8467, 80.9462],
  kanpur: [26.4499, 80.3319],
  nagpur: [21.1458, 79.0882],
  indore: [22.7196, 75.8577],
  bhopal: [23.2599, 77.4126],
  varanasi: [25.3176, 82.9739],
  udaipur: [24.5854, 73.7125],
  mysuru: [12.2958, 76.6394],
  mysore: [12.2958, 76.6394],
  coimbatore: [11.0168, 76.9558],
  guwahati: [26.1445, 91.7362],
  visakhapatnam: [17.6868, 83.2185],
  amritsar: [31.634, 74.8723],
  agra: [27.1767, 78.0081],
};

function cleanSegment(seg: string): string {
  return seg.replace(/\s*[-–—]?\s*\d{6}.*$/, '').trim();
}

function parseAddressCityState(address: string): { city: string; state: string } {
  const rawSegs = address.split(',').map((s) => s.trim()).filter(Boolean);
  if (rawSegs.length && /^india$/i.test(rawSegs[rawSegs.length - 1])) rawSegs.pop();
  if (rawSegs.length && /^\d{6}$/.test(rawSegs[rawSegs.length - 1])) rawSegs.pop();
  const segs = rawSegs.map(cleanSegment).filter(Boolean);
  if (segs.length < 2) return { city: '', state: '' };
  const last = cleanSegment(segs[segs.length - 1]);
  const prev = cleanSegment(segs[segs.length - 2]);
  const isState = (v: string) => STATE_KEYS.has(v.toLowerCase());
  if (isState(last)) return { city: prev, state: last };
  if (isState(prev)) return { city: cleanSegment(segs[segs.length - 3] || ''), state: prev };
  return { city: prev, state: last };
}

export async function GET(request: NextRequest) {
  try {
    const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
    const storeId =
      extractStoreIdFromRequest(request, undefined, cookieStoreId || undefined) ||
      normalizeTenantStoreId(cookieStoreId, 'artisancrafts');

    const settings: any = await settingsService.get(undefined, storeId).catch(() => null);
    let address = String(settings?.address || '');
    let bpCity = '';
    let bpState = '';
    let bpLat: number | null = null;
    let bpLng: number | null = null;
    try {
      const bp = await blueprintStorage.load({ storeId });
      const bs: any = bp?.data?.blueprint?.store || null;
      if (bs) {
        if (!address) address = String(bs.address || bs.storeAddress || '');
        bpCity = String(bs.city || '');
        bpState = String(bs.state || '');
        const la = Number(bs.latitude);
        const lo = Number(bs.longitude);
        if (Number.isFinite(la) && Number.isFinite(lo) && la !== 0 && lo !== 0) {
          bpLat = la;
          bpLng = lo;
        }
      }
    } catch {}

    const latParam = Number(request.nextUrl.searchParams.get('lat'));
    const lngParam = Number(request.nextUrl.searchParams.get('lng'));
    const hasQueryCoords =
      Number.isFinite(latParam) && Number.isFinite(lngParam) && latParam !== 0 && lngParam !== 0;

    const parsed = parseAddressCityState(address);
    const city = bpCity || parsed.city;
    const state = bpState || parsed.state;
    const centroid = city ? CITY_COORDS[city.toLowerCase()] : undefined;
    const latitude = hasQueryCoords ? latParam : bpLat ?? centroid?.[0] ?? null;
    const longitude = hasQueryCoords ? lngParam : bpLng ?? centroid?.[1] ?? null;
    const hasCoords = latitude !== null && longitude !== null;

    return NextResponse.json(
      {
        success: true,
        storeId,
        city: city && hasCoords ? city : null,
        state: state && hasCoords ? state : null,
        coordinates: hasCoords ? { latitude, longitude } : null,
        location: city && state ? `${city}, ${state}, India` : null,
        node: 'IN-DEL-01 (Edge Sync)',
        latencyMs: 14,
        source: hasQueryCoords ? 'gps' : bpLat !== null ? 'store-blueprint' : centroid ? 'store-address' : 'unresolved',
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Live location failed' },
      { status: 500 }
    );
  }
}
