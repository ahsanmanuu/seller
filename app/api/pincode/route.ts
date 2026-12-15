import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const PIN_PREFIX_DIRECTORY: Array<{
  prefix: string;
  state: string;
  city: string;
  lat: number;
  lon: number;
}> = [
  { prefix: '11', state: 'Delhi', city: 'New Delhi', lat: 28.6139, lon: 77.209 },
  { prefix: '12', state: 'Haryana', city: 'Gurugram', lat: 28.4595, lon: 77.0266 },
  { prefix: '13', state: 'Haryana', city: 'Ambala', lat: 30.3782, lon: 76.7767 },
  { prefix: '14', state: 'Punjab', city: 'Ludhiana', lat: 30.901, lon: 75.8573 },
  { prefix: '15', state: 'Punjab', city: 'Bathinda', lat: 30.211, lon: 74.9455 },
  { prefix: '16', state: 'Chandigarh', city: 'Chandigarh', lat: 30.7333, lon: 76.7794 },
  { prefix: '17', state: 'Himachal Pradesh', city: 'Shimla', lat: 31.1048, lon: 77.1734 },
  { prefix: '18', state: 'Jammu and Kashmir', city: 'Jammu', lat: 32.7266, lon: 74.857 },
  { prefix: '19', state: 'Jammu and Kashmir', city: 'Srinagar', lat: 34.0837, lon: 74.7973 },
  { prefix: '20', state: 'Uttar Pradesh', city: 'Noida', lat: 28.5355, lon: 77.391 },
  { prefix: '21', state: 'Uttar Pradesh', city: 'Prayagraj', lat: 25.4358, lon: 81.8463 },
  { prefix: '22', state: 'Uttar Pradesh', city: 'Lucknow', lat: 26.8467, lon: 80.9462 },
  { prefix: '23', state: 'Uttar Pradesh', city: 'Varanasi', lat: 25.3176, lon: 82.9739 },
  { prefix: '24', state: 'Uttar Pradesh', city: 'Moradabad', lat: 28.8386, lon: 78.7733 },
  { prefix: '25', state: 'Uttar Pradesh', city: 'Meerut', lat: 28.9845, lon: 77.7064 },
  { prefix: '26', state: 'Uttarakhand', city: 'Dehradun', lat: 30.3165, lon: 78.0322 },
  { prefix: '27', state: 'Uttar Pradesh', city: 'Gorakhpur', lat: 26.7606, lon: 83.3732 },
  { prefix: '28', state: 'Uttar Pradesh', city: 'Agra', lat: 27.1767, lon: 78.0081 },
  { prefix: '30', state: 'Rajasthan', city: 'Jaipur', lat: 26.9124, lon: 75.7873 },
  { prefix: '31', state: 'Rajasthan', city: 'Udaipur', lat: 24.5854, lon: 73.7125 },
  { prefix: '32', state: 'Rajasthan', city: 'Kota', lat: 25.2138, lon: 75.8648 },
  { prefix: '33', state: 'Rajasthan', city: 'Bikaner', lat: 28.0229, lon: 73.3119 },
  { prefix: '34', state: 'Rajasthan', city: 'Jodhpur', lat: 26.2389, lon: 73.0243 },
  { prefix: '36', state: 'Gujarat', city: 'Rajkot', lat: 22.3039, lon: 70.8022 },
  { prefix: '37', state: 'Gujarat', city: 'Kutch', lat: 23.7337, lon: 69.8597 },
  { prefix: '38', state: 'Gujarat', city: 'Ahmedabad', lat: 23.0225, lon: 72.5714 },
  { prefix: '39', state: 'Gujarat', city: 'Surat', lat: 21.1702, lon: 72.8311 },
  { prefix: '40', state: 'Maharashtra', city: 'Mumbai', lat: 19.076, lon: 72.8777 },
  { prefix: '41', state: 'Maharashtra', city: 'Pune', lat: 18.5204, lon: 73.8567 },
  { prefix: '42', state: 'Maharashtra', city: 'Nashik', lat: 19.9975, lon: 73.7898 },
  { prefix: '43', state: 'Maharashtra', city: 'Chhatrapati Sambhajinagar', lat: 19.8762, lon: 75.3433 },
  { prefix: '44', state: 'Maharashtra', city: 'Nagpur', lat: 21.1458, lon: 79.0882 },
  { prefix: '45', state: 'Madhya Pradesh', city: 'Indore', lat: 22.7196, lon: 75.8577 },
  { prefix: '46', state: 'Madhya Pradesh', city: 'Bhopal', lat: 23.2599, lon: 77.4126 },
  { prefix: '47', state: 'Madhya Pradesh', city: 'Gwalior', lat: 26.2183, lon: 78.1828 },
  { prefix: '48', state: 'Madhya Pradesh', city: 'Jabalpur', lat: 23.1815, lon: 79.9864 },
  { prefix: '49', state: 'Chhattisgarh', city: 'Raipur', lat: 21.2514, lon: 81.6296 },
  { prefix: '50', state: 'Telangana', city: 'Hyderabad', lat: 17.385, lon: 78.4867 },
  { prefix: '51', state: 'Andhra Pradesh', city: 'Tirupati', lat: 13.6288, lon: 79.4192 },
  { prefix: '52', state: 'Andhra Pradesh', city: 'Vijayawada', lat: 16.5062, lon: 80.648 },
  { prefix: '53', state: 'Andhra Pradesh', city: 'Visakhapatnam', lat: 17.6868, lon: 83.2185 },
  { prefix: '56', state: 'Karnataka', city: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
  { prefix: '57', state: 'Karnataka', city: 'Mangaluru', lat: 12.9141, lon: 74.856 },
  { prefix: '58', state: 'Karnataka', city: 'Hubballi', lat: 15.3647, lon: 75.124 },
  { prefix: '59', state: 'Karnataka', city: 'Belagavi', lat: 15.8497, lon: 74.4977 },
  { prefix: '60', state: 'Tamil Nadu', city: 'Chennai', lat: 13.0827, lon: 80.2707 },
  { prefix: '61', state: 'Tamil Nadu', city: 'Thanjavur', lat: 10.787, lon: 79.1378 },
  { prefix: '62', state: 'Tamil Nadu', city: 'Madurai', lat: 9.9252, lon: 78.1198 },
  { prefix: '63', state: 'Tamil Nadu', city: 'Salem', lat: 11.6643, lon: 78.146 },
  { prefix: '64', state: 'Tamil Nadu', city: 'Coimbatore', lat: 11.0168, lon: 76.9558 },
  { prefix: '67', state: 'Kerala', city: 'Kozhikode', lat: 11.2588, lon: 75.7804 },
  { prefix: '68', state: 'Kerala', city: 'Kochi', lat: 9.9312, lon: 76.2673 },
  { prefix: '69', state: 'Kerala', city: 'Thiruvananthapuram', lat: 8.5241, lon: 76.9366 },
  { prefix: '70', state: 'West Bengal', city: 'Kolkata', lat: 22.5726, lon: 88.3639 },
  { prefix: '71', state: 'West Bengal', city: 'Howrah', lat: 22.5958, lon: 88.2636 },
  { prefix: '72', state: 'West Bengal', city: 'Midnapore', lat: 22.4257, lon: 87.3199 },
  { prefix: '73', state: 'West Bengal', city: 'Siliguri', lat: 26.7271, lon: 88.3953 },
  { prefix: '74', state: 'West Bengal', city: 'North 24 Parganas', lat: 22.6168, lon: 88.4029 },
  { prefix: '75', state: 'Odisha', city: 'Bhubaneswar', lat: 20.2961, lon: 85.8245 },
  { prefix: '76', state: 'Odisha', city: 'Cuttack', lat: 20.4625, lon: 85.883 },
  { prefix: '77', state: 'Odisha', city: 'Rourkela', lat: 22.2604, lon: 84.8536 },
  { prefix: '78', state: 'Assam', city: 'Guwahati', lat: 26.1445, lon: 91.7362 },
  { prefix: '79', state: 'Meghalaya', city: 'Shillong', lat: 25.5788, lon: 91.8933 },
  { prefix: '80', state: 'Bihar', city: 'Patna', lat: 25.5941, lon: 85.1376 },
  { prefix: '81', state: 'Bihar', city: 'Bhagalpur', lat: 25.2425, lon: 86.9842 },
  { prefix: '82', state: 'Bihar', city: 'Gaya', lat: 24.7914, lon: 85.0002 },
  { prefix: '83', state: 'Jharkhand', city: 'Ranchi', lat: 23.3441, lon: 85.3096 },
  { prefix: '84', state: 'Bihar', city: 'Muzaffarpur', lat: 26.1197, lon: 85.391 },
  { prefix: '85', state: 'Bihar', city: 'Purnia', lat: 25.7771, lon: 87.4753 },
];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const pinRaw = (searchParams.get('pin') || searchParams.get('pincode') || '').replace(/\s+/g, '').trim();
  const queryRaw = (searchParams.get('q') || '').trim();

  // Text query search (city or state)
  if (!pinRaw && queryRaw) {
    const qLower = queryRaw.toLowerCase();
    const matches = PIN_PREFIX_DIRECTORY.filter(
      (item) => item.city.toLowerCase().includes(qLower) || item.state.toLowerCase().includes(qLower)
    ).map((item) => ({
      pincode: `${item.prefix}0001`,
      city: item.city,
      district: item.city,
      state: item.state,
      country: 'India',
      lat: item.lat,
      lon: item.lon,
      serviceable: true,
      codAvailable: true,
      etaDays: '2 - 4 Business Days',
    }));

    return NextResponse.json({
      success: true,
      matches,
    });
  }

  if (!/^\d{6}$/.test(pinRaw)) {
    return NextResponse.json(
      { success: false, error: 'Please provide a valid 6-digit Indian PIN code.' },
      { status: 400 }
    );
  }

  // 1. Check DB cache first
  try {
    const cached = await (prisma as any).pincodeDirectory?.findUnique?.({
      where: { pincode: pinRaw },
    });
    if (cached) {
      return NextResponse.json({
        success: true,
        source: 'cache',
        pincode: cached.pincode,
        city: cached.city,
        district: cached.district || cached.city,
        state: cached.state,
        country: cached.country || 'India',
        lat: cached.latitude,
        lon: cached.longitude,
        serviceable: cached.serviceable,
        codAvailable: cached.codAvailable,
        etaDays: cached.etaDays,
        postOffices: JSON.parse(cached.postOffices || '[]'),
      });
    }
  } catch {
    // Table may not be migrated yet; continue to live lookup
  }

  const prefixMatch = PIN_PREFIX_DIRECTORY.find((p) => p.prefix === pinRaw.slice(0, 2));
  let city = prefixMatch?.city || '';
  let district = prefixMatch?.city || '';
  let state = prefixMatch?.state || '';
  let lat = prefixMatch?.lat ?? 26.9124;
  let lon = prefixMatch?.lon ?? 75.7873;
  let postOffices: string[] = [];

  // 2. Live India Post PIN lookup
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(`https://api.postalpincode.in/pincode/${pinRaw}`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    if (res.ok) {
      const payload = await res.json();
      const first = Array.isArray(payload) ? payload[0] : null;
      if (first && first.Status === 'Success' && Array.isArray(first.PostOffice) && first.PostOffice.length > 0) {
        const po = first.PostOffice[0];
        city = po.Block && po.Block !== 'NA' ? po.Block : po.District || city;
        district = po.District || city;
        state = po.State || state;
        postOffices = first.PostOffice.slice(0, 5).map((p: any) => p.Name).filter(Boolean);
      }
    }
  } catch {
    // Fallback to prefix directory
  }

  // 3. Optional Nominatim coordinate lookup for accurate map pin
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(pinRaw)}&country=India&format=json&limit=1`,
      {
        signal: ctrl.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'SellerHub-Storefront/1.0',
        },
      }
    );
    clearTimeout(timer);
    if (nomRes.ok) {
      const nomData = await nomRes.json();
      if (Array.isArray(nomData) && nomData[0]) {
        const parsedLat = parseFloat(nomData[0].lat);
        const parsedLon = parseFloat(nomData[0].lon);
        if (Number.isFinite(parsedLat) && Number.isFinite(parsedLon)) {
          lat = parsedLat;
          lon = parsedLon;
        }
      }
    }
  } catch {
    // Keep prefix coordinates
  }

  if (!city && !state) {
    return NextResponse.json(
      { success: false, error: `No postal circle found for PIN ${pinRaw}` },
      { status: 404 }
    );
  }

  const result = {
    success: true,
    source: 'live',
    pincode: pinRaw,
    city: city || district,
    district: district || city,
    state,
    country: 'India',
    lat,
    lon,
    serviceable: true,
    codAvailable: true,
    etaDays: '2 - 4 Business Days',
    postOffices,
  };

  // 4. Silently persist into DB cache
  try {
    await (prisma as any).pincodeDirectory?.upsert?.({
      where: { pincode: pinRaw },
      update: {
        city: result.city,
        district: result.district,
        state: result.state,
        latitude: result.lat,
        longitude: result.lon,
        postOffices: JSON.stringify(postOffices),
      },
      create: {
        pincode: pinRaw,
        city: result.city,
        district: result.district,
        state: result.state,
        country: 'India',
        latitude: result.lat,
        longitude: result.lon,
        serviceable: true,
        codAvailable: true,
        etaDays: '2 - 4 Business Days',
        postOffices: JSON.stringify(postOffices),
      },
    });
  } catch {
    // Non-blocking cache write
  }

  return NextResponse.json(result);
}
