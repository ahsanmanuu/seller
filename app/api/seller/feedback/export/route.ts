import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  buildFeedbackCsv,
  buildFeedbackExcelBuffer,
  buildFeedbackPdfBuffer,
  getStoreFeedbackDashboard,
} from '@/lib/data/feedback-service';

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
    const { searchParams } = new URL(request.url);
    const format = String(searchParams.get('format') || 'xlsx').toLowerCase();
    const ratingParam = Number(searchParams.get('rating') || 0);

    const dashboard = await getStoreFeedbackDashboard(storeId, {
      rating: ratingParam >= 1 && ratingParam <= 5 ? ratingParam : undefined,
      status: searchParams.get('status') || 'ALL',
      search: searchParams.get('search') || '',
    });

    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === 'pdf') {
      const pdfBuf = buildFeedbackPdfBuffer(dashboard);
      return new NextResponse(new Uint8Array(pdfBuf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${storeId}-feedback-ratings-${dateStamp}.pdf"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (format === 'csv') {
      const csv = buildFeedbackCsv(dashboard.reviews);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${storeId}-feedback-ratings-${dateStamp}.csv"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const xlsxBuf = buildFeedbackExcelBuffer(dashboard);
    return new NextResponse(new Uint8Array(xlsxBuf), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${storeId}-feedback-ratings-${dateStamp}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    console.error('[GET /api/seller/feedback/export] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to export feedback report' },
      { status: 500 }
    );
  }
}
