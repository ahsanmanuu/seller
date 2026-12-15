import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  buildWalletCsv,
  buildWalletExcelBuffer,
  buildWalletPdfBuffer,
  getStoreWalletSummary,
} from '@/lib/data/wallet-service';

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
    const type = searchParams.get('type') || 'ALL';
    const status = searchParams.get('status') || 'ALL';
    const search = searchParams.get('search') || '';
    const from = searchParams.get('from') || '';
    const to = searchParams.get('to') || '';

    const summary = await getStoreWalletSummary(storeId, { type, status, search, from, to });
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === 'pdf') {
      const pdfBuf = buildWalletPdfBuffer(summary);
      return new NextResponse(new Uint8Array(pdfBuf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${storeId}-wallet-statement-${dateStamp}.pdf"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (format === 'csv') {
      const csv = buildWalletCsv(summary.transactions);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${storeId}-transactions-${dateStamp}.csv"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    // Default: real OpenXML Excel (.xlsx)
    const xlsxBuf = buildWalletExcelBuffer(summary);
    return new NextResponse(new Uint8Array(xlsxBuf), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${storeId}-wallet-ledger-${dateStamp}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    console.error('[GET /api/seller/wallet/export] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to export wallet statement' },
      { status: 500 }
    );
  }
}
