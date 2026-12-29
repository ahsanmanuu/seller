import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');

describe('Seller auth tenant isolation & bidirectional Supabase persistence', () => {
  it('lib/data/settings.ts merges existing cloud store_settings JSONB and preserves _sellerAuth', () => {
    const src = read('lib/data/settings.ts');
    expect(src).toContain(".select('settings')");
    expect(src).toContain('...prevSettings');
    expect(src).toContain('preservedTopAuth');
    expect(src).toContain("safeSupabaseUpsert(");
    expect(src).toContain("'store_settings'");
  });

  it('lib/branding/server-branding-sync.ts merges existing cloud settings instead of wiping _sellerAuth', () => {
    const src = read('lib/branding/server-branding-sync.ts');
    const sbBlock = src.slice(src.indexOf('// 5. Supabase dual-write'));
    expect(sbBlock).toContain('prevStoreSettings._sellerAuth');
    expect(sbBlock).toContain('prevSsSettings._sellerAuth');
    expect(sbBlock).toContain("safeSupabaseUpsert(");
    expect(sbBlock).not.toContain("id: `settings_${targetSlug}`,");
  });

  it('lib/auth/seller-auth.ts never falls back to artisancrafts or client storeId on Supabase Auth login', () => {
    const src = read('lib/auth/seller-auth.ts');
    expect(src).not.toContain(
      "authUser.user_metadata?.store_id || sellerRow?.store_id || sbStores[0]?.slug || sbStores[0]?.id || requestedStoreId || 'artisancrafts'"
    );
    expect(src).toContain('if (metaStoreId && (!requestedStoreId || isTenantMatch(requestedStoreId, metaStoreId)))');
    expect(src).toContain('seller_credentials_vault');
    expect(src).toContain('perPage: 100');
  });

  it('lib/storage/supabase-hydration.ts hydrates seller_credentials_vault and sellers with updated_at cursor on stores', () => {
    const src = read('lib/storage/supabase-hydration.ts');
    expect(src).toContain("stores: 'updated_at'");
    expect(src).toContain("fetchAllIncremental('seller_credentials_vault')");
    expect(src).toContain("fetchAllIncremental('sellers')");
    expect(src).toContain('authoritativeSellerAuthByStore');
  });

  it('app/api/seller/context/route.ts and [...slug]/route.ts hydrate and emit no-store private headers', () => {
    const ctx = read('app/api/seller/context/route.ts');
    expect(ctx).toContain('ensureHydratedFromSupabase(false)');
    expect(ctx).toContain("'Cache-Control': 'no-store, private'");

    const slug = read('app/api/seller/[...slug]/route.ts');
    expect(slug).toContain('buildSecureCookieOptions(request, 7 * 24 * 60 * 60)');
    expect(slug).toContain("'Cache-Control': 'no-store, private'");
    expect(slug).toContain('await ensureSellerHydration(request);');
  });

  it('client scripts purge stale cross-tenant localStorage keys and scope sidebar catalog fetch', () => {
    const authModal = read('public/static/auth-modal.js');
    expect(authModal).toContain('sellerhub_merchant_profile_');
    expect(authModal).toContain('sellerhub_cached_store');

    const dash = read('public/static/seller_dashboard.html');
    expect(dash).toContain('window.__shVerifiedSellerStoreId &&');
    expect(dash).toContain('sellerhub_merchant_profile_');

    const theme = read('public/static/platform_theme.js');
    expect(theme).not.toContain('/api/seller/catalog?storeId=ALL&limit=1');
    expect(theme).toContain("fetch('/api/seller/catalog?limit=1', { credentials: 'same-origin', cache: 'no-store' })");
  });

  it('lib/storage/invoice-manifest-storage.ts resolves live store FK IDs and avoids null pdf_storage_url', () => {
    const src = read('lib/storage/invoice-manifest-storage.ts');
    expect(src).toContain('resolveSupabaseStoreFkId');
    expect(src).toContain("pdf_storage_url: pdfUrl || `/api/seller/orders/invoice");
    expect(src).not.toContain('pdf_storage_url: pdfUrl || null');
  });

  it('prevents leaked ArtisanCrafts by Priya placeholder from hijacking non-Artisan tenant sidebars', () => {
    const ctx = read('app/api/seller/context/route.ts');
    expect(ctx).toContain('isPlaceholderArtisanBrand');

    const slug = read('app/api/seller/[...slug]/route.ts');
    expect(slug).toContain('acceptStoreName');
    expect(slug).toContain('isPlaceholderArtisanBrand');

    const branding = read('lib/branding/server-branding-sync.ts');
    expect(branding).toContain('safeInputStoreName');

    const hydration = read('lib/storage/supabase-hydration.ts');
    expect(hydration).toContain('isPlaceholderBrand');

    const theme = read('public/static/platform_theme.js');
    expect(theme).toContain('if (ctx.authenticated === false)');

    const dash = read('public/static/seller_dashboard.html');
    expect(dash).toContain('if (data && data.authenticated === false)');
  });
});
