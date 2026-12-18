import { sanitizeStoreId } from './sanitize';

export const ARTISAN_LEGACY_ALIASES = ['artisancrafts', 'store_artisan_01', 'store_artisan_crafts'] as const;
export type ArtisanLegacyAlias = typeof ARTISAN_LEGACY_ALIASES[number];

/**
 * Normalizes any storeId or store slug into a safe tenant key.
 */
export function normalizeTenantStoreId(rawStoreId?: string | null, fallback = 'artisancrafts'): string {
  const cleaned = String(rawStoreId || '').trim();
  if (!cleaned) return sanitizeStoreId(fallback);
  return sanitizeStoreId(cleaned);
}

/**
 * Returns the canonical aliases for a single seller's store so legacy
 * IDs (e.g. `store_artisan_01` <-> `artisancrafts`) remain compatible
 * without EVER mixing different sellers (`dtech-cart`, `varanasi-weavers`, etc.).
 */
export function getTenantStoreAliases(rawStoreId?: string | null): string[] {
  const safe = normalizeTenantStoreId(rawStoreId);
  const lower = safe.toLowerCase();

  if ((ARTISAN_LEGACY_ALIASES as string[]).includes(lower)) {
    return Array.from(new Set([...ARTISAN_LEGACY_ALIASES, safe]));
  }

  const aliases = new Set<string>([safe]);
  if (lower.startsWith('store_')) {
    aliases.add(safe.slice('store_'.length));
  } else {
    aliases.add(`store_${safe}`);
  }
  return Array.from(aliases);
}

/**
 * Checks whether a record's storeId belongs strictly to the target seller store.
 */
export function isTenantMatch(
  recordStoreId: string | null | undefined,
  targetStoreId?: string | null
): boolean {
  if (!targetStoreId) return true;
  const normalizedTarget = normalizeTenantStoreId(targetStoreId);
  const aliases = new Set(getTenantStoreAliases(normalizedTarget).map((a) => a.toLowerCase()));
  const rec = String(recordStoreId || '').trim().toLowerCase();
  if (!rec) {
    // Un-tagged legacy seed rows belong only to the legacy default seed store
    return (ARTISAN_LEGACY_ALIASES as string[]).includes(normalizedTarget.toLowerCase());
  }
  return aliases.has(rec);
}

/**
 * Extracts and validates the active storeId from query params, headers, or request body.
 */
export function extractStoreIdFromRequest(
  request: { url: string; headers?: { get(name: string): string | null } },
  body?: any,
  fallback?: string
): string | undefined {
  try {
    const { searchParams } = new URL(request.url);
    const fromQuery = searchParams.get('storeId') || searchParams.get('store');
    if (fromQuery && fromQuery.trim()) return normalizeTenantStoreId(fromQuery);
  } catch {}

  const fromHeader = request.headers?.get('x-store-id');
  if (fromHeader && fromHeader.trim()) return normalizeTenantStoreId(fromHeader);

  const fromBody = body?.storeId || body?.storeSlug;
  if (typeof fromBody === 'string' && fromBody.trim()) {
    return normalizeTenantStoreId(fromBody);
  }

  return fallback ? normalizeTenantStoreId(fallback) : undefined;
}
