import { NextRequest, NextResponse } from 'next/server';
import { CollectionService } from '@/src/services/collectionService';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> | { id: string } };

function notFound() {
  return NextResponse.json({ success: false, error: 'Collection not found in this store.' }, { status: 404 });
}

function ownedCollection(id: string, storeId: string) {
  return CollectionService.getCollection(id, storeId);
}

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const { id } = await Promise.resolve(params);
    const storeId = resolveSellerTargetStoreId(req, undefined, 'artisancrafts');
    const collection = ownedCollection(id, storeId);
    if (!collection) return notFound();
    return NextResponse.json({ success: true, storeId, collection });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load collection' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const { id } = await Promise.resolve(params);
    const body = await req.json().catch(() => ({}));
    const storeId = resolveSellerTargetStoreId(req, body, 'artisancrafts');
    if (!ownedCollection(id, storeId)) return notFound();
    const updates = { ...(body.updates || body), id: undefined, storeId: undefined };
    const collection = CollectionService.updateCollection(id, updates as any, storeId);
    if (!collection) return notFound();
    return NextResponse.json({ success: true, storeId, collection });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update collection' }, { status: 400 });
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { id } = await Promise.resolve(params);
    const body = await req.json().catch(() => ({}));
    const storeId = resolveSellerTargetStoreId(req, body, 'artisancrafts');
    if (String(body?.action || 'duplicate') !== 'duplicate') {
      return NextResponse.json({ success: false, error: 'Unsupported action.' }, { status: 400 });
    }
    if (!ownedCollection(id, storeId)) return notFound();
    const collection = CollectionService.duplicateCollection(id, body.newTitle ? String(body.newTitle) : undefined, storeId);
    if (!collection) return notFound();
    return NextResponse.json({ success: true, storeId, collection }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to duplicate collection' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const { id } = await Promise.resolve(params);
    const storeId = resolveSellerTargetStoreId(req, undefined, 'artisancrafts');
    if (!ownedCollection(id, storeId)) return notFound();
    const deleted = CollectionService.deleteCollection(id, storeId);
    if (!deleted) return notFound();
    return NextResponse.json({ success: true, storeId, deleted: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete collection' }, { status: 400 });
  }
}
