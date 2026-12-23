import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { buildCustomersCsv, getStoreCustomersTelemetry } from '@/lib/data/customers-service';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const explicit = extractStoreIdFromRequest(request);
    const cookieStore = resolveAuthenticatedSellerStoreId(request);
    const storeId =
      cookieStore &&
      (!explicit || explicit === 'artisancrafts' || explicit === 'store_artisan_01' || isTenantMatch(cookieStore, explicit))
        ? normalizeTenantStoreId(cookieStore)
        : explicit && explicit !== 'store_artisan_01'
          ? explicit
          : explicit || 'artisancrafts';

    const format = (request.nextUrl.searchParams.get('format') || 'csv').toLowerCase();
    const idsParam = request.nextUrl.searchParams.get('ids');
    const selectedIds = idsParam ? new Set(idsParam.split(',').map((s) => s.trim()).filter(Boolean)) : null;

    const telemetry = await getStoreCustomersTelemetry(storeId);
    const rows = selectedIds
      ? telemetry.customers.filter((c) => selectedIds.has(c.id))
      : telemetry.customers;

    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === 'json') {
      return new NextResponse(JSON.stringify({ storeId, storeName: telemetry.storeName, summary: telemetry.summary, customers: rows }, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="customers-${storeId}-${dateStamp}.json"`,
        },
      });
    }

    const csv = buildCustomersCsv(rows);
    const isExcel = format === 'excel' || format === 'xlsx' || format === 'xls';
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': isExcel ? 'application/vnd.ms-excel; charset=utf-8' : 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="customers-${storeId}-${dateStamp}.${isExcel ? 'xls' : 'csv'}"`,
      },
    });
  } catch (err: any) {
    console.error('[api/seller/customers/export GET]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to export customers' },
      { status: 500 }
    );
  }
}
