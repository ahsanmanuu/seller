import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getTenantStoreAliases, normalizeTenantStoreId } from '../security/tenant';
import { isSupabaseConfigured, supabaseAdmin, uploadStoreMedia } from '../storage/supabase-storage';
import { emitRealtimeEvent } from '../realtime/event-bus';
import { safeSupabaseUpsert } from '../geo/persist-location';

export type TestimonialAuthorType = 'BUYER' | 'SELLER';
export type TestimonialSentiment = 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
export type TestimonialStatus = 'PUBLISHED' | 'PENDING' | 'HIDDEN' | 'REJECTED';

export interface TestimonialRecord {
  id: string;
  storeId: string;
  storeName: string;
  authorType: TestimonialAuthorType;
  authorName: string;
  authorEmail?: string;
  authorPhone?: string;
  authorLocation?: string;
  authorRole?: string;
  authorAvatarUrl?: string;
  productId?: string;
  productTitle?: string;
  orderNumber?: string;
  rating: number;
  sentiment: TestimonialSentiment;
  title?: string;
  statement: string;
  mediaUrls: string[];
  verified: boolean;
  status: TestimonialStatus;
  featuredLanding: boolean;
  featuredStorefront: boolean;
  sellerReply?: string;
  sellerRepliedAt?: string;
  adminNote?: string;
  helpfulCount: number;
  source: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface PublicTestimonialDTO {
  id: string;
  storeId: string;
  storeName: string;
  authorType: TestimonialAuthorType;
  authorName: string;
  authorLocation: string;
  authorRole: string;
  authorAvatarUrl: string;
  productTitle?: string;
  rating: number;
  sentiment: TestimonialSentiment;
  title: string;
  statement: string;
  mediaUrls: string[];
  verified: boolean;
  featuredLanding: boolean;
  featuredStorefront: boolean;
  sellerReply?: string;
  helpfulCount: number;
  createdAt: string;
}

export interface TestimonialSummary {
  total: number;
  buyerCount: number;
  sellerCount: number;
  positiveCount: number;
  neutralCount: number;
  negativeCount: number;
  publishedCount: number;
  pendingCount: number;
  hiddenCount: number;
  rejectedCount: number;
  featuredLandingCount: number;
  featuredStorefrontCount: number;
  verifiedCount: number;
  repliedCount: number;
  avgRating: number;
  fiveStarPercent: number;
  responseRatePercent: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface TestimonialListQuery {
  storeId?: string;
  authorType?: TestimonialAuthorType | 'ALL';
  sentiment?: TestimonialSentiment | 'ALL';
  status?: TestimonialStatus | 'ALL';
  featuredLanding?: boolean;
  featuredStorefront?: boolean;
  minRating?: number;
  search?: string;
  sort?: 'newest' | 'oldest' | 'highest' | 'lowest' | 'featured';
  limit?: number;
}

const LOCAL_FILE = path.resolve(process.cwd(), 'data', 'testimonials.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');
const BUCKET_TESTIMONIALS = 'testimonial-avatars';
const TEST_STORE_PATTERN = /^(fb_iso|fb_rem|fb_exp|test_|vitest|ord_test|support_exp)/i;
const TEST_NAME_PATTERN = /^=CMD/i;

let supabaseTableMissingUntil = 0;

export function classifySentiment(rating: number): TestimonialSentiment {
  const r = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  if (r >= 4) return 'POSITIVE';
  if (r === 3) return 'NEUTRAL';
  return 'NEGATIVE';
}

function clampRating(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 5;
  return Math.max(1, Math.min(5, n));
}

function sanitizeText(value: unknown, maxLen = 1200): string {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizeUrl(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (raw.startsWith('/uploads/') || raw.startsWith('/static/') || raw.startsWith('/api/storage/')) {
    return raw.slice(0, 1000);
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 1000);
    }
  } catch {}
  return '';
}

function readLocalStore(): TestimonialRecord[] {
  try {
    if (!fs.existsSync(LOCAL_FILE)) return [];
    const raw = fs.readFileSync(LOCAL_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalStore(rows: TestimonialRecord[]): void {
  try {
    const dir = path.dirname(LOCAL_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(rows, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[testimonials-service] Failed to write local mirror:', err);
  }
}

function shouldSyncRemote(): boolean {
  if (process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1') return false;
  if (Date.now() < supabaseTableMissingUntil) return false;
  return Boolean(isSupabaseConfigured() && supabaseAdmin);
}

function rowToRecord(r: any): TestimonialRecord {
  const rating = clampRating(r.rating);
  const sentimentRaw = String(r.sentiment || '').toUpperCase();
  const sentiment: TestimonialSentiment =
    sentimentRaw === 'POSITIVE' || sentimentRaw === 'NEUTRAL' || sentimentRaw === 'NEGATIVE'
      ? (sentimentRaw as TestimonialSentiment)
      : classifySentiment(rating);
  const authorType: TestimonialAuthorType = String(r.author_type || r.authorType || 'BUYER').toUpperCase() === 'SELLER' ? 'SELLER' : 'BUYER';
  const statusRaw = String(r.status || 'PUBLISHED').toUpperCase();
  const status: TestimonialStatus = ['PUBLISHED', 'PENDING', 'HIDDEN', 'REJECTED'].includes(statusRaw)
    ? (statusRaw as TestimonialStatus)
    : 'PUBLISHED';
  let mediaUrls: string[] = [];
  if (Array.isArray(r.media_urls)) mediaUrls = r.media_urls.map(sanitizeUrl).filter(Boolean);
  else if (Array.isArray(r.mediaUrls)) mediaUrls = r.mediaUrls.map(sanitizeUrl).filter(Boolean);

  return {
    id: String(r.id),
    storeId: String(r.store_id || r.storeId || 'platform'),
    storeName: String(r.store_name || r.storeName || (authorType === 'SELLER' ? 'SellerHub Merchant' : 'Verified Store')),
    authorType,
    authorName: String(r.author_name || r.authorName || (authorType === 'SELLER' ? 'Seller' : 'Buyer')),
    authorEmail: r.author_email || r.authorEmail || undefined,
    authorPhone: r.author_phone || r.authorPhone || undefined,
    authorLocation: r.author_location || r.authorLocation || '',
    authorRole: r.author_role || r.authorRole || (authorType === 'SELLER' ? 'Store Owner' : 'Verified Buyer'),
    authorAvatarUrl: sanitizeUrl(r.author_avatar_url || r.authorAvatarUrl || r.avatar_url || r.photo_url || ''),
    productId: r.product_id || r.productId || undefined,
    productTitle: r.product_title || r.productTitle || undefined,
    orderNumber: r.order_number || r.orderNumber || undefined,
    rating,
    sentiment,
    title: r.title || '',
    statement: String(r.statement || ''),
    mediaUrls,
    verified: Boolean(r.verified),
    status,
    featuredLanding: Boolean(r.featured_landing ?? r.featuredLanding),
    featuredStorefront: Boolean(r.featured_storefront ?? r.featuredStorefront),
    sellerReply: r.seller_reply || r.sellerReply || undefined,
    sellerRepliedAt: r.seller_replied_at || r.sellerRepliedAt || undefined,
    adminNote: r.admin_note || r.adminNote || undefined,
    helpfulCount: Number(r.helpful_count ?? r.helpfulCount ?? 0) || 0,
    source: String(r.source || 'WEB'),
    createdAt: String(r.created_at || r.createdAt || new Date().toISOString()),
    updatedAt: String(r.updated_at || r.updatedAt || new Date().toISOString()),
    deletedAt: r.deleted_at || r.deletedAt || null,
  };
}

function recordToRow(rec: TestimonialRecord): Record<string, any> {
  return {
    id: rec.id,
    store_id: rec.storeId,
    store_name: rec.storeName,
    author_type: rec.authorType,
    author_name: rec.authorName,
    author_email: rec.authorEmail || null,
    author_phone: rec.authorPhone || null,
    author_location: rec.authorLocation || null,
    author_role: rec.authorRole || null,
    author_avatar_url: rec.authorAvatarUrl || null,
    product_id: rec.productId || null,
    product_title: rec.productTitle || null,
    order_number: rec.orderNumber || null,
    rating: rec.rating,
    sentiment: rec.sentiment,
    title: rec.title || null,
    statement: rec.statement,
    media_urls: rec.mediaUrls || [],
    verified: rec.verified,
    status: rec.status,
    featured_landing: rec.featuredLanding,
    featured_storefront: rec.featuredStorefront,
    seller_reply: rec.sellerReply || null,
    seller_replied_at: rec.sellerRepliedAt || null,
    admin_note: rec.adminNote || null,
    helpful_count: rec.helpfulCount || 0,
    source: rec.source || 'WEB',
    created_at: rec.createdAt,
    updated_at: rec.updatedAt,
    deleted_at: rec.deletedAt || null,
  };
}

function handleSupabaseError(err: any): void {
  const msg = String(err?.message || err || '');
  if (/does not exist|schema cache|42P01|PGRST205/i.test(msg)) {
    supabaseTableMissingUntil = Date.now() + 60_000;
  }
}

async function fetchBridgedCustomerReviews(existingIds: Set<string>): Promise<TestimonialRecord[]> {
  if (!shouldSyncRemote() || !supabaseAdmin) return [];
  try {
    const res = await Promise.race([
      supabaseAdmin
        .from('customer_reviews')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
      new Promise<{ data: null; error: any }>((r) => setTimeout(() => r({ data: null, error: null }), 2500)),
    ]);
    if (res?.error || !Array.isArray(res?.data)) return [];
    const bridged: TestimonialRecord[] = [];
    for (const r of res.data) {
      const statusUpper = String(r.status || 'APPROVED').toUpperCase();
      if (statusUpper !== 'APPROVED' && statusUpper !== 'PUBLISHED') continue;
      const storeId = String(r.store_id || 'artisancrafts');
      const authorName = String(r.customer_name || 'Verified Buyer').trim();
      if (TEST_STORE_PATTERN.test(storeId) || TEST_NAME_PATTERN.test(authorName)) continue;
      const statement = sanitizeText(r.comment || r.title || '', 1500);
      if (statement.length < 8) continue;
      const mappedId = `tst_rev_${r.id}`;
      if (existingIds.has(mappedId) || existingIds.has(String(r.id))) continue;
      const rating = clampRating(r.overall_rating ?? r.rating ?? 5);
      bridged.push({
        id: mappedId,
        storeId,
        storeName: String(r.store_name || storeId || 'Verified Store'),
        authorType: 'BUYER',
        authorName,
        authorEmail: r.customer_email || undefined,
        authorLocation: String(r.customer_location || 'India'),
        authorRole: 'Verified Buyer',
        authorAvatarUrl: sanitizeUrl(r.author_avatar_url || r.avatar_url || r.photo_url || ''),
        productId: r.product_id || undefined,
        productTitle: r.product_title || undefined,
        rating,
        sentiment: classifySentiment(rating),
        title: sanitizeText(r.title || '', 160),
        statement,
        mediaUrls: Array.isArray(r.media_urls) ? r.media_urls.map(sanitizeUrl).filter(Boolean) : [],
        verified: Boolean(r.verified_purchase ?? true),
        status: 'PUBLISHED',
        featuredLanding: rating >= 4,
        featuredStorefront: rating >= 4,
        helpfulCount: 0,
        source: 'CUSTOMER_REVIEWS',
        createdAt: String(r.created_at || new Date().toISOString()),
        updatedAt: String(r.updated_at || r.created_at || new Date().toISOString()),
        deletedAt: null,
      });
    }
    return bridged;
  } catch {
    return [];
  }
}

async function fetchMergedTestimonials(): Promise<TestimonialRecord[]> {
  const byId = new Map<string, TestimonialRecord>();
  for (const local of readLocalStore()) {
    if (local?.id) byId.set(local.id, rowToRecord(local));
  }

  if (shouldSyncRemote() && supabaseAdmin) {
    try {
      const res = await Promise.race([
        supabaseAdmin
          .from('testimonials')
          .select('*')
          .is('deleted_at', null)
          .order('created_at', { ascending: false })
          .limit(500),
        new Promise<{ data: null; error: any }>((r) => setTimeout(() => r({ data: null, error: null }), 3500)),
      ]);
      if (res?.error) {
        handleSupabaseError(res.error);
      } else if (Array.isArray(res?.data)) {
        for (const r of res.data) {
          const rec = rowToRecord(r);
          const existing = byId.get(rec.id);
          if (!existing || new Date(rec.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
            byId.set(rec.id, rec);
          }
        }
        // Keep local mirror silently hydrated with Supabase state
        if (res.data.length > 0) {
          const activeList = Array.from(byId.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          writeLocalStore(activeList);
        }
      }
    } catch (err) {
      handleSupabaseError(err);
    }

    // Bridge real approved buyer reviews from public.customer_reviews if not already mirrored
    const hasBuyerRows = Array.from(byId.values()).some((t) => !t.deletedAt && t.authorType === 'BUYER' && t.status === 'PUBLISHED');
    if (!hasBuyerRows) {
      const bridged = await fetchBridgedCustomerReviews(new Set(byId.keys()));
      for (const b of bridged) {
        byId.set(b.id, b);
      }
    }
  }

  return Array.from(byId.values())
    .filter((t) => !t.deletedAt)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

async function upsertRemote(rec: TestimonialRecord): Promise<void> {
  if (!shouldSyncRemote() || !supabaseAdmin) return;
  try {
    const ok = await safeSupabaseUpsert('testimonials', recordToRow(rec), 'id');
    if (!ok) {
      const { error } = await supabaseAdmin.from('testimonials').upsert(recordToRow(rec), { onConflict: 'id' });
      if (error) handleSupabaseError(error);
    }
  } catch (err) {
    handleSupabaseError(err);
  }
}

function storeMatches(recordStoreId: string, queryStoreId: string): boolean {
  const qNorm = normalizeTenantStoreId(queryStoreId, queryStoreId).toLowerCase();
  const rNorm = normalizeTenantStoreId(recordStoreId, recordStoreId).toLowerCase();
  if (rNorm === qNorm) return true;
  const aliases = new Set(getTenantStoreAliases(queryStoreId).map((a) => a.toLowerCase()));
  aliases.add(qNorm);
  aliases.add(queryStoreId.toLowerCase());
  return aliases.has(recordStoreId.toLowerCase()) || aliases.has(rNorm);
}

export function toPublicTestimonialDTO(rec: TestimonialRecord): PublicTestimonialDTO {
  return {
    id: rec.id,
    storeId: rec.storeId,
    storeName: rec.storeName,
    authorType: rec.authorType,
    authorName: rec.authorName,
    authorLocation: rec.authorLocation || (rec.authorType === 'SELLER' ? 'India' : 'Verified Buyer'),
    authorRole: rec.authorRole || (rec.authorType === 'SELLER' ? 'Merchant Partner' : 'Verified Buyer'),
    authorAvatarUrl: rec.authorAvatarUrl || '',
    productTitle: rec.productTitle,
    rating: rec.rating,
    sentiment: rec.sentiment,
    title: rec.title || '',
    statement: rec.statement,
    mediaUrls: rec.mediaUrls || [],
    verified: rec.verified,
    featuredLanding: rec.featuredLanding,
    featuredStorefront: rec.featuredStorefront,
    sellerReply: rec.sellerReply,
    helpfulCount: rec.helpfulCount,
    createdAt: rec.createdAt,
  };
}

export function computeTestimonialSummary(rows: TestimonialRecord[]): TestimonialSummary {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let buyerCount = 0;
  let sellerCount = 0;
  let positiveCount = 0;
  let neutralCount = 0;
  let negativeCount = 0;
  let publishedCount = 0;
  let pendingCount = 0;
  let hiddenCount = 0;
  let rejectedCount = 0;
  let featuredLandingCount = 0;
  let featuredStorefrontCount = 0;
  let verifiedCount = 0;
  let repliedCount = 0;
  let ratingSum = 0;

  for (const t of rows) {
    if (t.deletedAt) continue;
    const r = clampRating(t.rating) as 1 | 2 | 3 | 4 | 5;
    distribution[r] += 1;
    ratingSum += r;
    if (t.authorType === 'SELLER') sellerCount++;
    else buyerCount++;
    if (t.sentiment === 'POSITIVE') positiveCount++;
    else if (t.sentiment === 'NEGATIVE') negativeCount++;
    else neutralCount++;
    if (t.status === 'PUBLISHED') publishedCount++;
    else if (t.status === 'PENDING') pendingCount++;
    else if (t.status === 'HIDDEN') hiddenCount++;
    else if (t.status === 'REJECTED') rejectedCount++;
    if (t.featuredLanding) featuredLandingCount++;
    if (t.featuredStorefront) featuredStorefrontCount++;
    if (t.verified) verifiedCount++;
    if (t.sellerReply && t.sellerReply.trim()) repliedCount++;
  }

  const total = rows.filter((t) => !t.deletedAt).length;
  return {
    total,
    buyerCount,
    sellerCount,
    positiveCount,
    neutralCount,
    negativeCount,
    publishedCount,
    pendingCount,
    hiddenCount,
    rejectedCount,
    featuredLandingCount,
    featuredStorefrontCount,
    verifiedCount,
    repliedCount,
    avgRating: total > 0 ? Math.round((ratingSum / total) * 10) / 10 : 0,
    fiveStarPercent: total > 0 ? Math.round((distribution[5] / total) * 100) : 0,
    responseRatePercent: buyerCount > 0 ? Math.round((repliedCount / buyerCount) * 100) : 0,
    distribution,
  };
}

export async function listTestimonials(query: TestimonialListQuery = {}): Promise<{
  testimonials: TestimonialRecord[];
  summary: TestimonialSummary;
}> {
  let rows = await fetchMergedTestimonials();

  if (query.storeId && query.storeId !== 'ALL') {
    rows = rows.filter((t) => storeMatches(t.storeId, query.storeId!));
  }

  const summary = computeTestimonialSummary(rows);

  let filtered = rows.slice();
  if (query.authorType && query.authorType !== 'ALL') {
    filtered = filtered.filter((t) => t.authorType === query.authorType);
  }
  if (query.sentiment && query.sentiment !== 'ALL') {
    filtered = filtered.filter((t) => t.sentiment === query.sentiment);
  }
  if (query.status && query.status !== 'ALL') {
    filtered = filtered.filter((t) => t.status === query.status);
  }
  if (typeof query.featuredLanding === 'boolean') {
    filtered = filtered.filter((t) => t.featuredLanding === query.featuredLanding);
  }
  if (typeof query.featuredStorefront === 'boolean') {
    filtered = filtered.filter((t) => t.featuredStorefront === query.featuredStorefront);
  }
  if (typeof query.minRating === 'number' && query.minRating >= 1) {
    filtered = filtered.filter((t) => t.rating >= query.minRating!);
  }
  if (query.search && query.search.trim()) {
    const q = query.search.trim().toLowerCase();
    filtered = filtered.filter((t) =>
      [t.authorName, t.authorEmail, t.authorLocation, t.storeName, t.storeId, t.title, t.statement, t.productTitle]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  switch (query.sort) {
    case 'oldest':
      filtered.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      break;
    case 'highest':
      filtered.sort((a, b) => b.rating - a.rating || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
    case 'lowest':
      filtered.sort((a, b) => a.rating - b.rating || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
    case 'featured':
      filtered.sort(
        (a, b) =>
          Number(b.featuredLanding || b.featuredStorefront) - Number(a.featuredLanding || a.featuredStorefront) ||
          b.rating - a.rating ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      break;
    default:
      filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  if (query.limit && query.limit > 0) {
    filtered = filtered.slice(0, query.limit);
  }

  return { testimonials: filtered, summary };
}

/**
 * Public API serializer enforcing strict visibility rules:
 *  - scope='platform': Top realtime SELLER + BUYER published testimonials for Parent Landing Page
 *  - scope='store': Strictly BUYER-only published testimonials for that tenant storeId
 */
export async function getPublicTestimonials(options: {
  scope: 'platform' | 'store';
  storeId?: string;
  limit?: number;
}): Promise<{
  scope: 'platform' | 'store';
  storeId: string;
  summary: TestimonialSummary;
  testimonials: PublicTestimonialDTO[];
  sellerTestimonials: PublicTestimonialDTO[];
  buyerTestimonials: PublicTestimonialDTO[];
  lastSyncedAt: string;
}> {
  const limit = Math.max(1, Math.min(50, Number(options.limit) || 12));
  const all = await fetchMergedTestimonials();

  if (options.scope === 'store') {
    const cleanStore = normalizeTenantStoreId(options.storeId || 'artisancrafts', 'artisancrafts');
    const buyerRows = all
      .filter((t) => t.authorType === 'BUYER' && t.status === 'PUBLISHED' && storeMatches(t.storeId, cleanStore))
      .sort(
        (a, b) =>
          Number(b.featuredStorefront) - Number(a.featuredStorefront) ||
          b.rating - a.rating ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    const summary = computeTestimonialSummary(buyerRows);
    const buyerDTOs = buyerRows.slice(0, limit).map(toPublicTestimonialDTO);
    return {
      scope: 'store',
      storeId: cleanStore,
      summary,
      testimonials: buyerDTOs,
      sellerTestimonials: [],
      buyerTestimonials: buyerDTOs,
      lastSyncedAt: new Date().toISOString(),
    };
  }

  // Platform scope: top realtime SELLER + BUYER published testimonials (photo-bearing prioritized & interleaved)
  const published = all.filter((t) => t.status === 'PUBLISHED');
  const hasPhoto = (t: TestimonialRecord) => Number(Boolean(t.authorAvatarUrl || (Array.isArray(t.mediaUrls) && t.mediaUrls.length > 0)));
  const sortTop = (a: TestimonialRecord, b: TestimonialRecord) =>
    Number(b.featuredLanding) - Number(a.featuredLanding) ||
    hasPhoto(b) - hasPhoto(a) ||
    Number(b.verified) - Number(a.verified) ||
    b.rating - a.rating ||
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

  const sellers = published.filter((t) => t.authorType === 'SELLER').sort(sortTop);
  const buyers = published.filter((t) => t.authorType === 'BUYER').sort(sortTop);
  const interleaved: TestimonialRecord[] = [];
  const maxPairs = Math.max(sellers.length, buyers.length);
  for (let i = 0; i < maxPairs; i++) {
    if (i < sellers.length) interleaved.push(sellers[i]);
    if (i < buyers.length) interleaved.push(buyers[i]);
  }

  return {
    scope: 'platform',
    storeId: 'platform',
    summary: computeTestimonialSummary(published),
    testimonials: interleaved.slice(0, limit).map(toPublicTestimonialDTO),
    sellerTestimonials: sellers.slice(0, Math.ceil(limit / 2) + 2).map(toPublicTestimonialDTO),
    buyerTestimonials: buyers.slice(0, Math.ceil(limit / 2) + 2).map(toPublicTestimonialDTO),
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function saveTestimonialAvatarFromBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
  storeId = 'platform'
): Promise<string> {
  const safeName = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const cleanStore = normalizeTenantStoreId(storeId || 'platform', 'platform');

  // Upload to Supabase testimonial-avatars bucket when configured
  if (shouldSyncRemote() && supabaseAdmin) {
    try {
      const storagePath = `${cleanStore}/${safeName}`;
      const { error } = await supabaseAdmin.storage.from(BUCKET_TESTIMONIALS).upload(storagePath, buffer, {
        contentType: mimeType || 'image/jpeg',
        upsert: true,
      });
      if (!error) {
        const pub = supabaseAdmin.storage.from(BUCKET_TESTIMONIALS).getPublicUrl(storagePath);
        if (pub?.data?.publicUrl) return pub.data.publicUrl;
      }
    } catch {}
  }

  // Secondary upload via shared store media helper (dual-write local + Supabase Storage)
  try {
    const res = await uploadStoreMedia({
      storeId: cleanStore,
      assetType: 'avatars',
      fileName: safeName,
      fileBuffer: buffer,
      mimeType: mimeType || 'image/jpeg',
    });
    if (res?.success && res?.url) return res.url;
  } catch {}

  // Durable local fallback
  const uploadDir = path.resolve(process.cwd(), 'public', 'uploads', 'testimonials', cleanStore);
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
  fs.writeFileSync(path.join(uploadDir, safeName), buffer);
  return `/uploads/testimonials/${encodeURIComponent(cleanStore)}/${encodeURIComponent(safeName)}`;
}

async function resolveAvatarInput(rawAvatar: unknown, storeId: string): Promise<string> {
  const str = String(rawAvatar ?? '').trim();
  if (!str) return '';
  if (str.startsWith('data:image/')) {
    const m = str.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i);
    if (m) {
      try {
        const buf = Buffer.from(m[2], 'base64');
        if (buf.length > 0 && buf.length <= 2 * 1024 * 1024) {
          const ext = m[1].split('/')[1].replace('jpeg', 'jpg');
          return await saveTestimonialAvatarFromBuffer(buf, `avatar.${ext}`, m[1], storeId);
        }
      } catch {}
    }
    return '';
  }
  return sanitizeUrl(str);
}

export async function syncPublishedStoreTestimonials(rawStoreId: string): Promise<boolean> {
  try {
    const cleanSlug = normalizeTenantStoreId(rawStoreId, '');
    if (!cleanSlug || cleanSlug === 'platform') return false;
    const storeDir = path.join(PUBLISHED_DIR, cleanSlug);
    if (!fs.existsSync(storeDir)) return false;
    const dataDir = path.join(storeDir, 'assets', 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    const snap = await getPublicTestimonials({ scope: 'store', storeId: cleanSlug, limit: 24 });
    // Strict BUYER-only snapshot for published stores
    const payload = {
      storeId: cleanSlug,
      scope: 'store',
      authorTypeAllowed: 'BUYER',
      summary: snap.summary,
      testimonials: snap.buyerTestimonials,
      updatedAt: snap.lastSyncedAt,
    };
    fs.writeFileSync(path.join(dataDir, 'testimonials.json'), JSON.stringify(payload, null, 2), 'utf-8');
    return true;
  } catch {
    return false;
  }
}

export async function createTestimonial(input: {
  storeId?: string;
  storeName?: string;
  authorType: TestimonialAuthorType;
  authorName: string;
  authorEmail?: string;
  authorPhone?: string;
  authorLocation?: string;
  authorRole?: string;
  authorAvatarUrl?: string;
  productId?: string;
  productTitle?: string;
  orderNumber?: string;
  rating: number;
  sentiment?: TestimonialSentiment;
  title?: string;
  statement: string;
  mediaUrls?: string[];
  verified?: boolean;
  status?: TestimonialStatus;
  featuredLanding?: boolean;
  featuredStorefront?: boolean;
  source?: string;
}): Promise<TestimonialRecord> {
  const authorType: TestimonialAuthorType = input.authorType === 'SELLER' ? 'SELLER' : 'BUYER';
  const statement = sanitizeText(input.statement, 1500);
  if (statement.length < 8) {
    throw new Error('Testimonial statement must be at least 8 characters long.');
  }
  const authorName = sanitizeText(input.authorName, 120);
  if (!authorName) {
    throw new Error('Author name is required.');
  }

  const rawStore = String(input.storeId || (authorType === 'SELLER' ? 'platform' : 'artisancrafts')).trim();
  const storeId = rawStore.toLowerCase() === 'platform' ? 'platform' : normalizeTenantStoreId(rawStore, rawStore);
  const rating = clampRating(input.rating);
  const sentiment = input.sentiment || classifySentiment(rating);
  const avatarUrl = await resolveAvatarInput(input.authorAvatarUrl, storeId);
  const now = new Date().toISOString();

  const rec: TestimonialRecord = {
    id: `tst_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    storeId,
    storeName: sanitizeText(input.storeName || (authorType === 'SELLER' ? 'SellerHub Merchant' : storeId), 120),
    authorType,
    authorName,
    authorEmail: sanitizeText(input.authorEmail, 160) || undefined,
    authorPhone: sanitizeText(input.authorPhone, 40) || undefined,
    authorLocation: sanitizeText(input.authorLocation, 120),
    authorRole: sanitizeText(input.authorRole || (authorType === 'SELLER' ? 'Merchant Partner' : 'Verified Buyer'), 80),
    authorAvatarUrl: avatarUrl,
    productId: sanitizeText(input.productId, 100) || undefined,
    productTitle: sanitizeText(input.productTitle, 180) || undefined,
    orderNumber: sanitizeText(input.orderNumber, 80) || undefined,
    rating,
    sentiment,
    title: sanitizeText(input.title, 160),
    statement,
    mediaUrls: Array.isArray(input.mediaUrls) ? input.mediaUrls.map(sanitizeUrl).filter(Boolean).slice(0, 6) : [],
    verified: Boolean(input.verified),
    status: input.status || (rating >= 3 ? 'PUBLISHED' : 'PENDING'),
    featuredLanding: Boolean(input.featuredLanding),
    featuredStorefront: authorType === 'BUYER' ? Boolean(input.featuredStorefront ?? (rating >= 4)) : false,
    helpfulCount: 0,
    source: sanitizeText(input.source || 'WEB', 40),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  const rows = readLocalStore();
  rows.unshift(rec);
  writeLocalStore(rows);
  await upsertRemote(rec);
  if (rec.authorType === 'BUYER' && rec.storeId !== 'platform') {
    await syncPublishedStoreTestimonials(rec.storeId);
  }
  emitRealtimeEvent({ table: 'testimonials', eventType: 'INSERT', storeId: rec.storeId, recordId: rec.id });
  return rec;
}

export async function updateTestimonial(
  id: string,
  patch: Partial<{
    authorName: string;
    authorLocation: string;
    authorRole: string;
    authorAvatarUrl: string;
    rating: number;
    sentiment: TestimonialSentiment;
    title: string;
    statement: string;
    status: TestimonialStatus;
    featuredLanding: boolean;
    featuredStorefront: boolean;
    sellerReply: string;
    adminNote: string;
    verified: boolean;
    helpfulCount: number;
  }>,
  scope?: { actor: 'SELLER' | 'ADMIN'; storeId?: string }
): Promise<TestimonialRecord | null> {
  const rows = await fetchMergedTestimonials();
  const idx = rows.findIndex((r) => r.id === id);
  if (idx < 0) return null;
  const existing = rows[idx];

  // Multi-tenant guard for seller mutations
  if (scope?.actor === 'SELLER' && scope.storeId && !storeMatches(existing.storeId, scope.storeId)) {
    throw new Error('Forbidden: testimonial belongs to another store.');
  }

  const next: TestimonialRecord = { ...existing, updatedAt: new Date().toISOString() };
  if (patch.authorName !== undefined) next.authorName = sanitizeText(patch.authorName, 120) || existing.authorName;
  if (patch.authorLocation !== undefined) next.authorLocation = sanitizeText(patch.authorLocation, 120);
  if (patch.authorRole !== undefined) next.authorRole = sanitizeText(patch.authorRole, 80);
  if (patch.authorAvatarUrl !== undefined) {
    next.authorAvatarUrl = await resolveAvatarInput(patch.authorAvatarUrl, existing.storeId);
  }
  if (patch.rating !== undefined) {
    next.rating = clampRating(patch.rating);
    if (!patch.sentiment) next.sentiment = classifySentiment(next.rating);
  }
  if (patch.sentiment && ['POSITIVE', 'NEUTRAL', 'NEGATIVE'].includes(patch.sentiment)) {
    next.sentiment = patch.sentiment;
  }
  if (patch.title !== undefined) next.title = sanitizeText(patch.title, 160);
  if (patch.statement !== undefined) {
    const clean = sanitizeText(patch.statement, 1500);
    if (clean.length < 8) throw new Error('Statement must be at least 8 characters.');
    next.statement = clean;
  }
  if (patch.status && ['PUBLISHED', 'PENDING', 'HIDDEN', 'REJECTED'].includes(patch.status)) {
    next.status = patch.status;
  }
  if (patch.featuredStorefront !== undefined && existing.authorType === 'BUYER') {
    next.featuredStorefront = Boolean(patch.featuredStorefront);
  }
  if (patch.sellerReply !== undefined) {
    next.sellerReply = sanitizeText(patch.sellerReply, 1000) || undefined;
    next.sellerRepliedAt = next.sellerReply ? new Date().toISOString() : undefined;
  }
  if (patch.helpfulCount !== undefined) {
    next.helpfulCount = Math.max(0, Math.round(Number(patch.helpfulCount) || 0));
  }
  // Admin-only governance fields
  if (scope?.actor === 'ADMIN') {
    if (patch.featuredLanding !== undefined) next.featuredLanding = Boolean(patch.featuredLanding);
    if (patch.adminNote !== undefined) next.adminNote = sanitizeText(patch.adminNote, 500) || undefined;
    if (patch.verified !== undefined) next.verified = Boolean(patch.verified);
  }

  const localAll = readLocalStore();
  const lIdx = localAll.findIndex((r) => r.id === id);
  if (lIdx >= 0) localAll[lIdx] = next;
  else localAll.unshift(next);
  writeLocalStore(localAll);
  await upsertRemote(next);
  if (next.authorType === 'BUYER' && next.storeId !== 'platform') {
    await syncPublishedStoreTestimonials(next.storeId);
  }
  emitRealtimeEvent({ table: 'testimonials', eventType: 'UPDATE', storeId: next.storeId, recordId: next.id });
  return next;
}

export async function deleteTestimonial(
  id: string,
  scope?: { actor: 'SELLER' | 'ADMIN'; storeId?: string }
): Promise<boolean> {
  const rows = await fetchMergedTestimonials();
  const existing = rows.find((r) => r.id === id);
  if (!existing) return false;
  if (scope?.actor === 'SELLER' && scope.storeId && !storeMatches(existing.storeId, scope.storeId)) {
    throw new Error('Forbidden: testimonial belongs to another store.');
  }

  const deleted: TestimonialRecord = {
    ...existing,
    deletedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const localAll = readLocalStore().filter((r) => r.id !== id);
  writeLocalStore(localAll);
  await upsertRemote(deleted);
  if (existing.authorType === 'BUYER' && existing.storeId !== 'platform') {
    await syncPublishedStoreTestimonials(existing.storeId);
  }
  emitRealtimeEvent({ table: 'testimonials', eventType: 'DELETE', storeId: existing.storeId, recordId: id });
  return true;
}

export function testimonialsToCsv(rows: TestimonialRecord[]): string {
  const escape = (v: unknown) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const headers = [
    'ID', 'Role', 'Store ID', 'Store Name', 'Author', 'Email', 'Location',
    'Rating', 'Sentiment', 'Status', 'Featured Landing', 'Featured Storefront',
    'Title', 'Statement', 'Seller Reply', 'Created At',
  ];
  const lines = [headers.map(escape).join(',')];
  for (const r of rows) {
    lines.push([
      r.id, r.authorType, r.storeId, r.storeName, r.authorName, r.authorEmail || '',
      r.authorLocation || '', r.rating, r.sentiment, r.status,
      r.featuredLanding ? 'YES' : 'NO', r.featuredStorefront ? 'YES' : 'NO',
      r.title || '', r.statement, r.sellerReply || '', r.createdAt,
    ].map(escape).join(','));
  }
  return lines.join('\r\n');
}
