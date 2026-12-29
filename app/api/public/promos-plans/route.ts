import { NextRequest, NextResponse } from 'next/server';
import {
  listPlatformPlans,
  listPlatformPromos,
  PromoScopeType,
  recordPlatformPromoRedemption,
  validatePlatformPromo,
} from '@/lib/data/platform-plans-promos-service';
import { listPlatformSubscriptionPaymentGateways } from '@/lib/data/payment-gateways-service';
import { registerRealtimeCacheInvalidator } from '@/lib/realtime/event-bus';

export const dynamic = 'force-dynamic';

const PROMOS_CACHE_TTL_MS = 30_000;
const promosCache = new Map<string, { at: number; payload: Record<string, unknown> }>();
registerRealtimeCacheInvalidator(() => {
  promosCache.clear();
});

// GET /api/public/promos-plans
// Public/buyer/seller read endpoint for active Membership Plans and mapped non-expired Promo Codes.
// Note: Sellers receive read-only promo visibility (sellerCanApply: false, buyerOnly: true).
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const storeId = searchParams.get('storeId') || undefined;
    const scopeParam = String(searchParams.get('scope') || '').toUpperCase();
    const landingOnly = searchParams.get('landingOnly') === '1';
    const forSeller = searchParams.get('forSeller') === '1';

    const cacheKey = `${storeId || ''}|${scopeParam}|${landingOnly ? 1 : 0}|${forSeller ? 1 : 0}`;
    if (!process.env.VITEST) {
      const hit = promosCache.get(cacheKey);
      if (hit && Date.now() - hit.at < PROMOS_CACHE_TTL_MS) {
        return NextResponse.json(hit.payload, {
          headers: { 'Cache-Control': 'public, max-age=15, stale-while-revalidate=120' },
        });
      }
    }

    const scope: PromoScopeType | undefined =
      scopeParam === 'LANDING_SUBSCRIPTION'
        ? 'LANDING_SUBSCRIPTION'
        : scopeParam === 'SELLER_STORES'
          ? 'SELLER_STORES'
          : undefined;

    const [plans, promos, paymentGateways] = await Promise.all([
      listPlatformPlans({ activeOnly: true, landingOnly }),
      listPlatformPromos({
        activeOnly: true,
        includeExpired: false,
        scope,
        storeId,
      }),
      listPlatformSubscriptionPaymentGateways().catch(() => []),
    ]);

    const payload = {
      success: true,
      plans,
      paymentGateways,
      promos: promos.map((p) => ({
        ...p,
        buyerOnly: true,
        sellerCanApply: false,
        readOnlyForSeller: forSeller,
      })),
      policy: {
        buyerOnly: true,
        sellerCanApply: false,
        readOnlyForSeller: forSeller,
      },
    };
    if (!process.env.VITEST) {
      if (promosCache.size > 50) promosCache.clear();
      promosCache.set(cacheKey, { at: Date.now(), payload });
    }

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, max-age=15, stale-while-revalidate=120' },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch platform plans and promos' },
      { status: 500 }
    );
  }
}

// POST /api/public/promos-plans
// Validate or apply a platform promo code for a buyer/user checkout.
// Rejects seller attempts (HTTP 403) and expired/invalid codes (HTTP 400).
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || 'validate').toLowerCase();
    const code = String(body?.code || '').trim();
    const subtotalInr = Number(body?.subtotalInr ?? body?.cartSubtotal ?? 0) || 0;
    const contextParam = String(body?.context || 'ALL').toUpperCase();
    const context =
      contextParam === 'LANDING_SUBSCRIPTION'
        ? 'LANDING_SUBSCRIPTION'
        : contextParam === 'SELLER_STORES'
          ? 'SELLER_STORES'
          : 'ALL';
    const storeId = body?.storeId ? String(body.storeId) : undefined;
    const actorRole = String(body?.actorRole || 'buyer').toLowerCase() as
      | 'buyer'
      | 'user'
      | 'seller'
      | 'admin';

    const validation = await validatePlatformPromo({
      code,
      subtotalInr,
      context,
      storeId,
      actorRole,
    });

    if (validation.forbiddenForRole) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          forbiddenForRole: true,
          discountAmount: 0,
          finalAmount: subtotalInr,
          error: validation.error,
        },
        { status: 403 }
      );
    }

    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          discountAmount: 0,
          finalAmount: subtotalInr,
          error: validation.error || 'Invalid or expired promo code.',
        },
        { status: 400 }
      );
    }

    let updatedPromo = validation.promo;
    if (action === 'apply' && validation.promo) {
      updatedPromo = (await recordPlatformPromoRedemption(validation.promo.code, validation.discountAmount)) || validation.promo;
    }

    return NextResponse.json({
      success: true,
      valid: true,
      promo: updatedPromo,
      discountAmount: validation.discountAmount,
      finalAmount: validation.finalAmount,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, valid: false, error: err?.message || 'Promo validation failed' },
      { status: 500 }
    );
  }
}
