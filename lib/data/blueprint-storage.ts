import fs from 'fs';
import path from 'path';
import { prisma } from '../prisma';
import { StoreBlueprint, storeBlueprintSchema } from '../schemas/blueprint';
import { normalizeStoreBlueprint } from '../schemas/blueprint-normalizer';
import { sampleStoreBlueprint } from './sample-blueprint';
import { DataSourceMode } from './binding';
import { sanitizeStoreId } from '../security/sanitize';
import { getTenantStoreAliases, isTenantMatch, ARTISAN_LEGACY_ALIASES } from '../security/tenant';
import { supabaseAdmin, isSupabaseConfigured } from '../storage/supabase-storage';
import { DATA_DIR, LEGACY_FALLBACK_DIR, resolveRuntimeDataFile, migrateLegacyDirToDataSubdir } from './runtime-paths';
import { ConflictError } from '../errors/conflict-error';

export interface SavedBlueprintEnvelope {
  storeId: string;
  storeName: string;
  blueprint: StoreBlueprint;
  dataSourceMode: DataSourceMode;
  selectedPageId?: string;
  version: number;
  lastEditedAt: string;
}

export interface SaveBlueprintResult {
  success: boolean;
  storeId?: string;
  version?: number;
  lastEditedAt?: string;
  error?: string;
  validationErrors?: any[];
  conflict?: {
    code: string;
    message: string;
    details: { serverVersion: number; clientVersion: number };
  };
}

export interface LoadBlueprintResult {
  success: boolean;
  data?: SavedBlueprintEnvelope;
  error?: string;
}

export interface BlueprintSummary {
  id: string;
  storeId: string;
  storeName: string;
  version: number;
  updatedAt: string;
  pageCount: number;
  themePreset: string;
}

const FALLBACK_FILE_PATH = resolveRuntimeDataFile('saved-blueprint.json', [
  path.join(LEGACY_FALLBACK_DIR, 'saved-blueprint.json'),
]);
const SCOPED_FALLBACK_DIR = path.join(DATA_DIR, 'blueprints');
migrateLegacyDirToDataSubdir(path.join(LEGACY_FALLBACK_DIR, 'blueprints'), 'blueprints');

function getScopedFallbackPath(storeId: string): string {
  const safe = sanitizeStoreId(storeId);
  return path.join(SCOPED_FALLBACK_DIR, `${safe}.json`);
}

/**
 * Ensures fallback file exists on disk with default envelope
 */
function ensureFallbackFile(): void {
  try {
    const dir = path.dirname(FALLBACK_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(FALLBACK_FILE_PATH)) {
      const initial: SavedBlueprintEnvelope = {
        storeId: sanitizeStoreId(sampleStoreBlueprint.store.slug || 'store_artisan_crafts'),
        storeName: sampleStoreBlueprint.store.name,
        blueprint: sampleStoreBlueprint,
        dataSourceMode: 'sample',
        selectedPageId: sampleStoreBlueprint.pages[0]?.id || 'page_home',
        version: 1,
        lastEditedAt: new Date().toISOString(),
      };
      fs.writeFileSync(FALLBACK_FILE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    }
  } catch (err) {
    console.warn('[BlueprintStorage] Failed to ensure fallback file:', err);
  }
}

/**
 * Loads blueprint envelope from per-store disk fallback (or legacy saved-blueprint.json if store matches)
 */
function readFallbackFile(requestedStoreId?: string): SavedBlueprintEnvelope | null {
  try {
    if (requestedStoreId) {
      const scopedPath = getScopedFallbackPath(requestedStoreId);
      if (fs.existsSync(scopedPath)) {
        const raw = fs.readFileSync(scopedPath, 'utf-8');
        return JSON.parse(raw);
      }
      for (const alias of getTenantStoreAliases(requestedStoreId)) {
        const aliasPath = getScopedFallbackPath(alias);
        if (fs.existsSync(aliasPath)) {
          const raw = fs.readFileSync(aliasPath, 'utf-8');
          return JSON.parse(raw);
        }
      }
    }
    if (!requestedStoreId) {
      ensureFallbackFile();
      if (fs.existsSync(FALLBACK_FILE_PATH)) {
        const raw = fs.readFileSync(FALLBACK_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        if (
          !requestedStoreId ||
          isTenantMatch(parsed?.storeId, requestedStoreId) ||
          isTenantMatch(parsed?.blueprint?.store?.slug, requestedStoreId)
        ) {
          return parsed;
        }
      }
    }
  } catch (err) {
    console.warn('[BlueprintStorage] Failed to read fallback file:', err);
  }
  return null;
}

/**
 * Writes blueprint envelope to per-store disk fallback (only updates legacy saved-blueprint.json for artisan seed store)
 */
function writeFallbackFile(envelope: SavedBlueprintEnvelope): void {
  try {
    if (!fs.existsSync(SCOPED_FALLBACK_DIR)) {
      fs.mkdirSync(SCOPED_FALLBACK_DIR, { recursive: true });
    }
    const scopedPath = getScopedFallbackPath(envelope.storeId);
    fs.writeFileSync(scopedPath, JSON.stringify(envelope, null, 2), 'utf-8');

    const canonicalSlug = envelope.blueprint?.store?.slug
      ? sanitizeStoreId(envelope.blueprint.store.slug)
      : '';
    if (canonicalSlug && canonicalSlug !== envelope.storeId) {
      const slugPath = getScopedFallbackPath(canonicalSlug);
      fs.writeFileSync(slugPath, JSON.stringify(envelope, null, 2), 'utf-8');
    }

    const isLegacyArtisan = (ARTISAN_LEGACY_ALIASES as string[]).includes(envelope.storeId.toLowerCase());
    if (isLegacyArtisan) {
      ensureFallbackFile();
      fs.writeFileSync(FALLBACK_FILE_PATH, JSON.stringify(envelope, null, 2), 'utf-8');
    }
    invalidateBlueprintLoadCache(envelope.storeId);
  } catch (err) {
    console.warn('[BlueprintStorage] Failed to write fallback file:', err);
  }
}

const blueprintLoadCache = new Map<string, { at: number; result: LoadBlueprintResult }>();
const blueprintLoadInFlight = new Map<string, Promise<LoadBlueprintResult>>();

export function invalidateBlueprintLoadCache(storeId?: string): void {
  if (!storeId) {
    blueprintLoadCache.clear();
    return;
  }
  const aliases = new Set([storeId, ...getTenantStoreAliases(storeId)]);
  for (const key of blueprintLoadCache.keys()) {
    for (const alias of aliases) {
      if (key.startsWith(`${alias}:`)) {
        blueprintLoadCache.delete(key);
        break;
      }
    }
  }
}

export const blueprintStorage = {
  /**
   * Validates and persists a store blueprint
   */
  async save(params: {
    storeId?: string;
    blueprint: StoreBlueprint;
    dataSourceMode?: DataSourceMode;
    selectedPageId?: string;
    expectedVersion?: number;
  }): Promise<SaveBlueprintResult> {
    const { blueprint, dataSourceMode = 'sample', selectedPageId, expectedVersion } = params;

    // 1. Validate Blueprint Schema using Zod
    const validation = storeBlueprintSchema.safeParse(blueprint);
    if (!validation.success) {
      return {
        success: false,
        error: 'Invalid blueprint schema. Failed schema validation constraints.',
        validationErrors: validation.error.issues || [],
      };
    }

    let storeId = sanitizeStoreId(blueprint.store.slug || params.storeId || '');
    try {
      if (params.storeId) {
        storeId = sanitizeStoreId(params.storeId);
      } else if (blueprint.store.slug) {
        storeId = sanitizeStoreId(blueprint.store.slug);
      }
      if (!storeId) {
        return {
          success: false,
          error: 'Store ID is required. Provide storeId in params or blueprint.store.slug.',
        };
      }
    } catch (err: any) {
      return {
        success: false,
        error: `Security Validation Failed: ${err.message}`,
      };
    }
    const storeName = blueprint.store.name || 'SellerHub Store';
    const nowIso = new Date().toISOString();

    // 2. Attempt Database persistence via Prisma
    try {
      // Find or create parent Store: match strictly on params.storeId first so an accidental
      // 'artisancrafts' slug inside an unsaved draft can never hijack another seller's store record.
      let storeRecord = await prisma.store.findFirst({
        where: {
          OR: [
            { id: storeId },
            { slug: storeId },
            ...(!params.storeId && blueprint.store.slug ? [{ slug: blueprint.store.slug }] : []),
          ],
        },
      });

      const resolvedSlug =
        storeRecord?.slug
          ? storeRecord.slug
          : !params.storeId && blueprint.store.slug
            ? blueprint.store.slug
            : blueprint.store.slug && isTenantMatch(blueprint.store.slug, storeId)
              ? blueprint.store.slug
              : storeId;

      const safeBlueprint: StoreBlueprint =
        blueprint.store.slug === resolvedSlug
          ? blueprint
          : {
            ...blueprint,
            store: {
              ...blueprint.store,
              slug: resolvedSlug,
            },
          };

      if (!storeRecord) {
        storeRecord = await prisma.store.create({
          data: {
            id: storeId,
            name: storeName,
            slug: resolvedSlug,
            description: safeBlueprint.store.description || 'Artisan handcrafted store',
            category: safeBlueprint.store.category || 'General',
          },
        });
      }

      const { nextVersion, envelope } = await prisma.$transaction(async (tx) => {
        const latestRecord = await tx.blueprintRecord.findFirst({
          where: { storeId: storeRecord.id },
          orderBy: { version: 'desc' },
          select: { version: true },
        });

        const serverVersion = latestRecord?.version || 0;

        // Optimistic locking: check expected version if provided
        if (expectedVersion !== undefined && serverVersion !== expectedVersion) {
          throw new ConflictError(
            'Record was modified by another user. Please refresh and try again.',
            serverVersion,
            expectedVersion
          );
        }

        const computedVersion = serverVersion + 1;

        const computedEnvelope: SavedBlueprintEnvelope = {
          storeId: storeRecord.id,
          storeName,
          blueprint: safeBlueprint,
          dataSourceMode,
          selectedPageId,
          version: computedVersion,
          lastEditedAt: nowIso,
        };

        await tx.blueprintRecord.create({
          data: {
            storeId: storeRecord.id,
            blueprintJson: JSON.stringify(computedEnvelope),
            version: computedVersion,
          },
        });

        return { nextVersion: computedVersion, envelope: computedEnvelope };
      });

      // Also sync to JSON fallback file
      writeFallbackFile(envelope);

      // Dual-sync to Supabase store_settings.settings.blueprint (live) + store_blueprints (optional)
      if (supabaseAdmin && isSupabaseConfigured() && !process.env.VITEST) {
        try {
          const { syncStoreDomainSettingToSupabase } = await import('@/lib/storage/supabase-settings-sync');
          await Promise.race([
            Promise.allSettled([
              syncStoreDomainSettingToSupabase(storeRecord.id, 'blueprint', {
                storeId: storeRecord.id,
                storeName,
                blueprint: safeBlueprint,
                dataSourceMode,
                selectedPageId: selectedPageId || 'page_home',
                version: nextVersion,
                lastEditedAt: nowIso,
              }),
              supabaseAdmin.from('store_blueprints').upsert(
                {
                  store_id: storeRecord.id,
                  store_name: storeName,
                  version: nextVersion,
                  data_source_mode: dataSourceMode,
                  selected_page_id: selectedPageId || 'page_home',
                  blueprint_json: safeBlueprint,
                  updated_at: nowIso,
                },
                { onConflict: 'store_id,version' }
              ),
            ]),
            new Promise((resolve) => setTimeout(resolve, 2500)),
          ]);
        } catch { }
      }

      return {
        success: true,
        storeId: storeRecord.id,
        version: nextVersion,
        lastEditedAt: nowIso,
      };
    } catch (err: any) {
      // Handle optimistic locking conflict
      if (err instanceof ConflictError) {
        return {
          success: false,
          error: err.message,
          conflict: {
            code: err.code,
            message: err.message,
            details: {
              serverVersion: err.serverVersion,
              clientVersion: err.clientVersion,
            },
          },
        };
      }
      console.warn('[BlueprintStorage.save] Prisma error, using fallback file:', err.message);

      // Fallback file persistence (per-store isolated) with optimistic locking
      const currentFallback = readFallbackFile(storeId);
      const serverVersion = currentFallback?.version || 0;

      // Optimistic locking: check expected version if provided
      if (expectedVersion !== undefined && serverVersion !== expectedVersion) {
        return {
          success: false,
          error: 'Record was modified by another user. Please refresh and try again.',
          conflict: {
            code: 'VERSION_CONFLICT',
            message: 'Record was modified by another user. Please refresh and try again.',
            details: {
              serverVersion,
              clientVersion: expectedVersion,
            },
          },
        };
      }

      const nextVersion = serverVersion + 1;

      const envelope: SavedBlueprintEnvelope = {
        storeId,
        storeName,
        blueprint,
        dataSourceMode,
        selectedPageId,
        version: nextVersion,
        lastEditedAt: nowIso,
      };

      writeFallbackFile(envelope);

      // Still sync to Supabase store_blueprints in fallback mode when configured
      if (supabaseAdmin && isSupabaseConfigured()) {
        try {
          await Promise.race([
            supabaseAdmin.from('store_blueprints').upsert(
              {
                store_id: storeId,
                store_name: storeName,
                version: nextVersion,
                data_source_mode: dataSourceMode,
                selected_page_id: selectedPageId || 'page_home',
                blueprint_json: blueprint,
                updated_at: nowIso,
              },
              { onConflict: 'store_id,version' }
            ),
            new Promise((resolve) => setTimeout(resolve, 1500)),
          ]);
        } catch { }
      }

      return {
        success: true,
        storeId,
        version: nextVersion,
        lastEditedAt: nowIso,
      };
    }
  },

  /**
   * Loads saved blueprint envelope by store ID or latest
   */
  async load(params?: { storeId?: string; version?: number }): Promise<LoadBlueprintResult> {
    const storeId = params?.storeId;
    const version = params?.version;

    if (storeId) {
      try {
        sanitizeStoreId(storeId);
      } catch (err: any) {
        return {
          success: false,
          error: `Security Validation Failed: ${err.message}`,
        };
      }
    }

    const cacheKey = `${storeId || '__latest__'}:${version ?? 'latest'}`;
    const executeLoad = async (): Promise<LoadBlueprintResult> => {

      try {
        let record = null;

        if (storeId && version) {
          const storeMatch = await prisma.store.findFirst({
            where: { OR: [{ id: storeId }, { slug: storeId }] },
            select: { id: true },
          });
          const candidateIds = Array.from(new Set([storeId, storeMatch?.id].filter(Boolean) as string[]));
          record = await prisma.blueprintRecord.findFirst({
            where: { storeId: { in: candidateIds }, version },
          });
        } else if (storeId) {
          const storeMatch = await prisma.store.findFirst({
            where: { OR: [{ id: storeId }, { slug: storeId }] },
            select: { id: true },
          });
          const candidateIds = Array.from(new Set([storeId, storeMatch?.id].filter(Boolean) as string[]));
          record = await prisma.blueprintRecord.findFirst({
            where: { storeId: { in: candidateIds } },
            orderBy: { version: 'desc' },
          });
        } else {
          record = await prisma.blueprintRecord.findFirst({
            orderBy: { updatedAt: 'desc' },
          });
        }

        if (record && record.blueprintJson) {
          const parsed = JSON.parse(record.blueprintJson) as SavedBlueprintEnvelope;
          if (parsed?.blueprint) {
            parsed.blueprint = normalizeStoreBlueprint(parsed.blueprint);
          }
          return {
            success: true,
            data: parsed,
          };
        }
      } catch (err: any) {
        console.warn('[BlueprintStorage.load] Prisma error, checking fallback file:', err.message);
      }

      // Try Supabase store_settings.settings.blueprint & store_blueprints concurrently if Prisma had no record
      if (supabaseAdmin && isSupabaseConfigured() && !process.env.VITEST) {
        try {
          let bpQuery = supabaseAdmin.from('store_blueprints').select('*');
          if (storeId && version) {
            bpQuery = bpQuery.in('store_id', getTenantStoreAliases(storeId)).eq('version', version);
          } else if (storeId) {
            bpQuery = bpQuery.in('store_id', getTenantStoreAliases(storeId)).order('version', { ascending: false }).limit(1);
          } else {
            bpQuery = bpQuery.order('updated_at', { ascending: false }).limit(1);
          }

          const [ssRes, sbRes] = (await Promise.race([
            Promise.all([
              storeId
                ? supabaseAdmin
                  .from('store_settings')
                  .select('store_id,settings,updated_at')
                  .in('store_id', getTenantStoreAliases(storeId))
                  .limit(2)
                : Promise.resolve({ data: null }),
              bpQuery,
            ]),
            new Promise<[{ data: null }, { data: null; error: null }]>((resolve) =>
              setTimeout(() => resolve([{ data: null }, { data: null, error: null }]), 1800)
            ),
          ])) as any;

          const ssRows = ssRes?.data;
          const bpEntry = Array.isArray(ssRows)
            ? ssRows.find((r: any) => r?.settings?.blueprint?.blueprint)?.settings?.blueprint
            : null;
          if (bpEntry?.blueprint) {
            return {
              success: true,
              data: {
                storeId: bpEntry.storeId || storeId,
                storeName: bpEntry.storeName || 'SellerHub Store',
                blueprint: normalizeStoreBlueprint(bpEntry.blueprint),
                dataSourceMode: bpEntry.dataSourceMode || 'sample',
                selectedPageId: bpEntry.selectedPageId || 'page_home',
                version: Number(bpEntry.version || 1),
                lastEditedAt: bpEntry.lastEditedAt || new Date().toISOString(),
              },
            };
          }

          const { data: sbRows, error: sbErr } = sbRes || {};
          const sbRow = !sbErr && Array.isArray(sbRows) && sbRows.length > 0 ? sbRows[0] : null;
          if (sbRow && sbRow.blueprint_json) {
            const parsedBp =
              typeof sbRow.blueprint_json === 'string'
                ? JSON.parse(sbRow.blueprint_json)
                : sbRow.blueprint_json;
            return {
              success: true,
              data: {
                storeId: sbRow.store_id,
                storeName: sbRow.store_name || 'SellerHub Store',
                blueprint: normalizeStoreBlueprint(parsedBp),
                dataSourceMode: sbRow.data_source_mode || 'sample',
                selectedPageId: sbRow.selected_page_id || 'page_home',
                version: Number(sbRow.version || 1),
                lastEditedAt: sbRow.updated_at || new Date().toISOString(),
              },
            };
          }
        } catch { }
      }

      // Fallback file load (never leak another store's blueprint when a specific storeId is requested)
      const fallback = readFallbackFile(storeId);
      if (fallback && (!storeId || fallback.storeId === storeId || fallback.blueprint?.store?.slug === storeId || getTenantStoreAliases(storeId).includes(fallback.storeId))) {
        if (fallback.blueprint) {
          fallback.blueprint = normalizeStoreBlueprint(fallback.blueprint);
        }
        return {
          success: true,
          data: fallback,
        };
      }

      if (storeId) {
        const cloned = JSON.parse(JSON.stringify(sampleStoreBlueprint));
        cloned.store.id = storeId;
        cloned.store.slug = storeId;
        if (!(ARTISAN_LEGACY_ALIASES as string[]).includes(storeId.toLowerCase())) {
          cloned.store.name = storeId;
          cloned.store.logoUrl = '';
          cloned.store.faviconUrl = '';
        }
        const isolatedBlueprint = normalizeStoreBlueprint(cloned);
        return {
          success: true,
          data: {
            storeId,
            storeName: isolatedBlueprint.store.name,
            blueprint: isolatedBlueprint,
            dataSourceMode: 'live',
            selectedPageId: isolatedBlueprint.pages[0]?.id || 'page_home',
            version: 0,
            lastEditedAt: '1970-01-01T00:00:00.000Z',
          },
        };
      }

      // Default to sample blueprint
      return {
        success: true,
        data: {
          storeId: sanitizeStoreId(sampleStoreBlueprint.store.slug),
          storeName: sampleStoreBlueprint.store.name,
          blueprint: sampleStoreBlueprint,
          dataSourceMode: 'sample',
          selectedPageId: sampleStoreBlueprint.pages[0]?.id || 'page_home',
          version: 1,
          lastEditedAt: new Date().toISOString(),
        },
      };
    };

    const runTracked = () => {
      const existing = blueprintLoadInFlight.get(cacheKey);
      if (existing) return existing;
      const p = executeLoad()
        .then((res) => {
          if (!process.env.VITEST && res.success) {
            blueprintLoadCache.set(cacheKey, { at: Date.now(), result: res });
          }
          return res;
        })
        .finally(() => {
          if (blueprintLoadInFlight.get(cacheKey) === p) blueprintLoadInFlight.delete(cacheKey);
        });
      if (!process.env.VITEST) blueprintLoadInFlight.set(cacheKey, p);
      return p;
    };

    if (!process.env.VITEST) {
      const hit = blueprintLoadCache.get(cacheKey);
      if (hit) {
        const age = Date.now() - hit.at;
        if (age < 30_000) return hit.result;
        if (age < 180_000) {
          void runTracked().catch(() => { });
          return hit.result;
        }
      }
    }

    return runTracked();
  },

  /**
   * Lists available blueprint records
   */
  async list(storeId?: string): Promise<{ success: boolean; data: BlueprintSummary[] }> {
    try {
      const metaRecords = await prisma.blueprintRecord.findMany({
        where: storeId ? { storeId } : undefined,
        select: {
          id: true,
          storeId: true,
          version: true,
          updatedAt: true,
          store: { select: { name: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 20,
      });

      if (metaRecords.length > 0) {
        const ids = metaRecords.map((r) => r.id);
        const jsonRows = await prisma.blueprintRecord.findMany({
          where: { id: { in: ids } },
          select: { id: true, blueprintJson: true },
        });
        const jsonById = new Map(jsonRows.map((row) => [row.id, row.blueprintJson]));

        const summaries: BlueprintSummary[] = metaRecords.map((r) => {
          let pageCount = 1;
          let themePreset = 'heritage-gold';
          try {
            const rawJson = jsonById.get(r.id);
            if (rawJson) {
              const envelope = JSON.parse(rawJson) as SavedBlueprintEnvelope;
              pageCount = envelope.blueprint?.pages?.length || 1;
              themePreset = envelope.blueprint?.theme?.preset || 'heritage-gold';
            }
          } catch { }

          return {
            id: r.id,
            storeId: r.storeId,
            storeName: r.store?.name || 'SellerHub Store',
            version: r.version,
            updatedAt: r.updatedAt.toISOString(),
            pageCount,
            themePreset,
          };
        });

        return { success: true, data: summaries };
      }
    } catch (err: any) {
      console.warn('[BlueprintStorage.list] Prisma error, using fallback:', err.message);
    }

    // Fallback list
    const fallback = readFallbackFile(storeId);
    if (fallback) {
      return {
        success: true,
        data: [
          {
            id: 'fallback_record_1',
            storeId: fallback.storeId,
            storeName: fallback.storeName,
            version: fallback.version,
            updatedAt: fallback.lastEditedAt,
            pageCount: fallback.blueprint.pages.length,
            themePreset: fallback.blueprint.theme?.preset || 'heritage-gold',
          },
        ],
      };
    }

    return { success: true, data: [] };
  },
};
