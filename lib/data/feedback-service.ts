import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { ordersService, OrderData } from './orders';
import { settingsService } from './settings';
import { normalizeTenantStoreId } from '../security/tenant';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { safeSupabaseUpsert } from '../geo/persist-location';
import { emitRealtimeEvent, registerRealtimeCacheInvalidator } from '../realtime/event-bus';
import { syncAppStateRecordSilently } from '../storage/supabase-settings-sync';
import { resolveRuntimeDataFile, atomicWriteJsonFile } from './runtime-paths';

export type ReminderChannel = 'NOTIFICATION' | 'EMAIL' | 'MOBILE';
export type ReviewStatus = 'PUBLISHED' | 'PENDING' | 'FLAGGED';

export interface FeedbackReview {
  id: string;
  storeId: string;
  productId?: string;
  productTitle: string;
  orderNumber?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  customerLocation?: string;
  rating: number;
  productRating?: number;
  storeRating?: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  status: ReviewStatus;
  sellerReply?: string;
  repliedAt?: string;
  bonusPointsAwarded: number;
  bonusRupeesCredited?: number;
  pointsPerRupeeUsed?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewReminderLog {
  id: string;
  storeId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  orderNumber?: string;
  productTitle: string;
  channels: ReminderChannel[];
  message: string;
  status: 'SENT' | 'DELIVERED' | 'COMPLETED';
  sentAt: string;
}

export interface FeedbackAutomationSettings {
  autoRemindOnDelivery: boolean;
  reminderDelayHours: number;
  channelsEnabled: {
    notification: boolean;
    email: boolean;
    mobile: boolean;
  };
  bonusPointsPerReview: number;
  verifiedBonusPoints: number;
  pointsPerRupee: number;
  minRedeemPoints: number;
  maxRedeemRupeesPerOrder: number;
  autoApproveMinRating: number;
}

export interface CustomerBonusLedgerEntry {
  customerEmail: string;
  customerName: string;
  totalPoints: number;
  totalRupees?: number;
  reviewsCount: number;
  lastAwardedAt: string;
}

export function convertPointsToRupees(points: number, pointsPerRupee = 10): number {
  const safePts = Math.max(0, Number(points) || 0);
  const safeRate = Math.max(0.01, Number(pointsPerRupee) || 10);
  return Math.round((safePts / safeRate) * 100) / 100;
}

export interface StoreFeedbackState {
  storeId: string;
  reviews: FeedbackReview[];
  reminders: ReviewReminderLog[];
  customerPoints: Record<string, CustomerBonusLedgerEntry>;
  settings: FeedbackAutomationSettings;
  updatedAt: string;
}

export interface FeedbackDashboardResponse {
  storeId: string;
  storeName: string;
  kpis: {
    totalReviews: number;
    avgRating: number;
    avgProductRating: number;
    avgStoreRating: number;
    positiveProductCount: number;
    negativeProductCount: number;
    positiveStoreCount: number;
    negativeStoreCount: number;
    unratedDeliveredCount: number;
    fiveStarPercent: number;
    verifiedCount: number;
    totalBonusPointsIssued: number;
    totalBonusRupeesIssued: number;
    remindersSentCount: number;
    responseRatePercent: number;
    distribution: Record<1 | 2 | 3 | 4 | 5, number>;
    productDistribution: Record<1 | 2 | 3 | 4 | 5, number>;
    storeDistribution: Record<1 | 2 | 3 | 4 | 5, number>;
  };
  unratedDelivered?: Array<{
    orderNumber: string;
    productId: string;
    productTitle: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    customerLocation: string;
    deliveredAt: string;
  }>;
  reviews: FeedbackReview[];
  reminders: ReviewReminderLog[];
  customerPoints: CustomerBonusLedgerEntry[];
  settings: FeedbackAutomationSettings;
  lastSyncedAt: string;
}

const FEEDBACK_FILE = resolveRuntimeDataFile('seller-feedback.json');
const FEEDBACK_MEM_KEY = '__sellerhubFeedbackMemory';

function getFeedbackMem(): Record<string, StoreFeedbackState> | null {
  const g = globalThis as unknown as Record<string, Record<string, StoreFeedbackState> | undefined>;
  return g[FEEDBACK_MEM_KEY] || null;
}

function setFeedbackMem(map: Record<string, StoreFeedbackState>): void {
  const g = globalThis as unknown as Record<string, Record<string, StoreFeedbackState> | undefined>;
  g[FEEDBACK_MEM_KEY] = map;
}

function readAllFeedback(): Record<string, StoreFeedbackState> {
  const mem = getFeedbackMem();
  if (mem && Object.keys(mem).length > 0) return mem;
  try {
    if (!fs.existsSync(FEEDBACK_FILE)) return mem || {};
    const raw = fs.readFileSync(FEEDBACK_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    const out = parsed && typeof parsed === 'object' ? (parsed as Record<string, StoreFeedbackState>) : {};
    setFeedbackMem(out);
    return out;
  } catch {
    return mem || {};
  }
}

function writeAllFeedback(map: Record<string, StoreFeedbackState>): void {
  setFeedbackMem(map);
  try {
    atomicWriteJsonFile(FEEDBACK_FILE, map);
  } catch {}
}

function getOrCreateFeedbackState(rawStoreId: string): StoreFeedbackState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllFeedback();
  if (all[storeId]) {
    return all[storeId];
  }

  const now = new Date().toISOString();
  const initial: StoreFeedbackState = {
    storeId,
    reviews: [],
    reminders: [],
    customerPoints: {},
    settings: {
      autoRemindOnDelivery: true,
      reminderDelayHours: 24,
      channelsEnabled: {
        notification: true,
        email: true,
        mobile: true,
      },
      bonusPointsPerReview: 50,
      verifiedBonusPoints: 25,
      pointsPerRupee: 10,
      minRedeemPoints: 50,
      maxRedeemRupeesPerOrder: 500,
      autoApproveMinRating: 4,
    },
    updatedAt: now,
  };

  all[storeId] = initial;
  writeAllFeedback(all);
  return initial;
}

function saveFeedbackState(state: StoreFeedbackState): void {
  const all = readAllFeedback();
  state.updatedAt = new Date().toISOString();
  all[state.storeId] = state;
  writeAllFeedback(all);
  if (!process.env.VITEST) {
    void syncAppStateRecordSilently('customer_feedback', state.storeId, state).catch(() => undefined);
  }
  emitRealtimeEvent({ table: 'customer_reviews', eventType: 'UPDATE', storeId: state.storeId, recordId: state.storeId });
}

let lastFeedbackHydrateAt = 0;

registerRealtimeCacheInvalidator(() => {
  lastFeedbackHydrateAt = 0;
});

async function resolveSupabaseStoreIdForReview(rawStoreId: string): Promise<string | null> {
  if (!isSupabaseConfigured() || !supabaseAdmin) return null;
  const clean = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const candidates = Array.from(
    new Set([clean, rawStoreId, clean === 'artisancrafts' ? 'store_artisan_01' : ''].filter(Boolean))
  );
  try {
    const { data } = await supabaseAdmin
      .from('stores')
      .select('id, slug')
      .limit(200);
    if (Array.isArray(data) && data.length > 0) {
      for (const c of candidates) {
        const lower = c.toLowerCase();
        const found = data.find(
          (s: any) =>
            String(s.id || '').toLowerCase() === lower ||
            String(s.slug || '').toLowerCase() === lower
        );
        if (found?.id) return String(found.id);
      }
    }
  } catch {}
  return clean === 'artisancrafts' ? 'store_artisan_01' : clean;
}

function mergeFeedbackStates(local: StoreFeedbackState | undefined, cloud: StoreFeedbackState): StoreFeedbackState {
  if (!local) return cloud;
  const byReviewId = new Map<string, FeedbackReview>();
  for (const r of [...(local.reviews || []), ...(cloud.reviews || [])]) {
    if (!r?.id) continue;
    const prev = byReviewId.get(r.id);
    if (!prev) {
      byReviewId.set(r.id, r);
    } else {
      const prevTs = new Date(prev.updatedAt || prev.createdAt || 0).getTime();
      const nextTs = new Date(r.updatedAt || r.createdAt || 0).getTime();
      byReviewId.set(r.id, nextTs >= prevTs ? { ...prev, ...r } : { ...r, ...prev });
    }
  }
  const mergedReviews = Array.from(byReviewId.values()).sort(
    (a, b) => (new Date(b.createdAt || 0).getTime() || 0) - (new Date(a.createdAt || 0).getTime() || 0)
  );
  const byRemId = new Map<string, ReviewReminderLog>();
  for (const rem of [...(local.reminders || []), ...(cloud.reminders || [])]) {
    if (rem?.id) byRemId.set(rem.id, rem);
  }
  const cloudTs = new Date(cloud.updatedAt || 0).getTime();
  const localTs = new Date(local.updatedAt || 0).getTime();
  const newer = cloudTs >= localTs ? cloud : local;
  return {
    ...newer,
    storeId: cloud.storeId || local.storeId,
    reviews: mergedReviews,
    reminders: Array.from(byRemId.values()).sort(
      (a, b) => (new Date(b.sentAt || 0).getTime() || 0) - (new Date(a.sentAt || 0).getTime() || 0)
    ),
    customerPoints: { ...(local.customerPoints || {}), ...(cloud.customerPoints || {}) },
    settings: newer.settings || local.settings || cloud.settings,
    updatedAt: new Date(Math.max(cloudTs || 0, localTs || 0) || Date.now()).toISOString(),
  };
}

export async function syncReviewRowToSupabase(storeId: string, review: FeedbackReview): Promise<boolean> {
  if (process.env.VITEST || !isSupabaseConfigured() || !supabaseAdmin) return false;
  try {
    const sbStoreId = (await resolveSupabaseStoreIdForReview(storeId)) || storeId;
    const baseRow = {
      id: review.id,
      store_id: sbStoreId,
      product_id: review.productId || null,
      order_id: null,
      customer_name: review.customerName,
      customer_email: review.customerEmail,
      overall_rating: review.rating,
      product_quality: review.productRating ?? review.rating,
      delivery_time: review.storeRating ?? review.rating,
      value_for_money: review.productRating ?? review.rating,
      customer_support: review.storeRating ?? review.rating,
      title: review.title,
      comment: review.comment,
      verified_purchase: review.verifiedPurchase,
      status: review.status === 'PUBLISHED' ? 'APPROVED' : review.status === 'FLAGGED' ? 'FLAGGED' : 'PENDING',
      created_at: review.createdAt,
    };
    const extendedRow = {
      ...baseRow,
      product_rating: review.productRating ?? review.rating,
      store_rating: review.storeRating ?? review.rating,
      customer_phone: review.customerPhone || null,
      customer_location: review.customerLocation || null,
      order_number: review.orderNumber || null,
      seller_reply: review.sellerReply || null,
      replied_at: review.repliedAt || null,
      bonus_points_awarded: review.bonusPointsAwarded ?? 0,
      bonus_rupees_credited: review.bonusRupeesCredited ?? 0,
      points_per_rupee_used: review.pointsPerRupeeUsed ?? 10,
      updated_at: review.updatedAt || new Date().toISOString(),
    };
    const okExt = await safeSupabaseUpsert('customer_reviews', extendedRow, 'id');
    if (okExt) return true;
    const okMid = await safeSupabaseUpsert(
      'customer_reviews',
      {
        ...baseRow,
        product_rating: review.productRating ?? review.rating,
        store_rating: review.storeRating ?? review.rating,
        customer_phone: review.customerPhone || null,
        customer_location: review.customerLocation || null,
        order_number: review.orderNumber || null,
        bonus_points_awarded: review.bonusPointsAwarded ?? 0,
      },
      'id'
    );
    if (okMid) return true;
    return await safeSupabaseUpsert('customer_reviews', baseRow, 'id');
  } catch {
    return false;
  }
}

export async function flushFeedbackStateToSupabase(rawStoreId: string, review?: FeedbackReview): Promise<void> {
  if (process.env.VITEST || !isSupabaseConfigured() || !supabaseAdmin) return;
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateFeedbackState(storeId);
  await Promise.allSettled([
    syncAppStateRecordSilently('customer_feedback', storeId, state),
    review ? syncReviewRowToSupabase(storeId, review) : Promise.resolve(false),
  ]);
}

export async function hydrateFeedbackFromSupabase(targetStoreId?: string, force = false): Promise<FeedbackReview[]> {
  if (process.env.VITEST || !isSupabaseConfigured() || !supabaseAdmin) return listAllFeedbackReviews();
  const now = Date.now();
  if (!force && !targetStoreId && now - lastFeedbackHydrateAt < 10_000) return listAllFeedbackReviews();
  try {
    const cleanTarget = targetStoreId ? normalizeTenantStoreId(targetStoreId, 'artisancrafts') : '';
    let stateQuery = supabaseAdmin
      .from('sync_app_state')
      .select('scope_key, payload, updated_at')
      .eq('namespace', 'customer_feedback');
    if (cleanTarget) stateQuery = stateQuery.eq('scope_key', cleanTarget);

    let reviewsQuery = supabaseAdmin
      .from('customer_reviews')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);
    if (cleanTarget) {
      const sbTarget = (await resolveSupabaseStoreIdForReview(cleanTarget)) || cleanTarget;
      reviewsQuery = reviewsQuery.in(
        'store_id',
        Array.from(new Set([cleanTarget, sbTarget, cleanTarget === 'artisancrafts' ? 'store_artisan_01' : ''].filter(Boolean)))
      );
    }

    const withTimeout = <T,>(p: PromiseLike<T>, ms = 6000) =>
      Promise.race([
        Promise.resolve(p).catch(() => ({ data: null, error: null } as any)),
        new Promise<any>((r) => setTimeout(() => r({ data: null, error: null }), ms)),
      ]);

    const [stateRes, revRes, storesRes] = await Promise.all([
      withTimeout(stateQuery, 6000),
      withTimeout(reviewsQuery, 6000),
      withTimeout(supabaseAdmin.from('stores').select('id, slug'), 4000),
    ]);

    const slugByStoreId = new Map<string, string>();
    if (Array.isArray(storesRes?.data)) {
      for (const s of storesRes.data as any[]) {
        if (s.id) slugByStoreId.set(String(s.id).toLowerCase(), normalizeTenantStoreId(String(s.slug || s.id), 'artisancrafts'));
        if (s.slug) slugByStoreId.set(String(s.slug).toLowerCase(), normalizeTenantStoreId(String(s.slug), 'artisancrafts'));
      }
    }

    const all = readAllFeedback();
    let changed = false;

    // 1. Merge sync_app_state blobs (union-merge reviews by id so multi-worker writes never clobber)
    if (!stateRes?.error && Array.isArray(stateRes?.data) && stateRes.data.length > 0) {
      for (const row of stateRes.data as Array<{ scope_key: string; payload: any; updated_at?: string }>) {
        const sid = normalizeTenantStoreId(String(row.scope_key || '').trim(), 'artisancrafts');
        const cloud = row.payload as StoreFeedbackState | undefined;
        if (!sid || !cloud || !Array.isArray(cloud.reviews)) continue;
        const prev = all[sid];
        const merged = mergeFeedbackStates(prev, { ...cloud, storeId: sid });
        const prevJson = prev ? JSON.stringify(prev.reviews.map((r) => [r.id, r.updatedAt, r.status, r.sellerReply])) : '';
        const nextJson = JSON.stringify(merged.reviews.map((r) => [r.id, r.updatedAt, r.status, r.sellerReply]));
        if (!prev || prevJson !== nextJson || (cloud.updatedAt && cloud.updatedAt !== prev.updatedAt)) {
          all[sid] = merged;
          changed = true;
        }
      }
    }

    // 2. Also merge rows directly from public.customer_reviews (single source of truth for Supabase Realtime inserts/updates)
    if (!revRes?.error && Array.isArray(revRes?.data) && revRes.data.length > 0) {
      for (const row of revRes.data as any[]) {
        if (!row?.id) continue;
        const rawSid = String(row.store_id || 'artisancrafts').trim();
        const sid = slugByStoreId.get(rawSid.toLowerCase()) || normalizeTenantStoreId(rawSid, 'artisancrafts');
        if (!all[sid]) {
          all[sid] = {
            storeId: sid,
            reviews: [],
            reminders: [],
            customerPoints: {},
            settings: {
              autoRemindOnDelivery: true,
              reminderDelayHours: 24,
              channelsEnabled: { notification: true, email: true, mobile: true },
              bonusPointsPerReview: 50,
              verifiedBonusPoints: 25,
              pointsPerRupee: 10,
              minRedeemPoints: 50,
              maxRedeemRupeesPerOrder: 500,
              autoApproveMinRating: 4,
            },
            updatedAt: String(row.updated_at || row.created_at || new Date().toISOString()),
          };
          changed = true;
        }
        const st = all[sid];
        const rawStatus = String(row.status || 'APPROVED').toUpperCase();
        const mappedStatus: ReviewStatus =
          rawStatus === 'APPROVED' || rawStatus === 'PUBLISHED'
            ? 'PUBLISHED'
            : rawStatus === 'FLAGGED'
              ? 'FLAGGED'
              : 'PENDING';
        const pRating = Math.min(5, Math.max(1, Math.round(Number(row.product_rating ?? row.product_quality ?? row.overall_rating ?? 5))));
        const sRating = Math.min(5, Math.max(1, Math.round(Number(row.store_rating ?? row.overall_rating ?? row.delivery_time ?? pRating))));
        const oRating = Math.min(5, Math.max(1, Math.round(Number(row.overall_rating ?? ((pRating + sRating) / 2)))));
        const mapped: FeedbackReview = {
          id: String(row.id),
          storeId: sid,
          productId: row.product_id ? String(row.product_id) : undefined,
          productTitle: String(row.product_title || row.title || 'Store Product'),
          orderNumber: row.order_number ? String(row.order_number) : row.order_id ? String(row.order_id) : undefined,
          customerName: String(row.customer_name || 'Customer'),
          customerEmail: String(row.customer_email || '').toLowerCase(),
          customerPhone: row.customer_phone ? String(row.customer_phone) : undefined,
          customerLocation: row.customer_location ? String(row.customer_location) : undefined,
          rating: oRating,
          productRating: pRating,
          storeRating: sRating,
          title: String(row.title || `${pRating}-Star Product Feedback`),
          comment: String(row.comment || ''),
          verifiedPurchase: row.verified_purchase !== false,
          status: mappedStatus,
          sellerReply: row.seller_reply ? String(row.seller_reply) : undefined,
          repliedAt: row.replied_at ? String(row.replied_at) : undefined,
          bonusPointsAwarded: Number(row.bonus_points_awarded || 0),
          bonusRupeesCredited: row.bonus_rupees_credited !== undefined && row.bonus_rupees_credited !== null ? Number(row.bonus_rupees_credited) : undefined,
          pointsPerRupeeUsed: row.points_per_rupee_used !== undefined && row.points_per_rupee_used !== null ? Number(row.points_per_rupee_used) : undefined,
          createdAt: String(row.created_at || new Date().toISOString()),
          updatedAt: String(row.updated_at || row.created_at || new Date().toISOString()),
        };
        const existingIdx = st.reviews.findIndex((r) => r.id === mapped.id);
        if (existingIdx < 0) {
          st.reviews.unshift(mapped);
          changed = true;
        } else {
          const prev = st.reviews[existingIdx];
          const prevTs = new Date(prev.updatedAt || prev.createdAt || 0).getTime();
          const nextTs = new Date(mapped.updatedAt || mapped.createdAt || 0).getTime();
          if (nextTs > prevTs) {
            st.reviews[existingIdx] = {
              ...prev,
              ...mapped,
              productTitle: prev.productTitle && prev.productTitle !== 'Store Product' ? prev.productTitle : mapped.productTitle,
            };
            changed = true;
          }
        }
      }
    }

    if (changed) writeAllFeedback(all);
    if (!targetStoreId) lastFeedbackHydrateAt = now;
  } catch {}
  return listAllFeedbackReviews();
}

function getEffectiveProductRating(r: FeedbackReview): number {
  return Math.min(5, Math.max(1, Math.round(Number(r.productRating ?? r.rating ?? 5))));
}

function getEffectiveStoreRating(r: FeedbackReview): number {
  return Math.min(5, Math.max(1, Math.round(Number(r.storeRating ?? r.rating ?? 5))));
}

export async function getStoreFeedbackDashboard(
  rawStoreId: string,
  filters?: {
    rating?: number;
    status?: string;
    search?: string;
  }
): Promise<FeedbackDashboardResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  await hydrateFeedbackFromSupabase(storeId);
  const state = getOrCreateFeedbackState(storeId);
  const [settings, orders] = await Promise.all([
    settingsService.get(undefined, storeId).catch(() => null),
    ordersService.list({ storeId }).catch(() => [] as OrderData[]),
  ]);
  const storeName =
    settings?.storeName ||
    storeId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const allReviews = [...state.reviews].sort(
    (a, b) => (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0)
  );

  const dist: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const prodDist: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const storeDist: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let ratingSum = 0;
  let prodSum = 0;
  let storeSum = 0;
  let posProd = 0;
  let negProd = 0;
  let posStore = 0;
  let negStore = 0;
  let verifiedCount = 0;
  let repliedCount = 0;
  let totalBonusPointsIssued = 0;

  const reviewedKeys = new Set<string>();
  for (const r of allReviews) {
    const pStar = getEffectiveProductRating(r) as 1 | 2 | 3 | 4 | 5;
    const sStar = getEffectiveStoreRating(r) as 1 | 2 | 3 | 4 | 5;
    const avgStar = Math.min(5, Math.max(1, Math.round(Number(r.rating ?? ((pStar + sStar) / 2))))) as 1 | 2 | 3 | 4 | 5;
    dist[avgStar] += 1;
    prodDist[pStar] += 1;
    storeDist[sStar] += 1;
    ratingSum += avgStar;
    prodSum += pStar;
    storeSum += sStar;
    if (pStar >= 4) posProd += 1;
    if (pStar <= 2) negProd += 1;
    if (sStar >= 4) posStore += 1;
    if (sStar <= 2) negStore += 1;
    if (r.verifiedPurchase) verifiedCount += 1;
    if (r.sellerReply) repliedCount += 1;
    totalBonusPointsIssued += Number(r.bonusPointsAwarded || 0);
    if (r.orderNumber) {
      reviewedKeys.add(`${r.orderNumber}|${r.productId || ''}`.toLowerCase());
      reviewedKeys.add(`${r.orderNumber}|*`.toLowerCase());
    }
  }

  // Delivered order items awaiting buyer rating
  const unratedDelivered: NonNullable<FeedbackDashboardResponse['unratedDelivered']> = [];
  for (const o of orders as any[]) {
    const st = `${o.fulfillmentStatus || ''} ${o.status || ''}`.toLowerCase();
    if (!/delivered/.test(st) || /out_for|out for/.test(st)) continue;
    const ordNo = String(o.orderNumber || o.id || '');
    const addr = typeof o.shippingAddress === 'object' && o.shippingAddress ? o.shippingAddress : {};
    const loc = [addr.city, addr.state].filter(Boolean).join(', ');
    const items = Array.isArray(o.items) && o.items.length > 0 ? o.items : [{ productId: '', name: 'Order Item' }];
    for (const it of items) {
      const pid = String(it.productId || it.id || '');
      if (reviewedKeys.has(`${ordNo}|${pid}`.toLowerCase())) continue;
      unratedDelivered.push({
        orderNumber: ordNo,
        productId: pid,
        productTitle: String(it.name || it.title || it.product?.name || 'Order Item'),
        customerName: String(o.customerName || 'Customer'),
        customerEmail: String(o.email || ''),
        customerPhone: String(o.phone || ''),
        customerLocation: loc,
        deliveredAt: String(o.updatedAt || o.createdAt || ''),
      });
    }
  }

  const totalReviews = allReviews.length;
  const avgRating = totalReviews > 0 ? Math.round((ratingSum / totalReviews) * 100) / 100 : 0;
  const avgProductRating = totalReviews > 0 ? Math.round((prodSum / totalReviews) * 100) / 100 : 0;
  const avgStoreRating = totalReviews > 0 ? Math.round((storeSum / totalReviews) * 100) / 100 : 0;
  const fiveStarPercent =
    totalReviews > 0 ? Math.round((prodDist[5] / totalReviews) * 1000) / 10 : 0;
  const responseRatePercent =
    totalReviews > 0 ? Math.round((repliedCount / totalReviews) * 1000) / 10 : 100;

  let filtered = allReviews.map((r) => ({
    ...r,
    productRating: getEffectiveProductRating(r),
    storeRating: getEffectiveStoreRating(r),
  }));
  if (filters?.rating && filters.rating >= 1 && filters.rating <= 5) {
    filtered = filtered.filter((r) => Math.round(r.productRating || r.rating) === filters.rating);
  }
  if (filters?.status && filters.status !== 'ALL') {
    const st = filters.status.toUpperCase();
    filtered = filtered.filter((r) => r.status === st);
  }
  if (filters?.search) {
    const q = filters.search.toLowerCase().trim();
    filtered = filtered.filter(
      (r) =>
        r.customerName.toLowerCase().includes(q) ||
        r.customerEmail.toLowerCase().includes(q) ||
        r.productTitle.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        (r.orderNumber || '').toLowerCase().includes(q)
    );
  }

  const customerPoints = Object.values(state.customerPoints)
    .map((entry) => ({
      ...entry,
      totalRupees:
        entry.totalRupees !== undefined
          ? entry.totalRupees
          : convertPointsToRupees(entry.totalPoints, state.settings.pointsPerRupee || 10),
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints);

  const normalizedSettings: FeedbackAutomationSettings = {
    ...state.settings,
    pointsPerRupee: Math.max(0.01, Number(state.settings.pointsPerRupee || 10)),
    minRedeemPoints: Math.max(0, Number(state.settings.minRedeemPoints ?? 50)),
    maxRedeemRupeesPerOrder: Math.max(0, Number(state.settings.maxRedeemRupeesPerOrder ?? 500)),
  };
  const totalBonusRupeesIssued = Math.round(
    allReviews.reduce(
      (sum, r) =>
        sum +
        (r.bonusRupeesCredited !== undefined
          ? Number(r.bonusRupeesCredited || 0)
          : convertPointsToRupees(r.bonusPointsAwarded, normalizedSettings.pointsPerRupee)),
      0
    ) * 100
  ) / 100;

  return {
    storeId,
    storeName,
    kpis: {
      totalReviews,
      avgRating,
      avgProductRating,
      avgStoreRating,
      positiveProductCount: posProd,
      negativeProductCount: negProd,
      positiveStoreCount: posStore,
      negativeStoreCount: negStore,
      unratedDeliveredCount: unratedDelivered.length,
      fiveStarPercent,
      verifiedCount,
      totalBonusPointsIssued,
      totalBonusRupeesIssued,
      remindersSentCount: state.reminders.length,
      responseRatePercent,
      distribution: dist,
      productDistribution: prodDist,
      storeDistribution: storeDist,
    },
    reviews: filtered,
    unratedDelivered: unratedDelivered.slice(0, 100),
    reminders: state.reminders.slice(0, 50),
    customerPoints,
    settings: normalizedSettings,
    lastSyncedAt: new Date().toISOString(),
  };
}

export function submitCustomerFeedback(
  rawStoreId: string,
  input: {
    productId?: string;
    productTitle: string;
    orderNumber?: string;
    customerName: string;
    customerEmail: string;
    customerPhone?: string;
    customerLocation?: string;
    rating?: number;
    productRating?: number;
    storeRating?: number;
    title?: string;
    comment: string;
    verifiedPurchase?: boolean;
  }
): {
  review: FeedbackReview;
  pointsAwarded: number;
  rupeesCredited: number;
  pointsPerRupee: number;
  totalCustomerPoints: number;
  totalCustomerRupees: number;
} {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateFeedbackState(storeId);

  if (!input.customerName?.trim() || !input.customerEmail?.trim() || !input.comment?.trim()) {
    throw new Error('Customer name, email, and review comment are required.');
  }

  const productRating = Math.min(5, Math.max(1, Math.round(Number(input.productRating ?? input.rating ?? 5))));
  const storeRating = Math.min(5, Math.max(1, Math.round(Number(input.storeRating ?? input.rating ?? productRating))));
  const rating = Math.min(5, Math.max(1, Math.round((productRating + storeRating) / 2)));
  const verifiedPurchase = input.verifiedPurchase !== false;
  const basePts = state.settings.bonusPointsPerReview ?? 50;
  const verifiedBonus = verifiedPurchase ? state.settings.verifiedBonusPoints ?? 25 : 0;
  const pointsAwarded = Math.max(0, Math.round(basePts + verifiedBonus));
  const pointsPerRupee = Math.max(0.01, Number(state.settings.pointsPerRupee || 10));
  const rupeesCredited = convertPointsToRupees(pointsAwarded, pointsPerRupee);

  const now = new Date().toISOString();
  const review: FeedbackReview = {
    id: `rev_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
    storeId,
    productId: input.productId,
    productTitle: (input.productTitle || 'Store Product').trim(),
    orderNumber: input.orderNumber?.trim() || undefined,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim().toLowerCase(),
    customerPhone: input.customerPhone?.trim() || undefined,
    customerLocation: input.customerLocation?.trim() || undefined,
    rating,
    productRating,
    storeRating,
    title: (input.title || `${productRating}-Star Product Feedback`).trim(),
    comment: input.comment.trim(),
    verifiedPurchase,
    status: rating >= (state.settings.autoApproveMinRating || 4) ? 'PUBLISHED' : 'PENDING',
    bonusPointsAwarded: pointsAwarded,
    bonusRupeesCredited: rupeesCredited,
    pointsPerRupeeUsed: pointsPerRupee,
    createdAt: now,
    updatedAt: now,
  };

  state.reviews.unshift(review);

  // Award bonus points & rupee equivalent to customer ledger
  const emailKey = review.customerEmail;
  const existing = state.customerPoints[emailKey];
  if (existing) {
    existing.totalPoints += pointsAwarded;
    existing.totalRupees = Math.round(((existing.totalRupees ?? 0) + rupeesCredited) * 100) / 100;
    existing.reviewsCount += 1;
    existing.lastAwardedAt = now;
  } else {
    state.customerPoints[emailKey] = {
      customerEmail: emailKey,
      customerName: review.customerName,
      totalPoints: pointsAwarded,
      totalRupees: rupeesCredited,
      reviewsCount: 1,
      lastAwardedAt: now,
    };
  }

  // Mark any matching reminder as COMPLETED
  for (const rem of state.reminders) {
    if (
      rem.customerEmail.toLowerCase() === emailKey &&
      (!review.orderNumber || rem.orderNumber === review.orderNumber)
    ) {
      rem.status = 'COMPLETED';
    }
  }

  saveFeedbackState(state);
  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    void syncReviewRowToSupabase(storeId, review).catch(() => undefined);
  }
  return {
    review,
    pointsAwarded,
    rupeesCredited,
    pointsPerRupee,
    totalCustomerPoints: state.customerPoints[emailKey].totalPoints,
    totalCustomerRupees: state.customerPoints[emailKey].totalRupees ?? convertPointsToRupees(state.customerPoints[emailKey].totalPoints, pointsPerRupee),
  };
}

export function listAllFeedbackReviews(): FeedbackReview[] {
  const all = readAllFeedback();
  return Object.values(all)
    .flatMap((s) => s.reviews || [])
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function listBuyerFeedbackReviews(email: string): FeedbackReview[] {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return [];
  return listAllFeedbackReviews().filter((r) => String(r.customerEmail || '').trim().toLowerCase() === target);
}

export function findFeedbackReview(reviewId: string): { storeId: string; review: FeedbackReview } | null {
  const all = readAllFeedback();
  for (const state of Object.values(all)) {
    const review = (state.reviews || []).find((r) => r.id === reviewId);
    if (review) return { storeId: state.storeId, review };
  }
  return null;
}

export function replyToFeedback(
  rawStoreId: string,
  input: { reviewId: string; sellerReply?: string; status?: ReviewStatus }
): FeedbackReview {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateFeedbackState(storeId);
  const rev = state.reviews.find((r) => r.id === input.reviewId);
  if (!rev) throw new Error('Feedback review not found.');

  if (input.sellerReply !== undefined) {
    rev.sellerReply = input.sellerReply.trim();
    rev.repliedAt = new Date().toISOString();
  }
  if (input.status) {
    rev.status = input.status;
  }
  rev.updatedAt = new Date().toISOString();
  saveFeedbackState(state);
  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    void syncReviewRowToSupabase(storeId, rev).catch(() => undefined);
  }
  return rev;
}

export function sendFeedbackReminder(
  rawStoreId: string,
  input: {
    customerName: string;
    customerEmail: string;
    customerPhone?: string;
    orderNumber?: string;
    productTitle?: string;
    channels?: ReminderChannel[];
    customMessage?: string;
  }
): ReviewReminderLog {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateFeedbackState(storeId);

  if (!input.customerName?.trim() || !input.customerEmail?.trim()) {
    throw new Error('Customer name and email are required to send a review reminder.');
  }

  const channels: ReminderChannel[] =
    Array.isArray(input.channels) && input.channels.length > 0
      ? input.channels
      : (['NOTIFICATION', 'EMAIL', 'MOBILE'] as ReminderChannel[]).filter((ch) => {
          if (ch === 'NOTIFICATION') return state.settings.channelsEnabled.notification;
          if (ch === 'EMAIL') return state.settings.channelsEnabled.email;
          return state.settings.channelsEnabled.mobile;
        });

  const bonusTotal =
    (state.settings.bonusPointsPerReview || 50) + (state.settings.verifiedBonusPoints || 25);

  const log: ReviewReminderLog = {
    id: `rem_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
    storeId,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim().toLowerCase(),
    customerPhone: input.customerPhone?.trim() || undefined,
    orderNumber: input.orderNumber?.trim() || undefined,
    productTitle: (input.productTitle || 'Recent Purchase').trim(),
    channels: channels.length > 0 ? channels : ['NOTIFICATION', 'EMAIL'],
    message:
      input.customMessage?.trim() ||
      `Hi ${input.customerName.trim()}, share your rating for ${input.productTitle || 'your order'} and earn ${bonusTotal} Bonus Loyalty Points instantly!`,
    status: 'SENT',
    sentAt: new Date().toISOString(),
  };

  state.reminders.unshift(log);
  saveFeedbackState(state);
  return log;
}

export async function autoRemindDeliveredOrders(rawStoreId: string): Promise<{
  dispatchedCount: number;
  reminders: ReviewReminderLog[];
}> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateFeedbackState(storeId);
  const orders: OrderData[] = await ordersService.list({ storeId }).catch(() => []);

  const reviewedOrders = new Set(
    state.reviews.map((r) => r.orderNumber).filter(Boolean)
  );
  const remindedOrders = new Set(
    state.reminders.map((r) => r.orderNumber).filter(Boolean)
  );

  const dispatched: ReviewReminderLog[] = [];
  for (const order of orders) {
    if (String(order.fulfillmentStatus || '').toLowerCase() !== 'delivered') continue;
    const orderNum = order.orderNumber || order.id;
    if (reviewedOrders.has(orderNum) || remindedOrders.has(orderNum)) continue;
    if (!order.email) continue;

    const firstItem = Array.isArray(order.items) ? (order.items[0] as any) : null;
    const firstTitle =
      firstItem?.productName || firstItem?.title || firstItem?.name || 'Your Delivered Order';

    const log = sendFeedbackReminder(storeId, {
      customerName: order.customerName || 'Valued Buyer',
      customerEmail: order.email,
      customerPhone: order.phone,
      orderNumber: orderNum,
      productTitle: firstTitle,
    });
    dispatched.push(log);
    remindedOrders.add(orderNum);
  }

  return { dispatchedCount: dispatched.length, reminders: dispatched };
}

export function updateFeedbackSettings(
  rawStoreId: string,
  patch: Partial<FeedbackAutomationSettings>
): FeedbackAutomationSettings {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateFeedbackState(storeId);
  state.settings = {
    ...state.settings,
    ...(typeof patch.autoRemindOnDelivery === 'boolean'
      ? { autoRemindOnDelivery: patch.autoRemindOnDelivery }
      : {}),
    ...(typeof patch.reminderDelayHours === 'number' && patch.reminderDelayHours >= 1
      ? { reminderDelayHours: Math.round(patch.reminderDelayHours) }
      : {}),
    ...(patch.channelsEnabled
      ? {
          channelsEnabled: {
            notification: Boolean(patch.channelsEnabled.notification),
            email: Boolean(patch.channelsEnabled.email),
            mobile: Boolean(patch.channelsEnabled.mobile),
          },
        }
      : {}),
    ...(typeof patch.bonusPointsPerReview === 'number' && patch.bonusPointsPerReview >= 0
      ? { bonusPointsPerReview: Math.round(patch.bonusPointsPerReview) }
      : {}),
    ...(typeof patch.verifiedBonusPoints === 'number' && patch.verifiedBonusPoints >= 0
      ? { verifiedBonusPoints: Math.round(patch.verifiedBonusPoints) }
      : {}),
    ...(typeof patch.pointsPerRupee === 'number' && Number.isFinite(patch.pointsPerRupee) && patch.pointsPerRupee > 0
      ? { pointsPerRupee: Math.round(patch.pointsPerRupee * 100) / 100 }
      : {}),
    ...(typeof patch.minRedeemPoints === 'number' && Number.isFinite(patch.minRedeemPoints) && patch.minRedeemPoints >= 0
      ? { minRedeemPoints: Math.round(patch.minRedeemPoints) }
      : {}),
    ...(typeof patch.maxRedeemRupeesPerOrder === 'number' && Number.isFinite(patch.maxRedeemRupeesPerOrder) && patch.maxRedeemRupeesPerOrder >= 0
      ? { maxRedeemRupeesPerOrder: Math.round(patch.maxRedeemRupeesPerOrder * 100) / 100 }
      : {}),
    ...(typeof patch.autoApproveMinRating === 'number'
      ? { autoApproveMinRating: Math.min(5, Math.max(1, Math.round(patch.autoApproveMinRating))) }
      : {}),
  };
  saveFeedbackState(state);
  return state.settings;
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildFeedbackCsv(reviews: FeedbackReview[]): string {
  const headers = [
    'Review ID',
    'Date',
    'Customer Name',
    'Email',
    'Product',
    'Order #',
    'Rating (Stars)',
    'Verified Purchase',
    'Status',
    'Bonus Points Awarded',
    'Title',
    'Comment',
    'Seller Reply',
  ];
  const rows = reviews.map((r) => [
    r.id,
    r.createdAt.slice(0, 19).replace('T', ' '),
    r.customerName,
    r.customerEmail,
    r.productTitle,
    r.orderNumber || '',
    r.rating,
    r.verifiedPurchase ? 'Yes' : 'No',
    r.status,
    r.bonusPointsAwarded,
    r.title,
    r.comment,
    r.sellerReply || '',
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

function xmlEscape(val: unknown): string {
  return String(val ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function buildSheetXml(rows: Array<Array<string | number>>): string {
  const sheetRows = rows
    .map((row, rIdx) => {
      const styleId = rIdx === 0 ? ' s="1"' : '';
      const cells = row
        .map((cell, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          if (typeof cell === 'number' && Number.isFinite(cell)) {
            return `<c r="${ref}"${styleId}><v>${cell}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"${styleId}><is><t>${xmlEscape(cell)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`;
}

export function buildFeedbackExcelBuffer(dashboard: FeedbackDashboardResponse): Buffer {
  const zip = new AdmZip();

  const reviewRows: Array<Array<string | number>> = [
    ['Date', 'Customer', 'Email', 'Product', 'Order #', 'Rating', 'Status', 'Bonus Points', 'Comment', 'Reply'],
    ...dashboard.reviews.map((r) => [
      r.createdAt.slice(0, 19).replace('T', ' '),
      r.customerName,
      r.customerEmail,
      r.productTitle,
      r.orderNumber || '',
      r.rating,
      r.status,
      r.bonusPointsAwarded,
      r.comment,
      r.sellerReply || '',
    ]),
  ];

  const reminderRows: Array<Array<string | number>> = [
    ['Sent At', 'Customer', 'Email', 'Phone', 'Order #', 'Channels', 'Status', 'Message'],
    ...dashboard.reminders.map((rem) => [
      rem.sentAt.slice(0, 19).replace('T', ' '),
      rem.customerName,
      rem.customerEmail,
      rem.customerPhone || '',
      rem.orderNumber || '',
      rem.channels.join(' | '),
      rem.status,
      rem.message,
    ]),
  ];

  zip.addFile(
    '[Content_Types].xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
      'utf-8'
    )
  );
  zip.addFile(
    '_rels/.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
      'utf-8'
    )
  );
  zip.addFile(
    'xl/workbook.xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Customer Reviews" sheetId="1" r:id="rId1"/>
    <sheet name="Reminders &amp; Bonus" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`,
      'utf-8'
    )
  );
  zip.addFile(
    'xl/_rels/workbook.xml.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
      'utf-8'
    )
  );
  zip.addFile(
    'xl/styles.xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
  <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E293B"/></patternFill></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>
</styleSheet>`,
      'utf-8'
    )
  );
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(buildSheetXml(reviewRows), 'utf-8'));
  zip.addFile('xl/worksheets/sheet2.xml', Buffer.from(buildSheetXml(reminderRows), 'utf-8'));
  return zip.toBuffer();
}

function pdfEscape(str: string): string {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function buildFeedbackPdfBuffer(dashboard: FeedbackDashboardResponse): Buffer {
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB CUSTOMER FEEDBACK, RATINGS & BONUS POINTS REPORT', bold: true, size: 12 },
    {
      text: `Store: ${dashboard.storeName} (${dashboard.storeId})   |   Generated: ${dashboard.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    {
      text: `Reviews: ${dashboard.kpis.totalReviews}   |   Avg Rating: ${dashboard.kpis.avgRating}/5   |   Bonus Points: ${dashboard.kpis.totalBonusPointsIssued}   |   Reminders: ${dashboard.kpis.remindersSentCount}`,
      bold: true,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'DATE         CUSTOMER             PRODUCT                  RATING  PTS   STATUS      COMMENT', bold: true, size: 8 },
  ];

  for (const r of dashboard.reviews.slice(0, 38)) {
    const dt = r.createdAt.slice(0, 10).padEnd(12, ' ');
    const cust = r.customerName.slice(0, 19).padEnd(20, ' ');
    const prod = r.productTitle.slice(0, 23).padEnd(24, ' ');
    const rat = `${r.rating}/5`.padEnd(7, ' ');
    const pts = String(r.bonusPointsAwarded).padEnd(5, ' ');
    const st = r.status.slice(0, 10).padEnd(11, ' ');
    const cmt = r.comment.slice(0, 20);
    lines.push({ text: `${dt} ${cust} ${prod} ${rat} ${pts} ${st} ${cmt}`, size: 8 });
  }

  const streamOps: string[] = ['BT'];
  let y = 760;
  for (const line of lines) {
    const font = line.bold ? '/F2' : '/F1';
    const size = line.size || 9;
    streamOps.push(`${font} ${size} Tf`);
    streamOps.push(`1 0 0 1 40 ${y} Tm`);
    streamOps.push(`(${pdfEscape(line.text)}) Tj`);
    y -= size + 5;
    if (y < 40) break;
  }
  streamOps.push('ET');
  const contentStream = streamOps.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'utf-8')} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf-8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf-8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf-8');
}
