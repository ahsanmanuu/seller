import { NextRequest, NextResponse } from 'next/server';
import { saveCatalogProduct } from '@/lib/data/catalog-service';
import { resolveSellerTargetStoreId, resolveSellerTargetStoreIdFromForm } from '@/lib/auth/seller-auth';
import { uploadStoreMedia } from '@/lib/storage/supabase-storage';
import {
  parseCsvMatrix,
  parseXlsxMatrix,
  mapMatrixToCatalogPayloads,
} from '@/lib/import/excel-catalog';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const contentType = (request.headers.get('content-type') || '').toLowerCase();
    let storeId = 'dtech-cart';
    let autoMirrorImages = true;
    let previewOnly = false;
    let parsedProducts: Array<Record<string, any>> = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      storeId = resolveSellerTargetStoreIdFromForm(request, formData, 'dtech-cart');
      autoMirrorImages = formData.get('autoMirrorImages') !== 'false';
      previewOnly = formData.get('previewOnly') === 'true';

      const file = formData.get('file');
      const csvText = formData.get('csvText');

      if (file && typeof (file as any).arrayBuffer === 'function') {
        const fileObj = file as File;
        const buf = Buffer.from(await fileObj.arrayBuffer());
        const fileName = (fileObj.name || '').toLowerCase();
        // Archive bulk import file to Supabase order-documents bucket
        void uploadStoreMedia({
          storeId,
          assetType: 'imports',
          fileName: fileObj.name || `catalog_import_${Date.now()}.csv`,
          fileBuffer: buf,
          mimeType: fileObj.type || (fileName.endsWith('.xlsx') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv'),
          ownerRole: 'SELLER',
        }).catch(() => undefined);
        if (fileName.endsWith('.xlsx') || fileName.endsWith('.xlsm')) {
          const matrix = parseXlsxMatrix(buf);
          parsedProducts = mapMatrixToCatalogPayloads(matrix);
        } else {
          const matrix = parseCsvMatrix(buf.toString('utf8'));
          parsedProducts = mapMatrixToCatalogPayloads(matrix);
        }
      } else if (typeof csvText === 'string' && csvText.trim()) {
        const matrix = parseCsvMatrix(csvText);
        parsedProducts = mapMatrixToCatalogPayloads(matrix);
      }
    } else {
      const body = await request.json().catch(() => ({}));
      storeId = resolveSellerTargetStoreId(request, body, 'dtech-cart');
      autoMirrorImages = body.autoMirrorImages !== false;
      previewOnly = Boolean(body.previewOnly);

      if (Array.isArray(body.products) && body.products.length > 0) {
        parsedProducts = body.products;
      } else if (typeof body.csvText === 'string' && body.csvText.trim()) {
        const matrix = parseCsvMatrix(body.csvText);
        parsedProducts = mapMatrixToCatalogPayloads(matrix);
      }
    }

    if (!Array.isArray(parsedProducts) || parsedProducts.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No valid product rows found in Excel / CSV file.' },
        { status: 400 }
      );
    }

    if (previewOnly) {
      return NextResponse.json({
        success: true,
        preview: true,
        count: parsedProducts.length,
        products: parsedProducts,
      });
    }

    const added = [];
    for (const p of parsedProducts) {
      if (p && p.title) {
        const saved = await saveCatalogProduct(
          {
            ...p,
            importedFrom: p.importedFrom || 'EXCEL_IMPORT',
            autoMirrorImages,
          } as any,
          storeId
        );
        added.push(saved);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Successfully imported ${added.length} product(s) with full attributes & photos`,
      count: added.length,
      products: added,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Excel / CSV import failed' },
      { status: 500 }
    );
  }
}
