import { NextRequest, NextResponse } from 'next/server';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { prisma } from '@/lib/prisma';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { isPlaceholderArtisanBrand } from '@/lib/branding/store-branding';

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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const explicitStoreId = extractStoreIdFromRequest(request);
    const cookieStoreId = !explicitStoreId ? resolveAuthenticatedSellerStoreId(request) : undefined;
    const storeId = explicitStoreId || cookieStoreId || 'artisancrafts';
    const versionParam = searchParams.get('version');
    const version = versionParam ? parseInt(versionParam, 10) : undefined;

    const result = await blueprintStorage.load({ storeId, version });

    if (!result.success || !result.data) {
      return NextResponse.json(
        { success: false, error: result.error || 'Blueprint not found' },
        { status: 404 }
      );
    }

    const canonicalData = await canonicalizeLoadedEnvelope(result.data, storeId);

    return NextResponse.json({
      success: true,
      data: canonicalData,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load store blueprint.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { storeId: rawStoreId, version } = body;
    const explicitStoreId = extractStoreIdFromRequest(request, { storeId: rawStoreId });
    const cookieStoreId = !explicitStoreId ? resolveAuthenticatedSellerStoreId(request) : undefined;
    const storeId = explicitStoreId || cookieStoreId || 'artisancrafts';

    const result = await blueprintStorage.load({ storeId, version });

    if (!result.success || !result.data) {
      return NextResponse.json(
        { success: false, error: result.error || 'Blueprint not found' },
        { status: 404 }
      );
    }

    const canonicalData = await canonicalizeLoadedEnvelope(result.data, storeId);

    return NextResponse.json({
      success: true,
      data: canonicalData,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load store blueprint.' },
      { status: 500 }
    );
  }
}

