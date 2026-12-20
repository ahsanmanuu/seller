import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { atomicWriteJsonFile, LEGACY_FALLBACK_DIR, resolveRuntimeDataFile } from './runtime-paths';
import { invalidateAdminTransactionsCache } from './admin-transactions-service';
import { invalidateAdminEscrowCache } from './admin-escrow-service';
import { emitRealtimeEvent } from '../realtime/event-bus';

export type PlanCycleType = 'MONTHLY' | 'ANNUAL' | 'LIFETIME';
export type PromoScopeType = 'ALL' | 'LANDING_SUBSCRIPTION' | 'SELLER_STORES';
export type PromoDiscountType = 'percentage' | 'fixed';

export interface PlatformMembershipPlan {
  id: string;
  planType: string;
  name: string;
  badge: string;
  description: string;
  priceInr: number;
  annualDiscountPercent: number;
  durationDays: number;
  maxDurationMonths: number;
  allowedCycles: PlanCycleType[];
  allowedDurations: number[];
  platformFeePercent: number;
  aiAgentsCount: number;
  skuLimit: string;
  features: string[];
  active: boolean;
  highlighted: boolean;
  isDefaultStarter: boolean;
  showOnLanding: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformPromoCode {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: PromoDiscountType;
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number;
  startsAt?: string;
  expiresAt: string;
  usageLimit: number; // 0 = unlimited
  usageCount: number;
  totalDiscountGrantedInr: number;
  scope: PromoScopeType;
  targetStoreIds: string[]; // empty = all stores when scope includes stores
  buyerOnly: true;
  sellerCanApply: false;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformPlansPromosStore {
  version: number;
  plans: PlatformMembershipPlan[];
  promos: PlatformPromoCode[];
  updatedAt: string;
}

const DATA_FILE = resolveRuntimeDataFile('platform-plans-promos.json', [
  path.join(LEGACY_FALLBACK_DIR, 'platform-plans-promos.json'),
]);

const DEFAULT_ISO = '2026-01-01T00:00:00.000Z';
const DEFAULT_PROMO_EXPIRY = '2027-12-31T23:59:59.000Z';

export const DEFAULT_PLATFORM_PLANS: PlatformMembershipPlan[] = [
  {
    id: 'plan_starter',
    planType: 'starter',
    name: 'Starter Plan',
    badge: '120 Days Free',
    description: 'Auto-activated for 120 days when you register your store — ideal for testing drops and launching fast.',
    priceInr: 0,
    annualDiscountPercent: 20,
    durationDays: 120,
    maxDurationMonths: 12,
    allowedCycles: ['MONTHLY', 'ANNUAL'],
    allowedDurations: [4, 12],
    platformFeePercent: 0,
    aiAgentsCount: 2,
    skuLimit: '50 SKU Catalog Limit',
    features: [
      '120-Day Starter Trial Auto-Activated',
      '1 Storefront & up to 50 SKUs',
      '0% SellerHub platform fee',
      '2 AI autonomous agents active',
    ],
    active: true,
    highlighted: false,
    isDefaultStarter: true,
    showOnLanding: true,
    sortOrder: 1,
    createdAt: DEFAULT_ISO,
    updatedAt: DEFAULT_ISO,
  },
  {
    id: 'plan_growth',
    planType: 'growth',
    name: 'Growth D2C',
    badge: 'Growth Tier',
    description: 'Scale independent D2C storefronts with 4 AI agents, zero platform fee, and up to 200 SKUs.',
    priceInr: 750,
    annualDiscountPercent: 20,
    durationDays: 30,
    maxDurationMonths: 24,
    allowedCycles: ['MONTHLY', 'ANNUAL'],
    allowedDurations: [1, 3, 6, 12, 24],
    platformFeePercent: 0,
    aiAgentsCount: 4,
    skuLimit: '200 SKU Catalog Limit',
    features: [
      '4 AI Autonomous Agents',
      '0% SellerHub Platform Fee',
      '200 SKU Catalog Limit',
      'Up to 24 Months Validity',
    ],
    active: true,
    highlighted: false,
    isDefaultStarter: false,
    showOnLanding: true,
    sortOrder: 2,
    createdAt: DEFAULT_ISO,
    updatedAt: DEFAULT_ISO,
  },
  {
    id: 'plan_bharat_pro',
    planType: 'bharat_pro',
    name: 'Bharat Pro',
    badge: 'Bharat Pro',
    description: 'ONDC-ready national storefront tier with 8 AI logistics & commerce agents.',
    priceInr: 750,
    annualDiscountPercent: 20,
    durationDays: 30,
    maxDurationMonths: 36,
    allowedCycles: ['ANNUAL', 'MONTHLY'],
    allowedDurations: [3, 6, 12, 24, 36],
    platformFeePercent: 1.5,
    aiAgentsCount: 8,
    skuLimit: '1,000 SKU Catalog Limit',
    features: [
      '8 AI Autonomous Agents (+Logistics)',
      '1.5% Gateway Platform Fee',
      '1,000 SKU Catalog Limit',
      'ONDC Protocol Ready (₹750/mo)',
    ],
    active: true,
    highlighted: false,
    isDefaultStarter: false,
    showOnLanding: true,
    sortOrder: 3,
    createdAt: DEFAULT_ISO,
    updatedAt: DEFAULT_ISO,
  },
  {
    id: 'plan_pro_merchant',
    planType: 'PRO_MERCHANT',
    name: 'Pro Merchant',
    badge: 'Most Popular for Scaling',
    description: 'For scaling D2C brands requiring all 34 production themes, unlimited SKUs, and complete AI automation.',
    priceInr: 750,
    annualDiscountPercent: 20,
    durationDays: 30,
    maxDurationMonths: 24,
    allowedCycles: ['MONTHLY', 'ANNUAL'],
    allowedDurations: [1, 3, 6, 12, 24],
    platformFeePercent: 0,
    aiAgentsCount: 12,
    skuLimit: 'Unlimited SKUs',
    features: [
      'Unlimited products, orders & bandwidth',
      'All Production Themes with Visual Studio',
      'All 12 Autonomous AI Agents fully unlocked',
      'Custom domains + automatic SSL certificate',
      'Smart courier auto-allocation',
    ],
    active: true,
    highlighted: true,
    isDefaultStarter: false,
    showOnLanding: true,
    sortOrder: 4,
    createdAt: DEFAULT_ISO,
    updatedAt: DEFAULT_ISO,
  },
  {
    id: 'plan_sovereign_enterprise',
    planType: 'sovereign_enterprise',
    name: 'Enterprise Scale',
    badge: 'Dedicated SLA',
    description: 'For high-volume retailers, global enterprise clusters, and bespoke ERP integration.',
    priceInr: 5500,
    annualDiscountPercent: 20,
    durationDays: 30,
    maxDurationMonths: 120,
    allowedCycles: ['ANNUAL', 'MONTHLY', 'LIFETIME'],
    allowedDurations: [1, 12, 24, 36, 120],
    platformFeePercent: 0,
    aiAgentsCount: 12,
    skuLimit: 'Unlimited Catalogs & SKUs',
    features: [
      'Multi-Store Cluster Management (up to 10 stores)',
      'Dedicated Edge Server (Sub-20ms latency SLA)',
      'Custom Headless GraphQL APIs & Webhooks',
      'Dedicated Slack Engineer & 24/7 Migration Team',
    ],
    active: true,
    highlighted: false,
    isDefaultStarter: false,
    showOnLanding: true,
    sortOrder: 5,
    createdAt: DEFAULT_ISO,
    updatedAt: DEFAULT_ISO,
  },
];

export const DEFAULT_PLATFORM_PROMOS: PlatformPromoCode[] = [
  {
    id: 'promo_platform_welcome15',
    code: 'WELCOME15',
    title: 'Welcome Privilege 15% OFF',
    description: 'Platform-wide 15% instant waiver for buyers on landing page & seller store checkouts.',
    discountType: 'percentage',
    discountValue: 15,
    minOrderInr: 499,
    maxDiscountInr: 1000,
    startsAt: DEFAULT_ISO,
    expiresAt: DEFAULT_PROMO_EXPIRY,
    usageLimit: 0,
    usageCount: 18,
    totalDiscountGrantedInr: 4860,
    scope: 'ALL',
    targetStoreIds: [],
    buyerOnly: true,
    sellerCanApply: false,
    active: true,
    createdAt: DEFAULT_ISO,
    updatedAt: DEFAULT_ISO,
  },
  {
    id: 'promo_platform_festive2026',
    code: 'FESTIVE2026',
    title: 'Festive Season 15% OFF',
    description: '15% buyer checkout privilege valid across mapped SellerHub storefronts.',
    discountType: 'percentage',
    discountValue: 15,
    minOrderInr: 999,
    maxDiscountInr: 1500,
    startsAt: DEFAULT_ISO,
    expiresAt: DEFAULT_PROMO_EXPIRY,
    usageLimit: 500,
    usageCount: 42,
    totalDiscountGrantedInr: 15750,
    scope: 'SELLER_STORES',
    targetStoreIds: [],
    buyerOnly: true,
    sellerCanApply: false,
    active: true,
    createdAt: DEFAULT_ISO,
    updatedAt: DEFAULT_ISO,
  },
  {
    id: 'promo_platform_launch200',
    code: 'LAUNCH200',
    title: 'Landing Checkout ₹200 Waiver',
    description: 'Flat ₹200 instant savings on Landing Page showcase checkout & subscription checkout.',
    discountType: 'fixed',
    discountValue: 200,
    minOrderInr: 700,
    maxDiscountInr: 200,
    startsAt: DEFAULT_ISO,
    expiresAt: DEFAULT_PROMO_EXPIRY,
    usageLimit: 250,
    usageCount: 11,
    totalDiscountGrantedInr: 2200,
    scope: 'LANDING_SUBSCRIPTION',
    targetStoreIds: [],
    buyerOnly: true,
    sellerCanApply: false,
    active: true,
    createdAt: DEFAULT_ISO,
    updatedAt: DEFAULT_ISO,
  },
];

let cachedCloudHydrateAt = 0;

function sanitizePlan(raw: any, index = 0): PlatformMembershipPlan {
  const now = new Date().toISOString();
  const planType = String(raw?.planType || raw?.id || `custom_${index + 1}`)
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  const allowedCyclesRaw = Array.isArray(raw?.allowedCycles) ? raw.allowedCycles : ['MONTHLY', 'ANNUAL'];
  const allowedCycles: PlanCycleType[] = allowedCyclesRaw
    .map((c: any) => String(c || '').toUpperCase())
    .filter((c: string): c is PlanCycleType => c === 'MONTHLY' || c === 'ANNUAL' || c === 'LIFETIME');
  if (allowedCycles.length === 0) allowedCycles.push('MONTHLY', 'ANNUAL');

  const allowedDurationsRaw = Array.isArray(raw?.allowedDurations) ? raw.allowedDurations : [1, 3, 6, 12];
  const allowedDurations = allowedDurationsRaw
    .map((n: any) => Number(n))
    .filter((n: number) => Number.isFinite(n) && n > 0);
  if (allowedDurations.length === 0) allowedDurations.push(1, 3, 6, 12);

  const featuresRaw = Array.isArray(raw?.features)
    ? raw.features
    : String(raw?.features || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

  return {
    id: String(raw?.id || `plan_${planType.toLowerCase()}`),
    planType,
    name: String(raw?.name || raw?.label || planType).trim() || 'Membership Plan',
    badge: String(raw?.badge || 'Plan Tier').trim() || 'Plan Tier',
    description: String(raw?.description || '').trim(),
    priceInr: Math.max(0, Math.round(Number(raw?.priceInr ?? 0) || 0)),
    annualDiscountPercent: Math.min(90, Math.max(0, Math.round(Number(raw?.annualDiscountPercent ?? 20) || 0))),
    durationDays: Math.max(1, Math.round(Number(raw?.durationDays ?? 30) || 30)),
    maxDurationMonths: Math.max(1, Math.round(Number(raw?.maxDurationMonths ?? 24) || 24)),
    allowedCycles,
    allowedDurations,
    platformFeePercent: Math.max(0, Math.min(50, Number(raw?.platformFeePercent ?? 0) || 0)),
    aiAgentsCount: Math.max(0, Math.round(Number(raw?.aiAgentsCount ?? 2) || 0)),
    skuLimit: String(raw?.skuLimit || 'Unlimited SKUs').trim(),
    features: featuresRaw.length > 0 ? featuresRaw : ['0% Commission', 'Instant Payouts'],
    active: raw?.active !== false,
    highlighted: Boolean(raw?.highlighted),
    isDefaultStarter: Boolean(raw?.isDefaultStarter || planType === 'starter' || planType === 'SOVEREIGN_FREE_0_COMM'),
    showOnLanding: raw?.showOnLanding !== false,
    sortOrder: Number.isFinite(Number(raw?.sortOrder)) ? Number(raw.sortOrder) : index + 1,
    createdAt: String(raw?.createdAt || now),
    updatedAt: now,
  };
}

function sanitizePromo(raw: any): PlatformPromoCode {
  const now = new Date().toISOString();
  const code = String(raw?.code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  if (!code) {
    throw new Error('Promo code is required (A-Z, 0-9, -, _).');
  }

  const discountType: PromoDiscountType =
    String(raw?.discountType || '').toLowerCase() === 'fixed' ? 'fixed' : 'percentage';
  const rawVal = Number(raw?.discountValue ?? 10);
  const discountValue =
    discountType === 'percentage'
      ? Math.min(95, Math.max(1, Number.isFinite(rawVal) ? rawVal : 10))
      : Math.max(1, Math.round(Number.isFinite(rawVal) ? rawVal : 100));

  const scopeUpper = String(raw?.scope || 'ALL').toUpperCase();
  const scope: PromoScopeType =
    scopeUpper === 'LANDING_SUBSCRIPTION'
      ? 'LANDING_SUBSCRIPTION'
      : scopeUpper === 'SELLER_STORES'
        ? 'SELLER_STORES'
        : 'ALL';

  const expiresAtRaw = raw?.expiresAt ? new Date(String(raw.expiresAt)) : new Date(DEFAULT_PROMO_EXPIRY);
  const expiresAt = Number.isNaN(expiresAtRaw.getTime()) ? DEFAULT_PROMO_EXPIRY : expiresAtRaw.toISOString();
  const startsAtRaw = raw?.startsAt ? new Date(String(raw.startsAt)) : null;
  const startsAt = startsAtRaw && !Number.isNaN(startsAtRaw.getTime()) ? startsAtRaw.toISOString() : undefined;

  const targetStoreIds: string[] = Array.isArray(raw?.targetStoreIds)
    ? Array.from(new Set<string>(raw.targetStoreIds.map((s: any) => String(s || '').trim().toLowerCase()).filter(Boolean)))
    : String(raw?.targetStoreIds || '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

  return {
    id: String(raw?.id || `promo_${code.toLowerCase()}_${Date.now().toString(36)}`),
    code,
    title: String(raw?.title || `${code} Offer`).trim(),
    description: String(raw?.description || '').trim(),
    discountType,
    discountValue,
    minOrderInr: Math.max(0, Math.round(Number(raw?.minOrderInr ?? 0) || 0)),
    maxDiscountInr: Math.max(0, Math.round(Number(raw?.maxDiscountInr ?? 0) || 0)),
    startsAt,
    expiresAt,
    usageLimit: Math.max(0, Math.round(Number(raw?.usageLimit ?? 0) || 0)),
    usageCount: Math.max(0, Math.round(Number(raw?.usageCount ?? 0) || 0)),
    totalDiscountGrantedInr: Math.max(0, Number(raw?.totalDiscountGrantedInr ?? 0) || 0),
    scope,
    targetStoreIds,
    // Enforce core security invariant: Sellers cannot apply promo codes (buyer checkout only)
    buyerOnly: true,
    sellerCanApply: false,
    active: raw?.active !== false,
    createdAt: String(raw?.createdAt || now),
    updatedAt: now,
  };
}

function defaultStore(): PlatformPlansPromosStore {
  return {
    version: 1,
    plans: DEFAULT_PLATFORM_PLANS.map((p) => ({ ...p, features: [...p.features] })),
    promos: DEFAULT_PLATFORM_PROMOS.map((p) => ({ ...p, targetStoreIds: [...p.targetStoreIds] })),
    updatedAt: new Date().toISOString(),
  };
}

export function readPlatformPlansPromosSync(): PlatformPlansPromosStore {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
      const plans: PlatformMembershipPlan[] = Array.isArray(parsed?.plans) && parsed.plans.length > 0
        ? parsed.plans.map((p: any, i: number) => sanitizePlan(p, i))
        : DEFAULT_PLATFORM_PLANS;
      const promos: PlatformPromoCode[] = Array.isArray(parsed?.promos)
        ? parsed.promos.map((p: any) => sanitizePromo(p))
        : DEFAULT_PLATFORM_PROMOS;
      return {
        version: Number(parsed?.version || 1),
        plans: plans.sort((a, b) => a.sortOrder - b.sortOrder),
        promos,
        updatedAt: String(parsed?.updatedAt || new Date().toISOString()),
      };
    }
  } catch (err) {
    console.warn('[platform-plans-promos] Local read fallback to defaults:', err);
  }
  return defaultStore();
}

function persistLocalStore(store: PlatformPlansPromosStore): void {
  store.updatedAt = new Date().toISOString();
  store.plans = [...store.plans].sort((a, b) => a.sortOrder - b.sortOrder);
  try {
    atomicWriteJsonFile(DATA_FILE, store);
  } catch (err) {
    console.warn('[platform-plans-promos] Atomic write failed:', err);
  }
  emitRealtimeEvent({ table: 'membership_plans', eventType: 'UPDATE', storeId: 'platform', recordId: 'promos_and_plans' });
}

async function mirrorToPrismaAndSupabase(store: PlatformPlansPromosStore): Promise<void> {
  const payloadJson = JSON.stringify(store);
  try {
    await (prisma as any).appStateRecord?.upsert?.({
      where: { namespace_scopeKey: { namespace: 'platform_config', scopeKey: 'promos_and_plans' } },
      create: { namespace: 'platform_config', scopeKey: 'promos_and_plans', payloadJson },
      update: { payloadJson },
    });
  } catch {}

  if (process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1') return;
  if (!isSupabaseConfigured() || !supabaseAdmin) return;

  try {
    // 1. Sync sync_app_state record for fast zero-migration cold-start restore
    await supabaseAdmin
      .from('sync_app_state')
      .upsert(
        {
          key: 'platform_config:promos_and_plans',
          namespace: 'platform_config',
          scope_key: 'promos_and_plans',
          store_id: 'platform',
          payload: store as any,
          updated_at: store.updatedAt,
        },
        { onConflict: 'key' }
      )
      .throwOnError();
  } catch {}

  try {
    // 2. Sync normalized tables (if 015 migration is applied in Supabase)
    if (store.plans.length > 0) {
      await supabaseAdmin
        .from('platform_membership_plans')
        .upsert(
          store.plans.map((p) => ({
            id: p.id,
            plan_type: p.planType,
            name: p.name,
            badge: p.badge,
            description: p.description,
            price_inr: p.priceInr,
            annual_discount_percent: p.annualDiscountPercent,
            duration_days: p.durationDays,
            max_duration_months: p.maxDurationMonths,
            allowed_cycles: p.allowedCycles,
            allowed_durations: p.allowedDurations,
            platform_fee_percent: p.platformFeePercent,
            ai_agents_count: p.aiAgentsCount,
            sku_limit: p.skuLimit,
            features: p.features,
            active: p.active,
            highlighted: p.highlighted,
            is_default_starter: p.isDefaultStarter,
            sort_order: p.sortOrder,
            created_at: p.createdAt,
            updated_at: p.updatedAt,
          })),
          { onConflict: 'id' }
        );
    }
    if (store.promos.length > 0) {
      await supabaseAdmin
        .from('platform_promo_codes')
        .upsert(
          store.promos.map((pr) => ({
            id: pr.id,
            code: pr.code,
            title: pr.title,
            description: pr.description,
            discount_type: pr.discountType,
            discount_value: pr.discountValue,
            min_order_inr: pr.minOrderInr,
            max_discount_inr: pr.maxDiscountInr,
            starts_at: pr.startsAt || pr.createdAt,
            expires_at: pr.expiresAt,
            usage_limit: pr.usageLimit,
            usage_count: pr.usageCount,
            total_discount_granted_inr: pr.totalDiscountGrantedInr,
            scope: pr.scope,
            target_store_ids: pr.targetStoreIds,
            buyer_only: true,
            seller_can_apply: false,
            active: pr.active,
            created_at: pr.createdAt,
            updated_at: pr.updatedAt,
          })),
          { onConflict: 'id' }
        );
    }
  } catch {}
}

export async function hydratePlatformPlansPromos(forceRefresh = false): Promise<PlatformPlansPromosStore> {
  const local = readPlatformPlansPromosSync();
  const canCloud =
    (!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1') &&
    isSupabaseConfigured() &&
    supabaseAdmin;
  const age = Date.now() - cachedCloudHydrateAt;
  const shouldCheckCloud = canCloud && (forceRefresh || cachedCloudHydrateAt === 0 || age > 45000);

  if (shouldCheckCloud && supabaseAdmin) {
    if (!forceRefresh && cachedCloudHydrateAt > 0 && fs.existsSync(DATA_FILE)) {
      cachedCloudHydrateAt = Date.now();
      void hydratePlatformPlansPromos(true).catch(() => local);
      return local;
    }
    cachedCloudHydrateAt = Date.now();
    try {
      const { data: stateRow } = await supabaseAdmin
        .from('sync_app_state')
        .select('payload,updated_at')
        .eq('key', 'platform_config:promos_and_plans')
        .maybeSingle();

      const cloudPayload = stateRow?.payload as any;
      if (cloudPayload && Array.isArray(cloudPayload.plans) && cloudPayload.plans.length > 0) {
        const cloudUpdated = Date.parse(String(cloudPayload.updatedAt || stateRow?.updated_at || '0')) || 0;
        const localUpdated = fs.existsSync(DATA_FILE) ? Date.parse(local.updatedAt || '0') || 0 : 0;
        if (cloudUpdated > localUpdated || !fs.existsSync(DATA_FILE)) {
          const merged: PlatformPlansPromosStore = {
            version: Number(cloudPayload.version || 1),
            plans: cloudPayload.plans.map((p: any, i: number) => sanitizePlan(p, i)),
            promos: Array.isArray(cloudPayload.promos)
              ? cloudPayload.promos.map((pr: any) => sanitizePromo(pr))
              : local.promos,
            updatedAt: String(cloudPayload.updatedAt || new Date().toISOString()),
          };
          persistLocalStore(merged);
          return merged;
        }
      }
    } catch {}
  }

  // Fallback check Prisma AppStateRecord if file didn't exist yet (e.g. cold Render container)
  if (!fs.existsSync(DATA_FILE)) {
    try {
      const row = await (prisma as any).appStateRecord?.findUnique?.({
        where: { namespace_scopeKey: { namespace: 'platform_config', scopeKey: 'promos_and_plans' } },
      });
      if (row?.payloadJson) {
        const parsed = JSON.parse(row.payloadJson);
        if (Array.isArray(parsed?.plans) && parsed.plans.length > 0) {
          const restored: PlatformPlansPromosStore = {
            version: Number(parsed.version || 1),
            plans: parsed.plans.map((p: any, i: number) => sanitizePlan(p, i)),
            promos: Array.isArray(parsed.promos) ? parsed.promos.map((p: any) => sanitizePromo(p)) : local.promos,
            updatedAt: String(parsed.updatedAt || new Date().toISOString()),
          };
          persistLocalStore(restored);
          return restored;
        }
      }
    } catch {}
  }

  return local;
}

export async function listPlatformPlans(options?: { activeOnly?: boolean; landingOnly?: boolean }): Promise<PlatformMembershipPlan[]> {
  const store = await hydratePlatformPlansPromos();
  let plans = [...store.plans].sort((a, b) => a.sortOrder - b.sortOrder);
  if (options?.activeOnly) plans = plans.filter((p) => p.active);
  if (options?.landingOnly) plans = plans.filter((p) => p.active && p.showOnLanding);
  return plans;
}

export async function upsertPlatformPlan(input: Partial<PlatformMembershipPlan>): Promise<PlatformPlansPromosStore> {
  const store = await hydratePlatformPlansPromos();
  const plan = sanitizePlan(input, store.plans.length);
  const idx = store.plans.findIndex(
    (p) => p.id === plan.id || p.planType.toLowerCase() === plan.planType.toLowerCase()
  );
  if (idx >= 0) {
    const existing = store.plans[idx];
    store.plans[idx] = { ...plan, id: existing.id, createdAt: existing.createdAt };
  } else {
    store.plans.push(plan);
  }
  if (plan.isDefaultStarter) {
    store.plans = store.plans.map((p) =>
      p.id === (idx >= 0 ? store.plans[idx].id : plan.id)
        ? p
        : { ...p, isDefaultStarter: false }
    );
  }
  persistLocalStore(store);
  await mirrorToPrismaAndSupabase(store);
  invalidateAdminTransactionsCache();
  invalidateAdminEscrowCache();
  return store;
}

export async function deletePlatformPlan(planIdOrType: string): Promise<PlatformPlansPromosStore> {
  const key = String(planIdOrType || '').trim().toLowerCase();
  const store = await hydratePlatformPlansPromos();
  const target = store.plans.find((p) => p.id.toLowerCase() === key || p.planType.toLowerCase() === key);
  if (!target) {
    throw new Error('Plan not found.');
  }
  if (target.isDefaultStarter || store.plans.length <= 1) {
    throw new Error('Cannot delete the default starter plan.');
  }
  store.plans = store.plans.filter((p) => p.id !== target.id);
  persistLocalStore(store);

  if ((!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1') && isSupabaseConfigured() && supabaseAdmin) {
    try {
      await supabaseAdmin.from('platform_membership_plans').delete().eq('id', target.id);
    } catch {}
  }
  await mirrorToPrismaAndSupabase(store);
  return store;
}

export async function resetDefaultPlatformPlans(): Promise<PlatformPlansPromosStore> {
  const store = await hydratePlatformPlansPromos();
  store.plans = DEFAULT_PLATFORM_PLANS.map((p) => ({ ...p, features: [...p.features], updatedAt: new Date().toISOString() }));
  persistLocalStore(store);
  await mirrorToPrismaAndSupabase(store);
  return store;
}

export async function listPlatformPromos(options?: {
  activeOnly?: boolean;
  includeExpired?: boolean;
  scope?: PromoScopeType;
  storeId?: string;
}): Promise<PlatformPromoCode[]> {
  const store = await hydratePlatformPlansPromos();
  const nowMs = Date.now();
  const cleanStoreId = String(options?.storeId || '').trim().toLowerCase();

  return store.promos.filter((pr) => {
    if (options?.activeOnly && !pr.active) return false;
    if (options?.includeExpired === false) {
      const expMs = Date.parse(pr.expiresAt);
      if (!Number.isFinite(expMs) || expMs <= nowMs) return false;
      if (pr.startsAt) {
        const startMs = Date.parse(pr.startsAt);
        if (Number.isFinite(startMs) && startMs > nowMs) return false;
      }
      if (pr.usageLimit > 0 && pr.usageCount >= pr.usageLimit) return false;
    }
    if (options?.scope) {
      if (pr.scope !== 'ALL' && pr.scope !== options.scope) return false;
    }
    if (cleanStoreId && pr.scope === 'SELLER_STORES' && pr.targetStoreIds.length > 0) {
      if (!pr.targetStoreIds.includes(cleanStoreId)) return false;
    }
    if (cleanStoreId && pr.scope === 'ALL' && pr.targetStoreIds.length > 0) {
      if (!pr.targetStoreIds.includes(cleanStoreId)) return false;
    }
    return true;
  });
}

export async function upsertPlatformPromo(input: Partial<PlatformPromoCode>): Promise<PlatformPlansPromosStore> {
  const store = await hydratePlatformPlansPromos();
  const promo = sanitizePromo(input);
  const idx = store.promos.findIndex(
    (p) => p.id === promo.id || p.code.toUpperCase() === promo.code.toUpperCase()
  );
  if (idx >= 0) {
    const existing = store.promos[idx];
    store.promos[idx] = {
      ...promo,
      id: existing.id,
      usageCount: input.usageCount !== undefined ? promo.usageCount : existing.usageCount,
      totalDiscountGrantedInr:
        input.totalDiscountGrantedInr !== undefined
          ? promo.totalDiscountGrantedInr
          : existing.totalDiscountGrantedInr,
      createdAt: existing.createdAt,
    };
  } else {
    store.promos.unshift(promo);
  }
  persistLocalStore(store);
  await mirrorToPrismaAndSupabase(store);
  return store;
}

export async function togglePlatformPromo(promoIdOrCode: string, active?: boolean): Promise<PlatformPlansPromosStore> {
  const key = String(promoIdOrCode || '').trim().toUpperCase();
  const store = await hydratePlatformPlansPromos();
  const target = store.promos.find((p) => p.id.toUpperCase() === key || p.code.toUpperCase() === key);
  if (!target) throw new Error('Promo code not found.');
  target.active = active !== undefined ? Boolean(active) : !target.active;
  target.updatedAt = new Date().toISOString();
  persistLocalStore(store);
  await mirrorToPrismaAndSupabase(store);
  return store;
}

export async function deletePlatformPromo(promoIdOrCode: string): Promise<PlatformPlansPromosStore> {
  const key = String(promoIdOrCode || '').trim().toUpperCase();
  const store = await hydratePlatformPlansPromos();
  const target = store.promos.find((p) => p.id.toUpperCase() === key || p.code.toUpperCase() === key);
  if (!target) throw new Error('Promo code not found.');
  store.promos = store.promos.filter((p) => p.id !== target.id);
  persistLocalStore(store);

  if ((!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1') && isSupabaseConfigured() && supabaseAdmin) {
    try {
      await supabaseAdmin.from('platform_promo_codes').delete().eq('id', target.id);
    } catch {}
  }
  await mirrorToPrismaAndSupabase(store);
  return store;
}

export interface PromoValidationResult {
  valid: boolean;
  promo?: PlatformPromoCode;
  discountAmount: number;
  finalAmount: number;
  error?: string;
  forbiddenForRole?: boolean;
}

export async function validatePlatformPromo(params: {
  code: string;
  subtotalInr: number;
  context?: 'LANDING_SUBSCRIPTION' | 'SELLER_STORES' | 'ALL';
  storeId?: string;
  actorRole?: 'buyer' | 'user' | 'seller' | 'admin';
}): Promise<PromoValidationResult> {
  const role = String(params.actorRole || 'buyer').toLowerCase();
  if (role === 'seller') {
    return {
      valid: false,
      discountAmount: 0,
      finalAmount: Math.max(0, Number(params.subtotalInr) || 0),
      forbiddenForRole: true,
      error: 'Sellers cannot apply platform promo codes. Only buyers/users can redeem promo codes at checkout.',
    };
  }

  const cleanCode = String(params.code || '').trim().toUpperCase();
  const subtotal = Math.max(0, Number(params.subtotalInr) || 0);
  if (!cleanCode) {
    return { valid: false, discountAmount: 0, finalAmount: subtotal, error: 'Please enter a promo code.' };
  }

  const store = await hydratePlatformPlansPromos();
  const promo = store.promos.find((p) => p.code.toUpperCase() === cleanCode);
  if (!promo) {
    return { valid: false, discountAmount: 0, finalAmount: subtotal, error: `Promo code "${cleanCode}" not found.` };
  }
  if (!promo.active) {
    return { valid: false, discountAmount: 0, finalAmount: subtotal, error: `Promo code "${cleanCode}" is currently paused.` };
  }

  const nowMs = Date.now();
  const expMs = Date.parse(promo.expiresAt);
  if (!Number.isFinite(expMs) || expMs <= nowMs) {
    return {
      valid: false,
      discountAmount: 0,
      finalAmount: subtotal,
      error: `Promo code "${cleanCode}" expired on ${new Date(promo.expiresAt).toLocaleDateString('en-IN')}.`,
    };
  }

  if (promo.startsAt) {
    const startMs = Date.parse(promo.startsAt);
    if (Number.isFinite(startMs) && startMs > nowMs) {
      return { valid: false, discountAmount: 0, finalAmount: subtotal, error: `Promo code "${cleanCode}" is not active yet.` };
    }
  }

  if (promo.usageLimit > 0 && promo.usageCount >= promo.usageLimit) {
    return { valid: false, discountAmount: 0, finalAmount: subtotal, error: `Promo code "${cleanCode}" usage limit reached.` };
  }

  const ctx = params.context || 'ALL';
  if (ctx !== 'ALL' && promo.scope !== 'ALL' && promo.scope !== ctx) {
    return {
      valid: false,
      discountAmount: 0,
      finalAmount: subtotal,
      error:
        promo.scope === 'LANDING_SUBSCRIPTION'
          ? `Code "${cleanCode}" is valid only on Landing Page checkouts.`
          : `Code "${cleanCode}" is valid only on Seller Store checkouts.`,
    };
  }

  const cleanStoreId = String(params.storeId || '').trim().toLowerCase();
  if (cleanStoreId && promo.targetStoreIds.length > 0 && !promo.targetStoreIds.includes(cleanStoreId)) {
    return {
      valid: false,
      discountAmount: 0,
      finalAmount: subtotal,
      error: `Code "${cleanCode}" is not mapped to this store.`,
    };
  }

  if (promo.minOrderInr > 0 && subtotal < promo.minOrderInr) {
    return {
      valid: false,
      discountAmount: 0,
      finalAmount: subtotal,
      error: `Minimum order value of ₹${promo.minOrderInr.toLocaleString('en-IN')} required for "${cleanCode}".`,
    };
  }

  let discount = 0;
  if (promo.discountType === 'percentage') {
    discount = Math.round((subtotal * promo.discountValue) / 100);
    if (promo.maxDiscountInr > 0 && discount > promo.maxDiscountInr) {
      discount = promo.maxDiscountInr;
    }
  } else {
    discount = Math.min(promo.discountValue, subtotal);
  }
  discount = Math.max(0, Math.min(discount, subtotal));

  return {
    valid: true,
    promo,
    discountAmount: discount,
    finalAmount: Math.max(0, subtotal - discount),
  };
}

export async function recordPlatformPromoRedemption(
  code: string,
  discountGrantedInr: number
): Promise<PlatformPromoCode | null> {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) return null;
  const store = await hydratePlatformPlansPromos();
  const promo = store.promos.find((p) => p.code.toUpperCase() === cleanCode);
  if (!promo) return null;
  promo.usageCount = (promo.usageCount || 0) + 1;
  promo.totalDiscountGrantedInr = (promo.totalDiscountGrantedInr || 0) + Math.max(0, Number(discountGrantedInr) || 0);
  promo.updatedAt = new Date().toISOString();
  persistLocalStore(store);
  await mirrorToPrismaAndSupabase(store);
  return promo;
}

export function computePromosAndPlansAnalytics(
  store: PlatformPlansPromosStore,
  storesList: Array<{ planType?: string; amountPaidInr?: number; status?: string }> = []
) {
  const nowMs = Date.now();
  const activePlans = store.plans.filter((p) => p.active).length;
  const activePromos = store.promos.filter((pr) => pr.active && Date.parse(pr.expiresAt) > nowMs).length;
  const expiredPromos = store.promos.filter((pr) => Date.parse(pr.expiresAt) <= nowMs).length;
  const totalPromoRedemptions = store.promos.reduce((s, p) => s + (p.usageCount || 0), 0);
  const totalDiscountGrantedInr = store.promos.reduce((s, p) => s + (p.totalDiscountGrantedInr || 0), 0);

  const planDistribution = store.plans.map((p) => {
    const subscribers = storesList.filter(
      (st) => String(st.planType || '').toLowerCase() === p.planType.toLowerCase()
    );
    const revenueInr = subscribers.reduce((sum, st) => sum + (Number(st.amountPaidInr) || p.priceInr || 0), 0);
    return {
      planType: p.planType,
      name: p.name,
      priceInr: p.priceInr,
      subscriberCount: subscribers.length,
      revenueInr,
      active: p.active,
    };
  });

  const promoPerformance = store.promos.map((pr) => {
    const isExpired = Date.parse(pr.expiresAt) <= nowMs;
    return {
      code: pr.code,
      title: pr.title,
      scope: pr.scope,
      usageCount: pr.usageCount,
      usageLimit: pr.usageLimit,
      totalDiscountGrantedInr: pr.totalDiscountGrantedInr,
      expiresAt: pr.expiresAt,
      status: !pr.active ? 'PAUSED' : isExpired ? 'EXPIRED' : 'ACTIVE',
    };
  });

  return {
    summary: {
      totalPlans: store.plans.length,
      activePlans,
      totalPromos: store.promos.length,
      activePromos,
      expiredPromos,
      totalPromoRedemptions,
      totalDiscountGrantedInr,
      totalSubscribers: storesList.length,
    },
    planDistribution,
    promoPerformance,
    generatedAt: new Date().toISOString(),
  };
}
