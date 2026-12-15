import { NextRequest, NextResponse } from 'next/server';
import { CollectionService } from '@/src/services/collectionService';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> | { id: string } };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { id } = await Promise.resolve(params);
    const body = await req.json().catch(() => ({}));
    const storeId = resolveSellerTargetStoreId(req, body, 'artisancrafts');
    if (!CollectionService.getCollection(id, storeId)) {
      return NextResponse.json({ success: false, error: 'Collection not found in this store.' }, { status: 404 });
    }
    const moves = Array.isArray(body.moves)
      ? body.moves.filter((m: any) => m && m.id !== undefined && m.newPosition !== undefined)
          .map((m: any) => ({ id: String(m.id), newPosition: Number(m.newPosition) }))
      : [];
    if (moves.length === 0) {
      return NextResponse.json({ success: false, error: 'moves [{id,newPosition}] is required.' }, { status: 400 });
    }
    const ok = CollectionService.reorderCollectionProducts(id, moves, storeId);
    if (!ok) {
      return NextResponse.json({ success: false, error: 'Collection not found in this store.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, storeId, collection: CollectionService.getCollection(id, storeId) });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to reorder collection products' }, { status: 400 });
  }
}
