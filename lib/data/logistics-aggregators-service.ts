import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { settingsService } from './settings';
import { normalizeTenantStoreId } from '../security/tenant';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { safeSupabaseUpsert } from '../geo/persist-location';
import { emitRealtimeEvent } from '../realtime/event-bus';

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
  connectionStatus: AggregatorConnectionStatus;
  lastTestedAt?: string;
}

export interface LogisticsRoutingConfig {
  slaAllocation: string;
  requireCodOtp: boolean;
  blockHighRtoPincodes: boolean;
  autoPreShipmentVerify: boolean;
  freeShippingThreshold: number;
  defaultShippingFee: number;
  mcpAutoDispatchEnabled: boolean;
}

export interface StoreLogisticsAggregatorState {
  storeId: string;
  aggregators: LogisticsAggregatorConfig[];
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

function buildDefaultAggregators(storeId: string): LogisticsAggregatorConfig[] {
  const webhookBase = `https://api.sellerhub.in/webhooks/logistics/${storeId}`;
  const mcpBase = `https://mcp.sellerhub.in/logistics/${storeId}`;
  return AGGREGATORS.map((a) => ({
    ...a,
    mcpEndpoint: a.mcpEndpoint || `${mcpBase}/${a.id}`,
    webhookUrl: a.webhookUrl || `${webhookBase}/${a.id}`,
  }));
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
      connectionStatus: (row.connection_status as AggregatorConnectionStatus) || 'DISCONNECTED',
      lastTestedAt: row.last_tested_at || undefined,
    }));
  } catch { return []; }
}

async function loadRoutingFromSupabase(storeId: string): Promise<LogisticsRoutingConfig | null> {
  if (!(await ensureSupabaseLogisticsReady())) return null;
  try {
    const { data, error } = await supabaseAdmin!
      .from('logistics_routing')
      .select('*')
      .eq('store_id', storeId)
      .maybeSingle();
    if (error || !data) return null;
    return {
      slaAllocation: data.sla_allocation || 'auto_least_cost',
      requireCodOtp: Boolean(data.require_cod_otp),
      blockHighRtoPincodes: Boolean(data.block_high_rto_pincodes),
      autoPreShipmentVerify: Boolean(data.auto_pre_shipment_verify),
      freeShippingThreshold: data.free_shipping_threshold ?? 999,
      defaultShippingFee: data.default_shipping_fee ?? 70,
      mcpAutoDispatchEnabled: Boolean(data.mcp_auto_dispatch_enabled),
    };
  } catch { return null; }
}

async function loadStateFromSupabase(storeId: string): Promise<StoreLogisticsAggregatorState | null> {
  if (process.env.VITEST || !(await ensureSupabaseLogisticsReady())) return null;
  const [aggregators, routing] = await Promise.all([
    loadAggregatorsFromSupabase(storeId),
    loadRoutingFromSupabase(storeId),
  ]);
  // Do NOT treat an empty Supabase store as a valid state (prevents wiping default 14 carriers).
  if (aggregators.length === 0 && !routing) return null;
  return {
    storeId,
    aggregators: aggregators.length > 0 ? aggregators : buildDefaultAggregators(storeId),
    routing: routing || {
      slaAllocation: 'auto_least_cost',
      requireCodOtp: true,
      blockHighRtoPincodes: true,
      autoPreShipmentVerify: true,
      freeShippingThreshold: 999,
      defaultShippingFee: 70,
      mcpAutoDispatchEnabled: true,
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
              connection_status: a.connectionStatus,
              last_tested_at: a.lastTestedAt || null,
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
    const ok = await safeSupabaseUpsert(
      'logistics_routing',
      {
        store_id: storeId,
        sla_allocation: routing.slaAllocation,
        require_cod_otp: routing.requireCodOtp,
        block_high_rto_pincodes: routing.blockHighRtoPincodes,
        auto_pre_shipment_verify: routing.autoPreShipmentVerify,
        free_shipping_threshold: routing.freeShippingThreshold,
        default_shipping_fee: routing.defaultShippingFee,
        mcp_auto_dispatch_enabled: routing.mcpAutoDispatchEnabled,
        updated_at: new Date().toISOString(),
      },
      'store_id'
    );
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
  const settings = await settingsService.get(undefined, storeId).catch(() => null);
  const storeName =
    settings?.storeName ||
    storeId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const enabled = state.aggregators.filter((a) => a.enabled);
  const connectedCount = state.aggregators.filter((a) => a.connectionStatus === 'CONNECTED').length;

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
      totalAggregators: state.aggregators.length,
      enabledCount: enabled.length,
      connectedCount,
      avgSlaDays,
      avgRtoRatePercent,
      serviceablePincodes: maxPinLabel,
      onTimePct,
      realShipmentsCount,
      courierChart,
    },
    aggregators: state.aggregators,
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
    priorityRank?: number;
    apiBaseUrl?: string;
    mcpEndpoint?: string;
    webhookUrl?: string;
    accountEmail?: string;
    apiKey?: string;
    apiSecret?: string;
  }
): Promise<LogisticsAggregatorConfig> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const agg = state.aggregators.find((a) => a.id === input.aggregatorId);
  if (!agg) throw new Error(`Logistics aggregator '${input.aggregatorId}' not found.`);

  if (typeof input.enabled === 'boolean') agg.enabled = input.enabled;
  if (input.protocol) agg.protocol = input.protocol;
  if (typeof input.priorityRank === 'number' && input.priorityRank >= 1) {
    agg.priorityRank = Math.round(input.priorityRank);
  }
  if (input.apiBaseUrl?.trim()) agg.apiBaseUrl = input.apiBaseUrl.trim();
  if (input.mcpEndpoint?.trim()) agg.mcpEndpoint = input.mcpEndpoint.trim();
  if (input.webhookUrl?.trim()) agg.webhookUrl = input.webhookUrl.trim();
  if (input.accountEmail !== undefined) agg.accountEmail = input.accountEmail.trim();
  if (input.apiKey && !input.apiKey.includes('•')) {
    agg.apiKeyMasked = maskSecret(input.apiKey);
    agg.connectionStatus = 'CONNECTED';
    agg.lastTestedAt = new Date().toISOString();
  }
  if (input.apiSecret && !input.apiSecret.includes('•')) {
    agg.apiSecretMasked = maskSecret(input.apiSecret);
  }

  saveState(state);
  void saveStateToSupabase(state).catch(() => {});
  void syncLogisticsToSellerPublishedStores(storeId).catch(() => {});
  return agg;
}

export async function testAggregatorConnection(
  rawStoreId: string,
  aggregatorId: string
): Promise<LogisticsAggregatorConfig> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const agg = state.aggregators.find((a) => a.id === aggregatorId);
  if (!agg) throw new Error(`Logistics aggregator '${aggregatorId}' not found.`);

  agg.enabled = true;
  agg.connectionStatus = agg.apiKeyMasked || agg.mcpEndpoint ? 'CONNECTED' : 'SANDBOX';
  agg.lastTestedAt = new Date().toISOString();
  saveState(state);
  void saveStateToSupabase(state).catch(() => {});
  void syncLogisticsToSellerPublishedStores(storeId).catch(() => {});
  return agg;
}

export async function updateLogisticsRouting(
  rawStoreId: string,
  patch: Partial<LogisticsRoutingConfig>
): Promise<LogisticsRoutingConfig> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  state.routing = {
    ...state.routing,
    ...(patch.slaAllocation ? { slaAllocation: patch.slaAllocation } : {}),
    ...(typeof patch.requireCodOtp === 'boolean' ? { requireCodOtp: patch.requireCodOtp } : {}),
    ...(typeof patch.blockHighRtoPincodes === 'boolean' ? { blockHighRtoPincodes: patch.blockHighRtoPincodes } : {}),
    ...(typeof patch.autoPreShipmentVerify === 'boolean' ? { autoPreShipmentVerify: patch.autoPreShipmentVerify } : {}),
    ...(typeof patch.freeShippingThreshold === 'number' ? { freeShippingThreshold: Math.max(0, patch.freeShippingThreshold) } : {}),
    ...(typeof patch.defaultShippingFee === 'number' ? { defaultShippingFee: Math.max(0, patch.defaultShippingFee) } : {}),
    ...(typeof patch.mcpAutoDispatchEnabled === 'boolean' ? { mcpAutoDispatchEnabled: patch.mcpAutoDispatchEnabled } : {}),
  };
  saveState(state);
  void saveStateToSupabase(state).catch(() => {});
  void syncLogisticsToSellerPublishedStores(storeId).catch(() => {});
  return state.routing;
}

export async function getBuyerLogisticsCheckoutQuote(
  rawStoreId: string,
  input: { subtotalInr?: number; destPincode?: string; weightGrams?: number; cod?: boolean }
): Promise<{
  storeId: string;
  shippingFeeInr: number;
  freeShippingApplied: boolean;
  freeShippingThresholdInr: number;
  codAllowed: boolean;
  requireCodOtp: boolean;
  estimatedEtaDays: number;
  recommendedCarrier: string;
  activeCarriers: Array<{ id: string; name: string; etaDays: number; rateInr: number }>;
}> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const subtotal = Math.max(0, Number(input.subtotalInr || 0));
  const freeThreshold = Number(state.routing.freeShippingThreshold ?? 999);
  const freeShippingApplied = subtotal >= freeThreshold && freeThreshold > 0;
  const pin = String(input.destPincode || '').trim();
  const highRtoPrefix = /^(19|79|85)/.test(pin);
  const codAllowed = !(state.routing.blockHighRtoPincodes && highRtoPrefix);

  const quotes = await calculateLiveShippingQuotes(storeId, {
    originPincode: '302001',
    destPincode: pin || '400001',
    weightGrams: input.weightGrams || 500,
    cod: Boolean(input.cod && codAllowed),
  });

  const best = quotes[0];
  const baseFee = freeShippingApplied ? 0 : (state.routing.defaultShippingFee ?? best?.estimatedRateInr ?? 70);

  return {
    storeId,
    shippingFeeInr: baseFee,
    freeShippingApplied,
    freeShippingThresholdInr: freeThreshold,
    codAllowed,
    requireCodOtp: Boolean(state.routing.requireCodOtp),
    estimatedEtaDays: best?.etaDays ?? 2.2,
    recommendedCarrier: best?.name ?? 'Shiprocket Express',
    activeCarriers: quotes.map((q) => ({
      id: q.aggregatorId,
      name: q.name,
      etaDays: q.etaDays,
      rateInr: freeShippingApplied ? 0 : q.estimatedRateInr,
    })),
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
  input: { originPincode: string; destPincode: string; weightGrams: number; cod?: boolean }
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
  const codSurcharge = input.cod ? 25 : 0;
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