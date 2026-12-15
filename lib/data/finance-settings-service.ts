import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';
import { ordersService } from './orders';
import { getStoreWalletSummary } from './wallet-service';
import { getStorePromoDashboard } from './promo-campaign-service';

export type FinancePeriodPreset = '7d' | '30d' | '90d' | 'this_month' | 'last_month' | 'fy_india' | 'all' | 'custom';
export type PriceRoundingRule = 'exact' | 'nearest_1' | 'nearest_9' | 'nearest_99';

export interface FinanceAdjustmentEntry {
  id: string;
  type: 'GST_ITC' | 'PRICE_OVERRIDE' | 'OFFER_SUBSIDY' | 'SETTLEMENT_ADJUSTMENT';
  label: string;
  amountInr: number;
  direction: 'CREDIT' | 'DEBIT';
  date: string;
  notes?: string;
  createdAt: string;
}

export interface StoreFinanceSettingsState {
  storeId: string;
  bankAccount: {
    accountNumber: string;
    ifsc: string;
    accountHolderName: string;
    bankName: string;
  };
  upiId: string;
  payoutCycle: 'instant_t1' | 'instant_t0' | 'weekly';
  gstin: string;
  pan: string;
  legalEntityName: string;
  stateCode: string;
  defaultGstSlabPercent: number;
  pricesIncludeGst: boolean;
  gstTcsDeductions: boolean;
  gstTcsRatePercent: number;
  tds194ORatePercent: number;
  gstCompositionScheme: boolean;
  globalPriceMarkupPercent: number;
  roundingRule: PriceRoundingRule;
  maxPromoDiscountCapPercent: number;
  platformCommissionPercent: number;
  adjustments: FinanceAdjustmentEntry[];
  autoSyncPublishedStores: boolean;
  syncedPublishedSlugs: string[];
  updatedAt: string;
}

export interface FinanceTimelinePoint {
  date: string;
  grossInr: number;
  netInr: number;
  gstInr: number;
  pendingInr: number;
  ordersCount: number;
}

export interface FinanceLedgerRow {
  id: string;
  date: string;
  title: string;
  paymentMethod: string;
  status: string;
  grossInr: number;
  discountInr: number;
  taxableInr: number;
  gstInr: number;
  netInr: number;
}

export interface FinanceAnalyticsHubResponse {
  storeId: string;
  storeName: string;
  filters: {
    preset: FinancePeriodPreset;
    startDate: string;
    endDate: string;
    status: string;
    channel: string;
    search: string;
  };
  config: Omit<StoreFinanceSettingsState, 'bankAccount'> & {
    bankAccount: {
      accountNumberMasked: string;
      hasAccountNumber: boolean;
      ifsc: string;
      accountHolderName: string;
      bankName: string;
    };
  };
  analytics: {
    ordersCount: number;
    grossRevenueInr: number;
    settledRevenueInr: number;
    pendingSettlementInr: number;
    refundedAmountInr: number;
    promoDiscountGivenInr: number;
    activePromosCount: number;
    previousPeriodRevenueInr: number;
    growthPercent: number;
    trendDirection: 'GROWTH' | 'DECLINE' | 'FLAT';
    expectedNextPeriodRevenueInr: number;
    expectedGrowthPercent: number;
    projectedNetMarginInr: number;
    gst: {
      slabPercent: number;
      taxableValueInr: number;
      outputGstInr: number;
      cgstInr: number;
      sgstInr: number;
      igstInr: number;
      tcsWithheldInr: number;
      tdsWithheldInr: number;
      inputTaxCreditInr: number;
      netPayableGstEstimateInr: number;
      nextQuarterGstEstimateInr: number;
    };
  };
  timeline: FinanceTimelinePoint[];
  ledger: FinanceLedgerRow[];
  syncedPublishedSlugs: string[];
  lastSyncedAt: string;
}

const FINANCE_SETTINGS_FILE = path.resolve(process.cwd(), 'data', 'seller-finance-settings.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

function maskAccountNumber(acc?: string): string {
  const s = String(acc || '').trim();
  if (!s) return '';
  if (s.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, s.length - 4))}${s.slice(-4)}`;
}

function buildDefaultState(storeId: string): StoreFinanceSettingsState {
  return {
    storeId,
    bankAccount: {
      accountNumber: '',
      ifsc: 'HDFC0001234',
      accountHolderName: storeId,
      bankName: 'HDFC Bank',
    },
    upiId: `${storeId.replace(/[^a-z0-9]/gi, '').toLowerCase()}@okhdfcbank`,
    payoutCycle: 'instant_t1',
    gstin: '',
    pan: '',
    legalEntityName: storeId,
    stateCode: '08',
    defaultGstSlabPercent: 18,
    pricesIncludeGst: true,
    gstTcsDeductions: true,
    gstTcsRatePercent: 1,
    tds194ORatePercent: 0.1,
    gstCompositionScheme: false,
    globalPriceMarkupPercent: 0,
    roundingRule: 'nearest_1',
    maxPromoDiscountCapPercent: 40,
    platformCommissionPercent: 0,
    adjustments: [],
    autoSyncPublishedStores: true,
    syncedPublishedSlugs: [],
    updatedAt: new Date().toISOString(),
  };
}

function readAllStates(): Record<string, StoreFinanceSettingsState> {
  try {
    if (fs.existsSync(FINANCE_SETTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(FINANCE_SETTINGS_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function writeAllStates(all: Record<string, StoreFinanceSettingsState>) {
  const dir = path.dirname(FINANCE_SETTINGS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(FINANCE_SETTINGS_FILE, JSON.stringify(all, null, 2), 'utf-8');
}

function getOrCreateState(rawStoreId: string): StoreFinanceSettingsState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllStates();
  const existing = all[storeId];
  const def = buildDefaultState(storeId);
  if (existing) {
    return {
      ...def,
      ...existing,
      storeId,
      bankAccount: { ...def.bankAccount, ...(existing.bankAccount || {}) },
      adjustments: Array.isArray(existing.adjustments) ? existing.adjustments : [],
    };
  }
  all[storeId] = def;
  writeAllStates(all);
  return def;
}

function saveState(state: StoreFinanceSettingsState) {
  const all = readAllStates();
  state.updatedAt = new Date().toISOString();
  all[state.storeId] = state;
  writeAllStates(all);
}

async function resolveStoreName(storeId: string): Promise<string> {
  try {
    const row = await prisma.store.findFirst({
      where: { OR: [{ id: storeId }, { slug: storeId }] },
      select: { name: true },
    });
    if (row?.name) return row.name;
  } catch {
    // ignore
  }
  return storeId;
}

function listPublishedFoldersForStore(storeId: string): string[] {
  if (!fs.existsSync(PUBLISHED_DIR)) return [];
  const cleanId = normalizeTenantStoreId(storeId, 'artisancrafts');
  const matches: string[] = [];

  for (const entry of fs.readdirSync(PUBLISHED_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    if (slug === cleanId || slug === storeId) {
      matches.push(slug);
      continue;
    }
    try {
      const storeJsonPath = path.join(PUBLISHED_DIR, slug, 'data', 'store.json');
      if (fs.existsSync(storeJsonPath)) {
        const sj = JSON.parse(fs.readFileSync(storeJsonPath, 'utf-8'));
        const sid = normalizeTenantStoreId(sj?.id || sj?.storeId || '');
        if (sid && sid === cleanId) {
          matches.push(slug);
        }
      }
    } catch {
      // ignore
    }
  }
  return Array.from(new Set(matches));
}

function sanitizeConfigForClient(state: StoreFinanceSettingsState): FinanceAnalyticsHubResponse['config'] {
  const { accountNumber, ...restBank } = state.bankAccount;
  return {
    ...state,
    bankAccount: {
      ...restBank,
      accountNumberMasked: maskAccountNumber(accountNumber),
      hasAccountNumber: Boolean(accountNumber),
    },
  };
}

export function writeFinanceSettingsToPublishedDir(storeId: string, outputDir: string): void {
  const state = getOrCreateState(storeId);
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  // Never write raw bank account numbers to public published folder
  const publicPayload = {
    storeId: state.storeId,
    gstin: state.gstin,
    legalEntityName: state.legalEntityName,
    stateCode: state.stateCode,
    defaultGstSlabPercent: state.defaultGstSlabPercent,
    pricesIncludeGst: state.pricesIncludeGst,
    gstCompositionScheme: state.gstCompositionScheme,
    globalPriceMarkupPercent: state.globalPriceMarkupPercent,
    roundingRule: state.roundingRule,
    maxPromoDiscountCapPercent: state.maxPromoDiscountCapPercent,
    payoutCycle: state.payoutCycle,
    updatedAt: state.updatedAt,
  };

  fs.writeFileSync(path.join(dataDir, 'finance-settings.json'), JSON.stringify(publicPayload, null, 2), 'utf-8');

  const settingsPath = path.join(dataDir, 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      settingsJson.finance = publicPayload;
      fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
    } catch {
      // ignore
    }
  }
}

async function syncFinanceSettingsToSupabaseSilently(state: StoreFinanceSettingsState): Promise<void> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) return;

    const { createClient } = await import('@supabase/supabase-js');
    const client = createClient(supabaseUrl, supabaseKey);
    const safeCfg = sanitizeConfigForClient(state);

    await client
      .from('store_settings')
      .upsert(
        {
          id: `settings_${state.storeId}`,
          store_id: state.storeId,
          finance_settings: safeCfg,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
  } catch {
    // Non-blocking silent sync
  }
}

export async function syncFinanceSettingsToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const slugs = listPublishedFoldersForStore(storeId);
  for (const slug of slugs) {
    writeFinanceSettingsToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
  }
  state.syncedPublishedSlugs = slugs;
  saveState(state);
  syncFinanceSettingsToBuilderBlueprintSilently(state);
  void syncFinanceSettingsToSupabaseSilently(state);
  return slugs;
}

const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function syncFinanceSettingsToBuilderBlueprintSilently(state: StoreFinanceSettingsState): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${state.storeId}.json`);
    if (!fs.existsSync(bpPath)) return;
    const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
    bp.finance = {
      gstin: state.gstin,
      legalEntityName: state.legalEntityName,
      defaultGstSlabPercent: state.defaultGstSlabPercent,
      pricesIncludeGst: state.pricesIncludeGst,
      globalPriceMarkupPercent: state.globalPriceMarkupPercent,
      roundingRule: state.roundingRule,
      maxPromoDiscountCapPercent: state.maxPromoDiscountCapPercent,
      payoutCycle: state.payoutCycle,
      updatedAt: state.updatedAt,
    };
    fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
  } catch {}
}

export function getBuyerTaxAndPricingQuote(
  rawStoreId: string,
  input: { subtotalInr?: number }
): {
  storeId: string;
  legalEntityName: string;
  gstin: string;
  pricesIncludeGst: boolean;
  gstSlabPercent: number;
  taxableAmountInr: number;
  cgstInr: number;
  sgstInr: number;
  totalGstInr: number;
  finalPayableInr: number;
  maxPromoDiscountCapPercent: number;
} {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const cfg = state;
  const subtotal = Math.max(0, Number(input.subtotalInr || 0));
  const slab = cfg.gstCompositionScheme ? 1 : Number(cfg.defaultGstSlabPercent ?? 18);

  let taxableAmountInr = subtotal;
  let totalGstInr = 0;
  let finalPayableInr = subtotal;

  if (cfg.pricesIncludeGst) {
    taxableAmountInr = Math.round((subtotal / (1 + slab / 100)) * 100) / 100;
    totalGstInr = Math.round((subtotal - taxableAmountInr) * 100) / 100;
    finalPayableInr = subtotal;
  } else {
    totalGstInr = Math.round(((subtotal * slab) / 100) * 100) / 100;
    finalPayableInr = Math.round((subtotal + totalGstInr) * 100) / 100;
  }

  const cgstInr = Math.round((totalGstInr / 2) * 100) / 100;
  const sgstInr = Math.round((totalGstInr - cgstInr) * 100) / 100;

  return {
    storeId: state.storeId,
    legalEntityName: cfg.legalEntityName,
    gstin: cfg.gstin,
    pricesIncludeGst: Boolean(cfg.pricesIncludeGst),
    gstSlabPercent: slab,
    taxableAmountInr,
    cgstInr,
    sgstInr,
    totalGstInr,
    finalPayableInr,
    maxPromoDiscountCapPercent: Number(cfg.maxPromoDiscountCapPercent || 40),
  };
}

export async function getAdminFinanceOverview(): Promise<{
  totalStoresConfigured: number;
  stores: Array<{
    storeId: string;
    legalEntityName: string;
    gstin: string;
    defaultGstSlabPercent: number;
    pricesIncludeGst: boolean;
    payoutCycle: string;
    syncedStoresCount: number;
    updatedAt: string;
  }>;
}> {
  const all = readAllStates();
  const stores = Object.values(all).map((st) => ({
    storeId: st.storeId,
    legalEntityName: st.legalEntityName,
    gstin: st.gstin,
    defaultGstSlabPercent: Number(st.defaultGstSlabPercent ?? 18),
    pricesIncludeGst: Boolean(st.pricesIncludeGst),
    payoutCycle: st.payoutCycle || 'instant_t1',
    syncedStoresCount: (st.syncedPublishedSlugs || []).length,
    updatedAt: st.updatedAt,
  }));
  return { totalStoresConfigured: stores.length, stores };
}

function resolveDateRange(
  preset: FinancePeriodPreset,
  customStart?: string,
  customEnd?: string
): { startMs: number; endMs: number; startDate: string; endDate: string; durationDays: number } {
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
  let start = new Date(end);

  if (preset === 'custom' && customStart && customEnd) {
    const s = new Date(`${customStart}T00:00:00.000Z`);
    const e = new Date(`${customEnd}T23:59:59.999Z`);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && s <= e) {
      const days = Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000));
      return {
        startMs: s.getTime(),
        endMs: e.getTime(),
        startDate: customStart,
        endDate: customEnd,
        durationDays: days,
      };
    }
  }

  if (preset === '7d') {
    start.setUTCDate(start.getUTCDate() - 6);
  } else if (preset === '30d') {
    start.setUTCDate(start.getUTCDate() - 29);
  } else if (preset === '90d') {
    start.setUTCDate(start.getUTCDate() - 89);
  } else if (preset === 'this_month') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  } else if (preset === 'last_month') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const lastEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999));
    return {
      startMs: start.getTime(),
      endMs: lastEnd.getTime(),
      startDate: start.toISOString().slice(0, 10),
      endDate: lastEnd.toISOString().slice(0, 10),
      durationDays: Math.max(1, Math.round((lastEnd.getTime() - start.getTime()) / 86400000)),
    };
  } else if (preset === 'fy_india') {
    const fyYear = now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
    start = new Date(Date.UTC(fyYear, 3, 1));
  } else if (preset === 'all') {
    start = new Date(Date.UTC(2020, 0, 1));
  } else {
    start.setUTCDate(start.getUTCDate() - 29);
  }

  start.setUTCHours(0, 0, 0, 0);
  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
  return {
    startMs: start.getTime(),
    endMs: end.getTime(),
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
    durationDays: days,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function getFinanceAnalyticsHub(
  rawStoreId: string,
  filters?: {
    preset?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    channel?: string;
    search?: string;
  }
): Promise<FinanceAnalyticsHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const storeName = await resolveStoreName(storeId);
  const publishedSlugs = listPublishedFoldersForStore(storeId);

  const preset = (filters?.preset || '30d') as FinancePeriodPreset;
  const range = resolveDateRange(preset, filters?.startDate, filters?.endDate);
  const statusFilter = String(filters?.status || 'all').toLowerCase();
  const channelFilter = String(filters?.channel || 'all').toLowerCase();
  const searchFilter = String(filters?.search || '').trim().toLowerCase();

  let allOrders: any[] = [];
  try {
    allOrders = await ordersService.list({ storeId });
  } catch {
    allOrders = [];
  }

  let walletPending = 0;
  try {
    const walletDash = await getStoreWalletSummary(storeId);
    walletPending = walletDash.balances?.pendingClearanceInr || 0;
  } catch {
    // ignore
  }

  let activePromosCount = 0;
  try {
    const promoDash = await getStorePromoDashboard(storeId);
    activePromosCount = promoDash.kpis.activePromosCount || 0;
  } catch {
    // ignore
  }

  const slab = Number(state.defaultGstSlabPercent || 18);
  const prevStartMs = range.startMs - range.durationDays * 86400000;
  const prevEndMs = range.startMs - 1;

  let previousPeriodRevenueInr = 0;
  let grossRevenueInr = 0;
  let settledRevenueInr = 0;
  let pendingSettlementInr = 0;
  let refundedAmountInr = 0;
  let promoDiscountGivenInr = 0;
  let ordersCount = 0;

  const timelineMap = new Map<string, FinanceTimelinePoint>();
  const ledger: FinanceLedgerRow[] = [];

  for (const ord of allOrders) {
    const createdAt = ord.createdAt || new Date().toISOString();
    const ts = new Date(createdAt).getTime() || Date.now();
    const totalInr = Number(ord.totalAmount || ord.total || 0) / (Number(ord.totalAmount) > 50000 ? 100 : 1);
    const payMethod = String(ord.paymentMethod || 'UPI').toUpperCase();
    const ordStatus = String(ord.status || 'CONFIRMED').toUpperCase();
    const isRefunded = ordStatus === 'CANCELLED' || ordStatus === 'REFUNDED';
    const isSettled = !isRefunded && (ordStatus === 'DELIVERED' || ordStatus === 'COMPLETED' || payMethod !== 'COD');

    if (ts >= prevStartMs && ts <= prevEndMs && !isRefunded) {
      previousPeriodRevenueInr += totalInr;
    }

    if (ts < range.startMs || ts > range.endMs) continue;

    if (statusFilter === 'settled' && !isSettled) continue;
    if (statusFilter === 'pending' && (isSettled || isRefunded)) continue;
    if (statusFilter === 'refunded' && !isRefunded) continue;

    if (channelFilter !== 'all' && !payMethod.toLowerCase().includes(channelFilter)) continue;

    if (searchFilter) {
      const hay = `${ord.id} ${ord.orderNumber || ''} ${ord.customerName || ''} ${payMethod}`.toLowerCase();
      if (!hay.includes(searchFilter)) continue;
    }

    ordersCount++;
    const discountInr = Number(ord.discountAmount || 0);
    promoDiscountGivenInr += discountInr;

    const taxableInr = state.pricesIncludeGst
      ? round2(totalInr / (1 + slab / 100))
      : round2(totalInr);
    const gstInr = state.pricesIncludeGst
      ? round2(totalInr - taxableInr)
      : round2(taxableInr * (slab / 100));
    const netInr = round2(totalInr - (state.gstTcsDeductions ? taxableInr * (state.gstTcsRatePercent / 100) : 0));

    if (isRefunded) {
      refundedAmountInr += totalInr;
    } else {
      grossRevenueInr += totalInr;
      if (isSettled) settledRevenueInr += totalInr;
      else pendingSettlementInr += totalInr;
    }

    const dayKey = createdAt.slice(0, 10);
    const pt = timelineMap.get(dayKey) || {
      date: dayKey,
      grossInr: 0,
      netInr: 0,
      gstInr: 0,
      pendingInr: 0,
      ordersCount: 0,
    };
    if (!isRefunded) {
      pt.grossInr = round2(pt.grossInr + totalInr);
      pt.netInr = round2(pt.netInr + netInr);
      pt.gstInr = round2(pt.gstInr + gstInr);
      if (!isSettled) pt.pendingInr = round2(pt.pendingInr + totalInr);
    }
    pt.ordersCount++;
    timelineMap.set(dayKey, pt);

    ledger.push({
      id: ord.orderNumber || ord.id,
      date: dayKey,
      title: `Order #${ord.orderNumber || ord.id} (${ord.customerName || 'Customer'})`,
      paymentMethod: payMethod,
      status: isRefunded ? 'REFUNDED' : isSettled ? 'SETTLED' : 'PENDING',
      grossInr: round2(totalInr),
      discountInr: round2(discountInr),
      taxableInr,
      gstInr,
      netInr,
    });
  }

  // Factor manual adjustments in date range
  let inputTaxCreditInr = 0;
  for (const adj of state.adjustments) {
    const ts = new Date(adj.date || adj.createdAt).getTime() || Date.now();
    if (ts < range.startMs || ts > range.endMs) continue;
    if (adj.type === 'GST_ITC') {
      inputTaxCreditInr += adj.amountInr;
    } else if (adj.type === 'OFFER_SUBSIDY') {
      promoDiscountGivenInr += adj.direction === 'DEBIT' ? adj.amountInr : -adj.amountInr;
    } else if (adj.direction === 'CREDIT') {
      grossRevenueInr += adj.amountInr;
      settledRevenueInr += adj.amountInr;
    } else {
      refundedAmountInr += adj.amountInr;
    }
  }

  pendingSettlementInr = round2(Math.max(pendingSettlementInr, walletPending));
  grossRevenueInr = round2(grossRevenueInr);
  settledRevenueInr = round2(settledRevenueInr);
  refundedAmountInr = round2(refundedAmountInr);
  promoDiscountGivenInr = round2(Math.max(0, promoDiscountGivenInr));
  previousPeriodRevenueInr = round2(previousPeriodRevenueInr);

  const taxableValueInr = state.pricesIncludeGst
    ? round2(grossRevenueInr / (1 + slab / 100))
    : grossRevenueInr;
  const outputGstInr = state.pricesIncludeGst
    ? round2(grossRevenueInr - taxableValueInr)
    : round2(taxableValueInr * (slab / 100));
  const cgstInr = round2(outputGstInr / 2);
  const sgstInr = round2(outputGstInr / 2);
  const igstInr = 0;
  const tcsWithheldInr = state.gstTcsDeductions ? round2(taxableValueInr * (state.gstTcsRatePercent / 100)) : 0;
  const tdsWithheldInr = state.gstTcsDeductions ? round2(taxableValueInr * (state.tds194ORatePercent / 100)) : 0;
  const netPayableGstEstimateInr = round2(Math.max(0, outputGstInr - inputTaxCreditInr - tcsWithheldInr));

  let growthPercent = 0;
  if (previousPeriodRevenueInr > 0) {
    growthPercent = round2(((grossRevenueInr - previousPeriodRevenueInr) / previousPeriodRevenueInr) * 100);
  } else if (grossRevenueInr > 0) {
    growthPercent = 100;
  }

  const trendDirection: 'GROWTH' | 'DECLINE' | 'FLAT' =
    growthPercent > 0.5 ? 'GROWTH' : growthPercent < -0.5 ? 'DECLINE' : 'FLAT';

  const momentumFactor =
    growthPercent > 0 ? Math.min(0.35, Math.max(0.08, growthPercent / 200)) : 0.08;
  const expectedGrowthPercent = round2(momentumFactor * 100);
  const expectedNextPeriodRevenueInr = round2(grossRevenueInr * (1 + momentumFactor));
  const projectedNetMarginInr = round2(
    expectedNextPeriodRevenueInr * (1 - state.platformCommissionPercent / 100) - netPayableGstEstimateInr
  );
  const nextQuarterGstEstimateInr = round2(netPayableGstEstimateInr * (1 + momentumFactor) * (90 / Math.max(1, range.durationDays)));

  const timeline = Array.from(timelineMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  return {
    storeId,
    storeName,
    filters: {
      preset,
      startDate: range.startDate,
      endDate: range.endDate,
      status: statusFilter,
      channel: channelFilter,
      search: searchFilter,
    },
    config: {
      ...sanitizeConfigForClient(state),
      syncedPublishedSlugs: publishedSlugs.length > 0 ? publishedSlugs : state.syncedPublishedSlugs,
    },
    analytics: {
      ordersCount,
      grossRevenueInr,
      settledRevenueInr,
      pendingSettlementInr,
      refundedAmountInr,
      promoDiscountGivenInr,
      activePromosCount,
      previousPeriodRevenueInr,
      growthPercent,
      trendDirection,
      expectedNextPeriodRevenueInr,
      expectedGrowthPercent,
      projectedNetMarginInr,
      gst: {
        slabPercent: slab,
        taxableValueInr,
        outputGstInr,
        cgstInr,
        sgstInr,
        igstInr,
        tcsWithheldInr,
        tdsWithheldInr,
        inputTaxCreditInr: round2(inputTaxCreditInr),
        netPayableGstEstimateInr,
        nextQuarterGstEstimateInr,
      },
    },
    timeline,
    ledger: ledger.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 100),
    syncedPublishedSlugs: publishedSlugs,
    lastSyncedAt: state.updatedAt,
  };
}

export async function updateFinanceSettingsConfiguration(
  rawStoreId: string,
  patch: Partial<StoreFinanceSettingsState> & {
    bankAccount?: Partial<StoreFinanceSettingsState['bankAccount']>;
  }
): Promise<{ syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);

  if (patch.bankAccount) {
    const incomingAcc = patch.bankAccount.accountNumber;
    state.bankAccount = {
      ...state.bankAccount,
      ...patch.bankAccount,
      accountNumber:
        incomingAcc && !incomingAcc.includes('•')
          ? incomingAcc.trim()
          : state.bankAccount.accountNumber,
    };
  }
  if (patch.upiId !== undefined) state.upiId = String(patch.upiId).trim();
  if (patch.payoutCycle) state.payoutCycle = patch.payoutCycle;
  if (patch.gstin !== undefined) state.gstin = String(patch.gstin).trim().toUpperCase();
  if (patch.pan !== undefined) state.pan = String(patch.pan).trim().toUpperCase();
  if (patch.legalEntityName !== undefined) state.legalEntityName = String(patch.legalEntityName).trim();
  if (patch.stateCode !== undefined) state.stateCode = String(patch.stateCode).trim();
  if (patch.defaultGstSlabPercent !== undefined) {
    state.defaultGstSlabPercent = Math.max(0, Math.min(28, Number(patch.defaultGstSlabPercent) || 0));
  }
  if (typeof patch.pricesIncludeGst === 'boolean') state.pricesIncludeGst = patch.pricesIncludeGst;
  if (typeof patch.gstTcsDeductions === 'boolean') state.gstTcsDeductions = patch.gstTcsDeductions;
  if (patch.gstTcsRatePercent !== undefined) state.gstTcsRatePercent = Math.max(0, Number(patch.gstTcsRatePercent) || 0);
  if (patch.tds194ORatePercent !== undefined) state.tds194ORatePercent = Math.max(0, Number(patch.tds194ORatePercent) || 0);
  if (typeof patch.gstCompositionScheme === 'boolean') state.gstCompositionScheme = patch.gstCompositionScheme;
  if (patch.globalPriceMarkupPercent !== undefined) {
    state.globalPriceMarkupPercent = Math.max(-50, Math.min(200, Number(patch.globalPriceMarkupPercent) || 0));
  }
  if (patch.roundingRule) state.roundingRule = patch.roundingRule;
  if (patch.maxPromoDiscountCapPercent !== undefined) {
    state.maxPromoDiscountCapPercent = Math.max(0, Math.min(95, Number(patch.maxPromoDiscountCapPercent) || 0));
  }
  if (patch.platformCommissionPercent !== undefined) {
    state.platformCommissionPercent = Math.max(0, Math.min(50, Number(patch.platformCommissionPercent) || 0));
  }
  if (typeof patch.autoSyncPublishedStores === 'boolean') {
    state.autoSyncPublishedStores = patch.autoSyncPublishedStores;
  }

  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncFinanceSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { syncedSlugs };
}

export async function addFinanceAdjustment(
  rawStoreId: string,
  input: {
    type: FinanceAdjustmentEntry['type'];
    label: string;
    amountInr: number;
    direction?: 'CREDIT' | 'DEBIT';
    date?: string;
    notes?: string;
  }
): Promise<{ adjustment: FinanceAdjustmentEntry; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const amount = Math.abs(Number(input.amountInr || 0));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Adjustment amount must be greater than 0.');
  }

  const adj: FinanceAdjustmentEntry = {
    id: `fin_adj_${Date.now().toString(36)}`,
    type: input.type || 'GST_ITC',
    label: String(input.label || input.type || 'Adjustment').trim(),
    amountInr: round2(amount),
    direction: input.direction || 'CREDIT',
    date: input.date || new Date().toISOString().slice(0, 10),
    notes: input.notes ? String(input.notes).trim() : undefined,
    createdAt: new Date().toISOString(),
  };

  state.adjustments.unshift(adj);
  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncFinanceSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { adjustment: adj, syncedSlugs };
}

export async function deleteFinanceAdjustment(
  rawStoreId: string,
  adjustmentId: string
): Promise<{ deleted: boolean; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const before = state.adjustments.length;
  state.adjustments = state.adjustments.filter((a) => a.id !== adjustmentId);
  const deleted = state.adjustments.length < before;
  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncFinanceSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;
  return { deleted, syncedSlugs };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildFinanceReportCsv(hub: FinanceAnalyticsHubResponse): string {
  const a = hub.analytics;
  const g = a.gst;
  const rows: Array<Array<string | number>> = [
    ['Metric / Entry', 'Value / Date', 'Status / Notes', 'Amount (INR)'],
    ['Store', hub.storeName, hub.storeId, ''],
    ['Period', `${hub.filters.startDate} to ${hub.filters.endDate}`, hub.filters.preset, ''],
    ['Gross Revenue', hub.filters.endDate, `${a.trendDirection} (${a.growthPercent}%)`, a.grossRevenueInr],
    ['Net Settled', hub.filters.endDate, 'SETTLED', a.settledRevenueInr],
    ['Pending Clearance', hub.filters.endDate, 'PENDING', a.pendingSettlementInr],
    ['Estimated Output GST', `Slab ${g.slabPercent}%`, `CGST ${g.cgstInr} + SGST ${g.sgstInr}`, g.outputGstInr],
    ['Net Payable GST Estimate', hub.filters.endDate, `ITC ${g.inputTaxCreditInr} | TCS ${g.tcsWithheldInr}`, g.netPayableGstEstimateInr],
    ['Expected Next Period Revenue', 'Forecast', `+${a.expectedGrowthPercent}% expected`, a.expectedNextPeriodRevenueInr],
    ['', '', '', ''],
    ['Order / Ref ID', 'Date', 'Method / Status', 'Net INR'],
    ...hub.ledger.map((l) => [l.id, l.date, `${l.paymentMethod} / ${l.status}`, l.netInr]),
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
          return `<c r="${ref}"${styleId} t="inlineStr"><is><t>${xmlEscape(cell)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRows}</sheetData>
</worksheet>`;
}

export function buildFinanceReportXlsxBuffer(hub: FinanceAnalyticsHubResponse): Buffer {
  const a = hub.analytics;
  const g = a.gst;
  const rows: Array<Array<string | number>> = [
    ['Section / ID', 'Date / Scope', 'Detail', 'Gross INR', 'GST INR', 'Net INR'],
    ['Gross Revenue', `${hub.filters.startDate}..${hub.filters.endDate}`, `${a.trendDirection} (${a.growthPercent}%)`, a.grossRevenueInr, g.outputGstInr, a.settledRevenueInr],
    ['Pending Clearance', hub.filters.endDate, 'In Settlement Pipeline', a.pendingSettlementInr, 0, a.pendingSettlementInr],
    ['GST Estimation', `Slab ${g.slabPercent}%`, `CGST ${g.cgstInr} + SGST ${g.sgstInr}`, g.taxableValueInr, g.outputGstInr, g.netPayableGstEstimateInr],
    ['Expected Growth', 'Next Period Forecast', `+${a.expectedGrowthPercent}% projected`, a.expectedNextPeriodRevenueInr, g.nextQuarterGstEstimateInr, a.projectedNetMarginInr],
    ...hub.ledger.map((l) => [l.id, l.date, `${l.paymentMethod} (${l.status})`, l.grossInr, l.gstInr, l.netInr]),
  ];

  const zip = new AdmZip();
  zip.addFile(
    '[Content_Types].xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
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
    'xl/_rels/workbook.xml.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
      'utf-8'
    )
  );
  zip.addFile(
    'xl/workbook.xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="FinanceGST" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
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
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(buildSheetXml(rows), 'utf-8'));
  return zip.toBuffer();
}

function pdfEscape(str: string): string {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function buildFinanceReportPdfBuffer(hub: FinanceAnalyticsHubResponse): Buffer {
  const a = hub.analytics;
  const g = a.gst;
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB FINANCE, GST ESTIMATION & GROWTH ANALYTICS REPORT', bold: true, size: 11 },
    {
      text: `Store: ${hub.storeName} (${hub.storeId})   |   Period: ${hub.filters.startDate} to ${hub.filters.endDate}`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: `Gross Revenue: INR ${a.grossRevenueInr}   |   Settled: INR ${a.settledRevenueInr}   |   Pending: INR ${a.pendingSettlementInr}`, size: 9 },
    { text: `Trend: ${a.trendDirection} (${a.growthPercent}%)   |   Expected Next Period: INR ${a.expectedNextPeriodRevenueInr} (+${a.expectedGrowthPercent}%)`, size: 9 },
    { text: `GST Slab: ${g.slabPercent}%   |   Output GST: INR ${g.outputGstInr} (CGST ${g.cgstInr} + SGST ${g.sgstInr})   |   Net Payable: INR ${g.netPayableGstEstimateInr}`, size: 9 },
    { text: `TCS/TDS: INR ${g.tcsWithheldInr}/${g.tdsWithheldInr}   |   Promo Discounts: INR ${a.promoDiscountGivenInr}`, size: 9 },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'REF ID              DATE        STATUS     METHOD     GROSS       GST         NET INR', bold: true, size: 8 },
  ];

  for (const l of hub.ledger.slice(0, 28)) {
    lines.push({
      text: `${l.id.slice(0, 18).padEnd(19, ' ')} ${l.date.padEnd(11, ' ')} ${l.status.slice(0, 9).padEnd(10, ' ')} ${l.paymentMethod.slice(0, 9).padEnd(10, ' ')} ${String(l.grossInr).padEnd(11, ' ')} ${String(l.gstInr).padEnd(11, ' ')} ${l.netInr}`,
      size: 8,
    });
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
