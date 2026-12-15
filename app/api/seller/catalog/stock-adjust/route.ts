import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import { getCatalogProducts, updateCatalogProduct } from '@/lib/data/catalog-service';
import { listStockAdjustments, recordStockAdjustment } from '@/lib/data/stock-adjustments';

export const dynamic = 'force-dynamic';

const adjustSchema = z.object({
  productId: z.string().min(1),
  delta: z.coerce.number().int().optional(),
  quantity: z.coerce.number().int().nonnegative().optional(),
  reason: z.string().max(500).optional(),
  actor: z.string().max(100).optional(),
}).refine((v) => v.delta !== undefined || v.quantity !== undefined, 'Provide delta or quantity.');

// GET /api/seller/catalog/stock-adjust?productId=&limit= — adjustment ledger for this store.
// POST { productId, delta|quantity, reason?, actor? } — adjust stock, record ledger entry, sync flows.
export async function GET(request: NextRequest) {
  try {
    const storeId = resolveSellerTargetStoreId(request, undefined, 'artisancrafts');
    const sp = request.nextUrl.searchParams;
    const adjustments = listStockAdjustments(storeId, sp.get('productId') || undefined, Number(sp.get('limit') || 100));
    return NextResponse.json({ success: true, storeId, count: adjustments.length, adjustments });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load stock adjustments' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = adjustSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues.map((i) => i.message).join('; ') }, { status: 400 });
    }
    const storeId = resolveSellerTargetStoreId(request, body, 'artisancrafts');
    const { products } = getCatalogProducts({ storeId, limit: 500 });
    const product: any = products.find((p: any) => p.id === parsed.data.productId || p.sku === parsed.data.productId);
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found in this store.' }, { status: 404 });
    }
    const before = Math.max(0, Math.floor(Number(product.stockQuantity ?? product.inventoryCount ?? 0) || 0));
    const afterQty = parsed.data.quantity !== undefined
      ? parsed.data.quantity
      : Math.max(0, before + Number(parsed.data.delta || 0));
    const delta = afterQty - before;

    const updated = await updateCatalogProduct(product.id, {
      stockQuantity: afterQty,
      inventoryCount: afterQty,
      status: afterQty > 0 && product.status === 'OUT_OF_STOCK' ? 'ACTIVE' : product.status,
    } as any, storeId);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Product not found to update.' }, { status: 404 });
    }

    const adjustment = recordStockAdjustment({
      storeId,
      productId: product.id,
      sku: product.sku,
      delta,
      quantityBefore: before,
      quantityAfter: afterQty,
      reason: parsed.data.reason || (delta >= 0 ? 'Stock increase' : 'Stock decrease'),
      actor: parsed.data.actor || 'seller',
    });

    return NextResponse.json({ success: true, product: updated, adjustment });
  } catch (err: any) {
    console.error('[POST /api/seller/catalog/stock-adjust] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Stock adjustment failed' }, { status: 400 });
  }
}
