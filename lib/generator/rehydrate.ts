import fs from 'fs';
import path from 'path';
import type { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { publishStorefront } from '@/lib/generator/publish';
import { getTenantStoreAliases as getAliases, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { fetchPublishedArtifactFromCloud, isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { normalizeStoreBlueprint } from '@/lib/schemas/blueprint-normalizer';

const inFlightRehydrates = new Map<string, Promise<{ rehydrated: boolean; canonicalSlug: string }>>();

function readDbJsonStore(aliases: string[]): any | null {
  try {
    const dbPath = path.resolve(process.cwd(), 'data', 'db.json');
    if (!fs.existsSync(dbPath)) return null;
    const raw = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
    if (!Array.isArray(raw?.stores)) return null;
    return (
      raw.stores.find((s: any) =>
        aliases.some((a) => isTenantMatch(s.slug, a) || isTenantMatch(s.id, a))
      ) || null
    );
  } catch {
    return null;
  }
}

/**
 * Resolves the canonical store slug and rehydrates the static published bundle on local disk
 * + Supabase Storage (`store-assets/published/<slug>/...`) when ephemeral disk was wiped
 * (e.g. Render sleep/redeploy) or an older publish missed sub-pages.
 */
export async function rehydratePublishedStoreIfNeeded(params: {
  storeSlug: string;
  missingRelativePath?: string;
  request?: NextRequest | null;
}): Promise<{ rehydrated: boolean; canonicalSlug: string }> {
  const rawSlug = String(params.storeSlug || '').trim();
  const baseAliases = Array.from(
    new Set([normalizeTenantStoreId(rawSlug), ...getAliases(rawSlug)])
  ).filter(Boolean);

  if (baseAliases.length === 0) {
    return { rehydrated: false, canonicalSlug: rawSlug };
  }

  const dedupeKey = baseAliases[0];
  const existingPromise = inFlightRehydrates.get(dedupeKey);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async (): Promise<{ rehydrated: boolean; canonicalSlug: string }> => {
    let canonicalSlug = normalizeTenantStoreId(rawSlug);
    let isPublished = false;
    let supabaseStoreRow: any = null;
    let hasCloudIndex = false;

    // 1. Check Prisma Store & PublishedDeployment
    try {
      const dbStore = await prisma.store.findFirst({
        where: {
          OR: baseAliases.flatMap((alias) => [{ slug: alias }, { id: alias }]),
        },
        select: { id: true, slug: true, name: true, category: true },
      });
      if (dbStore) {
        canonicalSlug = normalizeTenantStoreId(dbStore.slug || dbStore.id, canonicalSlug);
        const deployment = await prisma.publishedDeployment.findFirst({
          where: { storeId: dbStore.id },
          select: { id: true },
        });
        if (deployment) isPublished = true;
      }
    } catch {}

    // 2. Check local data/db.json
    const jsonStore = readDbJsonStore([...baseAliases, canonicalSlug]);
    if (jsonStore) {
      if (jsonStore.slug) canonicalSlug = normalizeTenantStoreId(jsonStore.slug, canonicalSlug);
      if (jsonStore.isPublished) isPublished = true;
    }

    // 3. Check Supabase stores / store_themes
    const canQuerySupabase =
      isSupabaseConfigured() &&
      supabaseAdmin &&
      (!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1');
    if (canQuerySupabase && supabaseAdmin) {
      try {
        const searchList = Array.from(new Set([...baseAliases, canonicalSlug]));
        await Promise.race([
          (async () => {
            const [{ data: sbStores }, { data: sbThemes }] = await Promise.all([
              supabaseAdmin!
                .from('stores')
                .select('*')
                .or(`slug.in.(${searchList.join(',')}),id.in.(${searchList.join(',')})`)
                .limit(2),
              supabaseAdmin!
                .from('store_themes')
                .select('store_id,is_published')
                .in('store_id', searchList)
                .limit(2),
            ]);
            if (Array.isArray(sbStores) && sbStores.length > 0) {
              supabaseStoreRow = sbStores[0];
              if (supabaseStoreRow.slug) {
                canonicalSlug = normalizeTenantStoreId(supabaseStoreRow.slug, canonicalSlug);
              }
              if (supabaseStoreRow.preferences?.isPublished) {
                isPublished = true;
              }
            }
            if (Array.isArray(sbThemes) && sbThemes.some((t: any) => t.is_published)) {
              isPublished = true;
            }
          })(),
          new Promise((resolve) => setTimeout(resolve, 2500)),
        ]);
      } catch {}
    }

    // 4. Check if index.html exists in Supabase cloud storage (indicating a prior publish missing this sub-page)
    const allAliases = Array.from(new Set([...baseAliases, canonicalSlug]));
    if (!isPublished) {
      for (const alias of allAliases) {
        const localIdx = path.resolve(process.cwd(), 'published', alias, 'index.html');
        if (fs.existsSync(localIdx)) {
          isPublished = true;
          hasCloudIndex = true;
          break;
        }
      }
    }
    if (!isPublished && !hasCloudIndex) {
      const idxBuf = await fetchPublishedArtifactFromCloud(canonicalSlug, 'index.html');
      if (idxBuf) {
        isPublished = true;
        hasCloudIndex = true;
      }
    }

    // 5. Load real persisted blueprint across aliases via unified blueprintStorage (ignoring synthetic v0 placeholders)
    let loadedBlueprint: any = null;
    for (const alias of allAliases) {
      try {
        const loadRes = await blueprintStorage.load({ storeId: alias });
        const isSyntheticPlaceholder =
          loadRes.data?.version === 0 && loadRes.data?.lastEditedAt === '1970-01-01T00:00:00.000Z';
        if (loadRes.success && loadRes.data?.blueprint && !isSyntheticPlaceholder) {
          loadedBlueprint = loadRes.data.blueprint;
          if (loadRes.data.dataSourceMode === 'live') {
            isPublished = true;
          }
          break;
        }
      } catch {}
    }

    if (!isPublished && loadedBlueprint?.store?.isPublished) {
      isPublished = true;
    }

    // Allow rehydrating stores registered in Supabase `stores` table when requested via /published/<slug>/...
    // even if their local blueprint pre-dated Supabase blueprint sync.
    if (!loadedBlueprint && supabaseStoreRow && (isPublished || !params.missingRelativePath || params.missingRelativePath === 'index.html')) {
      const syntheticRaw = JSON.parse(JSON.stringify(sampleStoreBlueprint));
      syntheticRaw.store = {
        ...syntheticRaw.store,
        id: supabaseStoreRow.id || canonicalSlug,
        slug: canonicalSlug,
        name: supabaseStoreRow.name || canonicalSlug,
        category: supabaseStoreRow.category || syntheticRaw.store.category,
        email: supabaseStoreRow.owner_email || syntheticRaw.store.email,
        phone: supabaseStoreRow.phone || syntheticRaw.store.phone,
        logoUrl: supabaseStoreRow.preferences?.logoUrl || syntheticRaw.store.logoUrl || '',
        faviconUrl: supabaseStoreRow.preferences?.faviconUrl || syntheticRaw.store.faviconUrl || '',
      };
      if (supabaseStoreRow.theme_config && typeof supabaseStoreRow.theme_config === 'object') {
        syntheticRaw.theme = {
          ...syntheticRaw.theme,
          ...supabaseStoreRow.theme_config,
        };
      }
      loadedBlueprint = normalizeStoreBlueprint(syntheticRaw);
      if (supabaseStoreRow.preferences?.isPublished) {
        isPublished = true;
      }
    }

    if (!loadedBlueprint || !isPublished) {
      return { rehydrated: false, canonicalSlug };
    }

    // Canonicalize slug before republishing
    const finalBlueprint = {
      ...loadedBlueprint,
      store: {
        ...(loadedBlueprint.store || {}),
        slug: canonicalSlug,
      },
    };

    const pubRes = await publishStorefront({
      blueprint: finalBlueprint,
      storeId: canonicalSlug,
      request: params.request || null,
    });

    return {
      rehydrated: Boolean(pubRes.success),
      canonicalSlug: pubRes.storeId || canonicalSlug,
    };
  })();

  inFlightRehydrates.set(dedupeKey, task);
  try {
    return await task;
  } finally {
    inFlightRehydrates.delete(dedupeKey);
  }
}
