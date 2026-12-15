import { NextRequest, NextResponse } from 'next/server';
import { CollectionService } from '@/src/services/collectionService';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  const { id } = await Promise.resolve(params);
  const searchParams = req.nextUrl.searchParams;
  const rawLimit = Number(searchParams.get('limit')) || 60;
  const limit = Math.max(10, Math.min(250, rawLimit));
  const sort = searchParams.get('sort') || 'BEST_SELLING';
  const status = searchParams.get('status') || '';
  const q = searchParams.get('q') || '';
  const page = Number(searchParams.get('page')) || 1;
  const storeId = normalizeTenantStoreId(
    extractStoreIdFromRequest(req, undefined, 'artisancrafts') || 'artisancrafts',
    'artisancrafts'
  );

  const result = CollectionService.getCollectionProducts(id, { sort, limit, status, q, page }, storeId);

  return NextResponse.json({
    totalCount: result.totalCount,
    products: result.products,
    pageInfo: result.pageInfo,
  });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    const { id } = await Promise.resolve(params);
    const body = await req.json();
    const storeId = normalizeTenantStoreId(
      extractStoreIdFromRequest(req, body, 'artisancrafts') || 'artisancrafts',
      'artisancrafts'
    );
    const productIds: string[] = Array.isArray(body.productIds)
      ? body.productIds
      : body.productId
      ? [body.productId]
      : [];

    if (productIds.length === 0) {
      return NextResponse.json({ success: false, error: 'productIds array is required' }, { status: 400 });
    }

    const updated = CollectionService.addProductsToCollection(id, productIds, storeId);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Collection not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, collection: updated });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    const { id } = await Promise.resolve(params);
    const body = await req.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(
      extractStoreIdFromRequest(req, body, 'artisancrafts') || 'artisancrafts',
      'artisancrafts'
    );
    const queryProdId = req.nextUrl.searchParams.get('productId');
    const productIds: string[] = Array.isArray(body.productIds)
      ? body.productIds
      : body.productId
      ? [body.productId]
      : queryProdId
      ? [queryProdId]
      : [];

    if (productIds.length === 0) {
      return NextResponse.json({ success: false, error: 'productId or productIds required' }, { status: 400 });
    }

    const updated = CollectionService.removeProductsFromCollection(id, productIds, storeId);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Collection not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, collection: updated });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
