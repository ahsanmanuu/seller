import { NextRequest, NextResponse } from 'next/server';
import { CollectionService } from '@/src/services/collectionService';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  const { id } = await Promise.resolve(params);
  const storeId = normalizeTenantStoreId(
    extractStoreIdFromRequest(req, undefined, 'artisancrafts') || 'artisancrafts',
    'artisancrafts'
  );
  const collection = CollectionService.getCollection(id, storeId);

  if (!collection) {
    return NextResponse.json({ error: `Collection ${id} not found`, code: 'COLLECTION_NOT_FOUND' }, { status: 404 });
  }

  return NextResponse.json(collection);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    const { id } = await Promise.resolve(params);
    const body = await req.json();
    const storeId = normalizeTenantStoreId(
      extractStoreIdFromRequest(req, body, 'artisancrafts') || 'artisancrafts',
      'artisancrafts'
    );
    const updated = CollectionService.updateCollection(id, body, storeId);

    if (!updated) {
      return NextResponse.json({ error: `Collection ${id} not found`, code: 'COLLECTION_NOT_FOUND' }, { status: 404 });
    }

    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update collection' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  const { id } = await Promise.resolve(params);
  const storeId = normalizeTenantStoreId(
    extractStoreIdFromRequest(req, undefined, 'artisancrafts') || 'artisancrafts',
    'artisancrafts'
  );
  const deleted = CollectionService.deleteCollection(id, storeId);

  if (!deleted) {
    return NextResponse.json({ error: `Collection ${id} not found`, code: 'COLLECTION_NOT_FOUND' }, { status: 404 });
  }

  return NextResponse.json({ success: true, message: `Collection ${id} deleted` });
}
