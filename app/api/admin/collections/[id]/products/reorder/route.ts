import { NextRequest, NextResponse } from 'next/server';
import { CollectionService } from '@/src/services/collectionService';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json();
    const moves = body.moves || [];
    const storeId = normalizeTenantStoreId(
      extractStoreIdFromRequest(req, body, 'artisancrafts') || 'artisancrafts',
      'artisancrafts'
    );

    if (!Array.isArray(moves) || moves.length === 0) {
      return NextResponse.json({ error: 'Moves array required' }, { status: 400 });
    }

    const reordered = CollectionService.reorderCollectionProducts(params.id, moves, storeId);
    if (!reordered) {
      return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Products reordered' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to reorder' }, { status: 400 });
  }
}
