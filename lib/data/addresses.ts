import fs from 'fs';
import path from 'path';
import { prisma } from '../prisma';
import { resolveRuntimeDataFile, atomicWriteJsonFile, LEGACY_FALLBACK_DIR } from './runtime-paths';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { emitRealtimeEvent } from '../realtime/event-bus';
import { safeSupabaseUpsert } from '../geo/persist-location';

export interface CustomerAddress {
  id: string;
  customerEmail: string;
  storeId: string;
  label: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

const FALLBACK_ADDRESSES_FILE = resolveRuntimeDataFile('addresses.json', [
  path.join(LEGACY_FALLBACK_DIR, 'addresses.json'),
]);

export function isValidIndianPin(pin?: string | null): boolean {
  const clean = String(pin || '').trim().replace(/\s+/g, '');
  return /^\d{6}$/.test(clean);
}

export function isValidPostalCode(pin?: string | null, country?: string | null): boolean {
  const clean = String(pin || '').trim().replace(/\s+/g, '');
  const isIndia = !country || /^india$/i.test(String(country).trim());
  if (isIndia) return isValidIndianPin(clean);
  return /^[A-Za-z0-9-]{2,12}$/.test(clean);
}

export function validateAddressPayload(raw: any): {
  valid: boolean;
  error?: string;
  missingFields?: Record<string, boolean>;
  normalized?: {
    id?: string;
    customerEmail: string;
    storeId: string;
    label: string;
    recipientName: string;
    phone: string;
    addressLine1: string;
    addressLine2: string;
    landmark: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    latitude: number | null;
    longitude: number | null;
    isDefault: boolean;
  };
} {
  const customerEmail = String(raw?.customerEmail || raw?.email || '').trim().toLowerCase();
  const storeId = String(raw?.storeId || 'artisancrafts').trim() || 'artisancrafts';
  const recipientName = String(raw?.recipientName || raw?.name || '').trim();
  const phone = String(raw?.phone || '').trim();
  const addressLine1 = String(raw?.addressLine1 || raw?.street || raw?.line1 || raw?.addr || '').trim();
  const addressLine2 = String(raw?.addressLine2 || '').trim();
  const landmark = String(raw?.landmark || '').trim();
  const city = String(raw?.city || '').trim();
  const state = String(raw?.state || '').trim();
  const postalCode = String(raw?.postalCode || raw?.pincode || '').trim().replace(/\s+/g, '');
  const country = String(raw?.country || 'India').trim() || 'India';
  const label = String(raw?.label || (city ? `Delivery (${city})` : 'Home')).trim();
  const latitude = typeof raw?.latitude === 'number' ? raw.latitude : (raw?.lat !== undefined ? Number(raw.lat) : null);
  const longitude = typeof raw?.longitude === 'number' ? raw.longitude : (raw?.lon !== undefined ? Number(raw.lon) : null);

  const isIndia = /^india$/i.test(country);
  const validPin = isValidPostalCode(postalCode, country);
  const missingFields = {
    recipientName: recipientName.length < 2,
    addressLine1: addressLine1.length < 3,
    city: city.length < 2,
    state: state.length < 2,
    postalCode: !validPin,
  };

  if (
    missingFields.recipientName ||
    missingFields.addressLine1 ||
    missingFields.city ||
    missingFields.state ||
    missingFields.postalCode
  ) {
    return {
      valid: false,
      error: !validPin
        ? isIndia
          ? 'Valid 6-digit PIN code and complete delivery address (recipient name, street, city, state) are required.'
          : 'Valid postal code and complete delivery address (recipient name, street, city, state) are required.'
        : 'Recipient name, street address, city, state, and postal code are required.',
      missingFields,
    };
  }

  if (phone && phone.replace(/[^0-9]/g, '').length < 7) {
    return {
      valid: false,
      error: 'Please enter a valid contact phone number.',
      missingFields: { ...missingFields, phone: true } as any,
    };
  }

  return {
    valid: true,
    normalized: {
      id: raw?.id ? String(raw.id).trim() : undefined,
      customerEmail,
      storeId,
      label,
      recipientName,
      phone,
      addressLine1,
      addressLine2,
      landmark,
      city,
      state,
      postalCode,
      country,
      latitude: latitude !== null && !Number.isNaN(latitude) ? latitude : null,
      longitude: longitude !== null && !Number.isNaN(longitude) ? longitude : null,
      isDefault: Boolean(raw?.isDefault),
    },
  };
}

export function loadFallbackAddresses(): CustomerAddress[] {
  try {
    if (!fs.existsSync(FALLBACK_ADDRESSES_FILE)) {
      atomicWriteJsonFile(FALLBACK_ADDRESSES_FILE, []);
      return [];
    }
    const raw = fs.readFileSync(FALLBACK_ADDRESSES_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFallbackAddresses(addrs: CustomerAddress[]) {
  try {
    atomicWriteJsonFile(FALLBACK_ADDRESSES_FILE, addrs);
  } catch (e) {
    console.warn('[AddressesService] Fallback save error:', e);
  }
}

function mapPrismaAddress(row: any): CustomerAddress {
  return {
    id: row.id,
    customerEmail: row.customerEmail,
    storeId: row.storeId || 'artisancrafts',
    label: row.label || 'Home',
    recipientName: row.recipientName,
    phone: row.phone || '',
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2 || '',
    landmark: row.landmark || '',
    city: row.city,
    state: row.state,
    postalCode: row.postalCode,
    country: row.country || 'India',
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    isDefault: Boolean(row.isDefault),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt || new Date().toISOString()),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt || new Date().toISOString()),
  };
}

function mapSupabaseAddress(row: any): CustomerAddress {
  return {
    id: row.id,
    customerEmail: row.customer_email,
    storeId: row.store_id || 'artisancrafts',
    label: row.label || 'Home',
    recipientName: row.recipient_name,
    phone: row.phone || '',
    addressLine1: row.address_line1,
    addressLine2: row.address_line2 || '',
    landmark: row.landmark || '',
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    country: row.country || 'India',
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    isDefault: Boolean(row.is_default),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export async function listBuyerAddresses(email: string, storeId?: string): Promise<CustomerAddress[]> {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return [];

  const mergedMap = new Map<string, CustomerAddress>();
  const dedupeKey = (a: CustomerAddress) =>
    `${a.customerEmail.toLowerCase()}::${a.addressLine1.trim().toLowerCase()}::${a.postalCode.trim()}`;
  const keyToId = new Map<string, string>();

  const addRecord = (addr: CustomerAddress) => {
    if (!addr || addr.customerEmail.toLowerCase() !== cleanEmail) return;
    if (storeId && addr.storeId && addr.storeId !== storeId) {
      // Buyer accounts can span storefronts in preview mode unless isolated; keep all if matching email
    }
    const existingById = mergedMap.get(addr.id);
    const dk = dedupeKey(addr);
    const mappedId = keyToId.get(dk);

    if (existingById) {
      const existingTime = new Date(existingById.updatedAt).getTime() || 0;
      const incomingTime = new Date(addr.updatedAt).getTime() || 0;
      if (incomingTime >= existingTime) {
        mergedMap.set(addr.id, addr);
      }
    } else if (mappedId && mergedMap.has(mappedId)) {
      const existingByContent = mergedMap.get(mappedId)!;
      const existingTime = new Date(existingByContent.updatedAt).getTime() || 0;
      const incomingTime = new Date(addr.updatedAt).getTime() || 0;
      if (incomingTime > existingTime) {
        mergedMap.delete(mappedId);
        mergedMap.set(addr.id, addr);
        keyToId.set(dk, addr.id);
      }
    } else {
      mergedMap.set(addr.id, addr);
      keyToId.set(dk, addr.id);
    }
  };

  // 1. Load fallback JSON addresses
  for (const addr of loadFallbackAddresses()) {
    addRecord(addr);
  }

  // 2. Load from SQLite via Prisma
  try {
    const dbRows = await prisma.buyerAddress.findMany({
      where: { customerEmail: cleanEmail },
      orderBy: { updatedAt: 'desc' },
    });
    for (const row of dbRows) {
      addRecord(mapPrismaAddress(row));
    }
  } catch (err) {
    console.warn('[AddressesService.list] Prisma read warning:', err);
  }

  // 3. Read from Supabase live `customer_addresses` (and optional `sync_buyer_address`)
  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    try {
      const { data: caRows, error: caErr } = await supabaseAdmin
        .from('customer_addresses')
        .select('*')
        .eq('customer_email', cleanEmail)
        .order('updated_at', { ascending: false });
      if (!caErr && Array.isArray(caRows)) {
        for (const row of caRows) {
          addRecord(mapSupabaseAddress(row));
        }
      }
    } catch { }
    try {
      const { data, error } = await supabaseAdmin
        .from('sync_buyer_address')
        .select('*')
        .eq('customer_email', cleanEmail)
        .order('updated_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          addRecord(mapSupabaseAddress(row));
        }
      }
    } catch { }
  }

  return Array.from(mergedMap.values()).sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    return (new Date(b.updatedAt).getTime() || 0) - (new Date(a.updatedAt).getTime() || 0);
  });
}

export async function upsertBuyerAddress(raw: any): Promise<{
  success: boolean;
  address?: CustomerAddress;
  addresses?: CustomerAddress[];
  error?: string;
  missingFields?: Record<string, boolean>;
  status?: number;
}> {
  const validation = validateAddressPayload(raw);
  if (!validation.valid || !validation.normalized) {
    return {
      success: false,
      error: validation.error,
      missingFields: validation.missingFields,
      status: 400,
    };
  }

  const input = validation.normalized;
  if (!input.customerEmail) {
    return {
      success: false,
      error: 'Authentication required to save addresses to address book.',
      status: 401,
    };
  }

  const now = new Date().toISOString();
  const fallbackList = loadFallbackAddresses();
  const userAddresses = fallbackList.filter(
    (a) => a.customerEmail.toLowerCase() === input.customerEmail
  );

  // Also check SQLite user addresses to determine per-customer default correctly
  let hasExistingDbAddress = false;
  try {
    const existingCount = await prisma.buyerAddress.count({
      where: { customerEmail: input.customerEmail },
    });
    hasExistingDbAddress = existingCount > 0;
  } catch { }

  const cleanStreet = input.addressLine1.trim().toLowerCase();
  const cleanPostal = input.postalCode.trim();

  const existingFallbackIdx = input.id
    ? fallbackList.findIndex(
      (a) => a.id === input.id && a.customerEmail.toLowerCase() === input.customerEmail
    )
    : fallbackList.findIndex(
      (a) =>
        a.customerEmail.toLowerCase() === input.customerEmail &&
        cleanStreet.length > 0 &&
        a.addressLine1.trim().toLowerCase() === cleanStreet &&
        a.postalCode.trim() === cleanPostal
    );

  const isFirstAddressForCustomer = userAddresses.length === 0 && !hasExistingDbAddress;
  const resolvedIsDefault = isFirstAddressForCustomer ? true : input.isDefault;

  if (resolvedIsDefault) {
    fallbackList.forEach((a) => {
      if (a.customerEmail.toLowerCase() === input.customerEmail) {
        a.isDefault = false;
      }
    });
  }

  let savedAddress: CustomerAddress;
  if (existingFallbackIdx >= 0) {
    const prev = fallbackList[existingFallbackIdx];
    savedAddress = {
      ...prev,
      storeId: input.storeId || prev.storeId,
      label: input.label || prev.label,
      recipientName: input.recipientName,
      phone: input.phone || prev.phone || '',
      addressLine1: input.addressLine1,
      addressLine2: input.addressLine2,
      landmark: input.landmark,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      country: input.country,
      latitude: input.latitude ?? prev.latitude ?? null,
      longitude: input.longitude ?? prev.longitude ?? null,
      isDefault: resolvedIsDefault,
      updatedAt: now,
    };
    fallbackList[existingFallbackIdx] = savedAddress;
  } else {
    // Check SQLite for duplicate content ID reuse
    let matchedId = input.id;
    if (!matchedId) {
      try {
        const dbExisting = await prisma.buyerAddress.findFirst({
          where: {
            customerEmail: input.customerEmail,
            postalCode: cleanPostal,
          },
        });
        if (dbExisting && dbExisting.addressLine1.trim().toLowerCase() === cleanStreet) {
          matchedId = dbExisting.id;
        }
      } catch { }
    }

    savedAddress = {
      id: matchedId || `addr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      customerEmail: input.customerEmail,
      storeId: input.storeId,
      label: input.label,
      recipientName: input.recipientName,
      phone: input.phone,
      addressLine1: input.addressLine1,
      addressLine2: input.addressLine2,
      landmark: input.landmark,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      country: input.country,
      latitude: input.latitude,
      longitude: input.longitude,
      isDefault: resolvedIsDefault,
      createdAt: now,
      updatedAt: now,
    };
    fallbackList.unshift(savedAddress);
  }

  // 1. Persist to fallback JSON
  saveFallbackAddresses(fallbackList);

  // 2. Persist to SQLite via Prisma
  try {
    if (savedAddress.isDefault) {
      await prisma.buyerAddress.updateMany({
        where: { customerEmail: input.customerEmail },
        data: { isDefault: false },
      });
    }
    await prisma.buyerAddress.upsert({
      where: { id: savedAddress.id },
      update: {
        customerEmail: savedAddress.customerEmail,
        storeId: savedAddress.storeId,
        label: savedAddress.label,
        recipientName: savedAddress.recipientName,
        phone: savedAddress.phone,
        addressLine1: savedAddress.addressLine1,
        addressLine2: savedAddress.addressLine2 || '',
        landmark: savedAddress.landmark || '',
        city: savedAddress.city,
        state: savedAddress.state,
        postalCode: savedAddress.postalCode,
        country: savedAddress.country,
        latitude: savedAddress.latitude ?? null,
        longitude: savedAddress.longitude ?? null,
        isDefault: savedAddress.isDefault,
      },
      create: {
        id: savedAddress.id,
        customerEmail: savedAddress.customerEmail,
        storeId: savedAddress.storeId,
        label: savedAddress.label,
        recipientName: savedAddress.recipientName,
        phone: savedAddress.phone,
        addressLine1: savedAddress.addressLine1,
        addressLine2: savedAddress.addressLine2 || '',
        landmark: savedAddress.landmark || '',
        city: savedAddress.city,
        state: savedAddress.state,
        postalCode: savedAddress.postalCode,
        country: savedAddress.country,
        latitude: savedAddress.latitude ?? null,
        longitude: savedAddress.longitude ?? null,
        isDefault: savedAddress.isDefault,
      },
    });
  } catch (err) {
    console.warn('[AddressesService.upsert] Prisma persistence warning:', err);
  }

  // 3. Sync to Supabase live `customer_addresses` (and optional `sync_buyer_address`)
  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    try {
      const sbStoreId = savedAddress.storeId === 'artisancrafts' ? 'store_artisan_01' : savedAddress.storeId;
      if (savedAddress.isDefault) {
        await supabaseAdmin
          .from('customer_addresses')
          .update({ is_default: false, updated_at: now })
          .eq('customer_email', savedAddress.customerEmail);
      }
      await safeSupabaseUpsert(
        'customer_addresses',
        {
          id: savedAddress.id,
          customer_email: savedAddress.customerEmail,
          store_id: sbStoreId,
          label: savedAddress.label,
          recipient_name: savedAddress.recipientName,
          phone: savedAddress.phone,
          address_line1: savedAddress.addressLine1,
          address_line2: savedAddress.addressLine2 || '',
          landmark: savedAddress.landmark || '',
          city: savedAddress.city,
          state: savedAddress.state,
          pincode: savedAddress.postalCode,
          country: savedAddress.country || 'India',
          latitude: savedAddress.latitude ?? null,
          longitude: savedAddress.longitude ?? null,
          is_default: savedAddress.isDefault,
          created_at: savedAddress.createdAt,
          updated_at: savedAddress.updatedAt,
        },
        'id'
      );

      if (savedAddress.isDefault) {
        await supabaseAdmin
          .from('sync_buyer_address')
          .update({ is_default: false, updated_at: now })
          .eq('customer_email', savedAddress.customerEmail);
      }
      await safeSupabaseUpsert(
        'sync_buyer_address',
        {
          id: savedAddress.id,
          customer_email: savedAddress.customerEmail,
          store_id: savedAddress.storeId,
          label: savedAddress.label,
          recipient_name: savedAddress.recipientName,
          phone: savedAddress.phone,
          address_line1: savedAddress.addressLine1,
          address_line2: savedAddress.addressLine2 || '',
          landmark: savedAddress.landmark || '',
          city: savedAddress.city,
          state: savedAddress.state,
          postal_code: savedAddress.postalCode,
          country: savedAddress.country,
          latitude: savedAddress.latitude ?? null,
          longitude: savedAddress.longitude ?? null,
          is_default: savedAddress.isDefault,
          created_at: savedAddress.createdAt,
          updated_at: savedAddress.updatedAt,
        },
        'id'
      );
    } catch { }
  }

  emitRealtimeEvent({
    table: 'customer_addresses',
    eventType: existingFallbackIdx >= 0 ? 'UPDATE' : 'INSERT',
    storeId: savedAddress.storeId,
    recordId: savedAddress.id,
  });

  const allUserAddresses = await listBuyerAddresses(savedAddress.customerEmail);
  return {
    success: true,
    address: savedAddress,
    addresses: allUserAddresses,
  };
}

export async function deleteBuyerAddress(
  id: string,
  requesterEmail?: string
): Promise<{ success: boolean; error?: string; status?: number }> {
  const cleanId = String(id || '').trim();
  if (!cleanId) {
    return { success: false, error: 'Address ID required', status: 400 };
  }

  const fallbackList = loadFallbackAddresses();
  const targetFallback = fallbackList.find((a) => a.id === cleanId);
  let targetOwnerEmail = targetFallback?.customerEmail;
  let wasDefault = Boolean(targetFallback?.isDefault);

  if (!targetOwnerEmail) {
    try {
      const dbRow = await prisma.buyerAddress.findUnique({ where: { id: cleanId } });
      if (dbRow) {
        targetOwnerEmail = dbRow.customerEmail;
        wasDefault = Boolean(dbRow.isDefault);
      }
    } catch { }
  }

  if (
    requesterEmail &&
    targetOwnerEmail &&
    targetOwnerEmail.toLowerCase() !== requesterEmail.trim().toLowerCase()
  ) {
    return { success: false, error: 'Forbidden: cannot delete another buyer address', status: 403 };
  }

  const updatedFallback = fallbackList.filter((a) => a.id !== cleanId);
  if (wasDefault && targetOwnerEmail) {
    const nextForUser = updatedFallback.find(
      (a) => a.customerEmail.toLowerCase() === targetOwnerEmail!.toLowerCase()
    );
    if (nextForUser) nextForUser.isDefault = true;
  }
  saveFallbackAddresses(updatedFallback);

  try {
    await prisma.buyerAddress.delete({ where: { id: cleanId } });
    if (wasDefault && targetOwnerEmail) {
      const nextDb = await prisma.buyerAddress.findFirst({
        where: { customerEmail: targetOwnerEmail.toLowerCase() },
        orderBy: { updatedAt: 'desc' },
      });
      if (nextDb) {
        await prisma.buyerAddress.update({
          where: { id: nextDb.id },
          data: { isDefault: true },
        });
      }
    }
  } catch { }

  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    try {
      await Promise.allSettled([
        supabaseAdmin.from('customer_addresses').delete().eq('id', cleanId),
        supabaseAdmin.from('sync_buyer_address').delete().eq('id', cleanId),
      ]);
    } catch { }
  }

  return { success: true };
}

