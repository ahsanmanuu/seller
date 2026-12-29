import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import nodemailer from 'nodemailer';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';
import { resolvePublishedStoreUrl } from '../branding/store-url';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';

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
  previewContext?: {
    customerName: string;
    orderId: string;
    orderTotal: string;
    storeName: string;
    trackingUrl: string;
    checkoutUrl: string;
    productName: string;
    sku: string;
    stockLeft: string;
  };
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
      smsTemplate: '{{store_name}}: Order #{{order_id}} shipped via {{courier_name}} AWB {{awb_number}}. Track: {{tracking_url}}',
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
      whatsappPhoneNumber: '',
      whatsappPhoneNumberId: '',
      whatsappAccessToken: '',
      whatsappMcpEndpoint: '',
      dltSenderHeader: '',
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


// =========================================================
// Supabase bidirectional sync for notification tables
// Reads from Supabase tables first, falls back to local JSON.
// Writes to both local JSON and Supabase tables.
// =========================================================

let supabaseNotificationReady = false;
let supabaseNotificationChecked = false;

async function ensureSupabaseNotificationReady(): Promise<boolean> {
  if (supabaseNotificationChecked) return supabaseNotificationReady;
  supabaseNotificationChecked = true;
  supabaseNotificationReady = Boolean(isSupabaseConfigured() && supabaseAdmin);
  return supabaseNotificationReady;
}

async function loadSettingsFromSupabase(storeId: string): Promise<StoreNotificationState | null> {
  if (!(await ensureSupabaseNotificationReady())) return null;
  try {
    const { data, error } = await supabaseAdmin!
      .from('notification_settings')
      .select('*')
      .eq('store_id', storeId)
      .maybeSingle();
    if (error || !data) return null;

    return {
      storeId: data.store_id,
      channels: data.channels || { whatsapp: true, sms: true, email: true, inApp: true },
      events: data.events || { orderPlaced: true, orderDispatched: true, lowStockWarning: true, refundProcessed: true, cartAbandoned: true },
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
      autoSyncPublishedStores: data.auto_sync_published ?? true,
      syncedPublishedSlugs: data.synced_published_slugs || [],
      stats: data.stats || { totalDispatched: 0 },
      updatedAt: data.updated_at || new Date().toISOString(),
    };
  } catch { return null; }
}

async function loadTemplatesFromSupabase(storeId: string): Promise<NotificationTemplateConfig[]> {
  if (!(await ensureSupabaseNotificationReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('notification_templates')
      .select('*')
      .eq('store_id', storeId);
    if (error || !data) return [];
    return data.map((row: any) => ({
      eventId: row.event_id,
      label: row.label || '',
      enabled: Boolean(row.enabled),
      whatsappFormat: (row.whatsapp_format as NotificationWhatsAppFormat) || 'TEXT',
      whatsappTemplate: row.whatsapp_template || '',
      emailFormat: (row.email_format as NotificationEmailFormat) || 'HTML_BRANDED',
      emailSubject: row.email_subject || '',
      emailBody: row.email_body || '',
      smsTemplate: row.sms_template || '',
      headerImageUrl: row.header_image_url || undefined,
      isCustom: Boolean(row.is_custom),
      updatedAt: row.updated_at || new Date().toISOString(),
    }));
  } catch { return []; }
}

async function loadAlertsFromSupabase(storeId: string): Promise<SellerAlertItem[]> {
  if (!(await ensureSupabaseNotificationReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('notification_alerts')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: true });
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.alert_id,
      storeId: row.store_id,
      source: (row.source as SellerAlertSource) || 'SYSTEM',
      severity: (row.severity as SellerAlertItem['severity']) || 'INFO',
      title: row.title || '',
      message: row.message || '',
      read: Boolean(row.read),
      actionUrl: row.action_url || undefined,
      createdAt: row.created_at || new Date().toISOString(),
    }));
  } catch { return []; }
}

async function saveSettingsToSupabase(storeId: string, state: StoreNotificationState): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseNotificationReady())) return;
  try {
    await supabaseAdmin!.from('notification_settings').upsert(
      {
        store_id: storeId,
        channels: state.channels,
        events: state.events,
        smtp: state.smtp,
        api_mcp: state.apiMcp,
        auto_sync_published: state.autoSyncPublishedStores,
        synced_published_slugs: state.syncedPublishedSlugs || [],
        stats: state.stats || { totalDispatched: 0 },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'store_id' }
    );
  } catch {}
}

async function saveTemplatesToSupabase(storeId: string, templates: NotificationTemplateConfig[]): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseNotificationReady())) return;
  try {
    if (templates.length > 0) {
      await supabaseAdmin!.from('notification_templates').upsert(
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

async function saveAlertsToSupabase(storeId: string, alerts: SellerAlertItem[]): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseNotificationReady())) return;
  try {
    if (alerts.length > 0) {
      await supabaseAdmin!.from('notification_alerts').upsert(
        alerts.map((a) => ({
          store_id: storeId,
          alert_id: a.id,
          source: a.source,
          severity: a.severity,
          title: a.title || '',
          message: a.message || '',
          read: Boolean(a.read),
          action_url: a.actionUrl || null,
          created_at: a.createdAt || new Date().toISOString(),
        })),
        { onConflict: 'store_id,alert_id' }
      );
    }
  } catch {}
}

async function resolveNotificationStoreMeta(storeId: string): Promise<{ name: string; phone: string; email: string }> {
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

async function resolveSupabaseNotificationContext(storeId: string, storeName: string): Promise<{
  cloudPublishedSlugs: string[];
  customerName: string;
  orderId: string;
  orderTotal: string;
  productName: string;
  sku: string;
  stockLeft: string;
}> {
  const ctx = {
    cloudPublishedSlugs: [] as string[],
    customerName: '',
    orderId: '',
    orderTotal: '',
    productName: '',
    sku: '',
    stockLeft: '',
  };
  if (process.env.VITEST || !isSupabaseConfigured() || !supabaseAdmin) return ctx;
  const sb = supabaseAdmin;
  await Promise.allSettled([
    (async () => {
      const { data } = await sb.from('published_deployments').select('slug,store_id').eq('store_id', storeId).limit(20);
      if (Array.isArray(data)) {
        ctx.cloudPublishedSlugs = data.map((r: any) => String(r.slug || r.store_id || '')).filter(Boolean);
      }
    })(),
    (async () => {
      const { data } = await sb.from('orders').select('order_number,id,customer_name,total_amount').eq('store_id', storeId).order('created_at', { ascending: false }).limit(1);
      if (Array.isArray(data) && data[0]) {
        const o = data[0];
        ctx.customerName = String(o.customer_name || '');
        ctx.orderId = String(o.order_number || o.id || '');
        const amt = Number(o.total_amount || 0);
        if (amt > 0) ctx.orderTotal = '₹' + amt.toLocaleString('en-IN');
      }
    })(),
    (async () => {
      const { data } = await sb.from('products').select('name,title,sku,stock').eq('store_id', storeId).order('updated_at', { ascending: false }).limit(1);
      if (Array.isArray(data) && data[0]) {
        const p = data[0];
        ctx.productName = String(p.title || p.name || '');
        ctx.sku = String(p.sku || '');
        ctx.stockLeft = String(p.stock ?? '');
      }
    })(),
  ]);
  if (!ctx.customerName) ctx.customerName = `${storeName} Customer`;
  return ctx;
}

async function loadStateFromSupabase(storeId: string): Promise<StoreNotificationState | null> {
  if (!(await ensureSupabaseNotificationReady())) return null;
  const [settings, templates, alerts] = await Promise.all([
    loadSettingsFromSupabase(storeId),
    loadTemplatesFromSupabase(storeId),
    loadAlertsFromSupabase(storeId),
  ]);
  if (!settings) return null;

  return {
    storeId,
    channels: settings.channels,
    events: settings.events,
    smtp: settings.smtp,
    apiMcp: settings.apiMcp,
    templates,
    autoSyncPublishedStores: settings.autoSyncPublishedStores,
    syncedPublishedSlugs: settings.syncedPublishedSlugs || [],
    stats: settings.stats || { totalDispatched: 0 },
    updatedAt: settings.updatedAt || new Date().toISOString(),
  };
}

async function saveStateToSupabase(state: StoreNotificationState): Promise<void> {
  if (!(await ensureSupabaseNotificationReady())) return;
  await Promise.all([
    saveSettingsToSupabase(state.storeId, state),
    saveTemplatesToSupabase(state.storeId, state.templates || []),
    saveAlertsToSupabase(state.storeId, state.alerts || []),
  ]);
}

// Cross-process lock for whole-file read-modify-write (dev servers/tests run several workers).
const NOTIFICATIONS_LOCK = `${NOTIFICATIONS_FILE}.lock`;

function withNotificationsFileLock<T>(fn: () => T): T {
  let fd: number | undefined;
  const deadline = Date.now() + 10000;
  while (fd === undefined && Date.now() < deadline) {
    try {
      fd = fs.openSync(NOTIFICATIONS_LOCK, 'wx');
    } catch {
      try {
        if (Date.now() - fs.statSync(NOTIFICATIONS_LOCK).mtimeMs > 30000) fs.unlinkSync(NOTIFICATIONS_LOCK);
      } catch {}
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }
  try {
    return fn();
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
        fs.unlinkSync(NOTIFICATIONS_LOCK);
      } catch {}
    }
  }
}

function getOrCreateState(rawStoreId: string): StoreNotificationState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllStates();
  const existing = all[storeId];
  const def = buildDefaultState(storeId);

  // 1. If local JSON state exists, return it
  if (existing) return existing;

  // 2. Create default state and persist to both local + Supabase
  all[storeId] = def;
  writeAllStates(all);
  // Persist defaults to Supabase in background (non-blocking, multi-tenant safe)
  void saveStateToSupabase(def).catch(() => {});
  return def;
}

function saveState(state: StoreNotificationState): void {
  const all = readAllStates();
  state.updatedAt = new Date().toISOString();
  all[state.storeId] = state;
  writeAllStates(all);
  // Persist to Supabase tables in background (non-blocking, multi-tenant safe)
  void saveStateToSupabase(state).catch(() => {});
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
    const { syncStoreDomainSettingToSupabase } = await import('../storage/supabase-settings-sync');
    await syncStoreDomainSettingToSupabase(state.storeId, 'notifications', sanitizeStateForClient(state));
  } catch {}
}

export async function syncNotificationsToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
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
  const state = await getOrCreateState(storeId);
  const [storeMeta, sbCtx] = await Promise.all([
    resolveNotificationStoreMeta(storeId),
    resolveSupabaseNotificationContext(storeId, storeId),
  ]);
  const storeName = storeMeta.name || storeId;
  const tpl =
    state.templates.find((t) => t.eventId === (params.eventId || 'orderPlaced')) || state.templates[0];
  const sampleVars: Record<string, string> = {
    customer_name: sbCtx.customerName || `${storeName} Customer`,
    order_id: sbCtx.orderId || 'ORD-NEW',
    order_total: sbCtx.orderTotal || '₹0',
    store_name: storeName,
    items_summary: sbCtx.productName || `${storeName} Item`,
    tracking_url: resolvePublishedStoreUrl(storeId, { page: sbCtx.orderId ? `track.html?order=${encodeURIComponent(sbCtx.orderId)}` : 'track.html' }),
    checkout_url: resolvePublishedStoreUrl(storeId, { page: 'checkout.html' }),
    courier_name: 'Express Courier',
    awb_number: sbCtx.orderId || 'PENDING',
    coupon_code: 'STORE-OFFER',
    refund_amount: sbCtx.orderTotal || '₹0',
    product_name: sbCtx.productName || `${storeName} Product`,
    sku: sbCtx.sku || 'SKU',
    stock_left: sbCtx.stockLeft || '0',
  };

  if (params.channel === 'email') {
    const subject = renderNotificationTemplatePreview(tpl.emailSubject, sampleVars);
    const bodyHtml = renderNotificationTemplatePreview(tpl.emailBody, sampleVars);
    const to = (params.recipient || state.smtp.smtpUser || 'merchant-test@ethereal.email').trim();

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

export async function sendReminderEmail(
  rawStoreId: string,
  params: { to: string; subject: string; text: string }
): Promise<{
  success: boolean;
  provider: string;
  mode: 'smtp' | 'ethereal_sandbox';
  messageId: string;
  previewUrl?: string;
}> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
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
        subject: params.subject,
        text: params.text,
      });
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
  }
  state.stats.totalDispatched = (state.stats.totalDispatched || 0) + 1;
  state.stats.lastTestedAt = new Date().toISOString();
  state.stats.lastTestChannel = 'email';
  state.stats.lastTestProvider = provider;
  saveState(state);
  return { success: true, provider, mode, messageId, previewUrl };
}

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

export function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildNotificationsCsv(hub: NotificationHubResponse): string {
  const headers = ['Event ID', 'Template Label', 'Enabled', 'WhatsApp Format', 'Email Format', 'Email Subject', 'WhatsApp Template'];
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

export function buildNotificationsXlsxBuffer(hub: NotificationHubResponse): Buffer {
  const zip = new AdmZip();

  const aggRows: Array<Array<string | number>> = [
    ['Event ID', 'Template Label', 'Enabled', 'WhatsApp Format', 'Email Format', 'Email Subject', 'WhatsApp Template'],
    ...hub.state.templates.map((t) => [
      t.eventId,
      t.label,
      t.enabled ? 'Yes' : 'No',
      t.whatsappFormat,
      t.emailFormat,
      t.emailSubject,
      t.whatsappTemplate.replace(/\n/g, ' '),
    ]),
  ];

  const sheetXml = (rows: Array<Array<string | number>>): string => {
    const escapeXml = (val: unknown): string =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
    const rowsXml = rows.map((row, rIdx) => {
      const cells = row.map((cell, cIdx) => {
        const ref = `${String.fromCharCode(65 + cIdx)}${rIdx + 1}`;
        if (typeof cell === 'number') return `<c r="${ref}"><v>${cell}</v></c>`;
        return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(cell)}</t></is></c>`;
      });
      return `<row r="${rIdx + 1}">${cells.join('')}</row>`;
    });
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml.join('')}</sheetData></worksheet>`;
  };

  const sheet1Xml = sheetXml(aggRows);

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
    'xl/_rels/workbook.xml.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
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
  zip.addFile('xl/workbook.xml', Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="Aggregators" sheetId="1" r:id="rId1"/></sheets></workbook>`, 'utf-8'));
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(sheet1Xml, 'utf-8'));
  return zip.toBuffer();
}

export function buildNotificationsPdfBuffer(hub: NotificationHubResponse): Buffer {
  const esc = (str: string) => String(str ?? '').replace(/[^\x20-\x7E]/g, ' ').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB OMNICHANNEL NOTIFICATION, FREE SMTP & MCP REPORT', bold: true, size: 12 },
    {
      text: `Store: ${hub.storeName} (${hub.storeId})   |   Generated: ${hub.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    {
      text: `SMTP Provider: ${hub.state.smtp.activeProviderId} (${hub.state.smtp.smtpHost}:${hub.state.smtp.smtpPort}) Override: ${hub.state.smtp.enableSmtpOverride ? 'ON' : 'OFF'}`,
      size: 9,
    },
    {
      text: `WhatsApp Provider: ${hub.state.apiMcp.whatsappProviderId}   |   MCP: ${hub.state.apiMcp.whatsappMcpEndpoint}`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'EVENT             LABEL                    WA FORMAT            EMAIL FORMAT     ENABLED', bold: true, size: 8 },
  ];

  for (const t of hub.state.templates) {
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

function ensureAlertsInitialized(state: StoreNotificationState): SellerAlertItem[] {
  if (Array.isArray(state.alerts) && state.alerts.length > 0) return state.alerts;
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

/**
 * Builds the full notification hub response for a store: providers, state,
 * KPIs, synced slugs, and last-synced timestamp. Reads from local JSON first,
 * with Supabase sync running in the background.
 */
export async function getNotificationHub(rawStoreId: string): Promise<NotificationHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const [storeMeta, sbCtx] = await Promise.all([
    resolveNotificationStoreMeta(storeId),
    resolveSupabaseNotificationContext(storeId, storeId),
  ]);
  const storeName = storeMeta.name || storeId;
  let state = getOrCreateState(storeId);

  // Always prefer Supabase first when configured (multi-tenant parity across Render + localhost)
  if (!process.env.VITEST) {
    const sbState = await loadStateFromSupabase(storeId);
    if (sbState) {
      state = {
        ...state,
        ...sbState,
        templates:
          Array.isArray(sbState.templates) && sbState.templates.length > 0
            ? sbState.templates
            : state.templates,
      };
      const all = readAllStates();
      all[storeId] = state;
      writeAllStates(all);
    }
  }

  // Prefill empty seller identity fields from real store metadata (never fake phone/email)
  if (!state.smtp.fromName || state.smtp.fromName === storeId) state.smtp.fromName = storeName;
  if (!state.smtp.fromEmail && storeMeta.email) state.smtp.fromEmail = storeMeta.email;
  if (!state.apiMcp.whatsappPhoneNumber && storeMeta.phone) state.apiMcp.whatsappPhoneNumber = storeMeta.phone;

  const localPublished = listPublishedFoldersForStore(storeId);
  const syncedPublishedSlugs = Array.from(new Set([...localPublished, ...sbCtx.cloudPublishedSlugs]));
  const checkoutSlug = syncedPublishedSlugs[0] || storeId;

  const smtpForClient = sanitizeStateForClient(state);
  const activeChannelsCount = Object.values(state.channels).filter(Boolean).length;
  const enabledTemplatesCount = (state.templates || []).filter((t) => t.enabled).length;

  return {
    storeId,
    storeName,
    providers: FREE_NOTIFICATION_PROVIDERS,
    state: {
      ...smtpForClient,
      syncedPublishedSlugs: syncedPublishedSlugs.length > 0 ? syncedPublishedSlugs : smtpForClient.syncedPublishedSlugs,
    },
    kpis: {
      activeChannelsCount,
      enabledTemplatesCount,
      freeProvidersCount: FREE_NOTIFICATION_PROVIDERS.length,
      syncedStoresCount: syncedPublishedSlugs.length,
      totalDispatched: state.stats.totalDispatched || 0,
    },
    syncedPublishedSlugs,
    previewContext: {
      customerName: sbCtx.customerName || `${storeName} Customer`,
      orderId: sbCtx.orderId || 'ORD-NEW',
      orderTotal: sbCtx.orderTotal || '₹0',
      storeName,
      trackingUrl: resolvePublishedStoreUrl(checkoutSlug, {
        page: sbCtx.orderId ? `track.html?order=${encodeURIComponent(sbCtx.orderId)}` : 'track.html',
      }),
      checkoutUrl: resolvePublishedStoreUrl(checkoutSlug, { page: 'checkout.html' }),
      productName: sbCtx.productName || `${storeName} Product`,
      sku: sbCtx.sku || 'SKU',
      stockLeft: sbCtx.stockLeft || '0',
    },
    lastSyncedAt: state.updatedAt,
  };
}

/**
 * Admin-level overview across all stores: unread alert counts, total alerts,
 * and the most recent alerts per store.
 */
export async function getAdminNotificationsOverview(): Promise<{
  storeId: string;
  totalStoresConfigured: number;
  stores: Array<{ storeId: string; whatsappEnabled: boolean; emailEnabled: boolean; smsEnabled: boolean; unreadAlertsCount: number }>;
  unreadCount: number;
  totalCount: number;
  bySourceCounts: Record<string, number>;
  alerts: SellerAlertItem[];
  updatedAt: string;
}> {
  const all = readAllStates();
  let grandUnread = 0;
  let grandTotal = 0;
  const bySourceCounts: Record<string, number> = {
    ALL: 0, ORDER: 0, BUYER: 0, BUILDER: 0, ADMIN: 0, SYSTEM: 0,
  };
  let latest: SellerAlertItem[] = [];
  const stores: Array<{ storeId: string; whatsappEnabled: boolean; emailEnabled: boolean; smsEnabled: boolean; unreadAlertsCount: number }> = [];

  for (const state of Object.values(all)) {
    const alerts = ensureAlertsInitialized(state);
    grandTotal += alerts.length;
    const unread = alerts.filter((a) => !a.read);
    grandUnread += unread.length;
    for (const a of unread) {
      bySourceCounts.ALL += 1;
      const key = a.source as keyof Record<string, number>;
      if (key in bySourceCounts) bySourceCounts[key] += 1;
    }
    latest = latest.concat(alerts.slice(0, 5));
    stores.push({
      storeId: state.storeId,
      whatsappEnabled: Boolean(state.channels?.whatsapp),
      emailEnabled: Boolean(state.channels?.email),
      smsEnabled: Boolean(state.channels?.sms),
      unreadAlertsCount: unread.length,
    });
  }

  latest.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  latest = latest.slice(0, 20);

  return {
    storeId: '__all__',
    totalStoresConfigured: stores.length,
    stores,
    unreadCount: grandUnread,
    totalCount: grandTotal,
    bySourceCounts,
    alerts: latest,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Updates notification configuration for a store (channels, events, smtp,
 * apiMcp, autoSyncPublishedStores) in local JSON and Supabase.
 */
export async function updateNotificationConfiguration(
  rawStoreId: string,
  config: {
    channels?: StoreNotificationState['channels'];
    events?: StoreNotificationState['events'];
    smtp?: Partial<SmtpOverrideConfig>;
    apiMcp?: Partial<ApiMcpOverrideConfig>;
    autoSyncPublishedStores?: boolean;
    syncedPublishedSlugs?: string[];
    stats?: StoreNotificationState['stats'];
  }
): Promise<{ success: boolean; storeId: string; updatedAt: string }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);

  if (config.channels) state.channels = { ...state.channels, ...config.channels };
  if (config.events) state.events = { ...state.events, ...config.events };
  if (config.smtp) state.smtp = { ...state.smtp, ...config.smtp };
  if (config.apiMcp) state.apiMcp = { ...state.apiMcp, ...config.apiMcp };
  if (config.autoSyncPublishedStores !== undefined)
    state.autoSyncPublishedStores = config.autoSyncPublishedStores;
  if (config.syncedPublishedSlugs) state.syncedPublishedSlugs = config.syncedPublishedSlugs;
  if (config.stats) state.stats = { ...state.stats, ...config.stats };
  state.updatedAt = new Date().toISOString();

  saveState(state);
  void syncNotificationsToSupabaseSilently(state);

  return { success: true, storeId, updatedAt: state.updatedAt };
}

/**
 * Saves (upserts) a single notification template for a store.
 */
export async function saveNotificationTemplate(
  rawStoreId: string,
  template: Partial<NotificationTemplateConfig> & { eventId: string }
): Promise<{ success: boolean; storeId: string; template: NotificationTemplateConfig }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);

  const now = new Date().toISOString();
  const existingIdx = (state.templates || []).findIndex((t) => t.eventId === template.eventId);
  const saved: NotificationTemplateConfig = {
    eventId: template.eventId,
    label: template.label || '',
    enabled: template.enabled ?? true,
    whatsappFormat: (template.whatsappFormat as NotificationWhatsAppFormat) || 'TEXT',
    whatsappTemplate: template.whatsappTemplate || '',
    emailFormat: (template.emailFormat as NotificationEmailFormat) || 'HTML_BRANDED',
    emailSubject: template.emailSubject || '',
    emailBody: template.emailBody || '',
    smsTemplate: template.smsTemplate || '',
    headerImageUrl: template.headerImageUrl,
    isCustom: Boolean(template.isCustom),
    updatedAt: now,
  };

  if (existingIdx >= 0) {
    state.templates![existingIdx] = saved;
  } else {
    state.templates = [...(state.templates || []), saved];
  }

  saveState(state);
  void syncNotificationsToSupabaseSilently(state);

  return { success: true, storeId, template: saved };
}

/**
 * Deletes a notification template by eventId for a store.
 */
export async function deleteNotificationTemplate(
  rawStoreId: string,
  eventId: string
): Promise<{ success: boolean; storeId: string; deleted: boolean; deletedEventId: string }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);

  state.templates = (state.templates || []).filter((t) => t.eventId !== eventId);
  saveState(state);
  void syncNotificationsToSupabaseSilently(state);

  return { success: true, storeId, deleted: true, deletedEventId: eventId };
}

/**
 * Resets all notification templates to defaults for a store.
 */
export async function resetNotificationTemplates(
  rawStoreId: string
): Promise<{ success: boolean; storeId: string; templates: NotificationTemplateConfig[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);

  state.templates = buildDefaultTemplates(storeId);
  saveState(state);
  void syncNotificationsToSupabaseSilently(state);

  return { success: true, storeId, templates: state.templates };
}

/**
 * Renders a buyer-facing notification preview for a given event, filling in
 * template variables with buyer-provided values.
 */
export function renderBuyerNotificationPreview(
  rawStoreId: string,
  params: {
    eventId?: string;
    customerName?: string;
    orderId?: string;
    amountInr?: number;
  }
): {
  eventId: string;
  label: string;
  renderedWhatsapp: string;
  whatsappText: string;
  renderedEmailSubject: string;
  renderedEmailBody: string;
  renderedSms: string;
} {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const storeName = storeId;

  const tpl =
    state.templates.find((t) => t.eventId === (params.eventId || 'orderPlaced')) ||
    state.templates[0];

  const amount = params.amountInr ? `₹${params.amountInr.toLocaleString('en-IN')}` : '₹0';
  const vars: Record<string, string> = {
    customer_name: params.customerName || 'Customer',
    order_id: params.orderId || 'ORD-00000',
    order_total: amount,
    store_name: storeName,
    items_summary: 'Your cart items',
    tracking_url: resolvePublishedStoreUrl(storeId, { page: 'track.html?order=ORD-00000' }),
    checkout_url: resolvePublishedStoreUrl(storeId, { page: 'checkout.html' }),
    courier_name: 'Delhivery Express',
    awb_number: 'DLV00000000IN',
    coupon_code: 'WELCOME15',
    refund_amount: amount,
    product_name: 'Your Product',
    sku: 'SKU-000',
    stock_left: '0',
  };

  return {
    eventId: tpl.eventId,
    label: tpl.label,
    renderedWhatsapp: renderNotificationTemplatePreview(tpl.whatsappTemplate, vars),
    whatsappText: renderNotificationTemplatePreview(tpl.whatsappTemplate, vars),
    renderedEmailSubject: renderNotificationTemplatePreview(tpl.emailSubject, vars),
    renderedEmailBody: renderNotificationTemplatePreview(tpl.emailBody, vars),
    renderedSms: renderNotificationTemplatePreview(tpl.smsTemplate, vars),
  };
}

/**
 * Lists all notification states across all stores (for admin overview aggregation).
 * Returns an array of { storeId, channels, events, stats, updatedAt } entries.
 */
export function listAllNotificationStates(): Array<{
  storeId: string;
  channels: StoreNotificationState['channels'];
  events: StoreNotificationState['events'];
  stats: StoreNotificationState['stats'];
  updatedAt: string;
}> {
  const all = readAllStates();
  return Object.values(all).map((state) => ({
    storeId: state.storeId,
    channels: state.channels,
    events: state.events,
    stats: state.stats,
    updatedAt: state.updatedAt,
  }));
}

/**
 * Propagates a store logo uploaded in the Builder (Header or Footer)
 * into Email & WhatsApp notification templates as default `headerImageUrl`
 * so outgoing messages & previews carry the seller's brand logo universally.
 */
export async function syncStoreLogoToNotificationTemplates(
  rawStoreId: string,
  logoUrl: string,
  options?: { force?: boolean }
): Promise<boolean> {
  const cleanLogo = String(logoUrl || '').trim();
  if (!cleanLogo) return false;
  try {
    const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
    const all = readAllStates();
    const state = all[storeId];
    if (!state || !Array.isArray(state.templates)) return false;
    let changed = false;
    for (const tpl of state.templates) {
      if (options?.force || !tpl.headerImageUrl || !String(tpl.headerImageUrl).trim()) {
        if (tpl.headerImageUrl !== cleanLogo) {
          tpl.headerImageUrl = cleanLogo;
          changed = true;
        }
      }
    }
    if (changed) {
      state.updatedAt = new Date().toISOString();
      all[storeId] = state;
      writeAllStates(all);
      void syncNotificationsToSellerPublishedStores(storeId).catch(() => {});
    }
    return changed;
  } catch {
    return false;
  }
}