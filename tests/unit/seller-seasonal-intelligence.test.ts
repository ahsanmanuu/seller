import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSeasonalAndFestivalIntelligence } from '@/lib/intelligence/seasonal-festival-service';
import { db } from '../../src/db/database';

function jsonResponse(body: any) {
  return { ok: true, json: async () => body } as any;
}

function stubFetch(handler: (url: string) => any) {
  vi.stubGlobal('fetch', vi.fn(async (input: any) => {
    const url = String(input?.url || input);
    return handler(url);
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Seasonal & Festival Intelligence (lat/lng driven)', () => {
  it('uses explicit GPS for live weather + 7-day forecast and computes courier SLA', async () => {
    stubFetch((url) => {
      if (url.includes('open-meteo')) {
        return jsonResponse({
          current: { temperature_2m: 31.5, relative_humidity_2m: 64, apparent_temperature: 34.2, weather_code: 95, wind_speed_10m: 22, wind_direction_10m: 240, pressure_msl: 1008.4 },
          hourly: {
            time: ['2026-12-13T09:00', '2026-12-13T10:00', '2026-12-13T11:00'],
            temperature_2m: [30, 31, 32],
            weather_code: [95, 95, 61],
            precipitation_probability: [80, 85, 60],
            wind_speed_10m: [20, 22, 15],
          },
          daily: {
            time: ['2026-12-13', '2026-12-14'],
            weather_code: [95, 61],
            temperature_2m_max: [33, 29],
            temperature_2m_min: [24, 21],
            precipitation_sum: [12.4, 3.1],
            precipitation_probability_max: [88, 40],
          },
        });
      }
      if (url.includes('nominatim') || url.includes('bigdatacloud')) {
        return jsonResponse({ address: { city: 'Pune', state: 'Maharashtra', country: 'India', country_code: 'in' } });
      }
      if (url.includes('date.nager.at')) return jsonResponse([]);
      return jsonResponse({});
    });

    const result = await getSeasonalAndFestivalIntelligence({
      storeId: 'artisancrafts',
      lat: 18.52,
      lng: 73.86,
      now: new Date('2026-12-13T10:00:00'),
    });

    expect(result.location.source).toBe('gps');
    expect(result.location.city).toBe('Pune');
    expect(result.location.lat).toBe(18.52);
    expect(result.season.weatherCondition).toBe('Thunderstorm');
    expect(result.season.liveData).toBe(true);
    expect(result.forecast.daily.length).toBe(2);
    expect(result.forecast.daily[0].precipitationMm).toBe(12.4);
    expect(result.forecast.daily[0].precipitationProbability).toBe(88);
    expect(result.season.humidityPercent).toBe(64);
    expect(result.season.feelsLikeC).toBe(34.2);
    expect(result.season.windDirectionDeg).toBe(240);
    expect(result.season.pressureHpa).toBe(1008);
    expect(result.hourly.length).toBeGreaterThanOrEqual(1);
    expect(result.hourly[0].precipProb).toBeGreaterThanOrEqual(0);
    expect(result.courierSla.weatherDelayHours).toBe(12);
    expect(result.courierSla.effectiveHours).toBeGreaterThanOrEqual(60);
    expect(result.salesVelocity.methodology).toContain('Trailing-30d');
    expect(result.updatedAt).toBe(new Date('2026-12-13T10:00:00').toISOString());
  });

  it('rejects out-of-range GPS and falls back to store coords / client IP', async () => {
    const seenUrls: string[] = [];
    stubFetch((url) => {
      seenUrls.push(url);
      if (url.includes('open-meteo')) {
        return jsonResponse({ current: { temperature_2m: 20, weather_code: 0, wind_speed_10m: 5 }, daily: { time: [], weather_code: [], temperature_2m_max: [], temperature_2m_min: [], precipitation_sum: [] } });
      }
      if (url.includes('ipwho.is')) {
        return jsonResponse({ success: true, latitude: 19.076, longitude: 72.8777, city: 'Mumbai', region: 'Maharashtra', country: 'India', country_code: 'IN' });
      }
      if (url.includes('nominatim') || url.includes('bigdatacloud')) return jsonResponse({ address: {} });
      if (url.includes('date.nager.at')) return jsonResponse([]);
      return jsonResponse({});
    });

    const result = await getSeasonalAndFestivalIntelligence({
      storeId: 'artisancrafts',
      lat: 999,
      lng: 999,
      clientIp: '103.42.1.1',
      now: new Date('2026-12-13T10:00:00'),
    });

    expect(result.location.source).toBe('ip');
    expect(result.location.city).toBe('Mumbai');
    expect(seenUrls.some((u) => u.includes('ipwho.is/103.42.1.1'))).toBe(true);
    expect(seenUrls.some((u) => u.includes('open-meteo') && u.includes('19.076'))).toBe(true);
  });

  it('does not mutate the stored store address on GPS visits', async () => {
    stubFetch((url) => {
      if (url.includes('open-meteo')) {
        return jsonResponse({ current: { temperature_2m: 22, weather_code: 0, wind_speed_10m: 4 }, daily: { time: [], weather_code: [], temperature_2m_max: [], temperature_2m_min: [], precipitation_sum: [] } });
      }
      if (url.includes('nominatim') || url.includes('bigdatacloud')) {
        return jsonResponse({ address: { city: 'Elsewhere', state: 'Goa', country: 'India', country_code: 'in' } });
      }
      if (url.includes('date.nager.at')) return jsonResponse([]);
      return jsonResponse({});
    });

    const store: any = (db.stores || []).find((s: any) => s.id === 'artisancrafts' || s.slug === 'artisancrafts');
    const before = store ? JSON.stringify(store.address || null) : null;

    await getSeasonalAndFestivalIntelligence({
      storeId: 'artisancrafts',
      lat: 15.49,
      lng: 73.82,
      now: new Date('2026-12-13T10:00:00'),
    });

    if (store) expect(JSON.stringify(store.address || null)).toBe(before);
  });
});
