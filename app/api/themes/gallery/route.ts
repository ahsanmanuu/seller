import { NextRequest, NextResponse } from 'next/server';
import {
  buildBuilderThemesGalleryCatalog,
  buildGalleryThemePreviewBlueprint,
  getGalleryThemeEntry,
  getGalleryThemeSampleProducts,
} from '@/lib/theme/themes-gallery';
import { supabaseAdmin, isSupabaseConfigured } from '@/lib/storage/supabase-storage';

export const dynamic = 'force-dynamic';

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

      return NextResponse.json({
        success: true,
        theme: entry,
        products: getGalleryThemeSampleProducts(themeId),
        ...(includeBlueprint
          ? { blueprint: buildGalleryThemePreviewBlueprint(themeId) }
          : {}),
      });
    }

    const catalog = buildBuilderThemesGalleryCatalog();

    // Best-effort non-blocking check of custom active themes saved in Supabase store_themes
    let dbActiveThemeCount = 0;
    if (isSupabaseConfigured() && supabaseAdmin) {
      try {
        const res = await Promise.race([
          supabaseAdmin.from('store_themes').select('id', { count: 'exact', head: true }),
          new Promise<{ count: null }>((resolve) => setTimeout(() => resolve({ count: null }), 800)),
        ]);
        if (typeof (res as any)?.count === 'number') {
          dbActiveThemeCount = (res as any).count;
        }
      } catch {}
    }

    return NextResponse.json({
      success: true,
      total: catalog.length,
      proCount: catalog.filter((t) => t.tier === 'pro').length,
      studioCount: catalog.filter((t) => t.tier === 'studio').length,
      dbActiveThemeCount,
      themes: catalog,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Builder Themes Gallery.' },
      { status: 500 }
    );
  }
}
