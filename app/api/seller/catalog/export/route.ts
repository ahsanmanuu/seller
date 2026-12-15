import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { NextRequest, NextResponse } from 'next/server';
import { readDbJsonProducts } from '@/lib/data/catalog-service';
import { productsService } from '@/lib/data/products';
import { normalizeProductSpecificationProfile } from '@/lib/data/product-specs';
import { generateCatalogCsv, generateCatalogXlsx } from '@/lib/import/excel-catalog';
import { listStoreMedia } from '@/lib/storage/supabase-storage';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

async function resolveExportProducts(storeId: string, idsParam?: string | null) {
  const catalogItems = readDbJsonProducts();
  const liveItems = await productsService.list().catch(() => []);

  const byId = new Map<string, any>();
  for (const item of liveItems) {
    if (item?.id) byId.set(String(item.id).toLowerCase(), item);
  }
  for (const item of catalogItems) {
    if (item?.id) {
      const k = String(item.id).toLowerCase();
      byId.set(k, { ...(byId.get(k) || {}), ...item });
    }
  }

  let list = Array.from(byId.values());
  if (storeId && storeId !== 'ALL') {
    const filteredByStore = list.filter((p) => !p.storeId || p.storeId === storeId || p.storeId === 'store_artisan_01');
    if (filteredByStore.length > 0) list = filteredByStore;
  }

  if (idsParam) {
    const idSet = new Set(
      idsParam
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );
    if (idSet.size > 0) {
      list = list.filter((p) => idSet.has(String(p.id || '').toLowerCase()));
    }
  }

  return list.map((p) => {
    const profile = normalizeProductSpecificationProfile(p);
    const imgs = Array.isArray(p.images)
      ? p.images
      : typeof p.images === 'string'
        ? (() => {
            try {
              const parsed = JSON.parse(p.images);
              return Array.isArray(parsed) ? parsed : [p.images];
            } catch {
              return p.images ? [p.images] : [];
            }
          })()
        : [];
    const basePrice =
      typeof p.basePrice === 'number' && p.basePrice > 0
        ? p.basePrice
        : typeof p.price === 'number' && p.price > 999 && p.price % 100 === 0
          ? Math.round(p.price / 100)
          : Number(p.price) || 0;
    const baseMrp =
      typeof p.baseMrp === 'number' && p.baseMrp > 0
        ? p.baseMrp
        : typeof p.comparePrice === 'number' && p.comparePrice > 999 && p.comparePrice % 100 === 0
          ? Math.round(p.comparePrice / 100)
          : Number(p.comparePrice) || 0;

    return {
      ...p,
      title: p.title || p.name || 'Untitled Product',
      sku: profile.sku,
      brand: profile.brand || '',
      basePrice,
      baseMrp,
      costPrice: p.costPrice ?? Math.round(basePrice * 0.45),
      stockQuantity: p.stockQuantity ?? p.inventory?.stockQuantity ?? 0,
      lowStockThreshold: p.lowStockThreshold ?? 5,
      material: profile.material || '',
      dimensions: profile.dimensions || '',
      weight: profile.weight || '',
      origin: profile.origin || '',
      warranty: profile.warranty || '',
      returnPolicy: profile.returnPolicy || '',
      dispatchTime: profile.dispatchTime || '',
      careInstructions: profile.careInstructions || '',
      isCodAvailable: profile.isCodAvailable,
      hsnCode: p.hsnCode || '',
      gstRate: p.gstRate ?? 12,
      images: imgs,
      coverImageUrl: p.coverImageUrl || imgs[0] || '',
      videoUrl: profile.videoUrl || '',
      specifications: profile.specifications,
    };
  });
}

async function readAssetBuffer(rawUrl: string): Promise<{ buffer: Buffer; fileName: string } | null> {
  const cleanUrl = String(rawUrl || '').trim();
  if (!cleanUrl) return null;

  if (cleanUrl.startsWith('/uploads/')) {
    const safeRel = cleanUrl.replace(/^\/+/, '');
    const absPath = path.resolve(process.cwd(), 'public', safeRel);
    const uploadsRoot = path.resolve(process.cwd(), 'public', 'uploads');
    if (absPath.startsWith(uploadsRoot) && fs.existsSync(absPath)) {
      return {
        buffer: fs.readFileSync(absPath),
        fileName: path.basename(absPath),
      };
    }
    return null;
  }

  if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://')) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(cleanUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const urlPath = new URL(cleanUrl).pathname;
      const baseName = path.basename(urlPath).replace(/[^a-zA-Z0-9._-]/g, '_') || `asset_${Date.now()}.jpg`;
      return {
        buffer: Buffer.from(arr),
        fileName: baseName.includes('.') ? baseName : `${baseName}.jpg`,
      };
    } catch {
      return null;
    }
  }

  return null;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    // Signed seller sessions only ever export their own store; unauthenticated
    // demo/admin flows keep the existing explicit storeId / ALL behavior.
    const cookieStore = resolveAuthenticatedSellerStoreId(request);
    const storeId = cookieStore || searchParams.get('storeId') || 'ALL';
    const format = (searchParams.get('format') || 'xlsx').toLowerCase();
    const idsParam = searchParams.get('ids');

    const products = await resolveExportProducts(storeId, idsParam);

    if (format === 'json') {
      return NextResponse.json({
        success: true,
        count: products.length,
        products,
      });
    }

    if (format === 'csv') {
      const csv = generateCatalogCsv(products);
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="SellerHub_Catalog_${Date.now()}.csv"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (format === 'xlsx') {
      const xlsxBuf = generateCatalogXlsx(products);
      return new NextResponse(new Uint8Array(xlsxBuf), {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="SellerHub_Catalog_${Date.now()}.xlsx"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (format === 'zip') {
      const zip = new AdmZip();
      const assetManifest: Array<{ productId: string; sku: string; sourceUrl: string; archivePath: string; type: 'image' | 'video' }> = [];

      // Collect unique media items across all exported products and fetch in bounded parallel batches
      const tasks: Array<{ productId: string; sku: string; url: string; type: 'image' | 'video'; idx: number }> = [];
      const uniqueUrls = new Map<string, { url: string; type: 'image' | 'video'; sku: string; idx: number }>();

      for (const prod of products) {
        const mediaUrls: Array<{ url: string; type: 'image' | 'video' }> = [
          ...(Array.isArray(prod.images) ? prod.images.map((u: string) => ({ url: u, type: 'image' as const })) : []),
          ...(prod.videoUrl ? [{ url: prod.videoUrl, type: 'video' as const }] : []),
        ];
        mediaUrls.forEach((entry, i) => {
          if (!entry.url) return;
          tasks.push({ productId: prod.id, sku: prod.sku, url: entry.url, type: entry.type, idx: i });
          if (!uniqueUrls.has(entry.url)) {
            uniqueUrls.set(entry.url, { url: entry.url, type: entry.type, sku: prod.sku || prod.id, idx: i });
          }
        });
      }

      const uniqueList = Array.from(uniqueUrls.values());
      const resolvedUrlToPath = new Map<string, string>();
      const BATCH_SIZE = 12;
      for (let b = 0; b < uniqueList.length; b += BATCH_SIZE) {
        const batch = uniqueList.slice(b, b + BATCH_SIZE);
        const results = await Promise.all(
          batch.map(async (u) => ({
            item: u,
            loaded: await readAssetBuffer(u.url),
          }))
        );
        for (const { item, loaded } of results) {
          if (!loaded) continue;
          const safeSku = String(item.sku).replace(/[^a-zA-Z0-9_-]/g, '_');
          const folder = item.type === 'video' ? 'assets/videos' : 'assets/images';
          const archivePath = `${folder}/${safeSku}_${item.idx + 1}_${loaded.fileName}`;
          zip.addFile(archivePath, loaded.buffer);
          resolvedUrlToPath.set(item.url, archivePath);
        }
      }

      for (const t of tasks) {
        const archivePath = resolvedUrlToPath.get(t.url);
        if (archivePath) {
          assetManifest.push({
            productId: t.productId,
            sku: t.sku,
            sourceUrl: t.url,
            archivePath,
            type: t.type,
          });
        }
      }

      // Include store media library index
      const storeMedia = await listStoreMedia(storeId === 'ALL' ? 'dtech-cart' : storeId).catch(() => []);

      zip.addFile('catalog.xlsx', generateCatalogXlsx(products));
      zip.addFile('catalog.csv', Buffer.from(generateCatalogCsv(products), 'utf8'));
      zip.addFile(
        'catalog.json',
        Buffer.from(
          JSON.stringify(
            {
              exportedAt: new Date().toISOString(),
              storeId,
              count: products.length,
              products,
              assets: assetManifest,
              storeMediaCount: storeMedia.length,
            },
            null,
            2
          ),
          'utf8'
        )
      );

      const zipBuf = zip.toBuffer();
      return new NextResponse(new Uint8Array(zipBuf), {
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="SellerHub_Catalog_Assets_${Date.now()}.zip"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    // Printable HTML register
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>SellerHub Master Catalog Inventory Register</title>
  <style>
    body { font-family: system-ui, sans-serif; padding: 24px; color: #0f172a; }
    h1 { font-size: 20px; font-weight: bold; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
  </style>
</head>
<body onload="window.print()">
  <h1>SellerHub Master Catalog Inventory Register</h1>
  <p>Generated: ${new Date().toLocaleString()} | Total Products: ${products.length}</p>
  <table>
    <thead>
      <tr>
        <th>SKU</th><th>Title</th><th>Brand</th><th>Category</th><th>Price (₹)</th><th>MRP (₹)</th><th>Stock</th><th>Warranty</th>
      </tr>
    </thead>
    <tbody>
      ${products
        .map(
          (p) => `<tr>
            <td>${p.sku || p.id}</td>
            <td><strong>${p.title}</strong></td>
            <td>${p.brand || '-'}</td>
            <td>${p.category}</td>
            <td>₹${(p.basePrice || 0).toLocaleString('en-IN')}</td>
            <td>₹${(p.baseMrp || 0).toLocaleString('en-IN')}</td>
            <td>${p.stockQuantity || 0}</td>
            <td>${p.warranty || '-'}</td>
          </tr>`
        )
        .join('')}
    </tbody>
  </table>
</body>
</html>`;

    return new NextResponse(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
