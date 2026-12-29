import { NextRequest, NextResponse } from 'next/server';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { prisma } from '@/lib/prisma';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId, ARTISAN_LEGACY_ALIASES } from '@/lib/security/tenant';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { resolveAdminSession } from '@/lib/auth/admin-auth';
import { isPlaceholderArtisanBrand } from '@/lib/branding/store-branding';
import { success, error, withApiHandler } from '@/lib/api/response';

async function canonicalizeLoadedEnvelope(envelope: any, requestedStoreId?: string) {
  if (!envelope) return envelope;
  try {
    const lookupKey = requestedStoreId || envelope.storeId || envelope.blueprint?.store?.slug;
    if (lookupKey) {
      const dbStore = await prisma.store.findFirst({
        where: { OR: [{ id: lookupKey }, { slug: lookupKey }] },
        select: { id: true, slug: true, name: true },
      });
      if (dbStore && envelope.blueprint?.store) {
        if (dbStore.slug && (!envelope.blueprint.store.slug || envelope.blueprint.store.slug === dbStore.id)) {
          envelope.blueprint.store.slug = normalizeTenantStoreId(dbStore.slug);
        }
        if (
          dbStore.name &&
          (!envelope.blueprint.store.name ||
            envelope.blueprint.store.name === dbStore.id ||
            envelope.blueprint.store.name === dbStore.slug ||
            isPlaceholderArtisanBrand(envelope.blueprint.store.name, dbStore.slug))
        ) {
          envelope.blueprint.store.name = dbStore.name;
        }
      }
    }
  } catch {}
  return envelope;
}

async function handleLoad(request: NextRequest, _requestId: string, isPost = false) {
  try {
    const body = isPost ? await request.json() : {};
    const { searchParams } = new URL(request.url);
    const rawStoreId = body.storeId;
    const explicitStoreId = extractStoreIdFromRequest(request, { storeId: rawStoreId });
    const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
    const isAdmin = Boolean(resolveAdminSession(request));
    if (
      cookieStoreId &&
      !isAdmin &&
      explicitStoreId &&
      !(ARTISAN_LEGACY_ALIASES as string[]).includes(explicitStoreId.toLowerCase()) &&
      !isTenantMatch(explicitStoreId, cookieStoreId)
    ) {
      return error('FORBIDDEN', 'Forbidden: cannot load blueprint for another store.', 403);
    }
    const storeId = normalizeTenantStoreId(
      cookieStoreId && !isAdmin ? cookieStoreId : explicitStoreId || cookieStoreId
    );
    const versionParam = isPost ? body.version : searchParams.get('version');
    const version = versionParam ? parseInt(versionParam, 10) : undefined;

    const result = await blueprintStorage.load({ storeId, version });

    if (!result.success || !result.data) {
      return error('NOT_FOUND', result.error || 'Blueprint not found', 404);
    }

    const canonicalData = await canonicalizeLoadedEnvelope(result.data, storeId);

    return success(canonicalData, { requestId: _requestId });
  } catch (err) {
    return error('INTERNAL_ERROR', 'Failed to load store blueprint.', 500);
  }
}

export const GET = withApiHandler((req, requestId) => handleLoad(req, requestId, false));
export const POST = withApiHandler((req, requestId) => handleLoad(req, requestId, true));

