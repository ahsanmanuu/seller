import { NextRequest, NextResponse } from 'next/server';
import { CollectionService } from '@/src/services/collectionService';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> | { id: string } };

function notFound() {
  return NextResponse.json({ success: false, error: 'Collection not found in this store.' }, { status: 404 });
}

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const { id } = await Promise.resolve(params);
    const storeId = resolveSellerTargetStoreId(req, undefined, 'artisancrafts');
    if (!CollectionService.getCollection(id, storeId)) return notFound();
    const sp = req.nextUrl.searchParams;
    const result = CollectionService.getCollectionProducts(id, {
      sort: sp.get('sort') || undefined,
      limit: sp.get('limit') ? Number(sp.get('limit')) : undefined,
      status: sp.get('status') || undefined,
      q: sp.get('q') || undefined,
      page: sp.get('page') ? Number(sp.get('page')) : undefined,
    }, storeId);
    return NextResponse.json({ success: true, storeId, ...result });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load collection products' }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { id } = await Promise.resolve(params);
    const body = await req.json().catch(() => ({}));
    const storeId = resolveSellerTargetStoreId(req, body, 'artisancrafts');
    if (!CollectionService.getCollection(id, storeId)) return notFound();
    const productIds: string[] = Array.isArray(body.productIds) ? body.productIds.map(String).filter(Boolean) : [];
    if (productIds.length === 0) {
      return NextResponse.json({ success: false, error: 'productIds is required.' }, { status: 400 });
    }
    const collection = CollectionService.addProductsToCollection(id, productIds, storeId);
    if (!collection) return notFound();
    return NextResponse.json({ success: true, storeId, collection });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to add products to collection' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const { id } = await Promise.resolve(params);
    const body = await req.json().catch(() => ({}));
    const storeId = resolveSellerTargetStoreId(req, body, 'artisancrafts');
    if (!CollectionService.getCollection(id, storeId)) return notFound();
    const productIds: string[] = Array.isArray(body.productIds) ? body.productIds.map(String).filter(Boolean) : [];
    if (productIds.length === 0) {
      return NextResponse.json({ success: false, error: 'productIds is required.' }, { status: 400 });
    }
    const collection = CollectionService.removeProductsFromCollection(id, productIds, storeId);
    if (!collection) return notFound();
    return NextResponse.json({ success: true, storeId, collection });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to remove products from collection' }, { status: 400 });
  }
}
