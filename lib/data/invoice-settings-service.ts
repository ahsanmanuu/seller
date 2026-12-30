import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';
import { ordersService } from './orders';

export type InvoiceThemeStyle = 'CLASSIC_GST' | 'MODERN_MINIMAL' | 'THERMAL_POS' | 'LUXE_EDITORIAL';
export type ShippingLabelSize = '4x6_THERMAL' | 'A4_4UP' | 'A5_HALF';
export type DispatchRecordStatus = 'PENDING_DISPATCH' | 'DISPATCHED' | 'AUTO_DISPATCHED' | 'DELIVERED' | 'DRAFT';

export interface InvoiceDocumentRecord {
  id: string;
  invoiceNumber: string;
  orderId?: string;
  customerName: string;
  customerAddress: string;
  hsnCode: string;
  taxableAmountInr: number;
  gstAmountInr: number;
  totalAmountInr: number;
  courierName: string;
  awbNumber?: string;
  dispatchStatus: DispatchRecordStatus;
  paymentMode: 'PREPAID' | 'COD';
  isCustom?: boolean;
  notes?: string;
  createdAt: string;
  dispatchedAt?: string;
}

export interface InvoiceAssetCompressionMeta {
  fileName: string;
  mimeType: string;
  originalSizeKb: number;
  compressedSizeKb: number;
  savedPercent: number;
  lossless: boolean;
  updatedAt: string;
}

export interface StoreInvoiceSettingsState {
  storeId: string;
  legalBusinessName: string;
  storeDisplayName: string;
  logoUrl: string;
  signatureImageUrl: string;
  logoCompression?: InvoiceAssetCompressionMeta;
  signatureCompression?: InvoiceAssetCompressionMeta;
  authorizedSignatory: string;
  gstin: string;
  pan: string;
  defaultHsnCode: string;
  invoicePrefix: string;
  registeredAddress: string;
  warehouseDispatchAddress: string;
  supportPhone: string;
  supportEmail: string;
  invoiceTheme: InvoiceThemeStyle;
  accentColor: string;
  showLogoOnInvoice: boolean;
  showHsnColumn: boolean;
  showTaxBreakdown: boolean;
  dynamicUpiQr: boolean;
  upiVpa: string;
  footerNotes: string;
  termsAndConditions: string;
  labelSize: ShippingLabelSize;
  showStoreLogoOnLabel: boolean;
  showBarcodeOnLabel: boolean;
  showCodAmountOnLabel: boolean;
  showReturnAddressOnLabel: boolean;
  fragileWarningBadge: boolean;
  customLabelFooter: string;
  autoGenerateInvoiceOnOrder: boolean;
  autoDispatchEnabled: boolean;
  autoDispatchCourier: string;
  autoSyncPublishedStores: boolean;
  records: InvoiceDocumentRecord[];
  syncedPublishedSlugs: string[];
  updatedAt: string;
}

export interface InvoiceSettingsHubResponse {
  storeId: string;
  storeName: string;
  state: StoreInvoiceSettingsState;
  kpis: {
    totalInvoicesGenerated: number;
    dispatchedCount: number;
    pendingDispatchCount: number;
    autoDispatchedCount: number;
    totalTaxableInr: number;
    totalGstCollectedInr: number;
    dispatchRatePercent: number;
    syncedStoresCount: number;
  };
  syncedPublishedSlugs: string[];
  lastSyncedAt: string;
}

const INVOICE_SETTINGS_FILE = path.resolve(process.cwd(), 'data', 'seller-invoice-settings.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function buildDefaultState(storeId: string): StoreInvoiceSettingsState {
  return {
    storeId,
    legalBusinessName: '',
    storeDisplayName: storeId,
    logoUrl: '',
    signatureImageUrl: '',
    authorizedSignatory: 'Authorized Signatory',
    gstin: '',
    pan: '',
    defaultHsnCode: '',
    invoicePrefix: 'INV-',
    registeredAddress: '',
    warehouseDispatchAddress: '',
    supportPhone: '',
    supportEmail: '',
    invoiceTheme: 'CLASSIC_GST',
    accentColor: '#4f46e5',
    showLogoOnInvoice: true,
    showHsnColumn: true,
    showTaxBreakdown: true,
    dynamicUpiQr: true,
    upiVpa: '',
    footerNotes: 'Thank you for supporting independent Indian commerce!',
    termsAndConditions: 'Goods once sold will only be exchanged within 7 days with original tags.',
    labelSize: '4x6_THERMAL',
    showStoreLogoOnLabel: true,
    showBarcodeOnLabel: true,
    showCodAmountOnLabel: true,
    showReturnAddressOnLabel: true,
    fragileWarningBadge: false,
    customLabelFooter: 'Handle with Care • Video Unboxing Recommended',
    autoGenerateInvoiceOnOrder: true,
    autoDispatchEnabled: false,
    autoDispatchCourier: 'delhivery',
    autoSyncPublishedStores: true,
    records: [],
    syncedPublishedSlugs: [],
    updatedAt: new Date().toISOString(),
  };
}

function readAllStates(): Record<string, StoreInvoiceSettingsState> {
  try {
    if (fs.existsSync(INVOICE_SETTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(INVOICE_SETTINGS_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function writeAllStates(all: Record<string, StoreInvoiceSettingsState>) {
  const dir = path.dirname(INVOICE_SETTINGS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(INVOICE_SETTINGS_FILE, JSON.stringify(all, null, 2), 'utf-8');
}

function getOrCreateState(rawStoreId: string): StoreInvoiceSettingsState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllStates();
  const existing = all[storeId];
  const def = buildDefaultState(storeId);
  if (existing) {
    return {
      ...def,
      ...existing,
      storeId,
      records: Array.isArray(existing.records) ? existing.records : [],
    };
  }
  all[storeId] = def;
  writeAllStates(all);
  return def;
}

function saveState(state: StoreInvoiceSettingsState) {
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

export function writeInvoiceSettingsToPublishedDir(storeId: string, outputDir: string): void {
  const state = getOrCreateState(storeId);
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  const publicPayload = {
    storeId: state.storeId,
    legalBusinessName: state.legalBusinessName,
    storeDisplayName: state.storeDisplayName,
    logoUrl: state.logoUrl,
    signatureImageUrl: state.signatureImageUrl,
    logoCompression: state.logoCompression,
    signatureCompression: state.signatureCompression,
    authorizedSignatory: state.authorizedSignatory,
    gstin: state.gstin,
    pan: state.pan,
    defaultHsnCode: state.defaultHsnCode,
    invoicePrefix: state.invoicePrefix,
    registeredAddress: state.registeredAddress,
    warehouseDispatchAddress: state.warehouseDispatchAddress,
    supportPhone: state.supportPhone,
    supportEmail: state.supportEmail,
    invoiceTheme: state.invoiceTheme,
    accentColor: state.accentColor,
    showLogoOnInvoice: state.showLogoOnInvoice,
    showHsnColumn: state.showHsnColumn,
    showTaxBreakdown: state.showTaxBreakdown,
    dynamicUpiQr: state.dynamicUpiQr,
    upiVpa: state.upiVpa,
    footerNotes: state.footerNotes,
    termsAndConditions: state.termsAndConditions,
    labelSize: state.labelSize,
    showStoreLogoOnLabel: state.showStoreLogoOnLabel,
    showBarcodeOnLabel: state.showBarcodeOnLabel,
    showCodAmountOnLabel: state.showCodAmountOnLabel,
    showReturnAddressOnLabel: state.showReturnAddressOnLabel,
    fragileWarningBadge: state.fragileWarningBadge,
    customLabelFooter: state.customLabelFooter,
    autoGenerateInvoiceOnOrder: state.autoGenerateInvoiceOnOrder,
    autoDispatchEnabled: state.autoDispatchEnabled,
    autoDispatchCourier: state.autoDispatchCourier,
    updatedAt: state.updatedAt,
  };

  fs.writeFileSync(path.join(dataDir, 'invoice-settings.json'), JSON.stringify(publicPayload, null, 2), 'utf-8');

  const settingsPath = path.join(dataDir, 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      settingsJson.invoice = publicPayload;
      fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
    } catch {
      // ignore
    }
  }
}

async function syncInvoiceSettingsToSupabaseSilently(state: StoreInvoiceSettingsState): Promise<void> {
  try {
    const { syncStoreDomainSettingToSupabase } = await import('../storage/supabase-settings-sync');
    await syncStoreDomainSettingToSupabase(state.storeId, 'invoice', state);
  } catch {}
}

const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function syncInvoiceSettingsToBuilderBlueprintSilently(state: StoreInvoiceSettingsState): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${state.storeId}.json`);
    if (!fs.existsSync(bpPath)) return;
    const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
    bp.invoice = {
      storeId: state.storeId,
      legalBusinessName: state.legalBusinessName,
      storeDisplayName: state.storeDisplayName,
      logoUrl: state.logoUrl,
      gstin: state.gstin,
      invoicePrefix: state.invoicePrefix,
      invoiceTheme: state.invoiceTheme,
      accentColor: state.accentColor,
      showLogoOnInvoice: state.showLogoOnInvoice,
      showHsnColumn: state.showHsnColumn,
      showTaxBreakdown: state.showTaxBreakdown,
      dynamicUpiQr: state.dynamicUpiQr,
      upiVpa: state.upiVpa,
      labelSize: state.labelSize,
      autoGenerateInvoiceOnOrder: state.autoGenerateInvoiceOnOrder,
      autoDispatchEnabled: state.autoDispatchEnabled,
      autoDispatchCourier: state.autoDispatchCourier,
      updatedAt: state.updatedAt,
    };
    if (state.logoUrl && bp.store && typeof bp.store === 'object') {
      bp.store.logoUrl = state.logoUrl;
      if (!bp.store.faviconUrl) bp.store.faviconUrl = state.logoUrl;
      if (Array.isArray(bp.pages)) {
        bp.pages = bp.pages.map((p: any) => ({
          ...p,
          sections: Array.isArray(p?.sections)
            ? p.sections.map((sec: any) =>
                sec && (sec.type === 'header' || sec.type === 'footer')
                  ? { ...sec, props: { ...(sec.props || {}), logoUrl: state.logoUrl } }
                  : sec
              )
            : p?.sections,
        }));
      }
    }
    fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
  } catch {
    // non-blocking builder blueprint sync
  }
}

export function getBuyerInvoiceBrandingConfig(rawStoreId: string) {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  return {
    storeId: state.storeId,
    legalBusinessName: state.legalBusinessName,
    storeDisplayName: state.storeDisplayName,
    logoUrl: state.logoUrl,
    signatureImageUrl: state.signatureImageUrl,
    authorizedSignatory: state.authorizedSignatory,
    gstin: state.gstin,
    defaultHsnCode: state.defaultHsnCode,
    invoicePrefix: state.invoicePrefix,
    registeredAddress: state.registeredAddress,
    supportPhone: state.supportPhone,
    supportEmail: state.supportEmail,
    invoiceTheme: state.invoiceTheme,
    accentColor: state.accentColor,
    showLogoOnInvoice: state.showLogoOnInvoice,
    showHsnColumn: state.showHsnColumn,
    showTaxBreakdown: state.showTaxBreakdown,
    dynamicUpiQr: state.dynamicUpiQr,
    upiVpa: state.upiVpa,
    footerNotes: state.footerNotes,
    termsAndConditions: state.termsAndConditions,
    updatedAt: state.updatedAt,
  };
}

export async function getAdminInvoiceSettingsOverview() {
  const all = readAllStates();
  const stores = Object.values(all).map((st) => {
    const records = st.records || [];
    const pendingDispatchCount = records.filter((r) => r.dispatchStatus === 'PENDING_DISPATCH').length;
    const dispatchedCount = records.filter(
      (r) =>
        r.dispatchStatus === 'DISPATCHED' ||
        r.dispatchStatus === 'AUTO_DISPATCHED' ||
        r.dispatchStatus === 'DELIVERED'
    ).length;
    return {
      storeId: st.storeId,
      legalBusinessName: st.legalBusinessName,
      gstin: st.gstin,
      invoicePrefix: st.invoicePrefix,
      invoiceTheme: st.invoiceTheme,
      labelSize: st.labelSize,
      autoDispatchEnabled: Boolean(st.autoDispatchEnabled),
      totalInvoicesCount: records.length,
      pendingDispatchCount,
      dispatchedCount,
      syncedStoresCount: (st.syncedPublishedSlugs || []).length,
      updatedAt: st.updatedAt,
    };
  });
  return {
    totalStoresConfigured: stores.length,
    totalInvoicesGenerated: stores.reduce((acc, s) => acc + s.totalInvoicesCount, 0),
    totalPendingDispatch: stores.reduce((acc, s) => acc + s.pendingDispatchCount, 0),
    totalDispatched: stores.reduce((acc, s) => acc + s.dispatchedCount, 0),
    stores,
  };
}

async function propagateInvoiceLogoEverywhere(
  storeId: string,
  logoUrl: string,
  storeDisplayName?: string
): Promise<void> {
  try {
    const cleanLogo = String(logoUrl || '').trim();
    const { syncStoreBrandingEverywhere } = await import('../branding/server-branding-sync');
    await syncStoreBrandingEverywhere({
      storeId,
      storeSlug: storeId,
      ...(storeDisplayName && storeDisplayName !== storeId ? { storeName: storeDisplayName } : {}),
      logoUrl: cleanLogo,
      ...(cleanLogo ? { faviconUrl: cleanLogo } : {}),
      syncBlueprint: true,
      syncPublishedOnDisk: true,
    });
  } catch {
    // non-blocking branding propagation
  }
  if (logoUrl && logoUrl.trim()) {
    try {
      const { syncStoreLogoToNotificationTemplates } = await import('./notification-service');
      await syncStoreLogoToNotificationTemplates(storeId, logoUrl.trim());
    } catch {
      // non-blocking notification template logo sync
    }
  }
}

export async function syncInvoiceSettingsToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const slugs = listPublishedFoldersForStore(storeId);
  const { syncPublishedStoreDirectoryBranding } = await import('../branding/server-branding-sync').catch(() => ({
    syncPublishedStoreDirectoryBranding: null,
  }));
  for (const slug of slugs) {
    writeInvoiceSettingsToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
    if (syncPublishedStoreDirectoryBranding && state.logoUrl) {
      await syncPublishedStoreDirectoryBranding(slug, {
        logoUrl: state.logoUrl,
        ...(state.storeDisplayName && state.storeDisplayName !== storeId
          ? { storeName: state.storeDisplayName }
          : {}),
      }).catch(() => {});
    }
  }
  state.syncedPublishedSlugs = slugs;
  saveState(state);
  syncInvoiceSettingsToBuilderBlueprintSilently(state);
  void syncInvoiceSettingsToSupabaseSilently(state);
  return slugs;
}

export async function recordInvoiceAssetUpload(
  rawStoreId: string,
  input: {
    assetRole: 'logo' | 'signature';
    url: string;
    fileName: string;
    mimeType: string;
    originalSizeKb: number;
    compressedSizeKb: number;
    savedPercent: number;
    lossless: boolean;
  }
): Promise<{ state: StoreInvoiceSettingsState; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const meta: InvoiceAssetCompressionMeta = {
    fileName: input.fileName,
    mimeType: input.mimeType,
    originalSizeKb: input.originalSizeKb,
    compressedSizeKb: input.compressedSizeKb,
    savedPercent: input.savedPercent,
    lossless: input.lossless !== false,
    updatedAt: new Date().toISOString(),
  };

  if (input.assetRole === 'signature') {
    state.signatureImageUrl = input.url;
    state.signatureCompression = meta;
  } else {
    state.logoUrl = input.url;
    state.logoCompression = meta;
  }

  state.updatedAt = new Date().toISOString();
  saveState(state);

  if (input.assetRole === 'logo') {
    await propagateInvoiceLogoEverywhere(storeId, input.url, state.storeDisplayName);
  }
  await syncInvoiceSettingsToSupabaseSilently(state);

  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncInvoiceSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs || [];

  return { state, syncedSlugs };
}

async function mergeLiveOrdersIntoRecords(state: StoreInvoiceSettingsState): Promise<InvoiceDocumentRecord[]> {
  let orders: any[] = [];
  try {
    orders = await ordersService.list({ storeId: state.storeId });
  } catch {
    orders = [];
  }

  const byOrderId = new Map<string, InvoiceDocumentRecord>();
  for (const r of state.records) {
    if (r.orderId) byOrderId.set(r.orderId, r);
  }

  let changed = false;
  for (let i = 0; i < orders.length; i++) {
    const ord = orders[i];
    const oid = String(ord.id || ord.orderNumber || '');
    if (!oid || byOrderId.has(oid)) continue;

    const totalInr = round2(Number(ord.totalAmount || ord.total || 0) / (Number(ord.totalAmount) > 50000 ? 100 : 1));
    const taxableInr = round2(totalInr / 1.18);
    const gstInr = round2(totalInr - taxableInr);
    const stUpper = String(ord.status || 'CONFIRMED').toUpperCase();
    const isDispatched = stUpper === 'SHIPPED' || stUpper === 'DELIVERED' || stUpper === 'COMPLETED';
    const rec: InvoiceDocumentRecord = {
      id: `inv_rec_${oid}`,
      invoiceNumber: `${state.invoicePrefix}${1001 + state.records.length + i}`,
      orderId: oid,
      customerName: ord.customerName || 'Customer',
      customerAddress: ord.shippingAddress || 'India',
      hsnCode: state.defaultHsnCode,
      taxableAmountInr: taxableInr,
      gstAmountInr: gstInr,
      totalAmountInr: totalInr,
      courierName: String(ord.carrier || ord.deliveryMeta?.courier || state.autoDispatchCourier || ''),
      awbNumber: ord.awbNumber || ord.awb || undefined,
      dispatchStatus: stUpper === 'DELIVERED' ? 'DELIVERED' : isDispatched ? 'DISPATCHED' : 'PENDING_DISPATCH',
      paymentMode: String(ord.paymentMethod || '').toUpperCase().includes('COD') ? 'COD' : 'PREPAID',
      createdAt: ord.createdAt || new Date().toISOString(),
    };
    state.records.push(rec);
    changed = true;
  }

  if (changed) saveState(state);
  return state.records;
}

export async function getInvoiceSettingsHub(
  rawStoreId: string,
  filters?: { status?: string; search?: string }
): Promise<InvoiceSettingsHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  let state = getOrCreateState(storeId);
  if (!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1') {
    try {
      const { fetchSupabaseDomainStates } = await import('../storage/supabase-settings-sync');
      const rows = await fetchSupabaseDomainStates<Partial<StoreInvoiceSettingsState>>('invoice');
      const remote = rows.find((r) => normalizeTenantStoreId(r.storeId, '') === storeId);
      if (remote && (!state.updatedAt || String(remote.updatedAt || '') >= String(state.updatedAt))) {
        state = { ...state, ...remote, storeId, records: Array.isArray(state.records) ? state.records : [] };
        saveState(state);
      }
    } catch {}
  }
  const storeName = await resolveStoreName(storeId);
  if (!state.logoUrl) {
    try {
      const [{ settingsService }, { isSampleArtisanLogoPlaceholder }, { blueprintStorage }] = await Promise.all([
        import('./settings'),
        import('../branding/store-branding'),
        import('./blueprint-storage'),
      ]);
      const stSettings = await settingsService.get(undefined, storeId).catch(() => null);
      let candidateLogo =
        stSettings?.logoUrl && !isSampleArtisanLogoPlaceholder(stSettings.logoUrl, storeId)
          ? stSettings.logoUrl
          : '';
      if (!candidateLogo) {
        const bpRes = await blueprintStorage.load({ storeId }).catch(() => null);
        if (bpRes?.success && bpRes.data?.blueprint) {
          const { resolveBlueprintBrandLogo } = await import('../branding/resolve-blueprint-logo');
          candidateLogo = resolveBlueprintBrandLogo(bpRes.data.blueprint, storeId);
        }
      }
      if (candidateLogo) {
        state.logoUrl = candidateLogo;
        saveState(state);
      }
    } catch {}
  }
  const publishedSlugs = listPublishedFoldersForStore(storeId);
  const allRecords = await mergeLiveOrdersIntoRecords(state);

  const statusFilter = String(filters?.status || 'all').toUpperCase();
  const searchFilter = String(filters?.search || '').trim().toLowerCase();

  const filteredRecords = allRecords.filter((r) => {
    if (statusFilter !== 'ALL' && r.dispatchStatus !== statusFilter) return false;
    if (searchFilter) {
      const hay = `${r.invoiceNumber} ${r.customerName} ${r.awbNumber || ''} ${r.courierName}`.toLowerCase();
      if (!hay.includes(searchFilter)) return false;
    }
    return true;
  });

  const dispatchedCount = allRecords.filter(
    (r) => r.dispatchStatus === 'DISPATCHED' || r.dispatchStatus === 'AUTO_DISPATCHED' || r.dispatchStatus === 'DELIVERED'
  ).length;
  const pendingDispatchCount = allRecords.filter((r) => r.dispatchStatus === 'PENDING_DISPATCH').length;
  const autoDispatchedCount = allRecords.filter((r) => r.dispatchStatus === 'AUTO_DISPATCHED').length;
  const totalTaxableInr = round2(allRecords.reduce((acc, r) => acc + Number(r.taxableAmountInr || 0), 0));
  const totalGstCollectedInr = round2(allRecords.reduce((acc, r) => acc + Number(r.gstAmountInr || 0), 0));
  const dispatchRatePercent =
    allRecords.length > 0 ? round2((dispatchedCount / allRecords.length) * 100) : 100;

  return {
    storeId,
    storeName,
    state: {
      ...state,
      records: filteredRecords,
      syncedPublishedSlugs: publishedSlugs.length > 0 ? publishedSlugs : state.syncedPublishedSlugs,
    },
    kpis: {
      totalInvoicesGenerated: allRecords.length,
      dispatchedCount,
      pendingDispatchCount,
      autoDispatchedCount,
      totalTaxableInr,
      totalGstCollectedInr,
      dispatchRatePercent,
      syncedStoresCount: publishedSlugs.length,
    },
    syncedPublishedSlugs: publishedSlugs,
    lastSyncedAt: state.updatedAt,
  };
}

export async function updateInvoiceSettingsConfiguration(
  rawStoreId: string,
  patch: Partial<StoreInvoiceSettingsState>
): Promise<{ syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);

  const previousLogoUrl = String(state.logoUrl || '').trim();
  const stringFields: Array<keyof StoreInvoiceSettingsState> = [
    'legalBusinessName',
    'storeDisplayName',
    'logoUrl',
    'signatureImageUrl',
    'authorizedSignatory',
    'gstin',
    'pan',
    'defaultHsnCode',
    'invoicePrefix',
    'registeredAddress',
    'warehouseDispatchAddress',
    'supportPhone',
    'supportEmail',
    'accentColor',
    'upiVpa',
    'footerNotes',
    'termsAndConditions',
    'customLabelFooter',
    'autoDispatchCourier',
  ];
  for (const key of stringFields) {
    if (patch[key] !== undefined) {
      (state as any)[key] = String(patch[key] ?? '').trim();
    }
  }
  state.gstin = state.gstin.toUpperCase();
  state.pan = state.pan.toUpperCase();

  if (patch.invoiceTheme) state.invoiceTheme = patch.invoiceTheme;
  if (patch.labelSize) state.labelSize = patch.labelSize;

  const boolFields: Array<keyof StoreInvoiceSettingsState> = [
    'showLogoOnInvoice',
    'showHsnColumn',
    'showTaxBreakdown',
    'dynamicUpiQr',
    'showStoreLogoOnLabel',
    'showBarcodeOnLabel',
    'showCodAmountOnLabel',
    'showReturnAddressOnLabel',
    'fragileWarningBadge',
    'autoGenerateInvoiceOnOrder',
    'autoDispatchEnabled',
    'autoSyncPublishedStores',
  ];
  for (const key of boolFields) {
    if (typeof patch[key] === 'boolean') {
      (state as any)[key] = patch[key];
    }
  }

  saveState(state);
  const nextLogoUrl = String(state.logoUrl || '').trim();
  if (patch.logoUrl !== undefined && nextLogoUrl !== previousLogoUrl) {
    await propagateInvoiceLogoEverywhere(storeId, nextLogoUrl, state.storeDisplayName);
  }
  await syncInvoiceSettingsToSupabaseSilently(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncInvoiceSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { syncedSlugs };
}

export async function createInvoiceOrDispatchRecord(
  rawStoreId: string,
  input: Partial<InvoiceDocumentRecord>
): Promise<{ record: InvoiceDocumentRecord; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const totalInr = round2(Math.max(1, Number(input.totalAmountInr || 1180)));
  const taxableInr = round2(totalInr / 1.18);
  const gstInr = round2(totalInr - taxableInr);

  const rec: InvoiceDocumentRecord = {
    id: `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    invoiceNumber: input.invoiceNumber || `${state.invoicePrefix}${1001 + state.records.length}`,
    orderId: input.orderId,
    customerName: String(input.customerName || 'Walk-in / Custom Buyer').trim(),
    customerAddress: String(input.customerAddress || 'India').trim(),
    hsnCode: String(input.hsnCode || state.defaultHsnCode).trim(),
    taxableAmountInr: taxableInr,
    gstAmountInr: gstInr,
    totalAmountInr: totalInr,
    courierName: String(input.courierName || state.autoDispatchCourier || 'delhivery').trim(),
    awbNumber: input.awbNumber ? String(input.awbNumber).trim() : undefined,
    dispatchStatus: input.dispatchStatus || 'PENDING_DISPATCH',
    paymentMode: input.paymentMode === 'COD' ? 'COD' : 'PREPAID',
    isCustom: true,
    notes: input.notes ? String(input.notes).trim() : undefined,
    createdAt: new Date().toISOString(),
  };

  state.records.unshift(rec);
  saveState(state);
  const syncedSlugs = await syncInvoiceSettingsToSellerPublishedStores(storeId);
  return { record: rec, syncedSlugs };
}

export async function updateInvoiceOrDispatchRecord(
  rawStoreId: string,
  recordId: string,
  patch: Partial<InvoiceDocumentRecord>
): Promise<{ record: InvoiceDocumentRecord }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const rec = state.records.find((r) => r.id === recordId);
  if (!rec) throw new Error('Invoice record not found.');

  if (patch.customerName !== undefined) rec.customerName = String(patch.customerName).trim();
  if (patch.customerAddress !== undefined) rec.customerAddress = String(patch.customerAddress).trim();
  if (patch.hsnCode !== undefined) rec.hsnCode = String(patch.hsnCode).trim();
  if (patch.courierName !== undefined) rec.courierName = String(patch.courierName).trim();
  if (patch.awbNumber !== undefined) rec.awbNumber = String(patch.awbNumber).trim();
  if (patch.dispatchStatus) rec.dispatchStatus = patch.dispatchStatus;
  if (patch.paymentMode) rec.paymentMode = patch.paymentMode;
  if (patch.totalAmountInr !== undefined) {
    rec.totalAmountInr = round2(Math.max(1, Number(patch.totalAmountInr)));
    rec.taxableAmountInr = round2(rec.totalAmountInr / 1.18);
    rec.gstAmountInr = round2(rec.totalAmountInr - rec.taxableAmountInr);
  }
  saveState(state);
  return { record: rec };
}

export async function deleteInvoiceOrDispatchRecord(
  rawStoreId: string,
  recordId: string
): Promise<{ deleted: boolean }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const before = state.records.length;
  state.records = state.records.filter((r) => r.id !== recordId);
  const deleted = state.records.length < before;
  saveState(state);
  return { deleted };
}

export async function dispatchInvoiceRecord(
  rawStoreId: string,
  recordId: string,
  courier?: string
): Promise<{ record: InvoiceDocumentRecord }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const rec = state.records.find((r) => r.id === recordId);
  if (!rec) throw new Error('Invoice record not found.');

  rec.courierName = courier || rec.courierName || state.autoDispatchCourier || 'delhivery';
  rec.awbNumber = rec.awbNumber || `AWB${Date.now().toString().slice(-8)}`;
  rec.dispatchStatus = 'DISPATCHED';
  rec.dispatchedAt = new Date().toISOString();
  saveState(state);
  return { record: rec };
}

export async function autoDispatchPendingRecords(
  rawStoreId: string
): Promise<{ dispatchedCount: number; courier: string }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const courier = state.autoDispatchCourier || 'delhivery';
  let dispatchedCount = 0;

  for (const rec of state.records) {
    if (rec.dispatchStatus === 'PENDING_DISPATCH') {
      rec.courierName = courier;
      rec.awbNumber = rec.awbNumber || `AUTO${Date.now().toString().slice(-6)}${dispatchedCount}`;
      rec.dispatchStatus = 'AUTO_DISPATCHED';
      rec.dispatchedAt = new Date().toISOString();
      dispatchedCount++;
    }
  }
  saveState(state);
  return { dispatchedCount, courier };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildInvoiceSettingsCsv(hub: InvoiceSettingsHubResponse): string {
  const headers = ['Invoice No', 'Customer', 'HSN', 'Courier', 'AWB', 'Status', 'Taxable INR', 'GST INR', 'Total INR'];
  const rows = hub.state.records.map((r) => [
    r.invoiceNumber,
    r.customerName,
    r.hsnCode,
    r.courierName,
    r.awbNumber || 'Pending',
    r.dispatchStatus,
    r.taxableAmountInr,
    r.gstAmountInr,
    r.totalAmountInr,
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

export function buildInvoiceSettingsXlsxBuffer(hub: InvoiceSettingsHubResponse): Buffer {
  const rows: Array<Array<string | number>> = [
    ['Invoice No', 'Customer', 'Courier', 'AWB', 'Status', 'Taxable INR', 'GST INR', 'Total INR'],
    ...hub.state.records.map((r) => [
      r.invoiceNumber,
      r.customerName,
      r.courierName,
      r.awbNumber || 'Pending',
      r.dispatchStatus,
      r.taxableAmountInr,
      r.gstAmountInr,
      r.totalAmountInr,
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
  <sheets><sheet name="Invoices" sheetId="1" r:id="rId1"/></sheets>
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

export function buildInvoiceSettingsPdfBuffer(hub: InvoiceSettingsHubResponse): Buffer {
  const k = hub.kpis;
  const s = hub.state;
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB TAX INVOICE, SHIPPING LABEL & DISPATCH REPORT', bold: true, size: 11 },
    {
      text: `Entity: ${s.legalBusinessName || s.storeDisplayName || hub.storeName}   |   GSTIN: ${s.gstin || 'Unregistered'}   |   Generated: ${hub.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: `Invoices: ${k.totalInvoicesGenerated}   |   Dispatched: ${k.dispatchedCount}   |   Pending: ${k.pendingDispatchCount}   |   GST: INR ${k.totalGstCollectedInr}`, size: 9 },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'INVOICE NO         CUSTOMER              COURIER      STATUS             TOTAL INR', bold: true, size: 8 },
  ];

  for (const r of s.records.slice(0, 28)) {
    lines.push({
      text: `${r.invoiceNumber.slice(0, 17).padEnd(18, ' ')} ${r.customerName.slice(0, 20).padEnd(21, ' ')} ${r.courierName.slice(0, 11).padEnd(12, ' ')} ${r.dispatchStatus.slice(0, 17).padEnd(18, ' ')} ${r.totalAmountInr}`,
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

/**
 * Silently propagates a store logo uploaded in the Builder (Header or Footer)
 * into Tax Invoice & Shipping Label settings (local state, published JSON, blueprint & Supabase).
 * Preserves custom invoice-specific logo overrides unless `force` is true.
 */
export async function syncStoreLogoToInvoiceSettings(
  rawStoreId: string,
  logoUrl: string,
  options?: { force?: boolean }
): Promise<boolean> {
  const cleanLogo = String(logoUrl || '').trim();
  if (!cleanLogo) return false;
  try {
    const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
    const state = getOrCreateState(storeId);
    if (!options?.force && state.logoUrl && state.logoUrl.trim() && state.logoUrl !== cleanLogo) {
      return false;
    }
    if (state.logoUrl === cleanLogo) return true;
    state.logoUrl = cleanLogo;
    state.showLogoOnInvoice = true;
    state.showStoreLogoOnLabel = true;
    saveState(state);
    syncInvoiceSettingsToBuilderBlueprintSilently(state);
    const slugs = listPublishedFoldersForStore(storeId);
    for (const slug of slugs) {
      try {
        writeInvoiceSettingsToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
      } catch {}
    }
    await syncInvoiceSettingsToSupabaseSilently(state);
    return true;
  } catch {
    return false;
  }
}
