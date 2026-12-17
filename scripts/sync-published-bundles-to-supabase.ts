import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { publishStorefront } from '@/lib/generator/publish';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { normalizeStoreBlueprint } from '@/lib/schemas/blueprint-normalizer';
import { supabaseAdmin, isSupabaseConfigured, syncPublishedBundleToCloud } from '@/lib/storage/supabase-storage';

const TEST_FIXTURE_RE = /^(vitest-|test[_-]|int_test|antigravity_e2e|store_test_|id_test-|README\.md|theme-verify-)/i;

async function main() {
  const pubDir = path.resolve(process.cwd(), 'published');
  const targetSlugs = new Set<string>();

  if (fs.existsSync(pubDir)) {
    for (const entry of fs.readdirSync(pubDir)) {
      if (TEST_FIXTURE_RE.test(entry)) continue;
      const full = path.join(pubDir, entry);
      if (fs.statSync(full).isDirectory() && fs.existsSync(path.join(full, 'index.html'))) {
        targetSlugs.add(entry);
      }
    }
  }

  // Also include published stores from data/db.json
  try {
    const dbPath = path.resolve(process.cwd(), 'data', 'db.json');
    if (fs.existsSync(dbPath)) {
      const db = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
      for (const s of db?.stores || []) {
        const slug = String(s.slug || '').trim();
        if (slug && !TEST_FIXTURE_RE.test(slug) && s.isPublished) {
          targetSlugs.add(slug);
        }
      }
    }
  } catch {}

  const results: any[] = [];
  for (const slug of Array.from(targetSlugs)) {
    let bp: any = null;
    try {
      const loadRes = await blueprintStorage.load({ storeId: slug });
      if (loadRes.success && loadRes.data?.blueprint) {
        bp = loadRes.data.blueprint;
      }
    } catch {}

    // Fallback: synthesize from sample blueprint + manifest/supabase metadata if only published directory existed
    if (!bp) {
      let manifest: any = {};
      const mPath = path.join(pubDir, slug, 'manifest.json');
      if (fs.existsSync(mPath)) {
        try {
          manifest = JSON.parse(fs.readFileSync(mPath, 'utf-8'));
        } catch {}
      }
      const raw = JSON.parse(JSON.stringify(sampleStoreBlueprint));
      raw.store = {
        ...raw.store,
        id: manifest.storeId || slug,
        slug,
        name: manifest.storeName || slug,
        logoUrl: manifest.logoUrl || raw.store.logoUrl || '',
        faviconUrl: manifest.faviconUrl || raw.store.faviconUrl || '',
      };
      bp = normalizeStoreBlueprint(raw);
    } else {
      bp = {
        ...bp,
        store: {
          ...(bp.store || {}),
          slug,
        },
      };
    }

    const res = await publishStorefront({
      blueprint: bp,
      storeId: slug,
    });

    // Ensure full bundle upload to Supabase Storage even if >15s
    if (res.success && res.outputDir) {
      await syncPublishedBundleToCloud(res.storeId || slug, res.outputDir);
    }

    results.push({
      slug,
      success: res.success,
      pagesCount: res.pagesGenerated?.length || 0,
      hasStoryHtml: fs.existsSync(path.join(pubDir, slug, 'story.html')),
      error: res.error || null,
    });
  }

  // Verify live Supabase store-assets published folder
  let cloudDirs: string[] = [];
  if (isSupabaseConfigured() && supabaseAdmin) {
    const { data } = await supabaseAdmin.storage.from('store-assets').list('published', { limit: 100 });
    cloudDirs = (data || []).map((d) => d.name);
  }

  console.log(JSON.stringify({ synced: results, cloudPublishedDirs: cloudDirs }, null, 2));
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
