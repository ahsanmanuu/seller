import { NextRequest, NextResponse } from 'next/server';
import { CollectionService } from '@/src/services/collectionService';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json().catch(() => ({}));
    const newTitle = body?.newTitle;
    const storeId = normalizeTenantStoreId(
      extractStoreIdFromRequest(req, body, 'artisancrafts') || 'artisancrafts',
      'artisancrafts'
    );

    const duplicated = CollectionService.duplicateCollection(params.id, newTitle, storeId);
    if (!duplicated) {
      return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, collection: duplicated }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to duplicate' }, { status: 400 });
  }
}
