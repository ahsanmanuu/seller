import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { prisma } from '../prisma';
import { settingsService } from './settings';
import { normalizeTenantStoreId } from '../security/tenant';

export type PaymentGatewayProtocol = 'HYBRID_MCP_API' | 'REST_API' | 'UPI_INTENT' | 'BUILTIN';
export type PaymentGatewayMode = 'SANDBOX' | 'LIVE';
export type PaymentGatewayStatus = 'CONNECTED' | 'SANDBOX' | 'DISCONNECTED';

export interface CustomerPaymentGatewayConfig {
  id: string;
  name: string;
  shortCode: string;
  feeSummary: string;
  isFreeSetup: boolean;
  protocol: PaymentGatewayProtocol;
  mode: PaymentGatewayMode;
  enabled: boolean;
  priorityRank: number;
  supportsUpi: boolean;
  supportsCards: boolean;
  supportsNetbanking: boolean;
  supportsWallets: boolean;
  homeUrl: string;
  signupUrl: string;
  docsUrl: string;
  apiBaseUrl: string;
  mcpEndpoint: string;
  webhookUrl: string;
  merchantKeyMasked?: string;
  merchantSecretMasked?: string;
  upiVpa?: string;
  connectionStatus: PaymentGatewayStatus;
  lastTestedAt?: string;
}

export interface CheckoutPaymentPreferences {
  enableDirectUpiQr: boolean;
  enableCodOtp: boolean;
  autoSyncPublishedStores: boolean;
  showTrustBadges: boolean;
  preferredCurrency: string;
}

export interface StorePaymentGatewaysState {
  storeId: string;
  gateways: CustomerPaymentGatewayConfig[];
  preferences: CheckoutPaymentPreferences;
  syncedPublishedSlugs: string[];
  updatedAt: string;
}

export interface PaymentGatewaysHubResponse {
  storeId: string;
  storeName: string;
  kpis: {
    totalGateways: number;
    enabledCount: number;
    connectedCount: number;
    freeUpiCount: number;
    syncedStoresCount: number;
  };
  gateways: CustomerPaymentGatewayConfig[];
  preferences: CheckoutPaymentPreferences;
  syncedPublishedSlugs: string[];
  lastSyncedAt: string;
}

const GATEWAYS_FILE = path.resolve(process.cwd(), 'data', 'seller-payment-gateways.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');
const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function syncPaymentGatewaysToBuilderBlueprintSilently(state: StorePaymentGatewaysState): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${state.storeId}.json`);
    if (!fs.existsSync(bpPath)) return;
    const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
    bp.paymentGateways = buildPublicStorefrontPaymentConfig(state);
    fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
  } catch {
    // non-blocking builder blueprint sync
  }
}

function buildDefaultGateways(storeId: string): CustomerPaymentGatewayConfig[] {
  const webhookBase = `https://api.sellerhub.in/webhooks/payments/${storeId}`;
  const mcpBase = `https://mcp.sellerhub.in/payments/${storeId}`;
  return [
    {
      id: 'direct_upi',
      name: 'Direct Bharat UPI / QR',
      shortCode: 'UPI',
      feeSummary: '0% Fee Forever (Free)',
      isFreeSetup: true,
      protocol: 'UPI_INTENT',
      mode: 'LIVE',
      enabled: true,
      priorityRank: 1,
      supportsUpi: true,
      supportsCards: false,
      supportsNetbanking: false,
      supportsWallets: true,
      homeUrl: 'https://www.npci.org.in/what-we-do/upi/product-overview',
      signupUrl: 'https://www.npci.org.in/what-we-do/upi/product-overview',
      docsUrl: 'https://www.npci.org.in/',
      apiBaseUrl: 'upi://pay',
      mcpEndpoint: `${mcpBase}/direct-upi`,
      webhookUrl: `${webhookBase}/direct-upi`,
      upiVpa: `${storeId}@okaxis`,
      connectionStatus: 'CONNECTED',
    },
    {
      id: 'razorpay',
      name: 'Razorpay India',
      shortCode: 'RZP',
      feeSummary: 'Free Signup • 0% UPI / 2% Cards',
      isFreeSetup: true,
      protocol: 'HYBRID_MCP_API',
      mode: 'SANDBOX',
      enabled: true,
      priorityRank: 2,
      supportsUpi: true,
      supportsCards: true,
      supportsNetbanking: true,
      supportsWallets: true,
      homeUrl: 'https://razorpay.com/',
      signupUrl: 'https://dashboard.razorpay.com/signup',
      docsUrl: 'https://razorpay.com/docs/api/',
      apiBaseUrl: 'https://api.razorpay.com/v1',
      mcpEndpoint: `${mcpBase}/razorpay`,
      webhookUrl: `${webhookBase}/razorpay`,
      connectionStatus: 'SANDBOX',
    },
    {
      id: 'cashfree',
      name: 'Cashfree Payments',
      shortCode: 'CF',
      feeSummary: 'Free Setup • 0% UPI',
      isFreeSetup: true,
      protocol: 'HYBRID_MCP_API',
      mode: 'SANDBOX',
      enabled: false,
      priorityRank: 3,
      supportsUpi: true,
      supportsCards: true,
      supportsNetbanking: true,
      supportsWallets: true,
      homeUrl: 'https://www.cashfree.com/',
      signupUrl: 'https://merchant.cashfree.com/merchants/signup',
      docsUrl: 'https://www.cashfree.com/docs/api-reference/',
      apiBaseUrl: 'https://api.cashfree.com/pg',
      mcpEndpoint: `${mcpBase}/cashfree`,
      webhookUrl: `${webhookBase}/cashfree`,
      connectionStatus: 'DISCONNECTED',
    },
    {
      id: 'phonepe',
      name: 'PhonePe Payment Gateway',
      shortCode: 'PPE',
      feeSummary: '0% MDR on UPI & RuPay',
      isFreeSetup: true,
      protocol: 'HYBRID_MCP_API',
      mode: 'SANDBOX',
      enabled: false,
      priorityRank: 4,
      supportsUpi: true,
      supportsCards: true,
      supportsNetbanking: true,
      supportsWallets: true,
      homeUrl: 'https://www.phonepe.com/business-solutions/payment-gateway/',
      signupUrl: 'https://business.phonepe.com/',
      docsUrl: 'https://developer.phonepe.com/',
      apiBaseUrl: 'https://api.phonepe.com/apis/hermes',
      mcpEndpoint: `${mcpBase}/phonepe`,
      webhookUrl: `${webhookBase}/phonepe`,
      connectionStatus: 'DISCONNECTED',
    },
    {
      id: 'amazon_pay',
      name: 'Amazon Pay India',
      shortCode: 'AMZ',
      feeSummary: '0% UPI • 1.5–2% Cards',
      isFreeSetup: true,
      protocol: 'HYBRID_MCP_API',
      mode: 'SANDBOX',
      enabled: false,
      priorityRank: 5,
      supportsUpi: true,
      supportsCards: true,
      supportsNetbanking: true,
      supportsWallets: true,
      homeUrl: 'https://pay.amazon.in/business',
      signupUrl: 'https://sellercentral.amazon.in/payments',
      docsUrl: 'https://developer.amazon.com/docs/amazon-pay/integration-overview.html',
      apiBaseUrl: 'https://pay-api.amazon.in/live/:version',
      mcpEndpoint: `${mcpBase}/amazon_pay`,
      webhookUrl: `${webhookBase}/amazon_pay`,
      connectionStatus: 'DISCONNECTED',
    },
    {
      id: 'paytm',
      name: 'Paytm for Business',
      shortCode: 'PTM',
      feeSummary: '0% UPI & Paytm Wallet',
      isFreeSetup: true,
      protocol: 'HYBRID_MCP_API',
      mode: 'SANDBOX',
      enabled: false,
      priorityRank: 5,
      supportsUpi: true,
      supportsCards: true,
      supportsNetbanking: true,
      supportsWallets: true,
      homeUrl: 'https://business.paytm.com/payment-gateway',
      signupUrl: 'https://dashboard.paytm.com/login',
      docsUrl: 'https://business.paytm.com/docs/',
      apiBaseUrl: 'https://securegw.paytm.in/theia/api/v1',
      mcpEndpoint: `${mcpBase}/paytm`,
      webhookUrl: `${webhookBase}/paytm`,
      connectionStatus: 'DISCONNECTED',
    },
    {
      id: 'payu',
      name: 'PayU India',
      shortCode: 'PYU',
      feeSummary: 'Free Onboarding • 150+ Modes',
      isFreeSetup: true,
      protocol: 'REST_API',
      mode: 'SANDBOX',
      enabled: false,
      priorityRank: 6,
      supportsUpi: true,
      supportsCards: true,
      supportsNetbanking: true,
      supportsWallets: true,
      homeUrl: 'https://payu.in/',
      signupUrl: 'https://onboarding.payu.in/',
      docsUrl: 'https://docs.payu.in/',
      apiBaseUrl: 'https://info.payu.in/merchant/postservice.php',
      mcpEndpoint: `${mcpBase}/payu`,
      webhookUrl: `${webhookBase}/payu`,
      connectionStatus: 'DISCONNECTED',
    },
    {
      id: 'instamojo',
      name: 'Instamojo',
      shortCode: 'IMO',
      feeSummary: 'Free Plan • Instant Links & API',
      isFreeSetup: true,
      protocol: 'REST_API',
      mode: 'SANDBOX',
      enabled: false,
      priorityRank: 7,
      supportsUpi: true,
      supportsCards: true,
      supportsNetbanking: true,
      supportsWallets: true,
      homeUrl: 'https://www.instamojo.com/',
      signupUrl: 'https://www.instamojo.com/accounts/register/',
      docsUrl: 'https://docs.instamojo.com/',
      apiBaseUrl: 'https://api.instamojo.com/v2',
      mcpEndpoint: `${mcpBase}/instamojo`,
      webhookUrl: `${webhookBase}/instamojo`,
      connectionStatus: 'DISCONNECTED',
    },
    {
      id: 'easebuzz',
      name: 'Easebuzz',
      shortCode: 'EBZ',
      feeSummary: 'Free Setup • Smart UPI Split',
      isFreeSetup: true,
      protocol: 'HYBRID_MCP_API',
      mode: 'SANDBOX',
      enabled: false,
      priorityRank: 8,
      supportsUpi: true,
      supportsCards: true,
      supportsNetbanking: true,
      supportsWallets: true,
      homeUrl: 'https://easebuzz.in/',
      signupUrl: 'https://easebuzz.in/merchant/signup',
      docsUrl: 'https://docs.easebuzz.in/',
      apiBaseUrl: 'https://pay.easebuzz.in/payment/initiateLink',
      mcpEndpoint: `${mcpBase}/easebuzz`,
      webhookUrl: `${webhookBase}/easebuzz`,
      connectionStatus: 'DISCONNECTED',
    },
    {
      id: 'cod',
      name: 'Cash on Delivery (COD + OTP)',
      shortCode: 'COD',
      feeSummary: 'Built-in Free • RTO Shield',
      isFreeSetup: true,
      protocol: 'BUILTIN',
      mode: 'LIVE',
      enabled: true,
      priorityRank: 9,
      supportsUpi: false,
      supportsCards: false,
      supportsNetbanking: false,
      supportsWallets: false,
      homeUrl: 'https://sellerhub.in/',
      signupUrl: 'https://sellerhub.in/',
      docsUrl: 'https://sellerhub.in/',
      apiBaseUrl: 'internal://cod',
      mcpEndpoint: `${mcpBase}/cod`,
      webhookUrl: `${webhookBase}/cod`,
      connectionStatus: 'CONNECTED',
    },
  ];
}

function readAllStates(): Record<string, StorePaymentGatewaysState> {
  try {
    if (!fs.existsSync(GATEWAYS_FILE)) return {};
    const raw = fs.readFileSync(GATEWAYS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllStates(map: Record<string, StorePaymentGatewaysState>): void {
  const dir = path.dirname(GATEWAYS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(GATEWAYS_FILE, JSON.stringify(map, null, 2), 'utf-8');
}

function maskSecret(val?: string): string | undefined {
  const clean = String(val || '').trim();
  if (!clean) return undefined;
  if (clean.length <= 6) return '••••••';
  return `${clean.slice(0, 4)}${'•'.repeat(Math.min(10, clean.length - 6))}${clean.slice(-2)}`;
}

/** Read-only single-pass list of all per-store payment gateway states (admin aggregation). */
export function listAllPaymentGatewayStates(): StorePaymentGatewaysState[] {
  return Object.values(readAllStates());
}

function getOrCreateState(rawStoreId: string): StorePaymentGatewaysState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllStates();
  if (all[storeId]) {
    return all[storeId];
  }
  const initial: StorePaymentGatewaysState = {
    storeId,
    gateways: buildDefaultGateways(storeId),
    preferences: {
      enableDirectUpiQr: true,
      enableCodOtp: true,
      autoSyncPublishedStores: true,
      showTrustBadges: true,
      preferredCurrency: 'INR',
    },
    syncedPublishedSlugs: [],
    updatedAt: new Date().toISOString(),
  };
  all[storeId] = initial;
  writeAllStates(all);
  return initial;
}

function saveState(state: StorePaymentGatewaysState): void {
  const all = readAllStates();
  state.updatedAt = new Date().toISOString();
  all[state.storeId] = state;
  writeAllStates(all);
}

/**
 * Builds public-safe payment gateway config (no raw secrets) for published & future publishing stores.
 */
export function buildPublicStorefrontPaymentConfig(state: StorePaymentGatewaysState) {
  const enabledGateways = state.gateways
    .filter((g) => g.enabled)
    .sort((a, b) => a.priorityRank - b.priorityRank)
    .map((g) => ({
      id: g.id,
      name: g.name,
      shortCode: g.shortCode,
      protocol: g.protocol,
      mode: g.mode,
      supportsUpi: g.supportsUpi,
      supportsCards: g.supportsCards,
      supportsNetbanking: g.supportsNetbanking,
      supportsWallets: g.supportsWallets,
      upiVpa: g.upiVpa,
      connectionStatus: g.connectionStatus,
    }));

  return {
    storeId: state.storeId,
    updatedAt: state.updatedAt,
    preferences: state.preferences,
    enabledGateways,
  };
}

/**
 * Writes payment-gateways.json into a specific published/<slug>/data directory.
 */
export function writePaymentGatewaysToPublishedDir(rawStoreId: string, outputDir: string): void {
  try {
    const state = getOrCreateState(rawStoreId);
    const dataDir = path.join(outputDir, 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(
      path.join(dataDir, 'payment-gateways.json'),
      JSON.stringify(buildPublicStorefrontPaymentConfig(state), null, 2),
      'utf-8'
    );
  } catch (err) {
    console.warn('[PaymentGatewaysService] Failed to write published payment-gateways.json:', err);
  }
}

/**
 * Syncs payment gateway config to all published stores owned by the same seller (plus the active store).
 */
export async function syncPaymentGatewaysToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const candidateSlugs = new Set<string>([storeId]);

  try {
    const current = await prisma.store.findFirst({
      where: { OR: [{ id: storeId }, { slug: storeId }] },
      select: { ownerEmail: true, ownerId: true, slug: true },
    });
    if (current?.slug) candidateSlugs.add(normalizeTenantStoreId(current.slug, storeId));
    if (current?.ownerEmail || current?.ownerId) {
      const siblings = await prisma.store.findMany({
        where: {
          OR: [
            ...(current.ownerEmail ? [{ ownerEmail: current.ownerEmail }] : []),
            ...(current.ownerId ? [{ ownerId: current.ownerId }] : []),
          ],
        },
        select: { slug: true },
      });
      for (const s of siblings) {
        if (s.slug) candidateSlugs.add(normalizeTenantStoreId(s.slug, storeId));
      }
    }
  } catch {
    // ignore DB lookup failure
  }

  const synced: string[] = [];
  for (const slug of candidateSlugs) {
    const dir = path.join(PUBLISHED_DIR, slug);
    if (fs.existsSync(dir)) {
      writePaymentGatewaysToPublishedDir(storeId, dir);
      synced.push(slug);
    }
  }

  // Also sync active paymentMethods array into storeSettings
  try {
    const methods: string[] = [];
    const enabled = state.gateways.filter((g) => g.enabled);
    if (enabled.some((g) => g.supportsUpi)) methods.push('upi');
    if (enabled.some((g) => g.supportsCards)) methods.push('cards');
    if (enabled.some((g) => g.supportsNetbanking)) methods.push('netbanking');
    if (enabled.some((g) => g.supportsWallets)) methods.push('wallets');
    if (enabled.some((g) => g.id === 'cod')) methods.push('cod');
    const existingSettings = await settingsService.get(undefined, storeId);
    if (existingSettings?.id) {
      await settingsService.update(existingSettings.id, {
        storeId,
        paymentMethods: JSON.stringify(methods),
      });
    }
  } catch {
    // non-fatal settings sync
  }

  state.syncedPublishedSlugs = synced;
  saveState(state);
  syncPaymentGatewaysToBuilderBlueprintSilently(state);
  return synced;
}

export function getBuyerCheckoutPaymentOptions(
  rawStoreId: string,
  input?: { amountInr?: number }
) {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const pub = buildPublicStorefrontPaymentConfig(state);
  const supportedMethods: string[] = [];
  if (pub.enabledGateways.some((g) => g.supportsUpi)) supportedMethods.push('upi');
  if (pub.enabledGateways.some((g) => g.supportsCards)) supportedMethods.push('cards');
  if (pub.enabledGateways.some((g) => g.supportsNetbanking)) supportedMethods.push('netbanking');
  if (pub.enabledGateways.some((g) => g.supportsWallets)) supportedMethods.push('wallets');
  if (pub.enabledGateways.some((g) => g.id === 'cod')) supportedMethods.push('cod');

  const directUpi = pub.enabledGateways.find((g) => g.id === 'direct_upi' && g.upiVpa);
  const amount = Number(input?.amountInr || 0);
  const upiIntentUrl =
    directUpi && directUpi.upiVpa
      ? `upi://pay?pa=${encodeURIComponent(directUpi.upiVpa)}&pn=${encodeURIComponent(storeId)}&cu=${encodeURIComponent(state.preferences.preferredCurrency || 'INR')}${amount > 0 ? `&am=${amount.toFixed(2)}` : ''}`
      : null;

  return {
    ...pub,
    supportedMethods,
    upiIntentUrl,
  };
}

export function createBuyerPaymentIntent(
  rawStoreId: string,
  input: { gatewayId: string; amountInr: number; orderRef?: string }
) {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const gw = state.gateways.find((g) => g.id === input.gatewayId && g.enabled);
  if (!gw) {
    throw new Error(`Payment gateway '${input.gatewayId}' is not enabled for store '${storeId}'.`);
  }
  const amountInr = Math.max(1, Number(input.amountInr || 0));
  const orderRef = String(input.orderRef || `ord_${Date.now()}`).trim();
  const upiIntentUrl =
    gw.upiVpa
      ? `upi://pay?pa=${encodeURIComponent(gw.upiVpa)}&pn=${encodeURIComponent(storeId)}&tr=${encodeURIComponent(orderRef)}&am=${amountInr.toFixed(2)}&cu=${encodeURIComponent(state.preferences.preferredCurrency || 'INR')}`
      : null;

  return {
    storeId,
    orderRef,
    gatewayId: gw.id,
    gatewayName: gw.name,
    protocol: gw.protocol,
    mode: gw.mode,
    amountInr,
    currency: state.preferences.preferredCurrency || 'INR',
    upiIntentUrl,
    createdAt: new Date().toISOString(),
  };
}

export async function getAdminPaymentGatewaysOverview() {
  const all = readAllStates();
  const stores = Object.values(all).map((st) => {
    const enabled = st.gateways.filter((g) => g.enabled);
    const connected = st.gateways.filter((g) => g.connectionStatus === 'CONNECTED');
    const live = enabled.filter((g) => g.mode === 'LIVE');
    return {
      storeId: st.storeId,
      enabledCount: enabled.length,
      connectedCount: connected.length,
      liveCount: live.length,
      preferredCurrency: st.preferences?.preferredCurrency || 'INR',
      enabledGatewayIds: enabled.map((g) => g.id),
      syncedStoresCount: (st.syncedPublishedSlugs || []).length,
      updatedAt: st.updatedAt,
    };
  });
  return {
    totalStoresConfigured: stores.length,
    totalEnabledGateways: stores.reduce((acc, s) => acc + s.enabledCount, 0),
    totalConnectedGateways: stores.reduce((acc, s) => acc + s.connectedCount, 0),
    stores,
  };
}

export async function getPaymentGatewaysHub(rawStoreId: string): Promise<PaymentGatewaysHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const settings = await settingsService.get(undefined, storeId).catch(() => null);
  const storeName =
    settings?.storeName ||
    storeId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const enabled = state.gateways.filter((g) => g.enabled);
  const connectedCount = state.gateways.filter((g) => g.connectionStatus === 'CONNECTED').length;
  const freeUpiCount = state.gateways.filter((g) => g.isFreeSetup && g.supportsUpi).length;

  return {
    storeId,
    storeName,
    kpis: {
      totalGateways: state.gateways.length,
      enabledCount: enabled.length,
      connectedCount,
      freeUpiCount,
      syncedStoresCount: state.syncedPublishedSlugs.length,
    },
    gateways: state.gateways,
    preferences: state.preferences,
    syncedPublishedSlugs: state.syncedPublishedSlugs,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function configurePaymentGateway(
  rawStoreId: string,
  input: {
    gatewayId: string;
    enabled?: boolean;
    protocol?: PaymentGatewayProtocol;
    mode?: PaymentGatewayMode;
    merchantKey?: string;
    merchantSecret?: string;
    upiVpa?: string;
    mcpEndpoint?: string;
    webhookUrl?: string;
  }
): Promise<{ gateway: CustomerPaymentGatewayConfig; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const gw = state.gateways.find((g) => g.id === input.gatewayId);
  if (!gw) throw new Error(`Payment gateway '${input.gatewayId}' not found.`);

  if (typeof input.enabled === 'boolean') gw.enabled = input.enabled;
  if (input.protocol) gw.protocol = input.protocol;
  if (input.mode) gw.mode = input.mode;
  if (input.upiVpa !== undefined) gw.upiVpa = input.upiVpa.trim();
  if (input.mcpEndpoint?.trim()) gw.mcpEndpoint = input.mcpEndpoint.trim();
  if (input.webhookUrl?.trim()) gw.webhookUrl = input.webhookUrl.trim();
  if (input.merchantKey && !input.merchantKey.includes('•')) {
    gw.merchantKeyMasked = maskSecret(input.merchantKey);
    gw.connectionStatus = 'CONNECTED';
    gw.lastTestedAt = new Date().toISOString();
  }
  if (input.merchantSecret && !input.merchantSecret.includes('•')) {
    gw.merchantSecretMasked = maskSecret(input.merchantSecret);
  }

  saveState(state);
  const syncedSlugs = state.preferences.autoSyncPublishedStores
    ? await syncPaymentGatewaysToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { gateway: gw, syncedSlugs };
}

export async function addPaymentGateway(
  rawStoreId: string,
  input: {
    gatewayId: string;
    name: string;
    shortCode?: string;
    protocol?: PaymentGatewayProtocol;
    mode?: PaymentGatewayMode;
    enabled?: boolean;
    merchantKey?: string;
    merchantSecret?: string;
    upiVpa?: string;
    mcpEndpoint?: string;
    webhookUrl?: string;
    supportsUpi?: boolean;
    supportsCards?: boolean;
    supportsNetbanking?: boolean;
    supportsWallets?: boolean;
    homeUrl?: string;
    signupUrl?: string;
    docsUrl?: string;
    apiBaseUrl?: string;
    feeSummary?: string;
    isFreeSetup?: boolean;
  }
): Promise<{ gateway: CustomerPaymentGatewayConfig; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  if (state.gateways.find((g) => g.id === input.gatewayId)) {
    throw new Error(`Payment gateway '${input.gatewayId}' already exists for store '${storeId}'.`);
  }

  const webhookBase = `https://api.sellerhub.in/webhooks/payments/${storeId}`;
  const mcpBase = `https://mcp.sellerhub.in/payments/${storeId}`;
  const newGateway: CustomerPaymentGatewayConfig = {
    id: input.gatewayId,
    name: input.name || input.gatewayId,
    shortCode: input.shortCode || input.gatewayId.toUpperCase().slice(0, 3),
    feeSummary: input.feeSummary || 'Custom Setup',
    isFreeSetup: input.isFreeSetup ?? false,
    protocol: input.protocol || 'HYBRID_MCP_API',
    mode: input.mode || 'SANDBOX',
    enabled: input.enabled ?? true,
    priorityRank: (state.gateways.length || 0) + 1,
    supportsUpi: input.supportsUpi ?? false,
    supportsCards: input.supportsCards ?? false,
    supportsNetbanking: input.supportsNetbanking ?? false,
    supportsWallets: input.supportsWallets ?? false,
    homeUrl: input.homeUrl || '',
    signupUrl: input.signupUrl || '',
    docsUrl: input.docsUrl || '',
    apiBaseUrl: input.apiBaseUrl || '',
    mcpEndpoint: input.mcpEndpoint || `${mcpBase}/${input.gatewayId}`,
    webhookUrl: input.webhookUrl || `${webhookBase}/${input.gatewayId}`,
    upiVpa: input.upiVpa,
    connectionStatus: 'DISCONNECTED',
  };

  state.gateways.push(newGateway);
  saveState(state);
  const syncedSlugs = state.preferences.autoSyncPublishedStores
    ? await syncPaymentGatewaysToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { gateway: newGateway, syncedSlugs };
}

export async function deletePaymentGateway(
  rawStoreId: string,
  gatewayId: string
): Promise<{ deleted: boolean; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const idx = state.gateways.findIndex((g) => g.id === gatewayId);
  if (idx === -1) throw new Error(`Payment gateway '${gatewayId}' not found for store '${storeId}'.`);

  const deleted = state.gateways.splice(idx, 1)[0];
  saveState(state);
  const syncedSlugs = state.preferences.autoSyncPublishedStores
    ? await syncPaymentGatewaysToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { deleted: !!deleted, syncedSlugs };
}

export async function testPaymentGatewayConnection(
  rawStoreId: string,
  gatewayId: string
): Promise<{ gateway: CustomerPaymentGatewayConfig; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const gw = state.gateways.find((g) => g.id === gatewayId);
  if (!gw) throw new Error(`Payment gateway '${gatewayId}' not found.`);

  gw.enabled = true;
  gw.connectionStatus = gw.merchantKeyMasked || gw.id === 'direct_upi' || gw.id === 'cod' ? 'CONNECTED' : 'SANDBOX';
  gw.lastTestedAt = new Date().toISOString();
  saveState(state);
  const syncedSlugs = await syncPaymentGatewaysToSellerPublishedStores(storeId);
  return { gateway: gw, syncedSlugs };
}

export async function updateCheckoutPaymentPreferences(
  rawStoreId: string,
  patch: Partial<CheckoutPaymentPreferences>
): Promise<{ preferences: CheckoutPaymentPreferences; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  state.preferences = {
    ...state.preferences,
    ...(typeof patch.enableDirectUpiQr === 'boolean' ? { enableDirectUpiQr: patch.enableDirectUpiQr } : {}),
    ...(typeof patch.enableCodOtp === 'boolean' ? { enableCodOtp: patch.enableCodOtp } : {}),
    ...(typeof patch.autoSyncPublishedStores === 'boolean' ? { autoSyncPublishedStores: patch.autoSyncPublishedStores } : {}),
    ...(typeof patch.showTrustBadges === 'boolean' ? { showTrustBadges: patch.showTrustBadges } : {}),
    ...(patch.preferredCurrency ? { preferredCurrency: patch.preferredCurrency } : {}),
  };
  saveState(state);
  const syncedSlugs = await syncPaymentGatewaysToSellerPublishedStores(storeId);
  return { preferences: state.preferences, syncedSlugs };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildPaymentGatewaysCsv(hub: PaymentGatewaysHubResponse): string {
  const headers = [
    'ID',
    'Gateway Name',
    'Fee Summary',
    'Protocol',
    'Mode',
    'Enabled',
    'Status',
    'Signup URL',
    'MCP Endpoint',
  ];
  const rows = hub.gateways.map((g) => [
    g.id,
    g.name,
    g.feeSummary,
    g.protocol,
    g.mode,
    g.enabled ? 'Yes' : 'No',
    g.connectionStatus,
    g.signupUrl,
    g.mcpEndpoint,
  ]);
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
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

export function buildPaymentGatewaysExcelBuffer(hub: PaymentGatewaysHubResponse): Buffer {
  const zip = new AdmZip();
  const rows: Array<Array<string | number>> = [
    ['Gateway', 'Fee Summary', 'Protocol', 'Mode', 'Enabled', 'Status', 'Official Signup URL', 'MCP Endpoint'],
    ...hub.gateways.map((g) => [
      g.name,
      g.feeSummary,
      g.protocol,
      g.mode,
      g.enabled ? 'Active' : 'Inactive',
      g.connectionStatus,
      g.signupUrl,
      g.mcpEndpoint,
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
  <sheets><sheet name="Payment Gateways" sheetId="1" r:id="rId1"/></sheets>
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
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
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

export function buildPaymentGatewaysPdfBuffer(hub: PaymentGatewaysHubResponse): Buffer {
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB INDIA PAYMENT GATEWAYS, MCP & CHECKOUT SYNC REPORT', bold: true, size: 12 },
    {
      text: `Store: ${hub.storeName} (${hub.storeId})   |   Generated: ${hub.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    {
      text: `Active: ${hub.kpis.enabledCount}/${hub.kpis.totalGateways}   |   Connected: ${hub.kpis.connectedCount}   |   Synced Stores: ${hub.kpis.syncedStoresCount}`,
      bold: true,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'GATEWAY                   PROTOCOL        MODE     STATUS        ACTIVE   FEE SUMMARY', bold: true, size: 8 },
  ];

  for (const g of hub.gateways) {
    const nm = g.name.slice(0, 24).padEnd(25, ' ');
    const pr = g.protocol.slice(0, 14).padEnd(15, ' ');
    const md = g.mode.slice(0, 7).padEnd(8, ' ');
    const st = g.connectionStatus.slice(0, 12).padEnd(13, ' ');
    const en = (g.enabled ? 'YES' : 'NO').padEnd(8, ' ');
    lines.push({ text: `${nm} ${pr} ${md} ${st} ${en} ${g.feeSummary.slice(0, 25)}`, size: 8 });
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
