import { NextRequest, NextResponse } from 'next/server';
import { CollectionService } from '@/src/services/collectionService';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(
      extractStoreIdFromRequest(req, undefined, 'artisancrafts') || 'artisancrafts',
      'artisancrafts'
    );
    const collections = CollectionService.buildPublishedCollectionsSnapshot(storeId);
    return NextResponse.json({
      success: true,
      totalCount: collections.length,
      data: collections,
      collections,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load collections' },
      { status: 500 }
    );
  }
}
