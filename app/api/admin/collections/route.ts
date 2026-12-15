import { NextRequest, NextResponse } from 'next/server';
import { CollectionService } from '@/src/services/collectionService';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const rawStoreId = extractStoreIdFromRequest(req, undefined, 'artisancrafts') || 'artisancrafts';
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const collections = CollectionService.getCollections(storeId);
  return NextResponse.json({
    success: true,
    totalCount: collections.length,
    collections,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawStoreId = extractStoreIdFromRequest(req, body, 'artisancrafts') || 'artisancrafts';
    const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
    const newCollection = CollectionService.createCollection(body, storeId);
    return NextResponse.json({ success: true, collection: newCollection }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create collection' }, { status: 400 });
  }
}
