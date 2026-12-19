import { describe, it, expect, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import nextConfig from '../../next.config.mjs';
import { prisma } from '../../lib/prisma';
import { settingsService } from '../../lib/data/settings';
import { cleanCityName, extractLocationPayload } from '../../lib/geo/reverse-geocode';
import { persistSellerLocationEverywhere } from '../../lib/geo/persist-location';
import { upsertBuyerAddress, listBuyerAddresses, deleteBuyerAddress } from '../../lib/data/addresses';
import { registerSellerAndStore } from '../../lib/auth/seller-auth';

const createdStoreIds: string[] = [];
const createdAddressIds: string[] = [];

afterAll(async () => {
  for (const id of createdAddressIds) {
    await deleteBuyerAddress(id).catch(() => null);
  }
  for (const storeId of createdStoreIds) {
    try { await prisma.storeSettings.deleteMany({ where: { storeId } }); } catch {}
    try { await prisma.blueprintRecord.deleteMany({ where: { storeId } }); } catch {}
    try { await prisma.store.deleteMany({ where: { id: storeId } }); } catch {}
  }
  const dbPath = path.resolve(process.cwd(), 'data', 'db.json');
  try {
    if (fs.existsSync(dbPath)) {
      const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
      if (Array.isArray(parsed.stores)) {
        parsed.stores = parsed.stores.filter((s: any) => !createdStoreIds.includes(s.id));
        fs.writeFileSync(dbPath, JSON.stringify(parsed, null, 2));
      }
    }
  } catch {}
});

describe('GPS & Persistent Multi-Tenant Location Architecture', () => {
  it('allows same-origin browser geolocation in Next.js Permissions-Policy header', async () => {
    const hdrs = await nextConfig.headers!();
    const globalRule = hdrs.find((h) => h.source === '/:path*');
    const perm = globalRule?.headers.find((x) => x.key === 'Permissions-Policy');
    expect(perm?.value).toContain('geolocation=(self)');
    expect(perm?.value).not.toContain('geolocation=()');
  });

  it('normalizes city names and extracts coordinates + postal payloads accurately', () => {
    expect(cleanCityName('Bengaluru Urban District')).toBe('Bengaluru');
    expect(cleanCityName('Jaipur Division')).toBe('Jaipur');
    expect(cleanCityName('Mumbai Suburban')).toBe('Mumbai');

    const extracted = extractLocationPayload({
      city: 'Lucknow District',
      state: 'Uttar Pradesh',
      pincode: '226001',
      lat: 26.8467,
      lng: 80.9462,
      street: 'Hazratganj Main Rd',
    });
    expect(extracted).not.toBeNull();
    expect(extracted!.city).toBe('Lucknow');
    expect(extracted!.state).toBe('Uttar Pradesh');
    expect(extracted!.pincode).toBe('226001');
    expect(extracted!.latitude).toBeCloseTo(26.8467, 4);
    expect(extracted!.longitude).toBeCloseTo(80.9462, 4);
  });

  it('persists seller registration location across Store, StoreSettings, db.json, and live location updates', async () => {
    const uniq = Date.now().toString(36);
    const storeSlug = `gps-test-store-${uniq}`;
    createdStoreIds.push(storeSlug);

    const reg = await registerSellerAndStore({
      storeName: `GPS Test Store ${uniq}`,
      slug: storeSlug,
      email: `gps-seller-${uniq}@example.com`,
      mobile: '9876543210',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      agreementAccepted: true,
      city: 'Indore District',
      state: 'Madhya Pradesh',
      pincode: '452001',
      country: 'India',
      address: 'Rajwada Square, Indore',
      latitude: 22.7196,
      longitude: 75.8577,
    });

    expect(reg.success).toBe(true);
    expect(reg.store?.address?.city).toBe('Indore');
    expect(reg.store?.address?.lat).toBeCloseTo(22.7196, 4);

    const dbStore: any = await prisma.store.findUnique({ where: { id: storeSlug } });
    expect(dbStore?.city).toBe('Indore');
    expect(dbStore?.state).toBe('Madhya Pradesh');
    expect(dbStore?.pincode).toBe('452001');
    expect(dbStore?.latitude).toBeCloseTo(22.7196, 4);

    const st: any = await settingsService.get(undefined, storeSlug);
    expect(st?.city).toBe('Indore');
    expect(st?.pincode).toBe('452001');
    expect(st?.longitude).toBeCloseTo(75.8577, 4);

    // Update live location (simulating seller dashboard GPS re-lock)
    await persistSellerLocationEverywhere(storeSlug, {
      address: 'Vijay Nagar, Indore',
      street: 'Vijay Nagar',
      city: 'Indore',
      state: 'Madhya Pradesh',
      pincode: '452010',
      country: 'India',
      latitude: 22.7533,
      longitude: 75.8937,
    });

    const refreshedStore: any = await prisma.store.findUnique({ where: { id: storeSlug } });
    expect(refreshedStore?.pincode).toBe('452010');
    expect(refreshedStore?.latitude).toBeCloseTo(22.7533, 4);
  });

  it('persists buyer live GPS latitude/longitude during address save and retrieval', async () => {
    const uniq = Date.now().toString(36);
    const email = `gps-buyer-${uniq}@example.com`;
    const saveRes = await upsertBuyerAddress({
      customerEmail: email,
      storeId: 'artisancrafts',
      recipientName: 'Aarav Sharma',
      phone: '9876543210',
      addressLine1: 'MI Road, Panch Batti',
      city: 'Jaipur',
      state: 'Rajasthan',
      postalCode: '302001',
      country: 'India',
      latitude: 26.9154,
      longitude: 75.8189,
      isDefault: true,
    });

    expect(saveRes.success).toBe(true);
    expect(saveRes.address?.id).toBeTruthy();
    if (saveRes.address?.id) createdAddressIds.push(saveRes.address.id);
    expect(saveRes.address?.latitude).toBeCloseTo(26.9154, 4);
    expect(saveRes.address?.longitude).toBeCloseTo(75.8189, 4);

    const listed = await listBuyerAddresses(email);
    expect(listed.length).toBeGreaterThanOrEqual(1);
    expect(listed[0].latitude).toBeCloseTo(26.9154, 4);
    expect(listed[0].longitude).toBeCloseTo(75.8189, 4);
  });
});
