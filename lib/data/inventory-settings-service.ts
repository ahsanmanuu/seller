import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import nodemailer from 'nodemailer';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';
import { resolvePublishedStoreUrl } from '../branding/store-url';
import { inventoryService } from './inventory';
import {
  ApiMcpOverrideConfig,
  FREE_NOTIFICATION_PROVIDERS,
  FreeNotificationProviderInfo,
  renderNotificationTemplatePreview,
  SmtpOverrideConfig,
} from './notification-service';

export type InventoryEmailFormat = 'HTML_BRANDED' | 'STOCK_TABLE' | 'PLAIN_TEXT';
export type InventoryWhatsAppFormat = 'TEXT' | 'INTERACTIVE_BUTTONS' | 'MEDIA_HEADER';
export type BarcodeFormatType = 'EAN13' | 'CODE128' | 'QR_SKU';

export interface InventoryTemplateConfig {
  eventId: string;
  label: string;
  enabled: boolean;
  whatsappFormat: InventoryWhatsAppFormat;
  whatsappTemplate: string;
  emailFormat: InventoryEmailFormat;
  emailSubject: string;
  emailBody: string;
  smsTemplate: string;
  headerImageUrl?: string;
  isCustom?: boolean;
  updatedAt: string;
}

export interface InventoryProviderInfo extends FreeNotificationProviderInfo {
  category: 'erp_sync' | 'email' | 'whatsapp' | 'push';
}

export interface StoreInventorySettingsState {
  storeId: string;
  lowStockThreshold: number;
  criticalStockThreshold: number;
  stockLockDurationMinutes: number;
  skuPrefix: string;
  barcodeFormat: BarcodeFormatType;
  allowBackorders: boolean;
  autoHideOutOfStock: boolean;
  enableBackInStockNotify: boolean;
  warehouseLocation: string;
  syncProviderId: 'sellerhub_native' | 'google_sheets_free' | 'zoho_inventory_free' | 'odoo_free';
  syncWebhookOrSheetUrl: string;
  channels: {
    whatsapp: boolean;
    email: boolean;
    sms: boolean;
    push: boolean;
  };
  smtp: SmtpOverrideConfig;
  apiMcp: ApiMcpOverrideConfig;
  templates: InventoryTemplateConfig[];
  autoSyncPublishedStores: boolean;
  syncedPublishedSlugs: string[];
  stats: {
    totalInventoryAlertsSent: number;
    lastTestedAt?: string;
    lastTestChannel?: string;
    lastTestProvider?: string;
    lastPreviewUrl?: string;
  };
  updatedAt: string;
}

export interface InventorySettingsHubResponse {
  storeId: string;
  storeName: string;
  providers: InventoryProviderInfo[];
  state: Omit<StoreInventorySettingsState, 'smtp' | 'apiMcp'> & {
    smtp: Omit<SmtpOverrideConfig, 'smtpPass'>;
    apiMcp: Omit<ApiMcpOverrideConfig, 'whatsappAccessToken'>;
  };
  liveStockSummary: {
    totalSkus: number;
    inStockCount: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
  kpis: {
    totalSkus: number;
    lowStockCount: number;
    stockLockMinutes: number;
    syncedStoresCount: number;
    enabledTemplatesCount: number;
  };
  syncedPublishedSlugs: string[];
  lastSyncedAt: string;
}

const INVENTORY_SETTINGS_FILE = path.resolve(process.cwd(), 'data', 'seller-inventory-settings.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

export const FREE_INVENTORY_PROVIDERS: InventoryProviderInfo[] = [
  {
    id: 'google_sheets_free',
    name: 'Google Sheets Free Stock Sync',
    category: 'erp_sync',
    channel: 'push',
    protocol: 'WEBHOOK',
    freeQuota: '100% Free 2-way SKU sync',
    is100PercentFree: true,
    homeUrl: 'https://sheets.google.com/',
    signupUrl: 'https://workspace.google.com/products/sheets/',
    docsUrl: 'https://developers.google.com/sheets/api',
    notes: 'Sync SKU stock levels & restock sheets automatically via Apps Script or MCP.',
  },
  {
    id: 'zoho_inventory_free',
    name: 'Zoho Inventory Free Plan',
    category: 'erp_sync',
    channel: 'push',
    protocol: 'REST_API',
    freeQuota: 'Free up to 50 orders/mo',
    is100PercentFree: true,
    homeUrl: 'https://www.zoho.com/in/inventory/',
    signupUrl: 'https://www.zoho.com/in/inventory/signup/',
    docsUrl: 'https://www.zoho.com/inventory/api/v1/',
    notes: 'Indian GST-ready inventory, multi-warehouse & barcode SKU management.',
  },
  {
    id: 'odoo_free',
    name: 'Odoo Free Inventory App',
    category: 'erp_sync',
    channel: 'push',
    protocol: 'REST_API',
    freeQuota: '100% Free single-app WMS',
    is100PercentFree: true,
    homeUrl: 'https://www.odoo.com/app/inventory',
    signupUrl: 'https://www.odoo.com/trial',
    docsUrl: 'https://www.odoo.com/documentation/17.0/applications/inventory_and_mrp/inventory.html',
    notes: 'Barcode scanning, reorder rules & purchase order automation.',
  },
  ...FREE_NOTIFICATION_PROVIDERS.map((p) => ({
    ...p,
    category: (p.channel === 'email' ? 'email' : p.channel === 'whatsapp' ? 'whatsapp' : 'push') as InventoryProviderInfo['category'],
  })),
];

function maskSecret(val?: string): string {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  return `${s.slice(0, 3)}••••${s.slice(-3)}`;
}

function buildDefaultInventoryTemplates(): InventoryTemplateConfig[] {
  const now = new Date().toISOString();
  return [
    {
      eventId: 'lowStockAlert',
      label: 'Merchant Low Stock Warning',
      enabled: true,
      whatsappFormat: 'INTERACTIVE_BUTTONS',
      whatsappTemplate:
        '⚠️ Low Stock Alert ({{store_name}}): *{{product_name}}* (SKU: {{sku}}) has only *{{stock_left}} units* left (Threshold: {{threshold}}). Reorder now: {{catalog_url}}',
      emailFormat: 'STOCK_TABLE',
      emailSubject: '⚠️ Low Stock Warning: {{product_name}} ({{sku}}) — {{store_name}}',
      emailBody:
        '<h2>Low Stock Alert</h2><p><strong>{{product_name}}</strong> (SKU: <code>{{sku}}</code>) at <strong>{{store_name}}</strong> is down to <strong>{{stock_left}} units</strong>.</p><p><a href="{{catalog_url}}">Restock in Catalog →</a></p>',
      smsTemplate: '{{store_name}}: Low stock {{product_name}} ({{sku}}) - {{stock_left}} left.',
      updatedAt: now,
    },
    {
      eventId: 'outOfStockAlert',
      label: 'Out-of-Stock Urgent Alert',
      enabled: true,
      whatsappFormat: 'TEXT',
      whatsappTemplate:
        '🚨 Out of Stock ({{store_name}}): {{product_name}} (SKU: {{sku}}) just hit 0 units! Auto-hide is {{auto_hide_status}}. Restock: {{catalog_url}}',
      emailFormat: 'HTML_BRANDED',
      emailSubject: '🚨 Out of Stock: {{product_name}} ({{sku}}) — {{store_name}}',
      emailBody:
        '<h2>Item Out of Stock</h2><p><strong>{{product_name}}</strong> (SKU: <code>{{sku}}</code>) has reached 0 stock.</p>',
      smsTemplate: '{{store_name}} URGENT: {{product_name}} ({{sku}}) is OUT OF STOCK.',
      updatedAt: now,
    },
    {
      eventId: 'backInStockCustomer',
      label: 'Customer Back-in-Stock Notify',
      enabled: true,
      whatsappFormat: 'MEDIA_HEADER',
      whatsappTemplate:
        '🎉 Good news {{customer_name}}! *{{product_name}}* is BACK IN STOCK at {{store_name}}! Grab yours before it sells out again: {{product_url}}',
      emailFormat: 'HTML_BRANDED',
      emailSubject: '🎉 Back in Stock: {{product_name}} at {{store_name}}!',
      emailBody:
        '<h2>It&apos;s Back!</h2><p>Hi {{customer_name}}, <strong>{{product_name}}</strong> is restocked at <strong>{{store_name}}</strong>.</p><p><a href="{{product_url}}">Shop Now →</a></p>',
      smsTemplate: '{{store_name}}: {{product_name}} is back in stock! Shop {{product_url}}',
      updatedAt: now,
    },
    {
      eventId: 'restockPurchaseOrder',
      label: 'Supplier Restock / PO Request',
      enabled: true,
      whatsappFormat: 'TEXT',
      whatsappTemplate:
        '📋 Restock PO from {{store_name}}: Please dispatch {{reorder_qty}} units of {{product_name}} (SKU: {{sku}}) to {{warehouse_location}}.',
      emailFormat: 'STOCK_TABLE',
      emailSubject: 'Purchase Order: {{reorder_qty}}x {{product_name}} — {{store_name}}',
      emailBody:
        '<h2>Restock Purchase Order</h2><p>Please fulfill <strong>{{reorder_qty}} units</strong> of <strong>{{product_name}}</strong> (SKU: {{sku}}) to {{warehouse_location}}.</p>',
      smsTemplate: '{{store_name}} PO: {{reorder_qty}}x {{product_name}} ({{sku}}) to {{warehouse_location}}.',
      updatedAt: now,
    },
    {
      eventId: 'dailyInventoryDigest',
      label: 'Daily SKU Health Digest',
      enabled: true,
      whatsappFormat: 'TEXT',
      whatsappTemplate:
        '📊 Daily Inventory Digest ({{store_name}}): {{total_skus}} SKUs monitored | {{low_stock_count}} Low Stock | {{out_of_stock_count}} Out of Stock.',
      emailFormat: 'STOCK_TABLE',
      emailSubject: '📊 Daily Inventory Health Report — {{store_name}}',
      emailBody:
        '<h2>Daily Inventory Summary</h2><p>Total SKUs: <strong>{{total_skus}}</strong> | Low Stock: <strong>{{low_stock_count}}</strong> | Out of Stock: <strong>{{out_of_stock_count}}</strong>.</p>',
      smsTemplate: '{{store_name}} Digest: {{total_skus}} SKUs, {{low_stock_count}} low, {{out_of_stock_count}} OOS.',
      updatedAt: now,
    },
  ];
}

function buildDefaultState(storeId: string): StoreInventorySettingsState {
  return {
    storeId,
    lowStockThreshold: 5,
    criticalStockThreshold: 2,
    stockLockDurationMinutes: 15,
    skuPrefix: `${storeId.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() || 'SKU'}-`,
    barcodeFormat: 'CODE128',
    allowBackorders: false,
    autoHideOutOfStock: false,
    enableBackInStockNotify: true,
    warehouseLocation: '',
    syncProviderId: 'sellerhub_native',
    syncWebhookOrSheetUrl: '',
    channels: {
      whatsapp: true,
      email: true,
      sms: true,
      push: true,
    },
    smtp: {
      activeProviderId: 'gmail_smtp',
      enableSmtpOverride: false,
      smtpHost: 'smtp.gmail.com',
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: '',
      smtpPass: '',
      fromName: `${storeId} Inventory`,
      fromEmail: '',
      replyToEmail: '',
    },
    apiMcp: {
      enableApiMcpOverride: false,
      whatsappProviderId: 'meta_cloud_free',
      whatsappPhoneNumber: '',
      whatsappPhoneNumberId: '',
      whatsappAccessToken: '',
      whatsappMcpEndpoint: '',
      dltSenderHeader: '',
      smsWebhookUrl: '',
      freePushWebhookUrl: '',
    },
    templates: buildDefaultInventoryTemplates(),
    autoSyncPublishedStores: true,
    syncedPublishedSlugs: [],
    stats: {
      totalInventoryAlertsSent: 0,
    },
    updatedAt: new Date().toISOString(),
  };
}

function readAllStates(): Record<string, StoreInventorySettingsState> {
  try {
    if (fs.existsSync(INVENTORY_SETTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(INVENTORY_SETTINGS_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function writeAllStates(all: Record<string, StoreInventorySettingsState>) {
  const dir = path.dirname(INVENTORY_SETTINGS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(INVENTORY_SETTINGS_FILE, JSON.stringify(all, null, 2), 'utf-8');
}

function getOrCreateState(rawStoreId: string): StoreInventorySettingsState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllStates();
  const existing = all[storeId];
  const def = buildDefaultState(storeId);
  if (existing) {
    return {
      ...def,
      ...existing,
      storeId,
      channels: { ...def.channels, ...(existing.channels || {}) },
      smtp: { ...def.smtp, ...(existing.smtp || {}) },
      apiMcp: { ...def.apiMcp, ...(existing.apiMcp || {}) },
      templates:
        Array.isArray(existing.templates) && existing.templates.length > 0
          ? existing.templates
          : def.templates,
      stats: { ...def.stats, ...(existing.stats || {}) },
    };
  }
  all[storeId] = def;
  writeAllStates(all);
  return def;
}

function saveState(state: StoreInventorySettingsState) {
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

function sanitizeStateForClient(state: StoreInventorySettingsState): InventorySettingsHubResponse['state'] {
  const { smtpPass, ...restSmtp } = state.smtp;
  const { whatsappAccessToken, ...restApiMcp } = state.apiMcp;
  return {
    ...state,
    smtp: {
      ...restSmtp,
      smtpPassMasked: maskSecret(smtpPass),
      hasPassword: Boolean(smtpPass),
    },
    apiMcp: {
      ...restApiMcp,
      whatsappAccessTokenMasked: maskSecret(whatsappAccessToken),
      hasWhatsappToken: Boolean(whatsappAccessToken),
    },
  };
}

export function writeInventorySettingsToPublishedDir(storeId: string, outputDir: string): void {
  const state = getOrCreateState(storeId);
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  const publicPayload = {
    storeId: state.storeId,
    lowStockThreshold: state.lowStockThreshold,
    criticalStockThreshold: state.criticalStockThreshold,
    stockLockDurationMinutes: state.stockLockDurationMinutes,
    skuPrefix: state.skuPrefix,
    barcodeFormat: state.barcodeFormat,
    allowBackorders: state.allowBackorders,
    autoHideOutOfStock: state.autoHideOutOfStock,
    enableBackInStockNotify: state.enableBackInStockNotify,
    warehouseLocation: state.warehouseLocation,
    syncProviderId: state.syncProviderId,
    channels: state.channels,
    smtp: {
      activeProviderId: state.smtp.activeProviderId,
      enableSmtpOverride: state.smtp.enableSmtpOverride,
      smtpHost: state.smtp.smtpHost,
      smtpPort: state.smtp.smtpPort,
      fromName: state.smtp.fromName,
      fromEmail: state.smtp.fromEmail,
    },
    apiMcp: {
      enableApiMcpOverride: state.apiMcp.enableApiMcpOverride,
      whatsappProviderId: state.apiMcp.whatsappProviderId,
      whatsappPhoneNumber: state.apiMcp.whatsappPhoneNumber,
      whatsappMcpEndpoint: state.apiMcp.whatsappMcpEndpoint,
      dltSenderHeader: state.apiMcp.dltSenderHeader,
    },
    templates: state.templates,
    updatedAt: state.updatedAt,
  };

  fs.writeFileSync(path.join(dataDir, 'inventory-settings.json'), JSON.stringify(publicPayload, null, 2), 'utf-8');

  const settingsPath = path.join(dataDir, 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      settingsJson.inventory = publicPayload;
      fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
    } catch {
      // ignore
    }
  }
}

async function syncInventorySettingsToSupabaseSilently(state: StoreInventorySettingsState): Promise<void> {
  try {
    const { syncStoreDomainSettingToSupabase } = await import('../storage/supabase-settings-sync');
    await syncStoreDomainSettingToSupabase(state.storeId, 'inventory', sanitizeStateForClient(state));
  } catch {}
}

export async function syncInventorySettingsToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const slugs = listPublishedFoldersForStore(storeId);
  for (const slug of slugs) {
    writeInventorySettingsToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
  }
  state.syncedPublishedSlugs = slugs;
  saveState(state);
  syncInventorySettingsToBuilderBlueprintSilently(state);
  void syncInventorySettingsToSupabaseSilently(state);
  return slugs;
}

const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function syncInventorySettingsToBuilderBlueprintSilently(state: StoreInventorySettingsState): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${state.storeId}.json`);
    if (!fs.existsSync(bpPath)) return;
    const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
    bp.inventory = {
      lowStockThreshold: state.lowStockThreshold,
      criticalStockThreshold: state.criticalStockThreshold,
      stockLockDurationMinutes: state.stockLockDurationMinutes,
      allowBackorders: state.allowBackorders,
      autoHideOutOfStock: state.autoHideOutOfStock,
      enableBackInStockNotify: state.enableBackInStockNotify,
      warehouseLocation: state.warehouseLocation,
      updatedAt: state.updatedAt,
    };
    fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
  } catch {}
}

export function getBuyerInventoryPolicy(
  rawStoreId: string,
  stockQuantity?: number
): {
  storeId: string;
  allowBackorders: boolean;
  autoHideOutOfStock: boolean;
  enableBackInStockNotify: boolean;
  stockLockDurationMinutes: number;
  lowStockThreshold: number;
  warehouseLocation: string;
  canPurchase: boolean;
  stockLabel: string;
} {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const qty = typeof stockQuantity === 'number' ? stockQuantity : 10;
  const canPurchase = qty > 0 || Boolean(state.allowBackorders);
  const stockLabel = qty <= 0
    ? (state.allowBackorders ? 'Available on Backorder' : 'Out of Stock')
    : qty <= state.lowStockThreshold
      ? `Only ${qty} left in stock`
      : 'In Stock';

  return {
    storeId: state.storeId,
    allowBackorders: Boolean(state.allowBackorders),
    autoHideOutOfStock: Boolean(state.autoHideOutOfStock),
    enableBackInStockNotify: Boolean(state.enableBackInStockNotify),
    stockLockDurationMinutes: Number(state.stockLockDurationMinutes || 15),
    lowStockThreshold: Number(state.lowStockThreshold || 10),
    warehouseLocation: state.warehouseLocation || '',
    canPurchase,
    stockLabel,
  };
}

export async function getAdminInventoryOverview(): Promise<{
  totalStoresConfigured: number;
  stores: Array<{
    storeId: string;
    lowStockThreshold: number;
    allowBackorders: boolean;
    autoHideOutOfStock: boolean;
    syncProviderId: string;
    warehouseLocation: string;
    syncedStoresCount: number;
    updatedAt: string;
  }>;
}> {
  const all = readAllStates();
  const stores = Object.values(all).map((st) => ({
    storeId: st.storeId,
    lowStockThreshold: Number(st.lowStockThreshold || 10),
    allowBackorders: Boolean(st.allowBackorders),
    autoHideOutOfStock: Boolean(st.autoHideOutOfStock),
    syncProviderId: st.syncProviderId || 'sellerhub_native',
    warehouseLocation: st.warehouseLocation || '',
    syncedStoresCount: (st.syncedPublishedSlugs || []).length,
    updatedAt: st.updatedAt,
  }));
  return { totalStoresConfigured: stores.length, stores };
}

export async function getInventorySettingsHub(rawStoreId: string): Promise<InventorySettingsHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  let state = getOrCreateState(storeId);
  if (!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1') {
    try {
      const { fetchSupabaseDomainStates } = await import('../storage/supabase-settings-sync');
      const rows = await fetchSupabaseDomainStates<Partial<StoreInventorySettingsState>>('inventory');
      const remote = rows.find((r) => normalizeTenantStoreId(r.storeId, '') === storeId);
      if (remote && (!state.updatedAt || String(remote.updatedAt || '') >= String(state.updatedAt))) {
        state = { ...state, ...remote, storeId, smtp: { ...state.smtp, ...(remote.smtp || {}) }, apiMcp: { ...state.apiMcp, ...(remote.apiMcp || {}) } };
        saveState(state);
      }
    } catch {}
  }
  const storeName = await resolveStoreName(storeId);
  const publishedSlugs = listPublishedFoldersForStore(storeId);
  const safeState = sanitizeStateForClient(state);

  let totalSkus = 0;
  let inStockCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  try {
    const items = await inventoryService.list({ storeId });
    totalSkus = items.length;
    for (const item of items) {
      if (item.stockStatus === 'out_of_stock' || item.stockQuantity <= 0) {
        outOfStockCount++;
      } else if (item.stockStatus === 'low_stock' || item.stockQuantity <= state.lowStockThreshold) {
        lowStockCount++;
      } else {
        inStockCount++;
      }
    }
  } catch {
    // ignore
  }

  return {
    storeId,
    storeName,
    providers: FREE_INVENTORY_PROVIDERS,
    state: {
      ...safeState,
      syncedPublishedSlugs: publishedSlugs.length > 0 ? publishedSlugs : state.syncedPublishedSlugs,
    },
    liveStockSummary: {
      totalSkus,
      inStockCount,
      lowStockCount,
      outOfStockCount,
    },
    kpis: {
      totalSkus,
      lowStockCount,
      stockLockMinutes: state.stockLockDurationMinutes,
      syncedStoresCount: publishedSlugs.length,
      enabledTemplatesCount: state.templates.filter((t) => t.enabled).length,
    },
    syncedPublishedSlugs: publishedSlugs,
    lastSyncedAt: state.updatedAt,
  };
}

export async function updateInventorySettingsConfiguration(
  rawStoreId: string,
  patch: {
    lowStockThreshold?: number;
    criticalStockThreshold?: number;
    stockLockDurationMinutes?: number;
    skuPrefix?: string;
    barcodeFormat?: BarcodeFormatType;
    allowBackorders?: boolean;
    autoHideOutOfStock?: boolean;
    enableBackInStockNotify?: boolean;
    warehouseLocation?: string;
    syncProviderId?: StoreInventorySettingsState['syncProviderId'];
    syncWebhookOrSheetUrl?: string;
    channels?: Partial<StoreInventorySettingsState['channels']>;
    smtp?: Partial<SmtpOverrideConfig>;
    apiMcp?: Partial<ApiMcpOverrideConfig>;
    autoSyncPublishedStores?: boolean;
  }
): Promise<{ syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);

  if (patch.lowStockThreshold !== undefined) {
    state.lowStockThreshold = Math.max(0, Number(patch.lowStockThreshold) || 5);
  }
  if (patch.criticalStockThreshold !== undefined) {
    state.criticalStockThreshold = Math.max(0, Number(patch.criticalStockThreshold) || 2);
  }
  if (patch.stockLockDurationMinutes !== undefined) {
    state.stockLockDurationMinutes = Math.max(1, Number(patch.stockLockDurationMinutes) || 15);
  }
  if (patch.skuPrefix !== undefined) state.skuPrefix = String(patch.skuPrefix).trim() || 'ART-';
  if (patch.barcodeFormat) state.barcodeFormat = patch.barcodeFormat;
  if (typeof patch.allowBackorders === 'boolean') state.allowBackorders = patch.allowBackorders;
  if (typeof patch.autoHideOutOfStock === 'boolean') state.autoHideOutOfStock = patch.autoHideOutOfStock;
  if (typeof patch.enableBackInStockNotify === 'boolean') {
    state.enableBackInStockNotify = patch.enableBackInStockNotify;
  }
  if (patch.warehouseLocation !== undefined) state.warehouseLocation = String(patch.warehouseLocation).trim();
  if (patch.syncProviderId) state.syncProviderId = patch.syncProviderId;
  if (patch.syncWebhookOrSheetUrl !== undefined) {
    state.syncWebhookOrSheetUrl = String(patch.syncWebhookOrSheetUrl).trim();
  }
  if (patch.channels) state.channels = { ...state.channels, ...patch.channels };

  if (patch.smtp) {
    const incomingPass = patch.smtp.smtpPass;
    state.smtp = {
      ...state.smtp,
      ...patch.smtp,
      smtpPort: Number(patch.smtp.smtpPort || state.smtp.smtpPort || 587),
      smtpPass:
        incomingPass && !incomingPass.includes('••••')
          ? incomingPass.replace(/\s+/g, '')
          : state.smtp.smtpPass,
    };
  }
  if (patch.apiMcp) {
    const incomingToken = patch.apiMcp.whatsappAccessToken;
    state.apiMcp = {
      ...state.apiMcp,
      ...patch.apiMcp,
      dltSenderHeader: String(patch.apiMcp.dltSenderHeader ?? state.apiMcp.dltSenderHeader ?? '')
        .toUpperCase()
        .slice(0, 6),
      whatsappAccessToken:
        incomingToken && !incomingToken.includes('••••')
          ? incomingToken.trim()
          : state.apiMcp.whatsappAccessToken,
    };
  }
  if (typeof patch.autoSyncPublishedStores === 'boolean') {
    state.autoSyncPublishedStores = patch.autoSyncPublishedStores;
  }

  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncInventorySettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { syncedSlugs };
}

export async function saveInventoryTemplate(
  rawStoreId: string,
  templatePatch: Partial<InventoryTemplateConfig> & { eventId: string }
): Promise<{ template: InventoryTemplateConfig; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const eventId = String(templatePatch.eventId || '').trim();
  if (!eventId) throw new Error('Inventory template eventId is required.');

  const now = new Date().toISOString();
  const idx = state.templates.findIndex((t) => t.eventId === eventId);
  let updated: InventoryTemplateConfig;

  if (idx >= 0) {
    updated = { ...state.templates[idx], ...templatePatch, eventId, updatedAt: now };
    state.templates[idx] = updated;
  } else {
    updated = {
      eventId,
      label: templatePatch.label || eventId,
      enabled: templatePatch.enabled !== false,
      whatsappFormat: templatePatch.whatsappFormat || 'TEXT',
      whatsappTemplate: templatePatch.whatsappTemplate || 'Inventory update for {{product_name}} ({{sku}}) at {{store_name}}.',
      emailFormat: templatePatch.emailFormat || 'STOCK_TABLE',
      emailSubject: templatePatch.emailSubject || 'Inventory Update: {{product_name}} — {{store_name}}',
      emailBody: templatePatch.emailBody || '<p>SKU {{sku}} stock is {{stock_left}} units.</p>',
      smsTemplate: templatePatch.smsTemplate || '{{store_name}}: {{product_name}} ({{sku}}) stock {{stock_left}}.',
      headerImageUrl: templatePatch.headerImageUrl || '',
      isCustom: templatePatch.isCustom !== false,
      updatedAt: now,
    };
    state.templates.push(updated);
  }

  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncInventorySettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { template: updated, syncedSlugs };
}

export async function deleteInventoryTemplate(
  rawStoreId: string,
  eventId: string
): Promise<{ deleted: boolean; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const before = state.templates.length;
  state.templates = state.templates.filter((t) => t.eventId !== eventId || !t.isCustom);
  const deleted = state.templates.length < before;
  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncInventorySettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;
  return { deleted, syncedSlugs };
}

export async function resetInventoryTemplates(
  rawStoreId: string
): Promise<{ templates: InventoryTemplateConfig[]; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  state.templates = buildDefaultInventoryTemplates();
  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncInventorySettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;
  return { templates: state.templates, syncedSlugs };
}

export async function sendTestInventoryDispatch(
  rawStoreId: string,
  params: {
    channel: 'email' | 'whatsapp' | 'sms' | 'push';
    recipient?: string;
    eventId?: string;
  }
): Promise<{
  success: boolean;
  channel: string;
  provider: string;
  renderedSubject?: string;
  renderedBody: string;
  previewUrl?: string;
  messageId?: string;
}> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const storeName = await resolveStoreName(storeId);
  const tpl = state.templates.find((t) => t.eventId === (params.eventId || 'lowStockAlert')) || state.templates[0];

  const sampleVars: Record<string, string> = {
    customer_name: 'Verified Customer (Preview)',
    product_name: 'Sample Catalog Product',
    sku: `${state.skuPrefix || 'SKU-'}001`,
    stock_left: String(Math.max(1, state.lowStockThreshold || 3)),
    threshold: String(state.lowStockThreshold || 5),
    reorder_qty: '50',
    warehouse_location: state.warehouseLocation || storeName,
    auto_hide_status: state.autoHideOutOfStock ? 'ON' : 'OFF',
    total_skus: '0',
    low_stock_count: '0',
    out_of_stock_count: '0',
    store_name: storeName,
    catalog_url: `/seller/catalog`,
    product_url: resolvePublishedStoreUrl(storeId, { page: 'shop.html' }),
  };

  if (params.channel === 'email') {
    const subject = renderNotificationTemplatePreview(tpl.emailSubject, sampleVars);
    const bodyHtml = renderNotificationTemplatePreview(tpl.emailBody, sampleVars);
    const to = (params.recipient || state.smtp.fromEmail || state.smtp.smtpUser || 'inv-test@ethereal.email').trim();

    let provider = 'ethereal_free';
    let previewUrl: string | undefined;
    let messageId = `inv_msg_${Date.now()}`;

    try {
      if (state.smtp.enableSmtpOverride && state.smtp.smtpHost && state.smtp.smtpUser && state.smtp.smtpPass) {
        const transporter = nodemailer.createTransport({
          host: state.smtp.smtpHost,
          port: state.smtp.smtpPort || 587,
          secure: Boolean(state.smtp.smtpSecure) || state.smtp.smtpPort === 465,
          auth: { user: state.smtp.smtpUser, pass: state.smtp.smtpPass },
        });
        const fromAddr = state.smtp.fromEmail
          ? `"${state.smtp.fromName || storeName}" <${state.smtp.fromEmail}>`
          : `"${state.smtp.fromName || storeName}" <${state.smtp.smtpUser}>`;
        const info = await transporter.sendMail({
          from: fromAddr,
          to,
          subject,
          html: tpl.emailFormat === 'PLAIN_TEXT' ? undefined : bodyHtml,
          text: bodyHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
        });
        provider = state.smtp.activeProviderId || 'custom_smtp';
        messageId = info.messageId || messageId;
      } else {
        const testAcct = await nodemailer.createTestAccount();
        const ethTransporter = nodemailer.createTransport({
          host: 'smtp.ethereal.email',
          port: 587,
          secure: false,
          auth: { user: testAcct.user, pass: testAcct.pass },
        });
        const info = await ethTransporter.sendMail({
          from: `"${state.smtp.fromName || storeName}" <${testAcct.user}>`,
          to,
          subject,
          html: bodyHtml,
        });
        messageId = info.messageId || messageId;
        previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
      }
    } catch {
      provider = `${state.smtp.activeProviderId || 'ethereal_free'}_sandbox`;
    }

    state.stats.totalInventoryAlertsSent = (state.stats.totalInventoryAlertsSent || 0) + 1;
    state.stats.lastTestedAt = new Date().toISOString();
    state.stats.lastTestChannel = 'email';
    state.stats.lastTestProvider = provider;
    state.stats.lastPreviewUrl = previewUrl;
    saveState(state);

    return {
      success: true,
      channel: 'email',
      provider,
      renderedSubject: subject,
      renderedBody: bodyHtml,
      previewUrl,
      messageId,
    };
  }

  const renderedBody =
    params.channel === 'sms'
      ? renderNotificationTemplatePreview(tpl.smsTemplate, sampleVars)
      : renderNotificationTemplatePreview(tpl.whatsappTemplate, sampleVars);

  state.stats.totalInventoryAlertsSent = (state.stats.totalInventoryAlertsSent || 0) + 1;
  state.stats.lastTestedAt = new Date().toISOString();
  state.stats.lastTestChannel = params.channel;
  state.stats.lastTestProvider =
    params.channel === 'whatsapp'
      ? state.apiMcp.whatsappProviderId
      : params.channel === 'push'
        ? state.syncProviderId
        : state.apiMcp.dltSenderHeader;
  saveState(state);

  return {
    success: true,
    channel: params.channel,
    provider: state.stats.lastTestProvider || params.channel,
    renderedBody,
    messageId: `inv_${Date.now().toString(36)}`,
  };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildInventorySettingsCsv(hub: InventorySettingsHubResponse): string {
  const headers = ['Event ID', 'Label', 'Enabled', 'WhatsApp Format', 'Email Format', 'Email Subject', 'WhatsApp Template'];
  const rows = hub.state.templates.map((t) => [
    t.eventId,
    t.label,
    t.enabled ? 'Yes' : 'No',
    t.whatsappFormat,
    t.emailFormat,
    t.emailSubject,
    t.whatsappTemplate.replace(/\n/g, ' '),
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

export function buildInventorySettingsXlsxBuffer(hub: InventorySettingsHubResponse): Buffer {
  const rows: Array<Array<string | number>> = [
    ['Event ID', 'Template Label', 'Enabled', 'WA Format', 'Email Format', 'Email Subject'],
    ...hub.state.templates.map((t) => [
      t.eventId,
      t.label,
      t.enabled ? 'YES' : 'NO',
      t.whatsappFormat,
      t.emailFormat,
      t.emailSubject,
    ]),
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
  <sheets><sheet name="InventorySettings" sheetId="1" r:id="rId1"/></sheets>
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

export function buildInventorySettingsPdfBuffer(hub: InventorySettingsHubResponse): Buffer {
  const s = hub.state;
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB INVENTORY RULES, ERP SYNC & ALERT TEMPLATES REPORT', bold: true, size: 11 },
    {
      text: `Store: ${hub.storeName} (${hub.storeId})   |   Generated: ${hub.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: `SKUs: ${hub.liveStockSummary.totalSkus}   |   Low Threshold: ${s.lowStockThreshold}   |   Lock: ${s.stockLockDurationMinutes}m`, size: 9 },
    { text: `SKU Prefix: ${s.skuPrefix}   |   Barcode: ${s.barcodeFormat}   |   Sync: ${s.syncProviderId}`, size: 9 },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'EVENT             LABEL                    WA FORMAT            EMAIL FORMAT     ENABLED', bold: true, size: 8 },
  ];

  for (const t of s.templates) {
    lines.push({
      text: `${t.eventId.slice(0, 16).padEnd(17, ' ')} ${t.label.slice(0, 23).padEnd(24, ' ')} ${t.whatsappFormat.slice(0, 19).padEnd(20, ' ')} ${t.emailFormat.slice(0, 15).padEnd(16, ' ')} ${t.enabled ? 'YES' : 'NO'}`,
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
