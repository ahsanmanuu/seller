import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { prisma } from '../prisma';
import { settingsService } from './settings';
import { savePayoutAccount, recordPlanSubscriptionTransaction } from './wallet-service';
import { invalidateAdminTransactionsCache } from './admin-transactions-service';
import { invalidateAdminEscrowCache } from './admin-escrow-service';
import { pushStoreAlertNotification } from './notification-service';
import { normalizeTenantStoreId } from '../security/tenant';
import { readPlatformPlansPromosSync } from './platform-plans-promos-service';
import {
  fetchAllKycAndMembershipsFromSupabase,
  invalidateSupabaseKycCache,
  syncKycAndMembershipToSupabase,
} from '../storage/supabase-settings-sync';
import { emitRealtimeEvent } from '../realtime/event-bus';

export type KycDocType =
  | 'OWNER_PHOTO'
  | 'PAN_CARD'
  | 'AADHAAR_FRONT'
  | 'AADHAAR_BACK'
  | 'GST_CERTIFICATE'
  | 'CANCELLED_CHEQUE'
  | 'SHOP_ESTABLISHMENT';

export interface KycDocumentRecord {
  docType: KycDocType;
  label: string;
  url: string;
  fileName: string;
  mimeType: string;
  originalSizeKb: number;
  compressedSizeKb: number;
  savedPercent: number;
  lossless: boolean;
  status: 'VERIFIED' | 'PENDING_REVIEW' | 'MISSING';
  uploadedAt: string;
}

export interface KycOwnerInfo {
  fullName: string;
  email: string;
  phone: string;
  designation: string;
  dob: string;
  panNumber: string;
  aadhaarLast4: string;
  profilePhotoUrl: string;
  photoOriginalKb?: number;
  photoCompressedKb?: number;
  photoSavedPercent?: number;
}

export interface KycBankSettings {
  accountHolderName: string;
  bankName: string;
  branchName: string;
  accountNumber: string;
  accountNumberMasked: string;
  ifscCode: string;
  accountType: 'CURRENT' | 'SAVINGS';
  upiId: string;
  settlementCycle: 'INSTANT_UPI' | 'DAILY_T1' | 'WEEKLY';
  autoSettlementEnabled: boolean;
  verified: boolean;
  verifiedAt?: string;
}

export interface StoreLocationRecord {
  id: string;
  label: string;
  type: 'PRIMARY_STORE' | 'WAREHOUSE' | 'PICKUP_HUB';
  addressLine1: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  phone: string;
  isDefault: boolean;
  createdAt: string;
}

export type CanonicalPlanType =
  | 'starter'
  | 'growth'
  | 'bharat_pro'
  | 'sovereign_enterprise'
  | 'SOVEREIGN_FREE_0_COMM'
  | 'PRO_MERCHANT'
  | 'ENTERPRISE_SWARM';

export interface QueuedMembershipPlan {
  id: string;
  planType: CanonicalPlanType;
  planLabel: string;
  billingCycle: 'MONTHLY' | 'ANNUAL' | 'LIFETIME';
  durationMonths: number;
  startsAt: string;
  expiresAt: string;
  paidAmountInr?: number;
  paymentMethod?: string;
  queuedAt: string;
}

export interface MembershipInfo {
  planType: CanonicalPlanType;
  planLabel: string;
  billingCycle: 'MONTHLY' | 'ANNUAL' | 'LIFETIME';
  durationMonths: number;
  startedAt: string;
  expiresAt: string;
  daysRemaining: number;
  autoRenew: boolean;
  commissionRate: number;
  status: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED';
  queuedPlans?: QueuedMembershipPlan[];
}

export interface StoreKycRecord {
  storeId: string;
  storeName: string;
  verificationStatus: 'VERIFIED' | 'IN_REVIEW' | 'ACTION_REQUIRED';
  readinessScore: number;
  owner: KycOwnerInfo;
  bank: KycBankSettings;
  documents: KycDocumentRecord[];
  locations: StoreLocationRecord[];
  membership: MembershipInfo;
  submittedAt?: string;
  adminReview?: { status: 'APPROVED' | 'REJECTED'; note?: string; reviewedAt: string; reviewedBy?: string };
  updatedAt: string;
}

const KYC_FILE = path.resolve(process.cwd(), 'data', 'seller-kyc.json');

const DOC_LABELS: Record<KycDocType, string> = {
  OWNER_PHOTO: 'Owner Portrait Photo',
  PAN_CARD: 'Business / Owner PAN Card',
  AADHAAR_FRONT: 'Aadhaar / National ID (Front)',
  AADHAAR_BACK: 'Aadhaar / National ID (Back)',
  GST_CERTIFICATE: 'GST Registration Certificate',
  CANCELLED_CHEQUE: 'Cancelled Cheque / Bank Proof',
  SHOP_ESTABLISHMENT: 'Shop & Establishment License',
};

const PLAN_LABELS: Record<MembershipInfo['planType'], string> = {
  starter: 'Starter Plan (120 Days Free)',
  growth: 'Growth D2C',
  bharat_pro: 'Bharat Pro',
  sovereign_enterprise: 'Enterprise Scale',
  SOVEREIGN_FREE_0_COMM: 'Starter Plan (120 Days Free)',
  PRO_MERCHANT: 'Pro Merchant',
  ENTERPRISE_SWARM: 'Enterprise Scale',
};

export interface MembershipPlanRule {
  planType: MembershipInfo['planType'];
  label: string;
  badge: string;
  allowedCycles: MembershipInfo['billingCycle'][];
  allowedDurations: number[];
  maxDurationMonths: number;
  priceInr: number;
  annualDiscountPercent?: number;
  platformFeePercent: number;
  aiAgentsCount: number;
  skuLimit: string;
  features: string[];
}

export const MEMBERSHIP_PLAN_RULES: Record<MembershipInfo['planType'], MembershipPlanRule> = {
  starter: {
    planType: 'starter',
    label: 'Starter Plan (120 Days Free)',
    badge: '120-Day Starter',
    allowedCycles: ['MONTHLY', 'ANNUAL'],
    allowedDurations: [4, 12],
    maxDurationMonths: 12,
    priceInr: 0,
    platformFeePercent: 0,
    aiAgentsCount: 2,
    skuLimit: '50 SKU Catalog Limit',
    features: ['120 Days Free Auto-Activated', '0% SellerHub Platform Fee', '2 AI Autonomous Agents', '50 SKU Catalog Limit'],
  },
  growth: {
    planType: 'growth',
    label: 'Growth D2C',
    badge: 'Growth Tier',
    allowedCycles: ['MONTHLY', 'ANNUAL'],
    allowedDurations: [1, 3, 6, 12, 24],
    maxDurationMonths: 24,
    priceInr: 750,
    platformFeePercent: 0,
    aiAgentsCount: 4,
    skuLimit: '200 SKU Catalog Limit',
    features: ['4 AI Autonomous Agents', '0% SellerHub Platform Fee', '200 SKU Catalog Limit', 'Up to 24 Months Validity'],
  },
  bharat_pro: {
    planType: 'bharat_pro',
    label: 'Bharat Pro',
    badge: 'Bharat Pro',
    allowedCycles: ['ANNUAL', 'MONTHLY'],
    allowedDurations: [3, 6, 12, 24, 36],
    maxDurationMonths: 36,
    priceInr: 750,
    platformFeePercent: 1.5,
    aiAgentsCount: 8,
    skuLimit: '1,000 SKU Catalog Limit',
    features: ['8 AI Autonomous Agents (+Logistics)', '1.5% Gateway Platform Fee', '1,000 SKU Catalog Limit', 'ONDC Protocol Ready (₹750/mo)'],
  },
  sovereign_enterprise: {
    planType: 'sovereign_enterprise',
    label: 'Enterprise Scale',
    badge: 'Enterprise Scale',
    allowedCycles: ['ANNUAL', 'MONTHLY', 'LIFETIME'],
    allowedDurations: [1, 12, 24, 36, 120],
    maxDurationMonths: 120,
    priceInr: 5500,
    platformFeePercent: 0.0,
    aiAgentsCount: 12,
    skuLimit: 'Unlimited Catalogs & SKUs',
    features: ['Multi-Store Cluster (up to 10 stores)', '0.0% Zero Platform Brokerage', 'Dedicated Edge Server SLA', '₹5,500 / month Plan'],
  },
  SOVEREIGN_FREE_0_COMM: {
    planType: 'SOVEREIGN_FREE_0_COMM',
    label: 'Starter Plan (120 Days Free)',
    badge: '120-Day Starter',
    allowedCycles: ['MONTHLY', 'ANNUAL'],
    allowedDurations: [4, 12],
    maxDurationMonths: 12,
    priceInr: 0,
    platformFeePercent: 0,
    aiAgentsCount: 2,
    skuLimit: '50 SKUs',
    features: ['120 Days Free Auto-Activated', '0% Platform Commission', 'Direct UPI & Standard Storefront'],
  },
  PRO_MERCHANT: {
    planType: 'PRO_MERCHANT',
    label: 'Pro Merchant',
    badge: 'Most Popular',
    allowedCycles: ['MONTHLY', 'ANNUAL'],
    allowedDurations: [1, 3, 6, 12, 24],
    maxDurationMonths: 24,
    priceInr: 750,
    platformFeePercent: 0,
    aiAgentsCount: 12,
    skuLimit: 'Unlimited SKUs',
    features: ['Pro Offers, SEO & Analytics', 'All 12 AI Agents & Custom Domain', '₹750 / month Plan'],
  },
  ENTERPRISE_SWARM: {
    planType: 'ENTERPRISE_SWARM',
    label: 'Enterprise Scale',
    badge: 'Enterprise Scale',
    allowedCycles: ['ANNUAL', 'MONTHLY', 'LIFETIME'],
    allowedDurations: [1, 12, 24, 36, 120],
    maxDurationMonths: 120,
    priceInr: 5500,
    platformFeePercent: 0,
    aiAgentsCount: 12,
    skuLimit: 'Unlimited SKUs',
    features: ['12+ Autonomous AI Swarm Agents', 'Multi-Warehouse & Dedicated SLA', '₹5,500 / month Plan'],
  },
};

export function getEffectiveMembershipPlanRules(): Record<string, MembershipPlanRule> {
  const merged: Record<string, MembershipPlanRule> = { ...MEMBERSHIP_PLAN_RULES };
  try {
    const store = readPlatformPlansPromosSync();
    for (const p of store.plans || []) {
      if (!p?.planType) continue;
      merged[p.planType] = {
        planType: p.planType as any,
        label: p.name,
        badge: p.badge || p.name,
        allowedCycles: p.allowedCycles?.length ? (p.allowedCycles as any) : ['MONTHLY', 'ANNUAL'],
        allowedDurations: p.allowedDurations?.length ? p.allowedDurations : [1, 3, 6, 12],
        maxDurationMonths: p.maxDurationMonths || 24,
        priceInr: Number(p.priceInr || 0),
        annualDiscountPercent: Number(p.annualDiscountPercent ?? 20),
        platformFeePercent: Number(p.platformFeePercent || 0),
        aiAgentsCount: Number(p.aiAgentsCount || 2),
        skuLimit: p.skuLimit || 'Unlimited SKUs',
        features: Array.isArray(p.features) && p.features.length > 0 ? p.features : ['0% Commission'],
      };
    }
  } catch {}
  return merged;
}

export interface ComputedPlanBillingPricing {
  planType: CanonicalPlanType;
  rule: MembershipPlanRule;
  billingCycle: MembershipInfo['billingCycle'];
  durationMonths: number;
  monthlyPriceInr: number;
  annualGrossInr: number;
  annualDiscountPercent: number;
  annualPayableInr: number;
  effectiveMonthlyOnAnnualInr: number;
  amountInr: number;
  amountPaise: number;
  isFree: boolean;
}

/**
 * Single source of truth for Monthly vs Annual vs Lifetime subscription pricing.
 * Ensures both MONTHLY (1 mo) and ANNUAL (12 mo) work uniformly on every paid plan.
 */
export function computePlanBillingPricing(
  planId: string,
  requestedCycle?: string | null,
  requestedMonths?: number
): ComputedPlanBillingPricing {
  const rules = getEffectiveMembershipPlanRules();
  const targetPlan = (rules[planId] ? planId : 'sovereign_enterprise') as CanonicalPlanType;
  const rule = rules[targetPlan] || MEMBERSHIP_PLAN_RULES.sovereign_enterprise;

  const upperCycle = String(requestedCycle || '').trim().toUpperCase();
  const allowedCycles = new Set<MembershipInfo['billingCycle']>([
    ...(rule.allowedCycles || []),
    'MONTHLY',
    'ANNUAL',
  ]);
  const billingCycle: MembershipInfo['billingCycle'] =
    upperCycle === 'MONTHLY' || upperCycle === 'ANNUAL' || upperCycle === 'LIFETIME'
      ? allowedCycles.has(upperCycle as MembershipInfo['billingCycle'])
        ? (upperCycle as MembershipInfo['billingCycle'])
        : 'MONTHLY'
      : rule.allowedCycles?.[0] || 'MONTHLY';

  const monthlyPriceInr = Math.max(0, Math.round(Number(rule.priceInr || 0)));
  const annualDiscountPercent = Math.max(
    0,
    Math.min(90, Number(rule.annualDiscountPercent ?? 20))
  );
  const annualGrossInr = monthlyPriceInr * 12;
  const annualPayableInr =
    monthlyPriceInr <= 0
      ? 0
      : annualDiscountPercent > 0
        ? Math.round((annualGrossInr * (100 - annualDiscountPercent)) / 100)
        : annualGrossInr;
  const effectiveMonthlyOnAnnualInr = Math.round(annualPayableInr / 12);

  let durationMonths = 1;
  let amountInr = monthlyPriceInr;
  if (billingCycle === 'LIFETIME') {
    durationMonths = Math.max(12, rule.maxDurationMonths || 120);
    amountInr = monthlyPriceInr <= 0 ? 0 : Math.round(annualPayableInr * 2);
  } else if (billingCycle === 'ANNUAL') {
    const reqM =
      typeof requestedMonths === 'number' && requestedMonths >= 12
        ? Math.round(requestedMonths)
        : 12;
    durationMonths = Math.max(12, Math.min(rule.maxDurationMonths || 24, reqM));
    amountInr = Math.round(annualPayableInr * (durationMonths / 12));
  } else {
    const reqM =
      typeof requestedMonths === 'number' && requestedMonths > 0
        ? Math.round(requestedMonths)
        : 1;
    durationMonths = Math.max(1, Math.min(rule.maxDurationMonths || 24, reqM));
    amountInr = monthlyPriceInr * durationMonths;
  }

  return {
    planType: targetPlan,
    rule,
    billingCycle,
    durationMonths,
    monthlyPriceInr,
    annualGrossInr,
    annualDiscountPercent,
    annualPayableInr,
    effectiveMonthlyOnAnnualInr,
    amountInr,
    amountPaise: Math.round(amountInr * 100),
    isFree: amountInr <= 0,
  };
}

function isPaidPlanType(planType?: string): boolean {
  const k = String(planType || '').toLowerCase();
  if (!k) return false;
  return k !== 'starter' && k !== 'sovereign_free_0_comm';
}

function promoteQueuedPlansIfDue(record: StoreKycRecord): StoreKycRecord {
  const m = record.membership;
  if (!m || !Array.isArray(m.queuedPlans) || m.queuedPlans.length === 0) return record;
  const nowMs = Date.now();
  const queue = [...m.queuedPlans];
  let current = { ...m };
  let promotedAny = false;
  let lastPromotedLabel = '';

  while (queue.length > 0) {
    const expMs = new Date(current.expiresAt).getTime();
    if (!Number.isNaN(expMs) && expMs > nowMs) break;
    const next = queue.shift()!;
    const rules = getEffectiveMembershipPlanRules();
    const rule = rules[next.planType] || rules.PRO_MERCHANT || MEMBERSHIP_PLAN_RULES.PRO_MERCHANT;
    const nextStartMs = !Number.isNaN(expMs) && expMs > 0 ? expMs : nowMs;
    const nextStart = new Date(nextStartMs);
    const nextExp = new Date(nextStart);
    nextExp.setMonth(nextExp.getMonth() + Math.max(1, next.durationMonths || 1));
    current = {
      planType: next.planType,
      planLabel: next.planLabel || rule.label || PLAN_LABELS[next.planType] || next.planType,
      billingCycle: next.billingCycle,
      durationMonths: next.durationMonths,
      startedAt: nextStart.toISOString(),
      expiresAt: nextExp.toISOString(),
      daysRemaining: computeDaysRemaining(nextExp.toISOString()),
      autoRenew: current.autoRenew,
      commissionRate: Number(rule.platformFeePercent ?? 0),
      status: 'ACTIVE',
      queuedPlans: queue,
    };
    promotedAny = true;
    lastPromotedLabel = current.planLabel;
  }

  if (!promotedAny) return record;
  record.membership = { ...current, queuedPlans: queue };
  const persisted = persistRecord(record);
  try {
    pushStoreAlertNotification(record.storeId, {
      source: 'SYSTEM',
      severity: 'SUCCESS',
      title: 'Queued Plan Auto-Activated',
      message: `${lastPromotedLabel} is now active automatically after your previous plan ended.`,
      actionUrl: '/seller/kyc',
    });
  } catch {}
  return persisted;
}

export async function getDashboardMembershipSummary(rawStoreId: string) {
  const loaded = await getStoreKyc(rawStoreId);
  const record = promoteQueuedPlansIfDue(loaded);
  const m = record.membership;
  const rules = getEffectiveMembershipPlanRules();
  const rule = rules[m.planType] || rules.sovereign_enterprise || MEMBERSHIP_PLAN_RULES.sovereign_enterprise;
  const remainingDays = computeDaysRemaining(m.expiresAt);
  const subDate = (m.startedAt || new Date().toISOString()).slice(0, 10);
  const expDate = (m.expiresAt || new Date(Date.now() + 365 * 86400000).toISOString()).slice(0, 10);
  const queuedPlans = Array.isArray(m.queuedPlans) ? m.queuedPlans : [];
  return {
    storeId: record.storeId,
    planName: m.planLabel || rule.label,
    planBadge: rule.badge,
    status: m.status === 'EXPIRED' ? 'EXPIRED' : 'ACTIVE PLAN',
    subscriptionDate: subDate,
    expiryDate: expDate,
    remainingDays,
    currency: 'INR',
    queuedPlans,
    membership: {
      planId: m.planType,
      planName: m.planLabel || rule.label,
      badge: rule.badge,
      storeId: record.storeId,
      status: m.status === 'EXPIRED' ? 'EXPIRED' : 'ACTIVE PLAN',
      subscriptionDate: subDate,
      expiryDate: expDate,
      remainingDays,
      platformFeePercent: rule.platformFeePercent,
      aiAgentsCount: rule.aiAgentsCount,
      billingCycle: m.billingCycle,
      durationMonths: m.durationMonths,
      autoRenew: m.autoRenew,
      skuLimit: rule.skuLimit,
      queuedPlans,
    },
  };
}

export async function renewDashboardMembership(
  rawStoreId: string,
  extendMonths = 12,
  paymentGatewayId?: string
) {
  const record = await getStoreKyc(rawStoreId);
  const rules = getEffectiveMembershipPlanRules();
  const rule = rules[record.membership.planType] || rules.sovereign_enterprise || MEMBERSHIP_PLAN_RULES.sovereign_enterprise;
  const currentExp = new Date(record.membership.expiresAt || Date.now());
  const base = Number.isNaN(currentExp.getTime()) || currentExp < new Date() ? new Date() : currentExp;
  const monthsToAdd = Math.max(1, Math.min(rule.maxDurationMonths, Math.round(extendMonths)));
  const newExp = new Date(base);
  newExp.setMonth(newExp.getMonth() + monthsToAdd);

  let platformGatewayLabel: string | undefined;
  if (paymentGatewayId) {
    try {
      const { listPlatformSubscriptionPaymentGateways } = await import('./payment-gateways-service');
      const platformGateways = await listPlatformSubscriptionPaymentGateways();
      const matchedGw = platformGateways.find((g) => g.id === paymentGatewayId);
      platformGatewayLabel = matchedGw
        ? `${matchedGw.name} (${matchedGw.mode}) · SuperAdmin Pipeline`
        : `${paymentGatewayId} · SuperAdmin Pipeline`;
    } catch {}
  }

  const pricing = computePlanBillingPricing(
    record.membership.planType,
    monthsToAdd >= 12 ? 'ANNUAL' : 'MONTHLY',
    monthsToAdd
  );

  record.membership = {
    ...record.membership,
    durationMonths: Math.min(rule.maxDurationMonths, (record.membership.durationMonths || 0) + monthsToAdd),
    expiresAt: newExp.toISOString(),
    daysRemaining: computeDaysRemaining(newExp.toISOString()),
    status: 'ACTIVE',
  };
  const persisted = persistRecord(record);
  try {
    recordPlanSubscriptionTransaction(record.storeId, {
      planType: persisted.membership.planType,
      planLabel: persisted.membership.planLabel,
      billingCycle: persisted.membership.billingCycle,
      durationMonths: monthsToAdd,
      amountInr: pricing.amountInr,
      actionLabel: 'Plan Renewed',
      ownerEmail: persisted.owner?.email,
      storeName: persisted.storeName,
      paymentMethod: platformGatewayLabel,
    });
    invalidateAdminTransactionsCache();
    invalidateAdminEscrowCache();
  } catch {}
  try {
    pushStoreAlertNotification(record.storeId, {
      source: 'SYSTEM',
      severity: 'SUCCESS',
      title: 'Membership Renewed',
      message: `${persisted.membership.planLabel} extended until ${persisted.membership.expiresAt.slice(0, 10)}.`,
      actionUrl: '/seller/kyc',
    });
  } catch {}
  return getDashboardMembershipSummary(persisted.storeId);
}

export async function upgradeDashboardMembership(
  rawStoreId: string,
  planId: CanonicalPlanType,
  billingCycle?: MembershipInfo['billingCycle'],
  paymentGatewayId?: string
) {
  const pricing = computePlanBillingPricing(planId, billingCycle);
  const targetPlan = pricing.planType;
  const cycle = pricing.billingCycle;
  const dur = pricing.durationMonths;

  let platformGatewayLabel: string | undefined;
  if (paymentGatewayId) {
    try {
      const { listPlatformSubscriptionPaymentGateways } = await import('./payment-gateways-service');
      const platformGateways = await listPlatformSubscriptionPaymentGateways();
      const matchedGw = platformGateways.find((g) => g.id === paymentGatewayId);
      platformGatewayLabel = matchedGw
        ? `${matchedGw.name} (${matchedGw.mode}) · SuperAdmin Pipeline`
        : `${paymentGatewayId} · SuperAdmin Pipeline`;
    } catch {}
  }

  await updateStoreMembership(rawStoreId, {
    planType: targetPlan,
    billingCycle: cycle,
    durationMonths: dur,
    renewNow: true,
    paymentMethod: platformGatewayLabel,
    paidAmountInr: pricing.amountInr,
  } as any);
  return getDashboardMembershipSummary(rawStoreId);
}

function readAllKyc(): Record<string, StoreKycRecord> {
  try {
    if (!fs.existsSync(KYC_FILE)) return {};
    const raw = fs.readFileSync(KYC_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

let cachedKycListAt = 0;
let cachedKycListData: StoreKycRecord[] | null = null;
let inFlightKycList: Promise<StoreKycRecord[]> | null = null;

export function invalidateKycRecordsCache(): void {
  cachedKycListAt = 0;
  cachedKycListData = null;
}

function writeAllKyc(map: Record<string, StoreKycRecord>): void {
  const dir = path.dirname(KYC_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(KYC_FILE, JSON.stringify(map, null, 2), 'utf-8');
  invalidateKycRecordsCache();
  emitRealtimeEvent({ table: 'sellers', eventType: 'UPDATE', storeId: null, recordId: 'kyc' });
}

export function maskAccountNumber(acc: string): string {
  const clean = String(acc || '').replace(/\s+/g, '');
  if (!clean) return '';
  if (clean.length <= 4) return clean;
  return `${'•'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export function isValidPan(pan: string): boolean {
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(pan || '').trim().toUpperCase());
}

export function isValidIfsc(ifsc: string): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(ifsc || '').trim().toUpperCase());
}

export function computeDaysRemaining(expiresAt: string, now = new Date()): number {
  const exp = new Date(expiresAt).getTime();
  if (Number.isNaN(exp)) return 0;
  return Math.max(0, Math.ceil((exp - now.getTime()) / (1000 * 60 * 60 * 24)));
}

export function computeKycReadiness(record: StoreKycRecord): number {
  let score = 0;
  if (record.owner.fullName && record.owner.email && record.owner.phone) score += 15;
  if (isValidPan(record.owner.panNumber)) score += 15;
  if (record.owner.profilePhotoUrl) score += 10;
  if (record.bank.accountHolderName && record.bank.accountNumber && isValidIfsc(record.bank.ifscCode)) {
    score += 20;
  }
  if (record.bank.upiId && record.bank.upiId.includes('@')) score += 5;
  if (record.locations.length > 0) score += 10;

  const coreTypes: KycDocType[] = ['PAN_CARD', 'AADHAAR_FRONT', 'AADHAAR_BACK', 'CANCELLED_CHEQUE'];
  const uploadedDocs = record.documents.filter((d) => Boolean(d.url));
  const coreUploaded = uploadedDocs.filter((d) => coreTypes.includes(d.docType)).length;
  const optionalUploaded = uploadedDocs.filter((d) => d.docType === 'GST_CERTIFICATE' || d.docType === 'SHOP_ESTABLISHMENT').length;
  const docPoints = Math.min(25, Math.round((coreUploaded / coreTypes.length) * 25) + optionalUploaded * 2);
  score += docPoints;
  return Math.min(100, score);
}

function buildDefaultRecord(storeId: string, storeName: string, ownerEmail = ''): StoreKycRecord {
  const now = new Date();
  const starterDays = 120;
  const exp = new Date(now.getTime() + starterDays * 24 * 60 * 60 * 1000);

  const record: StoreKycRecord = {
    storeId,
    storeName,
    verificationStatus: 'ACTION_REQUIRED',
    readinessScore: 25,
    owner: {
      fullName: `${storeName} Merchant`,
      email: ownerEmail || `${storeId}@sellerhub.in`,
      phone: '',
      designation: 'Proprietor / Founder',
      dob: '',
      panNumber: '',
      aadhaarLast4: '',
      profilePhotoUrl: '',
    },
    bank: {
      accountHolderName: storeName,
      bankName: '',
      branchName: '',
      accountNumber: '',
      accountNumberMasked: '',
      ifscCode: '',
      accountType: 'CURRENT',
      upiId: `${storeId}@okaxis`,
      settlementCycle: 'DAILY_T1',
      autoSettlementEnabled: true,
      verified: false,
    },
    documents: [],
    locations: [
      {
        id: `loc_${storeId}_primary`,
        label: `${storeName} Primary Hub`,
        type: 'PRIMARY_STORE',
        addressLine1: '',
        city: '',
        state: '',
        pincode: '',
        country: 'India',
        phone: '',
        isDefault: true,
        createdAt: now.toISOString(),
      },
    ],
    membership: {
      planType: 'starter',
      planLabel: 'Starter Plan (120 Days Free)',
      billingCycle: 'MONTHLY',
      durationMonths: 4,
      startedAt: now.toISOString(),
      expiresAt: exp.toISOString(),
      daysRemaining: starterDays,
      autoRenew: true,
      commissionRate: 0,
      status: 'ACTIVE',
    },
    updatedAt: now.toISOString(),
  };

  record.readinessScore = computeKycReadiness(record);
  return record;
}

export async function activateStarterPlanOnRegistration(
  rawStoreId: string,
  storeName: string,
  ownerEmail: string,
  phone = ''
): Promise<StoreKycRecord> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const now = new Date();
  const starterDays = 120;
  const exp = new Date(now.getTime() + starterDays * 24 * 60 * 60 * 1000);
  const record = await getStoreKyc(storeId);
  if (storeName) record.storeName = storeName;
  if (ownerEmail) record.owner.email = ownerEmail;
  if (phone) record.owner.phone = phone;
  record.membership = {
    planType: 'starter',
    planLabel: 'Starter Plan (120 Days Free)',
    billingCycle: 'MONTHLY',
    durationMonths: 4,
    startedAt: now.toISOString(),
    expiresAt: exp.toISOString(),
    daysRemaining: starterDays,
    autoRenew: true,
    commissionRate: 0,
    status: 'ACTIVE',
  };
  const persisted = persistRecord(record);
  try {
    pushStoreAlertNotification(persisted.storeId, {
      source: 'SYSTEM',
      severity: 'SUCCESS',
      title: 'Starter Plan Activated (120 Days)',
      message: `Your default Starter Plan is auto-activated for ${starterDays} days (valid until ${exp.toISOString().slice(0, 10)}).`,
      actionUrl: '/seller/kyc',
    });
  } catch {}
  return persisted;
}

export async function getStoreKyc(rawStoreId: string): Promise<StoreKycRecord> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllKyc();

  if (all[storeId]) {
    const rec = all[storeId];
    rec.membership.daysRemaining = computeDaysRemaining(rec.membership.expiresAt);
    rec.membership.status =
      rec.membership.daysRemaining <= 0
        ? 'EXPIRED'
        : rec.membership.daysRemaining <= 30
          ? 'EXPIRING_SOON'
          : 'ACTIVE';
    rec.readinessScore = computeKycReadiness(rec);
    return rec;
  }

  // Hydrate from Supabase before synthesizing a default record (protects against Render sleep/restart)
  if (!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1') {
    try {
      const cloudList = await fetchAllKycAndMembershipsFromSupabase(true);
      const match = cloudList.find(
        (c) => normalizeTenantStoreId(c.storeId, '') === storeId
      );
      if (match) {
        const hydrated = buildDefaultRecord(storeId, match.storeName || storeId, match.owner?.email || '');
        hydrated.verificationStatus = (match.verificationStatus as any) || hydrated.verificationStatus;
        hydrated.owner = { ...hydrated.owner, ...(match.owner || {}) };
        hydrated.bank = { ...hydrated.bank, ...(match.bank || {}) };
        if (Array.isArray(match.documents) && match.documents.length > 0) hydrated.documents = match.documents;
        if (Array.isArray(match.locations) && match.locations.length > 0) hydrated.locations = match.locations;
        if (match.membership) hydrated.membership = { ...hydrated.membership, ...(match.membership as any) };
        if (match.adminReview) hydrated.adminReview = match.adminReview as any;
        if (match.submittedAt) hydrated.submittedAt = match.submittedAt;
        hydrated.readinessScore = computeKycReadiness(hydrated);
        all[storeId] = hydrated;
        writeAllKyc(all);
        return hydrated;
      }
    } catch {}
  }

  let storeName = storeId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  let ownerEmail = '';

  try {
    const dbStore = await prisma.store.findFirst({
      where: { OR: [{ id: storeId }, { slug: storeId }] },
    });
    if (dbStore) {
      storeName = dbStore.name || storeName;
      ownerEmail = dbStore.ownerEmail || '';
    }
    const settings = await settingsService.get(undefined, storeId);
    if (settings?.storeName) storeName = settings.storeName;
  } catch {
    // ignore db lookup fallback
  }

  const created = buildDefaultRecord(storeId, storeName, ownerEmail);
  all[storeId] = created;
  writeAllKyc(all);
  return created;
}

let kycLastMutatedAt = 0;
export function getKycLastMutatedAt(): number {
  return kycLastMutatedAt;
}

function persistRecord(record: StoreKycRecord): StoreKycRecord {
  record.readinessScore = computeKycReadiness(record);
  record.membership.daysRemaining = computeDaysRemaining(record.membership.expiresAt);
  record.membership.status =
    record.membership.daysRemaining <= 0
      ? 'EXPIRED'
      : record.membership.daysRemaining <= 30
        ? 'EXPIRING_SOON'
        : 'ACTIVE';
  // Admin review (when present) is authoritative over computed status.
  if (record.adminReview?.status === 'APPROVED') {
    record.verificationStatus = 'VERIFIED';
  } else if (record.adminReview?.status === 'REJECTED') {
    record.verificationStatus = 'ACTION_REQUIRED';
  } else if (record.readinessScore >= 85 && record.bank.verified) {
    record.verificationStatus = 'VERIFIED';
  } else if (record.submittedAt) {
    record.verificationStatus = 'IN_REVIEW';
  }
  record.updatedAt = new Date().toISOString();
  kycLastMutatedAt = Date.now();
  const all = readAllKyc();
  all[record.storeId] = record;
  writeAllKyc(all);
  syncKycToBuilderBlueprintSilently(record);
  invalidateSupabaseKycCache();
  if (!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1') {
    void syncKycAndMembershipToSupabase(record).catch(() => undefined);
  }
  return record;
}

const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

function buildPublicKycPayload(record: StoreKycRecord) {
  return {
    ...getBuyerStoreKycTrustBadge(record.storeId, record),
    membership: {
      planType: record.membership.planType,
      planLabel: record.membership.planLabel,
      billingCycle: record.membership.billingCycle,
      durationMonths: record.membership.durationMonths,
      expiresAt: record.membership.expiresAt,
      daysRemaining: record.membership.daysRemaining,
      status: record.membership.status,
    },
    locations: (record.locations || []).map((l) => ({
      id: l.id,
      label: l.label,
      type: l.type,
      city: l.city,
      state: l.state,
      pincode: l.pincode,
      country: l.country,
      isDefault: l.isDefault,
    })),
  };
}

export function writeKycToPublishedDir(rawStoreId: string, outputDir: string): void {
  try {
    const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
    const rec = readAllKyc()[storeId];
    if (!rec) return;
    const dataDir = path.join(outputDir, 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    const pub = buildPublicKycPayload(rec);
    fs.writeFileSync(path.join(dataDir, 'kyc-trust.json'), JSON.stringify(pub, null, 2), 'utf-8');
    const settingsPath = path.join(dataDir, 'settings.json');
    if (fs.existsSync(settingsPath)) {
      try {
        const sJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
        sJson.kycBadge = pub;
        fs.writeFileSync(settingsPath, JSON.stringify(sJson, null, 2), 'utf-8');
      } catch {}
    }
  } catch {}
}

function syncKycToBuilderBlueprintSilently(record: StoreKycRecord): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${record.storeId}.json`);
    if (fs.existsSync(bpPath)) {
      const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
      const pub = buildPublicKycPayload(record);
      bp.kycBadge = pub;
      bp.locations = pub.locations;
      bp.membership = pub.membership;
      fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
    }
    const pubDir = path.join(PUBLISHED_DIR, record.storeId);
    if (fs.existsSync(pubDir)) {
      writeKycToPublishedDir(record.storeId, pubDir);
    }
  } catch {
    // non-blocking builder/published sync
  }
}

export function getBuyerStoreKycTrustBadge(rawStoreId: string, preloaded?: StoreKycRecord) {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const rec = preloaded || readAllKyc()[storeId];
  return {
    storeId,
    storeName: rec?.storeName || storeId,
    verificationStatus: rec?.verificationStatus || 'IN_REVIEW',
    isVerifiedMerchant: rec?.verificationStatus === 'VERIFIED',
    bankVerified: Boolean(rec?.bank?.verified),
    membershipTier: rec?.membership?.planType || 'PRO',
    membershipStatus: rec?.membership?.status || 'ACTIVE',
    locationsCount: (rec?.locations || []).length,
    updatedAt: rec?.updatedAt || new Date().toISOString(),
  };
}

export async function saveKycOwnerInfo(
  rawStoreId: string,
  patch: Partial<KycOwnerInfo>
): Promise<StoreKycRecord> {
  const record = await getStoreKyc(rawStoreId);
  // Identity edits invalidate any prior admin approval/rejection.
  delete record.adminReview;
  const panUpper = patch.panNumber !== undefined
    ? String(patch.panNumber).trim().toUpperCase()
    : record.owner.panNumber;

  if (panUpper && !isValidPan(panUpper)) {
    throw new Error('Invalid PAN format. Expected 10 characters like ABCDE1234F.');
  }

  record.owner = {
    ...record.owner,
    ...(patch.fullName !== undefined ? { fullName: String(patch.fullName).trim() } : {}),
    ...(patch.email !== undefined ? { email: String(patch.email).trim() } : {}),
    ...(patch.phone !== undefined ? { phone: String(patch.phone).trim() } : {}),
    ...(patch.designation !== undefined ? { designation: String(patch.designation).trim() } : {}),
    ...(patch.dob !== undefined ? { dob: String(patch.dob).trim() } : {}),
    panNumber: panUpper,
    ...(patch.aadhaarLast4 !== undefined
      ? { aadhaarLast4: String(patch.aadhaarLast4).replace(/\D/g, '').slice(-4) }
      : {}),
    ...(patch.profilePhotoUrl !== undefined ? { profilePhotoUrl: patch.profilePhotoUrl } : {}),
    ...(patch.photoOriginalKb !== undefined ? { photoOriginalKb: patch.photoOriginalKb } : {}),
    ...(patch.photoCompressedKb !== undefined ? { photoCompressedKb: patch.photoCompressedKb } : {}),
    ...(patch.photoSavedPercent !== undefined ? { photoSavedPercent: patch.photoSavedPercent } : {}),
  };

  return persistRecord(record);
}

export async function saveKycBankSettings(
  rawStoreId: string,
  patch: Partial<KycBankSettings>
): Promise<StoreKycRecord> {
  const record = await getStoreKyc(rawStoreId);
  // Bank edits invalidate any prior admin approval/rejection.
  delete record.adminReview;
  const ifsc = patch.ifscCode !== undefined
    ? String(patch.ifscCode).trim().toUpperCase()
    : record.bank.ifscCode;

  if (ifsc && !isValidIfsc(ifsc)) {
    throw new Error('Invalid IFSC code. Expected 11 characters like HDFC0001234.');
  }

  const rawAcc =
    patch.accountNumber !== undefined && !patch.accountNumber.includes('•')
      ? String(patch.accountNumber).replace(/\s+/g, '')
      : record.bank.accountNumber;
  const holderName =
    patch.accountHolderName !== undefined
      ? String(patch.accountHolderName).trim()
      : record.bank.accountHolderName;

  if (!holderName) {
    throw new Error('Account holder name is required to verify bank account.');
  }
  if (!rawAcc || rawAcc.length < 6) {
    throw new Error('Valid bank account number (minimum 6 digits) is required.');
  }
  if (!ifsc || !isValidIfsc(ifsc)) {
    throw new Error('Valid 11-character IFSC code (e.g. HDFC0001234) is required.');
  }

  const masked = rawAcc ? maskAccountNumber(rawAcc) : record.bank.accountNumberMasked;
  const verified = Boolean(rawAcc && ifsc && isValidIfsc(ifsc) && holderName);

  record.bank = {
    ...record.bank,
    accountHolderName: holderName,
    ...(patch.bankName !== undefined ? { bankName: String(patch.bankName).trim() } : {}),
    ...(patch.branchName !== undefined ? { branchName: String(patch.branchName).trim() } : {}),
    accountNumber: rawAcc,
    accountNumberMasked: masked,
    ifscCode: ifsc,
    ...(patch.accountType ? { accountType: patch.accountType === 'SAVINGS' ? 'SAVINGS' : 'CURRENT' } : {}),
    ...(patch.upiId !== undefined ? { upiId: String(patch.upiId).trim() } : {}),
    ...(patch.settlementCycle ? { settlementCycle: patch.settlementCycle } : {}),
    ...(typeof patch.autoSettlementEnabled === 'boolean' ? { autoSettlementEnabled: patch.autoSettlementEnabled } : {}),
    verified,
    verifiedAt: verified ? new Date().toISOString() : record.bank.verifiedAt,
  };

  // Silently sync verified bank destination to Seller Wallet payout accounts
  if (verified && rawAcc && ifsc) {
    try {
      savePayoutAccount(record.storeId, {
        type: 'BANK',
        bankName: record.bank.bankName || 'Verified Merchant Bank',
        accountHolder: record.bank.accountHolderName,
        accountNumber: rawAcc,
        ifsc,
        makeDefault: true,
      });
    } catch {
      // non-fatal wallet sync
    }
    try {
      pushStoreAlertNotification(record.storeId, {
        source: 'SYSTEM',
        severity: 'SUCCESS',
        title: 'Bank Account Verified & Mapped',
        message: `${record.bank.bankName || 'Bank'} (${masked}) verified and synced with Wallet & Admin.`,
        actionUrl: '/seller/kyc',
      });
    } catch {}
  }

  return persistRecord(record);
}

export async function recordKycDocumentUpload(
  rawStoreId: string,
  doc: {
    docType: KycDocType;
    url: string;
    fileName: string;
    mimeType: string;
    originalSizeKb: number;
    compressedSizeKb: number;
    savedPercent: number;
    lossless: boolean;
  }
): Promise<StoreKycRecord> {
  const record = await getStoreKyc(rawStoreId);

  if (doc.docType === 'OWNER_PHOTO') {
    record.owner.profilePhotoUrl = doc.url;
    record.owner.photoOriginalKb = doc.originalSizeKb;
    record.owner.photoCompressedKb = doc.compressedSizeKb;
    record.owner.photoSavedPercent = doc.savedPercent;
  }

  const entry: KycDocumentRecord = {
    docType: doc.docType,
    label: DOC_LABELS[doc.docType] || doc.docType,
    url: doc.url,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    originalSizeKb: doc.originalSizeKb,
    compressedSizeKb: doc.compressedSizeKb,
    savedPercent: doc.savedPercent,
    lossless: doc.lossless,
    status: 'VERIFIED',
    uploadedAt: new Date().toISOString(),
  };

  const idx = record.documents.findIndex((d) => d.docType === doc.docType);
  if (idx >= 0) {
    record.documents[idx] = entry;
  } else {
    record.documents.unshift(entry);
  }

  return persistRecord(record);
}

export async function addStoreLocation(
  rawStoreId: string,
  input: {
    label: string;
    type?: 'PRIMARY_STORE' | 'WAREHOUSE' | 'PICKUP_HUB';
    addressLine1: string;
    city: string;
    state: string;
    pincode: string;
    country?: string;
    phone?: string;
    isDefault?: boolean;
  }
): Promise<StoreKycRecord> {
  const record = await getStoreKyc(rawStoreId);
  if (!input.label?.trim() || !input.city?.trim() || !input.pincode?.trim()) {
    throw new Error('Location label, city, and pincode are required.');
  }

  const makeDefault = Boolean(input.isDefault) || record.locations.length === 0;
  if (makeDefault) {
    record.locations.forEach((l) => {
      l.isDefault = false;
    });
  }

  record.locations.unshift({
    id: `loc_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
    label: input.label.trim(),
    type: input.type || 'WAREHOUSE',
    addressLine1: (input.addressLine1 || '').trim(),
    city: input.city.trim(),
    state: (input.state || '').trim(),
    pincode: input.pincode.trim(),
    country: (input.country || 'India').trim(),
    phone: (input.phone || '').trim(),
    isDefault: makeDefault,
    createdAt: new Date().toISOString(),
  });

  return persistRecord(record);
}

export async function updateStoreLocation(
  rawStoreId: string,
  locationId: string,
  patch: {
    label?: string;
    type?: 'PRIMARY_STORE' | 'WAREHOUSE' | 'PICKUP_HUB';
    addressLine1?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
    phone?: string;
    isDefault?: boolean;
  }
): Promise<StoreKycRecord> {
  const record = await getStoreKyc(rawStoreId);
  const target = record.locations.find((l) => l.id === locationId);
  if (!target) throw new Error('Store location not found.');

  if (patch.label !== undefined) {
    if (!patch.label.trim()) throw new Error('Location label is required.');
    target.label = patch.label.trim();
  }
  if (patch.type) target.type = patch.type;
  if (patch.addressLine1 !== undefined) target.addressLine1 = patch.addressLine1.trim();
  if (patch.city !== undefined) {
    if (!patch.city.trim()) throw new Error('City is required.');
    target.city = patch.city.trim();
  }
  if (patch.state !== undefined) target.state = patch.state.trim();
  if (patch.pincode !== undefined) {
    if (!patch.pincode.trim()) throw new Error('Pincode is required.');
    target.pincode = patch.pincode.trim();
  }
  if (patch.country !== undefined) target.country = patch.country.trim() || 'India';
  if (patch.phone !== undefined) target.phone = patch.phone.trim();
  if (patch.isDefault) {
    record.locations.forEach((l) => {
      l.isDefault = l.id === locationId;
    });
  }

  return persistRecord(record);
}

export async function removeStoreLocation(rawStoreId: string, locationId: string): Promise<StoreKycRecord> {
  const record = await getStoreKyc(rawStoreId);
  record.locations = record.locations.filter((l) => l.id !== locationId);
  if (record.locations.length > 0 && !record.locations.some((l) => l.isDefault)) {
    record.locations[0].isDefault = true;
  }
  return persistRecord(record);
}

export async function setDefaultStoreLocation(rawStoreId: string, locationId: string): Promise<StoreKycRecord> {
  const record = await getStoreKyc(rawStoreId);
  const found = record.locations.find((l) => l.id === locationId);
  if (!found) throw new Error('Store location not found.');
  record.locations.forEach((l) => {
    l.isDefault = l.id === locationId;
  });
  return persistRecord(record);
}

export async function updateStoreMembership(
  rawStoreId: string,
  input: {
    planType?: MembershipInfo['planType'];
    billingCycle?: MembershipInfo['billingCycle'];
    durationMonths?: number;
    autoRenew?: boolean;
    renewNow?: boolean;
  }
): Promise<StoreKycRecord> {
  const loadedRecord = await getStoreKyc(rawStoreId);
  const record = promoteQueuedPlansIfDue(loadedRecord);
  const rules = getEffectiveMembershipPlanRules();
  const planType =
    input.planType && rules[input.planType]
      ? input.planType
      : record.membership.planType;
  const planRule = rules[planType] || rules.PRO_MERCHANT || MEMBERSHIP_PLAN_RULES.PRO_MERCHANT;

  let billingCycle = input.billingCycle || record.membership.billingCycle;
  if (!planRule.allowedCycles.includes(billingCycle)) {
    billingCycle = planRule.allowedCycles[0];
  }

  const pricing = computePlanBillingPricing(
    planType,
    billingCycle,
    input.durationMonths
  );
  const effectiveDurationMonths = Math.max(1, Math.min(planRule.maxDurationMonths, pricing.durationMonths));
  const resolvedCycle = pricing.billingCycle;

  // If the seller already has an active PAID plan with time remaining and is purchasing another PAID plan,
  // queue the new plan so it auto-activates seamlessly when the current/last queued plan expires.
  const currentExpMs = new Date(record.membership.expiresAt || '').getTime();
  const hasActivePaidPlan =
    isPaidPlanType(record.membership.planType) &&
    record.membership.status !== 'EXPIRED' &&
    !Number.isNaN(currentExpMs) &&
    currentExpMs > Date.now();
  const queueRequested = (input as any).queueIfActive !== false && Boolean(input.renewNow);

  if (hasActivePaidPlan && isPaidPlanType(planType) && queueRequested) {
    const existingQueue = Array.isArray(record.membership.queuedPlans) ? [...record.membership.queuedPlans] : [];
    const lastQueuedExpMs =
      existingQueue.length > 0 ? new Date(existingQueue[existingQueue.length - 1].expiresAt).getTime() : NaN;
    const anchorMs = !Number.isNaN(lastQueuedExpMs) && lastQueuedExpMs > currentExpMs ? lastQueuedExpMs : currentExpMs;
    const qStart = new Date(anchorMs);
    const qEnd = new Date(qStart);
    qEnd.setMonth(qEnd.getMonth() + effectiveDurationMonths);

    const queuedEntry: QueuedMembershipPlan = {
      id: `qplan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      planType,
      planLabel: planRule.label || PLAN_LABELS[planType] || planType,
      billingCycle: resolvedCycle,
      durationMonths: effectiveDurationMonths,
      startsAt: qStart.toISOString(),
      expiresAt: qEnd.toISOString(),
      paidAmountInr:
        typeof (input as any).paidAmountInr === 'number'
          ? Number((input as any).paidAmountInr)
          : pricing.amountInr,
      paymentMethod: (input as any).paymentMethod,
      queuedAt: new Date().toISOString(),
    };
    existingQueue.push(queuedEntry);
    record.membership = {
      ...record.membership,
      queuedPlans: existingQueue,
    };
    const persistedQueued = persistRecord(record);
    try {
      recordPlanSubscriptionTransaction(record.storeId, {
        planType: queuedEntry.planType,
        planLabel: queuedEntry.planLabel,
        billingCycle: queuedEntry.billingCycle,
        durationMonths: queuedEntry.durationMonths,
        amountInr: queuedEntry.paidAmountInr || 0,
        actionLabel: 'Plan Queued (Auto-Activates on Expiry)',
        ownerEmail: persistedQueued.owner?.email,
        storeName: persistedQueued.storeName,
        paymentMethod: queuedEntry.paymentMethod,
      });
      invalidateAdminTransactionsCache();
      invalidateAdminEscrowCache();
    } catch {}
    try {
      pushStoreAlertNotification(record.storeId, {
        source: 'SYSTEM',
        severity: 'INFO',
        title: 'Plan Queued for Auto-Activation',
        message: `${queuedEntry.planLabel} (${queuedEntry.durationMonths} mo) is queued and will auto-activate on ${queuedEntry.startsAt.slice(0, 10)}.`,
        actionUrl: '/seller/kyc',
      });
    } catch {}
    return persistedQueued;
  }

  let startedAt = record.membership.startedAt;
  let expiresAt = record.membership.expiresAt;

  if (input.renewNow || input.planType || input.durationMonths || input.billingCycle) {
    const base = new Date();
    startedAt = base.toISOString();
    const expDate = new Date(base);
    expDate.setMonth(expDate.getMonth() + effectiveDurationMonths);
    expiresAt = expDate.toISOString();
  }

  record.membership = {
    planType,
    planLabel: planRule.label || PLAN_LABELS[planType] || planType,
    billingCycle: resolvedCycle,
    durationMonths: effectiveDurationMonths,
    startedAt,
    expiresAt,
    daysRemaining: computeDaysRemaining(expiresAt),
    autoRenew:
      typeof input.autoRenew === 'boolean' ? input.autoRenew : record.membership.autoRenew,
    commissionRate: Number(planRule.platformFeePercent ?? 0),
    status: 'ACTIVE',
  };

  const persisted = persistRecord(record);
  try {
    const recordedAmount =
      typeof (input as any).paidAmountInr === 'number'
        ? Number((input as any).paidAmountInr)
        : pricing.amountInr;
    recordPlanSubscriptionTransaction(record.storeId, {
      planType: persisted.membership.planType,
      planLabel: persisted.membership.planLabel,
      billingCycle: persisted.membership.billingCycle,
      durationMonths: persisted.membership.durationMonths,
      amountInr: recordedAmount,
      actionLabel: input.renewNow ? 'Plan Upgraded / Activated' : 'Plan Updated',
      ownerEmail: persisted.owner?.email,
      storeName: persisted.storeName,
      paymentMethod: (input as any).paymentMethod,
    });
    invalidateAdminTransactionsCache();
    invalidateAdminEscrowCache();
  } catch {}
  try {
    pushStoreAlertNotification(record.storeId, {
      source: 'SYSTEM',
      severity: 'SUCCESS',
      title: 'Membership Plan Updated',
      message: `${persisted.membership.planLabel} (${persisted.membership.billingCycle}, ${persisted.membership.durationMonths} mo) synced across Dashboard, Builder & Admin.`,
      actionUrl: '/seller/kyc',
    });
  } catch {}
  return persisted;
}

export const MANDATORY_KYC_DOC_TYPES: KycDocType[] = [
  'PAN_CARD',
  'AADHAAR_FRONT',
  'AADHAAR_BACK',
  'CANCELLED_CHEQUE',
];

export async function submitKycForVerification(rawStoreId: string): Promise<StoreKycRecord> {
  const record = await getStoreKyc(rawStoreId);
  const uploadedTypes = new Set(
    (record.documents || []).filter((d) => Boolean(d.url)).map((d) => d.docType)
  );
  const missing = MANDATORY_KYC_DOC_TYPES.filter((t) => !uploadedTypes.has(t));
  if (missing.length > 0) {
    const missingNames = missing.map((t) => DOC_LABELS[t] || t).join(', ');
    throw new Error(
      `Please upload all mandatory KYC documents (Aadhaar Front & Back, PAN Card, Cancelled Cheque) before submitting. Missing: ${missingNames}`
    );
  }
  record.submittedAt = new Date().toISOString();
  // Resubmission after rejection clears the rejection; persistRecord then
  // recomputes status (VERIFIED only at readiness>=85 + verified bank).
  if (record.adminReview?.status === 'REJECTED') delete record.adminReview;
  const persisted = persistRecord(record);
  try {
    pushStoreAlertNotification(record.storeId, {
      source: 'ADMIN',
      severity: 'INFO',
      title: 'KYC Dossier Submitted for Review',
      message: `${record.documents.length} document(s) submitted. Current status: ${persisted.verificationStatus}.`,
      actionUrl: '/seller/kyc',
    });
  } catch {}
  return persisted;
}

export async function adminVerifyBankSettings(
  rawStoreId: string,
  verified: boolean,
  note?: string
): Promise<StoreKycRecord> {
  const record = await getStoreKyc(rawStoreId);
  record.bank.verified = Boolean(verified);
  record.bank.verifiedAt = verified ? new Date().toISOString() : undefined;
  if (note) {
    record.adminReview = {
      status: record.adminReview?.status || (verified ? 'APPROVED' : 'REJECTED'),
      note: note.trim(),
      reviewedAt: new Date().toISOString(),
      reviewedBy: 'SellerHub Admin',
    };
  }
  const persisted = persistRecord(record);
  try {
    pushStoreAlertNotification(record.storeId, {
      source: 'ADMIN',
      severity: verified ? 'SUCCESS' : 'WARN',
      title: verified ? 'Admin Verified Store Bank Account' : 'Admin Unverified Bank Account',
      message: note?.trim() || `Bank verification updated by Admin (${record.bank.accountNumberMasked || 'Account'}).`,
      actionUrl: '/seller/kyc',
    });
  } catch {}
  return persisted;
}

export async function listAllKycRecords(): Promise<StoreKycRecord[]> {
  if (!process.env.VITEST && cachedKycListData && Date.now() - cachedKycListAt < 25000) {
    return cachedKycListData;
  }
  if (!process.env.VITEST && inFlightKycList) return inFlightKycList;

  const task = (async () => {
  const all = readAllKyc();
  const outByKey = new Map<string, StoreKycRecord>();

  const localRecs = await Promise.all(Object.keys(all).map((id) => getStoreKyc(id)));
  for (const rec of localRecs) {
    outByKey.set(rec.storeId.toLowerCase(), rec);
  }

  // Merge Prisma SellerKycProfile & Supabase KYC entries in parallel when local JSON is partial
  const [dbProfiles, cloudRows] = await Promise.all([
    (prisma as any).sellerKycProfile?.findMany?.().catch(() => [] as any[]) ?? Promise.resolve([] as any[]),
    (!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1')
      ? fetchAllKycAndMembershipsFromSupabase().catch(() => [] as any[])
      : Promise.resolve([] as any[]),
  ]);

  try {
    if (Array.isArray(dbProfiles)) {
      for (const row of dbProfiles) {
        const key = String(row.storeId || '').trim();
        if (!key || outByKey.has(key.toLowerCase())) continue;
        const base = buildDefaultRecord(key, row.ownerName || key);
        try {
          const parsedBank = JSON.parse(row.bankJson || '{}');
          if (parsedBank && typeof parsedBank === 'object') base.bank = { ...base.bank, ...parsedBank };
        } catch {}
        try {
          const parsedDocs = JSON.parse(row.documentsJson || '[]');
          if (Array.isArray(parsedDocs)) base.documents = parsedDocs;
        } catch {}
        try {
          const parsedLocs = JSON.parse(row.locationsJson || '[]');
          if (Array.isArray(parsedLocs) && parsedLocs.length > 0) base.locations = parsedLocs;
        } catch {}
        try {
          const parsedMem = JSON.parse(row.membershipJson || '{}');
          if (parsedMem && typeof parsedMem === 'object' && parsedMem.planType) {
            base.membership = { ...base.membership, ...parsedMem };
          }
        } catch {}
        if (row.verificationStatus) base.verificationStatus = row.verificationStatus as any;
        base.membership.daysRemaining = computeDaysRemaining(base.membership.expiresAt);
        base.readinessScore = computeKycReadiness(base);
        outByKey.set(key.toLowerCase(), base);
      }
    }
  } catch {}

  try {
    for (const cloud of cloudRows) {
        const key = String(cloud.storeId || '').trim();
        if (!key) continue;
        const existing = outByKey.get(key.toLowerCase());
        if (existing) {
          if (cloud.membership?.planType && !existing.membership?.startedAt) {
            existing.membership = {
              ...existing.membership,
              ...(cloud.membership as any),
              daysRemaining: computeDaysRemaining(String(cloud.membership.expiresAt || existing.membership.expiresAt)),
            };
          }
          continue;
        }
        const hydrated = buildDefaultRecord(
          key,
          cloud.storeName || key,
          String(cloud.owner?.email || '')
        );
        if (cloud.verificationStatus) hydrated.verificationStatus = cloud.verificationStatus as any;
        if (cloud.owner) hydrated.owner = { ...hydrated.owner, ...(cloud.owner as any) };
        if (cloud.bank) hydrated.bank = { ...hydrated.bank, ...(cloud.bank as any) };
        if (Array.isArray(cloud.documents) && cloud.documents.length > 0) hydrated.documents = cloud.documents as any;
        if (Array.isArray(cloud.locations) && cloud.locations.length > 0) hydrated.locations = cloud.locations as any;
        if (cloud.membership && cloud.membership.planType) {
          hydrated.membership = {
            ...hydrated.membership,
            ...(cloud.membership as any),
            daysRemaining: computeDaysRemaining(String(cloud.membership.expiresAt || hydrated.membership.expiresAt)),
          };
        }
        hydrated.membership.status =
          hydrated.membership.daysRemaining <= 0
            ? 'EXPIRED'
            : hydrated.membership.daysRemaining <= 30
              ? 'EXPIRING_SOON'
              : 'ACTIVE';
        hydrated.readinessScore = computeKycReadiness(hydrated);
        outByKey.set(key.toLowerCase(), hydrated);
      }
  } catch {}

  const sorted = Array.from(outByKey.values()).sort((a, b) => (a.readinessScore || 0) - (b.readinessScore || 0));
  if (!process.env.VITEST) {
    cachedKycListData = sorted;
    cachedKycListAt = Date.now();
  }
  return sorted;
  })();

  if (!process.env.VITEST) inFlightKycList = task;
  try {
    return await task;
  } finally {
    if (inFlightKycList === task) inFlightKycList = null;
  }
}

export async function reviewKyc(
  rawStoreId: string,
  decision: 'approve' | 'reject',
  note?: string,
  reviewedBy?: string
): Promise<StoreKycRecord> {
  const record = await getStoreKyc(rawStoreId);
  record.adminReview = {
    status: decision === 'approve' ? 'APPROVED' : 'REJECTED',
    note: note?.trim() || undefined,
    reviewedAt: new Date().toISOString(),
    reviewedBy,
  };
  if (decision === 'approve' && !record.submittedAt) record.submittedAt = new Date().toISOString();
  const persisted = persistRecord(record);
  try {
    pushStoreAlertNotification(record.storeId, {
      source: 'ADMIN',
      severity: decision === 'approve' ? 'SUCCESS' : 'WARN',
      title: decision === 'approve' ? 'KYC Approved by Admin' : 'KYC Action Required (Admin Review)',
      message: note?.trim() || `Admin marked KYC as ${persisted.verificationStatus}.`,
      actionUrl: '/seller/kyc',
    });
  } catch {}
  return persisted;
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildKycCsv(record: StoreKycRecord): string {
  const rows: Array<Array<unknown>> = [
    ['Section', 'Field', 'Value'],
    ['KYC Status', 'Verification Status', record.verificationStatus],
    ['KYC Status', 'Readiness Score (%)', record.readinessScore],
    ['Owner Info', 'Full Name', record.owner.fullName],
    ['Owner Info', 'Email', record.owner.email],
    ['Owner Info', 'Phone', record.owner.phone],
    ['Owner Info', 'PAN Number', record.owner.panNumber],
    ['Owner Info', 'Owner Photo URL', record.owner.profilePhotoUrl],
    ['Bank Settlement', 'Account Holder', record.bank.accountHolderName],
    ['Bank Settlement', 'Bank Name', record.bank.bankName],
    ['Bank Settlement', 'Account Number', record.bank.accountNumberMasked],
    ['Bank Settlement', 'IFSC Code', record.bank.ifscCode],
    ['Bank Settlement', 'UPI ID', record.bank.upiId],
    ['Bank Settlement', 'Settlement Cycle', record.bank.settlementCycle],
    ['Membership', 'Plan Type', record.membership.planLabel],
    ['Membership', 'Billing Cycle', record.membership.billingCycle],
    ['Membership', 'Duration (Months)', record.membership.durationMonths],
    ['Membership', 'Expires At', record.membership.expiresAt],
    ['Membership', 'Days Remaining', record.membership.daysRemaining],
    ...record.locations.map((l, idx) => [
      `Location #${idx + 1}`,
      `${l.label} (${l.type})`,
      `${l.addressLine1}, ${l.city}, ${l.state} - ${l.pincode}`,
    ]),
    ...record.documents.map((d) => [
      'KYC Document',
      d.label,
      `${d.fileName} (${d.compressedSizeKb} KB, saved ${d.savedPercent}%, lossless=${d.lossless})`,
    ]),
  ];
  return rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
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

export function buildKycExcelBuffer(record: StoreKycRecord): Buffer {
  const zip = new AdmZip();

  const overviewRows: Array<Array<string | number>> = [
    ['Domain', 'Field', 'Value'],
    ['Store', 'Store Name', record.storeName],
    ['Store', 'Store ID', record.storeId],
    ['Compliance', 'Verification Status', record.verificationStatus],
    ['Compliance', 'Readiness Score (%)', record.readinessScore],
    ['Owner', 'Full Name', record.owner.fullName],
    ['Owner', 'Email', record.owner.email],
    ['Owner', 'Phone', record.owner.phone],
    ['Owner', 'PAN Number', record.owner.panNumber],
    ['Bank', 'Account Holder', record.bank.accountHolderName],
    ['Bank', 'Bank Name', record.bank.bankName],
    ['Bank', 'Account (Masked)', record.bank.accountNumberMasked],
    ['Bank', 'IFSC Code', record.bank.ifscCode],
    ['Bank', 'UPI ID', record.bank.upiId],
    ['Bank', 'Settlement Cycle', record.bank.settlementCycle],
    ['Membership', 'Plan', record.membership.planLabel],
    ['Membership', 'Duration (Months)', record.membership.durationMonths],
    ['Membership', 'Expiry Date', record.membership.expiresAt.slice(0, 10)],
    ['Membership', 'Days Remaining', record.membership.daysRemaining],
  ];

  const docLocRows: Array<Array<string | number>> = [
    ['Category', 'Label / Type', 'Details / File', 'Original KB', 'Compressed KB', 'Saved %'],
    ...record.locations.map((l) => [
      'Location',
      `${l.label} (${l.type})`,
      `${l.addressLine1}, ${l.city}, ${l.state} - ${l.pincode}`,
      0,
      0,
      0,
    ]),
    ...record.documents.map((d) => [
      'KYC Document',
      d.label,
      `${d.fileName} [${d.status}]`,
      d.originalSizeKb,
      d.compressedSizeKb,
      d.savedPercent,
    ]),
  ];

  zip.addFile(
    '[Content_Types].xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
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
    <sheet name="KYC &amp; Membership" sheetId="1" r:id="rId1"/>
    <sheet name="Documents &amp; Locations" sheetId="2" r:id="rId2"/>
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
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(buildSheetXml(overviewRows), 'utf-8'));
  zip.addFile('xl/worksheets/sheet2.xml', Buffer.from(buildSheetXml(docLocRows), 'utf-8'));
  return zip.toBuffer();
}

function pdfEscape(str: string): string {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function buildKycPdfBuffer(record: StoreKycRecord): Buffer {
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB MERCHANT KYC, BANK & MEMBERSHIP DOSSIER', bold: true, size: 13 },
    {
      text: `Store: ${record.storeName} (${record.storeId})   |   Status: ${record.verificationStatus} (${record.readinessScore}%)`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'OWNER INFORMATION', bold: true, size: 10 },
    { text: `Name: ${record.owner.fullName}   |   Email: ${record.owner.email}`, size: 9 },
    { text: `Phone: ${record.owner.phone || 'N/A'}   |   PAN: ${record.owner.panNumber || 'Pending'}`, size: 9 },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'BANK SETTLEMENT ACCOUNT (STORE OWN AMOUNT TRANSACTIONS)', bold: true, size: 10 },
    { text: `Holder: ${record.bank.accountHolderName}   |   Bank: ${record.bank.bankName || 'N/A'}`, size: 9 },
    {
      text: `Account: ${record.bank.accountNumberMasked || 'Not Set'}   |   IFSC: ${record.bank.ifscCode || 'N/A'}   |   UPI: ${record.bank.upiId}`,
      size: 9,
    },
    { text: `Settlement Cycle: ${record.bank.settlementCycle}   |   Verified: ${record.bank.verified ? 'YES' : 'PENDING'}`, size: 9 },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'MEMBERSHIP & SUBSCRIPTION', bold: true, size: 10 },
    {
      text: `Plan: ${record.membership.planLabel} (${record.membership.billingCycle})   |   Duration: ${record.membership.durationMonths} mo`,
      size: 9,
    },
    {
      text: `Expires: ${record.membership.expiresAt.slice(0, 10)} (${record.membership.daysRemaining} days left)   |   Commission: 0%`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: `STORE LOCATIONS (${record.locations.length}) & KYC DOCUMENTS (${record.documents.length})`, bold: true, size: 10 },
    ...record.locations.slice(0, 8).map((l) => ({
      text: `[LOC] ${l.label} (${l.type}): ${l.addressLine1}, ${l.city}, ${l.state} ${l.pincode}`,
      size: 8,
    })),
    ...record.documents.slice(0, 10).map((d) => ({
      text: `[DOC] ${d.label}: ${d.fileName} (${d.compressedSizeKb} KB, saved ${d.savedPercent}%, ${d.status})`,
      size: 8,
    })),
  ];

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
