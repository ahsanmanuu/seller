import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ordersService } from '@/lib/data/orders';
import { getCatalogProducts } from '@/lib/data/catalog-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import { updateDeliveryFields } from '@/lib/data/order-delivery-service';
import { isStoreCustomerCodBlocked } from '@/lib/data/customers-service';
import { promotionsService } from '@/lib/data/promotions';
import { redeemPromoAndAwardPoints } from '@/lib/data/promo-campaign-service';
import {
  recordPlatformPromoRedemption,
  validatePlatformPromo,
} from '@/lib/data/platform-plans-promos-service';
import { checkoutRateLimit } from '@/lib/api/rate-limit-middleware';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';

export const dynamic = 'force-dynamic';

// POST /api/stores/checkout/purchase
// Next counterpart of the legacy Express handler (src/routes/storeRoutes.ts):
// validates customer, resolves store/product, applies promo, persists the
// order through the existing orders service, and returns the same shape.
const handler = async (request: NextRequest) => {
  try {
    const body = await request.json().catch(() => ({}));
    const { storeId, productId, quantity = 1, promoCode, customer, payment } = body || {};

    // Validate explicitly supplied customer fields before requiring a session so
    // incomplete checkout payloads fail fast with 400 (no order is ever created).
    if (customer && (!String(customer?.name ?? '').trim() || !String(customer?.email ?? '').trim())) {
      return NextResponse.json(
        { success: false, error: 'Customer name, email, and mobile number are required.' },
        { status: 400 }
      );
    }

    // Require an authenticated buyer session before placing any order
    const authHeader = request.headers.get('authorization') || '';
    const bearerToken = /^Bearer\s+(.+)$/i.exec(authHeader)?.[1]?.trim() || '';
    const cookieToken = request.cookies.get('sovereign_buyer_session')?.value || '';
    const sessionUser = verifyBuyerToken(bearerToken || cookieToken);
    if (!sessionUser) {
      return NextResponse.json(
        {
          success: false,
          code: 'AUTH_REQUIRED',
          error: 'Please sign in or register an account before completing your purchase.',
        },
        { status: 401 }
      );
    }

    // Identity falls back to the verified buyer session so nested payloads
    // missing fields still save under the buyer's account (name/email/phone).
    const customerInfo = {
      name: String(customer?.name || sessionUser.name || '').trim(),
      email: String(customer?.email || sessionUser.email || '').trim().toLowerCase(),
      phone: String(customer?.phone || (sessionUser as any).phone || '').trim(),
    };
    if (!customerInfo.name || !customerInfo.email) {
      return NextResponse.json(
        { success: false, error: 'Customer name, email, and mobile number are required.' },
        { status: 400 }
      );
    }
    const customerSafe: any = { ...(customer || {}), name: customerInfo.name, email: customerInfo.email, phone: customerInfo.phone };

    const requestedStore = String(storeId || sessionUser.storeId || 'artisancrafts');
    let targetStore: any = null;
    try {
      // Never substitute an unrelated store on lookup miss: keep the requested
      // tenant key so the order saves to its own seller store.
      targetStore = await prisma.store.findFirst({ where: { OR: [{ id: requestedStore }, { slug: requestedStore }] } });
    } catch {}
    const targetStoreId = targetStore?.id || normalizeTenantStoreId(requestedStore, 'artisancrafts');
    const targetStoreSlug = targetStore?.slug || normalizeTenantStoreId(requestedStore, 'artisancrafts');

    // Seller CRM COD restriction: blocked buyers may still prepay.
    if (String(payment?.method || '').toUpperCase() === 'COD') {
      if (await isStoreCustomerCodBlocked(targetStoreSlug, customerInfo.email)) {
        return NextResponse.json(
          { success: false, error: 'COD payment is restricted for this account. Please pay via UPI or card.' },
          { status: 400 }
        );
      }
    }

    // Resolve product price (Prisma paise -> rupees, catalog rupees fallback)
    let unitPrice = 2499;
    let productName = 'Artisan Product';
    let productCategory = 'General';
    let resolvedProductId = String(productId || '');
    try {
      const dbProduct = productId
        ? await prisma.product.findUnique({ where: { id: String(productId) } }).catch(() => null)
        : null;
      if (dbProduct) {
        unitPrice = dbProduct.price > 9999 ? Math.round(dbProduct.price / 100) : dbProduct.price;
        productName = dbProduct.name;
        productCategory = dbProduct.category || productCategory;
      } else {
        const catalog = getCatalogProducts({ storeId: targetStoreSlug, limit: 5000 });
        const list: any[] = Array.isArray(catalog?.products) ? catalog.products : [];
        const found =
          list.find((p) => p.id === productId) ||
          list.find((p) => p.storeId === targetStoreId || p.storeId === targetStoreSlug) ||
          list[0];
        if (found) {
          unitPrice = Number(found.basePrice || found.priceRupees || found.price || unitPrice) || unitPrice;
          productName = found.title || found.name || productName;
          productCategory = found.category || productCategory;
          if (!resolvedProductId) resolvedProductId = String(found.id || '');
        }
      }
    } catch {}

    const qty = Math.max(1, Number(quantity) || 1);
    const subtotal = unitPrice * qty;

    // Promo validation: seller-managed promos via the shared promotions
    // service first; legacy DIWALI30 rule kept as fallback/default.
    let discount = 0;
    let appliedPromo: string | null = null;
    let matchedPlatformPromo = false;
    const explicitCode = String(promoCode || '').trim().toUpperCase();
    const actorRole = String((body as any)?.actorRole || 'buyer').toLowerCase() as 'buyer' | 'seller' | 'admin';
    if (explicitCode) {
      try {
        const pv = await validatePlatformPromo({
          code: explicitCode,
          subtotalInr: subtotal,
          context: 'SELLER_STORES',
          storeId: targetStoreSlug,
          actorRole,
        });
        if (pv.forbiddenForRole) {
          return NextResponse.json({ success: false, error: pv.error }, { status: 403 });
        }
        if (pv.valid) {
          discount = pv.discountAmount;
          appliedPromo = explicitCode;
          matchedPlatformPromo = true;
        }
      } catch {}
      if (!appliedPromo) {
        try {
          const v = await promotionsService.validatePromoCode(explicitCode, subtotal, 0, targetStoreSlug, actorRole);
          if (v.valid) {
            discount = v.discountAmount;
            appliedPromo = explicitCode;
          }
        } catch {}
      }
      if (!appliedPromo && explicitCode === 'DIWALI30' && subtotal >= 999) {
        discount = Math.min(1500, Math.round((subtotal * 30) / 100));
        appliedPromo = 'DIWALI30';
      }
    } else if (subtotal >= 999) {
      discount = Math.min(1500, Math.round((subtotal * 30) / 100));
      appliedPromo = 'DIWALI30';
    }
    const totalAmount = Math.max(0, subtotal - discount);

    const orderId = `ord_${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    const orderNumber = `SH-2026-${Math.floor(10000 + Math.random() * 90000)}`;
    const awbNumber = `BD-AIR-${Math.floor(10000000 + Math.random() * 90000000)}`;
    const invoiceNumber = `INV-2026-${Math.floor(100000 + Math.random() * 900000)}`;
    const utrNumber = payment?.utr || `UTR-2026-${Math.floor(10000000 + Math.random() * 90000000)}`;
    const isCod = payment?.method === 'COD';

    const rawLat = customerSafe.latitude ?? customerSafe.lat ?? body?.latitude ?? body?.lat;
    const rawLng = customerSafe.longitude ?? customerSafe.lng ?? customerSafe.lon ?? body?.longitude ?? body?.lng ?? body?.lon;
    const latNum = rawLat !== undefined && rawLat !== null && rawLat !== '' ? Number(rawLat) : NaN;
    const lngNum = rawLng !== undefined && rawLng !== null && rawLng !== '' ? Number(rawLng) : NaN;
    const latitude = Number.isFinite(latNum) && Math.abs(latNum) <= 90 && latNum !== 0 ? latNum : null;
    const longitude = Number.isFinite(lngNum) && Math.abs(lngNum) <= 180 && lngNum !== 0 ? lngNum : null;

    const shippingAddress = {
      recipientName: customerInfo.name,
      customerName: customerInfo.name,
      phone: customerInfo.phone,
      customerPhone: customerInfo.phone,
      addressLine1: String(customerSafe.address || 'MG Road').trim(),
      city: String(customerSafe.city || 'Bengaluru').trim(),
      state: String(customerSafe.state || 'Karnataka').trim(),
      pincode: String(customerSafe.pincode || '560038').trim(),
      country: String(customerSafe.country || 'India').trim(),
      ...(latitude !== null && longitude !== null ? { latitude, longitude } : {}),
    };

    const order = await ordersService.create({
      id: orderId,
      storeId: targetStoreId,
      orderNumber,
      awb: awbNumber,
      customerName: shippingAddress.recipientName,
      email: customerInfo.email,
      phone: shippingAddress.phone,
      status: 'confirmed',
      paymentStatus: isCod ? 'pending' : 'paid',
      fulfillmentStatus: 'processing',
      total: totalAmount,
      currency: 'INR',
      shippingAddress,
      items: [
        {
          id: `${orderId}_item_1`,
          productId: resolvedProductId || 'prod_diya_01',
          quantity: qty,
          price: unitPrice,
          name: productName,
          category: productCategory,
        } as any,
      ],
    } as any);

    // Persist pricing/payment snapshot for the buyer's Order details popup
    // (additive meta store; order pipeline itself unchanged).
    try {
      updateDeliveryFields(order.id, {
        orderNumber,
        storeId: targetStoreId,
        promoCode: appliedPromo || undefined,
        discount,
        subtotal,
        paymentMethod: String(payment?.method || (isCod ? 'COD' : 'UPI')),
        awb: awbNumber,
        invoiceNumber,
        invoiceGeneratedAt: new Date().toISOString(),
      });
    } catch {}

    // Record redemption in the seller campaign ledger & SuperAdmin platform promo ledger.
    if (appliedPromo && appliedPromo !== 'DIWALI30') {
      try {
        if (matchedPlatformPromo) {
          await recordPlatformPromoRedemption(appliedPromo, discount);
        }
        redeemPromoAndAwardPoints(targetStoreSlug, {
          promoCode: appliedPromo,
          customerName: shippingAddress.recipientName,
          customerEmail: customerInfo.email,
        });
      } catch {}
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Order placed successfully',
        orderId: order.id,
        orderNumber,
        awbNumber,
        invoiceNumber,
        subtotal,
        discount,
        promoApplied: appliedPromo,
        totalAmount,
        utrNumber,
        storeSlug: targetStoreSlug,
        storeName: targetStore?.name || targetStoreSlug,
        storeId: targetStoreId,
        customer: { name: shippingAddress.recipientName, email: customerInfo.email, phone: shippingAddress.phone },
        order,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('[POST /api/stores/checkout/purchase] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Checkout failed. Please try again.' },
      { status: 500 }
    );
  }
};

export const POST = checkoutRateLimit(handler);
