import { isValidIndianPin } from '@/lib/data/addresses';

export interface ResolvedGeoLocation {
  city: string;
  district?: string;
  state: string;
  pincode: string;
  postalCode: string;
  country: string;
  countryCode: string;
  road?: string;
  suburb?: string;
  area?: string;
  formattedAddress: string;
  hub: string;
  lat: number | null;
  lng: number | null;
  latitude: number | null;
  longitude: number | null;
  source: 'gps_reverse' | 'bigdatacloud' | 'ip' | 'store_profile' | 'fallback';
}

const geoCache = new Map<string, { at: number; value: ResolvedGeoLocation }>();
const GEO_CACHE_TTL_MS = 30 * 60 * 1000;

function getGeoCached(key: string): ResolvedGeoLocation | null {
  const hit = geoCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > GEO_CACHE_TTL_MS) {
    geoCache.delete(key);
    return null;
  }
  return hit.value;
}

function setGeoCached(key: string, val: ResolvedGeoLocation): ResolvedGeoLocation {
  if (geoCache.size > 500) {
    const firstKey = geoCache.keys().next().value;
    if (firstKey) geoCache.delete(firstKey);
  }
  geoCache.set(key, { at: Date.now(), value: val });
  return val;
}

export function cleanCityName(raw?: string | null): string {
  const v = String(raw || '')
    .replace(/\s+(District|Division|Tehsil|Taluk|Sub-?District|Municipal Corporation|Metropolitan Region)$/i, '')
    .replace(/^Greater\s+/i, '')
    .trim();
  if (!v) return '';
  if (/^Bengaluru Urban$/i.test(v) || /^Bengaluru Rural$/i.test(v)) return 'Bengaluru';
  if (/^Bangalore Urban$/i.test(v) || /^Bangalore$/i.test(v)) return 'Bengaluru';
  if (/^Mumbai Suburban$/i.test(v) || /^Mumbai City$/i.test(v)) return 'Mumbai';
  if (/^Central Delhi$|^New Delhi$|^South Delhi$|^North Delhi$|^East Delhi$|^West Delhi$/i.test(v)) return 'New Delhi';
  return v;
}

function cleanPostalCode(raw?: string | null, countryCode?: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (!countryCode || countryCode.toUpperCase() === 'IN') {
    const digits = s.replace(/\D/g, '');
    return digits.length >= 6 ? digits.slice(0, 6) : digits;
  }
  return s.split(';')[0].trim().slice(0, 12);
}

async function fetchJsonSafe(url: string, headers?: Record<string, string>, timeoutMs = 4000): Promise<any | null> {
  try {
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function enrichIndianPincode(pincode: string): Promise<{
  city?: string;
  state?: string;
  area?: string;
  hub?: string;
} | null> {
  if (!isValidIndianPin(pincode)) return null;
  const cacheKey = `pin:${pincode}`;
  const cached = getGeoCached(cacheKey);
  if (cached) {
    return { city: cached.city, state: cached.state, area: cached.area, hub: cached.hub };
  }
  const po = await fetchJsonSafe(`https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`, undefined, 3200);
  const first = po?.[0]?.PostOffice?.[0];
  if (!first) return null;
  const city = cleanCityName(first.District || first.Block || first.Division || '');
  const state = String(first.State || '').trim();
  const area = String(first.Name || '').trim();
  const hub = city ? `${city} Express Hub` : 'Express Hub';
  return { city, state, area, hub };
}

/**
 * High-accuracy multi-provider reverse geocoder for browser GPS coordinates.
 * Combines OpenStreetMap Nominatim (zoom=14 + zoom=10), BigDataCloud, and India Post PIN validation.
 */
export async function reverseGeocodeCoordinates(lat: number, lng: number): Promise<ResolvedGeoLocation | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }
  const key = `rev:${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = getGeoCached(key);
  if (cached) return cached;

  const [nom14, bdc] = await Promise.all([
    fetchJsonSafe(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=14&addressdetails=1`,
      { 'User-Agent': 'SellerHub-Commerce-OS/2.5 (support@sellerhub.in)', 'Accept-Language': 'en' },
      4000
    ),
    fetchJsonSafe(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=en`,
      undefined,
      3500
    ),
  ]);

  let nom10: any = null;
  const a14 = nom14?.address || {};
  if (!a14.city && !a14.town && !a14.state_district) {
    nom10 = await fetchJsonSafe(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=10&addressdetails=1`,
      { 'User-Agent': 'SellerHub-Commerce-OS/2.5 (support@sellerhub.in)', 'Accept-Language': 'en' },
      3500
    );
  }
  const a10 = nom10?.address || {};
  const addr = { ...a10, ...a14 };

  const countryCode = String(addr.country_code || bdc?.countryCode || 'IN').trim().toUpperCase() || 'IN';
  const country = String(addr.country || bdc?.countryName || (countryCode === 'IN' ? 'India' : '')).trim() || 'India';
  let state = String(addr.state || addr.region || bdc?.principalSubdivision || '').trim();
  let pincode = cleanPostalCode(addr.postcode || '', countryCode);

  // Extract authoritative city: prefer city/town/municipality/city_district/state_district over micro-suburb
  let city = cleanCityName(
    addr.city ||
      addr.town ||
      addr.municipality ||
      bdc?.city ||
      addr.city_district ||
      addr.state_district ||
      addr.village ||
      addr.county ||
      bdc?.locality ||
      addr.suburb
  );

  const suburb = String(addr.neighbourhood || addr.suburb || addr.quarter || bdc?.locality || '').trim();
  const road = String(addr.road || addr.pedestrian || addr.residential || addr.amenity || suburb || '').trim();

  let area = suburb;
  if (countryCode === 'IN' && isValidIndianPin(pincode)) {
    const pinMeta = await enrichIndianPincode(pincode);
    if (pinMeta) {
      if (pinMeta.state && !state) state = pinMeta.state;
      // Only let PIN District override Nominatim city when Nominatim only gave a suburb/empty
      if (!city || (addr.suburb && cleanCityName(addr.suburb) === city && pinMeta.city)) {
        city = pinMeta.city || city;
      }
      if (pinMeta.area && !area) area = pinMeta.area;
    }
  }

  if (!city && !state) return null;

  const formattedAddress = [road && road !== city ? road : '', suburb && suburb !== road && suburb !== city ? suburb : '', city]
    .filter(Boolean)
    .join(', ');

  const resolved: ResolvedGeoLocation = {
    city: city || state,
    district: cleanCityName(addr.state_district || addr.county || city),
    state,
    pincode,
    postalCode: pincode,
    country,
    countryCode,
    road,
    suburb,
    area: area || suburb || city,
    formattedAddress: formattedAddress || city || state,
    hub: `${city || state} Express Hub`,
    lat,
    lng,
    latitude: lat,
    longitude: lng,
    source: nom14?.address ? 'gps_reverse' : 'bigdatacloud',
  };

  return setGeoCached(key, resolved);
}

export function extractPublicClientIp(headers: { get(name: string): string | null }): string {
  const candidates = [
    headers.get('cf-connecting-ip'),
    headers.get('x-real-ip'),
    headers.get('x-forwarded-for'),
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const first = String(raw).split(',')[0].trim();
    const isPublic =
      /^\d{1,3}(\.\d{1,3}){3}$/.test(first) &&
      !/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(first);
    if (isPublic) return first;
  }
  return '';
}

/**
 * IP-based location fallback (never uses localhost as location).
 */
export async function detectLocationFromIp(clientIp?: string): Promise<ResolvedGeoLocation | null> {
  const cleanIp = String(clientIp || '').trim();
  const cacheKey = `ip:${cleanIp || 'auto'}`;
  const cached = getGeoCached(cacheKey);
  if (cached) return cached;

  const ipWho = cleanIp
    ? await fetchJsonSafe(`https://ipwho.is/${encodeURIComponent(cleanIp)}`, undefined, 3000)
    : null;
  if (ipWho && ipWho.success !== false && (ipWho.city || ipWho.latitude != null)) {
    const lat = Number.isFinite(Number(ipWho.latitude)) ? Number(ipWho.latitude) : null;
    const lng = Number.isFinite(Number(ipWho.longitude)) ? Number(ipWho.longitude) : null;
    const cc = String(ipWho.country_code || 'IN').toUpperCase();
    const pin = cleanPostalCode(ipWho.postal || '', cc);
    const city = cleanCityName(ipWho.city || '');
    const state = String(ipWho.region || '').trim();
    const out: ResolvedGeoLocation = {
      city,
      state,
      pincode: pin,
      postalCode: pin,
      country: String(ipWho.country || 'India').trim(),
      countryCode: cc,
      formattedAddress: [city, state].filter(Boolean).join(', '),
      hub: `${city || state || 'Express'} Hub`,
      lat,
      lng,
      latitude: lat,
      longitude: lng,
      source: 'ip',
    };
    return setGeoCached(cacheKey, out);
  }

  const ipApiCo = await fetchJsonSafe(
    cleanIp ? `https://ipapi.co/${encodeURIComponent(cleanIp)}/json/` : 'https://ipapi.co/json/',
    { 'User-Agent': 'SellerHub-Commerce-OS/2.5' },
    3000
  );
  if (ipApiCo && !ipApiCo.error && (ipApiCo.city || ipApiCo.latitude != null)) {
    const lat = Number.isFinite(Number(ipApiCo.latitude)) ? Number(ipApiCo.latitude) : null;
    const lng = Number.isFinite(Number(ipApiCo.longitude)) ? Number(ipApiCo.longitude) : null;
    const cc = String(ipApiCo.country_code || 'IN').toUpperCase();
    const pin = cleanPostalCode(ipApiCo.postal || '', cc);
    const city = cleanCityName(ipApiCo.city || '');
    const state = String(ipApiCo.region || '').trim();
    const out: ResolvedGeoLocation = {
      city,
      state,
      pincode: pin,
      postalCode: pin,
      country: String(ipApiCo.country_name || 'India').trim(),
      countryCode: cc,
      formattedAddress: [city, state].filter(Boolean).join(', '),
      hub: `${city || state || 'Express'} Hub`,
      lat,
      lng,
      latitude: lat,
      longitude: lng,
      source: 'ip',
    };
    return setGeoCached(cacheKey, out);
  }

  return null;
}

export interface NormalizedSellerLocation {
  address: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
}

export function extractLocationPayload(body: Record<string, any> | null | undefined): NormalizedSellerLocation | null {
  if (!body || typeof body !== 'object') return null;
  const nested = (body.location && typeof body.location === 'object' ? body.location : null) ||
    (body.gps && typeof body.gps === 'object' ? body.gps : null) ||
    (body.coordinates && typeof body.coordinates === 'object' ? body.coordinates : null);

  const city = cleanCityName(body.city ?? nested?.city ?? '');
  const state = String(body.state ?? nested?.state ?? '').trim();
  const country = String(body.country ?? nested?.country ?? '').trim() || (city || state ? 'India' : '');
  const countryCode = String(body.countryCode ?? nested?.countryCode ?? (country === 'India' ? 'IN' : '')).trim();
  const pincode = cleanPostalCode(body.pincode ?? body.postalCode ?? nested?.pincode ?? nested?.postalCode ?? '', countryCode || 'IN');
  const street = String(body.street ?? body.addressLine1 ?? nested?.street ?? nested?.address ?? '').trim();
  const rawAddr = String(body.address ?? nested?.formattedAddress ?? '').trim();
  const address =
    rawAddr ||
    [street, city, state, pincode, country].filter(Boolean).join(', ');

  const rawLat = body.latitude ?? body.lat ?? nested?.latitude ?? nested?.lat;
  const rawLng = body.longitude ?? body.lng ?? body.lon ?? nested?.longitude ?? nested?.lng ?? nested?.lon;
  const latNum = rawLat !== undefined && rawLat !== null && rawLat !== '' ? Number(rawLat) : NaN;
  const lngNum = rawLng !== undefined && rawLng !== null && rawLng !== '' ? Number(rawLng) : NaN;
  const latitude = Number.isFinite(latNum) && Math.abs(latNum) <= 90 && latNum !== 0 ? latNum : null;
  const longitude = Number.isFinite(lngNum) && Math.abs(lngNum) <= 180 && lngNum !== 0 ? lngNum : null;

  if (!city && !state && !pincode && !address && latitude === null && longitude === null) {
    return null;
  }

  return {
    address,
    street: street || address,
    city,
    state,
    pincode,
    country: country || 'India',
    latitude,
    longitude,
  };
}
