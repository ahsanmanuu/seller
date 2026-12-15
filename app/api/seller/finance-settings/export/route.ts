import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  buildFinanceReportCsv,
  buildFinanceReportPdfBuffer,
  buildFinanceReportXlsxBuffer,
  getFinanceAnalyticsHub,
} from '@/lib/data/finance-settings-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest): string {
  const explicit = extractStoreIdFromRequest(request);
  if (explicit && explicit !== 'store_artisan_01') {
    return explicit;
  }
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) {
    return normalizeTenantStoreId(cookieStore);
  }
  return explicit || 'artisancrafts';
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const sp = request.nextUrl.searchParams;
    const format = (sp.get('format') || 'csv').toLowerCase();
    const hub = await getFinanceAnalyticsHub(storeId, {
      preset: sp.get('preset') || '30d',
      startDate: sp.get('startDate') || undefined,
      endDate: sp.get('endDate') || undefined,
      status: sp.get('status') || 'all',
      channel: sp.get('channel') || 'all',
      search: sp.get('search') || '',
    });
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === 'xlsx') {
      const buf = buildFinanceReportXlsxBuffer(hub);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="finance-gst-report-${storeId}-${dateStamp}.xlsx"`,
        },
      });
    }

    if (format === 'pdf') {
      const buf = buildFinanceReportPdfBuffer(hub);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="finance-gst-report-${storeId}-${dateStamp}.pdf"`,
        },
      });
    }

    const csv = buildFinanceReportCsv(hub);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="finance-gst-report-${storeId}-${dateStamp}.csv"`,
      },
    });
  } catch (err: any) {
    console.error('[GET /api/seller/finance-settings/export] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Finance report export failed' },
      { status: 500 }
    );
  }
}
