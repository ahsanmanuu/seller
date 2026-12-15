import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  buildInvoiceSettingsCsv,
  buildInvoiceSettingsPdfBuffer,
  buildInvoiceSettingsXlsxBuffer,
  getInvoiceSettingsHub,
} from '@/lib/data/invoice-settings-service';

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
    const hub = await getInvoiceSettingsHub(storeId, {
      status: sp.get('status') || 'all',
    });
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === 'xlsx') {
      const buf = buildInvoiceSettingsXlsxBuffer(hub);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="invoice-dispatch-report-${storeId}-${dateStamp}.xlsx"`,
        },
      });
    }

    if (format === 'pdf') {
      const buf = buildInvoiceSettingsPdfBuffer(hub);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="invoice-dispatch-report-${storeId}-${dateStamp}.pdf"`,
        },
      });
    }

    const csv = buildInvoiceSettingsCsv(hub);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="invoice-dispatch-report-${storeId}-${dateStamp}.csv"`,
      },
    });
  } catch (err: any) {
    console.error('[GET /api/seller/invoice-settings/export] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Invoice settings export failed' },
      { status: 500 }
    );
  }
}
