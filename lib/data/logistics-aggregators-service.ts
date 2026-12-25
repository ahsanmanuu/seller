import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { settingsService } from './settings';
import { normalizeTenantStoreId } from '../security/tenant';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { safeSupabaseUpsert } from '../geo/persist-location';
import { emitRealtimeEvent } from '../realtime/event-bus';
import { syncAppStateRecordSilently } from '../storage/supabase-settings-sync';
import {
  AGGREGATOR_SPECS,
  type AggregatorAuthType,
  type AggregatorCredentialField,
  type AggregatorEnvironment,
  encryptLogisticsSecret,
  isAggregatorEnvConfigured,
  maskLogisticsValue,
  readAggregatorEnvCredentials,
} from './logistics-aggregator-catalog';

export type AggregatorCategory = 'AGGREGATOR' | 'COURIER' | 'HYPERLOCAL' | 'INTERNATIONAL';
export type AggregatorProtocol = 'HYBRID_MCP_API' | 'REST_API' | 'MCP_SERVER';
export type AggregatorConnectionStatus = 'CONNECTED' | 'SANDBOX' | 'DISCONNECTED';

export interface LogisticsAggregatorConfig {
  id: string;
  name: string;
  shortCode: string;
  category: AggregatorCategory;
  protocol: AggregatorProtocol;
  enabled: boolean;
  priorityRank: number;
  avgSlaDays: number;
  rtoRatePercent: number;
  baseRateInr: number;
  serviceablePincodesLabel: string;
  apiBaseUrl: string;
  mcpEndpoint: string;
  webhookUrl: string;
  homeUrl: string;
  signupUrl: string;
  accountEmail?: string;
  apiKeyMasked?: string;
  apiSecretMasked?: string;
  environment?: AggregatorEnvironment;
  sandboxBaseUrl?: string;
  productionBaseUrl?: string;
  docsUrl?: string;
  authType?: AggregatorAuthType;
  requiredFields?: AggregatorCredentialField[];
  credentialsMasked?: Record<string, string>;
  encryptedCredentials?: Record<string, string>;
  envAvailable?: boolean;
  highlights?: string;
  lastTestResult?: {
    ok: boolean;
    status: AggregatorConnectionStatus;
    environment: AggregatorEnvironment;
    httpStatus?: number;
    latencyMs?: number;
    endpointTested?: string;
    message: string;
    checkedAt: string;
  };
  connectionStatus: AggregatorConnectionStatus;
  lastTestedAt?: string;
  isCustom?: boolean;
  isDeleted?: boolean;
}

export interface LogisticsRoutingConfig {
  slaAllocation: string;
  requireCodOtp: boolean;
  blockHighRtoPincodes: boolean;
  autoPreShipmentVerify: boolean;
  freeShippingThreshold: number;
  defaultShippingFee: number;
  mcpAutoDispatchEnabled: boolean;
  codEnabled: boolean;
  codFeeInr: number;
  codFeeWaiveThreshold: number;
  codMinOrderInr: number;
  codMaxOrderInr: number;
  codPartialAdvancePercent: number;
  codBlockedPincodes: string;
  codAllowedPincodes: string;
}

export const DEFAULT_COD_ROUTING_FIELDS = {
  codEnabled: true,
  codFeeInr: 0,
  codFeeWaiveThreshold: 0,
  codMinOrderInr: 0,
  codMaxOrderInr: 50000,
  codPartialAdvancePercent: 0,
  codBlockedPincodes: '',
  codAllowedPincodes: '',
};

function parsePinList(raw?: string | null): string[] {
  return String(raw || '')
    .split(/[\s,;]+/)
    .map((p) => p.replace(/\D/g, ''))
    .filter((p) => p.length >= 2 && p.length <= 6);
}

function pinMatchesList(pin: string, list: string[]): boolean {
  if (!pin || list.length === 0) return false;
  return list.some((entry) => pin === entry || pin.startsWith(entry));
}

export function evaluateCodEligibility(
  routing: Partial<LogisticsRoutingConfig> | null | undefined,
  input: { subtotalInr?: number; destPincode?: string }
): {
  codEnabled: boolean;
  codAllowed: boolean;
  codBlockReason: string | null;
  codFeeInr: number;
  codFeeWaived: boolean;
  codMinOrderInr: number;
  codMaxOrderInr: number;
  codPartialAdvancePercent: number;
  codAdvanceAmountInr: number;
  codBalanceOnDeliveryInr: number;
  requireCodOtp: boolean;
} {
  const r = { ...DEFAULT_COD_ROUTING_FIELDS, ...(routing || {}) };
  const subtotal = Math.max(0, Number(input.subtotalInr || 0));
  const pin = String(input.destPincode || '').replace(/\D/g, '');
  const codEnabled = r.codEnabled !== false;
  const minInr = Math.max(0, Number(r.codMinOrderInr || 0));
  const maxInr = Math.max(0, Number(r.codMaxOrderInr || 0));
  const baseFee = Math.max(0, Math.round(Number(r.codFeeInr || 0) * 100) / 100);
  const waiveAt = Math.max(0, Number(r.codFeeWaiveThreshold || 0));
  const advancePct = Math.max(0, Math.min(100, Number(r.codPartialAdvancePercent || 0)));
  const blockedList = parsePinList(r.codBlockedPincodes);
  const allowedList = parsePinList(r.codAllowedPincodes);
  const highRtoPrefix = /^(19|79|85)/.test(pin);

  let codAllowed = true;
  let codBlockReason: string | null = null;

  if (!codEnabled) {
    codAllowed = false;
    codBlockReason = 'Cash on Delivery is currently disabled by this store. Please pay via UPI or Card.';
  } else if (allowedList.length > 0 && pin && !pinMatchesList(pin, allowedList)) {
    codAllowed = false;
    codBlockReason = `Cash on Delivery is not available for PIN ${pin}. Please pay via UPI or Card.`;
  } else if (blockedList.length > 0 && pin && pinMatchesList(pin, blockedList)) {
    codAllowed = false;
    codBlockReason = `Cash on Delivery is blocked for PIN ${pin} by seller COD policy. Please pay via UPI or Card.`;
  } else if (r.blockHighRtoPincodes && highRtoPrefix) {
    codAllowed = false;
    codBlockReason = `Cash on Delivery is disabled for PIN ${pin} by the seller's High-RTO Shield. Please pay via UPI or Card.`;
  } else if (minInr > 0 && subtotal > 0 && subtotal < minInr) {
    codAllowed = false;
    codBlockReason = `Cash on Delivery requires a minimum order of ₹${minInr.toLocaleString('en-IN')}.`;
  } else if (maxInr > 0 && subtotal > maxInr) {
    codAllowed = false;
    codBlockReason = `Cash on Delivery is capped at ₹${maxInr.toLocaleString('en-IN')}. Please choose UPI or Card for this order.`;
  }

  const codFeeWaived = baseFee > 0 && waiveAt > 0 && subtotal >= waiveAt;
  const effectiveCodFee = codFeeWaived ? 0 : baseFee;
  const payableBase = subtotal + effectiveCodFee;
  const codAdvanceAmountInr =
    advancePct > 0 ? Math.round((payableBase * (advancePct / 100)) * 100) / 100 : 0;
  const codBalanceOnDeliveryInr = Math.max(0, Math.round((payableBase - codAdvanceAmountInr) * 100) / 100);

  return {
    codEnabled,
    codAllowed,
    codBlockReason,
    codFeeInr: effectiveCodFee,
    codFeeWaived,
    codMinOrderInr: minInr,
    codMaxOrderInr: maxInr,
    codPartialAdvancePercent: advancePct,
    codAdvanceAmountInr,
    codBalanceOnDeliveryInr,
    requireCodOtp: Boolean(r.requireCodOtp),
  };
}

export interface StoreLogisticsAggregatorState {
  storeId: string;
  aggregators: LogisticsAggregatorConfig[];
  deletedAggregatorIds?: string[];
  routing: LogisticsRoutingConfig;
  updatedAt: string;
}

export interface LogisticsHubResponse {
  storeId: string;
  storeName: string;
  kpis: {
    totalAggregators: number;
    enabledCount: number;
    connectedCount: number;
    avgSlaDays: number;
    avgRtoRatePercent: number;
    serviceablePincodes: string;
    onTimePct?: number | null;
    realShipmentsCount?: number;
    deletedCount?: number;
    courierChart?: Array<{ code: string; accuracyPct: number }>;
  };
  aggregators: LogisticsAggregatorConfig[];
  routing: LogisticsRoutingConfig;
  lastSyncedAt: string;
}

const AGGREGATORS_FILE = path.resolve(process.cwd(), 'data', 'seller-logistics-aggregators.json');

export const AGGREGATORS: LogisticsAggregatorConfig[] = [
  {
    id: 'shiprocket',
    name: 'Shiprocket Express',
    shortCode: 'SR',
    category: 'AGGREGATOR',
    protocol: 'HYBRID_MCP_API',
    enabled: true,
    priorityRank: 1,
    avgSlaDays: 1.9,
    rtoRatePercent: 6.2,
    baseRateInr: 49,
    serviceablePincodesLabel: '29,000+ PINs',
    apiBaseUrl: 'https://apiv2.shiprocket.in/v1/external',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://www.shiprocket.in/',
    signupUrl: 'https://app.shiprocket.in/register',
    connectionStatus: 'SANDBOX',
  },
  {
    id: 'delhivery',
    name: 'Delhivery One',
    shortCode: 'DEL',
    category: 'COURIER',
    protocol: 'HYBRID_MCP_API',
    enabled: true,
    priorityRank: 2,
    avgSlaDays: 2.1,
    rtoRatePercent: 6.8,
    baseRateInr: 52,
    serviceablePincodesLabel: '18,700+ PINs',
    apiBaseUrl: 'https://track.delhivery.com/api',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://www.delhivery.com/',
    signupUrl: 'https://one.delhivery.com/',
    connectionStatus: 'SANDBOX',
  },
  {
    id: 'pickrr',
    name: 'Pickrr AI Aggregator',
    shortCode: 'PKR',
    category: 'AGGREGATOR',
    protocol: 'HYBRID_MCP_API',
    enabled: false,
    priorityRank: 3,
    avgSlaDays: 2.0,
    rtoRatePercent: 6.5,
    baseRateInr: 48,
    serviceablePincodesLabel: '27,000+ PINs',
    apiBaseUrl: 'https://api.pickrr.com/api/v2',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://www.pickrr.com/',
    signupUrl: 'https://www.pickrr.com/signup/',
    connectionStatus: 'DISCONNECTED',
  },
  {
    id: 'nimbuspost',
    name: 'NimbusPost',
    shortCode: 'NMB',
    category: 'AGGREGATOR',
    protocol: 'HYBRID_MCP_API',
    enabled: false,
    priorityRank: 4,
    avgSlaDays: 2.1,
    rtoRatePercent: 7.0,
    baseRateInr: 46,
    serviceablePincodesLabel: '29,000+ PINs',
    apiBaseUrl: 'https://api.nimbuspost.com/v1',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://nimbuspost.com/',
    signupUrl: 'https://ship.nimbuspost.com/users/register',
    connectionStatus: 'DISCONNECTED',
  },
  {
    id: 'ithink',
    name: 'iThink Logistics',
    shortCode: 'ITL',
    category: 'AGGREGATOR',
    protocol: 'HYBRID_MCP_API',
    enabled: false,
    priorityRank: 5,
    avgSlaDays: 2.2,
    rtoRatePercent: 5.9,
    baseRateInr: 50,
    serviceablePincodesLabel: '26,000+ PINs',
    apiBaseUrl: 'https://api.ithinklogistics.com/api_v3',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://www.ithinklogistics.com/',
    signupUrl: 'https://my.ithinklogistics.com/register',
    connectionStatus: 'DISCONNECTED',
  },
  {
    id: 'shipway',
    name: 'Shipway',
    shortCode: 'SHW',
    category: 'AGGREGATOR',
    protocol: 'REST_API',
    enabled: false,
    priorityRank: 6,
    avgSlaDays: 2.2,
    rtoRatePercent: 6.9,
    baseRateInr: 51,
    serviceablePincodesLabel: '25,000+ PINs',
    apiBaseUrl: 'https://app.shipway.com/api',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://www.shipway.com/',
    signupUrl: 'https://app.shipway.com/register',
    connectionStatus: 'DISCONNECTED',
  },
  {
    id: 'bluedart',
    name: 'BlueDart Apex Air',
    shortCode: 'BD',
    category: 'COURIER',
    protocol: 'HYBRID_MCP_API',
    enabled: true,
    priorityRank: 7,
    avgSlaDays: 1.6,
    rtoRatePercent: 5.1,
    baseRateInr: 85,
    serviceablePincodesLabel: '14,500+ PINs',
    apiBaseUrl: 'https://apigateway.bluedart.com/in/transportation',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://www.bluedart.com/',
    signupUrl: 'https://www.bluedart.com/business-enquiry',
    connectionStatus: 'SANDBOX',
  },
  {
    id: 'dtdc',
    name: 'DTDC Metro Express',
    shortCode: 'DTDC',
    category: 'COURIER',
    protocol: 'REST_API',
    enabled: true,
    priorityRank: 8,
    avgSlaDays: 2.5,
    rtoRatePercent: 7.4,
    baseRateInr: 55,
    serviceablePincodesLabel: '14,000+ PINs',
    apiBaseUrl: 'https://blkboxapi.dtdc.com/dtdc-api',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://www.dtdc.in/',
    signupUrl: 'https://www.dtdc.in/business-inquiry.asp',
    connectionStatus: 'SANDBOX',
  },
  {
    id: 'xpressbees',
    name: 'Xpressbees',
    shortCode: 'XB',
    category: 'COURIER',
    protocol: 'REST_API',
    enabled: false,
    priorityRank: 9,
    avgSlaDays: 2.2,
    rtoRatePercent: 7.1,
    baseRateInr: 47,
    serviceablePincodesLabel: '20,000+ PINs',
    apiBaseUrl: 'https://shipment.xpressbees.com/api',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://www.xpressbees.com/',
    signupUrl: 'https://www.xpressbees.com/ship-with-us',
    connectionStatus: 'DISCONNECTED',
  },
  {
    id: 'ecomexpress',
    name: 'Ecom Express',
    shortCode: 'ECOM',
    category: 'COURIER',
    protocol: 'REST_API',
    enabled: false,
    priorityRank: 10,
    avgSlaDays: 2.4,
    rtoRatePercent: 7.8,
    baseRateInr: 49,
    serviceablePincodesLabel: '27,000+ PINs',
    apiBaseUrl: 'https://api.ecomexpress.in/apiv2',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://ecomexpress.in/',
    signupUrl: 'https://ecomexpress.in/contact-us/',
    connectionStatus: 'DISCONNECTED',
  },
  {
    id: 'shadowfax',
    name: 'Shadowfax',
    shortCode: 'SFX',
    category: 'HYPERLOCAL',
    protocol: 'HYBRID_MCP_API',
    enabled: false,
    priorityRank: 11,
    avgSlaDays: 1.5,
    rtoRatePercent: 6.4,
    baseRateInr: 58,
    serviceablePincodesLabel: '15,000+ PINs',
    apiBaseUrl: 'https://dale.shadowfax.in/api/v3',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://www.shadowfax.in/',
    signupUrl: 'https://www.shadowfax.in/contact',
    connectionStatus: 'DISCONNECTED',
  },
  {
    id: 'porter',
    name: 'Porter Same-Day',
    shortCode: 'PRT',
    category: 'HYPERLOCAL',
    protocol: 'MCP_SERVER',
    enabled: false,
    priorityRank: 12,
    avgSlaDays: 0.4,
    rtoRatePercent: 3.2,
    baseRateInr: 79,
    serviceablePincodesLabel: '22+ Metro Cities',
    apiBaseUrl: 'https://pfe-apigw.porter.in/v1',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://porter.in/',
    signupUrl: 'https://porter.in/enterprise',
    connectionStatus: 'DISCONNECTED',
  },
  {
    id: 'dhl',
    name: 'DHL Express Global',
    shortCode: 'DHL',
    category: 'INTERNATIONAL',
    protocol: 'HYBRID_MCP_API',
    enabled: false,
    priorityRank: 13,
    avgSlaDays: 3.5,
    rtoRatePercent: 2.1,
    baseRateInr: 890,
    serviceablePincodesLabel: '220+ Countries',
    apiBaseUrl: 'https://express.api.dhl.com/mydhlapi',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://www.dhl.com/in-en/home.html',
    signupUrl: 'https://www.dhl.com/in-en/home/get-a-quote/open-an-account.html',
    connectionStatus: 'DISCONNECTED',
  },
  {
    id: 'fedex',
    name: 'FedEx International',
    shortCode: 'FDX',
    category: 'INTERNATIONAL',
    protocol: 'REST_API',
    enabled: false,
    priorityRank: 14,
    avgSlaDays: 3.8,
    rtoRatePercent: 2.4,
    baseRateInr: 920,
    serviceablePincodesLabel: '220+ Countries',
    apiBaseUrl: 'https://apis.fedex.com/ship/v1',
    mcpEndpoint: '',
    webhookUrl: '',
    homeUrl: 'https://www.fedex.com/en-in/home.html',
    signupUrl: 'https://www.fedex.com/en-in/open-account.html',
    connectionStatus: 'DISCONNECTED',
  },
];

function enrichAggregatorWithSpec(agg: LogisticsAggregatorConfig): LogisticsAggregatorConfig {
  const spec = AGGREGATOR_SPECS[agg.id];
  if (!spec) return agg;
  const environment: AggregatorEnvironment = agg.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX';
  const sandboxBaseUrl = agg.sandboxBaseUrl || spec.sandboxBaseUrl;
  const productionBaseUrl = agg.productionBaseUrl || spec.productionBaseUrl;
  const activeUrl = agg.apiBaseUrl || (environment === 'PRODUCTION' ? productionBaseUrl : sandboxBaseUrl);
  return {
    ...agg,
    environment,
    sandboxBaseUrl,
    productionBaseUrl,
    apiBaseUrl: activeUrl,
    docsUrl: agg.docsUrl || spec.docsUrl,
    homeUrl: agg.homeUrl || spec.homeUrl,
    signupUrl: agg.signupUrl || spec.signupUrl,
    authType: agg.authType || spec.authType,
    requiredFields: spec.requiredFields,
    highlights: spec.highlights,
    envAvailable: isAggregatorEnvConfigured(agg.id),
    credentialsMasked: agg.credentialsMasked || {},
  };
}

function sanitizeAggregatorForClient(agg: LogisticsAggregatorConfig): LogisticsAggregatorConfig {
  const enriched = enrichAggregatorWithSpec(agg);
  const { encryptedCredentials: _omit, ...safe } = enriched;
  return safe;
}

function buildDefaultAggregators(storeId: string): LogisticsAggregatorConfig[] {
  const webhookBase = `https://api.sellerhub.in/webhooks/logistics/${storeId}`;
  const mcpBase = `https://mcp.sellerhub.in/logistics/${storeId}`;
  const existingById = new Map(AGGREGATORS.map((a) => [a.id, a]));
  const combined: LogisticsAggregatorConfig[] = [];
  let rank = 1;
  for (const spec of Object.values(AGGREGATOR_SPECS)) {
    const legacy = existingById.get(spec.id);
    combined.push(
      enrichAggregatorWithSpec({
        id: spec.id,
        name: legacy?.name || spec.name,
        shortCode: legacy?.shortCode || spec.shortCode,
        category: legacy?.category || spec.category,
        protocol: legacy?.protocol || spec.protocol,
        enabled: legacy ? legacy.enabled : false,
        priorityRank: rank++,
        avgSlaDays: legacy?.avgSlaDays ?? spec.avgSlaDays,
        rtoRatePercent: legacy?.rtoRatePercent ?? spec.rtoRatePercent,
        baseRateInr: legacy?.baseRateInr ?? spec.baseRateInr,
        serviceablePincodesLabel: legacy?.serviceablePincodesLabel || spec.serviceablePincodesLabel,
        apiBaseUrl: spec.sandboxBaseUrl,
        sandboxBaseUrl: spec.sandboxBaseUrl,
        productionBaseUrl: spec.productionBaseUrl,
        mcpEndpoint: `${mcpBase}/${spec.id}`,
        webhookUrl: `${webhookBase}/${spec.id}`,
        homeUrl: spec.homeUrl,
        signupUrl: spec.signupUrl,
        docsUrl: spec.docsUrl,
        environment: 'SANDBOX',
        authType: spec.authType,
        requiredFields: spec.requiredFields,
        connectionStatus: legacy?.connectionStatus || 'DISCONNECTED',
      })
    );
  }
  return combined;
}

function mergeWithAllSpecs(
  storeId: string,
  current: LogisticsAggregatorConfig[],
  deletedIds?: string[]
): LogisticsAggregatorConfig[] {
  const deletedSet = new Set((deletedIds || []).map((id) => String(id).trim().toLowerCase()));
  const byId = new Map<string, LogisticsAggregatorConfig>();
  for (const raw of current) {
    if (raw.isDeleted) {
      deletedSet.add(raw.id.toLowerCase());
      continue;
    }
    if (deletedSet.has(raw.id.toLowerCase())) continue;
    byId.set(raw.id, enrichAggregatorWithSpec(raw));
  }
  const defaults = buildDefaultAggregators(storeId);
  const merged: LogisticsAggregatorConfig[] = [];
  for (const def of defaults) {
    if (deletedSet.has(def.id.toLowerCase())) {
      byId.delete(def.id);
      continue;
    }
    const existing = byId.get(def.id);
    merged.push(
      existing
        ? enrichAggregatorWithSpec({ ...def, ...existing, requiredFields: def.requiredFields, isCustom: false })
        : def
    );
    byId.delete(def.id);
  }
  for (const extra of byId.values()) {
    if (!deletedSet.has(extra.id.toLowerCase())) {
      merged.push(enrichAggregatorWithSpec({ ...extra, isCustom: extra.isCustom !== false }));
    }
  }
  return merged;
}

function readAllStates(): Record<string, StoreLogisticsAggregatorState> {
  try {
    if (!fs.existsSync(AGGREGATORS_FILE)) return {};
    const raw = fs.readFileSync(AGGREGATORS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllStates(map: Record<string, StoreLogisticsAggregatorState>): void {
  const dir = path.dirname(AGGREGATORS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(AGGREGATORS_FILE, JSON.stringify(map, null, 2), 'utf-8');
}

function maskSecret(val?: string): string | undefined {
  const clean = String(val || '').trim();
  if (!clean) return undefined;
  if (clean.length <= 6) return '••••••';
  return `${clean.slice(0, 3)}${'•'.repeat(Math.min(10, clean.length - 6))}${clean.slice(-3)}`;
}

let supabaseLogisticsReady = false;
let supabaseLogisticsChecked = false;

async function ensureSupabaseLogisticsReady(): Promise<boolean> {
  if (supabaseLogisticsChecked) return supabaseLogisticsReady;
  supabaseLogisticsChecked = true;
  supabaseLogisticsReady = Boolean(isSupabaseConfigured() && supabaseAdmin);
  return supabaseLogisticsReady;
}

async function loadAggregatorsFromSupabase(storeId: string): Promise<LogisticsAggregatorConfig[]> {
  if (!(await ensureSupabaseLogisticsReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('logistics_aggregators')
      .select('*')
      .eq('store_id', storeId)
      .order('priority_rank', { ascending: true });
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.aggregator_id,
      name: row.name || '',
      shortCode: row.short_code || '',
      category: (row.category as AggregatorCategory) || 'AGGREGATOR',
      protocol: (row.protocol as AggregatorProtocol) || 'HYBRID_MCP_API',
      enabled: Boolean(row.enabled),
      priorityRank: row.priority_rank || 0,
      avgSlaDays: row.avg_sla_days || 0,
      rtoRatePercent: row.rto_rate_percent || 0,
      baseRateInr: row.base_rate_inr || 0,
      serviceablePincodesLabel: row.serviceable_pincodes_label || '',
      apiBaseUrl: row.api_base_url || '',
      mcpEndpoint: row.mcp_endpoint || '',
      webhookUrl: row.webhook_url || '',
      homeUrl: row.home_url || '',
      signupUrl: row.signup_url || '',
      accountEmail: row.account_email || undefined,
      apiKeyMasked: row.api_key_masked || undefined,
      apiSecretMasked: row.api_secret_masked || undefined,
      environment: row.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX',
      sandboxBaseUrl: row.sandbox_base_url || undefined,
      productionBaseUrl: row.production_base_url || undefined,
      docsUrl: row.docs_url || undefined,
      authType: (row.auth_type as AggregatorAuthType) || undefined,
      credentialsMasked: row.credentials_masked_json && typeof row.credentials_masked_json === 'object' ? row.credentials_masked_json : undefined,
      encryptedCredentials: row.encrypted_credentials && typeof row.encrypted_credentials === 'object' ? row.encrypted_credentials : undefined,
      lastTestResult: row.last_test_result && typeof row.last_test_result === 'object' ? row.last_test_result : undefined,
      connectionStatus: (row.connection_status as AggregatorConnectionStatus) || 'DISCONNECTED',
      lastTestedAt: row.last_tested_at || undefined,
      isCustom: Boolean(row.is_custom),
      isDeleted: Boolean(row.is_deleted),
    }));
  } catch { return []; }
}

async function loadCodBackupFromSyncState(storeId: string): Promise<Partial<LogisticsRoutingConfig> | null> {
  if (!supabaseAdmin) return null;
  try {
    const { data, error } = await supabaseAdmin
      .from('sync_app_state')
      .select('payload')
      .eq('namespace', 'logistics_cod_options')
      .eq('scope_key', storeId)
      .maybeSingle();
    if (error || !data?.payload || typeof data.payload !== 'object') return null;
    return data.payload as Partial<LogisticsRoutingConfig>;
  } catch { return null; }
}

async function loadRoutingFromSupabase(storeId: string): Promise<LogisticsRoutingConfig | null> {
  if (!(await ensureSupabaseLogisticsReady())) return null;
  try {
    const [{ data, error }, codBackup] = await Promise.all([
      supabaseAdmin!.from('logistics_routing').select('*').eq('store_id', storeId).maybeSingle(),
      loadCodBackupFromSyncState(storeId),
    ]);
    if ((error || !data) && !codBackup) return null;
    const row = data || {};
    const hasNativeCodCols = Object.prototype.hasOwnProperty.call(row, 'cod_enabled');
    return {
      slaAllocation: row.sla_allocation || codBackup?.slaAllocation || 'auto_least_cost',
      requireCodOtp: data ? Boolean(row.require_cod_otp) : (codBackup?.requireCodOtp ?? true),
      blockHighRtoPincodes: data ? Boolean(row.block_high_rto_pincodes) : (codBackup?.blockHighRtoPincodes ?? true),
      autoPreShipmentVerify: data ? Boolean(row.auto_pre_shipment_verify) : (codBackup?.autoPreShipmentVerify ?? true),
      freeShippingThreshold: row.free_shipping_threshold ?? codBackup?.freeShippingThreshold ?? 999,
      defaultShippingFee: row.default_shipping_fee ?? codBackup?.defaultShippingFee ?? 70,
      mcpAutoDispatchEnabled: data ? Boolean(row.mcp_auto_dispatch_enabled) : (codBackup?.mcpAutoDispatchEnabled ?? true),
      codEnabled: hasNativeCodCols ? row.cod_enabled !== false : (codBackup?.codEnabled !== false),
      codFeeInr: hasNativeCodCols ? Number(row.cod_fee_inr ?? 0) : Number(codBackup?.codFeeInr ?? 0),
      codFeeWaiveThreshold: hasNativeCodCols ? Number(row.cod_fee_waive_threshold ?? 0) : Number(codBackup?.codFeeWaiveThreshold ?? 0),
      codMinOrderInr: hasNativeCodCols ? Number(row.cod_min_order_inr ?? 0) : Number(codBackup?.codMinOrderInr ?? 0),
      codMaxOrderInr: hasNativeCodCols ? Number(row.cod_max_order_inr ?? 50000) : Number(codBackup?.codMaxOrderInr ?? 50000),
      codPartialAdvancePercent: hasNativeCodCols ? Number(row.cod_partial_advance_percent ?? 0) : Number(codBackup?.codPartialAdvancePercent ?? 0),
      codBlockedPincodes: hasNativeCodCols ? String(row.cod_blocked_pincodes || '') : String(codBackup?.codBlockedPincodes || ''),
      codAllowedPincodes: hasNativeCodCols ? String(row.cod_allowed_pincodes || '') : String(codBackup?.codAllowedPincodes || ''),
    };
  } catch { return null; }
}

async function loadStateFromSupabase(storeId: string): Promise<StoreLogisticsAggregatorState | null> {
  if (process.env.VITEST || !(await ensureSupabaseLogisticsReady())) return null;
  const [aggregators, routing] = await Promise.all([
    loadAggregatorsFromSupabase(storeId),
    loadRoutingFromSupabase(storeId),
  ]);
  // Do NOT treat an empty Supabase store as a valid state (prevents wiping default 22 carriers).
  if (aggregators.length === 0 && !routing) return null;
  const deletedAggregatorIds = aggregators.filter((a) => a.isDeleted).map((a) => a.id);
  const activeAggs = aggregators.filter((a) => !a.isDeleted);
  return {
    storeId,
    aggregators: activeAggs.length > 0 || deletedAggregatorIds.length > 0
      ? mergeWithAllSpecs(storeId, activeAggs, deletedAggregatorIds)
      : buildDefaultAggregators(storeId),
    deletedAggregatorIds,
    routing: routing || {
      slaAllocation: 'auto_least_cost',
      requireCodOtp: true,
      blockHighRtoPincodes: true,
      autoPreShipmentVerify: true,
      freeShippingThreshold: 999,
      defaultShippingFee: 70,
      mcpAutoDispatchEnabled: true,
      ...DEFAULT_COD_ROUTING_FIELDS,
    },
    updatedAt: new Date().toISOString(),
  };
}

async function saveAggregatorsToSupabase(storeId: string, aggregators: LogisticsAggregatorConfig[]): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseLogisticsReady())) return;
  try {
    if (aggregators.length > 0) {
      const nowIso = new Date().toISOString();
      await Promise.allSettled(
        aggregators.map((a) =>
          safeSupabaseUpsert(
            'logistics_aggregators',
            {
              store_id: storeId,
              aggregator_id: a.id,
              name: a.name,
              short_code: a.shortCode,
              category: a.category,
              protocol: a.protocol,
              enabled: a.enabled,
              priority_rank: a.priorityRank,
              avg_sla_days: a.avgSlaDays,
              rto_rate_percent: a.rtoRatePercent,
              base_rate_inr: a.baseRateInr,
              serviceable_pincodes_label: a.serviceablePincodesLabel,
              api_base_url: a.apiBaseUrl,
              mcp_endpoint: a.mcpEndpoint,
              webhook_url: a.webhookUrl,
              home_url: a.homeUrl,
              signup_url: a.signupUrl,
              account_email: a.accountEmail || null,
              api_key_masked: a.apiKeyMasked || null,
              api_secret_masked: a.apiSecretMasked || null,
              environment: a.environment || 'SANDBOX',
              sandbox_base_url: a.sandboxBaseUrl || null,
              production_base_url: a.productionBaseUrl || null,
              docs_url: a.docsUrl || null,
              auth_type: a.authType || 'API_KEY',
              required_fields_json: a.requiredFields || [],
              credentials_masked_json: a.credentialsMasked || {},
              encrypted_credentials: a.encryptedCredentials || {},
              last_test_result: a.lastTestResult || null,
              connection_status: a.connectionStatus,
              last_tested_at: a.lastTestedAt || null,
              is_custom: Boolean(a.isCustom),
              is_deleted: Boolean(a.isDeleted),
              updated_at: nowIso,
            },
            'store_id,aggregator_id'
          )
        )
      );
      emitRealtimeEvent({
        table: 'logistics_aggregators',
        eventType: 'UPDATE',
        storeId,
        recordId: storeId,
      });
    }
  } catch {}
}

async function saveRoutingToSupabase(storeId: string, routing: LogisticsRoutingConfig): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseLogisticsReady())) return;
  try {
    const nowIso = new Date().toISOString();
    const basePayload = {
      store_id: storeId,
      sla_allocation: routing.slaAllocation,
      require_cod_otp: routing.requireCodOtp,
      block_high_rto_pincodes: routing.blockHighRtoPincodes,
      auto_pre_shipment_verify: routing.autoPreShipmentVerify,
      free_shipping_threshold: routing.freeShippingThreshold,
      default_shipping_fee: routing.defaultShippingFee,
      mcp_auto_dispatch_enabled: routing.mcpAutoDispatchEnabled,
      updated_at: nowIso,
    };
    const fullPayload = {
      ...basePayload,
      cod_enabled: routing.codEnabled !== false,
      cod_fee_inr: Math.max(0, Number(routing.codFeeInr || 0)),
      cod_fee_waive_threshold: Math.max(0, Number(routing.codFeeWaiveThreshold || 0)),
      cod_min_order_inr: Math.max(0, Number(routing.codMinOrderInr || 0)),
      cod_max_order_inr: Math.max(0, Number(routing.codMaxOrderInr || 0)),
      cod_partial_advance_percent: Math.max(0, Math.min(100, Number(routing.codPartialAdvancePercent || 0))),
      cod_blocked_pincodes: String(routing.codBlockedPincodes || '').trim(),
      cod_allowed_pincodes: String(routing.codAllowedPincodes || '').trim(),
    };
    // Always mirror COD policy in sync_app_state so settings persist across Render redeploys
    // even before migration 035_logistics_cod_options.sql is applied in Supabase SQL Editor.
    const [nativeOk] = await Promise.all([
      safeSupabaseUpsert('logistics_routing', fullPayload, 'store_id').catch(() => false),
      syncAppStateRecordSilently('logistics_cod_options', storeId, routing).catch(() => undefined),
    ]);
    let ok = nativeOk;
    if (!ok) {
      ok = await safeSupabaseUpsert('logistics_routing', basePayload, 'store_id').catch(() => false);
    }
    if (ok) {
      emitRealtimeEvent({
        table: 'logistics_routing',
        eventType: 'UPDATE',
        storeId,
        recordId: storeId,
      });
    }
  } catch {}
}

async function saveStateToSupabase(state: StoreLogisticsAggregatorState): Promise<void> {
  if (!(await ensureSupabaseLogisticsReady())) return;
  await Promise.all([
    saveAggregatorsToSupabase(state.storeId, state.aggregators),
    saveRoutingToSupabase(state.storeId, state.routing),
  ]);
}

async function getOrCreateState(rawStoreId: string): Promise<StoreLogisticsAggregatorState> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllStates();

  // 1. Prefer Supabase first when configured (multi-tenant parity across Render + localhost)
  if (!process.env.VITEST) {
    const supabaseState = await loadStateFromSupabase(storeId);
    if (supabaseState && supabaseState.aggregators.length > 0) {
      all[storeId] = supabaseState;
      writeAllStates(all);
      return supabaseState;
    }
  }

  // 2. Fallback to local JSON state if present and non-empty
  const existing = all[storeId];
  if (existing && Array.isArray(existing.aggregators) && existing.aggregators.length > 0) {
    return existing;
  }

  // 3. Create default state for first-time tenant and persist cleanly
  const defaultState: StoreLogisticsAggregatorState = {
    storeId,
    aggregators: buildDefaultAggregators(storeId),
    routing: {
      slaAllocation: 'auto_least_cost',
      requireCodOtp: true,
      blockHighRtoPincodes: true,
      autoPreShipmentVerify: true,
      freeShippingThreshold: 999,
      defaultShippingFee: 70,
      mcpAutoDispatchEnabled: true,
      ...DEFAULT_COD_ROUTING_FIELDS,
    },
    updatedAt: new Date().toISOString(),
  };
  all[storeId] = defaultState;
  writeAllStates(all);
  void saveStateToSupabase(defaultState).catch(() => {});
  return defaultState;
}

function saveState(state: StoreLogisticsAggregatorState): void {
  const all = readAllStates();
  state.updatedAt = new Date().toISOString();
  all[state.storeId] = state;
  writeAllStates(all);
  // Persist to Supabase tables in background (non-blocking, multi-tenant safe)
  void saveStateToSupabase(state).catch(() => {});
}

export async function getLogisticsAggregatorHub(rawStoreId: string): Promise<LogisticsHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  state.aggregators = mergeWithAllSpecs(storeId, state.aggregators, state.deletedAggregatorIds);
  const mergedAggs = state.aggregators;
  const settings = await settingsService.get(undefined, storeId).catch(() => null);
  const storeName =
    settings?.storeName ||
    storeId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const enabled = state.aggregators.filter((a) => a.enabled);
  const connectedCount = state.aggregators.filter((a) => a.connectionStatus === 'CONNECTED').length;
  const deletedCount = (state.deletedAggregatorIds || []).length;

  let avgSlaDays =
    enabled.length > 0
      ? Math.round((enabled.reduce((acc, a) => acc + a.avgSlaDays, 0) / enabled.length) * 10) / 10
      : 0;
  let avgRtoRatePercent =
    enabled.length > 0
      ? Math.round((enabled.reduce((acc, a) => acc + a.rtoRatePercent, 0) / enabled.length) * 10) / 10
      : 0;
  let realShipmentsCount = 0;
  let onTimePct: number | null =
    enabled.length > 0 ? Math.max(0, Math.min(100, Math.round((100 - avgRtoRatePercent) * 10) / 10)) : null;

  if (!process.env.VITEST && isSupabaseConfigured() && supabaseAdmin) {
    try {
      const { data: shipments } = await supabaseAdmin
        .from('logistics_shipments')
        .select('status,estimated_eta_days,carrier_short_code')
        .eq('store_id', storeId)
        .limit(200);
      if (Array.isArray(shipments) && shipments.length > 0) {
        realShipmentsCount = shipments.length;
        const delivered = shipments.filter((s: any) => s.status === 'delivered').length;
        const returned = shipments.filter((s: any) => s.status === 'returned').length;
        const closed = delivered + returned;
        if (closed > 0) {
          avgRtoRatePercent = Math.round((returned / closed) * 1000) / 10;
          onTimePct = Math.round((delivered / closed) * 1000) / 10;
        }
        const etaRows = shipments.map((s: any) => Number(s.estimated_eta_days || 0)).filter((n: number) => n > 0);
        if (etaRows.length > 0) {
          avgSlaDays = Math.round((etaRows.reduce((a: number, b: number) => a + b, 0) / etaRows.length) * 10) / 10;
        }
      }
    } catch {}
  }

  const maxPinLabel =
    enabled.map((a) => a.serviceablePincodesLabel).find((l) => /\d+,\d+/.test(l)) ||
    enabled[0]?.serviceablePincodesLabel ||
    '0 PINs';
  const courierChart = enabled.slice(0, 4).map((a) => ({
    code: a.shortCode || a.id.toUpperCase(),
    accuracyPct: Math.max(0, Math.min(100, Math.round((100 - Number(a.rtoRatePercent || 0)) * 10) / 10)),
  }));

  return {
    storeId,
    storeName,
    kpis: {
      totalAggregators: mergedAggs.length,
      enabledCount: enabled.length,
      connectedCount,
      avgSlaDays,
      avgRtoRatePercent,
      serviceablePincodes: maxPinLabel,
      onTimePct,
      realShipmentsCount,
      deletedCount,
      courierChart,
    },
    aggregators: mergedAggs.map(sanitizeAggregatorForClient),
    routing: state.routing,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function configureLogisticsAggregator(
  rawStoreId: string,
  input: {
    aggregatorId: string;
    enabled?: boolean;
    protocol?: AggregatorProtocol;
    environment?: AggregatorEnvironment;
    priorityRank?: number;
    apiBaseUrl?: string;
    sandboxBaseUrl?: string;
    productionBaseUrl?: string;
    mcpEndpoint?: string;
    webhookUrl?: string;
    accountEmail?: string;
    apiKey?: string;
    apiSecret?: string;
    credentials?: Record<string, string>;
  }
): Promise<LogisticsAggregatorConfig> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  state.aggregators = mergeWithAllSpecs(storeId, state.aggregators, state.deletedAggregatorIds);
  const agg = state.aggregators.find((a) => a.id === input.aggregatorId);
  if (!agg) throw new Error(`Logistics aggregator '${input.aggregatorId}' not found.`);

  if (typeof input.enabled === 'boolean') agg.enabled = input.enabled;
  if (input.protocol) agg.protocol = input.protocol;
  if (input.environment === 'PRODUCTION' || input.environment === 'SANDBOX') {
    agg.environment = input.environment;
  }
  if (input.sandboxBaseUrl?.trim()) agg.sandboxBaseUrl = input.sandboxBaseUrl.trim();
  if (input.productionBaseUrl?.trim()) agg.productionBaseUrl = input.productionBaseUrl.trim();
  if (input.apiBaseUrl?.trim()) {
    agg.apiBaseUrl = input.apiBaseUrl.trim();
  } else if (input.environment === 'PRODUCTION' && agg.productionBaseUrl) {
    agg.apiBaseUrl = agg.productionBaseUrl;
  } else if (input.environment === 'SANDBOX' && agg.sandboxBaseUrl) {
    agg.apiBaseUrl = agg.sandboxBaseUrl;
  }
  if (typeof input.priorityRank === 'number' && input.priorityRank >= 1) {
    agg.priorityRank = Math.round(input.priorityRank);
  }
  if (input.mcpEndpoint?.trim()) agg.mcpEndpoint = input.mcpEndpoint.trim();
  if (input.webhookUrl?.trim()) agg.webhookUrl = input.webhookUrl.trim();
  if (input.accountEmail !== undefined) agg.accountEmail = input.accountEmail.trim();

  const nextEnc: Record<string, string> = { ...(agg.encryptedCredentials || {}) };
  const nextMasked: Record<string, string> = { ...(agg.credentialsMasked || {}) };

  const storeCred = (k: string, rawVal?: string) => {
    const clean = String(rawVal || '').trim();
    if (!clean || clean.includes('•')) return;
    const encrypted = encryptLogisticsSecret(clean);
    if (encrypted) nextEnc[k] = encrypted;
    const masked = maskLogisticsValue(clean);
    if (masked) nextMasked[k] = masked;
    if (k === 'apiKey') agg.apiKeyMasked = masked;
    if (k === 'apiSecret') agg.apiSecretMasked = masked;
    if (k === 'accountEmail') agg.accountEmail = clean;
  };

  if (input.apiKey) storeCred('apiKey', input.apiKey);
  if (input.apiSecret) storeCred('apiSecret', input.apiSecret);
  if (input.accountEmail) storeCred('accountEmail', input.accountEmail);
  if (input.credentials && typeof input.credentials === 'object') {
    for (const [k, v] of Object.entries(input.credentials)) {
      if (typeof v === 'string') storeCred(k, v);
    }
  }
  agg.encryptedCredentials = nextEnc;
  agg.credentialsMasked = nextMasked;

  const hasCreds = Object.keys(nextEnc).length > 0 || Boolean(agg.apiKeyMasked);
  agg.connectionStatus = hasCreds ? (agg.environment === 'PRODUCTION' ? 'CONNECTED' : 'SANDBOX') : 'DISCONNECTED';
  agg.lastTestedAt = new Date().toISOString();

  saveState(state);
  void saveStateToSupabase(state).catch(() => {});
  void syncLogisticsToSellerPublishedStores(storeId).catch(() => {});
  return sanitizeAggregatorForClient(agg);
}

export async function pullAggregatorEnvIntoStore(
  rawStoreId: string,
  aggregatorId: string
): Promise<LogisticsAggregatorConfig> {
  const envCreds = readAggregatorEnvCredentials(aggregatorId);
  if (Object.keys(envCreds).length === 0) {
    throw new Error(`No environment variables configured on server for '${aggregatorId}'. Enter credentials manually.`);
  }
  return configureLogisticsAggregator(rawStoreId, {
    aggregatorId,
    enabled: true,
    credentials: envCreds,
  });
}

export async function addCustomLogisticsAggregator(
  rawStoreId: string,
  input: {
    id?: string;
    name: string;
    shortCode?: string;
    category?: AggregatorCategory;
    protocol?: AggregatorProtocol;
    environment?: AggregatorEnvironment;
    avgSlaDays?: number;
    rtoRatePercent?: number;
    baseRateInr?: number;
    serviceablePincodesLabel?: string;
    sandboxBaseUrl?: string;
    productionBaseUrl?: string;
    apiBaseUrl?: string;
    mcpEndpoint?: string;
    webhookUrl?: string;
    homeUrl?: string;
    signupUrl?: string;
    docsUrl?: string;
    enabled?: boolean;
    credentials?: Record<string, string>;
    apiKey?: string;
    apiSecret?: string;
    accountEmail?: string;
  }
): Promise<LogisticsAggregatorConfig> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const cleanName = String(input.name || '').trim();
  if (!cleanName) throw new Error('Partner name is required.');
  const state = await getOrCreateState(storeId);
  state.aggregators = mergeWithAllSpecs(storeId, state.aggregators, state.deletedAggregatorIds);

  const rawSlug = String(input.id || cleanName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  let id = rawSlug || `custom-${Date.now().toString(36)}`;
  if (state.aggregators.some((a) => a.id === id)) {
    id = `${id}-${Date.now().toString(36).slice(-4)}`;
  }

  const shortCode = (String(input.shortCode || '').trim() || cleanName.replace(/[^A-Za-z0-9]/g, '').slice(0, 4) || 'CUS').toUpperCase();
  const env: AggregatorEnvironment = input.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX';
  const sandboxBaseUrl = String(input.sandboxBaseUrl || input.apiBaseUrl || '').trim();
  const productionBaseUrl = String(input.productionBaseUrl || input.apiBaseUrl || '').trim();
  const apiBaseUrl = String(input.apiBaseUrl || (env === 'PRODUCTION' ? productionBaseUrl : sandboxBaseUrl)).trim();

  const encryptedCredentials: Record<string, string> = {};
  const credentialsMasked: Record<string, string> = {};
  let apiKeyMasked: string | undefined;
  let apiSecretMasked: string | undefined;
  let accountEmail: string | undefined;

  const storeCred = (k: string, rawVal?: string) => {
    const clean = String(rawVal || '').trim();
    if (!clean || clean.includes('•')) return;
    const encrypted = encryptLogisticsSecret(clean);
    if (encrypted) encryptedCredentials[k] = encrypted;
    const masked = maskLogisticsValue(clean);
    if (masked) credentialsMasked[k] = masked;
    if (k === 'apiKey') apiKeyMasked = masked;
    if (k === 'apiSecret') apiSecretMasked = masked;
    if (k === 'accountEmail') accountEmail = clean;
  };
  if (input.apiKey) storeCred('apiKey', input.apiKey);
  if (input.apiSecret) storeCred('apiSecret', input.apiSecret);
  if (input.accountEmail) storeCred('accountEmail', input.accountEmail);
  if (input.credentials && typeof input.credentials === 'object') {
    for (const [k, v] of Object.entries(input.credentials)) {
      if (typeof v === 'string') storeCred(k, v);
    }
  }

  const hasCreds = Object.keys(encryptedCredentials).length > 0;
  const created: LogisticsAggregatorConfig = {
    id,
    name: cleanName,
    shortCode,
    category: input.category || 'AGGREGATOR',
    protocol: input.protocol || 'REST_API',
    enabled: input.enabled !== false,
    priorityRank: state.aggregators.length + 1,
    avgSlaDays: Number.isFinite(Number(input.avgSlaDays)) && Number(input.avgSlaDays) > 0 ? Number(input.avgSlaDays) : 2.5,
    rtoRatePercent: Number.isFinite(Number(input.rtoRatePercent)) && Number(input.rtoRatePercent) >= 0 ? Number(input.rtoRatePercent) : 6.0,
    baseRateInr: Number.isFinite(Number(input.baseRateInr)) && Number(input.baseRateInr) >= 0 ? Number(input.baseRateInr) : 55,
    serviceablePincodesLabel: String(input.serviceablePincodesLabel || '18,000+ PINs').trim(),
    apiBaseUrl,
    sandboxBaseUrl,
    productionBaseUrl,
    mcpEndpoint: String(input.mcpEndpoint || `https://mcp.sellerhub.in/logistics/${storeId}/${id}`).trim(),
    webhookUrl: String(input.webhookUrl || `https://api.sellerhub.in/webhooks/logistics/${storeId}/${id}`).trim(),
    homeUrl: String(input.homeUrl || apiBaseUrl || '#').trim(),
    signupUrl: String(input.signupUrl || input.homeUrl || '#').trim(),
    docsUrl: String(input.docsUrl || input.homeUrl || '#').trim(),
    environment: env,
    authType: 'API_KEY',
    requiredFields: [
      { key: 'apiKey', label: 'API Key / Token', type: 'password', required: true, placeholder: 'Enter API key / token' },
      { key: 'apiSecret', label: 'API Secret / Password', type: 'password', required: false, placeholder: 'Enter secret / password' },
      { key: 'accountEmail', label: 'Account Email / ID', type: 'text', required: false, placeholder: 'api@courier.in' },
    ],
    accountEmail,
    apiKeyMasked,
    apiSecretMasked,
    credentialsMasked,
    encryptedCredentials,
    connectionStatus: hasCreds ? (env === 'PRODUCTION' ? 'CONNECTED' : 'SANDBOX') : 'DISCONNECTED',
    isCustom: true,
    isDeleted: false,
    lastTestedAt: new Date().toISOString(),
  };

  state.aggregators.push(created);
  state.deletedAggregatorIds = (state.deletedAggregatorIds || []).filter((d) => d !== id);
  saveState(state);
  void saveStateToSupabase(state).catch(() => {});
  void syncLogisticsToSellerPublishedStores(storeId).catch(() => {});
  return sanitizeAggregatorForClient(created);
}

export async function updateLogisticsAggregatorMeta(
  rawStoreId: string,
  input: {
    aggregatorId: string;
    name?: string;
    shortCode?: string;
    category?: AggregatorCategory;
    protocol?: AggregatorProtocol;
    environment?: AggregatorEnvironment;
    priorityRank?: number;
    avgSlaDays?: number;
    rtoRatePercent?: number;
    baseRateInr?: number;
    serviceablePincodesLabel?: string;
    apiBaseUrl?: string;
    sandboxBaseUrl?: string;
    productionBaseUrl?: string;
    mcpEndpoint?: string;
    webhookUrl?: string;
    homeUrl?: string;
    signupUrl?: string;
    docsUrl?: string;
    enabled?: boolean;
    accountEmail?: string;
    apiKey?: string;
    apiSecret?: string;
    credentials?: Record<string, string>;
  }
): Promise<LogisticsAggregatorConfig> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  state.aggregators = mergeWithAllSpecs(storeId, state.aggregators, state.deletedAggregatorIds);
  const agg = state.aggregators.find((a) => a.id === input.aggregatorId);
  if (!agg) throw new Error(`Logistics aggregator '${input.aggregatorId}' not found.`);

  if (input.name?.trim()) agg.name = input.name.trim();
  if (input.shortCode?.trim()) agg.shortCode = input.shortCode.trim().toUpperCase().slice(0, 6);
  if (input.category) agg.category = input.category;
  if (Number.isFinite(Number(input.avgSlaDays)) && Number(input.avgSlaDays) > 0) agg.avgSlaDays = Number(input.avgSlaDays);
  if (Number.isFinite(Number(input.rtoRatePercent)) && Number(input.rtoRatePercent) >= 0) agg.rtoRatePercent = Number(input.rtoRatePercent);
  if (Number.isFinite(Number(input.baseRateInr)) && Number(input.baseRateInr) >= 0) agg.baseRateInr = Number(input.baseRateInr);
  if (input.serviceablePincodesLabel?.trim()) agg.serviceablePincodesLabel = input.serviceablePincodesLabel.trim();
  if (input.homeUrl?.trim()) agg.homeUrl = input.homeUrl.trim();
  if (input.signupUrl?.trim()) agg.signupUrl = input.signupUrl.trim();
  if (input.docsUrl?.trim()) agg.docsUrl = input.docsUrl.trim();

  saveState(state);
  return configureLogisticsAggregator(storeId, {
    aggregatorId: input.aggregatorId,
    enabled: input.enabled,
    protocol: input.protocol,
    environment: input.environment,
    priorityRank: input.priorityRank,
    apiBaseUrl: input.apiBaseUrl,
    sandboxBaseUrl: input.sandboxBaseUrl,
    productionBaseUrl: input.productionBaseUrl,
    mcpEndpoint: input.mcpEndpoint,
    webhookUrl: input.webhookUrl,
    accountEmail: input.accountEmail,
    apiKey: input.apiKey,
    apiSecret: input.apiSecret,
    credentials: input.credentials,
  });
}

export async function deleteLogisticsAggregator(
  rawStoreId: string,
  aggregatorId: string
): Promise<{ deletedId: string }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const cleanId = String(aggregatorId || '').trim();
  if (!cleanId) throw new Error('aggregatorId is required.');
  const state = await getOrCreateState(storeId);
  state.aggregators = mergeWithAllSpecs(storeId, state.aggregators, state.deletedAggregatorIds);
  const target = state.aggregators.find((a) => a.id === cleanId);
  if (!target) throw new Error(`Logistics aggregator '${cleanId}' not found.`);

  state.aggregators = state.aggregators.filter((a) => a.id !== cleanId);
  const deletedSet = new Set(state.deletedAggregatorIds || []);
  if (!target.isCustom || AGGREGATOR_SPECS[cleanId]) {
    deletedSet.add(cleanId);
  }
  state.deletedAggregatorIds = Array.from(deletedSet);
  saveState(state);

  if (!process.env.VITEST && (await ensureSupabaseLogisticsReady())) {
    try {
      if (target.isCustom && !AGGREGATOR_SPECS[cleanId]) {
        await supabaseAdmin!
          .from('logistics_aggregators')
          .delete()
          .eq('store_id', storeId)
          .eq('aggregator_id', cleanId);
      } else {
        await safeSupabaseUpsert(
          'logistics_aggregators',
          {
            store_id: storeId,
            aggregator_id: cleanId,
            name: target.name,
            short_code: target.shortCode,
            category: target.category,
            protocol: target.protocol,
            enabled: false,
            connection_status: 'DISCONNECTED',
            is_custom: false,
            is_deleted: true,
            updated_at: new Date().toISOString(),
          },
          'store_id,aggregator_id'
        );
      }
      emitRealtimeEvent({
        table: 'logistics_aggregators',
        eventType: 'DELETE',
        storeId,
        recordId: cleanId,
      });
    } catch {}
  }

  void syncLogisticsToSellerPublishedStores(storeId).catch(() => {});
  return { deletedId: cleanId };
}

export async function restoreDefaultLogisticsAggregators(
  rawStoreId: string
): Promise<LogisticsHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const restoredIds = [...(state.deletedAggregatorIds || [])];
  state.deletedAggregatorIds = [];
  state.aggregators = mergeWithAllSpecs(storeId, state.aggregators, []);
  saveState(state);

  if (!process.env.VITEST && (await ensureSupabaseLogisticsReady()) && restoredIds.length > 0) {
    try {
      await Promise.allSettled(
        restoredIds.map((id) =>
          supabaseAdmin!
            .from('logistics_aggregators')
            .update({ is_deleted: false, updated_at: new Date().toISOString() })
            .eq('store_id', storeId)
            .eq('aggregator_id', id)
        )
      );
      emitRealtimeEvent({
        table: 'logistics_aggregators',
        eventType: 'UPDATE',
        storeId,
        recordId: storeId,
      });
    } catch {}
  }

  void syncLogisticsToSellerPublishedStores(storeId).catch(() => {});
  return getLogisticsAggregatorHub(storeId);
}

export async function testAggregatorConnection(
  rawStoreId: string,
  aggregatorId: string
): Promise<LogisticsAggregatorConfig> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  state.aggregators = mergeWithAllSpecs(storeId, state.aggregators, state.deletedAggregatorIds);
  const agg = state.aggregators.find((a) => a.id === aggregatorId);
  if (!agg) throw new Error(`Logistics aggregator '${aggregatorId}' not found.`);

  const env: AggregatorEnvironment = agg.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX';
  const endpoint = (env === 'PRODUCTION' ? agg.productionBaseUrl : agg.sandboxBaseUrl) || agg.apiBaseUrl;
  const hasCreds = Object.keys(agg.encryptedCredentials || {}).length > 0 || Boolean(agg.apiKeyMasked);
  const started = Date.now();
  let ok = false;
  let httpStatus: number | undefined;
  let message = 'Awaiting credentials for live API handshake.';

  if (endpoint && /^https?:\/\//i.test(endpoint)) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(endpoint, { method: 'HEAD', signal: ctrl.signal }).finally(() => clearTimeout(timer));
      httpStatus = res.status;
      ok = res.status > 0 && res.status < 500;
      message = ok
        ? `Endpoint reachable (HTTP ${res.status}) in ${env} mode${hasCreds ? ' • credentials saved' : ' • add credentials to go live'}.`
        : `Endpoint returned HTTP ${res.status}. Check ${env} base URL.`;
    } catch (err: any) {
      ok = hasCreds && env === 'SANDBOX';
      message = `Network check note: ${err?.name === 'AbortError' ? 'timeout (5s)' : (err?.message || 'unreachable')}.`;
    }
  }

  const latencyMs = Date.now() - started;
  const nextStatus: AggregatorConnectionStatus = hasCreds
    ? (ok ? 'CONNECTED' : (env === 'SANDBOX' ? 'SANDBOX' : 'DISCONNECTED'))
    : (ok ? 'SANDBOX' : 'DISCONNECTED');

  agg.enabled = true;
  agg.connectionStatus = nextStatus;
  agg.lastTestedAt = new Date().toISOString();
  agg.lastTestResult = {
    ok,
    status: nextStatus,
    environment: env,
    httpStatus,
    latencyMs,
    endpointTested: endpoint,
    message,
    checkedAt: agg.lastTestedAt,
  };

  saveState(state);
  void saveStateToSupabase(state).catch(() => {});
  void syncLogisticsToSellerPublishedStores(storeId).catch(() => {});
  return sanitizeAggregatorForClient(agg);
}

export async function updateLogisticsRouting(
  rawStoreId: string,
  patch: Partial<LogisticsRoutingConfig>
): Promise<LogisticsRoutingConfig> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  state.routing = {
    ...DEFAULT_COD_ROUTING_FIELDS,
    ...state.routing,
    ...(patch.slaAllocation ? { slaAllocation: patch.slaAllocation } : {}),
    ...(typeof patch.requireCodOtp === 'boolean' ? { requireCodOtp: patch.requireCodOtp } : {}),
    ...(typeof patch.blockHighRtoPincodes === 'boolean' ? { blockHighRtoPincodes: patch.blockHighRtoPincodes } : {}),
    ...(typeof patch.autoPreShipmentVerify === 'boolean' ? { autoPreShipmentVerify: patch.autoPreShipmentVerify } : {}),
    ...(typeof patch.freeShippingThreshold === 'number' ? { freeShippingThreshold: Math.max(0, patch.freeShippingThreshold) } : {}),
    ...(typeof patch.defaultShippingFee === 'number' ? { defaultShippingFee: Math.max(0, patch.defaultShippingFee) } : {}),
    ...(typeof patch.mcpAutoDispatchEnabled === 'boolean' ? { mcpAutoDispatchEnabled: patch.mcpAutoDispatchEnabled } : {}),
    ...(typeof patch.codEnabled === 'boolean' ? { codEnabled: patch.codEnabled } : {}),
    ...(typeof patch.codFeeInr === 'number' && Number.isFinite(patch.codFeeInr) ? { codFeeInr: Math.max(0, patch.codFeeInr) } : {}),
    ...(typeof patch.codFeeWaiveThreshold === 'number' && Number.isFinite(patch.codFeeWaiveThreshold) ? { codFeeWaiveThreshold: Math.max(0, patch.codFeeWaiveThreshold) } : {}),
    ...(typeof patch.codMinOrderInr === 'number' && Number.isFinite(patch.codMinOrderInr) ? { codMinOrderInr: Math.max(0, patch.codMinOrderInr) } : {}),
    ...(typeof patch.codMaxOrderInr === 'number' && Number.isFinite(patch.codMaxOrderInr) ? { codMaxOrderInr: Math.max(0, patch.codMaxOrderInr) } : {}),
    ...(typeof patch.codPartialAdvancePercent === 'number' && Number.isFinite(patch.codPartialAdvancePercent) ? { codPartialAdvancePercent: Math.max(0, Math.min(100, patch.codPartialAdvancePercent)) } : {}),
    ...(typeof patch.codBlockedPincodes === 'string' ? { codBlockedPincodes: patch.codBlockedPincodes.trim() } : {}),
    ...(typeof patch.codAllowedPincodes === 'string' ? { codAllowedPincodes: patch.codAllowedPincodes.trim() } : {}),
  };
  saveState(state);
  void saveStateToSupabase(state).catch(() => {});
  void syncLogisticsToSellerPublishedStores(storeId).catch(() => {});
  return state.routing;
}

export async function getBuyerLogisticsCheckoutQuote(
  rawStoreId: string,
  input: { subtotalInr?: number; destPincode?: string; weightGrams?: number; cod?: boolean; carrierId?: string }
): Promise<{
  storeId: string;
  shippingFeeInr: number;
  defaultShippingFeeInr: number;
  freeShippingApplied: boolean;
  freeShippingThresholdInr: number;
  codEnabled: boolean;
  codAllowed: boolean;
  codBlockReason: string | null;
  codFeeInr: number;
  codFeeWaived: boolean;
  codMinOrderInr: number;
  codMaxOrderInr: number;
  codPartialAdvancePercent: number;
  codAdvanceAmountInr: number;
  codBalanceOnDeliveryInr: number;
  requireCodOtp: boolean;
  blockHighRtoPincodes: boolean;
  slaAllocation: string;
  estimatedEtaDays: number;
  recommendedCarrier: string;
  recommendedCarrierId: string;
  activeCarriers: Array<{
    id: string;
    name: string;
    shortCode: string;
    etaDays: number;
    rateInr: number;
    rtoRiskPercent: number;
    recommended: boolean;
  }>;
  updatedAt: string;
}> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  state.aggregators = mergeWithAllSpecs(storeId, state.aggregators, state.deletedAggregatorIds);
  const subtotal = Math.max(0, Number(input.subtotalInr || 0));
  const freeThreshold = Math.max(0, Number(state.routing.freeShippingThreshold ?? 999));
  const defaultFee = Math.max(0, Number(state.routing.defaultShippingFee ?? 70));
  const freeShippingApplied = freeThreshold > 0 && subtotal >= freeThreshold;
  const pin = String(input.destPincode || '').trim();
  const codPolicy = evaluateCodEligibility(state.routing, { subtotalInr: subtotal, destPincode: pin });
  const codAllowed = codPolicy.codAllowed;

  const quotes = await calculateLiveShippingQuotes(storeId, {
    originPincode: '302001',
    destPincode: pin || '400001',
    weightGrams: Math.max(100, Number(input.weightGrams || 500)),
    cod: Boolean(input.cod && codAllowed),
    subtotalInr: subtotal,
  });

  const activeById = new Map(state.aggregators.map((a) => [a.id, a]));
  const carriers = quotes.map((q) => {
    const meta = activeById.get(q.aggregatorId);
    return {
      id: q.aggregatorId,
      name: q.name,
      shortCode: meta?.shortCode || q.aggregatorId.toUpperCase().slice(0, 4),
      etaDays: q.etaDays,
      rateInr: freeShippingApplied ? 0 : q.estimatedRateInr,
      rtoRiskPercent: q.rtoRiskPercent,
      recommended: Boolean(q.recommended),
    };
  });

  const requested = input.carrierId ? carriers.find((c) => c.id === input.carrierId) : undefined;
  const best = requested || carriers[0];
  const baseShippingFeeInr = freeShippingApplied ? 0 : (best ? best.rateInr : defaultFee);
  const shippingFeeInr = baseShippingFeeInr;

  return {
    storeId,
    shippingFeeInr,
    defaultShippingFeeInr: defaultFee,
    freeShippingApplied,
    freeShippingThresholdInr: freeThreshold,
    codEnabled: codPolicy.codEnabled,
    codAllowed: codPolicy.codAllowed,
    codBlockReason: codPolicy.codBlockReason,
    codFeeInr: codPolicy.codFeeInr,
    codFeeWaived: codPolicy.codFeeWaived,
    codMinOrderInr: codPolicy.codMinOrderInr,
    codMaxOrderInr: codPolicy.codMaxOrderInr,
    codPartialAdvancePercent: codPolicy.codPartialAdvancePercent,
    codAdvanceAmountInr: codPolicy.codAdvanceAmountInr,
    codBalanceOnDeliveryInr: codPolicy.codBalanceOnDeliveryInr,
    requireCodOtp: Boolean(state.routing.requireCodOtp),
    blockHighRtoPincodes: Boolean(state.routing.blockHighRtoPincodes),
    slaAllocation: state.routing.slaAllocation || 'auto_least_cost',
    estimatedEtaDays: best?.etaDays ?? 2.2,
    recommendedCarrier: best?.name ?? 'Shiprocket Express',
    recommendedCarrierId: best?.id ?? 'shiprocket',
    activeCarriers: carriers,
    updatedAt: state.updatedAt || new Date().toISOString(),
  };
}

export async function getAdminLogisticsOverview(): Promise<{
  totalStoresConfigured: number;
  stores: Array<{
    storeId: string;
    enabledCarriersCount: number;
    connectedCarriersCount: number;
    freeShippingThreshold: number;
    defaultShippingFee: number;
    slaAllocation: string;
    requireCodOtp: boolean;
    blockHighRtoPincodes: boolean;
    updatedAt: string;
  }>;
}> {
  const all = readAllStates();
  const stores = Object.values(all).map((st) => ({
    storeId: st.storeId,
    enabledCarriersCount: (st.aggregators || []).filter((a) => a.enabled).length,
    connectedCarriersCount: (st.aggregators || []).filter((a) => a.connectionStatus === 'CONNECTED').length,
    freeShippingThreshold: st.routing?.freeShippingThreshold ?? 999,
    defaultShippingFee: st.routing?.defaultShippingFee ?? 70,
    slaAllocation: st.routing?.slaAllocation ?? 'balanced',
    requireCodOtp: Boolean(st.routing?.requireCodOtp),
    blockHighRtoPincodes: Boolean(st.routing?.blockHighRtoPincodes),
    updatedAt: st.updatedAt,
  }));
  return { totalStoresConfigured: stores.length, stores };
}

export async function calculateLiveShippingQuotes(
  rawStoreId: string,
  input: { originPincode: string; destPincode: string; weightGrams: number; cod?: boolean; subtotalInr?: number }
): Promise<Array<{
  aggregatorId: string;
  name: string;
  protocol: AggregatorProtocol;
  estimatedRateInr: number;
  etaDays: number;
  rtoRiskPercent: number;
  recommended: boolean;
}>> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const weightKg = Math.max(0.5, Math.ceil(Number(input.weightGrams || 500) / 500) * 0.5);
  const codEval = evaluateCodEligibility(state.routing, {
    subtotalInr: input.subtotalInr,
    destPincode: input.destPincode,
  });
  // Carrier quote remains clean shipping freight; seller's COD handling fee is exposed via `codFeeInr`
  // so it is never double-counted between shipping rate and COD handling fee.
  const codSurcharge = input.cod && !codEval.codFeeInr ? 0 : 0;
  const sameZone =
    String(input.originPincode || '').slice(0, 2) === String(input.destPincode || '').slice(0, 2);
  const zoneMultiplier = sameZone ? 0.9 : 1.15;

  const active = state.aggregators.filter((a) => a.enabled);
  const pool = active.length > 0 ? active : state.aggregators.slice(0, 4);

  const quotes = pool.map((a) => ({
    aggregatorId: a.id,
    name: a.name,
    protocol: a.protocol,
    estimatedRateInr: Math.round(a.baseRateInr * weightKg * zoneMultiplier + codSurcharge),
    etaDays: sameZone ? Math.max(0.5, Math.round(a.avgSlaDays * 0.8 * 10) / 10) : a.avgSlaDays,
    rtoRiskPercent: a.rtoRatePercent,
    recommended: false,
  }));

  quotes.sort((a, b) =>
    state.routing.slaAllocation === 'fastest_air'
      ? a.etaDays - b.etaDays
      : a.estimatedRateInr - b.estimatedRateInr
  );
  if (quotes[0]) quotes[0].recommended = true;
  return quotes;
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

function pdfEscape(str: string): string {
  return String(str ?? '').replace(/[\(\)\\]/g, '');
}

export function buildLogisticsCsv(hub: LogisticsHubResponse): string {
  const headers = [
    'ID',
    'Partner Name',
    'Category',
    'Protocol',
    'Enabled',
    'Status',
    'Priority',
    'Avg SLA (Days)',
    'RTO %',
    'Base Rate (INR)',
    'Coverage',
    'MCP Endpoint',
    'API Base URL',
  ];
  const rows = hub.aggregators.map((a) => [
    a.id,
    a.name,
    a.category,
    a.protocol,
    a.enabled ? 'Yes' : 'No',
    a.connectionStatus,
    a.priorityRank,
    a.avgSlaDays,
    a.rtoRatePercent,
    a.baseRateInr,
    a.serviceablePincodesLabel,
    a.mcpEndpoint,
    a.apiBaseUrl,
  ]);
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}

export function buildLogisticsExcelBuffer(hub: LogisticsHubResponse): Buffer {
  const zip = new AdmZip();

  const aggRows: Array<Array<string | number>> = [
    ['Partner', 'Category', 'Protocol', 'Enabled', 'Status', 'SLA (Days)', 'RTO %', 'Base Rate (INR)', 'MCP Endpoint', 'API Base URL'],
    ...hub.aggregators.map((a) => [
      a.name,
      a.category,
      a.protocol,
      a.enabled ? 'Active' : 'Inactive',
      a.connectionStatus,
      a.avgSlaDays,
      a.rtoRatePercent,
      a.baseRateInr,
      a.mcpEndpoint,
      a.apiBaseUrl,
    ]),
  ];

  const routingRows: Array<Array<string | number>> = [
    ['Setting', 'Value'],
    ['Store Name', hub.storeName],
    ['Store ID', hub.storeId],
    ['SLA Allocation Engine', hub.routing.slaAllocation],
    ['MCP Auto-Dispatch', hub.routing.mcpAutoDispatchEnabled ? 'Enabled' : 'Disabled'],
    ['COD Enabled', hub.routing.codEnabled !== false ? 'Yes' : 'No'],
    ['COD Handling Fee (INR)', Number(hub.routing.codFeeInr || 0)],
    ['COD Fee Waive Threshold (INR)', Number(hub.routing.codFeeWaiveThreshold || 0)],
    ['COD Min Order (INR)', Number(hub.routing.codMinOrderInr || 0)],
    ['COD Max Order (INR)', Number(hub.routing.codMaxOrderInr || 0)],
    ['COD Partial Advance (%)', Number(hub.routing.codPartialAdvancePercent || 0)],
    ['COD Blocked PINs', String(hub.routing.codBlockedPincodes || '')],
    ['COD Allowed PINs', String(hub.routing.codAllowedPincodes || '')],
    ['COD WhatsApp OTP', hub.routing.requireCodOtp ? 'Enabled' : 'Disabled'],
    ['High-RTO PIN Shield', hub.routing.blockHighRtoPincodes ? 'Enabled' : 'Disabled'],
    ['Free Shipping Threshold (INR)', hub.routing.freeShippingThreshold],
    ['Default Shipping Fee (INR)', hub.routing.defaultShippingFee],
  ];

  const sheetXml = (rows: Array<Array<string | number>>): string => {
    const rowsXml = rows.map((row, rIdx) => {
      const cells = row.map((cell, cIdx) => {
        const ref = `${String.fromCharCode(65 + cIdx)}${rIdx + 1}`;
        if (typeof cell === 'number') return `<c r="${ref}"><v>${cell}</v></c>`;
        return `<c r="${ref}" t="inlineStr"><is><t>${pdfEscape(cell)}</t></is></c>`;
      });
      return `<row r="${rIdx + 1}">${cells.join('')}</row>`;
    });
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml.join('')}</sheetData></worksheet>`;
  };

  const sheet1Xml = sheetXml(aggRows);
  const sheet2Xml = sheetXml(routingRows);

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
  zip.addFile('xl/workbook.xml', Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="Aggregators" sheetId="1" r:id="rId1"/><sheet name="Routing &amp; RTO Rules" sheetId="2" r:id="rId2"/></sheets></workbook>`, 'utf-8'));
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(sheet1Xml, 'utf-8'));
  zip.addFile('xl/worksheets/sheet2.xml', Buffer.from(sheet2Xml, 'utf-8'));
  return zip.toBuffer();
}

export function buildLogisticsPdfBuffer(hub: LogisticsHubResponse): Buffer {
  const esc = (str: string) => String(str ?? '').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB LOGISTICS AGGREGATORS, MCP &amp; API CONFIGURATION REPORT', bold: true, size: 12 },
    {
      text: `Store: ${hub.storeName} (${hub.storeId})   |   Generated: ${hub.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    {
      text: `Active Partners: ${hub.kpis.enabledCount}/${hub.kpis.totalAggregators}   |   Connected: ${hub.kpis.connectedCount}   |   Avg SLA: ${hub.kpis.avgSlaDays}d   |   Routing: ${hub.routing.slaAllocation}`,
      bold: true,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'PARTNER                CATEGORY       PROTOCOL        STATUS        SLA    RATE    ACTIVE', bold: true, size: 8 },
  ];

  for (const a of hub.aggregators) {
    const nm = a.name.slice(0, 21).padEnd(22, ' ');
    const ct = a.category.slice(0, 13).padEnd(14, ' ');
    const pr = a.protocol.slice(0, 14).padEnd(15, ' ');
    const st = a.connectionStatus.slice(0, 12).padEnd(13, ' ');
    const sla = `${a.avgSlaDays}d`.padEnd(6, ' ');
    const rt = `INR ${a.baseRateInr}`.padEnd(8, ' ');
    const en = a.enabled ? 'YES' : 'NO';
    lines.push({ text: `${nm} ${ct} ${pr} ${st} ${sla} ${rt} ${en}`, size: 8 });
  }

  const streamOps: string[] = ['BT'];
  let y = 760;
  for (const line of lines) {
    const font = line.bold ? '/F2' : '/F1';
    const size = line.size || 9;
    streamOps.push(`${font} ${size} Tf`);
    streamOps.push(`1 0 0 1 40 ${y} Tm`);
    streamOps.push(`(${esc(line.text)}) Tj`);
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

const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');
const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function listPublishedFoldersForStore(storeId: string): string[] {
  const matches: string[] = [];
  try {
    if (!fs.existsSync(PUBLISHED_DIR)) return matches;
    for (const ent of fs.readdirSync(PUBLISHED_DIR, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const slug = ent.name;
      if (slug === storeId || slug.startsWith(`${storeId}-`)) {
        matches.push(slug);
        continue;
      }
      const sp = path.join(PUBLISHED_DIR, slug, 'data', 'settings.json');
      if (fs.existsSync(sp)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(sp, 'utf-8'));
          if (parsed?.storeId === storeId || parsed?.storeSlug === storeId) matches.push(slug);
        } catch {}
      }
    }
  } catch {}
  return Array.from(new Set(matches));
}

export async function writeLogisticsConfigToPublishedDir(storeId: string, outputDir: string): Promise<void> {
  const state = await getOrCreateState(storeId);
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  const publicPayload = {
    storeId: state.storeId,
    routing: state.routing,
    activeCarriers: state.aggregators
      .filter((a) => a.enabled)
      .map((a) => ({
        id: a.id,
        name: a.name,
        shortCode: a.shortCode,
        category: a.category,
        avgSlaDays: a.avgSlaDays,
        baseRateInr: a.baseRateInr,
        serviceablePincodesLabel: a.serviceablePincodesLabel,
      })),
    updatedAt: state.updatedAt,
  };

  fs.writeFileSync(path.join(dataDir, 'logistics-config.json'), JSON.stringify(publicPayload, null, 2), 'utf-8');

  const settingsPath = path.join(dataDir, 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      settingsJson.logistics = publicPayload;
      fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
    } catch {}
  }
}

export async function syncLogisticsToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const slugs = listPublishedFoldersForStore(storeId);
  for (const slug of slugs) {
    await writeLogisticsConfigToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
  }
  return slugs;
}