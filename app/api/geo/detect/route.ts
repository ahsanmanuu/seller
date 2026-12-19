import { NextRequest, NextResponse } from 'next/server';
import {
  detectLocationFromIp,
  extractPublicClientIp,
} from '@/lib/geo/reverse-geocode';
import { settingsService } from '@/lib/data/settings';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const clientIp = extractPublicClientIp(request.headers);
    const ipLoc = await detectLocationFromIp(clientIp);
    if (ipLoc && (ipLoc.city || ipLoc.state)) {
      return NextResponse.json(
        { success: true, ...ipLoc },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Fallback to active store profile coordinates/address if public IP lookup is unavailable (e.g. localhost)
    const rawStoreId = extractStoreIdFromRequest(request);
    if (rawStoreId) {
      const storeId = normalizeTenantStoreId(rawStoreId);
      const settings: any = await settingsService.get(undefined, storeId).catch(() => null);
      if (settings && (settings.city || settings.state || settings.address)) {
        const city = String(settings.city || '').trim();
        const state = String(settings.state || '').trim();
        const pincode = String(settings.pincode || '').trim();
        const lat = Number.isFinite(Number(settings.latitude)) ? Number(settings.latitude) : null;
        const lng = Number.isFinite(Number(settings.longitude)) ? Number(settings.longitude) : null;
        return NextResponse.json(
          {
            success: true,
            city,
            state,
            pincode,
            postalCode: pincode,
            country: String(settings.country || 'India'),
            countryCode: 'IN',
            formattedAddress: String(settings.address || [city, state].filter(Boolean).join(', ')),
            hub: `${city || state || 'Express'} Hub`,
            lat,
            lng,
            latitude: lat,
            longitude: lng,
            source: 'store_profile',
          },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Unable to auto-detect location from network IP without GPS permission.',
      },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Geo detection failed.' },
      { status: 500 }
    );
  }
}
