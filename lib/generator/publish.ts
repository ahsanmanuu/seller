import fs from 'fs';
import path from 'path';
import { StoreBlueprint, StoreBlueprintSchema } from '../schemas/blueprint';
import { normalizeStoreBlueprint } from '../schemas/blueprint-normalizer';
import { createDataSnapshot, writeDataSnapshot } from './data-snapshot';
import { writeStoreCss } from './css';
import { writeStoreJs } from './js';
import { copyAssets } from './assets';
import { generateAllHtmlPages } from './html';
import { prisma } from '../prisma';
import { sanitizeStoreId, validatePathSafety } from '../security/sanitize';
import { isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
import { blueprintStorage } from '../data/blueprint-storage';
import { supabaseAdmin, isSupabaseConfigured, syncPublishedBundleToCloud } from '../storage/supabase-storage';
import { getPaymentGatewaysHub, writePaymentGatewaysToPublishedDir } from '../data/payment-gateways-service';
import { writeDomainConfigToPublishedDir } from '../data/domain-service';
import { getStoreMotionConfig, writeMotionConfigToPublishedDir } from '../motion/motion-config';
import { writeNotificationsToPublishedDir } from '../data/notification-service';
import { writeOfferSettingsToPublishedDir } from '../data/offer-settings-service';
import { writeSupportSettingsToPublishedDir } from '../data/support-settings-service';
import { writeInventorySettingsToPublishedDir } from '../data/inventory-settings-service';
import { writeFinanceSettingsToPublishedDir } from '../data/finance-settings-service';
import { writeSocialMediaToPublishedDir } from '../data/social-media-service';
import { writeInvoiceSettingsToPublishedDir } from '../data/invoice-settings-service';
import { writeAiAgentsSettingsToPublishedDir } from '../data/ai-agents-service';
import { writeLeadSettingsToPublishedDir } from '../data/lead-generation-service';
import { writeLogisticsConfigToPublishedDir } from '../data/logistics-aggregators-service';
import { writeSecuritySettingsToPublishedDir } from '../data/security-settings-service';
import { writeKycToPublishedDir } from '../data/kyc-service';
import { resolvePublishedStoreUrl } from '../branding/store-url';

export interface PublishResult {
  success: boolean;
  storeId?: string;
  storeName?: string;
  outputDir?: string;
  url?: string;
  port?: number;
  pagesGenerated?: string[];
  publishedAt?: string;
  error?: string;
  validationErrors?: any[];
}

export const PUBLISHED_DEFAULT_PORT = 4100;

export async function publishStorefront(params: {
  blueprint: StoreBlueprint;
  storeId?: string;
  customPort?: number;
  request?: { headers?: { get(name: string): string | null }; url?: string } | null;
}): Promise<PublishResult> {
  const blueprint = normalizeStoreBlueprint(params.blueprint);

  // 1. Validate Blueprint Schema using Zod
  const validation = StoreBlueprintSchema.safeParse(blueprint);
  if (!validation.success) {
    return {
      success: false,
      error: 'Cannot publish invalid blueprint. Schema validation failed.',
      validationErrors: validation.error.issues,
    };
  }

  // 2. Sanitize canonical publish slug and prevent Path Traversal
  // Honor explicit params.storeId unless it is purely an internal seed/DB alias for the same store.
  let safeStoreId: string;
  try {
    const bpSlug = blueprint.store?.slug ? normalizeTenantStoreId(blueprint.store.slug) : '';
    const paramSlug = params.storeId ? normalizeTenantStoreId(params.storeId) : '';
    const isParamInternalAlias =
      paramSlug === 'store_artisan_01' ||
      paramSlug === 'store_artisan_crafts' ||
      (Boolean(blueprint.store?.id) && normalizeTenantStoreId(blueprint.store.id) === paramSlug) ||
      isTenantMatch(bpSlug, paramSlug);
    const useBpSlug =
      Boolean(bpSlug) &&
      (!paramSlug || (isParamInternalAlias && (bpSlug !== 'artisancrafts' || isTenantMatch(paramSlug, 'artisancrafts'))));
    const rawStoreId = useBpSlug ? bpSlug : (paramSlug || bpSlug || 'artisancrafts');
    safeStoreId = sanitizeStoreId(rawStoreId);
  } catch (err: any) {
    return {
      success: false,
      error: `Security Validation Failed: ${err.message}`,
    };
  }

  const storeId = safeStoreId;
  if (blueprint.store) {
    blueprint.store.slug = storeId;
  }
  const storeName = blueprint.store.name || 'SellerHub Store';
  const port = params.customPort || PUBLISHED_DEFAULT_PORT;
  const publishedAt = new Date().toISOString();

  // Validate that output directory is strictly within published base directory
  const basePublishedDir = path.resolve(process.cwd(), 'published');
  let outputDir: string;
  try {
    outputDir = validatePathSafety(basePublishedDir, path.join(basePublishedDir, safeStoreId));
  } catch (err: any) {
    return {
      success: false,
      error: err.message,
    };
  }

  try {
    // 2. Ensure base output directories exist
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // 3. Freeze & generate Data Snapshot JSON files
    const dataSnapshot = await createDataSnapshot(blueprint);
    await writeDataSnapshot(outputDir, dataSnapshot);

    // 4. Generate standalone CSS with CSS variables + store-level customCss
    await writeStoreCss(outputDir, blueprint.theme, blueprint.customCss || (blueprint.theme as any)?.customCss);

    // 5. Generate standalone client JS runtime
    await writeStoreJs(outputDir, blueprint);

    // 6. Copy assets, bespoke store favicon/logo & referenced uploaded media
    const { normalizeStoreLogoHref } = await import('../branding/store-branding');
    const allPublishSections = (blueprint.pages || []).flatMap((p: any) => p?.sections || []);
    const masterHeaderLogo = allPublishSections
      .find((s: any) => s?.type === 'header' && normalizeStoreLogoHref(s?.props?.logoUrl, storeId))?.props?.logoUrl;
    const masterFooterLogo = allPublishSections
      .find((s: any) => s?.type === 'footer' && normalizeStoreLogoHref(s?.props?.logoUrl, storeId))?.props?.logoUrl;
    const effectiveLogoUrl =
      normalizeStoreLogoHref(masterHeaderLogo, storeId) ||
      normalizeStoreLogoHref(masterFooterLogo, storeId) ||
      normalizeStoreLogoHref(blueprint.store.logoUrl, storeId) ||
      normalizeStoreLogoHref(dataSnapshot.settings?.logoUrl, storeId) ||
      normalizeStoreLogoHref(dataSnapshot.store?.logoUrl, storeId) ||
      '';
    const effectiveFaviconUrl = blueprint.store.faviconUrl || dataSnapshot.settings?.faviconUrl || dataSnapshot.store?.faviconUrl || '';

    const assetManifest = await copyAssets(outputDir, effectiveLogoUrl, blueprint, dataSnapshot, {
      storeName,
      storeSlug: storeId,
      faviconUrl: effectiveFaviconUrl,
      primaryColor: blueprint.theme?.colors?.primary,
      secondaryColor: blueprint.theme?.colors?.secondary,
      backgroundColor: blueprint.theme?.colors?.background,
    });

    // 7. Generate all static HTML pages (required, auth, policy & custom pages)
    const pagesGenerated = await generateAllHtmlPages(outputDir, blueprint, dataSnapshot, assetManifest);

    // 7b. Sync published blueprint back to blueprintStorage so future publishes & reloads retain every edit
    try {
      await blueprintStorage.save({
        storeId,
        blueprint,
        dataSourceMode: 'live',
      });
    } catch { }

    // 8. Record deployment in Prisma or fallback
    const localUrl = resolvePublishedStoreUrl(storeId, { request: params.request, port });

    try {
      // Find or create parent store
      let storeRecord = await prisma.store.findFirst({
        where: {
          OR: [{ id: storeId }, { slug: blueprint.store.slug || storeId }],
        },
      });

      if (!storeRecord) {
        storeRecord = await prisma.store.create({
          data: {
            id: storeId,
            name: storeName,
            slug: blueprint.store.slug || storeId,
            category: blueprint.store.category || 'General',
          },
        });
      }

      await prisma.publishedDeployment.create({
        data: {
          storeId: storeRecord.id,
          outputDir,
          url: localUrl,
          port,
        },
      });
    } catch (err: any) {
      console.warn('[PublishEngine] Prisma record skipped, writing JSON manifest:', err.message);
    }

    // 8b. Silently mirror publish metadata & canonical URL into data/db.json and Supabase
    try {
      const dbJsonPath = path.resolve(process.cwd(), 'data', 'db.json');
      if (fs.existsSync(dbJsonPath)) {
        const db = JSON.parse(fs.readFileSync(dbJsonPath, 'utf-8'));
        if (Array.isArray(db.stores)) {
          const sIdx = db.stores.findIndex(
            (s: any) => isTenantMatch(s.slug, storeId) || isTenantMatch(s.id, storeId)
          );
          if (sIdx !== -1) {
            db.stores[sIdx] = {
              ...db.stores[sIdx],
              name: storeName,
              slug: storeId,
              logoUrl: effectiveLogoUrl || db.stores[sIdx].logoUrl || '',
              faviconUrl: effectiveFaviconUrl || effectiveLogoUrl || db.stores[sIdx].faviconUrl || '',
              themeId: blueprint.theme?.preset || db.stores[sIdx].themeId,
              themeConfig: blueprint.theme,
              preferences: {
                ...(db.stores[sIdx].preferences || {}),
                themeMode: blueprint.theme?.mode === 'dark' ? 'dark' : 'light',
              },
              isPublished: true,
              publishedUrl: localUrl,
              localStoreUrl: `/published/${storeId}/index.html`,
              lastPublishedAt: publishedAt,
            };
            fs.writeFileSync(dbJsonPath, JSON.stringify(db, null, 2), 'utf-8');
          }
        }
      }
    } catch { }

    if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
      try {
        await Promise.race([
          (async () => {
            const { data: existingStore } = await supabaseAdmin!
              .from('stores')
              .select('id, name, preferences')
              .or(`id.eq.${storeId},slug.eq.${storeId}`)
              .limit(1)
              .maybeSingle();
            const prevPrefs =
              existingStore?.preferences &&
              typeof existingStore.preferences === 'object' &&
              !Array.isArray(existingStore.preferences)
                ? existingStore.preferences
                : {};
            const isLegacyArtisan = /^(artisancrafts|store_artisan_01)$/i.test(storeId);
            const safePublishName =
              storeName && (isLegacyArtisan || !/artisancrafts\s*by\s*priya/i.test(String(storeName)))
                ? storeName
                : existingStore?.name && (isLegacyArtisan || !/artisancrafts\s*by\s*priya/i.test(String(existingStore.name)))
                  ? existingStore.name
                  : storeId;
            await Promise.allSettled([
              supabaseAdmin!
                .from('stores')
                .upsert(
                  {
                    id: existingStore?.id || storeId,
                    name: safePublishName,
                    slug: storeId,
                    theme_config: blueprint.theme,
                    preferences: {
                      ...prevPrefs,
                      logoUrl: effectiveLogoUrl || prevPrefs.logoUrl || '',
                      faviconUrl: effectiveFaviconUrl || effectiveLogoUrl || prevPrefs.faviconUrl || '',
                      isPublished: true,
                      publishedUrl: localUrl,
                      lastPublishedAt: publishedAt,
                    },
                  },
                  { onConflict: 'id' }
                ),
              supabaseAdmin!
                .from('store_themes')
                .upsert(
                {
                  id: `theme_${storeId}_${String(blueprint.theme?.preset || 'custom')}`,
                  store_id: storeId,
                  active_theme_id: String(blueprint.theme?.preset || 'custom'),
                  name: `${storeName} (${String(blueprint.theme?.preset || 'custom')})`,
                  primary_color: blueprint.theme?.colors?.primary || '#10B981',
                  secondary_color: blueprint.theme?.colors?.secondary || '#F59E0B',
                  background_color: blueprint.theme?.colors?.background || '#FAF7F2',
                  text_color: blueprint.theme?.colors?.text || '#0F172A',
                  font_family: blueprint.theme?.typography?.fontHeading || "'Cinzel', serif",
                  font_size: blueprint.theme?.typography?.fontSizeBase || '16px',
                  is_published: true,
                  ...(effectiveLogoUrl ? { logo_url: effectiveLogoUrl } : {}),
                  updated_at: publishedAt,
                },
                { onConflict: 'id' }
              ),
            ]);
          })(),
          new Promise((resolve) => setTimeout(resolve, 3500)),
        ]);
      } catch { }
    }

    // Write a manifest.json in the published folder
    const manifest = {
      storeId,
      storeName,
      logoUrl: effectiveLogoUrl || '',
      faviconUrl: assetManifest.faviconHref,
      version: blueprint.version || 1,
      publishedAt,
      url: localUrl,
      port,
      pagesGenerated,
    };
    fs.writeFileSync(path.join(outputDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');
    await getPaymentGatewaysHub(storeId).catch(() => undefined);
    writePaymentGatewaysToPublishedDir(storeId, outputDir);
    writeDomainConfigToPublishedDir(storeId, outputDir);
    writeNotificationsToPublishedDir(storeId, outputDir);
    writeOfferSettingsToPublishedDir(storeId, outputDir);
    writeSupportSettingsToPublishedDir(storeId, outputDir);
    writeInventorySettingsToPublishedDir(storeId, outputDir);
    writeFinanceSettingsToPublishedDir(storeId, outputDir);
    await writeSocialMediaToPublishedDir(storeId, outputDir);
    writeInvoiceSettingsToPublishedDir(storeId, outputDir);
    writeAiAgentsSettingsToPublishedDir(storeId, outputDir);
    await writeLeadSettingsToPublishedDir(storeId, outputDir);
    await writeLogisticsConfigToPublishedDir(storeId, outputDir);
    writeSecuritySettingsToPublishedDir(storeId, outputDir);
    writeKycToPublishedDir(storeId, outputDir);
    const motionCfg = await getStoreMotionConfig(storeId).catch(() => undefined);
    writeMotionConfigToPublishedDir(storeId, outputDir, motionCfg);

    // Sync published files & manifest to Prisma PublishedArtifact + Supabase Storage cleanly
    try {
      await Promise.race([
        syncPublishedBundleToCloud(storeId, outputDir),
        new Promise((resolve) => setTimeout(resolve, 15000)),
      ]);
    } catch { }

    return {
      success: true,
      storeId,
      storeName,
      outputDir,
      url: localUrl,
      port,
      pagesGenerated,
      publishedAt,
    };
  } catch (err: any) {
    console.error('[PublishEngine] Fatal error during publish:', err);
    return {
      success: false,
      error: `Publish pipeline failed: ${err.message}`,
    };
  }
}

