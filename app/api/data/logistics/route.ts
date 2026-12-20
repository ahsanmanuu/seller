import { NextRequest, NextResponse } from 'next/server';
import { logisticsService } from '@/lib/data/logistics';
import { getBuyerLogisticsCheckoutQuote } from '@/lib/data/logistics-aggregators-service';
import { extractStoreIdFromRequest } from '@/lib/security/tenant';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get('activeOnly') === 'true';
    const storeId = extractStoreIdFromRequest(request);

    const methods = await logisticsService.list({ activeOnly, storeId });
    const subtotalInr = Number(searchParams.get('subtotalInr') || 0);
    const destPincode = searchParams.get('pincode') || searchParams.get('destPincode') || '';
    const cod = searchParams.get('cod') === 'true';
    const buyerQuote = await getBuyerLogisticsCheckoutQuote(storeId || 'artisancrafts', {
      subtotalInr,
      destPincode,
      cod,
    });
    return NextResponse.json({ success: true, count: methods.length, data: methods, buyerQuote });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const storeId = extractStoreIdFromRequest(request, body, 'artisancrafts');
    const {
      name,
      cost = 0,
      estimatedDays = '2-4 business days',
      freeAbove = null,
      zones = ['PAN_INDIA'],
      codAvailable = true,
      pickupAvailable = false,
      active = true,
    } = body;

    if (!name) {
      return NextResponse.json({ success: false, error: 'Logistics method name is required.' }, { status: 400 });
    }

    const created = await logisticsService.create({
      storeId,
      name,
      cost,
      estimatedDays,
      freeAbove,
      zones: typeof zones === 'string' ? zones : JSON.stringify(zones),
      codAvailable,
      pickupAvailable,
      active,
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const storeId = extractStoreIdFromRequest(request, body);
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Logistics method ID is required.' }, { status: 400 });
    }

    const updated = await logisticsService.update(id, { ...updates, ...(storeId ? { storeId } : {}) });
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Logistics method not found for this store.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    let id = searchParams.get('id');
    let body: any = undefined;

    if (!id) {
      try {
        body = await request.json();
        id = body.id;
      } catch {}
    }

    if (!id) {
      return NextResponse.json({ success: false, error: 'Method ID is required for deletion.' }, { status: 400 });
    }

    const storeId = extractStoreIdFromRequest(request, body);
    const deleted = await logisticsService.delete(id, storeId);
    return NextResponse.json({ success: deleted });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

