import { NextRequest, NextResponse } from 'next/server';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { settingsService } from '@/lib/data/settings';
import { prisma } from '@/lib/prisma';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import {
  cleanCityName,
  detectLocationFromIp,
  extractPublicClientIp,
  reverseGeocodeCoordinates,
} from '@/lib/geo/reverse-geocode';
import {
  persistSellerLocationEverywhere,
  resolveCompleteSellerLocation,
} from '@/lib/geo/persist-location';

export const dynamic = 'force-dynamic';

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

    const [settings, dbStore, bp] = await Promise.all([
      settingsService.get(undefined, storeId).catch(() => null) as Promise<any>,
      prisma.store.findFirst({ where: { OR: [{ id: storeId }, { slug: storeId }] } }).catch(() => null) as Promise<any>,
      blueprintStorage.load({ storeId }).catch(() => null),
    ]);

    let socialLoc: any = null;
    try {
      const social =
        typeof settings?.socialLinks === 'string'
          ? JSON.parse(settings.socialLinks)
          : settings?.socialLinks || {};
      socialLoc = social?._location || null;
    } catch {}

    const bs: any = bp?.data?.blueprint?.store || null;
    let address = String(settings?.address || dbStore?.address || bs?.address || bs?.storeAddress || '');
    const savedCity = cleanCityName(settings?.city || dbStore?.city || socialLoc?.city || bs?.city || '');
    const savedState = String(settings?.state || dbStore?.state || socialLoc?.state || bs?.state || '').trim();
    const savedPincode = String(settings?.pincode || dbStore?.pincode || socialLoc?.pincode || bs?.pincode || '').trim();
    const savedCountry = String(settings?.country || dbStore?.country || socialLoc?.country || bs?.country || 'India').trim();

    let savedLat: number | null = null;
    let savedLng: number | null = null;
    for (const pair of [
      [settings?.latitude, settings?.longitude],
      [dbStore?.latitude, dbStore?.longitude],
      [socialLoc?.latitude ?? socialLoc?.lat, socialLoc?.longitude ?? socialLoc?.lng],
      [bs?.latitude, bs?.longitude],
    ]) {
      const la = Number(pair[0]);
      const lo = Number(pair[1]);
      if (Number.isFinite(la) && Number.isFinite(lo) && la !== 0 && lo !== 0) {
        savedLat = la;
        savedLng = lo;
        break;
      }
    }

    const sp = request.nextUrl.searchParams;
    const latRaw = sp.get('lat') ?? sp.get('latitude');
    const lngRaw = sp.get('lng') ?? sp.get('lon') ?? sp.get('longitude');
    const latParam = latRaw !== null ? Number(latRaw) : NaN;
    const lngParam = lngRaw !== null ? Number(lngRaw) : NaN;
    const hasQueryCoords =
      Number.isFinite(latParam) &&
      Number.isFinite(lngParam) &&
      Math.abs(latParam) <= 90 &&
      Math.abs(lngParam) <= 180 &&
      latParam !== 0 &&
      lngParam !== 0;

    let city = savedCity;
    let state = savedState;
    let pincode = savedPincode;
    let country = savedCountry;
    let latitude: number | null = hasQueryCoords ? latParam : savedLat;
    let longitude: number | null = hasQueryCoords ? lngParam : savedLng;
    let source: string = hasQueryCoords
      ? 'gps'
      : savedLat !== null
      ? 'store-profile'
      : 'store-address';

    // Accurate server-side reverse geocode when live GPS coordinates are passed
    if (hasQueryCoords) {
      const geo = await reverseGeocodeCoordinates(latParam, lngParam).catch(() => null);
      if (geo) {
        if (geo.city) city = geo.city;
        if (geo.state) state = geo.state;
        if (geo.pincode) pincode = geo.pincode;
        if (geo.country) country = geo.country;
        if (!address && geo.formattedAddress) address = geo.formattedAddress;
      }
      if (sp.get('persist') === '1' || (!savedCity && !savedLat)) {
        await persistSellerLocationEverywhere(storeId, {
          address: address || [city, state, pincode, country].filter(Boolean).join(', '),
          street: address || city || '',
          city: city || '',
          state: state || '',
          pincode: pincode || '',
          country: country || 'India',
          latitude: latParam,
          longitude: lngParam,
        }).catch(() => null);
      }
    } else if (!city || !state) {
      const parsed = parseAddressCityState(address);
      if (!city && parsed.city) city = parsed.city;
      if (!state && parsed.state) state = parsed.state;
    }

    // If still missing city or coords, inspect client IP
    if (!city && latitude === null) {
      const clientIp = extractPublicClientIp(request.headers);
      const ipGeo = clientIp ? await detectLocationFromIp(clientIp).catch(() => null) : null;
      if (ipGeo && (ipGeo.city || ipGeo.latitude !== null)) {
        city = city || ipGeo.city;
        state = state || ipGeo.state;
        pincode = pincode || ipGeo.pincode;
        country = ipGeo.country || country;
        latitude = latitude ?? ipGeo.latitude;
        longitude = longitude ?? ipGeo.longitude;
        source = 'ip';
      }
    }

    const centroid = city ? CITY_COORDS[city.toLowerCase()] : undefined;
    if (latitude === null && centroid) {
      latitude = centroid[0];
      longitude = centroid[1];
    }
    const hasCoords = latitude !== null && longitude !== null;

    return NextResponse.json(
      {
        success: true,
        storeId,
        city: city || null,
        state: state || null,
        pincode: pincode || null,
        country: country || 'India',
        address: address || null,
        coordinates: hasCoords ? { latitude, longitude } : null,
        location: [city, state, country].filter(Boolean).join(', ') || null,
        node: 'IN-DEL-01 (Edge Sync)',
        latencyMs: 14,
        source: hasCoords || city ? source : 'unresolved',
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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
    const storeId =
      extractStoreIdFromRequest(request, body, cookieStoreId || undefined) ||
      normalizeTenantStoreId(cookieStoreId, 'artisancrafts');

    const resolved = await resolveCompleteSellerLocation(body);
    if (!resolved) {
      return NextResponse.json(
        { success: false, error: 'Location coordinates or city/address fields are required.' },
        { status: 400 }
      );
    }

    const persisted = await persistSellerLocationEverywhere(storeId, resolved, {
      email: body.email ? String(body.email).trim().toLowerCase() : undefined,
      storeName: body.storeName ? String(body.storeName).trim() : undefined,
    });

    const hasCoords = persisted.latitude !== null && persisted.longitude !== null;
    return NextResponse.json(
      {
        success: true,
        storeId,
        city: persisted.city || null,
        state: persisted.state || null,
        pincode: persisted.pincode || null,
        country: persisted.country || 'India',
        address: persisted.address || null,
        coordinates: hasCoords
          ? { latitude: persisted.latitude, longitude: persisted.longitude }
          : null,
        location: [persisted.city, persisted.state, persisted.country].filter(Boolean).join(', ') || null,
        source: hasCoords ? 'gps' : 'store-profile',
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save live location' },
      { status: 500 }
    );
  }
}
