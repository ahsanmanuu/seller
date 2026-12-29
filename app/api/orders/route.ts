import { NextRequest, NextResponse } from 'next/server';
import { ordersService } from '@/lib/data/orders';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { resolveAdminSession } from '@/lib/auth/admin-auth';
import { isValidIndianPin, upsertBuyerAddress } from '@/lib/data/addresses';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { updateDeliveryFields } from '@/lib/data/order-delivery-service';
import { isStoreCustomerCodBlocked } from '@/lib/data/customers-service';
import { promotionsService } from '@/lib/data/promotions';
import { redeemPromoAndAwardPoints } from '@/lib/data/promo-campaign-service';
import { getBuyerPaymentTransaction } from '@/lib/data/buyer-payment-service';
import { getBuyerLogisticsCheckoutQuote } from '@/lib/data/logistics-aggregators-service';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedStoreId = extractStoreIdFromRequest(request);
    const status = searchParams.get('status') || undefined;
    const paymentStatus = searchParams.get('paymentStatus') || undefined;
    const emailParam = searchParams.get('email')?.trim().toLowerCase();

    const isAdmin = Boolean(resolveAdminSession(request));
    const sellerStoreId = resolveAuthenticatedSellerStoreId(request);
    const authHeader = request.headers.get('Authorization') || '';
    const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    const buyerCookie = request.cookies.get('sovereign_buyer_session')?.value || '';
    const verifiedBuyer = verifyBuyerToken(bearerToken || buyerCookie);

    if (!isAdmin && !sellerStoreId && !verifiedBuyer) {
      return NextResponse.json(
        { success: false, code: 'AUTH_REQUIRED', error: 'Authentication required to view orders.' },
        { status: 401 }
      );
    }

    let scopedStoreId = requestedStoreId;
    let scopedEmail = emailParam;
    if (!isAdmin && sellerStoreId) {
      if (requestedStoreId && !isTenantMatch(requestedStoreId, sellerStoreId)) {
        return NextResponse.json(
          { success: false, code: 'FORBIDDEN', error: 'Forbidden: cannot read orders for another store.' },
          { status: 403 }
        );
      }
      scopedStoreId = sellerStoreId;
    } else if (!isAdmin && verifiedBuyer) {
      scopedEmail = String(verifiedBuyer.email || '').trim().toLowerCase();
    }

    let orders = await ordersService.list({ status, paymentStatus, storeId: scopedStoreId });
    if (scopedEmail) {
      orders = orders.filter((o) => o.email?.toLowerCase() === scopedEmail);
    }
    return NextResponse.json(
      { success: true, count: orders.length, data: orders },
      { headers: { 'Cache-Control': 'no-store, private' } }
    );
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const authHeader = request.headers.get('Authorization') || '';
    const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    const cookieToken = request.cookies.get('sovereign_buyer_session')?.value || '';
    const verifiedBuyer = verifyBuyerToken(bearerToken || cookieToken);
    if (!verifiedBuyer) {
      return NextResponse.json(
        {
          success: false,
          code: 'AUTH_REQUIRED',
          error: 'Please sign in or register an account before placing an order.',
        },
        { status: 401 }
      );
    }

    const customerName = String(body.customerName || body.name || body.customer?.name || verifiedBuyer?.name || '').trim();
    const email = String(body.email || body.customerEmail || body.customer?.email || verifiedBuyer?.email || '').trim().toLowerCase();
    const currency = body.currency || 'INR';
    const status = body.status || 'pending';
    let paymentStatus = body.paymentStatus || 'pending';
    const paymentTransactionId = String(body.paymentTransactionId || body.payment?.transactionId || '').trim();
    const fulfillmentStatus = body.fulfillmentStatus || 'unfulfilled';
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
    const requestedCarrierId = String(body.carrierId || '').trim() || undefined;
    const requestedCarrierName = String(body.carrier || '').trim() || undefined;

    // Server-authoritative rupee normalization: legacy storefront clients
    // stored cart item prices in paise (x100) while sending subtotal/total in rupees.
    const clientSubtotal = Number(body.subtotal);
    const clientTotalRaw = typeof body.total === 'number' ? body.total : parseFloat(body.total || '0');
    const rawRefRupees =
      Number.isFinite(clientSubtotal) && clientSubtotal > 0
        ? clientSubtotal
        : (Number.isFinite(clientTotalRaw) && clientTotalRaw > 0 ? clientTotalRaw : 0);
    const rawItemsSum = rawItems.reduce(
      (sum: number, item: any) =>
        sum + (Number(item.basePrice ?? item.priceInRupees ?? item.price) || 0) * (Number(item.quantity) || 1),
      0
    );
    const itemsLookLikePaise =
      rawRefRupees > 0 &&
      rawItemsSum > 0 &&
      rawItemsSum / rawRefRupees >= 90 &&
      rawItemsSum / rawRefRupees <= 110;

    const items = rawItems.map((item: any) => {
      const explicitRupees = Number(item.basePrice ?? item.priceInRupees);
      const rawPrice = Number.isFinite(explicitRupees) && explicitRupees > 0 ? explicitRupees : (Number(item.price) || 0);
      const unitRupees =
        item.priceUnit === 'INR'
          ? rawPrice
          : (itemsLookLikePaise ? rawPrice / 100 : rawPrice);
      return {
        ...item,
        quantity: Math.max(1, Number(item.quantity) || 1),
        price: round2(unitRupees),
      };
    });

    const itemsSubtotal = round2(
      items.reduce((sum: number, item: any) => sum + item.price * item.quantity, 0)
    );
    let discountAmount = Math.max(0, round2(Number(body.discountAmount) || 0));
    if (itemsSubtotal > 0) discountAmount = Math.min(discountAmount, itemsSubtotal);
    let shippingAmount = Math.max(0, round2(Number(body.shippingAmount) || 0));
    const hasExplicitShipping = body.shippingAmount !== undefined && body.shippingAmount !== null && body.shippingAmount !== '';
    let total = Number.isFinite(clientTotalRaw) && clientTotalRaw > 0 ? round2(clientTotalRaw) : 0;
    if (itemsSubtotal > 0) {
      total = Math.max(0, round2(itemsSubtotal - discountAmount + shippingAmount));
    } else if (isNaN(total) || total <= 0) {
      total = 0;
    }

    if (!customerName || customerName.length < 2 || !email) {
      return NextResponse.json(
        { success: false, error: 'Customer name and email are required.' },
        { status: 400 }
      );
    }

    const shippingAddress = body.shippingAddress || body.address || null;
    const street = String(
      shippingAddress?.addressLine1 ||
      shippingAddress?.street ||
      shippingAddress?.line1 ||
      body.addressLine1 ||
      body.street ||
      ''
    ).trim();
    const city = String(shippingAddress?.city || body.city || '').trim();
    const state = String(shippingAddress?.state || body.state || '').trim();
    const postalCode = String(
      shippingAddress?.postalCode ||
      shippingAddress?.pincode ||
      body.postalCode ||
      body.pincode ||
      ''
    )
      .trim()
      .replace(/\s+/g, '');
    const phone = String(body.phone || shippingAddress?.phone || body.customer?.phone || verifiedBuyer?.phone || '').trim();
    const landmark = String(shippingAddress?.landmark || body.landmark || '').trim();
    const label = String(shippingAddress?.label || (city ? `Delivery (${city})` : 'Home')).trim();
    const country = String(shippingAddress?.country || body.country || 'India').trim() || 'India';
    const rawLat = shippingAddress?.latitude ?? shippingAddress?.lat ?? body.latitude ?? body.lat;
    const rawLng = shippingAddress?.longitude ?? shippingAddress?.lng ?? shippingAddress?.lon ?? body.longitude ?? body.lng ?? body.lon;
    const latNum = rawLat !== undefined && rawLat !== null && rawLat !== '' ? Number(rawLat) : NaN;
    const lngNum = rawLng !== undefined && rawLng !== null && rawLng !== '' ? Number(rawLng) : NaN;
    const latitude = Number.isFinite(latNum) && Math.abs(latNum) <= 90 && latNum !== 0 ? latNum : null;
    const longitude = Number.isFinite(lngNum) && Math.abs(lngNum) <= 180 && lngNum !== 0 ? lngNum : null;

    const missingFields = {
      street: street.length < 3,
      city: city.length < 2,
      state: state.length < 2,
      postalCode: !isValidIndianPin(postalCode),
    };

    // Order confirmation gate: Require legitimate delivery destination & 6-digit PIN before confirmation
    if (
      missingFields.street ||
      missingFields.city ||
      missingFields.state ||
      missingFields.postalCode
    ) {
      return NextResponse.json(
        {
          success: false,
          error: !isValidIndianPin(postalCode)
            ? 'Valid 6-digit PIN code and complete delivery address (street address, city, state) are required before confirming your order.'
            : 'Delivery address is required. Please provide street address, city, state, and 6-digit PIN code.',
          missingFields,
        },
        { status: 400 }
      );
    }

    const resolvedShippingAddress = {
      recipientName: customerName,
      email,
      phone,
      addressLine1: street,
      street,
      landmark,
      city,
      state,
      postalCode,
      pincode: postalCode,
      country,
      label,
      ...(latitude !== null && longitude !== null ? { latitude, longitude } : {}),
    };

    const extractedStoreId = extractStoreIdFromRequest(request, body, verifiedBuyer?.storeId || 'artisancrafts');
    // Token store wins over missing/default explicit values (e.g. published
    // storefronts that resolve slug to 'default', builder defaults to
    // artisancrafts) so orders land in the buyer's registered seller store.
    const storeId =
      verifiedBuyer?.storeId &&
        (!extractedStoreId || extractedStoreId === 'default' || extractedStoreId === 'artisancrafts' || extractedStoreId === 'store_artisan_01' || isTenantMatch(verifiedBuyer.storeId, extractedStoreId))
        ? normalizeTenantStoreId(verifiedBuyer.storeId)
        : extractedStoreId || 'artisancrafts';

    // Seller CRM COD restriction: blocked buyers may still prepay.
    const wantsCod = String(body.paymentMethod || body.payment?.method || '').toUpperCase() === 'COD';
    if (wantsCod && (await isStoreCustomerCodBlocked(storeId, email))) {
      return NextResponse.json(
        { success: false, error: 'COD payment is restricted for this account. Please pay via UPI or card.' },
        { status: 400 }
      );
    }

    // Server-authoritative live logistics quote (seller's configured free shipping threshold,
    // active couriers, High-RTO PIN COD shield & live carrier rate).
    let resolvedCarrierName = requestedCarrierName || 'Shiprocket Express';
    try {
      const totalWeightGrams = Math.max(
        500,
        items.reduce((sum: number, it: any) => sum + 500 * Math.max(1, Number(it.quantity) || 1), 0)
      );
      const liveQuote = await getBuyerLogisticsCheckoutQuote(storeId, {
        subtotalInr: itemsSubtotal,
        destPincode: postalCode,
        weightGrams: totalWeightGrams,
        cod: wantsCod,
        carrierId: requestedCarrierId,
      });
      if (wantsCod && !liveQuote.codAllowed) {
        return NextResponse.json(
          {
            success: false,
            error:
              liveQuote.codBlockReason ||
              `Cash on Delivery is disabled for PIN ${postalCode} by the seller's COD policy. Please choose UPI or Card.`,
          },
          { status: 400 }
        );
      }
      if (!hasExplicitShipping) {
        shippingAmount = round2(liveQuote.shippingFeeInr + (wantsCod ? liveQuote.codFeeInr : 0));
      } else if (liveQuote.freeShippingApplied) {
        shippingAmount = round2(wantsCod ? liveQuote.codFeeInr : 0);
      }
      resolvedCarrierName = requestedCarrierName || liveQuote.recommendedCarrier || resolvedCarrierName;
      if (itemsSubtotal > 0) {
        total = Math.max(0, round2(itemsSubtotal - discountAmount + shippingAmount));
      }
    } catch { }

    // Server-authoritative promo validation (builder/storefront codes):
    // a presented code must validate against the shared promotions service;
    // its computed discount replaces any client-claimed discountAmount.
    let appliedPromoCode: string | null = null;
    const promoCodeRaw = String(body.promoCode || '').trim().toUpperCase();
    if (promoCodeRaw && itemsSubtotal > 0) {
      const v = await promotionsService.validatePromoCode(promoCodeRaw, itemsSubtotal, shippingAmount, storeId);
      if (v.valid) {
        discountAmount = round2(v.discountAmount);
        appliedPromoCode = promoCodeRaw;
        total = Math.max(0, round2(itemsSubtotal - discountAmount + shippingAmount));
      } else {
        discountAmount = 0;
        total = Math.max(0, round2(itemsSubtotal + shippingAmount));
      }
    }

    // Verify real-time buyer payment transaction before ever marking order PAID
    if (paymentTransactionId) {
      const ptx = await getBuyerPaymentTransaction(storeId, paymentTransactionId);
      if (!ptx) {
        return NextResponse.json(
          { success: false, error: 'Payment transaction not found for this store.' },
          { status: 400 }
        );
      }
      if (ptx.status === 'PAID') {
        paymentStatus = 'paid';
      } else if (ptx.status === 'COD_AUTHORIZED') {
        paymentStatus = 'pending';
      } else {
        return NextResponse.json(
          { success: false, error: `Payment is not yet verified (status: ${ptx.status}).` },
          { status: 402 }
        );
      }
    }

    const plannedOrderId = body.id || `ord_${Date.now()}`;
    const plannedOrderNumber = body.orderNumber || plannedOrderId;
    const invoiceDigits = String(plannedOrderNumber).replace(/\D/g, '').padStart(6, '0').slice(-6);
    const invoiceNumber = `INV-2026-${invoiceDigits}`;
    const invoiceGeneratedAt = new Date().toISOString();
    const deliveryMetaSnapshot = {
      orderId: plannedOrderId,
      orderNumber: plannedOrderNumber,
      storeId,
      buyerName: customerName,
      buyerEmail: email,
      buyerPhone: phone,
      carrier: resolvedCarrierName,
      awb: body.awb || undefined,
      promoCode: appliedPromoCode || undefined,
      subtotal: itemsSubtotal,
      discount: discountAmount,
      shipping: shippingAmount,
      paymentMethod: String(body.paymentMethod || body.payment?.method || (paymentStatus === 'pending' ? 'COD' : 'UPI')),
      invoiceNumber,
      invoiceGeneratedAt,
      updatedAt: invoiceGeneratedAt,
    };

    const order = await ordersService.create({
      id: plannedOrderId,
      storeId,
      orderNumber: plannedOrderNumber,
      awb: body.awb,
      customerName,
      email,
      phone,
      total,
      currency,
      status,
      paymentStatus,
      fulfillmentStatus,
      shippingAddress: resolvedShippingAddress,
      items,
      carrier: resolvedCarrierName,
      paymentMethod: deliveryMetaSnapshot.paymentMethod,
      invoiceNumber,
      promoCode: appliedPromoCode || undefined,
      discount: discountAmount,
      deliveryMeta: deliveryMetaSnapshot,
    } as any);

    // Mirror the invoice snapshot into local order-delivery.json + store_settings
    try {
      updateDeliveryFields(order.id, {
        orderNumber: order.orderNumber || order.id,
        storeId,
        carrier: resolvedCarrierName,
        promoCode: appliedPromoCode || undefined,
        invoiceNumber,
        invoiceGeneratedAt,
        awb: (order as any).awb || undefined,
        subtotal: itemsSubtotal,
        discount: discountAmount,
        shipping: shippingAmount,
      });
    } catch { }

    // Record redemption in the seller campaign ledger (best-effort).
    if (appliedPromoCode) {
      try {
        redeemPromoAndAwardPoints(storeId, {
          promoCode: appliedPromoCode,
          customerName,
          customerEmail: email,
        });
      } catch { }
    }

    // Silently auto-save confirmed delivery destination into authenticated buyer's address book
    let savedAddress = null;
    if (verifiedBuyer && verifiedBuyer.email) {
      try {
        const addrResult = await upsertBuyerAddress({
          customerEmail: verifiedBuyer.email,
          storeId,
          label,
          recipientName: customerName,
          phone,
          addressLine1: street,
          landmark,
          city,
          state,
          postalCode,
          country,
          ...(latitude !== null && longitude !== null ? { latitude, longitude } : {}),
          isDefault: false,
        });
        if (addrResult.success && addrResult.address) {
          savedAddress = addrResult.address;
        }
      } catch (addrErr) {
        console.warn('[API /orders] Address auto-save warning:', addrErr);
      }
    }

    // Track real-time conversion event in Supabase store_analytics_events (non-blocking)
    try {
      const { isSupabaseConfigured, supabaseAdmin } = await import('@/lib/storage/supabase-storage');
      if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
        void Promise.resolve(
          supabaseAdmin.from('store_analytics_events').insert({
            store_id: storeId,
            event_type: 'order_placed',
            path: `/published/${storeId}/checkout.html`,
            device_type: 'desktop',
            city: city || null,
            state: state || null,
            metadata: { orderNumber: order.orderNumber || order.id, total },
          })
        ).catch(() => undefined);
      }
    } catch {}

    return NextResponse.json(
      { success: true, data: order, savedAddress },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
