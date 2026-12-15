import { NextRequest, NextResponse } from 'next/server';
import { CollectionService } from '@/src/services/collectionService';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(
      extractStoreIdFromRequest(req, body, 'artisancrafts') || 'artisancrafts',
      'artisancrafts'
    );
    const ruleSet = body.ruleSet ?? null;
    const manualProductIds = Array.isArray(body.manualProductIds) ? body.manualProductIds : [];
    const excludeProductIds = Array.isArray(body.excludeProductIds) ? body.excludeProductIds : [];
    const sortOrder = body.sortOrder || 'BEST_SELLING';

    const preview = CollectionService.previewRuleSet(
      ruleSet,
      manualProductIds,
      excludeProductIds,
      sortOrder,
      storeId
    );

    return NextResponse.json({
      success: true,
      totalCount: preview.totalCount,
      products: preview.products,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to preview collection rules' },
      { status: 400 }
    );
  }
}
