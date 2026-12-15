import { db } from '../../src/db/database';

export interface SeasonalIntelligenceResult {
  success: boolean;
  location: {
    city: string;
    state: string;
    country: string;
    countryCode: string;
    lat: number;
    lng: number;
    coordinates: string;
    source: 'gps' | 'ip' | 'store_profile';
  };
  season: {
    name: string;
    temperature: string;
    weatherCondition: string;
    windSpeed: string;
    hasAlert: boolean;
    alertTitle: string | null;
    alertMessage: string;
    logisticsImpact: string;
    advisory: string;
    riskLevel: string;
    liveData: boolean;
    humidityPercent: number | null;
    feelsLikeC: number | null;
    windDirectionDeg: number | null;
    pressureHpa: number | null;
  };
  sun: { sunrise: string | null; sunset: string | null; uvIndexMaxToday: number | null };
  hourly: Array<{
    time: string;
    tempC: number;
    weatherCode: number;
    condition: string;
    precipProb: number | null;
    windKmh: number;
  }>;
  hasFestivalAlert: boolean;
  festivalAlertMessage: string;
  activeFestival: {
    name: string;
    date: string;
    regionalEpicenter: string;
    surgeMultiplier: string;
    courierSlaExtension: string;
    status: string;
  } | null;
  upcomingFestivals: Array<{
    name: string;
    date: string;
    region: string;
    impact: string;
  }>;
  forecast: {
    daily: Array<{
      date: string;
      tempMaxC: number;
      tempMinC: number;
      precipitationMm: number;
      weatherCode: number;
      condition: string;
      precipitationProbability: number | null;
    }>;
  };
  salesVelocity: {
    ordersLast30Days: number;
    revenueLast30DaysInr: number;
    avgDailyRevenueInr: number;
    avgDailyOrders: number;
    trendPercent: number;
    forecastNext7Days: Array<{ date: string; predictedRevenueInr: number; festival?: string }>;
    methodology: string;
  };
  courierSla: {
    baseHours: number;
    weatherDelayHours: number;
    festivalDelayHours: number;
    effectiveHours: number;
    advisory: string;
  };
  updatedAt: string;
}

interface FestivalCalendarEntry {
  name: string;
  month: number; // 1-12
  day: number; // 1-31
  countryCodes: string[];
  regions?: string[];
  surgeMultiplier: string;
  impact: string;
}

const REGIONAL_FESTIVAL_CALENDAR: FestivalCalendarEntry[] = [
  { name: 'New Year Celebration', month: 1, day: 1, countryCodes: ['IN', 'US', 'GB', 'CA', 'AU', 'DE'], surgeMultiplier: '2.5x', impact: 'Global New Year Shopping' },
  { name: 'Makar Sankranti & Pongal Harvest', month: 1, day: 14, countryCodes: ['IN'], surgeMultiplier: '2.8x', impact: 'Regional Festive Gifting Surge' },
  { name: 'Republic Day Sale & Patriotic Drop', month: 1, day: 26, countryCodes: ['IN'], surgeMultiplier: '2.4x', impact: 'National E-Commerce Holiday' },
  { name: 'Holi Festival of Colors', month: 3, day: 14, countryCodes: ['IN'], surgeMultiplier: '3.2x', impact: 'Pan-India Apparel & Festive Surge' },
  { name: 'Eid-ul-Fitr Festive Showcase', month: 3, day: 31, countryCodes: ['IN', 'AE', 'SA', 'GB', 'US'], surgeMultiplier: '3.5x', impact: 'National & Global Festive Demand' },
  { name: 'Independence Day Freedom Drop', month: 8, day: 15, countryCodes: ['IN'], surgeMultiplier: '2.9x', impact: 'National Sale Peak' },
  { name: 'Ganesh Chaturthi', month: 8, day: 27, countryCodes: ['IN'], regions: ['Maharashtra', 'Karnataka', 'Goa', 'Telangana'], surgeMultiplier: '3.1x', impact: 'Regional Devotional & Decor Surge' },
  { name: 'Navratri & Durga Puja', month: 10, day: 2, countryCodes: ['IN'], surgeMultiplier: '4.1x', impact: 'Pan-India Ethnic & Handloom Surge' },
  { name: 'Diwali & Chhath Puja Mahotsav', month: 10, day: 20, countryCodes: ['IN'], surgeMultiplier: '4.8x', impact: 'National Peak Festive Surge' },
  { name: 'Christmas & Year-End Mega Drop', month: 12, day: 25, countryCodes: ['IN', 'US', 'GB', 'CA', 'AU', 'DE'], surgeMultiplier: '3.6x', impact: 'Global Year-End Gifting Surge' },
];

function resolveAstronomicalSeason(now: Date, lat: number): string {
  const m = now.getMonth() + 1;
  const northern = lat >= 0;
  if (northern) {
    if (m >= 3 && m <= 5) return 'Spring / Pre-Summer';
    if (m >= 6 && m <= 8) return 'Monsoon / Summer';
    if (m >= 9 && m <= 11) return 'Autumn';
    return 'Winter';
  }
  if (m >= 3 && m <= 5) return 'Autumn';
  if (m >= 6 && m <= 8) return 'Winter';
  if (m >= 9 && m <= 11) return 'Spring';
  return 'Summer';
}

function daysBetweenDates(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / (1000 * 60 * 60 * 24));
}

function wmoCondition(code: number): string {
  if (code === 0) return 'Clear Skies';
  if (code <= 3) return 'Partly Cloudy';
  if (code === 45 || code === 48) return 'Fog / Low Visibility';
  if (code >= 51 && code <= 67) return 'Rain / Showers';
  if (code >= 71 && code <= 77) return 'Snowfall';
  if (code >= 80 && code <= 82) return 'Rain Showers';
  if (code >= 85 && code <= 86) return 'Snow Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Overcast';
}

// --- In-memory caches (weather/geocode/holidays are slow+rate-limited; coords rounded) ---
const GEOCODE_TTL_MS = 24 * 60 * 60 * 1000;
const WEATHER_TTL_MS = 15 * 60 * 1000;
const HOLIDAY_TTL_MS = 24 * 60 * 60 * 1000;
const geocodeCache = new Map<string, { at: number; value: any }>();
const weatherCache = new Map<string, { at: number; value: any }>();
const holidayCache = new Map<string, { at: number; value: any[] }>();

function cacheGet<T>(map: Map<string, { at: number; value: T }>, key: string, ttl: number): T | undefined {
  const hit = map.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  if (hit) map.delete(key);
  return undefined;
}

async function cachedReverseGeocode(lat: number, lng: number) {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const hit = cacheGet(geocodeCache, key, GEOCODE_TTL_MS);
  if (hit !== undefined) return hit;
  const value = await reverseGeocodeGps(lat, lng);
  geocodeCache.set(key, { at: Date.now(), value });
  return value;
}

async function fetchWeatherWithForecast(lat: number, lng: number): Promise<any | null> {
  const key = `${lat.toFixed(1)},${lng.toFixed(1)}`;
  const hit = cacheGet(weatherCache, key, WEATHER_TTL_MS);
  if (hit !== undefined) return hit;
  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,uv_index_max&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m&forecast_days=7&timezone=auto`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return null;
    const value = await res.json();
    weatherCache.set(key, { at: Date.now(), value });
    return value;
  } catch {
    return null;
  }
}

async function fetchPublicHolidays(countryCode: string, year: number): Promise<any[]> {
  const key = `${countryCode}-${year}`;
  const hit = cacheGet(holidayCache, key, HOLIDAY_TTL_MS);
  if (hit !== undefined) return hit;
  try {
    const res = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/${encodeURIComponent(countryCode)}`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return [];
    const value = (await res.json()) as any[];
    const list = Array.isArray(value) ? value : [];
    holidayCache.set(key, { at: Date.now(), value: list });
    return list;
  } catch {
    return [];
  }
}

const IN_STATE_CODES: Record<string, string> = {
  maharashtra: 'MH', delhi: 'DL', karnataka: 'KA', 'tamil nadu': 'TN', 'west bengal': 'WB',
  gujarat: 'GJ', rajasthan: 'RJ', 'uttar pradesh': 'UP', 'madhya pradesh': 'MP', bihar: 'BR',
  'andhra pradesh': 'AP', telangana: 'TS', kerala: 'KL', punjab: 'PB', haryana: 'HR',
  odisha: 'OD', assam: 'AS', jharkhand: 'JH', chhattisgarh: 'CG', uttarakhand: 'UK',
  'himachal pradesh': 'HP', goa: 'GA', 'jammu and kashmir': 'JK', ladakh: 'LA',
};

function formatCoords(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lng).toFixed(2)}°${lngDir}`;
}

async function reverseGeocodeGps(lat: number, lng: number): Promise<{
  city?: string;
  state?: string;
  country?: string;
  countryCode?: string;
} | null> {
  // 1. Primary: OpenStreetMap Nominatim Reverse Geocode (accurate city/town/district)
  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=10&addressdetails=1`,
      {
        headers: { 'User-Agent': 'SellerHub-Commerce-OS/1.0' },
        signal: AbortSignal.timeout(3500),
      }
    );
    if (nomRes.ok) {
      const nom: any = await nomRes.json();
      const addr = nom?.address || {};
      const city = addr.city || addr.town || addr.village || addr.municipality || addr.state_district || addr.county;
      const state = addr.state || addr.region;
      const country = addr.country;
      const countryCode = addr.country_code ? String(addr.country_code).toUpperCase() : undefined;
      if (city || state) {
        return { city, state, country, countryCode };
      }
    }
  } catch {
    // fallback to BigDataCloud
  }

  // 2. Secondary: BigDataCloud Reverse Geocode Client Open API
  try {
    const bdcRes = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=en`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (bdcRes.ok) {
      const geo: any = await bdcRes.json();
      const city = geo?.city || geo?.locality;
      const state = geo?.principalSubdivision;
      const country = geo?.countryName;
      const countryCode = geo?.countryCode ? String(geo.countryCode).toUpperCase() : undefined;
      if (city || state) {
        return { city, state, country, countryCode };
      }
    }
  } catch {
    // ignore
  }

  return null;
}

export async function getSeasonalAndFestivalIntelligence(params: {
  storeId: string;
  lat?: number;
  lng?: number;
  clientIp?: string;
  now?: Date;
}): Promise<SeasonalIntelligenceResult> {
  const now = params.now || new Date();
  const store = db.stores.find((s) => s.id === params.storeId || s.slug === params.storeId);

  const hasExplicitGps =
    typeof params.lat === 'number' &&
    typeof params.lng === 'number' &&
    isFinite(params.lat) &&
    isFinite(params.lng) &&
    Math.abs(params.lat) <= 90 &&
    Math.abs(params.lng) <= 180;

  let lat = hasExplicitGps ? Number(params.lat) : (store?.address?.coordinates?.lat ?? 28.6139);
  let lng = hasExplicitGps ? Number(params.lng) : (store?.address?.coordinates?.lng ?? 77.209);
  let locationSource: 'gps' | 'ip' | 'store_profile' = hasExplicitGps ? 'gps' : 'store_profile';

  let city = hasExplicitGps ? '' : (store?.address?.city || '');
  let state = hasExplicitGps ? '' : (store?.address?.state || '');
  let country = hasExplicitGps ? '' : (store?.address?.country || 'India');
  let countryCode = 'IN';

  // 0. Without explicit GPS, geolocate the CLIENT ip (passed by the route from
  // x-forwarded-for) — never the server's own IP. Store profile remains the fallback.
  const clientIp = String(params.clientIp || '').trim();
  const isPublicIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(clientIp) && !/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(clientIp) && clientIp !== '::1';
  if (!hasExplicitGps && isPublicIp) {
    try {
      const ipRes = await fetch(`https://ipwho.is/${encodeURIComponent(clientIp)}`, { signal: AbortSignal.timeout(2500) });
      if (ipRes.ok) {
        const ipData: any = await ipRes.json();
        if (ipData?.success !== false && typeof ipData?.latitude === 'number' && typeof ipData?.longitude === 'number') {
          lat = ipData.latitude;
          lng = ipData.longitude;
          locationSource = 'ip';
          if (ipData.city) city = ipData.city;
          if (ipData.region) state = ipData.region;
          if (ipData.country) country = ipData.country;
          if (ipData.country_code) countryCode = String(ipData.country_code).toUpperCase();
        }
      }
    } catch {
      // keep store-profile fallback
    }
  }

  // 0b. Automatic seller-location resolution: if neither GPS nor client-IP produced
  // coordinates, forward-geocode the store's own profile address (settings row) so
  // alerts work automatically based on seller location with no browser prompt.
  const hasStoreCoords = Number.isFinite(store?.address?.coordinates?.lat) && Number.isFinite(store?.address?.coordinates?.lng);
  if (!hasExplicitGps && locationSource === 'store_profile' && !hasStoreCoords) {
    try {
      const { settingsService } = await import('../data/settings');
      const settings: any = await settingsService.get(undefined, params.storeId).catch(() => null);
      const addrText = [settings?.address, city, state].filter(Boolean).join(', ').trim();
      if (addrText) {
        const cacheKey = `q:${addrText.toLowerCase()}`;
        let fwd = cacheGet(geocodeCache, cacheKey, GEOCODE_TTL_MS);
        if (fwd === undefined) {
          try {
            const fRes = await fetch(
              `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(addrText)}`,
              { headers: { 'User-Agent': 'SellerHub-Commerce-OS/1.0' }, signal: AbortSignal.timeout(3500) }
            );
            if (fRes.ok) {
              const arr: any[] = await fRes.json();
              const first = Array.isArray(arr) ? arr[0] : null;
              if (first && Number.isFinite(Number(first.lat)) && Number.isFinite(Number(first.lon))) {
                fwd = {
                  city: first.address?.city || first.address?.town || first.display_name?.split(',')[0],
                  state: first.address?.state,
                  country: first.address?.country,
                  countryCode: first.address?.country_code ? String(first.address.country_code).toUpperCase() : undefined,
                  lat: Number(first.lat),
                  lng: Number(first.lon),
                } as any;
              }
            }
          } catch {}
          geocodeCache.set(cacheKey, { at: Date.now(), value: fwd as any });
        }
        if (fwd?.lat != null && fwd?.lng != null) {
          lat = fwd.lat;
          lng = fwd.lng;
          if (fwd.city && !city) city = fwd.city;
          if (fwd.state && !state) state = fwd.state;
          if (fwd.country) country = fwd.country;
          if (fwd.countryCode) countryCode = fwd.countryCode;
        }
      }
    } catch {
      // keep existing fallbacks
    }
  }

  // 1. Reverse-geocode lat/lng into exact city, state, countryCode (cached)
  if (hasExplicitGps || !city) {
    const resolved = await cachedReverseGeocode(lat, lng);
    if (resolved) {
      if (resolved.city) city = resolved.city;
      if (resolved.state) state = resolved.state;
      if (resolved.country) country = resolved.country;
      if (resolved.countryCode) countryCode = resolved.countryCode;
    }
  }

  const coordsLabel = formatCoords(lat, lng);
  if (!city) city = `GPS (${coordsLabel})`;
  if (!country) country = countryCode;

  // 2. Real-time Weather & Seasonal Advisory via Open-Meteo Open API
  let weatherTemp = '24.0°C';
  let numericTemp = 24.0;
  let weatherCondition = 'Clear Sky';
  let windSpeed = '8.0 km/h';
  let numericWind = 8.0;
  let weatherCode = 0;

  const dailyForecast: SeasonalIntelligenceResult['forecast']['daily'] = [];
  let humidityPercent: number | null = null;
  let feelsLikeC: number | null = null;
  let windDirectionDeg: number | null = null;
  let pressureHpa: number | null = null;
  let sunrise: string | null = null;
  let sunset: string | null = null;
  let uvIndexMaxToday: number | null = null;
  const hourlyNext24: SeasonalIntelligenceResult['hourly'] = [];
  const wData: any = await fetchWeatherWithForecast(lat, lng);
  if (wData) {
    const current = wData.current || wData.current_weather;
    if (current) {
      numericTemp = Number(current.temperature_2m ?? current.temperature ?? 24);
      numericWind = Number(current.wind_speed_10m ?? current.windspeed ?? 8);
      weatherCode = Number(current.weather_code ?? current.weathercode ?? 0);
      weatherTemp = `${numericTemp}°C`;
      windSpeed = `${numericWind} km/h`;
      weatherCondition = wmoCondition(weatherCode);
      const hum = Number(current.relative_humidity_2m);
      humidityPercent = Number.isFinite(hum) ? Math.round(hum) : null;
      const feels = Number(current.apparent_temperature);
      feelsLikeC = Number.isFinite(feels) ? Math.round(feels * 10) / 10 : null;
      const wdir = Number(current.wind_direction_10m);
      windDirectionDeg = Number.isFinite(wdir) ? Math.round(wdir) : null;
      const pres = Number(current.pressure_msl);
      pressureHpa = Number.isFinite(pres) ? Math.round(pres) : null;
    }
    const daily = wData.daily;
    if (Array.isArray(daily?.time) && daily.time.length > 0) {
      sunrise = daily.sunrise?.[0] ? String(daily.sunrise[0]) : null;
      sunset = daily.sunset?.[0] ? String(daily.sunset[0]) : null;
      const uv = Number(daily.uv_index_max?.[0]);
      uvIndexMaxToday = Number.isFinite(uv) ? Math.round(uv * 10) / 10 : null;
    }
    const hourly = wData.hourly;
    if (Array.isArray(hourly?.time)) {
      const nowMs = now.getTime();
      for (let i = 0; i < hourly.time.length && hourlyNext24.length < 24; i++) {
        const t = new Date(hourly.time[i]);
        if (Number.isNaN(t.getTime()) || t.getTime() < nowMs - 3600000) continue;
        const code = Number(hourly.weather_code?.[i] ?? 0);
        const prob = Number(hourly.precipitation_probability?.[i]);
        hourlyNext24.push({
          time: String(hourly.time[i]),
          tempC: Math.round(Number(hourly.temperature_2m?.[i] ?? numericTemp)),
          weatherCode: code,
          condition: wmoCondition(code),
          precipProb: Number.isFinite(prob) ? Math.round(prob) : null,
          windKmh: Math.round(Number(hourly.wind_speed_10m?.[i] ?? numericWind)),
        });
      }
    }
    if (Array.isArray(daily?.time)) {
      for (let i = 0; i < daily.time.length; i++) {
        const code = Number(daily.weather_code?.[i] ?? 0);
        dailyForecast.push({
          date: String(daily.time[i]),
          tempMaxC: Number(daily.temperature_2m_max?.[i] ?? numericTemp),
          tempMinC: Number(daily.temperature_2m_min?.[i] ?? numericTemp),
          precipitationMm: Number(daily.precipitation_sum?.[i] ?? 0),
          weatherCode: code,
          condition: wmoCondition(code),
          precipitationProbability: (() => {
            const p = Number(daily.precipitation_probability_max?.[i]);
            return Number.isFinite(p) ? Math.round(p) : null;
          })(),
        });
      }
    }
  }

  const seasonName = resolveAstronomicalSeason(now, lat);
  let hasSeasonalAlert = false;
  let seasonalAlertTitle: string | null = null;
  let seasonalAlertMessage = `No seasonal weather alerts are available for ${city}${state ? `, ${state}` : ''}.`;
  let logisticsImpact = 'Surface & Air corridors operating normally';
  let riskLevel = 'Clear • No Active Weather Alert';

  if (weatherCode >= 95 || numericWind >= 40) {
    hasSeasonalAlert = true;
    seasonalAlertTitle = `Severe Weather & Transit Advisory (${city})`;
    seasonalAlertMessage = `${weatherCondition} (${weatherTemp}, wind ${windSpeed}) detected near ${city}${state ? `, ${state}` : ''}. Expect minor courier dispatch delays.`;
    logisticsImpact = 'Possible +6h–12h surface/air transit delay in affected corridors';
    riskLevel = 'Moderate Weather Alert';
  } else if (weatherCode >= 51) {
    hasSeasonalAlert = true;
    seasonalAlertTitle = `Rain & Packaging Advisory (${city})`;
    seasonalAlertMessage = `${weatherCondition} (${weatherTemp}) around ${city}${state ? `, ${state}` : ''}. Recommend waterproof outer packaging.`;
    logisticsImpact = 'Use moisture-sealed polybags for surface shipments';
    riskLevel = 'Advisory • Rain Watch';
  } else if (numericTemp >= 40) {
    hasSeasonalAlert = true;
    seasonalAlertTitle = `Extreme Heat Advisory (${city})`;
    seasonalAlertMessage = `High temperature (${weatherTemp}) in ${city}${state ? `, ${state}` : ''}. Protect heat-sensitive goods.`;
    logisticsImpact = 'Prioritize morning pickups & insulated transit';
    riskLevel = 'Heat Advisory';
  } else if (numericTemp <= 5) {
    hasSeasonalAlert = true;
    seasonalAlertTitle = `Cold Wave Advisory (${city})`;
    seasonalAlertMessage = `Low temperature (${weatherTemp}) in ${city}${state ? `, ${state}` : ''}.`;
    logisticsImpact = 'Morning fog may delay early surface linehauls';
    riskLevel = 'Cold Wave Advisory';
  }

  // 3. Real-time Public Holiday & Festival Filtering via Nager.Date Open API + Regional Calendar
  const candidateEvents: Array<{ name: string; dateStr: string; diffDays: number; region: string; surge: string; impact: string }> = [];

  try {
    const yearsToFetch = now.getMonth() === 11 ? [now.getFullYear(), now.getFullYear() + 1] : [now.getFullYear()];
    const holidayLists = await Promise.all(yearsToFetch.map((y) => fetchPublicHolidays(countryCode, y)));
    const stateCode = IN_STATE_CODES[state.trim().toLowerCase()];
    for (const holidays of holidayLists) {
      for (const h of holidays) {
        if (!h?.date || !h?.name) continue;
        const counties: string[] = Array.isArray(h.counties) ? h.counties : [];
        if (counties.length > 0 && state && !h.global) {
          const stateMatch = counties.some((c) => {
            const token = c.split('-').pop()?.toUpperCase();
            return (stateCode && token === stateCode) || c.toLowerCase().includes(state.trim().toLowerCase());
          });
          if (!stateMatch) continue;
        }
        const hDate = new Date(h.date + 'T00:00:00');
        const diff = daysBetweenDates(now, hDate);
        if (diff >= -1 && diff <= 45) {
          candidateEvents.push({
            name: h.localName || h.name,
            dateStr: h.date,
            diffDays: diff,
            region: h.global ? `${country} (National)` : `${state || city}, ${country}`,
            surge: '2.5x Velocity',
            impact: 'Public Holiday Demand & Courier Cutoff Watch',
          });
        }
      }
    }
  } catch {
    // fallback to regional calendar check below
  }

  for (const fest of REGIONAL_FESTIVAL_CALENDAR) {
    if (!fest.countryCodes.includes(countryCode)) continue;
    if (fest.regions && fest.regions.length > 0) {
      const matchesState = fest.regions.some((r) => state.toLowerCase().includes(r.toLowerCase()));
      if (!matchesState) continue;
    }
    const festDate = new Date(now.getFullYear(), fest.month - 1, fest.day);
    const diff = daysBetweenDates(now, festDate);
    if (diff >= -1 && diff <= 45) {
      const iso = festDate.toISOString().slice(0, 10);
      if (!candidateEvents.some((e) => e.name.toLowerCase() === fest.name.toLowerCase())) {
        candidateEvents.push({
          name: fest.name,
          dateStr: iso,
          diffDays: diff,
          region: fest.regions ? `${state || city}, ${country}` : `${country} (National)`,
          surge: `${fest.surgeMultiplier} Velocity`,
          impact: fest.impact,
        });
      }
    }
  }

  candidateEvents.sort((a, b) => a.diffDays - b.diffDays);

  const activeEvent = candidateEvents.find((e) => e.diffDays >= -1 && e.diffDays <= 3) || null;
  const hasFestivalAlert = Boolean(activeEvent);
  const locDisplay = [city, state].filter(Boolean).join(', ');
  const festivalAlertMessage = activeEvent
    ? `${activeEvent.name} active around ${locDisplay} (${activeEvent.dateStr}).`
    : `No festival or holiday alerts are available for ${locDisplay}.`;

  // Sales velocity + 7-day forecast from trailing orders (festival uplift applied per forecast day)
  let salesVelocity: SeasonalIntelligenceResult['salesVelocity'] = {
    ordersLast30Days: 0,
    revenueLast30DaysInr: 0,
    avgDailyRevenueInr: 0,
    avgDailyOrders: 0,
    trendPercent: 0,
    forecastNext7Days: [],
    methodology: 'No orders found for this store yet.',
  };
  try {
    const { ordersService } = await import('../data/orders');
    const allOrders: any[] = await ordersService.list().catch(() => []);
    const storeOrders = allOrders.filter((o: any) => {
      if (!o?.storeId) return false;
      const status = String(o.status || '').toUpperCase();
      if (status.includes('CANCEL')) return false;
      const oid = String(o.storeId).toLowerCase();
      const target = String(params.storeId).toLowerCase();
      return oid === target || oid === `store_${target}` || oid.replace(/^store_/, '') === target.replace(/^store_/, '');
    });
    const DAY = 86400000;
    const inWindow = (o: any, daysAgo: number, daysAgoEnd = 0) => {
      const t = o.createdAt ? new Date(o.createdAt).getTime() : NaN;
      if (!Number.isFinite(t)) return false;
      const age = now.getTime() - t;
      return age >= daysAgoEnd * DAY && age <= daysAgo * DAY;
    };
    const last30 = storeOrders.filter((o) => inWindow(o, 30));
    const prior30 = storeOrders.filter((o) => inWindow(o, 60, 30));
    const revenueOf = (list: any[]) => list.reduce((n, o) => n + (Number(o.total) || 0), 0);
    const rev30 = revenueOf(last30);
    const revPrior = revenueOf(prior30);
    const avgDailyRevenueInr = Math.round(rev30 / 30);
    const trendPercent = revPrior > 0 ? Math.round(((rev30 - revPrior) / revPrior) * 1000) / 10 : 0;

    const surgeForDate = (dateStr: string): { multiplier: number; festival?: string } => {
      const ev = candidateEvents.find((e) => e.dateStr === dateStr);
      if (!ev) return { multiplier: 1 };
      const surge = parseFloat(String(ev.surge)) || 2.5;
      // Demand surge is partly captured by baselines; apply half the excess, capped at 2.5x.
      return { multiplier: Math.min(2.5, 1 + (surge - 1) * 0.5), festival: ev.name };
    };
    const forecastNext7Days = dailyForecast.slice(0, 7).map((d) => {
      const { multiplier, festival } = surgeForDate(d.date);
      return {
        date: d.date,
        predictedRevenueInr: Math.round(avgDailyRevenueInr * multiplier),
        ...(festival ? { festival } : {}),
      };
    });

    salesVelocity = {
      ordersLast30Days: last30.length,
      revenueLast30DaysInr: Math.round(rev30),
      avgDailyRevenueInr,
      avgDailyOrders: Math.round((last30.length / 30) * 100) / 100,
      trendPercent,
      forecastNext7Days,
      methodology:
        'Trailing-30d average daily revenue from completed orders; festival days apply 1+(surge-1)*0.5 capped at 2.5x using the holiday calendar surge for that date.',
    };
  } catch {
    // keep zero-velocity fallback
  }

  // Courier SLA: base dispatch promise adjusted by live weather + festival proximity
  const weatherDelayHours = weatherCode >= 95 || numericWind >= 40 ? 12 : weatherCode >= 51 ? 6 : weatherCode >= 45 && weatherCode <= 48 ? 4 : numericTemp >= 40 ? 2 : 0;
  const festivalDelayHours = activeEvent ? 12 : candidateEvents.some((e) => e.diffDays >= 0 && e.diffDays <= 3) ? 6 : 0;
  const courierSla: SeasonalIntelligenceResult['courierSla'] = {
    baseHours: 48,
    weatherDelayHours,
    festivalDelayHours,
    effectiveHours: 48 + weatherDelayHours + festivalDelayHours,
    advisory:
      festivalDelayHours > 0
        ? `Festival/holiday surge near ${locDisplay}: plan +${festivalDelayHours}h courier buffer.`
        : weatherDelayHours > 0
          ? `Weather affecting ${city}: plan +${weatherDelayHours}h courier buffer and moisture-sealed packaging.`
          : 'Courier corridors operating on normal SLA.',
  };

  const result: SeasonalIntelligenceResult = {
    success: true,
    location: {
      city,
      state,
      country,
      countryCode,
      lat,
      lng,
      coordinates: coordsLabel,
      source: locationSource,
    },
    season: {
      name: seasonName,
      temperature: weatherTemp,
      weatherCondition,
      windSpeed,
      hasAlert: hasSeasonalAlert,
      alertTitle: seasonalAlertTitle,
      alertMessage: seasonalAlertMessage,
      logisticsImpact,
      advisory: hasSeasonalAlert
        ? seasonalAlertMessage
        : 'All regional courier hubs operating on normal schedule.',
      riskLevel,
      liveData: Boolean(wData),
      humidityPercent,
      feelsLikeC,
      windDirectionDeg,
      pressureHpa,
    },
    sun: { sunrise, sunset, uvIndexMaxToday },
    hourly: hourlyNext24,
    hasFestivalAlert,
    festivalAlertMessage,
    activeFestival: activeEvent
      ? {
          name: activeEvent.name,
          date: activeEvent.dateStr,
          regionalEpicenter: activeEvent.region,
          surgeMultiplier: activeEvent.surge,
          courierSlaExtension: '+12 Hours buffer recommended on express manifests',
          status: 'Active Holiday / Festival Phase',
        }
      : null,
    upcomingFestivals: candidateEvents
      .filter((e) => e.diffDays > 0)
      .slice(0, 5)
      .map((e) => ({
        name: e.name,
        date: e.dateStr,
        region: e.region,
        impact: e.impact,
      })),
    forecast: { daily: dailyForecast },
    salesVelocity,
    courierSla,
    updatedAt: now.toISOString(),
  };

  // NOTE: this computation is intentionally side-effect free. Previously a visitor's
  // GPS/IP location overwrote the store's saved address on every visit — removed.

  return result;
}
