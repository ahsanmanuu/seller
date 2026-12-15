import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CollectionService } from '@/src/services/collectionService';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

const createSchema = z.object({
  title: z.string().min(1).max(300),
  handle: z.string().max(200).optional(),
  descriptionHtml: z.string().max(20000).optional(),
  sortOrder: z.string().max(50).optional(),
  isPublished: z.boolean().optional(),
  featured: z.boolean().optional(),
  ruleSet: z.object({
    appliedDisjunctively: z.boolean().optional(),
    rules: z.array(z.record(z.string(), z.any())).max(50).optional(),
    excludeRules: z.array(z.record(z.string(), z.any())).max(50).optional(),
  }).passthrough().optional(),
}).passthrough();

// Seller collections API (the catalog UI historically used /api/admin/collections*;
// this keeps that flow intact while giving the seller account its own tenant-safe surface).
export async function GET(req: NextRequest) {
  try {
    const storeId = resolveSellerTargetStoreId(req, undefined, 'artisancrafts');
    const collections = CollectionService.getCollections(storeId);
    return NextResponse.json({ success: true, storeId, totalCount: collections.length, collections });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load collections' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const storeId = resolveSellerTargetStoreId(req, body, 'artisancrafts');

    if (String(body?.action || '') === 'preview') {
      const result = CollectionService.previewRuleSet(
        body.ruleSet || null,
        Array.isArray(body.manualProductIds) ? body.manualProductIds : [],
        Array.isArray(body.excludeProductIds) ? body.excludeProductIds : [],
        body.sortOrder || 'BEST_SELLING',
        storeId
      );
      return NextResponse.json({ success: true, storeId, ...result });
    }

    const parsed = createSchema.safeParse(body.collection || body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues.map((i) => i.message).join('; ') }, { status: 400 });
    }
    const collection = CollectionService.createCollection(parsed.data as any, storeId);
    return NextResponse.json({ success: true, storeId, collection }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create collection' }, { status: 400 });
  }
}
