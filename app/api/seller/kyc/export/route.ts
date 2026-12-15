import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  buildKycCsv,
  buildKycExcelBuffer,
  buildKycPdfBuffer,
  getStoreKyc,
} from '@/lib/data/kyc-service';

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
    const record = await getStoreKyc(storeId);
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === 'pdf') {
      const pdfBuf = buildKycPdfBuffer(record);
      return new NextResponse(new Uint8Array(pdfBuf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${storeId}-kyc-dossier-${dateStamp}.pdf"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (format === 'csv') {
      const csv = buildKycCsv(record);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${storeId}-kyc-dossier-${dateStamp}.csv"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const xlsxBuf = buildKycExcelBuffer(record);
    return new NextResponse(new Uint8Array(xlsxBuf), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${storeId}-kyc-dossier-${dateStamp}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    console.error('[GET /api/seller/kyc/export] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to export KYC dossier' },
      { status: 500 }
    );
  }
}
