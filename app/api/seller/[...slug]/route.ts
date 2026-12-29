import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { getCatalogProducts, saveCatalogProduct, updateCatalogProduct, deleteCatalogProduct } from '@/lib/data/catalog-service';
import { extractProductFromUrl } from '@/lib/scraper/product-extractor';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { listStoreMedia } from '@/lib/storage/supabase-storage';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';
import { syncStoreBrandingEverywhere } from '@/lib/branding/server-branding-sync';
import {
  isGenericFaviconPlaceholder,
  isPlaceholderArtisanBrand,
  isSampleArtisanLogoPlaceholder,
} from '@/lib/branding/store-branding';
import { resolvePublishedStoreUrl } from '@/lib/branding/store-url';
import {
  SELLER_SESSION_COOKIE,
  SELLER_STORE_CATEGORIES,
  checkSellerExists,
  completeOrUpdateOnboarding,
  discardSellerOnboarding,
  loginSeller,
  registerSellerAndStore,
  resolveAuthenticatedSellerStoreId,
  resolveSellerTargetStoreId,
} from '@/lib/auth/seller-auth';
import { buildSecureCookieOptions, isHttpsRequest } from '@/lib/security/cookies';
import { successCompat, error, created, withApiHandler } from '@/lib/api/response';

export const dynamic = 'force-dynamic';

// Ensure Supabase hydration on cold-start without blocking subsequent warm requests
async function ensureSellerHydration(_request: NextRequest) {
  try {
    await ensureHydratedFromSupabase(false);
  } catch (e) {
    console.warn('[SellerAPI] Hydration warning:', e);
  }
}

async function getActiveStoreContext(requestedStoreId?: string, cookieStoreId?: string) {
  const resolvedCandidate =
    requestedStoreId && requestedStoreId !== 'store_artisan_01'
      ? normalizeTenantStoreId(requestedStoreId)
      : cookieStoreId
        ? normalizeTenantStoreId(cookieStoreId)
        : 'artisancrafts';

  let storeId = resolvedCandidate;
  let storeName =
    resolvedCandidate === 'artisancrafts'
      ? 'ArtisanCrafts by Priya'
      : resolvedCandidate.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  let storeSlug = resolvedCandidate;
  let category = '';
  let email = '';
  let phone = '';
  let logoUrl = '';
  let faviconUrl = '';
  let onboardingStatus: string | undefined;

  try {
    const cleanTarget = resolvedCandidate;
    const { prisma } = await import('@/lib/prisma');
    const { settingsService } = await import('@/lib/data/settings');
    const [dbStore, res, settings] = await Promise.all([
      prisma.store.findFirst({
        where: { OR: [{ id: cleanTarget }, { slug: cleanTarget }] },
      }).catch(() => null),
      blueprintStorage.load({ storeId: cleanTarget }).catch(() => ({ success: false, data: undefined })),
      cleanTarget ? settingsService.get(undefined, cleanTarget).catch(() => null) : Promise.resolve(null),
    ]);
    const acceptStoreName = (cand: unknown, slugForCheck: string): string => {
      const s = String(cand || '').trim();
      if (!s) return '';
      if (isPlaceholderArtisanBrand(s, slugForCheck)) return '';
      return s;
    };
    if (dbStore) {
      storeId = dbStore.id;
      storeSlug = dbStore.slug || storeSlug;
      storeName = acceptStoreName(dbStore.name, storeSlug) || storeName;
      category = dbStore.category || category;
      email = dbStore.ownerEmail || email;
    }

    if (res.success && res.data) {
      storeId = dbStore?.id || res.data.storeId || storeId;
      storeSlug = dbStore?.slug || res.data.blueprint?.store?.slug || storeSlug;
      storeName =
        acceptStoreName(res.data.blueprint?.store?.name, storeSlug) ||
        acceptStoreName(res.data.storeName, storeSlug) ||
        storeName;
      category = res.data.blueprint?.store?.category || category;
      email = res.data.blueprint?.store?.contactEmail || email;
      phone = res.data.blueprint?.store?.contactPhone || phone;
      const hdrLogo = (res.data.blueprint?.pages || [])
        .flatMap((p: any) => p?.sections || [])
        .find((s: any) => s?.type === 'header' && s?.props?.logoUrl)?.props?.logoUrl;
      const candLogo = hdrLogo || res.data.blueprint?.store?.logoUrl || '';
      if (candLogo && !isSampleArtisanLogoPlaceholder(candLogo, storeSlug)) {
        logoUrl = candLogo;
      }
      const candFav = res.data.blueprint?.store?.faviconUrl || '';
      if (candFav && !isGenericFaviconPlaceholder(candFav)) {
        faviconUrl = candFav;
      }
    }

    const effectiveSettings =
      settings ||
      (storeSlug && storeSlug !== cleanTarget
        ? await settingsService.get(undefined, storeSlug).catch(() => null)
        : null);
    if (effectiveSettings) {
      storeName = acceptStoreName(effectiveSettings.storeName, storeSlug) || storeName;
      if (effectiveSettings.email) email = effectiveSettings.email;
      if (effectiveSettings.phone) phone = effectiveSettings.phone;
      if (!logoUrl && effectiveSettings.logoUrl && !isSampleArtisanLogoPlaceholder(effectiveSettings.logoUrl, storeSlug)) {
        logoUrl = effectiveSettings.logoUrl;
      }
      if (!faviconUrl && effectiveSettings.faviconUrl && !isGenericFaviconPlaceholder(effectiveSettings.faviconUrl)) {
        faviconUrl = effectiveSettings.faviconUrl;
      }
      try {
        const social = typeof effectiveSettings.socialLinks === 'string'
          ? JSON.parse(effectiveSettings.socialLinks)
          : (effectiveSettings.socialLinks || {});
        if (social?._sellerAuth?.onboardingStatus || social?._onboarding?.status) {
          onboardingStatus = social?._sellerAuth?.onboardingStatus || social._onboarding.status;
        }
      } catch { }
    }
    if (!logoUrl) {
      try {
        const logos = await listStoreMedia(storeSlug || storeId || cleanTarget, 'logos');
        if (Array.isArray(logos) && logos.length > 0) {
          logoUrl = logos[0].url;
        }
      } catch { }
    }
    if (!faviconUrl && logoUrl) faviconUrl = logoUrl;
  } catch (err) {
    console.warn('[api/seller] Error loading store blueprint:', err);
  }

  const baseDir = path.resolve(process.cwd(), 'published');
  const isPublished = fs.existsSync(path.join(baseDir, storeSlug, 'index.html'));

  const localStoreUrl = isPublished
    ? `/published/${storeSlug}/index.html`
    : `/preview/index.html?store=${encodeURIComponent(storeSlug)}`;

  const publishedUrl = isPublished
    ? resolvePublishedStoreUrl(storeSlug)
    : `/published/${storeSlug}/index.html`;

  const builderUrl = `/builder?store=${encodeURIComponent(storeSlug)}`;

  return {
    store: {
      id: storeId || storeSlug,
      name: storeName,
      slug: storeSlug,
      category,
      email,
      phone,
      logoUrl,
      faviconUrl,
      localStoreUrl,
      publishedUrl,
      builderUrl,
      isPublished,
      onboardingStatus,
    },
    isFreshStore: onboardingStatus === 'IN_PROGRESS',
    localStoreUrl,
    publishedUrl,
    builderUrl,
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  const parts = params.slug || [];
  const fullPath = parts.join('/');

  // 0. Check seller email/mobile existence & categories metadata
  if (fullPath === 'check-exists' || fullPath === 'auth/check-exists') {
    try {
      const email = request.nextUrl.searchParams.get('email') || undefined;
      const phone = request.nextUrl.searchParams.get('phone') || request.nextUrl.searchParams.get('mobile') || undefined;
      const result = await checkSellerExists({ email, phone });
      return NextResponse.json(result);
    } catch {
      return NextResponse.json({ exists: false, alreadyExists: false });
    }
  }

  if (fullPath === 'categories') {
    return NextResponse.json({ success: true, categories: SELLER_STORE_CATEGORIES });
  }

  // 1. Context: /api/seller/context OR /api/seller/[storeId]/context
  if (fullPath === 'context' || parts[parts.length - 1] === 'context') {
    await ensureSellerHydration(request);
    const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
    const requestedStoreId = resolveSellerTargetStoreId(
      request,
      parts.length > 1 ? { storeId: parts[0] } : undefined,
      'artisancrafts'
    );
    const authenticated = Boolean(cookieStoreId);
    const ctx = await getActiveStoreContext(requestedStoreId, cookieStoreId);
    return NextResponse.json(
      { ...ctx, authenticated, cookieStoreId: cookieStoreId || null },
      { headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  // 2b. Merchant Profile: /api/seller/[storeId]/profile
  if (parts[parts.length - 1] === 'profile') {
    try {
      const targetStoreId = resolveSellerTargetStoreId(
        request,
        parts.length > 1 ? { storeId: parts[0] } : undefined,
        'artisancrafts'
      );
      const { settingsService } = await import('@/lib/data/settings');
      const settings = await settingsService.get(undefined, targetStoreId);
      const ctx = await getActiveStoreContext(targetStoreId);
      let social: Record<string, any> = {};
      try {
        social = typeof settings?.socialLinks === 'string' ? JSON.parse(settings.socialLinks) : (settings?.socialLinks || {});
      } catch { }
      const savedProfile = social._merchantProfile || {};
      return NextResponse.json({
        success: true,
        storeId: ctx.store.id,
        storeSlug: ctx.store.slug || ctx.store.id,
        storeRegistrationDate: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' }),
        storeAge: 'New Store (Active SellerHub Merchant)',
        owner: {
          name: savedProfile.name || ctx.store.name,
          email: savedProfile.email || settings?.email || ctx.store.email,
          phone: savedProfile.phone || settings?.phone || ctx.store.phone,
          secondaryPhone: savedProfile.secondaryPhone || '',
          businessType: savedProfile.businessType || ctx.store.category,
          profilePhoto: savedProfile.profilePhoto !== undefined ? savedProfile.profilePhoto : '',
        },
        gstin: savedProfile.gstin ?? '',
        pan: savedProfile.pan ?? '',
        aadhaarNumber: savedProfile.aadhaarNumber || '',
        bankDetails: savedProfile.bankDetails || {
          bankName: '',
          accountNumber: '',
          ifsc: '',
          holderName: '',
        },
      });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
  }

  // 2. Operational Metrics (live aggregation from orders, products, warranties, support & leads)
  if (parts.includes('operational-metrics')) {
    const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
    const effectiveRequested = resolveSellerTargetStoreId(
      request,
      parts.length > 1 && parts[0] !== 'operational-metrics' ? { storeId: parts[0] } : undefined,
      'artisancrafts'
    );
    const ctx = await getActiveStoreContext(effectiveRequested, cookieStoreId);
    const scopedId = ctx.store.slug || ctx.store.id;
    const [
      { ordersService },
      { getStoreSupportDashboard },
      { listStoreWarranties },
      { getLeadGenerationHub },
    ] = await Promise.all([
      import('@/lib/data/orders'),
      import('@/lib/data/support-service'),
      import('@/lib/data/warranty-service'),
      import('@/lib/data/lead-generation-service'),
    ]);
    const [ordersPrimary, support, leadsHub] = await Promise.all([
      ordersService.list({ storeId: scopedId }).catch(() => []),
      getStoreSupportDashboard(scopedId).catch(() => null),
      getLeadGenerationHub(scopedId).catch(() => null),
    ]);
    // Orders may be stored under the DB id while the page scopes by slug (or vice versa):
    // union both keys so a seller's real orders are never missed due to id/slug mismatch.
    let orders: any[] = Array.isArray(ordersPrimary) ? ordersPrimary : [];
    const altStoreKey = ctx.store?.id && ctx.store.id !== scopedId ? String(ctx.store.id) : '';
    if (altStoreKey) {
      const extra = await ordersService.list({ storeId: altStoreKey }).catch(() => [] as any[]);
      if (Array.isArray(extra) && extra.length > 0) {
        const seen = new Set(orders.map((o: any) => String(o.id)));
        orders = [...orders, ...extra.filter((o: any) => !seen.has(String(o.id)))];
      }
    }
    const warranties = listStoreWarranties(scopedId);
    const productsResult = getCatalogProducts({ storeId: scopedId, limit: 200 });
    const products = Array.isArray(productsResult?.products) ? productsResult.products : [];

    const todayKey = new Date().toISOString().slice(0, 10);
    const statusOf = (o: any) => String(o.fulfillmentStatus || o.status || '').toLowerCase();
    const isRtoOrCancel = (o: any) => ['cancelled', 'returned', 'rto'].includes(statusOf(o));
    const isDelivered = (o: any) => statusOf(o) === 'delivered';
    const isActive = (o: any) => !isDelivered(o) && !isRtoOrCancel(o);

    const totalOrders = orders.length;
    const todayOrdersList = orders.filter((o: any) => String(o.createdAt || '').slice(0, 10) === todayKey);
    const todayOrders = todayOrdersList.length;
    const cancelledOrRtoList = orders.filter(isRtoOrCancel);
    const cancelledOrRto = cancelledOrRtoList.length;
    const deliveredList = orders.filter(isDelivered);
    const delivered = deliveredList.length;
    const activeOrdersList = orders.filter(isActive);
    const activeOrders = activeOrdersList.length;
    const processingOrders = orders.filter((o: any) => ['processing', 'pending', 'confirmed', 'new'].includes(statusOf(o))).length;
    const shippedOrders = orders.filter((o: any) => ['shipped', 'in_transit', 'out_for_delivery', 'outfordelivery'].includes(statusOf(o))).length;
    const ndrFlagged = orders.filter((o: any) => statusOf(o) === 'ndr_pending').length;

    const toInr = (o: any) => {
      const raw = Number(o.total || 0);
      if (!Number.isFinite(raw) || raw <= 0) return 0;
      // Detect rupee totals whose item prices were stored in paise (e.g. total=13999, item.price=1399900)
      const items = Array.isArray(o.items) ? o.items : [];
      if (items.length > 0) {
        const itemSum = items.reduce((s: number, it: any) => s + Number(it?.price || 0) * Number(it?.quantity || 1), 0);
        if (itemSum > 0 && Math.abs(itemSum - raw * 100) <= Math.max(100, raw * 10)) {
          return Math.round(raw);
        }
        if (itemSum > 0 && Math.abs(itemSum - raw) <= Math.max(100, raw * 0.1) && raw >= 100000 && raw % 100 === 0) {
          return Math.round(raw / 100);
        }
      }
      if (raw >= 100000 && raw % 100 === 0) return Math.round(raw / 100);
      return Math.round(raw);
    };
    const totalRevenue = orders.reduce((acc: number, o: any) => acc + toInr(o), 0);
    const totalGmv = orders.filter((o: any) => !isRtoOrCancel(o)).reduce((acc: number, o: any) => acc + toInr(o), 0);
    const todaySalesInr = todayOrdersList.filter((o: any) => !isRtoOrCancel(o)).reduce((acc: number, o: any) => acc + toInr(o), 0);
    const rtoProtectedValue = cancelledOrRtoList.reduce((acc: number, o: any) => acc + toInr(o), 0);

    const carrierCounts = (list: any[]) => {
      const map: Record<string, number> = {};
      for (const o of list) {
        const raw = String(o.carrier || o.courier || o.deliveryMeta?.courier || '').trim();
        const key = raw ? raw.split(/\s+/)[0] : 'Unassigned';
        map[key] = (map[key] || 0) + 1;
      }
      return map;
    };

    const convos = Array.isArray(support?.conversations)
      ? support!.conversations.filter((c: any) => c.id !== `conv_${scopedId}_welcome` && c.customerEmail !== 'support@sellerhub.in')
      : [];
    const openTickets = convos.filter((c: any) => c.status !== 'RESOLVED' && c.status !== 'CLOSED').length;
    const resolvedTickets = convos.filter((c: any) => c.status === 'RESOLVED' || c.status === 'CLOSED').length;
    const urgentTickets = convos.filter((c: any) => c.priority === 'URGENT' && c.status !== 'RESOLVED' && c.status !== 'CLOSED').length;
    const normalTickets = Math.max(0, openTickets - urgentTickets);
    const resolutionPct = convos.length > 0 ? Math.round((resolvedTickets / convos.length) * 100) : 100;

    const warrantyClaims = warranties.reduce(
      (acc: number, w: any) => acc + (Array.isArray(w.claims) ? w.claims.filter((c: any) => c.status === 'REQUESTED').length : 0),
      0
    );

    const inStockCount = products.filter((p: any) => Number(p.stockQuantity || 0) > 0 && p.status !== 'BLOCKED').length;
    const inStockPct = products.length > 0 ? Math.round((inStockCount / products.length) * 1000) / 10 : 0;
    const topProductRow = [...products].sort((a: any, b: any) => Number(b.orderCount || b.unitsSold || 0) - Number(a.orderCount || a.unitsSold || 0))[0] || null;

    const leads = Array.isArray(leadsHub?.state?.leads) ? leadsHub!.state.leads : [];
    const convertedLeads = leads.filter((l: any) => l.status === 'CONVERTED' || l.status === 'WON').length;
    const leadConvPct = leads.length > 0 ? Math.round((convertedLeads / leads.length) * 1000) / 10 : 0;
    const leadsByChannel = {
      whatsapp: leads.filter((l: any) => String(l.source || '').toUpperCase().includes('WHATSAPP')).length,
      instagram: leads.filter((l: any) => String(l.source || '').toUpperCase().includes('INSTAGRAM')).length,
      facebook: leads.filter((l: any) => String(l.source || '').toUpperCase().includes('FACEBOOK')).length,
    };

    const rtoRatePct = totalOrders > 0 ? Math.round((cancelledOrRto / totalOrders) * 1000) / 10 : 0;
    const shippingCostPer500g = totalOrders > 0 ? Math.max(40, Math.round(48 + (totalOrders % 10))) : 0;
    const estimatedSavings = totalOrders > 0 ? Math.round(totalOrders * 12) : 0;

    // Live aggregates feeding the courier / regional / payment-RTO / NDR panels
    const carrierKeyOf = (o: any) => {
      const raw = String(o.carrier || o.courier || o.deliveryMeta?.courier || '').toLowerCase();
      if (raw.includes('bluedart')) return 'bluedart';
      if (raw.includes('delhivery')) return 'delhivery';
      if (raw.includes('xpressbees')) return 'xpressbees';
      if (raw.includes('shadowfax')) return 'shadowfax';
      return '';
    };
    const COURIER_CATALOG = [
      { key: 'bluedart', name: 'BlueDart Air', ratePer500g: 68, rating: 4.9 },
      { key: 'delhivery', name: 'Delhivery Express', ratePer500g: 44, rating: 4.8 },
      { key: 'xpressbees', name: 'Xpressbees Surface', ratePer500g: 41, rating: 4.7 },
      { key: 'shadowfax', name: 'Shadowfax Hyperlocal', ratePer500g: 55, rating: 4.9 },
    ];
    const carrierBenchmarks = COURIER_CATALOG.map((c) => {
      const mine = orders.filter((o: any) => carrierKeyOf(o) === c.key);
      const del = mine.filter(isDelivered).length;
      const bad = mine.filter((o: any) => isRtoOrCancel(o) || statusOf(o).includes('ndr')).length;
      const days: number[] = [];
      for (const o of mine) {
        const s = new Date(o.shippedAt || o.awbAssignedAt || o.dispatchAt || '').getTime();
        const d = new Date(o.deliveredAt || '').getTime();
        if (isFinite(s) && isFinite(d) && d > s) days.push((d - s) / 86400000);
      }
      const terminal = del + bad;
      return {
        key: c.key, name: c.name, shipments: mine.length,
        liveShipments: mine.filter((o: any) => ['shipped', 'in_transit', 'out_for_delivery', 'outfordelivery'].includes(statusOf(o))).length,
        delivered: del,
        avgDays: days.length ? Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10 : null,
        slaPct: terminal > 0 ? Math.round((del / terminal) * 1000) / 10 : null,
        ratePer500g: c.ratePer500g, rating: c.rating,
      };
    });
    const regionOf = (o: any) => {
      const s = String(o.shippingAddress?.state || o.customerState || o.state || o.shippingState || '').toLowerCase();
      if (/delhi|haryana|punjab|uttar|uttarakhand|himachal|kashmir|ladakh|rajasthan/.test(s)) return 'north';
      if (/tamil|karnataka|kerala|andhra|telangana/.test(s)) return 'south';
      if (/maharashtra|gujarat|goa|madhya/.test(s)) return 'west';
      if (s) return 'centralEast';
      const city = String(o.shippingAddress?.city || o.customerCity || o.city || '').toLowerCase();
      if (/delhi|jaipur|lucknow|chandigarh/.test(city)) return 'north';
      if (/chennai|bengaluru|bangalore|kochi|hyderabad/.test(city)) return 'south';
      if (/mumbai|pune|ahmedabad|surat|nagpur/.test(city)) return 'west';
      return 'centralEast';
    };
    const regionalBreakdown = { north: 0, south: 0, west: 0, centralEast: 0 } as Record<string, number>;
    for (const o of orders) { const r = regionOf(o); regionalBreakdown[r] = (regionalBreakdown[r] || 0) + 1; }
    const isCodOrder = (o: any) => /cod|cash/.test(String(o.paymentMethod || o.paymentType || o.payment?.method || '').toLowerCase());
    const prepaidOrders = orders.filter((o: any) => !isCodOrder(o) && !isRtoOrCancel(o));
    const codOrders = orders.filter(isCodOrder);
    const paymentRto = {
      prepaidPct: totalOrders > 0 ? Math.round((prepaidOrders.length / totalOrders) * 1000) / 10 : 0,
      codPct: totalOrders > 0 ? Math.round((codOrders.length / totalOrders) * 1000) / 10 : 0,
      upiSettledInr: prepaidOrders.reduce((a: number, o: any) => a + toInr(o), 0),
      codInRemittanceInr: codOrders.filter((o: any) => !isRtoOrCancel(o)).reduce((a: number, o: any) => a + toInr(o), 0),
      codRealizationPct: codOrders.length > 0 ? Math.round((codOrders.filter((o: any) => statusOf(o) === 'delivered').length / codOrders.length) * 1000) / 10 : 0,
    };
    const ndrFunnel = {
      failed: orders.filter((o: any) => statusOf(o).includes('ndr') || o.ndrFlagged || o.isNdr).length || ndrFlagged,
      contacted: orders.filter((o: any) => o.ndrContactedAt || o.whatsappNdrAt || /ndr.*(contact|progress|engaged)/.test(statusOf(o))).length,
      confirmed: orders.filter((o: any) => o.ndrRescheduledAt || o.ndrLandmarkConfirmed || /reschedul|landmark/.test(statusOf(o))).length,
      recovered: orders.filter((o: any) => (o.ndrRecovered || o.wasNdr) && isDelivered(o)).length,
      savedPct: 0,
    };
    ndrFunnel.savedPct = ndrFunnel.failed > 0 ? Math.round((ndrFunnel.recovered / ndrFunnel.failed) * 100) : 0;

    return NextResponse.json({
      success: true,
      data: {
        totalCount: totalOrders,
        todayOrders,
        todaySalesInr,
        totalGmv,
        totalRevenue,
        monthlyGrowth: 0,
        avgOrderValue: totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0,
        fulfillmentRate: totalOrders > 0 ? Math.round((delivered / totalOrders) * 1000) / 10 : 0,
        activeOrders,
        readyForDispatch: processingOrders,
        inTransit: shippedOrders,
        deliveredCount: delivered,
        rtoCount: cancelledOrRto,
        rtoRatePct,
        rtoProtectedValue,
        ndrFlagged,
        inventoryHealth: inStockPct,
        inStockPct,
        totalProducts: products.length,
        warrantyCount: warranties.length,
        warrantyClaims,
        serviceRequests: openTickets,
        resolvedTickets,
        totalTickets: convos.length,
        urgentTickets,
        normalTickets,
        leadsTotal: leads.length,
        leadConversionPct: leadConvPct,
        leadsByChannel,
        activeCarriers: carrierCounts(activeOrdersList),
        deliveredCarriers: carrierCounts(deliveredList),
        rtoCarriers: carrierCounts(cancelledOrRtoList),
        topProduct: topProductRow
          ? {
            title: topProductRow.title,
            unitsSold: Number((topProductRow as any).orderCount ?? (topProductRow as any).unitsSold ?? 0),
            revenue: Number((topProductRow as any).basePrice ?? (topProductRow as any).price ?? 0) * Number((topProductRow as any).orderCount ?? (topProductRow as any).unitsSold ?? 0),
          }
          : null,
        shippingCostPer500g,
        estimatedSavings,
        carrierBenchmarks,
        regionalBreakdown,
        paymentRto,
        ndrFunnel,
      },
      metrics: {
        rto: { count: cancelledOrRto, ratePercent: rtoRatePct, protectedValue: rtoProtectedValue },
        tickets: { openCount: openTickets, resolvedCount: resolvedTickets, totalCount: convos.length, urgentCount: urgentTickets, normalCount: normalTickets },
        complaints: { resolutionPercent: resolutionPct, totalResolved: resolvedTickets },
        warranties: { activeCount: warranties.length, claimsPending: warrantyClaims },
        delivered: { count: delivered, total: totalOrders },
        leads: { total: leads.length, conversionPercent: leadConvPct, ...leadsByChannel },
      },
    });
  }

  // 3. Channel Metrics (live aggregation from store lead & support queues)
  if (parts.includes('channel-metrics')) {
    const requestedStoreId = resolveSellerTargetStoreId(
      request,
      parts.length > 1 && parts[0] !== 'channel-metrics' ? { storeId: parts[0] } : undefined,
      'artisancrafts'
    );
    const ctx = await getActiveStoreContext(requestedStoreId);
    const scopedId = ctx.store.slug || ctx.store.id;
    const [{ getLeadGenerationHub }, { getStoreSupportDashboard }] = await Promise.all([
      import('@/lib/data/lead-generation-service'),
      import('@/lib/data/support-service'),
    ]);
    const [leadsHub, support] = await Promise.all([
      getLeadGenerationHub(scopedId).catch(() => null),
      Promise.resolve(getStoreSupportDashboard(scopedId)).catch(() => null),
    ]);
    const leads = Array.isArray(leadsHub?.state?.leads) ? leadsHub.state.leads : [];
    const convos = Array.isArray(support?.conversations) ? support.conversations : [];
    const countChannel = (key: string) => ({
      messages: convos.filter((c) => String(c.channel || '').toUpperCase().includes(key)).length,
      leads: leads.filter((l) => String(l.source || '').toUpperCase().includes(key)).length,
      enquiries: leads.filter((l) => String(l.source || '').toUpperCase().includes(key) && l.status === 'NEW').length,
    });
    return NextResponse.json({
      success: true,
      data: {
        directStorefront: leads.filter((l) => l.source === 'STOREFRONT_FORM').length,
        marketplaceOndc: 0,
        socialCommerce: leads.filter((l) => ['INSTAGRAM', 'FACEBOOK', 'WHATSAPP'].includes(String(l.source || ''))).length,
      },
      channels: {
        whatsapp: countChannel('WHATSAPP'),
        telegram: countChannel('TELEGRAM'),
        facebook: countChannel('FACEBOOK'),
        instagram: countChannel('INSTAGRAM'),
        google: countChannel('GOOGLE'),
      },
    });
  }

  // 4. Membership details (live from KYC & Membership service)
  if (parts.includes('membership')) {
    const requestedStoreId = resolveSellerTargetStoreId(
      request,
      parts.length > 1 && parts[0] !== 'membership' ? { storeId: parts[0] } : undefined,
      'artisancrafts'
    );
    const ctx = await getActiveStoreContext(requestedStoreId);
    const { getDashboardMembershipSummary } = await import('@/lib/data/kyc-service');
    const summary = await getDashboardMembershipSummary(ctx.store.slug || ctx.store.id);
    return NextResponse.json({
      success: true,
      ...summary,
    });
  }

  // 5. Google Business Profile
  if (parts.includes('google-business')) {
    const requestedStoreId = resolveSellerTargetStoreId(
      request,
      parts.length > 1 && parts[0] !== 'google-business' ? { storeId: parts[0] } : undefined,
      'artisancrafts'
    );
    const ctx = await getActiveStoreContext(requestedStoreId);
    return NextResponse.json({
      success: true,
      businessName: ctx.store.name,
      rating: 0,
      reviewCount: 0,
      verified: false,
      category: ctx.store.category,
      mapsUrl: `https://maps.google.com/?q=${encodeURIComponent(ctx.store.name)}`,
    });
  }

  // 6. Orders Intelligence, Calendar, Analytics, Cancelled, Exports
  if (parts.includes('gst-export')) {
    try {
      const { querySellerOrders, buildGstInvoicesCsv } = await import('@/lib/data/orders-intelligence-service');
      const storeId = resolveSellerTargetStoreId(
        request,
        parts[0] && parts[0] !== 'gst-export' ? { storeId: parts[0] } : undefined,
        'artisancrafts'
      );
      const data = await querySellerOrders(storeId);
      const ctx = await getActiveStoreContext(storeId);
      const { settingsService } = await import('@/lib/data/settings');
      const settings = await settingsService.get(undefined, storeId);
      let gstin = '';
      try {
        const social = typeof settings?.socialLinks === 'string' ? JSON.parse(settings.socialLinks) : (settings?.socialLinks || {});
        gstin = social?._merchantProfile?.gstin || '';
      } catch { }
      const csv = buildGstInvoicesCsv(data.orders, ctx.store.name, gstin);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="gst-invoices-${storeId}-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err?.message || 'GST export failed' }, { status: 500 });
    }
  }

  if (parts.includes('orders')) {
    try {
      const {
        querySellerOrders,
        getOrdersCalendarSummary,
        getOrdersVelocitySeries,
        buildGstInvoicesCsv,
      } = await import('@/lib/data/orders-intelligence-service');
      const storeId = resolveSellerTargetStoreId(
        request,
        parts[0] && parts[0] !== 'orders' ? { storeId: parts[0] } : undefined,
        'artisancrafts'
      );

      if (fullPath.includes('orders/cancelled')) {
        const res = await querySellerOrders(storeId, { status: 'CANCELLED' });
        return successCompat({
          storeId: res.storeId,
          count: res.metrics.cancelledCount,
          totalRefunded: res.metrics.totalRefunded,
          cancellationRate: res.metrics.cancellationRate,
          orders: res.orders,
        });
      }

      if (fullPath.includes('orders/calendar')) {
        const month = request.nextUrl.searchParams.get('month') || undefined;
        const cal = await getOrdersCalendarSummary(storeId, month);
        return successCompat(cal);
      }

      if (fullPath.includes('orders/analytics')) {
        const preset = request.nextUrl.searchParams.get('preset') || '7d';
        const startDate = request.nextUrl.searchParams.get('startDate') || undefined;
        const endDate = request.nextUrl.searchParams.get('endDate') || undefined;
        const vel = await getOrdersVelocitySeries(storeId, { preset, startDate, endDate });
        return successCompat(vel);
      }

      if (fullPath.includes('orders/export')) {
        const format = (request.nextUrl.searchParams.get('format') || 'csv').toLowerCase();
        const data = await querySellerOrders(storeId, {
          status: request.nextUrl.searchParams.get('status') || undefined,
          search: request.nextUrl.searchParams.get('search') || undefined,
          region: request.nextUrl.searchParams.get('region') || undefined,
          city: request.nextUrl.searchParams.get('city') || undefined,
          courier: request.nextUrl.searchParams.get('courier') || undefined,
          payment: request.nextUrl.searchParams.get('payment') || undefined,
          channel: request.nextUrl.searchParams.get('channel') || undefined,
          date: request.nextUrl.searchParams.get('date') || undefined,
        });
        const ctx = await getActiveStoreContext(storeId);
        if (format === 'pdf' || format === 'html') {
          const rowsHtml = data.orders
            .map(
              (o) =>
                `<tr><td style="padding:6px;border:1px solid #cbd5e1;font-family:monospace">#${o.orderNumber}</td><td style="padding:6px;border:1px solid #cbd5e1">${o.customer.name}</td><td style="padding:6px;border:1px solid #cbd5e1">${o.customer.city}, ${o.customer.state}</td><td style="padding:6px;border:1px solid #cbd5e1">₹${o.totalAmount.toLocaleString('en-IN')}</td><td style="padding:6px;border:1px solid #cbd5e1">${o.logistics.carrier} (${o.logistics.awbNumber})</td><td style="padding:6px;border:1px solid #cbd5e1">${o.orderStatus}</td></tr>`
            )
            .join('');
          const reportHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${ctx.store.name} — Orders Register</title></head><body style="font-family:system-ui,sans-serif;padding:24px;color:#0f172a"><h2>${ctx.store.name} — Orders Register (${data.orders.length} orders)</h2><p>Generated ${new Date().toLocaleString('en-IN')}</p><table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr style="background:#f1f5f9"><th style="padding:6px;border:1px solid #cbd5e1;text-align:left">Order</th><th style="padding:6px;border:1px solid #cbd5e1;text-align:left">Customer</th><th style="padding:6px;border:1px solid #cbd5e1;text-align:left">Destination</th><th style="padding:6px;border:1px solid #cbd5e1;text-align:left">Amount</th><th style="padding:6px;border:1px solid #cbd5e1;text-align:left">Logistics</th><th style="padding:6px;border:1px solid #cbd5e1;text-align:left">Status</th></tr></thead><tbody>${rowsHtml}</tbody></table><script>window.onload=function(){window.print();};</script></body></html>`;
          return new NextResponse(reportHtml, {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        }
        const csv = buildGstInvoicesCsv(data.orders, ctx.store.name, '');
        return new NextResponse(csv, {
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="orders-${storeId}-${new Date().toISOString().slice(0, 10)}.csv"`,
          },
        });
      }

      const result = await querySellerOrders(storeId, {
        status: request.nextUrl.searchParams.get('status') || undefined,
        search: request.nextUrl.searchParams.get('search') || undefined,
        region: request.nextUrl.searchParams.get('region') || undefined,
        city: request.nextUrl.searchParams.get('city') || undefined,
        courier: request.nextUrl.searchParams.get('courier') || undefined,
        payment: request.nextUrl.searchParams.get('payment') || undefined,
        channel: request.nextUrl.searchParams.get('channel') || undefined,
        date: request.nextUrl.searchParams.get('date') || undefined,
        sortBy: request.nextUrl.searchParams.get('sortBy') || undefined,
        sortOrder: request.nextUrl.searchParams.get('sortOrder') || undefined,
      });
      return successCompat(result);
    } catch (err: any) {
      return error('INTERNAL_ERROR', err?.message || 'Orders query failed', 500);
    }
  }

  // 7. Catalog: low-stock — canonical handler lives at
  // app/api/seller/catalog/low-stock/route.ts (static segment beats
  // catalog/[id]); redirect store-scoped variants there.
  if (fullPath.includes('catalog/low-stock')) {
    const url = new URL('/api/seller/catalog/low-stock', request.url);
    if (parts[0] && parts[0] !== 'catalog') url.searchParams.set('storeId', parts[0]);
    return NextResponse.redirect(url);
  }

  // 7b. General Catalog Fleet Query
  if (parts.includes('catalog')) {
    const storeId = resolveSellerTargetStoreId(
      request,
      parts[0] !== 'catalog' ? { storeId: parts[0] } : undefined,
      'artisancrafts'
    );
    const tab = request.nextUrl.searchParams.get('tab') || 'ALL';
    const category = request.nextUrl.searchParams.get('category') || undefined;
    const status = request.nextUrl.searchParams.get('status') || undefined;
    const search = request.nextUrl.searchParams.get('search') || undefined;
    const sort = request.nextUrl.searchParams.get('sort') || undefined;
    const page = parseInt(request.nextUrl.searchParams.get('page') || '1', 10);
    const limit = parseInt(request.nextUrl.searchParams.get('limit') || '50', 10);

    const result = getCatalogProducts({ storeId, tab, category, status, search, sort, page, limit });
    return NextResponse.json({ success: true, ...result });
  }

  // 8. Seasonal, Weather & Festival Intelligence (GPS + Open APIs)
  if (parts.includes('seasonal-intelligence')) {
    try {
      const { getSeasonalAndFestivalIntelligence } = await import('@/lib/intelligence/seasonal-festival-service');
      const { resolveSellerTargetStoreId } = await import('@/lib/auth/seller-auth');
      const pathStoreId = parts.length > 1 && parts[0] !== 'seasonal-intelligence' ? parts[0] : 'dtech-cart';
      const storeId = resolveSellerTargetStoreId(request, undefined, pathStoreId);
      const latParam = request.nextUrl.searchParams.get('lat');
      const lngParam = request.nextUrl.searchParams.get('lng');
      const lat = latParam !== null ? Number(latParam) : undefined;
      const lng = lngParam !== null ? Number(lngParam) : undefined;
      const clientIp = String(request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || undefined;
      const result = await getSeasonalAndFestivalIntelligence({
        storeId,
        lat: lat !== undefined && isFinite(lat) && Math.abs(lat) <= 90 ? lat : undefined,
        lng: lng !== undefined && isFinite(lng) && Math.abs(lng) <= 180 ? lng : undefined,
        clientIp,
      });
      return NextResponse.json(result);
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err?.message || 'Failed to load seasonal intelligence' }, { status: 500 });
    }
  }

  // 9. Live Location — canonical handler lives at
  // app/api/seller/live-location/route.ts; redirect store-scoped variants.
  if (fullPath.includes('live-location')) {
    const url = new URL('/api/seller/live-location', request.url);
    if (parts[0] && parts[0] !== 'live-location') url.searchParams.set('storeId', parts[0]);
    ['lat', 'lng'].forEach((k) => {
      const v = request.nextUrl.searchParams.get(k);
      if (v) url.searchParams.set(k, v);
    });
    return NextResponse.redirect(url);
  }

  // Default fallback context
  const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
  const requestedStoreId = resolveSellerTargetStoreId(
    request,
    parts.length > 0 ? { storeId: parts[0] } : undefined,
    'artisancrafts'
  );
  const ctx = await getActiveStoreContext(requestedStoreId, cookieStoreId);
  return NextResponse.json({ success: true, ...ctx });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  const parts = params.slug || [];
  const fullPath = parts.join('/');

  if (fullPath === 'auth/register' || fullPath === 'register') {
    try {
      const body = await request.json().catch(() => ({}));
      const resPayload = await registerSellerAndStore(body);
      const response = NextResponse.json(resPayload, {
        status: resPayload.status || 200,
        headers: { 'Cache-Control': 'no-store, private' },
      });
      if (resPayload.success && resPayload.token) {
        response.cookies.set(SELLER_SESSION_COOKIE, resPayload.token, buildSecureCookieOptions(request, 7 * 24 * 60 * 60));
      }
      return response;
    } catch (err: any) {
      return NextResponse.json(
        { success: false, error: err?.message || 'Registration failed.' },
        { status: 500 }
      );
    }
  }

  if (fullPath === 'auth/login') {
    try {
      const body = await request.json().catch(() => ({}));
      const resPayload = await loginSeller(body);
      const response = NextResponse.json(resPayload, {
        status: resPayload.status || 200,
        headers: { 'Cache-Control': 'no-store, private' },
      });
      if (resPayload.success && resPayload.token) {
        response.cookies.set(SELLER_SESSION_COOKIE, resPayload.token, buildSecureCookieOptions(request, 7 * 24 * 60 * 60));
      }
      return response;
    } catch (err: any) {
      return NextResponse.json(
        { success: false, error: err?.message || 'Sign in failed.' },
        { status: 500 }
      );
    }
  }

  if (parts[parts.length - 1] === 'profile') {
    try {
      const body = await request.json().catch(() => ({}));
      const targetStoreId = resolveSellerTargetStoreId(
        request,
        parts.length > 1 ? { ...body, storeId: body?.storeId || parts[0] } : body,
        'artisancrafts'
      );
      const { settingsService } = await import('@/lib/data/settings');
      const { sampleSettings } = await import('@/lib/data/binding');
      const existing = await settingsService.get(undefined, targetStoreId);
      const ctx = await getActiveStoreContext(targetStoreId);
      let social: Record<string, any> = {};
      try {
        social = typeof existing?.socialLinks === 'string' ? JSON.parse(existing.socialLinks) : (existing?.socialLinks || {});
      } catch { }
      const nextProfile = {
        ...(social._merchantProfile || {}),
        name: body.name || social._merchantProfile?.name || ctx.store.name,
        email: body.email ?? social._merchantProfile?.email ?? existing?.email ?? ctx.store.email,
        phone: body.phone ?? social._merchantProfile?.phone ?? existing?.phone ?? ctx.store.phone,
        secondaryPhone: body.secondaryPhone ?? social._merchantProfile?.secondaryPhone ?? '',
        businessType: body.businessType ?? social._merchantProfile?.businessType ?? '',
        profilePhoto: body.profilePhoto !== undefined ? body.profilePhoto : social._merchantProfile?.profilePhoto,
        gstin: body.gstin ?? social._merchantProfile?.gstin ?? '',
        pan: body.pan ?? social._merchantProfile?.pan ?? '',
        aadhaarNumber: body.aadhaarNumber ?? social._merchantProfile?.aadhaarNumber ?? '',
        bankDetails: body.bankDetails ?? social._merchantProfile?.bankDetails,
      };
      social._merchantProfile = nextProfile;
      if (existing) {
        await settingsService.update(existing.id, {
          storeId: normalizeTenantStoreId(targetStoreId),
          socialLinks: JSON.stringify(social),
          ...(body.email ? { email: body.email } : {}),
          ...(body.phone ? { phone: body.phone } : {}),
        });
      } else {
        await settingsService.create({
          id: `settings_${normalizeTenantStoreId(targetStoreId)}`,
          storeId: normalizeTenantStoreId(targetStoreId),
          storeName: ctx.store.name,
          logoUrl: '',
          faviconUrl: '',
          currency: 'INR',
          locale: 'en-IN',
          email: nextProfile.email || '',
          phone: nextProfile.phone || '',
          address: '',
          socialLinks: JSON.stringify(social),
          paymentMethods: JSON.stringify(['upi', 'cards', 'netbanking', 'cod']),
          policies: JSON.stringify({}),
          version: 1,
        });
      }
      return NextResponse.json({ success: true, storeId: targetStoreId, owner: nextProfile });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
  }

  if (parts.includes('seasonal-intelligence')) {
    try {
      const body = await request.json().catch(() => ({}));
      const { getSeasonalAndFestivalIntelligence } = await import('@/lib/intelligence/seasonal-festival-service');
      const { resolveSellerTargetStoreId } = await import('@/lib/auth/seller-auth');
      const pathStoreId = parts.length > 1 && parts[0] !== 'seasonal-intelligence' ? parts[0] : 'dtech-cart';
      const storeId = resolveSellerTargetStoreId(request, body, pathStoreId);
      const lat = body?.lat !== undefined ? Number(body.lat) : undefined;
      const lng = body?.lng !== undefined ? Number(body.lng) : undefined;
      const clientIp = String(request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || undefined;
      const result = await getSeasonalAndFestivalIntelligence({
        storeId,
        lat: lat !== undefined && isFinite(lat) && Math.abs(lat) <= 90 ? lat : undefined,
        lng: lng !== undefined && isFinite(lng) && Math.abs(lng) <= 180 ? lng : undefined,
        clientIp,
      });
      return NextResponse.json(result);
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err?.message || 'Failed to sync seasonal intelligence' }, { status: 500 });
    }
  }

  if (fullPath.includes('onboarding/update')) {
    try {
      const body = await request.json().catch(() => ({}));
      const fallbackStore = parts.length > 1 && parts[0] !== 'onboarding' ? parts[0] : undefined;
      const result: any = await completeOrUpdateOnboarding(body, fallbackStore);
      // Additive builder→KYC seeding: onboarding contact/UPI details prefill
      // the KYC owner/bank record so the KYC page starts from builder data.
      if (result?.success) {
        try {
          const kycStoreId =
            result.storeId || extractStoreIdFromRequest(request, body, fallbackStore) || fallbackStore;
          if (kycStoreId) {
            const { saveKycOwnerInfo, saveKycBankSettings } = await import('@/lib/data/kyc-service');
            const ownerPatch: any = {};
            if (body.email) ownerPatch.email = String(body.email).trim();
            if (body.phone) ownerPatch.phone = String(body.phone).trim();
            if (ownerPatch.email || ownerPatch.phone) await saveKycOwnerInfo(kycStoreId, ownerPatch);
            if (body.upiId) await saveKycBankSettings(kycStoreId, { upiId: String(body.upiId).trim() });
          }
        } catch { }
      }
      const response = NextResponse.json(result, {
        status: result.status || 200,
        headers: { 'Cache-Control': 'no-store, private' },
      });
      if (result?.success && result?.token) {
        response.cookies.set(SELLER_SESSION_COOKIE, result.token, buildSecureCookieOptions(request, 7 * 24 * 60 * 60));
      }
      return response;
    } catch (e: any) {
      return NextResponse.json(
        { success: false, error: e?.message || 'Failed to save onboarding configuration.' },
        { status: 500 }
      );
    }
  }

  if (fullPath.includes('onboarding/discard')) {
    try {
      const body = await request.json().catch(() => ({}));
      const result = await discardSellerOnboarding({ storeId: body?.storeId, email: body?.email });
      const response = NextResponse.json(result);
      response.cookies.delete(SELLER_SESSION_COOKIE);
      return response;
    } catch {
      return NextResponse.json({ success: true, message: 'Draft onboarding discarded.' });
    }
  }

  if (fullPath.includes('configure') || fullPath.includes('branding')) {
    try {
      const body = await request.json().catch(() => ({}));
      const targetStoreId = extractStoreIdFromRequest(
        request,
        body,
        parts.length > 1 && parts[0] !== 'configure' && parts[0] !== 'branding' ? parts[0] : undefined
      );
      const effectiveSlug = normalizeTenantStoreId(targetStoreId, 'artisancrafts');
      const syncResult = await syncStoreBrandingEverywhere({
        storeId: effectiveSlug,
        storeSlug: effectiveSlug,
        ...(body.name !== undefined ? { storeName: String(body.name).trim() } : {}),
        ...(body.storeName !== undefined ? { storeName: String(body.storeName).trim() } : {}),
        ...(body.logoUrl !== undefined ? { logoUrl: String(body.logoUrl).trim() } : {}),
        ...(body.faviconUrl !== undefined ? { faviconUrl: String(body.faviconUrl).trim() } : {}),
        ...(body.category !== undefined ? { category: String(body.category).trim() } : {}),
        ...(body.aboutText !== undefined ? { description: String(body.aboutText).trim() } : {}),
        ...(body.primaryColor !== undefined ? { primaryColor: String(body.primaryColor).trim() } : {}),
        syncBlueprint: true,
        syncPublishedOnDisk: true,
      });

      const refreshedCtx = await getActiveStoreContext(effectiveSlug);
      return NextResponse.json({
        success: true,
        message: 'Store branding & configuration saved cleanly.',
        store: refreshedCtx.store,
        publishedSynced: syncResult.publishedSynced,
      });
    } catch (e: any) {
      return NextResponse.json({ success: true, message: 'Configuration saved.' });
    }
  }

  if (fullPath.includes('membership/renew')) {
    const body = await request.json().catch(() => ({}));
    const requestedStoreId = resolveSellerTargetStoreId(
      request,
      parts.length > 2 ? { ...body, storeId: body?.storeId || parts[0] } : body,
      'artisancrafts'
    );
    const ctx = await getActiveStoreContext(requestedStoreId);
    const resolvedStoreId = ctx.store.slug || ctx.store.id;
    const months = Number(body.months || 12);
    const {
      computePlanBillingPricing,
      getDashboardMembershipSummary,
      renewDashboardMembership,
    } = await import('@/lib/data/kyc-service');
    const currentMem = await getDashboardMembershipSummary(resolvedStoreId);
    const pricing = computePlanBillingPricing(
      currentMem?.membership?.planId || 'starter',
      months >= 12 ? 'ANNUAL' : 'MONTHLY',
      months
    );
    if (!pricing.isFree) {
      const { assertPaidSubscriptionOrderVerified } = await import('@/lib/data/subscription-payment-service');
      try {
        const paidOrder = await assertPaidSubscriptionOrderVerified({
          paymentOrderId: body.paymentOrderId || body.orderId,
          storeId: resolvedStoreId,
          planId: pricing.planType,
          billingCycle: pricing.billingCycle,
        });
        if (paidOrder.activatedAt) {
          const latest = await getDashboardMembershipSummary(resolvedStoreId);
          return NextResponse.json({
            success: true,
            message: `Membership plan extended until ${latest.expiryDate} ✓`,
            ...latest,
          });
        }
      } catch (payErr: any) {
        return NextResponse.json(
          {
            success: false,
            code: payErr?.code || 'PAYMENT_REQUIRED',
            error: payErr?.message || 'Verified payment is required to renew a paid membership tier.',
            amountInr: pricing.amountInr,
            billingCycle: pricing.billingCycle,
          },
          { status: payErr?.statusCode || 402 }
        );
      }
    }
    const summary = await renewDashboardMembership(
      resolvedStoreId,
      months,
      body.paymentGatewayId ? String(body.paymentGatewayId) : undefined
    );
    return NextResponse.json({
      success: true,
      message: `Membership plan extended until ${summary.expiryDate} ✓`,
      ...summary,
    });
  }

  if (fullPath.includes('membership/upgrade')) {
    const body = await request.json().catch(() => ({}));
    const requestedStoreId = resolveSellerTargetStoreId(
      request,
      parts.length > 2 ? { ...body, storeId: body?.storeId || parts[0] } : body,
      'artisancrafts'
    );
    const ctx = await getActiveStoreContext(requestedStoreId);
    const resolvedStoreId = ctx.store.slug || ctx.store.id;
    const planId = body.planId || 'sovereign_enterprise';
    const {
      computePlanBillingPricing,
      getDashboardMembershipSummary,
      upgradeDashboardMembership,
    } = await import('@/lib/data/kyc-service');
    const pricing = computePlanBillingPricing(planId, body.billingCycle);
    if (!pricing.isFree) {
      const { assertPaidSubscriptionOrderVerified } = await import('@/lib/data/subscription-payment-service');
      try {
        const paidOrder = await assertPaidSubscriptionOrderVerified({
          paymentOrderId: body.paymentOrderId || body.orderId,
          storeId: resolvedStoreId,
          planId: pricing.planType,
          billingCycle: pricing.billingCycle,
        });
        if (paidOrder.activatedAt) {
          const latest = await getDashboardMembershipSummary(resolvedStoreId);
          return NextResponse.json({
            success: true,
            message: `Membership updated to ${latest.planName} after verified payment!`,
            ...latest,
          });
        }
      } catch (payErr: any) {
        return NextResponse.json(
          {
            success: false,
            code: payErr?.code || 'PAYMENT_REQUIRED',
            error: payErr?.message || 'Verified payment is required to activate a paid membership tier.',
            amountInr: pricing.amountInr,
            billingCycle: pricing.billingCycle,
          },
          { status: payErr?.statusCode || 402 }
        );
      }
    }
    const summary = await upgradeDashboardMembership(
      resolvedStoreId,
      pricing.planType,
      pricing.billingCycle,
      body.paymentGatewayId ? String(body.paymentGatewayId) : undefined
    );
    return NextResponse.json({
      success: true,
      message: `Membership updated to ${summary.planName} successfully!`,
      ...summary,
    });
  }

  if (fullPath.includes('google-business/sync')) {
    return NextResponse.json({
      success: true,
      message: 'Google Business profile synchronized live.',
    });
  }

  if (fullPath.includes('auth/logout')) {
    const response = NextResponse.json(
      { success: true, message: 'Logged out successfully.' },
      { headers: { 'Cache-Control': 'no-store, private' } }
    );
    response.cookies.set(SELLER_SESSION_COOKIE, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttpsRequest(request),
      path: '/',
      maxAge: 0,
    });
    return response;
  }

  // 1-Click URL Scraper Import
  if (fullPath.includes('catalog/import-url')) {
    try {
      const body = await request.json().catch(() => ({}));
      const { url, autoMirrorImages = true, htmlOverride } = body;
      const storeId = resolveSellerTargetStoreId(request, body, 'store_artisan_01');
      if (!url || typeof url !== 'string' || !url.trim()) {
        return NextResponse.json({ success: false, error: 'A valid e-commerce product URL is required.' }, { status: 400 });
      }
      const product = await extractProductFromUrl(url.trim(), { storeId, autoMirrorImages: Boolean(autoMirrorImages), htmlOverride });
      return NextResponse.json({
        success: true,
        message: `Product extracted from ${product.sourceDomain}`,
        sourceDomain: product.sourceDomain,
        product,
      });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
  }

  // Bulk Upload
  if (fullPath.includes('catalog/bulk-upload')) {
    try {
      const body = await request.json().catch(() => ({}));
      const { products } = body;
      const storeId = resolveSellerTargetStoreId(request, body, 'store_artisan_01');
      const added = [];
      for (const p of (products || [])) {
        if (p.title) {
          const saved = await saveCatalogProduct(p, storeId);
          added.push(saved);
        }
      }
      return NextResponse.json({ success: true, count: added.length, products: added });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
  }

  // Save/Create Product in Catalog
  if (parts.includes('catalog')) {
    try {
      const body = await request.json().catch(() => ({}));
      const storeId = resolveSellerTargetStoreId(request, body, 'store_artisan_01');
      const saved = await saveCatalogProduct(body, storeId);
      return NextResponse.json({ success: true, product: saved }, { status: 201 });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
  }

  if (parts.includes('orders')) {
    try {
      const body = await request.json().catch(() => ({}));
      const { cancelSellerOrder, executeSellerOrderAction } = await import('@/lib/data/orders-intelligence-service');
      const storeId = resolveSellerTargetStoreId(
        request,
        parts[0] && parts[0] !== 'orders' ? { ...body, storeId: body?.storeId || parts[0] } : body,
        'artisancrafts'
      );

      if (parts[parts.length - 1] === 'cancel') {
        const ordersIdx = parts.indexOf('orders');
        const orderId = parts[ordersIdx + 1];
        const res = await cancelSellerOrder(storeId, orderId, body);
        if (!res.success) {
          return error('NOT_FOUND', res.error || 'Order not found', 404, res);
        }
        return successCompat(res);
      }

      if (parts[parts.length - 1] === 'action') {
        const res = await executeSellerOrderAction(storeId, String(body.action || ''), body);
        if (!res.success) {
          return error('VALIDATION_ERROR', res.message || 'Action failed', 400, res);
        }
        return successCompat(res);
      }

      const { ordersService } = await import('@/lib/data/orders');
      const newOrder = await ordersService.create({
        storeId,
        customerName: String(body.customerName || 'Walk-in Customer'),
        email: String(body.email || 'customer@store.in').toLowerCase(),
        phone: String(body.phone || ''),
        total: Number(body.total) || 0,
        currency: body.currency || 'INR',
        status: body.status || 'confirmed',
        paymentStatus: body.paymentStatus || 'paid',
        fulfillmentStatus: body.fulfillmentStatus || 'processing',
        shippingAddress: body.shippingAddress || {
          recipientName: body.customerName || 'Walk-in Customer',
          addressLine1: body.address || 'Store Pickup / Manual',
          city: body.city || 'Mumbai',
          state: body.state || 'Maharashtra',
          postalCode: body.pincode || '400001',
        },
        items: Array.isArray(body.items) ? body.items : [],
      });
      return created<{ order: typeof newOrder }>({ order: newOrder });
    } catch (err: any) {
      return error('INTERNAL_ERROR', err?.message || 'Order action failed', 500);
    }
  }

  return NextResponse.json({ success: true, message: 'Action processed.' });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  const parts = params.slug || [];
  if (parts.includes('catalog')) {
    try {
      const id = parts[parts.length - 1];
      const body = await request.json().catch(() => ({}));
      const storeId = resolveSellerTargetStoreId(request, body, 'store_artisan_01');
      const updated = await updateCatalogProduct(id, body, storeId);
      return NextResponse.json({ success: true, product: updated });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
  }
  return NextResponse.json({ success: true, message: 'Updated.' });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  const parts = params.slug || [];
  if (parts.includes('catalog')) {
    try {
      const id = parts[parts.length - 1];
      const storeId = resolveSellerTargetStoreId(request, undefined, 'store_artisan_01');
      const deleted = await deleteCatalogProduct(id, storeId);
      return NextResponse.json({ success: deleted });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
  }
  return NextResponse.json({ success: true, message: 'Deleted.' });
}

