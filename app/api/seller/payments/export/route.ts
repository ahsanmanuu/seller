import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  buildPaymentGatewaysCsv,
  buildPaymentGatewaysExcelBuffer,
  buildPaymentGatewaysPdfBuffer,
  getPaymentGatewaysHub,
} from '@/lib/data/payment-gateways-service';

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
    const hub = await getPaymentGatewaysHub(storeId);
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === 'pdf') {
      const pdfBuf = buildPaymentGatewaysPdfBuffer(hub);
      return new NextResponse(new Uint8Array(pdfBuf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${storeId}-payment-gateways-${dateStamp}.pdf"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (format === 'csv') {
      const csv = buildPaymentGatewaysCsv(hub);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${storeId}-payment-gateways-${dateStamp}.csv"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const xlsxBuf = buildPaymentGatewaysExcelBuffer(hub);
    return new NextResponse(new Uint8Array(xlsxBuf), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${storeId}-payment-gateways-${dateStamp}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    console.error('[GET /api/seller/payments/export] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to export payment gateways report' },
      { status: 500 }
    );
  }
}
