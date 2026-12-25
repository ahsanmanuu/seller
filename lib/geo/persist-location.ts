import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { settingsService } from '@/lib/data/settings';
import { getTenantStoreAliases, normalizeTenantStoreId } from '@/lib/security/tenant';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { emitRealtimeEvent } from '@/lib/realtime/event-bus';
import {
  cleanCityName,
  extractLocationPayload,
  reverseGeocodeCoordinates,
  type NormalizedSellerLocation,
} from '@/lib/geo/reverse-geocode';

const DB_JSON_PATH = path.resolve(process.cwd(), 'data', 'db.json');

/**
 * Resolving & filling missing city/state/pincode from coordinates before persisting.
 */
export async function resolveCompleteSellerLocation(
  rawBody: Record<string, any> | null | undefined
): Promise<NormalizedSellerLocation | null> {
  const loc = extractLocationPayload(rawBody);
  if (!loc) return null;

  if (loc.latitude !== null && loc.longitude !== null && (!loc.city || !loc.state || !loc.pincode)) {
    try {
      const geo = await reverseGeocodeCoordinates(loc.latitude, loc.longitude);
      if (geo) {
        if (!loc.city && geo.city) loc.city = cleanCityName(geo.city);
        if (!loc.state && geo.state) loc.state = geo.state;
        if (!loc.pincode && geo.pincode) loc.pincode = geo.pincode;
        if ((!loc.country || loc.country === 'India') && geo.country) loc.country = geo.country;
        if (!loc.street && geo.formattedAddress) loc.street = geo.formattedAddress;
        if (!loc.address) {
          loc.address = [loc.street, loc.city, loc.state, loc.pincode, loc.country].filter(Boolean).join(', ');
        }
      }
    } catch {}
  }

  return loc;
}

const ensuredStoreIdsCache = new Map<string, number>();
const ENSURED_STORE_TTL_MS = 5 * 60_000;

/**
 * Ensures the parent `public.stores` row exists before inserting/upserting child rows
 * (orders, customer_addresses, customer_wallets, customer_reviews, tickets, warranties, etc.)
 * whose `store_id` references `public.stores(id)`.
 */
export async function ensureSupabaseStoreRowExists(rawStoreId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !supabaseAdmin || process.env.VITEST) return false;
  const cleanId = String(rawStoreId || '').trim();
  if (!cleanId) return false;
  const cachedAt = ensuredStoreIdsCache.get(cleanId);
  if (cachedAt && Date.now() - cachedAt < ENSURED_STORE_TTL_MS) return true;

  try {
    const { data: existing } = await supabaseAdmin
      .from('stores')
      .select('id')
      .eq('id', cleanId)
      .maybeSingle();
    if (existing?.id) {
      ensuredStoreIdsCache.set(cleanId, Date.now());
      return true;
    }

    const displayName =
      cleanId === 'store_artisan_01' || cleanId === 'artisancrafts'
        ? 'ArtisanCrafts by Priya'
        : cleanId
            .replace(/^store_/, '')
            .replace(/[-_]+/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase());
    const slug = cleanId === 'store_artisan_01' ? 'artisancrafts' : cleanId.replace(/^store_/, '');

    const { error } = await supabaseAdmin.from('stores').upsert(
      {
        id: cleanId,
        name: displayName || cleanId,
        slug: slug || cleanId,
        category: 'General',
      },
      { onConflict: 'id' }
    );
    if (!error) {
      ensuredStoreIdsCache.set(cleanId, Date.now());
      return true;
    }
    // Retry minimal payload if optional columns differ
    const { error: minErr } = await supabaseAdmin.from('stores').upsert(
      {
        id: cleanId,
        name: displayName || cleanId,
        slug: `${slug || cleanId}-${Date.now().toString(36).slice(-4)}`,
      },
      { onConflict: 'id' }
    );
    if (!minErr) {
      ensuredStoreIdsCache.set(cleanId, Date.now());
      return true;
    }
  } catch {}
  return false;
}

/**
 * Supabase resilient upsert helper:
 *  - Strips missing schema columns if the live project hasn't run the newest ALTER TABLE yet
 *  - Auto-provisions missing parent `public.stores(id)` rows on FK `23503` errors and retries
 */
export async function safeSupabaseUpsert(
  table: string,
  row: Record<string, any>,
  onConflict: string
): Promise<boolean> {
  if (!isSupabaseConfigured() || !supabaseAdmin || process.env.VITEST) return false;
  const payload = { ...row };
  let ensuredParentStore = false;
  for (let attempt = 0; attempt < 8; attempt++) {
    const { error } = await supabaseAdmin.from(table).upsert(payload, { onConflict });
    if (!error) return true;
    const msg = String(error.message || '');
    const code = String((error as any).code || '');

    // Self-heal missing parent public.stores(id) row on foreign key violation
    if (
      !ensuredParentStore &&
      table !== 'stores' &&
      (code === '23503' || /foreign key constraint/i.test(msg)) &&
      /store_id|stores/i.test(msg) &&
      payload.store_id
    ) {
      ensuredParentStore = true;
      const ok = await ensureSupabaseStoreRowExists(String(payload.store_id));
      if (ok) continue;
    }

    // Nullable order_id FK safety (e.g. customer_warranties / wallet_transactions synced before order row)
    if (
      (code === '23503' || /foreign key constraint/i.test(msg)) &&
      /order_id/i.test(msg) &&
      payload.order_id !== undefined &&
      payload.order_id !== null
    ) {
      payload.order_id = null;
      continue;
    }

    const colMatch =
      msg.match(/Could not find the '([^']+)' column/i) ||
      msg.match(/column "([^"]+)" of relation "[^"]+" does not exist/i);
    if (colMatch && colMatch[1] && Object.prototype.hasOwnProperty.call(payload, colMatch[1])) {
      delete payload[colMatch[1]];
      continue;
    }
    console.warn(`[safeSupabaseUpsert:${table}] notice:`, msg);
    return false;
  }
  return false;
}

/**
 * Persists seller location consistently across Prisma (Store + StoreSettings),
 * data/db.json, Blueprint JSON, Supabase (`stores`, `sellers`, `store_settings`),
 * and emits real-time events + cache invalidation.
 */
export async function persistSellerLocationEverywhere(
  rawStoreId: string,
  loc: NormalizedSellerLocation,
  options?: { email?: string; ownerName?: string; storeName?: string }
): Promise<NormalizedSellerLocation> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const aliases = getTenantStoreAliases(storeId);
  const nowIso = new Date().toISOString();

  const formattedAddress =
    loc.address ||
    [loc.street, loc.city, loc.state, loc.pincode, loc.country].filter(Boolean).join(', ');

  // 1. Prisma Store
  try {
    const existingStore = await prisma.store.findFirst({
      where: { OR: [{ id: storeId }, { slug: storeId }, { id: { in: aliases } }] },
    });
    if (existingStore) {
      await prisma.store.update({
        where: { id: existingStore.id },
        data: {
          ...(formattedAddress ? { address: formattedAddress } : {}),
          ...(loc.city ? { city: loc.city } : {}),
          ...(loc.state ? { state: loc.state } : {}),
          ...(loc.pincode ? { pincode: loc.pincode } : {}),
          ...(loc.country ? { country: loc.country } : {}),
          ...(loc.latitude !== null ? { latitude: loc.latitude } : {}),
          ...(loc.longitude !== null ? { longitude: loc.longitude } : {}),
        },
      });
    }
  } catch (e: any) {
    console.warn('[persistSellerLocationEverywhere] Prisma Store warning:', e?.message);
  }

  // 2. Prisma StoreSettings (including structured columns & socialLinks._location mirror)
  let updatedSettingsObj: Record<string, any> = {};
  try {
    const existingSettings = await settingsService.get(undefined, storeId);
    let social: Record<string, any> = {};
    try {
      social =
        typeof existingSettings?.socialLinks === 'string'
          ? JSON.parse(existingSettings.socialLinks)
          : existingSettings?.socialLinks || {};
    } catch {}
    social._location = {
      ...(social._location || {}),
      address: formattedAddress,
      street: loc.street || formattedAddress,
      city: loc.city,
      state: loc.state,
      pincode: loc.pincode,
      country: loc.country || 'India',
      lat: loc.latitude,
      lng: loc.longitude,
      latitude: loc.latitude,
      longitude: loc.longitude,
      updatedAt: nowIso,
    };

    if (existingSettings?.id) {
      await settingsService.update(existingSettings.id, {
        ...(formattedAddress ? { address: formattedAddress } : {}),
        ...(loc.city ? { city: loc.city } : {}),
        ...(loc.state ? { state: loc.state } : {}),
        ...(loc.pincode ? { pincode: loc.pincode } : {}),
        ...(loc.country ? { country: loc.country } : {}),
        ...(loc.latitude !== null ? { latitude: loc.latitude } : {}),
        ...(loc.longitude !== null ? { longitude: loc.longitude } : {}),
        socialLinks: JSON.stringify(social),
      } as any);
      updatedSettingsObj = { ...existingSettings, ...loc, address: formattedAddress, socialLinks: social };
    }
  } catch (e: any) {
    console.warn('[persistSellerLocationEverywhere] Prisma StoreSettings warning:', e?.message);
  }

  // 3. data/db.json store entry
  try {
    if (fs.existsSync(DB_JSON_PATH)) {
      const db = JSON.parse(fs.readFileSync(DB_JSON_PATH, 'utf8'));
      if (Array.isArray(db.stores)) {
        const idx = db.stores.findIndex((s: any) => aliases.includes(s.id) || aliases.includes(s.slug));
        if (idx >= 0) {
          const prevAddr = db.stores[idx].address && typeof db.stores[idx].address === 'object' ? db.stores[idx].address : {};
          db.stores[idx].address = {
            ...prevAddr,
            street: loc.street || prevAddr.street || formattedAddress,
            city: loc.city || prevAddr.city || '',
            state: loc.state || prevAddr.state || '',
            pincode: loc.pincode || prevAddr.pincode || '',
            country: loc.country || prevAddr.country || 'India',
            lat: loc.latitude ?? prevAddr.lat ?? null,
            lng: loc.longitude ?? prevAddr.lng ?? null,
            coordinates: {
              lat: loc.latitude ?? prevAddr.coordinates?.lat ?? null,
              lng: loc.longitude ?? prevAddr.coordinates?.lng ?? null,
            },
          };
          db.stores[idx].updatedAt = nowIso;
          fs.writeFileSync(DB_JSON_PATH, JSON.stringify(db, null, 2), 'utf8');
        }
      }
    }
  } catch {}

  // 4. Blueprint store coordinates & address
  try {
    const bp = await blueprintStorage.load({ storeId });
    if (bp?.success && bp?.data?.blueprint?.store) {
      const bStore: any = bp.data.blueprint.store;
      if (formattedAddress) bStore.address = formattedAddress;
      if (loc.city) bStore.city = loc.city;
      if (loc.state) bStore.state = loc.state;
      if (loc.pincode) bStore.pincode = loc.pincode;
      if (loc.country) bStore.country = loc.country;
      if (loc.latitude !== null) bStore.latitude = loc.latitude;
      if (loc.longitude !== null) bStore.longitude = loc.longitude;
      await blueprintStorage.save({
        storeId,
        blueprint: bp.data.blueprint,
        dataSourceMode: bp.data.dataSourceMode || 'live',
      });
    }
  } catch {}

  // 5. Supabase `stores`, `sellers`, `store_settings`
  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    try {
      const { data: sbStore } = await supabaseAdmin
        .from('stores')
        .select('id,name,slug,owner_email,preferences,settings')
        .eq('id', storeId)
        .maybeSingle();

      const mergedPrefs = {
        ...(sbStore?.preferences && typeof sbStore.preferences === 'object' ? sbStore.preferences : {}),
        location: {
          address: formattedAddress,
          city: loc.city,
          state: loc.state,
          pincode: loc.pincode,
          country: loc.country,
          latitude: loc.latitude,
          longitude: loc.longitude,
          updatedAt: nowIso,
        },
      };
      const mergedSbSettings = {
        ...(sbStore?.settings && typeof sbStore.settings === 'object' ? sbStore.settings : {}),
        ...updatedSettingsObj,
        address: formattedAddress,
        city: loc.city,
        state: loc.state,
        pincode: loc.pincode,
        country: loc.country,
        latitude: loc.latitude,
        longitude: loc.longitude,
        updatedAt: nowIso,
      };

      await Promise.allSettled([
        safeSupabaseUpsert(
          'stores',
          {
            id: storeId,
            name: options?.storeName || sbStore?.name || storeId,
            slug: sbStore?.slug || storeId,
            ...(options?.email || sbStore?.owner_email ? { owner_email: (options?.email || sbStore?.owner_email).toLowerCase() } : {}),
            address: formattedAddress || null,
            city: loc.city || null,
            state: loc.state || null,
            pincode: loc.pincode || null,
            country: loc.country || 'India',
            latitude: loc.latitude,
            longitude: loc.longitude,
            preferences: mergedPrefs,
            settings: mergedSbSettings,
          },
          'id'
        ),
        safeSupabaseUpsert(
          'store_settings',
          {
            store_id: storeId,
            address: formattedAddress || '',
            city: loc.city || null,
            state: loc.state || null,
            pincode: loc.pincode || null,
            country: loc.country || 'India',
            latitude: loc.latitude,
            longitude: loc.longitude,
            settings: mergedSbSettings,
            updated_at: nowIso,
          },
          'store_id'
        ),
        ...(options?.email || sbStore?.owner_email
          ? [
              safeSupabaseUpsert(
                'sellers',
                {
                  store_id: storeId,
                  email: String(options?.email || sbStore?.owner_email).trim().toLowerCase(),
                  address: formattedAddress || null,
                  city: loc.city || null,
                  state: loc.state || null,
                  pincode: loc.pincode || null,
                  country: loc.country || 'India',
                  latitude: loc.latitude,
                  longitude: loc.longitude,
                  updated_at: nowIso,
                },
                'email'
              ),
            ]
          : []),
      ]);
    } catch {}
  }

  // 6. Emit realtime events & invalidate overview/registry caches
  emitRealtimeEvent({ table: 'stores', eventType: 'UPDATE', storeId, recordId: storeId });
  emitRealtimeEvent({ table: 'store_settings', eventType: 'UPDATE', storeId, recordId: storeId });
  try {
    const [{ invalidateRegisteredStoresCache }, { invalidateStoreRankingsCache }] = await Promise.all([
      import('@/lib/data/registered-stores'),
      import('@/lib/data/store-ranking-service'),
    ]);
    invalidateRegisteredStoresCache();
    invalidateStoreRankingsCache();
  } catch {}

  return {
    ...loc,
    address: formattedAddress,
  };
}
