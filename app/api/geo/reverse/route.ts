import { NextRequest, NextResponse } from 'next/server';
import {
  detectLocationFromIp,
  extractPublicClientIp,
  reverseGeocodeCoordinates,
} from '@/lib/geo/reverse-geocode';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const latRaw = sp.get('lat') ?? sp.get('latitude');
    const lngRaw = sp.get('lon') ?? sp.get('lng') ?? sp.get('longitude');
    const lat = latRaw !== null ? Number(latRaw) : NaN;
    const lng = lngRaw !== null ? Number(lngRaw) : NaN;

    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      const resolved = await reverseGeocodeCoordinates(lat, lng);
      if (resolved) {
        return NextResponse.json(
          { success: true, ...resolved },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }
      return NextResponse.json(
        {
          success: true,
          city: '',
          state: '',
          pincode: '',
          postalCode: '',
          country: 'India',
          countryCode: 'IN',
          lat,
          lng,
          latitude: lat,
          longitude: lng,
          formattedAddress: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          hub: 'Express Hub',
          source: 'gps_coords_only',
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const clientIp = extractPublicClientIp(request.headers);
    const ipLoc = await detectLocationFromIp(clientIp);
    if (ipLoc) {
      return NextResponse.json(
        { success: true, ...ipLoc },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Valid lat/lon coordinates are required for reverse geocoding.' },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Reverse geocoding failed.' },
      { status: 500 }
    );
  }
}
