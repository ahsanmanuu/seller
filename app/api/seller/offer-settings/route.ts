import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  deleteOfferTemplate,
  getOfferSettingsHub,
  resetOfferTemplates,
  saveOfferTemplate,
  sendTestOfferDispatch,
  syncOfferSettingsToSellerPublishedStores,
  updateOfferSettingsConfiguration,
} from '@/lib/data/offer-settings-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const explicit = extractStoreIdFromRequest(request, body);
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
    const hub = await getOfferSettingsHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/offer-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load offer settings' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || 'save_config').trim();

    if (action === 'save_config') {
      const res = await updateOfferSettingsConfiguration(storeId, {
        festiveFlashSaleCountdown: body.festiveFlashSaleCountdown,
        festiveBannerText: body.festiveBannerText,
        cartRecoveryDiscountPercent: body.cartRecoveryDiscountPercent,
        autoApplyBogo: body.autoApplyBogo,
        defaultBonusPoints: body.defaultBonusPoints,
        autoRemindExpiringHours: body.autoRemindExpiringHours,
        channels: body.channels,
        smtp: body.smtp,
        apiMcp: body.apiMcp,
        autoSyncPublishedStores: body.autoSyncPublishedStores,
      });
      const hub = await getOfferSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'save_template') {
      const res = await saveOfferTemplate(storeId, body.template || body);
      const hub = await getOfferSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'delete_template') {
      const res = await deleteOfferTemplate(storeId, String(body.eventId || ''));
      const hub = await getOfferSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'reset_templates') {
      const res = await resetOfferTemplates(storeId);
      const hub = await getOfferSettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'test_dispatch') {
      const res = await sendTestOfferDispatch(storeId, {
        channel: body.channel || 'email',
        recipient: body.recipient,
        eventId: body.eventId,
      });
      const hub = await getOfferSettingsHub(storeId);
      return NextResponse.json({ ...res, ...hub, testResult: res });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncOfferSettingsToSellerPublishedStores(storeId);
      const hub = await getOfferSettingsHub(storeId);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    return NextResponse.json({ success: false, error: 'Unsupported offer settings action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/offer-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Offer settings operation failed' },
      { status: 400 }
    );
  }
}
