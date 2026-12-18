import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getPremiumMembership } from '@/lib/data/admin-overview-service';
import {
  computePromosAndPlansAnalytics,
  deletePlatformPlan,
  deletePlatformPromo,
  hydratePlatformPlansPromos,
  resetDefaultPlatformPlans,
  togglePlatformPromo,
  upsertPlatformPlan,
  upsertPlatformPromo,
} from '@/lib/data/platform-plans-promos-service';

export const dynamic = 'force-dynamic';

async function buildAdminPayload(forceRefresh = false) {
  const [store, premiumData] = await Promise.all([
    hydratePlatformPlansPromos(forceRefresh),
    getPremiumMembership(forceRefresh).catch(() => ({ rows: [] as any[] })),
  ]);
  const storeMetrics = (premiumData?.rows || []).map((st: any) => ({
    storeId: st.slug || st.storeId,
    name: st.name || st.slug || st.storeId,
    planType: st.membershipType || 'starter',
    amountPaidInr: 0,
    status: st.accountStatus || 'ACTIVE',
  }));
  const analytics = computePromosAndPlansAnalytics(store, storeMetrics);
  return {
    success: true,
    plans: store.plans,
    promos: store.promos,
    stores: storeMetrics.map((m: any) => ({ id: m.storeId, name: m.name, planType: m.planType })),
    analytics,
    updatedAt: store.updatedAt,
  };
}

export async function GET(req: NextRequest) {
  const gate = requireAdminApiGate(req);
  if (gate) return gate;

  try {
    const force = new URL(req.url).searchParams.get('refresh') === '1';
    const payload = await buildAdminPayload(force);
    return NextResponse.json(payload);
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load Promos & Membership Plans' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const gate = requireAdminApiGate(req);
  if (gate) return gate;

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '').trim();

    if (action === 'save_plan') {
      if (!body?.plan || (!body.plan.name && !body.plan.planType)) {
        return NextResponse.json({ success: false, error: 'Plan details are required.' }, { status: 400 });
      }
      await upsertPlatformPlan(body.plan);
      const payload = await buildAdminPayload(false);
      return NextResponse.json({ ...payload, message: 'Membership plan saved & synced.' });
    }

    if (action === 'delete_plan') {
      const idOrType = String(body?.planId || body?.planType || '').trim();
      if (!idOrType) {
        return NextResponse.json({ success: false, error: 'planId or planType is required.' }, { status: 400 });
      }
      await deletePlatformPlan(idOrType);
      const payload = await buildAdminPayload(false);
      return NextResponse.json({ ...payload, message: 'Membership plan deleted.' });
    }

    if (action === 'reset_plans') {
      await resetDefaultPlatformPlans();
      const payload = await buildAdminPayload(false);
      return NextResponse.json({ ...payload, message: 'Default membership plans restored.' });
    }

    if (action === 'save_promo') {
      if (!body?.promo || !body.promo.code) {
        return NextResponse.json({ success: false, error: 'Promo code is required.' }, { status: 400 });
      }
      await upsertPlatformPromo(body.promo);
      const payload = await buildAdminPayload(false);
      return NextResponse.json({ ...payload, message: 'Promo code saved & mapped across Buyer Checkouts.' });
    }

    if (action === 'toggle_promo') {
      const idOrCode = String(body?.promoId || body?.code || '').trim();
      if (!idOrCode) {
        return NextResponse.json({ success: false, error: 'promoId or code is required.' }, { status: 400 });
      }
      await togglePlatformPromo(idOrCode, body?.active);
      const payload = await buildAdminPayload(false);
      return NextResponse.json({ ...payload, message: 'Promo status updated.' });
    }

    if (action === 'delete_promo') {
      const idOrCode = String(body?.promoId || body?.code || '').trim();
      if (!idOrCode) {
        return NextResponse.json({ success: false, error: 'promoId or code is required.' }, { status: 400 });
      }
      await deletePlatformPromo(idOrCode);
      const payload = await buildAdminPayload(false);
      return NextResponse.json({ ...payload, message: 'Promo code deleted.' });
    }

    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Operation failed' },
      { status: 400 }
    );
  }
}
