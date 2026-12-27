import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import nodemailer from 'nodemailer';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';
import { resolvePublishedStoreUrl } from '../branding/store-url';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import {
  FREE_NOTIFICATION_PROVIDERS,
  FreeNotificationProviderInfo,
  renderNotificationTemplatePreview,
  SmtpOverrideConfig,
  ApiMcpOverrideConfig,
} from './notification-service';
import { getStorePromoDashboard } from './promo-campaign-service';

export type OfferEmailFormat = 'HTML_BRANDED' | 'COUPON_CARD' | 'PLAIN_TEXT';
export type OfferWhatsAppFormat = 'TEXT' | 'INTERACTIVE_BUTTONS' | 'MEDIA_HEADER';

export interface OfferMessageTemplateConfig {
  eventId: string;
  label: string;
  enabled: boolean;
  whatsappFormat: OfferWhatsAppFormat;
  whatsappTemplate: string;
  emailFormat: OfferEmailFormat;
  emailSubject: string;
  emailBody: string;
  smsTemplate: string;
  headerImageUrl?: string;
  isCustom?: boolean;
  updatedAt: string;
}

export interface StoreOfferSettingsState {
  storeId: string;
  festiveFlashSaleCountdown: boolean;
  festiveBannerText: string;
  cartRecoveryDiscountPercent: number;
  autoApplyBogo: boolean;
  defaultBonusPoints: number;
  autoRemindExpiringHours: number;
  channels: {
    whatsapp: boolean;
    email: boolean;
    sms: boolean;
    push: boolean;
  };
  smtp: SmtpOverrideConfig;
  apiMcp: ApiMcpOverrideConfig;
  templates: OfferMessageTemplateConfig[];
  autoSyncPublishedStores: boolean;
  syncedPublishedSlugs: string[];
  stats: {
    totalOfferCampaignsSent: number;
    lastTestedAt?: string;
    lastTestChannel?: string;
    lastTestProvider?: string;
    lastPreviewUrl?: string;
  };
  updatedAt: string;
}

export interface OfferSettingsHubResponse {
  storeId: string;
  storeName: string;
  providers: FreeNotificationProviderInfo[];
  state: Omit<StoreOfferSettingsState, 'smtp' | 'apiMcp'> & {
    smtp: Omit<SmtpOverrideConfig, 'smtpPass'>;
    apiMcp: Omit<ApiMcpOverrideConfig, 'whatsappAccessToken'>;
  };
  livePromoSummary: {
    activePromosCount: number;
    totalRedemptions: number;
    totalBonusPointsAwarded: number;
    topPromoCode: string;
  };
  kpis: {
    activePromosCount: number;
    enabledTemplatesCount: number;
    freeProvidersCount: number;
    syncedStoresCount: number;
    totalOfferCampaignsSent: number;
  };
  syncedPublishedSlugs: string[];
  previewContext?: {
    customerName: string;
    promoCode: string;
    discountLabel: string;
    bonusPoints: number;
    expiresAt: string;
    storeName: string;
    checkoutUrl: string;
  };
  lastSyncedAt: string;
}

const OFFER_SETTINGS_FILE = path.resolve(process.cwd(), 'data', 'seller-offer-settings.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

function maskSecret(val?: string): string {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  return `${s.slice(0, 3)}••••${s.slice(-3)}`;
}

function buildDefaultOfferTemplates(): OfferMessageTemplateConfig[] {
  const now = new Date().toISOString();
  return [
    {
      eventId: 'flashSale',
      label: 'Festive Flash Sale Drop',
      enabled: true,
      whatsappFormat: 'MEDIA_HEADER',
      whatsappTemplate:
        '🪔 Namaste {{customer_name}}! {{store_name}} Festive Flash Sale is LIVE! Use code *{{promo_code}}* for {{discount_label}} + earn {{bonus_points}} bonus points. Shop now: {{checkout_url}}',
      emailFormat: 'COUPON_CARD',
      emailSubject: '🪔 Flash Sale at {{store_name}}: {{discount_label}} with {{promo_code}}',
      emailBody:
        '<h2>Festive Offer Unlocked for {{customer_name}}!</h2><p>Enjoy <strong>{{discount_label}}</strong> at <strong>{{store_name}}</strong> using code <strong>{{promo_code}}</strong>.</p><p>Plus earn <strong>{{bonus_points}} Bonus Points</strong> on this order!</p><p><a href="{{checkout_url}}">Shop the Sale →</a></p>',
      smsTemplate: '{{store_name}}: Flash Sale LIVE! Code {{promo_code}} for {{discount_label}}. Shop {{checkout_url}}',
      updatedAt: now,
    },
    {
      eventId: 'cartRecovery',
      label: 'Cart Recovery Offer',
      enabled: true,
      whatsappFormat: 'INTERACTIVE_BUTTONS',
      whatsappTemplate:
        '👋 Hi {{customer_name}}, your cart at {{store_name}} is reserved! Complete checkout with {{promo_code}} ({{discount_label}}) before {{expires_at}}: {{checkout_url}}',
      emailFormat: 'HTML_BRANDED',
      emailSubject: 'Special {{discount_label}} waiting in your {{store_name}} cart!',
      emailBody:
        '<h2>Complete Your Order &amp; Save</h2><p>Hi {{customer_name}}, apply <strong>{{promo_code}}</strong> for <strong>{{discount_label}}</strong> before {{expires_at}}.</p><p><a href="{{checkout_url}}">Resume Checkout</a></p>',
      smsTemplate: '{{store_name}}: Save {{discount_label}} on your cart with code {{promo_code}} at {{checkout_url}}',
      updatedAt: now,
    },
    {
      eventId: 'vipPromoDrop',
      label: 'VIP Exclusive Offer',
      enabled: true,
      whatsappFormat: 'INTERACTIVE_BUTTONS',
      whatsappTemplate:
        '👑 VIP Early Access for {{customer_name}} at {{store_name}}! Unlock {{discount_label}} with private code {{promo_code}} + {{bonus_points}} pts: {{checkout_url}}',
      emailFormat: 'COUPON_CARD',
      emailSubject: 'VIP Early Access: {{discount_label}} at {{store_name}}',
      emailBody:
        '<h2>VIP Member Exclusive</h2><p>Thank you for being a top patron of <strong>{{store_name}}</strong>. Use <strong>{{promo_code}}</strong> for <strong>{{discount_label}}</strong>.</p>',
      smsTemplate: '{{store_name}} VIP: Code {{promo_code}} gives {{discount_label}}. Shop {{checkout_url}}',
      updatedAt: now,
    },
    {
      eventId: 'expiringOfferReminder',
      label: 'Expiring Promo Reminder',
      enabled: true,
      whatsappFormat: 'TEXT',
      whatsappTemplate:
        '⏳ Last chance {{customer_name}}! Your {{store_name}} coupon {{promo_code}} ({{discount_label}}) expires at {{expires_at}}. Redeem now: {{checkout_url}}',
      emailFormat: 'HTML_BRANDED',
      emailSubject: '⏳ Hurry! {{promo_code}} expires soon at {{store_name}}',
      emailBody:
        '<h2>Final Hours to Redeem</h2><p>Your code <strong>{{promo_code}}</strong> for <strong>{{discount_label}}</strong> expires at {{expires_at}}.</p>',
      smsTemplate: '{{store_name}}: Code {{promo_code}} expires {{expires_at}}. Redeem {{checkout_url}}',
      updatedAt: now,
    },
    {
      eventId: 'bonusPointsAwarded',
      label: 'Promo Bonus Points Credited',
      enabled: true,
      whatsappFormat: 'TEXT',
      whatsappTemplate:
        '🎁 Congrats {{customer_name}}! You earned {{bonus_points}} Loyalty Points on redeeming {{promo_code}} at {{store_name}}!',
      emailFormat: 'PLAIN_TEXT',
      emailSubject: '🎁 +{{bonus_points}} Bonus Points Credited — {{store_name}}',
      emailBody:
        '<p>Hi {{customer_name}}, you earned <strong>{{bonus_points}} Bonus Points</strong> at <strong>{{store_name}}</strong>!</p>',
      smsTemplate: '{{store_name}}: +{{bonus_points}} bonus points credited for {{promo_code}}!',
      updatedAt: now,
    },
  ];
}

function buildDefaultState(storeId: string): StoreOfferSettingsState {
  return {
    storeId,
    festiveFlashSaleCountdown: true,
    festiveBannerText: '',
    cartRecoveryDiscountPercent: 10,
    autoApplyBogo: false,
    defaultBonusPoints: 50,
    autoRemindExpiringHours: 24,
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
      fromName: storeId,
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
    templates: buildDefaultOfferTemplates(),
    autoSyncPublishedStores: true,
    syncedPublishedSlugs: [],
    stats: {
      totalOfferCampaignsSent: 0,
    },
    updatedAt: new Date().toISOString(),
  };
}

function readAllStates(): Record<string, StoreOfferSettingsState> {
  try {
    if (fs.existsSync(OFFER_SETTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(OFFER_SETTINGS_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function writeAllStates(all: Record<string, StoreOfferSettingsState>) {
  const dir = path.dirname(OFFER_SETTINGS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(OFFER_SETTINGS_FILE, JSON.stringify(all, null, 2), 'utf-8');
}

function getOrCreateState(rawStoreId: string): StoreOfferSettingsState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllStates();
  const existing = all[storeId];
  const def = buildDefaultState(storeId);

  // 1. If local JSON state exists, return it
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

  // 2. Try loading from Supabase tables (bidirectional sync)
  // Note: getOrCreateState is sync; Supabase load is async and handled via
  // saveState background writes and getOfferSettingsHub async path.
  // For sync callers, local default is returned; Supabase hydration happens
  // asynchronously on next async hub fetch.

  // 3. Create default state and persist to both local + Supabase
  all[storeId] = def;
  writeAllStates(all);
  return def;
}

function saveState(state: StoreOfferSettingsState) {
  const all = readAllStates();
  state.updatedAt = new Date().toISOString();
  all[state.storeId] = state;
  writeAllStates(all);
  // Persist to Supabase tables in background (non-blocking, multi-tenant safe)
  void saveOfferStateToSupabase(state).catch(() => {});
}

// =========================================================
// Supabase bidirectional sync for offer_settings tables
// Reads from Supabase tables first, falls back to local JSON.
// Writes to both local JSON and Supabase tables.
// =========================================================

let supabaseOfferReady = false;
let supabaseOfferChecked = false;

async function ensureSupabaseOfferReady(): Promise<boolean> {
  if (supabaseOfferChecked) return supabaseOfferReady;
  supabaseOfferChecked = true;
  supabaseOfferReady = Boolean(isSupabaseConfigured() && supabaseAdmin);
  return supabaseOfferReady;
}

async function loadOfferSettingsFromSupabase(storeId: string): Promise<StoreOfferSettingsState | null> {
  if (!(await ensureSupabaseOfferReady())) return null;
  try {
    const { data, error } = await supabaseAdmin!
      .from('offer_settings')
      .select('*')
      .eq('store_id', storeId)
      .maybeSingle();
    if (error || !data) return null;

    return {
      storeId: data.store_id,
      festiveFlashSaleCountdown: Boolean(data.festive_flash_sale_countdown),
      festiveBannerText: data.festive_banner_text || '',
      cartRecoveryDiscountPercent: Number(data.cart_recovery_discount_percent || 10),
      autoApplyBogo: Boolean(data.auto_apply_bogo),
      defaultBonusPoints: Number(data.default_bonus_points || 50),
      autoRemindExpiringHours: Number(data.auto_remind_expiring_hours || 24),
      channels: data.channels || { whatsapp: true, email: true, sms: true, push: true },
      smtp: data.smtp || {
        activeProviderId: 'gmail_smtp',
        enableSmtpOverride: false,
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587,
        smtpSecure: false,
        smtpUser: '',
        smtpPass: '',
        fromName: storeId,
        fromEmail: '',
        replyToEmail: '',
      },
      apiMcp: data.api_mcp || {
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
      templates: [],
      autoSyncPublishedStores: Boolean(data.auto_sync_published),
      syncedPublishedSlugs: data.synced_published_slugs || [],
      stats: data.stats || { totalOfferCampaignsSent: 0 },
      updatedAt: data.updated_at || new Date().toISOString(),
    };
  } catch { return null; }
}

async function loadOfferTemplatesFromSupabase(storeId: string): Promise<OfferMessageTemplateConfig[]> {
  if (!(await ensureSupabaseOfferReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('offer_templates')
      .select('*')
      .eq('store_id', storeId);
    if (error || !data) return [];
    return data.map((row: any) => ({
      eventId: row.event_id,
      label: row.label || '',
      enabled: Boolean(row.enabled),
      whatsappFormat: (row.whatsapp_format as OfferWhatsAppFormat) || 'TEXT',
      whatsappTemplate: row.whatsapp_template || '',
      emailFormat: (row.email_format as OfferEmailFormat) || 'HTML_BRANDED',
      emailSubject: row.email_subject || '',
      emailBody: row.email_body || '',
      smsTemplate: row.sms_template || '',
      headerImageUrl: row.header_image_url || undefined,
      isCustom: Boolean(row.is_custom),
      updatedAt: row.updated_at || new Date().toISOString(),
    }));
  } catch { return []; }
}

async function saveOfferSettingsToSupabase(storeId: string, state: StoreOfferSettingsState): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseOfferReady())) return;
  try {
    await supabaseAdmin!.from('offer_settings').upsert(
      {
        store_id: storeId,
        festive_flash_sale_countdown: state.festiveFlashSaleCountdown,
        festive_banner_text: state.festiveBannerText,
        cart_recovery_discount_percent: state.cartRecoveryDiscountPercent,
        auto_apply_bogo: state.autoApplyBogo,
        default_bonus_points: state.defaultBonusPoints,
        auto_remind_expiring_hours: state.autoRemindExpiringHours,
        channels: state.channels,
        smtp: state.smtp,
        api_mcp: state.apiMcp,
        auto_sync_published: state.autoSyncPublishedStores,
        synced_published_slugs: state.syncedPublishedSlugs || [],
        stats: state.stats || { totalOfferCampaignsSent: 0 },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'store_id' }
    );
  } catch {}
}

async function saveOfferTemplatesToSupabase(storeId: string, templates: OfferMessageTemplateConfig[]): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseOfferReady())) return;
  try {
    if (templates.length > 0) {
      await supabaseAdmin!.from('offer_templates').upsert(
        templates.map((t) => ({
          store_id: storeId,
          event_id: t.eventId,
          label: t.label || '',
          enabled: Boolean(t.enabled),
          whatsapp_format: t.whatsappFormat,
          whatsapp_template: t.whatsappTemplate || '',
          email_format: t.emailFormat,
          email_subject: t.emailSubject || '',
          email_body: t.emailBody || '',
          sms_template: t.smsTemplate || '',
          header_image_url: t.headerImageUrl || null,
          is_custom: Boolean(t.isCustom),
          updated_at: t.updatedAt || new Date().toISOString(),
        })),
        { onConflict: 'store_id,event_id' }
      );
    }
  } catch {}
}

async function deleteOfferTemplateFromSupabase(storeId: string, eventId: string): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseOfferReady())) return;
  try {
    await supabaseAdmin!.from('offer_templates').delete().eq('store_id', storeId).eq('event_id', eventId);
  } catch {}
}

async function resolveStoreMetaFromSupabase(storeId: string): Promise<{ name: string; phone: string; email: string }> {
  const meta = { name: storeId, phone: '', email: '' };
  if (!process.env.VITEST && isSupabaseConfigured() && supabaseAdmin) {
    try {
      const { data } = await supabaseAdmin
        .from('stores')
        .select('id,slug,name,owner_email,phone')
        .or(`id.eq.${storeId},slug.eq.${storeId}`)
        .limit(1);
      const row = Array.isArray(data) ? data[0] : null;
      if (row) {
        meta.name = String(row.name || row.slug || storeId);
        meta.phone = String(row.phone || '');
        meta.email = String(row.owner_email || '');
        return meta;
      }
    } catch {}
  }
  try {
    const row = await prisma.store.findFirst({
      where: { OR: [{ id: storeId }, { slug: storeId }] },
      select: { id: true, slug: true, name: true, ownerEmail: true },
    });
    if (row) {
      meta.name = String(row.name || storeId);
      meta.email = String(row.ownerEmail || '');
      const st = await prisma.storeSettings
        .findFirst({
          where: { storeId: { in: Array.from(new Set([storeId, row.id, row.slug].filter(Boolean))) } },
          select: { phone: true, email: true },
        })
        .catch(() => null);
      if (st?.phone) meta.phone = String(st.phone);
      if (!meta.email && st?.email) meta.email = String(st.email);
    }
  } catch {}
  return meta;
}

async function resolveSupabaseOfferPreviewAndPromos(storeId: string, storeName: string): Promise<{
  activePromosCount: number;
  totalRedemptions: number;
  topPromoCode: string;
  topDiscountLabel: string;
  topExpiresAt: string;
  latestCustomerName: string;
  cloudPublishedSlugs: string[];
}> {
  const result = {
    activePromosCount: 0,
    totalRedemptions: 0,
    topPromoCode: '',
    topDiscountLabel: '',
    topExpiresAt: '',
    latestCustomerName: '',
    cloudPublishedSlugs: [] as string[],
  };
  if (process.env.VITEST || !isSupabaseConfigured() || !supabaseAdmin) return result;
  const sb = supabaseAdmin;
  await Promise.allSettled([
    (async () => {
      const { data } = await sb.from('offer_promo_codes').select('code,discount_percent,usage_count,expires_at,is_active').eq('is_active', true).order('usage_count', { ascending: false }).limit(20);
      if (Array.isArray(data) && data.length > 0) {
        result.activePromosCount += data.length;
        result.totalRedemptions += data.reduce((s: number, p: any) => s + Number(p.usage_count || 0), 0);
        const top = data[0];
        result.topPromoCode = String(top.code || '');
        result.topDiscountLabel = Number(top.discount_percent || 0) > 0 ? `${top.discount_percent}% OFF` : '';
        result.topExpiresAt = top.expires_at ? new Date(top.expires_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
      }
    })(),
    (async () => {
      if (result.topPromoCode) return;
      const { data } = await sb.from('platform_promo_codes').select('code,discount_type,discount_value,usage_count,expires_at,is_active').eq('is_active', true).limit(20);
      if (Array.isArray(data) && data.length > 0 && !result.topPromoCode) {
        const top = data[0];
        result.activePromosCount = Math.max(result.activePromosCount, data.length);
        result.topPromoCode = String(top.code || '');
        result.topDiscountLabel = top.discount_type === 'percentage' ? `${top.discount_value}% OFF` : `₹${top.discount_value} OFF`;
        result.topExpiresAt = top.expires_at ? new Date(top.expires_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
      }
    })(),
    (async () => {
      const { data } = await sb.from('orders').select('customer_name').eq('store_id', storeId).order('created_at', { ascending: false }).limit(1);
      if (Array.isArray(data) && data[0]?.customer_name) {
        result.latestCustomerName = String(data[0].customer_name);
      }
    })(),
    (async () => {
      const { data } = await sb.from('published_deployments').select('slug,store_id').eq('store_id', storeId).limit(20);
      if (Array.isArray(data)) {
        result.cloudPublishedSlugs = data.map((r: any) => String(r.slug || r.store_id || '')).filter(Boolean);
      }
    })(),
  ]);
  if (!result.latestCustomerName) result.latestCustomerName = `${storeName} Customer`;
  return result;
}

async function loadOfferStateFromSupabase(storeId: string): Promise<StoreOfferSettingsState | null> {
  if (!(await ensureSupabaseOfferReady())) return null;
  const [settings, templates] = await Promise.all([
    loadOfferSettingsFromSupabase(storeId),
    loadOfferTemplatesFromSupabase(storeId),
  ]);
  if (!settings) return null;

  return {
    ...settings,
    templates,
  };
}

async function saveOfferStateToSupabase(state: StoreOfferSettingsState): Promise<void> {
  if (!(await ensureSupabaseOfferReady())) return;
  await Promise.all([
    saveOfferSettingsToSupabase(state.storeId, state),
    saveOfferTemplatesToSupabase(state.storeId, state.templates || []),
  ]);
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

function sanitizeStateForClient(state: StoreOfferSettingsState): OfferSettingsHubResponse['state'] {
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

export function writeOfferSettingsToPublishedDir(storeId: string, outputDir: string): void {
  const state = getOrCreateState(storeId);
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  const publicPayload = {
    storeId: state.storeId,
    festiveFlashSaleCountdown: state.festiveFlashSaleCountdown,
    festiveBannerText: state.festiveBannerText,
    cartRecoveryDiscountPercent: state.cartRecoveryDiscountPercent,
    autoApplyBogo: state.autoApplyBogo,
    defaultBonusPoints: state.defaultBonusPoints,
    autoRemindExpiringHours: state.autoRemindExpiringHours,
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

  fs.writeFileSync(path.join(dataDir, 'offers-settings.json'), JSON.stringify(publicPayload, null, 2), 'utf-8');

  const settingsPath = path.join(dataDir, 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      settingsJson.offer = publicPayload;
      fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
    } catch {
      // ignore
    }
  }
}

async function syncOfferSettingsToSupabaseSilently(state: StoreOfferSettingsState): Promise<void> {
  try {
    const { syncStoreDomainSettingToSupabase } = await import('../storage/supabase-settings-sync');
    await syncStoreDomainSettingToSupabase(state.storeId, 'offers', sanitizeStateForClient(state));
  } catch {}
}

export async function syncOfferSettingsToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const slugs = listPublishedFoldersForStore(storeId);
  for (const slug of slugs) {
    writeOfferSettingsToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
  }
  state.syncedPublishedSlugs = slugs;
  saveState(state);
  syncOfferSettingsToBuilderBlueprintSilently(state);
  void syncOfferSettingsToSupabaseSilently(state);
  return slugs;
}

const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function syncOfferSettingsToBuilderBlueprintSilently(state: StoreOfferSettingsState): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${state.storeId}.json`);
    if (!fs.existsSync(bpPath)) return;
    const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
    bp.offers = {
      festiveFlashSaleCountdown: state.festiveFlashSaleCountdown,
      festiveBannerText: state.festiveBannerText,
      cartRecoveryDiscountPercent: state.cartRecoveryDiscountPercent,
      autoApplyBogo: state.autoApplyBogo,
      defaultBonusPoints: state.defaultBonusPoints,
      updatedAt: state.updatedAt,
    };
    fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
  } catch {}
}

export function getBuyerOfferEvaluation(
  rawStoreId: string,
  input: { subtotalInr?: number; isAbandonedCart?: boolean }
): {
  storeId: string;
  festiveFlashSaleCountdown: boolean;
  festiveBannerText: string;
  autoApplyBogo: boolean;
  cartRecoveryDiscountPercent: number;
  discountInr: number;
  bonusPointsEarned: number;
  finalPayableInr: number;
} {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const subtotal = Math.max(0, Number(input.subtotalInr || 0));
  const discountPct = input.isAbandonedCart ? Math.max(0, Number(state.cartRecoveryDiscountPercent || 0)) : 0;
  const discountInr = Math.round((subtotal * discountPct) / 100);
  const finalPayableInr = Math.max(0, subtotal - discountInr);
  const bonusPointsEarned = state.defaultBonusPoints || 50;

  return {
    storeId: state.storeId,
    festiveFlashSaleCountdown: Boolean(state.festiveFlashSaleCountdown),
    festiveBannerText: state.festiveBannerText || '',
    autoApplyBogo: Boolean(state.autoApplyBogo),
    cartRecoveryDiscountPercent: Number(state.cartRecoveryDiscountPercent || 0),
    discountInr,
    bonusPointsEarned,
    finalPayableInr,
  };
}

export async function getAdminOffersOverview(): Promise<{
  totalStoresConfigured: number;
  stores: Array<{
    storeId: string;
    festiveFlashSaleCountdown: boolean;
    autoApplyBogo: boolean;
    cartRecoveryDiscountPercent: number;
    defaultBonusPoints: number;
    activeTemplatesCount: number;
    syncedStoresCount: number;
    updatedAt: string;
  }>;
}> {
  const all = readAllStates();
  const stores = Object.values(all).map((st) => ({
    storeId: st.storeId,
    festiveFlashSaleCountdown: Boolean(st.festiveFlashSaleCountdown),
    autoApplyBogo: Boolean(st.autoApplyBogo),
    cartRecoveryDiscountPercent: Number(st.cartRecoveryDiscountPercent || 0),
    defaultBonusPoints: Number(st.defaultBonusPoints || 50),
    activeTemplatesCount: (st.templates || []).filter((t) => t.enabled).length,
    syncedStoresCount: (st.syncedPublishedSlugs || []).length,
    updatedAt: st.updatedAt,
  }));
  return { totalStoresConfigured: stores.length, stores };
}

export async function getOfferSettingsHub(rawStoreId: string): Promise<OfferSettingsHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const [storeMeta, sbExtra] = await Promise.all([
    resolveStoreMetaFromSupabase(storeId),
    resolveSupabaseOfferPreviewAndPromos(storeId, storeId),
  ]);
  const storeName = storeMeta.name || storeId;
  const localPublishedSlugs = listPublishedFoldersForStore(storeId);
  const publishedSlugs = Array.from(new Set([...localPublishedSlugs, ...sbExtra.cloudPublishedSlugs]));

  // Always prefer Supabase first when configured (multi-tenant parity across Render + localhost)
  let state = getOrCreateState(storeId);
  if (!process.env.VITEST) {
    const supabaseState = await loadOfferStateFromSupabase(storeId);
    if (supabaseState) {
      const defTemplates = buildDefaultOfferTemplates();
      state = {
        ...state,
        ...supabaseState,
        templates:
          Array.isArray(supabaseState.templates) && supabaseState.templates.length > 0
            ? supabaseState.templates
            : state.templates.length > 0
              ? state.templates
              : defTemplates,
      };
      const allLocal = readAllStates();
      allLocal[storeId] = state;
      writeAllStates(allLocal);
    }
  }

  // Prefill empty seller identity fields from real store metadata (never fake phone/email)
  if (!state.smtp.fromName || state.smtp.fromName === storeId) state.smtp.fromName = storeName;
  if (!state.smtp.fromEmail && storeMeta.email) state.smtp.fromEmail = storeMeta.email;
  if (!state.apiMcp.whatsappPhoneNumber && storeMeta.phone) state.apiMcp.whatsappPhoneNumber = storeMeta.phone;

  const safeState = sanitizeStateForClient(state);

  let activePromosCount = sbExtra.activePromosCount;
  let totalRedemptions = sbExtra.totalRedemptions;
  let totalBonusPointsAwarded = 0;
  let topPromoCode = sbExtra.topPromoCode;
  let topDiscountLabel = sbExtra.topDiscountLabel;
  let topExpiresAt = sbExtra.topExpiresAt;
  try {
    const promoHub = await getStorePromoDashboard(storeId);
    if (promoHub.kpis.activePromosCount > activePromosCount) activePromosCount = promoHub.kpis.activePromosCount;
    if (promoHub.kpis.totalRedemptions > totalRedemptions) totalRedemptions = promoHub.kpis.totalRedemptions;
    totalBonusPointsAwarded = promoHub.kpis.totalBonusPointsAwarded;
    if (!topPromoCode && promoHub.promos[0]?.code) {
      topPromoCode = promoHub.promos[0].code;
      const p0: any = promoHub.promos[0];
      topDiscountLabel = p0.discountType === 'percentage' ? `${p0.discountValue}% OFF` : p0.discountValue ? `₹${p0.discountValue} OFF` : '';
      topExpiresAt = p0.expiresAt ? new Date(p0.expiresAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
    }
  } catch {
    // ignore
  }

  const checkoutSlug = publishedSlugs[0] || storeId;
  const previewCode = topPromoCode || 'NO-ACTIVE-PROMO';
  const previewContext = {
    customerName: sbExtra.latestCustomerName || `${storeName} Customer`,
    promoCode: previewCode,
    discountLabel: topDiscountLabel || (state.cartRecoveryDiscountPercent > 0 ? `${state.cartRecoveryDiscountPercent}% OFF` : '0% OFF'),
    bonusPoints: Number(state.defaultBonusPoints || 0),
    expiresAt: topExpiresAt || 'Active Store Offer',
    storeName,
    checkoutUrl: resolvePublishedStoreUrl(checkoutSlug, {
      page: topPromoCode ? `shop.html?promo=${encodeURIComponent(topPromoCode)}` : 'shop.html',
    }),
  };

  return {
    storeId,
    storeName,
    providers: FREE_NOTIFICATION_PROVIDERS,
    state: {
      ...safeState,
      syncedPublishedSlugs: publishedSlugs.length > 0 ? publishedSlugs : state.syncedPublishedSlugs,
    },
    livePromoSummary: {
      activePromosCount,
      totalRedemptions,
      totalBonusPointsAwarded,
      topPromoCode: topPromoCode || 'None',
    },
    kpis: {
      activePromosCount,
      enabledTemplatesCount: state.templates.filter((t) => t.enabled).length,
      freeProvidersCount: FREE_NOTIFICATION_PROVIDERS.filter((p) => p.is100PercentFree).length,
      syncedStoresCount: publishedSlugs.length,
      totalOfferCampaignsSent: state.stats.totalOfferCampaignsSent || 0,
    },
    syncedPublishedSlugs: publishedSlugs,
    previewContext,
    lastSyncedAt: state.updatedAt,
  };
}

export async function updateOfferSettingsConfiguration(
  rawStoreId: string,
  patch: {
    festiveFlashSaleCountdown?: boolean;
    festiveBannerText?: string;
    cartRecoveryDiscountPercent?: number;
    autoApplyBogo?: boolean;
    defaultBonusPoints?: number;
    autoRemindExpiringHours?: number;
    channels?: Partial<StoreOfferSettingsState['channels']>;
    smtp?: Partial<SmtpOverrideConfig>;
    apiMcp?: Partial<ApiMcpOverrideConfig>;
    autoSyncPublishedStores?: boolean;
  }
): Promise<{ syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);

  if (typeof patch.festiveFlashSaleCountdown === 'boolean') {
    state.festiveFlashSaleCountdown = patch.festiveFlashSaleCountdown;
  }
  if (patch.festiveBannerText !== undefined) {
    state.festiveBannerText = String(patch.festiveBannerText);
  }
  if (patch.cartRecoveryDiscountPercent !== undefined) {
    state.cartRecoveryDiscountPercent = Math.max(0, Math.min(90, Number(patch.cartRecoveryDiscountPercent) || 0));
  }
  if (typeof patch.autoApplyBogo === 'boolean') {
    state.autoApplyBogo = patch.autoApplyBogo;
  }
  if (patch.defaultBonusPoints !== undefined) {
    state.defaultBonusPoints = Math.max(0, Number(patch.defaultBonusPoints) || 0);
  }
  if (patch.autoRemindExpiringHours !== undefined) {
    state.autoRemindExpiringHours = Math.max(1, Number(patch.autoRemindExpiringHours) || 24);
  }
  if (patch.channels) {
    state.channels = { ...state.channels, ...patch.channels };
  }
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
      dltSenderHeader: String(patch.apiMcp.dltSenderHeader || state.apiMcp.dltSenderHeader || 'SLRHUB')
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
  await saveOfferStateToSupabase(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncOfferSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { syncedSlugs };
}

export async function saveOfferTemplate(
  rawStoreId: string,
  templatePatch: Partial<OfferMessageTemplateConfig> & { eventId: string }
): Promise<{ template: OfferMessageTemplateConfig; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const eventId = String(templatePatch.eventId || '').trim();
  if (!eventId) throw new Error('Offer template eventId is required.');

  const now = new Date().toISOString();
  const idx = state.templates.findIndex((t) => t.eventId === eventId);
  let updated: OfferMessageTemplateConfig;

  if (idx >= 0) {
    updated = { ...state.templates[idx], ...templatePatch, eventId, updatedAt: now };
    state.templates[idx] = updated;
  } else {
    updated = {
      eventId,
      label: templatePatch.label || eventId,
      enabled: templatePatch.enabled !== false,
      whatsappFormat: templatePatch.whatsappFormat || 'TEXT',
      whatsappTemplate: templatePatch.whatsappTemplate || 'Hi {{customer_name}}, use {{promo_code}} at {{store_name}}!',
      emailFormat: templatePatch.emailFormat || 'HTML_BRANDED',
      emailSubject: templatePatch.emailSubject || 'Special offer from {{store_name}}',
      emailBody: templatePatch.emailBody || '<p>Use {{promo_code}} for {{discount_label}}!</p>',
      smsTemplate: templatePatch.smsTemplate || '{{store_name}}: Use {{promo_code}} for {{discount_label}}.',
      headerImageUrl: templatePatch.headerImageUrl || '',
      isCustom: templatePatch.isCustom !== false,
      updatedAt: now,
    };
    state.templates.push(updated);
  }

  saveState(state);
  await saveOfferStateToSupabase(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncOfferSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { template: updated, syncedSlugs };
}

export async function deleteOfferTemplate(
  rawStoreId: string,
  eventId: string
): Promise<{ deleted: boolean; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const before = state.templates.length;
  state.templates = state.templates.filter((t) => t.eventId !== eventId || !t.isCustom);
  const deleted = state.templates.length < before;
  saveState(state);
  if (deleted) await deleteOfferTemplateFromSupabase(storeId, eventId);
  await saveOfferStateToSupabase(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncOfferSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;
  return { deleted, syncedSlugs };
}

export async function resetOfferTemplates(
  rawStoreId: string
): Promise<{ templates: OfferMessageTemplateConfig[]; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  state.templates = buildDefaultOfferTemplates();
  saveState(state);
  await saveOfferStateToSupabase(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncOfferSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;
  return { templates: state.templates, syncedSlugs };
}

export async function sendTestOfferDispatch(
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
  const tpl = state.templates.find((t) => t.eventId === (params.eventId || 'flashSale')) || state.templates[0];

  const sbExtra = await resolveSupabaseOfferPreviewAndPromos(storeId, storeName);
  const sampleVars: Record<string, string> = {
    customer_name: sbExtra.latestCustomerName || `${storeName} Customer`,
    promo_code: sbExtra.topPromoCode || 'OFFER',
    discount_label: sbExtra.topDiscountLabel || `${state.cartRecoveryDiscountPercent || 10}% OFF`,
    bonus_points: String(state.defaultBonusPoints || 0),
    expires_at: sbExtra.topExpiresAt || 'Active Store Offer',
    store_name: storeName,
    checkout_url: resolvePublishedStoreUrl(storeId, {
      page: sbExtra.topPromoCode ? `shop.html?promo=${encodeURIComponent(sbExtra.topPromoCode)}` : 'shop.html',
    }),
  };

  if (params.channel === 'email') {
    const subject = renderNotificationTemplatePreview(tpl.emailSubject, sampleVars);
    const bodyHtml = renderNotificationTemplatePreview(tpl.emailBody, sampleVars);
    const to = (params.recipient || state.smtp.fromEmail || state.smtp.smtpUser || 'offer-test@ethereal.email').trim();

    let provider = 'ethereal_free';
    let previewUrl: string | undefined;
    let messageId = `offer_msg_${Date.now()}`;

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

    state.stats.totalOfferCampaignsSent = (state.stats.totalOfferCampaignsSent || 0) + 1;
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

  state.stats.totalOfferCampaignsSent = (state.stats.totalOfferCampaignsSent || 0) + 1;
  state.stats.lastTestedAt = new Date().toISOString();
  state.stats.lastTestChannel = params.channel;
  state.stats.lastTestProvider =
    params.channel === 'whatsapp'
      ? state.apiMcp.whatsappProviderId
      : params.channel === 'push'
        ? 'ntfy_free'
        : state.apiMcp.dltSenderHeader;
  saveState(state);

  return {
    success: true,
    channel: params.channel,
    provider: state.stats.lastTestProvider || params.channel,
    renderedBody,
    messageId: `offer_${Date.now().toString(36)}`,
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

export function buildOfferSettingsCsv(hub: OfferSettingsHubResponse): string {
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

export function buildOfferSettingsXlsxBuffer(hub: OfferSettingsHubResponse): Buffer {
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
  <sheets><sheet name="OfferSettings" sheetId="1" r:id="rId1"/></sheets>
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

export function buildOfferSettingsPdfBuffer(hub: OfferSettingsHubResponse): Buffer {
  const s = hub.state;
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB OFFER CAMPAIGN, FREE SMTP & MCP TEMPLATES REPORT', bold: true, size: 11 },
    {
      text: `Store: ${hub.storeName} (${hub.storeId})   |   Generated: ${hub.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: `Active Promos: ${hub.kpis.activePromosCount}   |   Cart Recovery: ${s.cartRecoveryDiscountPercent}%   |   BOGO: ${s.autoApplyBogo ? 'ON' : 'OFF'}`, size: 9 },
    { text: `SMTP: ${s.smtp.activeProviderId} (${s.smtp.smtpHost}:${s.smtp.smtpPort})   |   WA: ${s.apiMcp.whatsappProviderId}`, size: 9 },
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
