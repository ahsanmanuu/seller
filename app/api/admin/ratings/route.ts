import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { prisma } from '@/lib/prisma';
import { ordersService } from '@/lib/data/orders';
import { hydrateFeedbackFromSupabase, listAllFeedbackReviews } from '@/lib/data/feedback-service';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';

export const dynamic = 'force-dynamic';

export interface AdminUserRatingRow {
  rowId: string;
  orderNumber: string;
  productId: string;
  productTitle: string;
  userName: string;
  userMobile: string;
  userEmail: string;
  location: string;
  storeId: string;
  storeName: string;
  storeEmail: string;
  storeMobile: string;
  productRating: number | null;
  storeRating: number | null;
  rated: boolean;
  title: string;
  comment: string;
  createdAt: string;
}

function escapeCsv(v: unknown): string {
  const s = String(v ?? '');
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;

  try {
    const { searchParams } = new URL(request.url);
    const forceFresh = searchParams.get('fresh') === '1' || searchParams.get('force') === '1';
    const hydratedReviews = await hydrateFeedbackFromSupabase(undefined, forceFresh);
    const filter = String(searchParams.get('filter') || 'all').toLowerCase();
    const search = String(searchParams.get('search') || '').trim().toLowerCase();
    const idsParam = String(searchParams.get('ids') || '').trim();
    const selectedIds = idsParam
      ? new Set(idsParam.split(',').map((s) => s.trim()).filter(Boolean))
      : null;
    const format = String(searchParams.get('format') || 'json').toLowerCase();

    const [stores, sbStores, orders, sellerRows, settingsRows] = await Promise.all([
      prisma.store
        .findMany({ select: { id: true, slug: true, name: true, ownerEmail: true } })
        .catch(() => [] as Array<{ id: string; slug: string | null; name: string | null; ownerEmail: string | null }>),
      isSupabaseConfigured() && supabaseAdmin
        ? Promise.resolve(supabaseAdmin.from('stores').select('id, slug, name, owner_email, phone'))
            .then((r) => (Array.isArray(r.data) ? r.data : []))
            .catch(() => [] as any[])
        : Promise.resolve([] as any[]),
      ordersService.list().catch(() => [] as any[]),
      isSupabaseConfigured() && supabaseAdmin
        ? Promise.resolve(supabaseAdmin.from('sellers').select('store_id, email, phone'))
            .then((r) => (Array.isArray(r.data) ? r.data : []))
            .catch(() => [] as any[])
        : Promise.resolve([] as any[]),
      isSupabaseConfigured() && supabaseAdmin
        ? Promise.resolve(supabaseAdmin.from('store_settings').select('store_id, settings'))
            .then((r) => (Array.isArray(r.data) ? r.data : []))
            .catch(() => [] as any[])
        : Promise.resolve([] as any[]),
    ]);

    const storeMetaMap = new Map<string, { id: string; slug: string; name: string; email: string; mobile: string }>();
    for (const s of stores) {
      const meta = {
        id: String(s.id),
        slug: String(s.slug || s.id),
        name: String(s.name || s.slug || s.id),
        email: String(s.ownerEmail || ''),
        mobile: '',
      };
      storeMetaMap.set(meta.id.toLowerCase(), meta);
      storeMetaMap.set(meta.slug.toLowerCase(), meta);
    }
    for (const ss of sbStores as any[]) {
      const idKey = String(ss.id || '').toLowerCase();
      const slugKey = String(ss.slug || ss.id || '').toLowerCase();
      const existing = storeMetaMap.get(slugKey) || storeMetaMap.get(idKey);
      const meta = existing || {
        id: String(ss.id || ss.slug),
        slug: String(ss.slug || ss.id),
        name: String(ss.name || ss.slug || ss.id),
        email: String(ss.owner_email || ''),
        mobile: String(ss.phone || ''),
      };
      if (ss.name) meta.name = String(ss.name);
      if (!meta.email && ss.owner_email) meta.email = String(ss.owner_email);
      if (!meta.mobile && ss.phone) meta.mobile = String(ss.phone);
      if (idKey) storeMetaMap.set(idKey, meta);
      if (slugKey) storeMetaMap.set(slugKey, meta);
    }
    for (const sr of sellerRows as any[]) {
      const key = String(sr.store_id || '').toLowerCase();
      const existing = storeMetaMap.get(key);
      if (existing) {
        if (!existing.email && sr.email) existing.email = String(sr.email);
        if (!existing.mobile && sr.phone) existing.mobile = String(sr.phone);
      }
    }
    for (const stRow of settingsRows as any[]) {
      const key = String(stRow.store_id || '').toLowerCase();
      const owner = stRow?.settings?.kyc?.owner || stRow?.settings?.profile || null;
      const existing = storeMetaMap.get(key);
      if (existing && owner && typeof owner === 'object') {
        if (!existing.email && owner.email) existing.email = String(owner.email);
        if (!existing.mobile && (owner.phone || owner.mobile)) existing.mobile = String(owner.phone || owner.mobile);
      }
    }

    const resolveStore = (rawSid: string) => {
      const k = String(rawSid || 'artisancrafts').toLowerCase();
      return (
        storeMetaMap.get(k) || {
          id: rawSid || 'artisancrafts',
          slug: rawSid || 'artisancrafts',
          name: rawSid || 'Store',
          email: '',
          mobile: '',
        }
      );
    };

    const allReviews =
      Array.isArray(hydratedReviews) && hydratedReviews.length > 0
        ? hydratedReviews
        : listAllFeedbackReviews();
    const reviewByOrderProd = new Map<string, AdminUserRatingRow>();
    const reviewByStoreProd = new Map<string, AdminUserRatingRow[]>();
    const reviewStatusById = new Map<string, string>();
    const rows: AdminUserRatingRow[] = [];

    // 1. Add all submitted reviews (rated rows)
    for (const r of allReviews) {
      const pRating = Math.min(5, Math.max(1, Math.round(Number(r.productRating ?? r.rating ?? 5))));
      const sRating = Math.min(5, Math.max(1, Math.round(Number(r.storeRating ?? r.rating ?? pRating))));
      const st = resolveStore(r.storeId);
      const rowId = String(r.id);
      reviewStatusById.set(rowId, String(r.status || 'PUBLISHED').toUpperCase());
      const rowObj: AdminUserRatingRow = {
        rowId,
        orderNumber: String(r.orderNumber || ''),
        productId: String(r.productId || ''),
        productTitle: String(r.productTitle || 'Product'),
        userName: String(r.customerName || 'Customer'),
        userMobile: String(r.customerPhone || ''),
        userEmail: String(r.customerEmail || ''),
        location: String(r.customerLocation || ''),
        storeId: st.slug || st.id,
        storeName: st.name,
        storeEmail: st.email,
        storeMobile: st.mobile,
        productRating: pRating,
        storeRating: sRating,
        rated: true,
        title: String(r.title || ''),
        comment: String(r.comment || ''),
        createdAt: String(r.createdAt || ''),
      };
      if (r.orderNumber) {
        reviewByOrderProd.set(`${r.orderNumber}|${r.productId || ''}`.toLowerCase(), rowObj);
      }
      if (r.productId) {
        const spKey = `${st.slug || st.id}|${r.productId}`.toLowerCase();
        if (!reviewByStoreProd.has(spKey)) reviewByStoreProd.set(spKey, []);
        reviewByStoreProd.get(spKey)!.push(rowObj);
      }
      rows.push(rowObj);
    }

    // 2. Add delivered order items where buyer has NOT rated product & store yet,
    //    AND backfill legacy reviews missing orderNumber / productTitle / mobile / location.
    const seenUnrated = new Set<string>();
    for (const o of orders as any[]) {
      const stateStr = `${o.fulfillmentStatus || ''} ${o.status || ''}`.toLowerCase();
      if (!/delivered/.test(stateStr) || /out_for|out for/.test(stateStr)) continue;
      const ordNo = String(o.orderNumber || o.id || '');
      const addr = typeof o.shippingAddress === 'object' && o.shippingAddress ? o.shippingAddress : {};
      const loc = [addr.city, addr.state].filter(Boolean).join(', ');
      const ordPhone = String(o.phone || addr.phone || '');
      const ordEmail = String(o.email || addr.email || '');
      const ordName = String(o.customerName || addr.recipientName || 'Customer');
      const st = resolveStore(String(o.storeId || 'artisancrafts'));
      const items = Array.isArray(o.items) && o.items.length > 0 ? o.items : [{ productId: '', name: 'Order Item' }];
      for (const it of items) {
        const pid = String(it.productId || it.product?.id || it.id || '');
        const itemTitle = String(it.name || it.title || it.product?.name || 'Order Item');
        const key = `${ordNo}|${pid}`.toLowerCase();
        const altIdKey = `${String(o.id || '')}|${pid}`.toLowerCase();
        let matchedReview = reviewByOrderProd.get(key) || reviewByOrderProd.get(altIdKey) || null;
        if (!matchedReview && pid) {
          const spKey = `${st.slug || st.id}|${pid}`.toLowerCase();
          const candidates = reviewByStoreProd.get(spKey) || [];
          matchedReview =
            candidates.find((rev) => {
              if (rev.orderNumber && rev.orderNumber.toLowerCase() !== ordNo.toLowerCase() && rev.orderNumber.toLowerCase() !== String(o.id || '').toLowerCase()) {
                return false;
              }
              const emailMatch = ordEmail && rev.userEmail && rev.userEmail.toLowerCase() === ordEmail.toLowerCase();
              const nameMatch = ordName && rev.userName && rev.userName.toLowerCase() === ordName.toLowerCase();
              return !ordEmail || emailMatch || nameMatch;
            }) || null;
        }
        if (matchedReview) {
          if (!matchedReview.orderNumber && ordNo) matchedReview.orderNumber = ordNo;
          if ((!matchedReview.productTitle || matchedReview.productTitle === 'Product' || matchedReview.productTitle === matchedReview.title) && itemTitle && itemTitle !== 'Order Item') {
            matchedReview.productTitle = itemTitle;
          }
          if (!matchedReview.userMobile && ordPhone) matchedReview.userMobile = ordPhone;
          if (!matchedReview.location && loc) matchedReview.location = loc;
          if (!matchedReview.userEmail && ordEmail) matchedReview.userEmail = ordEmail;
          continue;
        }
        if (seenUnrated.has(key)) continue;
        seenUnrated.add(key);
        rows.push({
          rowId: `unrated_${ordNo}_${pid || 'item'}`,
          orderNumber: ordNo,
          productId: pid,
          productTitle: itemTitle,
          userName: ordName,
          userMobile: ordPhone,
          userEmail: ordEmail,
          location: loc,
          storeId: st.slug || st.id,
          storeName: st.name,
          storeEmail: st.email,
          storeMobile: st.mobile,
          productRating: null,
          storeRating: null,
          rated: false,
          title: '',
          comment: '',
          createdAt: String(o.updatedAt || o.createdAt || ''),
        });
      }
    }

    // Sort newest first
    rows.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    // Summary KPIs across ALL rows (pre-filter)
    const ratedRows = rows.filter((r) => r.rated);
    const positiveProductCount = ratedRows.filter((r) => (r.productRating ?? 0) >= 4).length;
    const neutralProductCount = ratedRows.filter((r) => (r.productRating ?? 0) === 3).length;
    const negativeProductCount = ratedRows.filter((r) => (r.productRating ?? 0) <= 2).length;
    const positiveStoreCount = ratedRows.filter((r) => (r.storeRating ?? 0) >= 4).length;
    const neutralStoreCount = ratedRows.filter((r) => (r.storeRating ?? 0) === 3).length;
    const negativeStoreCount = ratedRows.filter((r) => (r.storeRating ?? 0) <= 2).length;
    const pendingCount = ratedRows.filter((r) => reviewStatusById.get(r.rowId) === 'PENDING').length;
    const unratedCount = rows.filter((r) => !r.rated).length;
    const avgProductRating = ratedRows.length
      ? Math.round((ratedRows.reduce((s, r) => s + (r.productRating || 0), 0) / ratedRows.length) * 100) / 100
      : 0;
    const avgStoreRating = ratedRows.length
      ? Math.round((ratedRows.reduce((s, r) => s + (r.storeRating || 0), 0) / ratedRows.length) * 100) / 100
      : 0;
    const recentRow = ratedRows[0] || null;

    // Apply selection/filter/search
    let filtered = rows;
    if (selectedIds && selectedIds.size > 0) {
      filtered = filtered.filter((r) => selectedIds.has(r.rowId));
    }
    if (filter === 'rated') filtered = filtered.filter((r) => r.rated);
    else if (filter === 'unrated') filtered = filtered.filter((r) => !r.rated);
    else if (filter === 'pending') filtered = filtered.filter((r) => r.rated && reviewStatusById.get(r.rowId) === 'PENDING');
    else if (filter === 'pos_product') filtered = filtered.filter((r) => r.rated && (r.productRating ?? 0) >= 4);
    else if (filter === 'neu_product') filtered = filtered.filter((r) => r.rated && (r.productRating ?? 0) === 3);
    else if (filter === 'neg_product') filtered = filtered.filter((r) => r.rated && (r.productRating ?? 0) <= 2);
    else if (filter === 'pos_store') filtered = filtered.filter((r) => r.rated && (r.storeRating ?? 0) >= 4);
    else if (filter === 'neu_store') filtered = filtered.filter((r) => r.rated && (r.storeRating ?? 0) === 3);
    else if (filter === 'neg_store') filtered = filtered.filter((r) => r.rated && (r.storeRating ?? 0) <= 2);
    if (search) {
      filtered = filtered.filter((r) =>
        [r.productTitle, r.userName, r.userEmail, r.userMobile, r.location, r.storeId, r.storeName, r.storeEmail, r.orderNumber]
          .join(' ')
          .toLowerCase()
          .includes(search)
      );
    }

    if (format === 'csv') {
      const headers = [
        'Product', 'User Name', 'Mobile', 'Email', 'Location',
        'Store ID', 'Store Name', 'Store Email', 'Store Mobile',
        'Product Rating', 'Store Rating', 'Status', 'Order #', 'Date',
      ];
      const csvRows = filtered.map((r) => [
        r.productTitle, r.userName, r.userMobile, r.userEmail, r.location,
        r.storeId, r.storeName, r.storeEmail, r.storeMobile,
        r.productRating ?? 'Not Rated', r.storeRating ?? 'Not Rated',
        r.rated ? 'Rated' : 'Not Rated', r.orderNumber, r.createdAt,
      ]);
      const csv = [headers, ...csvRows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="user-ratings-report${selectedIds ? '-selected' : ''}.csv"`,
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        summary: {
          totalRows: rows.length,
          ratedCount: ratedRows.length,
          unratedCount,
          positiveProductCount,
          neutralProductCount,
          negativeProductCount,
          positiveStoreCount,
          neutralStoreCount,
          negativeStoreCount,
          pendingCount,
          avgProductRating,
          avgStoreRating,
          recentRating: recentRow
            ? {
                productTitle: recentRow.productTitle,
                orderNumber: recentRow.orderNumber,
                userName: recentRow.userName,
                storeName: recentRow.storeName,
                productRating: recentRow.productRating,
                storeRating: recentRow.storeRating,
                createdAt: recentRow.createdAt,
              }
            : null,
        },
        rows: filtered,
        totalReviewsCount: allReviews.length,
        activeFilter: filter,
        activeSearch: search,
        supabaseConnected: isSupabaseConfigured(),
        lastSyncedAt: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: any) {
    console.error('[GET /api/admin/ratings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load user ratings' },
      { status: 500 }
    );
  }
}
