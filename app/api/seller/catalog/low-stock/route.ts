import { NextRequest, NextResponse } from 'next/server';
import { getCatalogProducts } from '@/lib/data/catalog-service';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

// GET /api/seller/catalog/low-stock — critical-stock radar for the seller
// dashboard. Real catalog data via the existing catalog service (same
// threshold/cost rules as computeCatalogSummary). NOTE: this dedicated
// static segment is required — without it, catalog/[id] captures
// "low-stock" as a product id and returns "Product not found".
export async function GET(request: NextRequest) {
  try {
    const storeId = resolveSellerTargetStoreId(request, undefined, 'artisancrafts');

    const result: any = getCatalogProducts({ storeId, tab: 'ALL', page: 1, limit: 500 });
    const all: any[] = Array.isArray(result?.products) ? result.products : [];
    const now = Date.now();
    const round1 = (n: number) => Math.round(n * 10) / 10;

    const products = all
      .filter((p) => p.status !== 'BLOCKED')
      .map((p) => ({
        p,
        stock: Number(p.stockQuantity ?? p.inventoryCount ?? 0),
        threshold: Number(p.lowStockThreshold ?? 5),
      }))
      .filter(({ stock, threshold }) => stock <= threshold)
      .map(({ p, stock, threshold }) => {
        const unitCost = Number(p.costPrice || Math.round((Number(p.basePrice || 0) || 0) * 0.45));
        // Days of cover: recorded turnover if present, else lifetime velocity
        // (units sold / days since creation), else ~1 unit/day estimate.
        let daysRemaining: number | null = null;
        const turnover = Number(p.inventoryTurnoverDays || 0);
        if (turnover > 0) {
          daysRemaining = turnover;
        } else {
          const sold = Number(p.orderCount || 0);
          const createdMs = p.createdAt ? new Date(p.createdAt).getTime() : NaN;
          const ageDays = Number.isFinite(createdMs) ? Math.max(1, (now - createdMs) / 86400000) : 30;
          const daily = sold > 0 ? sold / ageDays : 0;
          if (daily > 0) daysRemaining = stock / daily;
        }
        if (daysRemaining === null || !Number.isFinite(daysRemaining)) daysRemaining = stock;
        return {
          id: p.id,
          title: p.title || p.name || 'Product',
          name: p.title || p.name || 'Product',
          sku: p.sku || null,
          stock,
          stockQuantity: stock,
          minThreshold: threshold,
          threshold,
          basePrice: Number(p.basePrice || 0),
          daysRemaining: round1(daysRemaining),
          valueAtRisk: Math.round(unitCost * stock),
        };
      })
      .sort((a, b) => a.daysRemaining - b.daysRemaining || a.stock - b.stock);

    const valueAtRisk = products.reduce((acc, p) => acc + p.valueAtRisk, 0);
    const avgDaysRemaining = products.length
      ? round1(products.reduce((acc, p) => acc + p.daysRemaining, 0) / products.length)
      : 0;

    return NextResponse.json(
      {
        success: true,
        storeId,
        count: products.length,
        valueAtRisk,
        avgDaysRemaining,
        products,
        items: products,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Low-stock query failed' },
      { status: 500 }
    );
  }
}
