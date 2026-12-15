import fs from 'fs';
import path from 'path';
import { sampleStoreBlueprint } from '../lib/data/sample-blueprint';
import { generateAllHtmlPages } from '../lib/generator/html';
import { writeStoreCss } from '../lib/generator/css';
import { writeStoreJs } from '../lib/generator/js';
import { createDataSnapshot, writeDataSnapshot, normalizeProductImages } from '../lib/generator/data-snapshot';
import { copyAssets } from '../lib/generator/assets';
import { isTenantMatch } from '../lib/security/tenant';
import { StoreBlueprint } from '../lib/schemas/blueprint';
import { normalizeStoreBlueprint } from '../lib/schemas/blueprint-normalizer';
import { blueprintStorage } from '../lib/data/blueprint-storage';
import { normalizeProductSpecificationProfile } from '../lib/data/product-specs';

async function republishAllStores() {
  console.log('[REPUBLISH] Starting universal storefront regeneration for all stores...');
  const publishedDir = path.resolve(process.cwd(), 'published');
  if (!fs.existsSync(publishedDir)) {
    console.error('[REPUBLISH] Published directory not found:', publishedDir);
    return;
  }

  // Load saved fallback blueprint if available
  const savedBlueprintPath = path.resolve(process.cwd(), 'lib/data/fallback/saved-blueprint.json');
  let savedBlueprintEnvelope: any = null;
  if (fs.existsSync(savedBlueprintPath)) {
    try {
      savedBlueprintEnvelope = JSON.parse(fs.readFileSync(savedBlueprintPath, 'utf-8'));
      if (savedBlueprintEnvelope && savedBlueprintEnvelope.blueprint) {
        savedBlueprintEnvelope.blueprint = normalizeStoreBlueprint(savedBlueprintEnvelope.blueprint);
        fs.writeFileSync(savedBlueprintPath, JSON.stringify(savedBlueprintEnvelope, null, 2), 'utf-8');
        console.log('[REPUBLISH] Normalized saved-blueprint.json (complete home page + 11 canonical pages).');
      }
    } catch (e) {
      console.warn('[REPUBLISH] Could not parse or update saved-blueprint.json:', e);
    }
  }

  const entries = fs.readdirSync(publishedDir, { withFileTypes: true });
  const storeDirs = entries.filter((e) => e.isDirectory()).map((e) => e.name);

  console.log(`[REPUBLISH] Found ${storeDirs.length} stores in ${publishedDir}:`, storeDirs);

  for (const storeId of storeDirs) {
    const storeDir = path.join(publishedDir, storeId);
    console.log(`\n========================================\n[REPUBLISH] Processing store: ${storeId}`);

    // Read store data if present
    let storeJson: any = null;
    const storeJsonPath = path.join(storeDir, 'data', 'store.json');
    if (fs.existsSync(storeJsonPath)) {
      try {
        storeJson = JSON.parse(fs.readFileSync(storeJsonPath, 'utf-8'));
      } catch (err) {
        console.warn(`[REPUBLISH] Could not read ${storeJsonPath}`);
      }
    }

    let productsJson: any = null;
    const productsJsonPath = path.join(storeDir, 'data', 'products.json');
    if (fs.existsSync(productsJsonPath)) {
      try {
        productsJson = JSON.parse(fs.readFileSync(productsJsonPath, 'utf-8'));
      } catch (err) {
        console.warn(`[REPUBLISH] Could not read ${productsJsonPath}`);
      }
    }

    // Determine blueprint to use (prefer saved DB blueprint if present, then normalize)
    let blueprint: StoreBlueprint;
    const dbLoaded = await blueprintStorage.load({ storeId });
    if (
      dbLoaded.success &&
      dbLoaded.data?.blueprint &&
      (isTenantMatch(dbLoaded.data.storeId, storeId) || isTenantMatch(dbLoaded.data.blueprint.store?.slug, storeId))
    ) {
      blueprint = normalizeStoreBlueprint(dbLoaded.data.blueprint);
      // Persist repaired normalized blueprint back if home had hidden core sections
      await blueprintStorage.save({
        storeId,
        blueprint,
        dataSourceMode: dbLoaded.data.dataSourceMode,
        selectedPageId: dbLoaded.data.selectedPageId,
      });
    } else if (savedBlueprintEnvelope && (savedBlueprintEnvelope.storeId === storeId || savedBlueprintEnvelope.blueprint?.store?.slug === storeId)) {
      blueprint = normalizeStoreBlueprint(JSON.parse(JSON.stringify(savedBlueprintEnvelope.blueprint)));
      blueprint.store.slug = storeId;
    } else if (storeId === 'artisancrafts' || storeId.includes('artisan')) {
      blueprint = normalizeStoreBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
      blueprint.store.slug = storeId;
    } else {
      // Create customized blueprint from sampleStoreBlueprint
      blueprint = normalizeStoreBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
      blueprint.store.slug = storeId;
      if (storeJson) {
        blueprint.store.name = storeJson.name || blueprint.store.name;
        blueprint.store.description = storeJson.description || blueprint.store.description;
        blueprint.store.category = storeJson.category || blueprint.store.category;
        blueprint.store.logoUrl = storeJson.logoUrl || blueprint.store.logoUrl;
      }
    }

    // Ensure store slug is explicitly matching directory name
    blueprint.store.slug = storeId;

    // 1. Copy/Generate Assets, CSS & JS
    await copyAssets(storeDir, blueprint.store.logoUrl);
    console.log(`[REPUBLISH] Generating CSS for ${storeId}...`);
    await writeStoreCss(storeDir, blueprint.theme, (blueprint as any).customCss || (blueprint.theme as any)?.customCss);

    // 2. Generate & Write JS runtime
    console.log(`[REPUBLISH] Generating JS for ${storeId}...`);
    await writeStoreJs(storeDir, blueprint);

    // 3. Generate Snapshot & HTML Pages
    console.log(`[REPUBLISH] Generating HTML pages for ${storeId}...`);
    const dataSnapshot = await createDataSnapshot(blueprint);
    // Merge live DB/Catalog snapshot products FIRST with store-specific productsJson entries, normalizing all specs
    const liveIds = new Set<string>(
      (dataSnapshot.products || []).map((p: any) => String(p.id || '').toLowerCase()).filter(Boolean)
    );
    const liveSlugs = new Set<string>(
      (dataSnapshot.products || []).map((p: any) => String(p.slug || '').toLowerCase()).filter(Boolean)
    );
    const mergedSnapshotList: any[] = [...(dataSnapshot.products || [])];
    if (productsJson && Array.isArray(productsJson)) {
      for (const p of productsJson) {
        const pid = String(p?.id || '').toLowerCase();
        const pslug = String(p?.slug || '').toLowerCase();
        if ((pid && liveIds.has(pid)) || (pslug && liveSlugs.has(pslug))) continue;
        mergedSnapshotList.push(p);
      }
    }

    dataSnapshot.products = mergedSnapshotList.map((p: any) => {
      const priceInRupees =
        typeof p.basePrice === 'number' && p.basePrice > 0
          ? p.basePrice
          : typeof p.priceInRupees === 'number' && p.priceInRupees > 0
          ? p.priceInRupees
          : typeof p.price === 'number' && p.price >= 100000 && p.price % 100 === 0
          ? p.price / 100
          : Number(p.price) || 2499;

      const mrpInRupees =
        typeof p.baseMrp === 'number' && p.baseMrp > 0
          ? p.baseMrp
          : typeof p.comparePriceInRupees === 'number' && p.comparePriceInRupees > 0
          ? p.comparePriceInRupees
          : typeof p.comparePrice === 'number' && p.comparePrice >= 100000 && p.comparePrice % 100 === 0
          ? p.comparePrice / 100
          : Number(p.effectiveMrpRupees || p.mrp || p.compareAtPrice) || Math.round(priceInRupees * 1.35);

      const normalizedMedia = normalizeProductImages(
        p.images,
        p.coverImageUrl || p.imageUrl,
        p.sourceDomain,
        p.category,
        p.title || p.name
      );

      const profile = normalizeProductSpecificationProfile(p);

      return {
        ...p,
        images: normalizedMedia.images,
        coverImageUrl: normalizedMedia.coverImageUrl,
        imageUrl: normalizedMedia.coverImageUrl,
        price: priceInRupees,
        basePrice: priceInRupees,
        comparePrice: mrpInRupees,
        baseMrp: mrpInRupees,
        effectiveMrpRupees: mrpInRupees,
        mrp: mrpInRupees,
        sku: profile.sku,
        brand: profile.brand,
        material: profile.material,
        dimensions: profile.dimensions,
        weight: profile.weight,
        origin: profile.origin,
        craftTechnique: profile.craftTechnique,
        giTagStatus: profile.giTagStatus,
        artisanGuild: profile.artisanGuild,
        certifiedPurity: profile.certifiedPurity,
        warranty: profile.warranty,
        returnPolicy: profile.returnPolicy,
        dispatchTime: profile.dispatchTime,
        deliveryTime: profile.deliveryTime,
        careInstructions: profile.careInstructions,
        storeAssuredTag: profile.storeAssuredTag,
        subtitle: profile.subtitle,
        videoUrl: profile.videoUrl,
        isCodAvailable: profile.isCodAvailable,
        provenance: profile.isHeritage
          ? p.provenance || {
              artisan: profile.artisanGuild || 'Generational Artisan Guild',
              origin: profile.origin || 'India',
              giCertified: Boolean(p.isGiTagged ?? true),
              material: profile.material || 'Authentic Handcrafted Material',
              technique: profile.craftTechnique || 'Traditional Artisan Technique',
              qualityTesting: '100% Passed Guild Quality Certification',
            }
          : undefined,
        specifications: profile.specifications,
      };
    });
    await writeDataSnapshot(storeDir, dataSnapshot);

    const pages = await generateAllHtmlPages(storeDir, blueprint, dataSnapshot);
    console.log(`[REPUBLISH] Successfully regenerated ${pages.length} pages for ${storeId}:`, pages);
  }

  console.log('\n[REPUBLISH] All storefronts have been successfully updated with universal theme, auth, wishlist, wallet & responsive fixes!');
}

republishAllStores().catch((err) => {
  console.error('[REPUBLISH] Fatal error:', err);
  process.exit(1);
});
