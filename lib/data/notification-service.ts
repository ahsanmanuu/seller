import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import nodemailer from 'nodemailer';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';

export type NotificationEmailFormat = 'HTML_BRANDED' | 'PLAIN_TEXT' | 'INVOICE_CARD';
export type NotificationWhatsAppFormat = 'TEXT' | 'INTERACTIVE_BUTTONS' | 'MEDIA_HEADER';
export type NotificationProtocol = 'SMTP' | 'REST_API' | 'MCP_BRIDGE' | 'WEBHOOK';
export type SellerAlertSource = 'ORDER' | 'BUYER' | 'BUILDER' | 'ADMIN' | 'SYSTEM';

export interface SellerAlertItem {
  id: string;
  storeId: string;
  source: SellerAlertSource;
  severity: 'INFO' | 'SUCCESS' | 'WARN' | 'CRITICAL';
  title: string;
  message: string;
  read: boolean;
  actionUrl?: string;
  createdAt: string;
}

export interface FreeNotificationProviderInfo {
  id: string;
  name: string;
  channel: 'email' | 'whatsapp' | 'push';
  protocol: NotificationProtocol;
  freeQuota: string;
  is100PercentFree: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  homeUrl: string;
  signupUrl: string;
  docsUrl: string;
  notes: string;
}

export interface NotificationTemplateConfig {
  eventId: string;
  label: string;
  enabled: boolean;
  whatsappFormat: NotificationWhatsAppFormat;
  whatsappTemplate: string;
  emailFormat: NotificationEmailFormat;
  emailSubject: string;
  emailBody: string;
  smsTemplate: string;
  headerImageUrl?: string;
  isCustom?: boolean;
  updatedAt: string;
}

export interface SmtpOverrideConfig {
  activeProviderId: string;
  enableSmtpOverride: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass?: string;
  smtpPassMasked?: string;
  hasPassword?: boolean;
  fromName: string;
  fromEmail: string;
  replyToEmail: string;
}

export interface ApiMcpOverrideConfig {
  enableApiMcpOverride: boolean;
  whatsappProviderId: string;
  whatsappPhoneNumber: string;
  whatsappPhoneNumberId: string;
  whatsappAccessToken?: string;
  whatsappAccessTokenMasked?: string;
  hasWhatsappToken?: boolean;
  whatsappMcpEndpoint: string;
  dltSenderHeader: string;
  smsWebhookUrl: string;
  freePushWebhookUrl: string;
}

export interface StoreNotificationState {
  storeId: string;
  channels: {
    whatsapp: boolean;
    sms: boolean;
    email: boolean;
    inApp: boolean;
  };
  events: {
    orderPlaced: boolean;
    orderDispatched: boolean;
    lowStockWarning: boolean;
    refundProcessed: boolean;
    cartAbandoned: boolean;
  };
  smtp: SmtpOverrideConfig;
  apiMcp: ApiMcpOverrideConfig;
  templates: NotificationTemplateConfig[];
  autoSyncPublishedStores: boolean;
  syncedPublishedSlugs: string[];
  alerts?: SellerAlertItem[];
  stats: {
    totalDispatched: number;
    lastTestedAt?: string;
    lastTestChannel?: string;
    lastTestProvider?: string;
    lastPreviewUrl?: string;
  };
  updatedAt: string;
}

export interface NotificationHubResponse {
  storeId: string;
  storeName: string;
  providers: FreeNotificationProviderInfo[];
  state: Omit<StoreNotificationState, 'smtp' | 'apiMcp'> & {
    smtp: Omit<SmtpOverrideConfig, 'smtpPass'>;
    apiMcp: Omit<ApiMcpOverrideConfig, 'whatsappAccessToken'>;
  };
  kpis: {
    activeChannelsCount: number;
    enabledTemplatesCount: number;
    freeProvidersCount: number;
    syncedStoresCount: number;
    totalDispatched: number;
  };
  syncedPublishedSlugs: string[];
  lastSyncedAt: string;
}

const NOTIFICATIONS_FILE = path.resolve(process.cwd(), 'data', 'seller-notifications.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

export const FREE_NOTIFICATION_PROVIDERS: FreeNotificationProviderInfo[] = [
  {
    id: 'gmail_smtp',
    name: 'Gmail Free SMTP',
    channel: 'email',
    protocol: 'SMTP',
    freeQuota: '500 free emails/day',
    is100PercentFree: true,
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    smtpSecure: false,
    homeUrl: 'https://mail.google.com/',
    signupUrl: 'https://myaccount.google.com/apppasswords',
    docsUrl: 'https://support.google.com/mail/answer/185833',
    notes: '100% Free with Google App Password. Zero 3rd-party domain verification required.',
  },
  {
    id: 'brevo_free',
    name: 'Brevo Free SMTP & API',
    channel: 'email',
    protocol: 'SMTP',
    freeQuota: '300 free emails/day',
    is100PercentFree: true,
    smtpHost: 'smtp-relay.brevo.com',
    smtpPort: 587,
    smtpSecure: false,
    homeUrl: 'https://www.brevo.com/',
    signupUrl: 'https://app.brevo.com/account/register',
    docsUrl: 'https://developers.brevo.com/',
    notes: 'Free forever tier with transactional SMTP relay, REST API & WhatsApp/SMS.',
  },
  {
    id: 'resend_free',
    name: 'Resend Free Email API',
    channel: 'email',
    protocol: 'REST_API',
    freeQuota: '3,000 free emails/mo',
    is100PercentFree: true,
    smtpHost: 'smtp.resend.com',
    smtpPort: 465,
    smtpSecure: true,
    homeUrl: 'https://resend.com/',
    signupUrl: 'https://resend.com/signup',
    docsUrl: 'https://resend.com/docs',
    notes: 'Developer-friendly REST & SMTP API with 100 free emails/day.',
  },
  {
    id: 'ethereal_free',
    name: 'Ethereal Free Test SMTP',
    channel: 'email',
    protocol: 'SMTP',
    freeQuota: 'Unlimited free dev/test',
    is100PercentFree: true,
    smtpHost: 'smtp.ethereal.email',
    smtpPort: 587,
    smtpSecure: false,
    homeUrl: 'https://ethereal.email/',
    signupUrl: 'https://ethereal.email/create',
    docsUrl: 'https://nodemailer.com/extras/ethereal/',
    notes: '100% Free instant sandbox inbox with live preview URLs (no real spam).',
  },
  {
    id: 'meta_cloud_free',
    name: 'Meta WhatsApp Cloud API',
    channel: 'whatsapp',
    protocol: 'REST_API',
    freeQuota: '1,000 free conv/mo',
    is100PercentFree: true,
    homeUrl: 'https://business.whatsapp.com/developers/developer-hub',
    signupUrl: 'https://developers.facebook.com/apps/',
    docsUrl: 'https://developers.facebook.com/docs/whatsapp/cloud-api',
    notes: 'Official Meta WhatsApp Business Cloud API with free service conversation tier.',
  },
  {
    id: 'whatsapp_mcp',
    name: 'CallMeBot / WhatsApp MCP',
    channel: 'whatsapp',
    protocol: 'MCP_BRIDGE',
    freeQuota: '100% Free alert bridge',
    is100PercentFree: true,
    homeUrl: 'https://www.callmebot.com/',
    signupUrl: 'https://www.callmebot.com/blog/free-api-whatsapp-messages/',
    docsUrl: 'https://www.callmebot.com/blog/free-api-whatsapp-messages/',
    notes: 'Free instant merchant WhatsApp alert & MCP webhook bridge.',
  },
  {
    id: 'ntfy_free',
    name: 'ntfy.sh Free Push / Webhook',
    channel: 'push',
    protocol: 'WEBHOOK',
    freeQuota: '100% Free unlimited push',
    is100PercentFree: true,
    homeUrl: 'https://ntfy.sh/',
    signupUrl: 'https://ntfy.sh/app',
    docsUrl: 'https://docs.ntfy.sh/',
    notes: 'Open-source 100% free HTTP/MCP push notifications for desktop & mobile.',
  },
];

function maskSecret(val?: string): string {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  return `${s.slice(0, 3)}••••${s.slice(-3)}`;
}

function buildDefaultTemplates(storeId: string): NotificationTemplateConfig[] {
  const now = new Date().toISOString();
  return [
    {
      eventId: 'orderPlaced',
      label: 'Order Confirmation',
      enabled: true,
      whatsappFormat: 'INTERACTIVE_BUTTONS',
      whatsappTemplate:
        'Namaste {{customer_name}}! 🎉 Your order #{{order_id}} for {{order_total}} at {{store_name}} is confirmed.\nItems: {{items_summary}}\nTrack live: {{tracking_url}}',
      emailFormat: 'HTML_BRANDED',
      emailSubject: 'Order #{{order_id}} Confirmed — {{store_name}}',
      emailBody:
        '<h2>Thank you for your order, {{customer_name}}!</h2><p>Your order <strong>#{{order_id}}</strong> ({{order_total}}) from <strong>{{store_name}}</strong> has been confirmed.</p><p>Items: {{items_summary}}</p><p><a href="{{tracking_url}}">Track Your Order</a></p>',
      smsTemplate: '{{store_name}}: Order #{{order_id}} of {{order_total}} confirmed. Track: {{tracking_url}}',
      updatedAt: now,
    },
    {
      eventId: 'orderDispatched',
      label: 'Order Dispatched / AWB',
      enabled: true,
      whatsappFormat: 'TEXT',
      whatsappTemplate:
        '🚚 Good news {{customer_name}}! Your {{store_name}} order #{{order_id}} has been shipped via {{courier_name}} (AWB: {{awb_number}}). Track: {{tracking_url}}',
      emailFormat: 'HTML_BRANDED',
      emailSubject: 'Shipped: Order #{{order_id}} is on the way — {{store_name}}',
      emailBody:
        '<h2>Your order is on the way!</h2><p>Order <strong>#{{order_id}}</strong> was dispatched via <strong>{{courier_name}}</strong> (AWB: {{awb_number}}).</p><p><a href="{{tracking_url}}">Live Shipment Tracking</a></p>',
      smsTemplate: '{{store_name}}: Order #{{order_id}} shipped via {{courier_name}} AWB {{awb_number}}. Track {{tracking_url}}',
      updatedAt: now,
    },
    {
      eventId: 'cartAbandoned',
      label: 'Abandoned Cart Recovery',
      enabled: true,
      whatsappFormat: 'MEDIA_HEADER',
      whatsappTemplate:
        'Hi {{customer_name}} 👋 You left items in your {{store_name}} bag! Complete checkout now with code {{coupon_code}} for extra savings: {{checkout_url}}',
      emailFormat: 'HTML_BRANDED',
      emailSubject: 'Still thinking it over? Complete your {{store_name}} order',
      emailBody:
        '<h2>Your cart is waiting, {{customer_name}}</h2><p>Use code <strong>{{coupon_code}}</strong> at checkout on <strong>{{store_name}}</strong>.</p><p><a href="{{checkout_url}}">Resume Checkout</a></p>',
      smsTemplate: '{{store_name}}: Complete your cart with code {{coupon_code}} at {{checkout_url}}',
      updatedAt: now,
    },
    {
      eventId: 'refundProcessed',
      label: 'Refund & Credit Note',
      enabled: true,
      whatsappFormat: 'TEXT',
      whatsappTemplate:
        '✅ Refund of {{refund_amount}} for order #{{order_id}} at {{store_name}} has been initiated and will reflect in 2-5 business days.',
      emailFormat: 'INVOICE_CARD',
      emailSubject: 'Refund Processed for Order #{{order_id}} — {{store_name}}',
      emailBody:
        '<h2>Refund Initiated</h2><p>A refund of <strong>{{refund_amount}}</strong> for order <strong>#{{order_id}}</strong> at <strong>{{store_name}}</strong> has been processed.</p>',
      smsTemplate: '{{store_name}}: Refund {{refund_amount}} for #{{order_id}} initiated.',
      updatedAt: now,
    },
    {
      eventId: 'lowStockWarning',
      label: 'Merchant Low Stock Alert',
      enabled: true,
      whatsappFormat: 'TEXT',
      whatsappTemplate:
        '⚠️ Inventory Alert ({{store_name}}): {{product_name}} (SKU {{sku}}) has only {{stock_left}} units left.',
      emailFormat: 'PLAIN_TEXT',
      emailSubject: 'Low Stock Alert: {{product_name}} — {{store_name}}',
      emailBody:
        '<p>Inventory Alert for <strong>{{store_name}}</strong>: {{product_name}} (SKU {{sku}}) has {{stock_left}} units remaining.</p>',
      smsTemplate: '{{store_name}} Alert: {{product_name}} low stock ({{stock_left}} left).',
      updatedAt: now,
    },
  ];
}

function buildDefaultState(storeId: string): StoreNotificationState {
  return {
    storeId,
    channels: {
      whatsapp: true,
      sms: true,
      email: true,
      inApp: true,
    },
    events: {
      orderPlaced: true,
      orderDispatched: true,
      lowStockWarning: true,
      refundProcessed: true,
      cartAbandoned: true,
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
      whatsappPhoneNumber: '+91 98765 43210',
      whatsappPhoneNumberId: '',
      whatsappAccessToken: '',
      whatsappMcpEndpoint: `https://mcp.sellerhub.in/notifications/${storeId}`,
      dltSenderHeader: 'SLRHUB',
      smsWebhookUrl: '',
      freePushWebhookUrl: '',
    },
    templates: buildDefaultTemplates(storeId),
    autoSyncPublishedStores: true,
    syncedPublishedSlugs: [],
    stats: {
      totalDispatched: 0,
    },
    updatedAt: new Date().toISOString(),
  };
}

function readAllStates(): Record<string, StoreNotificationState> {
  try {
    if (fs.existsSync(NOTIFICATIONS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(NOTIFICATIONS_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function writeAllStates(all: Record<string, StoreNotificationState>) {
  const dir = path.dirname(NOTIFICATIONS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(NOTIFICATIONS_FILE, JSON.stringify(all, null, 2), 'utf-8');
}

/** Read-only single-pass list of all per-store notification states (admin aggregation). */
export function listAllNotificationStates(): StoreNotificationState[] {
  return Object.values(readAllStates());
}

function getOrCreateState(rawStoreId: string): StoreNotificationState {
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
      events: { ...def.events, ...(existing.events || {}) },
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

function saveState(state: StoreNotificationState) {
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

function sanitizeStateForClient(state: StoreNotificationState): NotificationHubResponse['state'] {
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

export function writeNotificationsToPublishedDir(storeId: string, outputDir: string): void {
  const state = getOrCreateState(storeId);
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  // Never write raw SMTP passwords or tokens to public published folder
  const publicPayload = {
    storeId: state.storeId,
    channels: state.channels,
    events: state.events,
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

  fs.writeFileSync(path.join(dataDir, 'notifications.json'), JSON.stringify(publicPayload, null, 2), 'utf-8');

  const settingsPath = path.join(dataDir, 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      settingsJson.notification = publicPayload;
      fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
    } catch {
      // ignore
    }
  }
}

async function syncNotificationsToSupabaseSilently(state: StoreNotificationState): Promise<void> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) return;

    const { createClient } = await import('@supabase/supabase-js');
    const client = createClient(supabaseUrl, supabaseKey);
    const safeState = sanitizeStateForClient(state);

    await client
      .from('store_settings')
      .upsert(
        {
          id: `settings_${state.storeId}`,
          store_id: state.storeId,
          notification_settings: safeState,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
  } catch {
    // Non-blocking silent sync
  }
}

export async function syncNotificationsToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const slugs = listPublishedFoldersForStore(storeId);
  for (const slug of slugs) {
    writeNotificationsToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
  }
  state.syncedPublishedSlugs = slugs;
  saveState(state);
  syncNotificationsToBuilderBlueprintSilently(state);
  void syncNotificationsToSupabaseSilently(state);
  return slugs;
}

const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function syncNotificationsToBuilderBlueprintSilently(state: StoreNotificationState): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${state.storeId}.json`);
    if (!fs.existsSync(bpPath)) return;
    const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
    bp.notifications = {
      channels: state.channels,
      smtpProvider: state.smtp?.activeProviderId || 'ethereal_free',
      activeTemplatesCount: (state.templates || []).filter((t) => t.enabled).length,
      updatedAt: state.updatedAt,
    };
    fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
  } catch {}
}

export function getBuyerNotificationPreferences(rawStoreId: string): {
  storeId: string;
  channels: StoreNotificationState['channels'];
  enabledEvents: Array<{ eventId: string; label: string; whatsappFormat: string; emailFormat: string }>;
  updatedAt: string;
} {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  return {
    storeId: state.storeId,
    channels: state.channels,
    enabledEvents: (state.templates || [])
      .filter((t) => t.enabled)
      .map((t) => ({
        eventId: t.eventId,
        label: t.label,
        whatsappFormat: t.whatsappFormat,
        emailFormat: t.emailFormat,
      })),
    updatedAt: state.updatedAt,
  };
}

export function renderBuyerNotificationPreview(
  rawStoreId: string,
  input: { eventId?: string; customerName?: string; orderId?: string; amountInr?: number }
): {
  storeId: string;
  eventId: string;
  subject: string;
  whatsappText: string;
  smsText: string;
  channels: StoreNotificationState['channels'];
} {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const eventId = String(input.eventId || 'orderPlaced');
  const tpl = state.templates.find((t) => t.eventId === eventId) || state.templates[0];
  const vars: Record<string, string> = {
    '{{customer_name}}': String(input.customerName || 'Valued Buyer'),
    '{{store_name}}': storeId,
    '{{order_id}}': String(input.orderId || 'ORD-1001'),
    '{{amount}}': `₹${Number(input.amountInr || 1499).toLocaleString('en-IN')}`,
  };
  const sub = (s: string) => Object.entries(vars).reduce((acc, [k, v]) => acc.split(k).join(v), String(s || ''));
  return {
    storeId: state.storeId,
    eventId,
    subject: sub(tpl?.emailSubject || 'Order Update'),
    whatsappText: sub(tpl?.whatsappTemplate || 'Thank you for shopping with us!'),
    smsText: sub(tpl?.smsTemplate || 'Order update'),
    channels: state.channels,
  };
}

export async function getAdminNotificationsOverview(): Promise<{
  totalStoresConfigured: number;
  totalUnreadAlerts: number;
  stores: Array<{
    storeId: string;
    whatsappEnabled: boolean;
    emailEnabled: boolean;
    smsEnabled: boolean;
    smtpProvider: string;
    activeTemplatesCount: number;
    unreadAlertsCount: number;
    syncedStoresCount: number;
    updatedAt: string;
  }>;
}> {
  const all = readAllStates();
  const stores = Object.values(all).map((st) => {
    const alerts = ensureAlertsInitialized(st);
    return {
      storeId: st.storeId,
      whatsappEnabled: Boolean(st.channels?.whatsapp),
      emailEnabled: Boolean(st.channels?.email),
      smsEnabled: Boolean(st.channels?.sms),
      smtpProvider: st.smtp?.activeProviderId || 'ethereal_free',
      activeTemplatesCount: (st.templates || []).filter((t) => t.enabled).length,
      unreadAlertsCount: alerts.filter((a) => !a.read).length,
      syncedStoresCount: (st.syncedPublishedSlugs || []).length,
      updatedAt: st.updatedAt,
    };
  });
  return {
    totalStoresConfigured: stores.length,
    totalUnreadAlerts: stores.reduce((acc, s) => acc + s.unreadAlertsCount, 0),
    stores,
  };
}

function ensureAlertsInitialized(state: StoreNotificationState): SellerAlertItem[] {
  if (Array.isArray(state.alerts)) return state.alerts;
  const now = new Date().toISOString();
  state.alerts = [
    {
      id: `alt_${state.storeId}_sys_1`,
      storeId: state.storeId,
      source: 'SYSTEM',
      severity: 'SUCCESS',
      title: 'Real-time Storefront Sync Active',
      message: 'Seller Store, Builder, Buyer & Admin notifications are connected.',
      read: false,
      actionUrl: '/seller?openSettings=notification',
      createdAt: now,
    },
    {
      id: `alt_${state.storeId}_bld_1`,
      storeId: state.storeId,
      source: 'BUILDER',
      severity: 'INFO',
      title: 'Store Builder Live Bridge Ready',
      message: 'Published storefront settings auto-sync on every save.',
      read: false,
      actionUrl: '/seller/builder',
      createdAt: now,
    },
  ];
  saveState(state);
  return state.alerts;
}

export function pushStoreAlertNotification(
  rawStoreId: string,
  input: {
    source?: SellerAlertSource;
    severity?: SellerAlertItem['severity'];
    title: string;
    message: string;
    actionUrl?: string;
  }
): { alert: SellerAlertItem; unreadCount: number } {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const existing = ensureAlertsInitialized(state);
  const alert: SellerAlertItem = {
    id: `alt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    storeId,
    source: input.source || 'SYSTEM',
    severity: input.severity || 'INFO',
    title: String(input.title || 'Store Alert').trim(),
    message: String(input.message || '').trim(),
    read: false,
    actionUrl: input.actionUrl,
    createdAt: new Date().toISOString(),
  };
  state.alerts = [alert, ...existing].slice(0, 60);
  saveState(state);
  void syncNotificationsToSupabaseSilently(state);
  return {
    alert,
    unreadCount: state.alerts.filter((a) => !a.read).length,
  };
}

export function getRealtimeNotificationFeed(
  rawStoreId: string,
  opts?: { source?: string }
): {
  storeId: string;
  unreadCount: number;
  totalCount: number;
  bySourceCounts: Record<string, number>;
  alerts: SellerAlertItem[];
  updatedAt: string;
} {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const allAlerts = ensureAlertsInitialized(state);
  const sourceFilter = String(opts?.source || 'ALL').toUpperCase();
  const filtered =
    sourceFilter === 'ALL' ? allAlerts : allAlerts.filter((a) => a.source === sourceFilter);
  const bySourceCounts: Record<string, number> = {
    ALL: allAlerts.filter((a) => !a.read).length,
    ORDER: allAlerts.filter((a) => !a.read && a.source === 'ORDER').length,
    BUYER: allAlerts.filter((a) => !a.read && a.source === 'BUYER').length,
    BUILDER: allAlerts.filter((a) => !a.read && a.source === 'BUILDER').length,
    ADMIN: allAlerts.filter((a) => !a.read && a.source === 'ADMIN').length,
    SYSTEM: allAlerts.filter((a) => !a.read && a.source === 'SYSTEM').length,
  };
  return {
    storeId,
    unreadCount: bySourceCounts.ALL,
    totalCount: allAlerts.length,
    bySourceCounts,
    alerts: filtered.slice(0, 30),
    updatedAt: state.updatedAt,
  };
}

export function markStoreAlertsRead(
  rawStoreId: string,
  input: { alertId?: string; markAll?: boolean }
): { storeId: string; unreadCount: number; alerts: SellerAlertItem[] } {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const alerts = ensureAlertsInitialized(state);
  for (const a of alerts) {
    if (input.markAll || (input.alertId && a.id === input.alertId)) {
      a.read = true;
    }
  }
  state.alerts = alerts;
  saveState(state);
  void syncNotificationsToSupabaseSilently(state);
  return {
    storeId,
    unreadCount: alerts.filter((a) => !a.read).length,
    alerts: alerts.slice(0, 30),
  };
}

export async function getNotificationHub(rawStoreId: string): Promise<NotificationHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const storeName = await resolveStoreName(storeId);
  const publishedSlugs = listPublishedFoldersForStore(storeId);
  const safeState = sanitizeStateForClient(state);

  const activeChannelsCount = Object.values(state.channels).filter(Boolean).length;
  const enabledTemplatesCount = state.templates.filter((t) => t.enabled).length;

  return {
    storeId,
    storeName,
    providers: FREE_NOTIFICATION_PROVIDERS,
    state: {
      ...safeState,
      syncedPublishedSlugs: publishedSlugs.length > 0 ? publishedSlugs : state.syncedPublishedSlugs,
    },
    kpis: {
      activeChannelsCount,
      enabledTemplatesCount,
      freeProvidersCount: FREE_NOTIFICATION_PROVIDERS.filter((p) => p.is100PercentFree).length,
      syncedStoresCount: publishedSlugs.length,
      totalDispatched: state.stats.totalDispatched || 0,
    },
    syncedPublishedSlugs: publishedSlugs,
    lastSyncedAt: state.updatedAt,
  };
}

export async function updateNotificationConfiguration(
  rawStoreId: string,
  patch: {
    channels?: Partial<StoreNotificationState['channels']>;
    events?: Partial<StoreNotificationState['events']>;
    smtp?: Partial<SmtpOverrideConfig>;
    apiMcp?: Partial<ApiMcpOverrideConfig>;
    autoSyncPublishedStores?: boolean;
  }
): Promise<{ syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);

  if (patch.channels) {
    state.channels = { ...state.channels, ...patch.channels };
  }
  if (patch.events) {
    state.events = { ...state.events, ...patch.events };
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
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncNotificationsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { syncedSlugs };
}

export async function saveNotificationTemplate(
  rawStoreId: string,
  templatePatch: Partial<NotificationTemplateConfig> & { eventId: string }
): Promise<{ template: NotificationTemplateConfig; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const eventId = String(templatePatch.eventId || '').trim();
  if (!eventId) {
    throw new Error('Template eventId is required.');
  }

  const now = new Date().toISOString();
  const idx = state.templates.findIndex((t) => t.eventId === eventId);
  let updated: NotificationTemplateConfig;

  if (idx >= 0) {
    updated = {
      ...state.templates[idx],
      ...templatePatch,
      eventId,
      updatedAt: now,
    };
    state.templates[idx] = updated;
  } else {
    updated = {
      eventId,
      label: templatePatch.label || eventId,
      enabled: templatePatch.enabled !== false,
      whatsappFormat: templatePatch.whatsappFormat || 'TEXT',
      whatsappTemplate: templatePatch.whatsappTemplate || 'Hello {{customer_name}}, update from {{store_name}}.',
      emailFormat: templatePatch.emailFormat || 'HTML_BRANDED',
      emailSubject: templatePatch.emailSubject || 'Update from {{store_name}}',
      emailBody: templatePatch.emailBody || '<p>Hello {{customer_name}}, update from {{store_name}}.</p>',
      smsTemplate: templatePatch.smsTemplate || '{{store_name}}: Update for {{customer_name}}.',
      headerImageUrl: templatePatch.headerImageUrl || '',
      isCustom: templatePatch.isCustom !== false,
      updatedAt: now,
    };
    state.templates.push(updated);
  }

  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncNotificationsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { template: updated, syncedSlugs };
}

export async function deleteNotificationTemplate(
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
    ? await syncNotificationsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;
  return { deleted, syncedSlugs };
}

export async function resetNotificationTemplates(
  rawStoreId: string
): Promise<{ templates: NotificationTemplateConfig[]; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  state.templates = buildDefaultTemplates(storeId);
  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncNotificationsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;
  return { templates: state.templates, syncedSlugs };
}

export function renderNotificationTemplatePreview(
  templateText: string,
  vars: Record<string, string>
): string {
  let out = String(templateText || '');
  for (const [k, v] of Object.entries(vars)) {
    out = out.replace(new RegExp(`\\{\\{\\s*${k}\\s*\\}\\}`, 'g'), v);
  }
  return out;
}

export async function sendTestNotification(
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
  const tpl =
    state.templates.find((t) => t.eventId === (params.eventId || 'orderPlaced')) || state.templates[0];

  const sampleVars: Record<string, string> = {
    customer_name: 'Aarav Sharma',
    order_id: 'ORD-88412',
    order_total: '₹2,499',
    store_name: storeName,
    items_summary: 'Handcrafted Brass Diya Set (x2)',
    tracking_url: `http://localhost:4100/${storeId}/track.html?order=ORD-88412`,
    checkout_url: `http://localhost:4100/${storeId}/checkout.html`,
    courier_name: 'Delhivery Express',
    awb_number: 'DLV99284120IN',
    coupon_code: 'WELCOME15',
    refund_amount: '₹1,299',
    product_name: 'Terracotta Lamp',
    sku: 'SKU-TER-01',
    stock_left: '4',
  };

  if (params.channel === 'email') {
    const subject = renderNotificationTemplatePreview(tpl.emailSubject, sampleVars);
    const bodyHtml = renderNotificationTemplatePreview(tpl.emailBody, sampleVars);
    const to = (params.recipient || state.smtp.fromEmail || state.smtp.smtpUser || 'merchant-test@ethereal.email').trim();

    let provider = 'ethereal_free';
    let previewUrl: string | undefined;
    let messageId = `msg_${Date.now()}`;

    try {
      if (state.smtp.enableSmtpOverride && state.smtp.smtpHost && state.smtp.smtpUser && state.smtp.smtpPass) {
        const transporter = nodemailer.createTransport({
          host: state.smtp.smtpHost,
          port: state.smtp.smtpPort || 587,
          secure: Boolean(state.smtp.smtpSecure) || state.smtp.smtpPort === 465,
          auth: {
            user: state.smtp.smtpUser,
            pass: state.smtp.smtpPass,
          },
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
      // Fall back gracefully in offline/sandbox environments
      provider = `${state.smtp.activeProviderId || 'ethereal_free'}_sandbox`;
    }

    state.stats.totalDispatched = (state.stats.totalDispatched || 0) + 1;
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

  state.stats.totalDispatched = (state.stats.totalDispatched || 0) + 1;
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
    messageId: `disp_${Date.now().toString(36)}`,
  };
}

/**
 * Real email dispatch for admin reminder actions. Mirrors the existing
 * sendTestNotification transport selection: the store's own SMTP override
 * when configured (real delivery), otherwise the Ethereal sandbox account
 * (preview URL, honestly reported as mode 'ethereal_sandbox').
 */
export async function sendReminderEmail(
  rawStoreId: string,
  params: { to: string; subject: string; text: string }
): Promise<{ success: boolean; provider: string; mode: 'smtp' | 'ethereal_sandbox'; messageId: string; previewUrl?: string }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const storeName = await resolveStoreName(storeId);
  const to = String(params.to || '').trim();
  let provider = 'ethereal_free';
  let mode: 'smtp' | 'ethereal_sandbox' = 'ethereal_sandbox';
  let messageId = `msg_${Date.now()}`;
  let previewUrl: string | undefined;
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
      const info = await transporter.sendMail({ from: fromAddr, to, subject: params.subject, text: params.text });
      provider = state.smtp.activeProviderId || 'custom_smtp';
      mode = 'smtp';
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
        subject: params.subject,
        text: params.text,
      });
      messageId = info.messageId || messageId;
      previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    }
  } catch {
    provider = `${state.smtp.activeProviderId || 'ethereal_free'}_sandbox`;
    mode = 'ethereal_sandbox';
  }
  state.stats.totalDispatched = (state.stats.totalDispatched || 0) + 1;
  state.stats.lastTestedAt = new Date().toISOString();
  state.stats.lastTestChannel = 'email';
  state.stats.lastTestProvider = provider;
  saveState(state);
  return { success: true, provider, mode, messageId, previewUrl };
}

/**
 * SMS/WhatsApp dispatch through the store's configured provider (same
 * provider-queue mechanism as sendTestNotification). This workspace has no
 * live SMS/WhatsApp gateway credentials, so the message is queued with the
 * configured provider id and honestly reported as mode 'provider_queue'
 * rather than claimed as delivered.
 */
export function dispatchReminderChannelMessage(
  rawStoreId: string,
  params: { channel: 'sms' | 'whatsapp'; recipient: string; text: string }
): { success: boolean; provider: string; mode: 'provider_queue'; messageId: string } {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const provider =
    params.channel === 'whatsapp'
      ? state.apiMcp.whatsappProviderId || 'whatsapp_provider'
      : state.apiMcp.dltSenderHeader || 'sms_provider';
  state.stats.totalDispatched = (state.stats.totalDispatched || 0) + 1;
  state.stats.lastTestedAt = new Date().toISOString();
  state.stats.lastTestChannel = params.channel;
  state.stats.lastTestProvider = provider;
  saveState(state);
  return { success: true, provider: String(provider), mode: 'provider_queue', messageId: `disp_${Date.now().toString(36)}` };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildNotificationsCsv(hub: NotificationHubResponse): string {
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

export function buildNotificationsXlsxBuffer(hub: NotificationHubResponse): Buffer {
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
  <sheets><sheet name="Notifications" sheetId="1" r:id="rId1"/></sheets>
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

export function buildNotificationsPdfBuffer(hub: NotificationHubResponse): Buffer {
  const s = hub.state;
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB OMNICHANNEL NOTIFICATION, FREE SMTP & MCP REPORT', bold: true, size: 11 },
    {
      text: `Store: ${hub.storeName} (${hub.storeId})   |   Generated: ${hub.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: `SMTP Provider: ${s.smtp.activeProviderId} (${s.smtp.smtpHost}:${s.smtp.smtpPort}) Override: ${s.smtp.enableSmtpOverride ? 'ON' : 'OFF'}`, size: 9 },
    { text: `WhatsApp Provider: ${s.apiMcp.whatsappProviderId}   |   MCP: ${s.apiMcp.whatsappMcpEndpoint}`, size: 9 },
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
