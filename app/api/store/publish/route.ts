import { NextRequest, NextResponse } from 'next/server';
import { publishStorefront } from '@/lib/generator/publish';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { prisma } from '@/lib/prisma';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId, ARTISAN_LEGACY_ALIASES } from '@/lib/security/tenant';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { resolveAdminSession } from '@/lib/auth/admin-auth';
import { resolvePublishedStoreUrl } from '@/lib/branding/store-url';
import { invalidateRegisteredStoresCache } from '@/lib/data/registered-stores';
import { invalidateStoreRankingsCache } from '@/lib/data/store-ranking-service';
import { invalidateSupabaseKycCache } from '@/lib/storage/supabase-settings-sync';
import { success, error, withApiHandler } from '@/lib/api/response';

async function handlePublish(request: NextRequest, _requestId: string) {
  let body: any = {};
  try {
    body = await request.json();
  } catch { }

  let blueprint = body.blueprint;
  const explicitQuery = request.nextUrl?.searchParams?.get('storeId') || request.nextUrl?.searchParams?.get('store');
  const explicitStoreId = extractStoreIdFromRequest(request, body);
  const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
  const isAdmin = Boolean(resolveAdminSession(request));

  // Prevent stale/default legacy artisan body payloads from overriding a signed seller session
  // AND strictly block a non-admin seller from publishing another seller's store.
  const isLegacyArtisan = (storeId: string) => (ARTISAN_LEGACY_ALIASES as string[]).includes(storeId.toLowerCase());
  if (cookieStoreId && !isAdmin) {
    const requestedTarget = explicitQuery?.trim() || explicitStoreId;
    if (requestedTarget && !isLegacyArtisan(requestedTarget) && !isTenantMatch(requestedTarget, cookieStoreId)) {
      return error('FORBIDDEN', 'Forbidden: cannot publish another seller store.', 403);
    }
  }
  const rawStoreId =
    cookieStoreId && !isAdmin
      ? cookieStoreId
      : explicitQuery && explicitQuery.trim()
        ? explicitQuery.trim()
        : explicitStoreId &&
            (!isLegacyArtisan(explicitStoreId) || !cookieStoreId || isLegacyArtisan(cookieStoreId))
          ? explicitStoreId
          : cookieStoreId ||
            (blueprint?.store?.slug && !isLegacyArtisan(blueprint.store.slug) ? blueprint.store.slug : undefined) ||
            blueprint?.store?.id ||
            blueprint?.store?.slug;

  const requestedStoreId = rawStoreId
    ? normalizeTenantStoreId(rawStoreId)
    : normalizeTenantStoreId();

  // If blueprint was not explicitly supplied, load latest saved from storage
  if (!blueprint) {
    const loadRes = await blueprintStorage.load({ storeId: requestedStoreId });
    if (loadRes.success && loadRes.data) {
      blueprint = loadRes.data.blueprint;
    }
  }

  if (!blueprint) {
    return error('VALIDATION_ERROR', 'No blueprint available to publish.', 400);
  }

  // Resolve canonical store slug strictly for requestedStoreId so stale/foreign blueprint.store.slug
  // from another tenant or copied template can NEVER hijack the publish destination or returned URL.
  let canonicalSlug = requestedStoreId;
  let canonicalDbId: string | undefined;
  try {
    const dbStore = await prisma.store.findFirst({
      where: {
        OR: [{ id: requestedStoreId }, { slug: requestedStoreId }],
      },
      select: { id: true, slug: true },
    });
    if (dbStore) {
      canonicalDbId = dbStore.id;
      canonicalSlug = normalizeTenantStoreId(dbStore.slug || dbStore.id, requestedStoreId);
    } else {
      const bpSlug = blueprint?.store?.slug ? normalizeTenantStoreId(blueprint.store.slug) : '';
      if (bpSlug && (!rawStoreId || isTenantMatch(bpSlug, requestedStoreId))) {
        canonicalSlug = bpSlug;
      }
    }
  } catch { }

  if (blueprint?.store && canonicalSlug) {
    blueprint = {
      ...blueprint,
      store: {
        ...blueprint.store,
        ...(canonicalDbId && (!blueprint.store.id || !isTenantMatch(blueprint.store.id, canonicalSlug))
          ? { id: canonicalDbId }
          : {}),
        slug: canonicalSlug,
      },
    };
  }

  const result = await publishStorefront({
    blueprint,
    storeId: canonicalSlug,
    request,
  });

  if (!result.success) {
    return error('VALIDATION_ERROR', result.error || 'Failed to publish storefront', 400, {
      validationErrors: result.validationErrors,
    });
  }

  const finalSlug = result.storeId || canonicalSlug;
  invalidateRegisteredStoresCache();
  invalidateStoreRankingsCache();
  invalidateSupabaseKycCache();
  return success({
    storeId: finalSlug,
    storeSlug: finalSlug,
    storeName: result.storeName,
    url: result.url || resolvePublishedStoreUrl(finalSlug, { request }),
    localStoreUrl: `/published/${finalSlug}/index.html`,
    port: result.port,
    pagesGenerated: result.pagesGenerated,
    publishedAt: result.publishedAt,
  }, { requestId: _requestId });
}

export const POST = withApiHandler(handlePublish);

