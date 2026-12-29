import { NextRequest, NextResponse } from 'next/server';
import {
  buildBuilderThemesGalleryCatalog,
  buildGalleryThemePreviewBlueprint,
  getGalleryThemeEntry,
  getGalleryThemeSampleProducts,
} from '@/lib/theme/themes-gallery';
import { supabaseAdmin, isSupabaseConfigured } from '@/lib/storage/supabase-storage';
import { getOrSetCache } from '@/lib/cache/redis-cache';
import { getCircuitBreaker } from '@/lib/resilience/circuit-breaker';

export const dynamic = 'force-dynamic';

const GALLERY_CACHE_TTL_MS = 300_000; // 5 min for mostly-static themes catalog
const themeCountBreaker = getCircuitBreaker('supabase-theme-count', {
  failureThreshold: 3,
  resetTimeoutMs: 30_000,
  requestTimeoutMs: 1_500,
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const themeId = searchParams.get('themeId')?.trim();
    const includeBlueprint = searchParams.get('blueprint') === '1';

    if (themeId) {
      const entry = getGalleryThemeEntry(themeId);
      if (!entry) {
        return NextResponse.json(
          { success: false, error: `Theme '${themeId}' not found in Builder Themes Gallery.` },
          { status: 404 }
        );
      }

      return NextResponse.json(
        {
          success: true,
          theme: entry,
          products: getGalleryThemeSampleProducts(themeId),
          ...(includeBlueprint
            ? { blueprint: buildGalleryThemePreviewBlueprint(themeId) }
            : {}),
        },
        { headers: { 'Cache-Control': 'public, max-age=120, stale-while-revalidate=600' } }
      );
    }

    const payload = await getOrSetCache(
      'themes:gallery:v1',
      async () => {
        const catalog = buildBuilderThemesGalleryCatalog();
        let dbActiveThemeCount = 0;
        if (isSupabaseConfigured() && supabaseAdmin) {
          dbActiveThemeCount = await themeCountBreaker.execute(
            async () => {
              const res = await supabaseAdmin!.from('store_themes').select('id', { count: 'exact', head: true });
              return typeof res?.count === 'number' ? res.count : 0;
            },
            () => 0
          );
        }
        return {
          success: true,
          total: catalog.length,
          proCount: catalog.filter((t) => t.tier === 'pro').length,
          studioCount: catalog.filter((t) => t.tier === 'studio').length,
          dbActiveThemeCount,
          themes: catalog,
        };
      },
      { ttlMs: GALLERY_CACHE_TTL_MS }
    );

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, max-age=120, stale-while-revalidate=600' },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Builder Themes Gallery.' },
      { status: 500 }
    );
  }
}
