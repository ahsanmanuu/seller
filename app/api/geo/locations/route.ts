import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

type GeoCacheEntry<T> = { value: T; expiresAt: number };
const geoCache = new Map<string, GeoCacheEntry<any>>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

function getCached<T>(key: string): T | null {
  const hit = geoCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    geoCache.delete(key);
    return null;
  }
  return hit.value as T;
}

function setCached<T>(key: string, value: T): T {
  geoCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

export interface CountryItem {
  code: string;
  name: string;
  flag: string;
}

export interface PincodeItem {
  code: string;
  label: string;
  area?: string;
  hub?: string;
}

const FALLBACK_COUNTRIES: CountryItem[] = [
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦' },
  { code: 'MY', name: 'Malaysia', flag: '🇲🇾' },
  { code: 'QA', name: 'Qatar', flag: '🇶🇦' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'NP', name: 'Nepal', flag: '🇳🇵' },
  { code: 'LK', name: 'Sri Lanka', flag: '🇱🇰' },
  { code: 'BD', name: 'Bangladesh', flag: '🇧🇩' },
];

const FALLBACK_INDIA_STATES: Array<{ name: string; code: string }> = [
  { name: 'Andaman and Nicobar Islands', code: 'AN' },
  { name: 'Andhra Pradesh', code: 'AP' },
  { name: 'Arunachal Pradesh', code: 'AR' },
  { name: 'Assam', code: 'AS' },
  { name: 'Bihar', code: 'BR' },
  { name: 'Chandigarh', code: 'CH' },
  { name: 'Chhattisgarh', code: 'CT' },
  { name: 'Dadra and Nagar Haveli and Daman and Diu', code: 'DH' },
  { name: 'Delhi', code: 'DL' },
  { name: 'Goa', code: 'GA' },
  { name: 'Gujarat', code: 'GJ' },
  { name: 'Haryana', code: 'HR' },
  { name: 'Himachal Pradesh', code: 'HP' },
  { name: 'Jammu and Kashmir', code: 'JK' },
  { name: 'Jharkhand', code: 'JH' },
  { name: 'Karnataka', code: 'KA' },
  { name: 'Kerala', code: 'KL' },
  { name: 'Ladakh', code: 'LA' },
  { name: 'Lakshadweep', code: 'LD' },
  { name: 'Madhya Pradesh', code: 'MP' },
  { name: 'Maharashtra', code: 'MH' },
  { name: 'Manipur', code: 'MN' },
  { name: 'Meghalaya', code: 'ML' },
  { name: 'Mizoram', code: 'MZ' },
  { name: 'Nagaland', code: 'NL' },
  { name: 'Odisha', code: 'OR' },
  { name: 'Puducherry', code: 'PY' },
  { name: 'Punjab', code: 'PB' },
  { name: 'Rajasthan', code: 'RJ' },
  { name: 'Sikkim', code: 'SK' },
  { name: 'Tamil Nadu', code: 'TN' },
  { name: 'Telangana', code: 'TG' },
  { name: 'Tripura', code: 'TR' },
  { name: 'Uttar Pradesh', code: 'UP' },
  { name: 'Uttarakhand', code: 'UT' },
  { name: 'West Bengal', code: 'WB' },
];

const FALLBACK_STATES_BY_CODE: Record<string, Array<{ name: string; code: string }>> = {
  IN: FALLBACK_INDIA_STATES,
  US: [
    { name: 'California', code: 'CA' },
    { name: 'New York', code: 'NY' },
    { name: 'Texas', code: 'TX' },
    { name: 'Florida', code: 'FL' },
    { name: 'Illinois', code: 'IL' },
    { name: 'Washington', code: 'WA' },
  ],
  GB: [
    { name: 'England', code: 'ENG' },
    { name: 'Scotland', code: 'SCT' },
    { name: 'Wales', code: 'WLS' },
    { name: 'Northern Ireland', code: 'NIR' },
  ],
  AE: [
    { name: 'Dubai', code: 'DU' },
    { name: 'Abu Dhabi', code: 'AZ' },
    { name: 'Sharjah', code: 'SH' },
    { name: 'Ajman', code: 'AJ' },
  ],
  CA: [
    { name: 'Ontario', code: 'ON' },
    { name: 'British Columbia', code: 'BC' },
    { name: 'Quebec', code: 'QC' },
    { name: 'Alberta', code: 'AB' },
  ],
  AU: [
    { name: 'New South Wales', code: 'NSW' },
    { name: 'Victoria', code: 'VIC' },
    { name: 'Queensland', code: 'QLD' },
    { name: 'Western Australia', code: 'WA' },
  ],
};

const FALLBACK_PINCODES: Record<string, PincodeItem[]> = {
  jaipur: [
    { code: '302001', label: '302001 — Jaipur GPO / MI Road', area: 'MI Road', hub: 'Jaipur Air Logistics' },
    { code: '302002', label: '302002 — Johari Bazar / City Palace', area: 'Johari Bazar', hub: 'Jaipur Air Logistics' },
    { code: '302003', label: '302003 — Hawa Mahal / Badi Chaupar', area: 'Hawa Mahal', hub: 'Jaipur Air Logistics' },
    { code: '302004', label: '302004 — Adarsh Nagar / Tilak Nagar', area: 'Adarsh Nagar', hub: 'Jaipur Air Logistics' },
    { code: '302015', label: '302015 — Tonk Road / Gandhi Nagar', area: 'Gandhi Nagar', hub: 'Jaipur Air Logistics' },
    { code: '302017', label: '302017 — Malviya Nagar / JLN Marg', area: 'Malviya Nagar', hub: 'Jaipur Air Logistics' },
    { code: '302018', label: '302018 — Durgapura / Gopalpura', area: 'Durgapura', hub: 'Jaipur Air Logistics' },
    { code: '302019', label: '302019 — Shyam Nagar / Sodala', area: 'Shyam Nagar', hub: 'Jaipur Air Logistics' },
    { code: '302020', label: '302020 — Mansarovar', area: 'Mansarovar', hub: 'Jaipur Air Logistics' },
    { code: '302021', label: '302021 — Vaishali Nagar', area: 'Vaishali Nagar', hub: 'Jaipur Air Logistics' },
  ],
  mumbai: [
    { code: '400001', label: '400001 — Fort / Mumbai GPO', area: 'Fort', hub: 'Mumbai Central Air Hub' },
    { code: '400013', label: '400013 — Lower Parel / Worli', area: 'Lower Parel', hub: 'Mumbai Central Air Hub' },
    { code: '400050', label: '400050 — Bandra West', area: 'Bandra West', hub: 'Mumbai Suburban Hub' },
    { code: '400053', label: '400053 — Andheri West', area: 'Andheri West', hub: 'Mumbai Suburban Hub' },
    { code: '400076', label: '400076 — Powai', area: 'Powai', hub: 'Mumbai Suburban Hub' },
  ],
  'new delhi': [
    { code: '110001', label: '110001 — Connaught Place', area: 'Connaught Place', hub: 'Delhi North Hub' },
    { code: '110016', label: '110016 — Hauz Khas / IIT', area: 'Hauz Khas', hub: 'Delhi South Hub' },
    { code: '110017', label: '110017 — Malviya Nagar / Saket', area: 'Saket', hub: 'Delhi South Hub' },
    { code: '110024', label: '110024 — Lajpat Nagar', area: 'Lajpat Nagar', hub: 'Delhi South Hub' },
    { code: '110075', label: '110075 — Dwarka', area: 'Dwarka', hub: 'Delhi IGI Air Cargo' },
  ],
  delhi: [
    { code: '110001', label: '110001 — Connaught Place', area: 'Connaught Place', hub: 'Delhi North Hub' },
    { code: '110006', label: '110006 — Chandni Chowk', area: 'Chandni Chowk', hub: 'Delhi North Hub' },
    { code: '110016', label: '110016 — Hauz Khas', area: 'Hauz Khas', hub: 'Delhi South Hub' },
  ],
  bengaluru: [
    { code: '560001', label: '560001 — MG Road / Bengaluru GPO', area: 'MG Road', hub: 'Bengaluru Air Hub' },
    { code: '560034', label: '560034 — Koramangala', area: 'Koramangala', hub: 'Bengaluru Electronic Hub' },
    { code: '560038', label: '560038 — Indiranagar', area: 'Indiranagar', hub: 'Bengaluru Air Hub' },
    { code: '560066', label: '560066 — Whitefield', area: 'Whitefield', hub: 'Bengaluru IT Corridor Hub' },
    { code: '560102', label: '560102 — HSR Layout', area: 'HSR Layout', hub: 'Bengaluru Electronic Hub' },
  ],
  chennai: [
    { code: '600001', label: '600001 — George Town / Parrys', area: 'Parrys', hub: 'Chennai Coastal Cargo' },
    { code: '600002', label: '600002 — Anna Salai', area: 'Anna Salai', hub: 'Chennai Coastal Cargo' },
    { code: '600017', label: '600017 — T. Nagar', area: 'T. Nagar', hub: 'Chennai Coastal Cargo' },
    { code: '600020', label: '600020 — Adyar', area: 'Adyar', hub: 'Chennai Coastal Cargo' },
  ],
  hyderabad: [
    { code: '500001', label: '500001 — Abids / Nampally', area: 'Abids', hub: 'Hyderabad RGIA Hub' },
    { code: '500034', label: '500034 — Banjara Hills', area: 'Banjara Hills', hub: 'Hyderabad RGIA Hub' },
    { code: '500081', label: '500081 — Madhapur / HITEC City', area: 'Madhapur', hub: 'Hyderabad Cyber Hub' },
  ],
  kolkata: [
    { code: '700001', label: '700001 — BBD Bagh / GPO', area: 'BBD Bagh', hub: 'Kolkata Eastern Cargo' },
    { code: '700016', label: '700016 — Park Street', area: 'Park Street', hub: 'Kolkata Eastern Cargo' },
    { code: '700091', label: '700091 — Salt Lake Sector V', area: 'Salt Lake', hub: 'Kolkata Eastern Cargo' },
  ],
  pune: [
    { code: '411001', label: '411001 — Camp / Pune GPO', area: 'Camp', hub: 'Pune Air Cargo' },
    { code: '411004', label: '411004 — Deccan Gymkhana', area: 'Deccan', hub: 'Pune Air Cargo' },
    { code: '411014', label: '411014 — Viman Nagar / Kharadi', area: 'Viman Nagar', hub: 'Pune Air Cargo' },
  ],
  ahmedabad: [
    { code: '380001', label: '380001 — Lal Darwaja / GPO', area: 'Lal Darwaja', hub: 'Ahmedabad Cargo Hub' },
    { code: '380009', label: '380009 — Navrangpura', area: 'Navrangpura', hub: 'Ahmedabad Cargo Hub' },
    { code: '380015', label: '380015 — Satellite / Prahlad Nagar', area: 'Satellite', hub: 'Ahmedabad Cargo Hub' },
  ],
  varanasi: [
    { code: '221001', label: '221001 — Varanasi GPO / Maidagin', area: 'Varanasi Cantt', hub: 'Varanasi Heritage Hub' },
    { code: '221002', label: '221002 — Cantt / Sigra', area: 'Sigra', hub: 'Varanasi Heritage Hub' },
    { code: '221005', label: '221005 — BHU / Lanka', area: 'Lanka', hub: 'Varanasi Heritage Hub' },
  ],
  lucknow: [
    { code: '226001', label: '226001 — Hazratganj / GPO', area: 'Hazratganj', hub: 'Lucknow Central Hub' },
    { code: '226010', label: '226010 — Gomti Nagar', area: 'Gomti Nagar', hub: 'Lucknow Central Hub' },
  ],
};

function codeToFlag(code: string): string {
  const c = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return '🌐';
  return String.fromCodePoint(...[...c].map((ch) => 127397 + ch.charCodeAt(0)));
}

async function fetchJsonTimeout(url: string, init?: RequestInit, timeoutMs = 4500): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = String(searchParams.get('action') || 'countries').toLowerCase();
  const country = String(searchParams.get('country') || 'India').trim();
  const code = String(searchParams.get('code') || 'IN').trim().toUpperCase();
  const state = String(searchParams.get('state') || '').trim();
  const stateCode = String(searchParams.get('stateCode') || '').trim().toUpperCase();
  const city = String(searchParams.get('city') || '').trim();
  const pincode = String(searchParams.get('pincode') || '').trim();

  if (action === 'countries') {
    const cacheKey = 'countries_all';
    const cached = getCached<CountryItem[]>(cacheKey);
    if (cached) return NextResponse.json({ success: true, countries: cached, source: 'cache' });

    const apiData = await fetchJsonTimeout('https://restcountries.com/v3.1/all?fields=name,cca2,flag');
    if (Array.isArray(apiData) && apiData.length > 0) {
      const list: CountryItem[] = apiData
        .map((c: any) => ({
          code: String(c.cca2 || '').toUpperCase(),
          name: String(c.name?.common || '').trim(),
          flag: String(c.flag || codeToFlag(c.cca2)),
        }))
        .filter((c) => c.code && c.name)
        .sort((a, b) => {
          if (a.code === 'IN') return -1;
          if (b.code === 'IN') return 1;
          return a.name.localeCompare(b.name);
        });
      setCached(cacheKey, list);
      return NextResponse.json({ success: true, countries: list, source: 'restcountries' });
    }
    return NextResponse.json({ success: true, countries: FALLBACK_COUNTRIES, source: 'fallback' });
  }

  if (action === 'states') {
    const cacheKey = `states_${code}_${country.toLowerCase()}`;
    const cached = getCached<Array<{ name: string; code: string }>>(cacheKey);
    if (cached) return NextResponse.json({ success: true, states: cached, source: 'cache' });

    const apiData = await fetchJsonTimeout('https://countriesnow.space/api/v0.1/countries/states', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ country }),
    });
    const rawStates = apiData?.data?.states;
    if (Array.isArray(rawStates) && rawStates.length > 0) {
      const states = rawStates
        .map((s: any) => ({ name: String(s.name || '').trim(), code: String(s.state_code || '').trim().toUpperCase() }))
        .filter((s: any) => s.name)
        .sort((a: any, b: any) => a.name.localeCompare(b.name));
      setCached(cacheKey, states);
      return NextResponse.json({ success: true, states, source: 'countriesnow' });
    }
    const fb = FALLBACK_STATES_BY_CODE[code] || (country.toLowerCase() === 'india' ? FALLBACK_INDIA_STATES : []);
    return NextResponse.json({ success: true, states: fb, source: 'fallback' });
  }

  if (action === 'cities') {
    if (!state) return NextResponse.json({ success: true, cities: [] });
    const cacheKey = `cities_${country.toLowerCase()}_${state.toLowerCase()}`;
    const cached = getCached<string[]>(cacheKey);
    if (cached) return NextResponse.json({ success: true, cities: cached, source: 'cache' });

    const apiData = await fetchJsonTimeout('https://countriesnow.space/api/v0.1/countries/state/cities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ country, state }),
    });
    const rawCities = apiData?.data;
    if (Array.isArray(rawCities) && rawCities.length > 0) {
      const cities = Array.from(new Set(rawCities.map((c: any) => String(c || '').trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b)
      );
      setCached(cacheKey, cities);
      return NextResponse.json({ success: true, cities, source: 'countriesnow' });
    }
    return NextResponse.json({ success: true, cities: [], source: 'fallback' });
  }

  if (action === 'pincodes') {
    if (!city) return NextResponse.json({ success: true, pincodes: [] });
    const cacheKey = `pins_${code}_${state.toLowerCase()}_${city.toLowerCase()}`;
    const cached = getCached<PincodeItem[]>(cacheKey);
    if (cached) return NextResponse.json({ success: true, pincodes: cached, source: 'cache' });

    const map = new Map<string, PincodeItem>();
    const cleanCityKey = city.toLowerCase().replace(/\s+/g, ' ').trim();
    const localFb = FALLBACK_PINCODES[cleanCityKey] || [];
    for (const p of localFb) map.set(p.code, p);

    const tasks: Array<Promise<void>> = [];

    // 1. Official India Post free API (https + city postoffice)
    if (code === 'IN' || country.toLowerCase() === 'india') {
      tasks.push(
        fetchJsonTimeout(`https://api.postalpincode.in/postoffice/${encodeURIComponent(city)}`, undefined, 4000).then((po) => {
          const entries = po?.[0]?.PostOffice;
          if (!Array.isArray(entries)) return;
          const stLow = state.toLowerCase();
          for (const entry of entries) {
            const entryState = String(entry.State || '').toLowerCase();
            if (stLow && entryState && !entryState.includes(stLow) && !stLow.includes(entryState)) continue;
            const pin = String(entry.Pincode || '').trim();
            if (!pin) continue;
            if (!map.has(pin)) {
              const area = String(entry.Name || entry.Block || entry.District || '').trim();
              map.set(pin, {
                code: pin,
                label: area ? `${pin} — ${area} (${city})` : pin,
                area,
                hub: `${entry.District || city} Air Logistics`,
              });
            }
          }
        })
      );
    }

    // 2. Zippopotam free API (works globally for US, GB, CA, AU, DE, etc. and state+city)
    if (stateCode || code !== 'IN') {
      const sc = stateCode || state;
      if (sc) {
        tasks.push(
          fetchJsonTimeout(
            `https://api.zippopotam.us/${encodeURIComponent(code.toLowerCase())}/${encodeURIComponent(sc.toLowerCase())}/${encodeURIComponent(city.toLowerCase())}`,
            undefined,
            3800
          ).then((zd) => {
            const places = zd?.places;
            if (!Array.isArray(places)) return;
            for (const p of places) {
              const pin = String(p['post code'] || '').trim();
              const placeName = String(p['place name'] || city).trim();
              if (pin && !map.has(pin)) {
                map.set(pin, { code: pin, label: `${pin} — ${placeName}`, area: placeName });
              }
            }
          })
        );
      }
    }

    // 3. OpenStreetMap Nominatim free geocoder for broader postal code coverage
    tasks.push(
      fetchJsonTimeout(
        `https://nominatim.openstreetmap.org/search?city=${encodeURIComponent(city)}&state=${encodeURIComponent(state)}&country=${encodeURIComponent(country)}&format=json&addressdetails=1&limit=35`,
        { headers: { 'User-Agent': 'SellerHub/2.5 (geo-cascade)' } },
        4000
      ).then((nom) => {
        if (!Array.isArray(nom)) return;
        for (const row of nom) {
          const rawPin = String(row?.address?.postcode || '').trim();
          if (!rawPin) continue;
          const pin = rawPin.split(';')[0].trim();
          if (pin && !map.has(pin)) {
            const area = String(row?.address?.suburb || row?.address?.neighbourhood || row?.address?.city_district || city).trim();
            map.set(pin, { code: pin, label: area && area !== city ? `${pin} — ${area}` : `${pin} — ${city}`, area });
          }
        }
      })
    );

    await Promise.allSettled(tasks);
    const list = Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
    if (list.length > 0) setCached(cacheKey, list);
    return NextResponse.json({ success: true, pincodes: list });
  }

  if (action === 'lookup' && pincode) {
    const cleanPin = pincode.replace(/\s+/g, '');
    const cacheKey = `lookup_${code}_${cleanPin.toLowerCase()}`;
    const cached = getCached<any>(cacheKey);
    if (cached) return NextResponse.json({ success: true, match: cached, source: 'cache' });

    if (code === 'IN' && /^\d{6}$/.test(cleanPin)) {
      const po = await fetchJsonTimeout(`https://api.postalpincode.in/pincode/${encodeURIComponent(cleanPin)}`, undefined, 4000);
      const first = po?.[0]?.PostOffice?.[0];
      if (first) {
        const match = {
          pincode: cleanPin,
          city: String(first.District || first.Block || '').trim(),
          state: String(first.State || '').trim(),
          area: String(first.Name || '').trim(),
          countryCode: 'IN',
        };
        setCached(cacheKey, match);
        return NextResponse.json({ success: true, match, source: 'postalpincode' });
      }
    }

    const zd = await fetchJsonTimeout(`https://api.zippopotam.us/${encodeURIComponent(code.toLowerCase())}/${encodeURIComponent(cleanPin)}`, undefined, 3800);
    const place = zd?.places?.[0];
      if (place) {
        const match = {
          pincode: cleanPin,
          city: String(place['place name'] || '').trim(),
          state: String(place.state || '').trim(),
          countryCode: code,
        };
        setCached(cacheKey, match);
        return NextResponse.json({ success: true, match, source: 'zippopotam' });
      }
      const FALLBACK_CITY_STATE: Record<string, { city: string; state: string }> = {
        jaipur: { city: 'Jaipur', state: 'Rajasthan' },
        mumbai: { city: 'Mumbai', state: 'Maharashtra' },
        'new delhi': { city: 'New Delhi', state: 'Delhi' },
        delhi: { city: 'New Delhi', state: 'Delhi' },
        bengaluru: { city: 'Bengaluru', state: 'Karnataka' },
        chennai: { city: 'Chennai', state: 'Tamil Nadu' },
        hyderabad: { city: 'Hyderabad', state: 'Telangana' },
        kolkata: { city: 'Kolkata', state: 'West Bengal' },
        pune: { city: 'Pune', state: 'Maharashtra' },
        ahmedabad: { city: 'Ahmedabad', state: 'Gujarat' },
        varanasi: { city: 'Varanasi', state: 'Uttar Pradesh' },
        lucknow: { city: 'Lucknow', state: 'Uttar Pradesh' },
      };
      for (const [cityKey, items] of Object.entries(FALLBACK_PINCODES)) {
        const found = items.find((i) => i.code.toLowerCase() === cleanPin.toLowerCase());
        if (found) {
          const meta = FALLBACK_CITY_STATE[cityKey] || { city: cityKey, state: '' };
          return NextResponse.json({
            success: true,
            match: {
              pincode: found.code,
              city: meta.city,
              state: meta.state,
              area: found.area || '',
              hub: found.hub || '',
              countryCode: 'IN',
            },
            source: 'fallback',
          });
        }
      }
      return NextResponse.json({ success: true, match: null });
  }

  return NextResponse.json({ success: false, error: 'Invalid geo action' }, { status: 400 });
}
