import { NextRequest, NextResponse } from 'next/server';
import {
  EXCEL_TEMPLATE_COLUMNS,
  SAMPLE_EXCEL_PRODUCTS,
  generateSampleCatalogCsv,
  generateSampleCatalogXlsx,
} from '@/lib/import/excel-catalog';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const format = (searchParams.get('format') || 'xlsx').toLowerCase();

    if (format === 'json') {
      return NextResponse.json({
        success: true,
        columns: EXCEL_TEMPLATE_COLUMNS,
        products: SAMPLE_EXCEL_PRODUCTS,
        csv: generateSampleCatalogCsv(),
      });
    }

    if (format === 'csv') {
      const csv = generateSampleCatalogCsv();
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="sellerhub-product-import-sample.csv"',
          'Cache-Control': 'no-store',
        },
      });
    }

    const xlsxBuffer = generateSampleCatalogXlsx();
    return new NextResponse(new Uint8Array(xlsxBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="sellerhub-product-import-sample.xlsx"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to generate sample Excel template' },
      { status: 500 }
    );
  }
}
