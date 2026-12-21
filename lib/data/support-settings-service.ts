import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import nodemailer from 'nodemailer';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';
import { resolvePublishedStoreUrl } from '../branding/store-url';
import {
  ApiMcpOverrideConfig,
  FREE_NOTIFICATION_PROVIDERS,
  FreeNotificationProviderInfo,
  renderNotificationTemplatePreview,
  SmtpOverrideConfig,
} from './notification-service';
import { getStoreSupportDashboard } from './support-service';

export type SupportEmailFormat = 'HTML_BRANDED' | 'TICKET_THREAD' | 'PLAIN_TEXT';
export type SupportWhatsAppFormat = 'TEXT' | 'INTERACTIVE_BUTTONS' | 'MEDIA_HEADER';

export interface SupportTemplateConfig {
  eventId: string;
  label: string;
  enabled: boolean;
  whatsappFormat: SupportWhatsAppFormat;
  whatsappTemplate: string;
  emailFormat: SupportEmailFormat;
  emailSubject: string;
  emailBody: string;
  smsTemplate: string;
  headerImageUrl?: string;
  isCustom?: boolean;
  updatedAt: string;
}

export interface StoreSupportSettingsState {
  storeId: string;
  whatsappNumber: string;
  supportEmail: string;
  workingHours: string;
  autoTicketCreation: boolean;
  aiBotAutonomy: 'autonomous_24_7' | 'supervised';
  slaEscalationHours: number;
  liveChatWidgetProvider: 'sellerhub_ai' | 'tawk_to' | 'crisp' | 'whatsapp_floating';
  liveChatWidgetId: string;
  channels: {
    whatsapp: boolean;
    email: boolean;
    sms: boolean;
    liveChat: boolean;
  };
  smtp: SmtpOverrideConfig;
  apiMcp: ApiMcpOverrideConfig;
  templates: SupportTemplateConfig[];
  autoSyncPublishedStores: boolean;
  syncedPublishedSlugs: string[];
  stats: {
    totalSupportRepliesSent: number;
    lastTestedAt?: string;
    lastTestChannel?: string;
    lastTestProvider?: string;
    lastPreviewUrl?: string;
  };
  updatedAt: string;
}

export interface SupportProviderInfo extends FreeNotificationProviderInfo {
  category: 'live_chat' | 'email' | 'whatsapp' | 'push';
}

export interface SupportSettingsHubResponse {
  storeId: string;
  storeName: string;
  providers: SupportProviderInfo[];
  state: Omit<StoreSupportSettingsState, 'smtp' | 'apiMcp'> & {
    smtp: Omit<SmtpOverrideConfig, 'smtpPass'>;
    apiMcp: Omit<ApiMcpOverrideConfig, 'whatsappAccessToken'>;
  };
  liveSupportSummary: {
    openTickets: number;
    avgFirstResponseSec: number;
    slaCompliancePercent: number;
    avgCsat: number;
  };
  kpis: {
    openTickets: number;
    avgCsat: number;
    enabledTemplatesCount: number;
    syncedStoresCount: number;
    totalSupportRepliesSent: number;
  };
  syncedPublishedSlugs: string[];
  lastSyncedAt: string;
}

const SUPPORT_SETTINGS_FILE = path.resolve(process.cwd(), 'data', 'seller-support-settings.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

export const FREE_SUPPORT_PROVIDERS: SupportProviderInfo[] = [
  {
    id: 'tawk_to_free',
    name: 'Tawk.to Free Live Chat',
    category: 'live_chat',
    channel: 'push',
    protocol: 'WEBHOOK',
    freeQuota: '100% Free unlimited agents',
    is100PercentFree: true,
    homeUrl: 'https://www.tawk.to/',
    signupUrl: 'https://dashboard.tawk.to/signup',
    docsUrl: 'https://help.tawk.to/',
    notes: 'Free forever live chat widget, ticketing & knowledge base for storefronts.',
  },
  {
    id: 'crisp_free',
    name: 'Crisp Free Helpdesk',
    category: 'live_chat',
    channel: 'push',
    protocol: 'WEBHOOK',
    freeQuota: 'Free for 2 support seats',
    is100PercentFree: true,
    homeUrl: 'https://crisp.chat/en/',
    signupUrl: 'https://app.crisp.chat/initiate/signup/',
    docsUrl: 'https://docs.crisp.chat/',
    notes: 'Shared customer inbox & modern storefront chat widget.',
  },
  ...FREE_NOTIFICATION_PROVIDERS.map((p) => ({
    ...p,
    category: (p.channel === 'email' ? 'email' : p.channel === 'whatsapp' ? 'whatsapp' : 'push') as SupportProviderInfo['category'],
  })),
];

function maskSecret(val?: string): string {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  return `${s.slice(0, 3)}••••${s.slice(-3)}`;
}

function buildDefaultSupportTemplates(): SupportTemplateConfig[] {
  const now = new Date().toISOString();
  return [
    {
      eventId: 'ticketCreated',
      label: 'Ticket Opened Auto-Reply',
      enabled: true,
      whatsappFormat: 'INTERACTIVE_BUTTONS',
      whatsappTemplate:
        'Namaste {{customer_name}} 🙏 Your support ticket *#{{ticket_number}}* at {{store_name}} has been received. Expected response within {{sla_hours}}h. Track: {{support_url}}',
      emailFormat: 'TICKET_THREAD',
      emailSubject: '[Ticket #{{ticket_number}}] We received your request — {{store_name}}',
      emailBody:
        '<h2>Hello {{customer_name}},</h2><p>Your support ticket <strong>#{{ticket_number}}</strong> regarding <em>{{subject}}</em> is assigned to <strong>{{agent_name}}</strong>.</p><p>We will reply within {{sla_hours}} hours.</p>',
      smsTemplate: '{{store_name}}: Ticket #{{ticket_number}} opened. Reply expected in {{sla_hours}}h.',
      updatedAt: now,
    },
    {
      eventId: 'orderTrackingHelp',
      label: 'Order Tracking & AWB Reply',
      enabled: true,
      whatsappFormat: 'TEXT',
      whatsappTemplate:
        '📦 Hi {{customer_name}}, your {{store_name}} order #{{order_id}} is currently *In Transit* with {{courier_name}} (AWB: {{awb_number}}). Track live: {{tracking_url}}',
      emailFormat: 'HTML_BRANDED',
      emailSubject: 'Re: [Ticket #{{ticket_number}}] Order #{{order_id}} Tracking Update',
      emailBody:
        '<p>Hi {{customer_name}},</p><p>Your order <strong>#{{order_id}}</strong> is shipped via <strong>{{courier_name}}</strong> (AWB: {{awb_number}}).</p><p><a href="{{tracking_url}}">Live Tracking Link →</a></p>',
      smsTemplate: '{{store_name}}: Order #{{order_id}} AWB {{awb_number}}. Track {{tracking_url}}',
      updatedAt: now,
    },
    {
      eventId: 'returnRefundGuide',
      label: 'Return & Refund Resolution',
      enabled: true,
      whatsappFormat: 'INTERACTIVE_BUTTONS',
      whatsappTemplate:
        '🔄 Hi {{customer_name}}, we approved your return/refund request for Ticket #{{ticket_number}} (Order #{{order_id}}). Pickup is scheduled; refund reflects in 2-5 business days.',
      emailFormat: 'TICKET_THREAD',
      emailSubject: 'Return & Refund Approved — Ticket #{{ticket_number}}',
      emailBody:
        '<h2>Return / Refund Approved</h2><p>Hi {{customer_name}}, your request for order <strong>#{{order_id}}</strong> under ticket <strong>#{{ticket_number}}</strong> has been approved.</p>',
      smsTemplate: '{{store_name}}: Ticket #{{ticket_number}} return/refund approved.',
      updatedAt: now,
    },
    {
      eventId: 'slaEscalationNotice',
      label: 'SLA Escalation Priority Update',
      enabled: true,
      whatsappFormat: 'TEXT',
      whatsappTemplate:
        '⚡ Priority Update ({{store_name}}): Ticket #{{ticket_number}} has been escalated to Senior Support ({{agent_name}}) for immediate resolution.',
      emailFormat: 'PLAIN_TEXT',
      emailSubject: 'Priority Escalation: Ticket #{{ticket_number}} — {{store_name}}',
      emailBody:
        '<p>Hi {{customer_name}}, we escalated ticket <strong>#{{ticket_number}}</strong> to our senior specialist <strong>{{agent_name}}</strong>.</p>',
      smsTemplate: '{{store_name}}: Ticket #{{ticket_number}} escalated to senior support.',
      updatedAt: now,
    },
    {
      eventId: 'ticketResolvedCsat',
      label: 'Ticket Resolved & CSAT Rating',
      enabled: true,
      whatsappFormat: 'INTERACTIVE_BUTTONS',
      whatsappTemplate:
        '✅ Ticket #{{ticket_number}} is marked Resolved! Thank you {{customer_name}} for shopping with {{store_name}}. Please rate your experience (1-5 ★): {{csat_url}}',
      emailFormat: 'HTML_BRANDED',
      emailSubject: 'Resolved: Ticket #{{ticket_number}} — How did we do?',
      emailBody:
        '<h2>Your ticket is resolved!</h2><p>Hi {{customer_name}}, we hope we resolved your query on ticket <strong>#{{ticket_number}}</strong>. <a href="{{csat_url}}">Rate your support experience →</a></p>',
      smsTemplate: '{{store_name}}: Ticket #{{ticket_number}} resolved! Rate us: {{csat_url}}',
      updatedAt: now,
    },
  ];
}

function buildDefaultState(storeId: string): StoreSupportSettingsState {
  return {
    storeId,
    whatsappNumber: '',
    supportEmail: '',
    workingHours: '9:00 AM - 10:00 PM IST',
    autoTicketCreation: true,
    aiBotAutonomy: 'autonomous_24_7',
    slaEscalationHours: 2,
    liveChatWidgetProvider: 'sellerhub_ai',
    liveChatWidgetId: '',
    channels: {
      whatsapp: true,
      email: true,
      sms: true,
      liveChat: true,
    },
    smtp: {
      activeProviderId: 'gmail_smtp',
      enableSmtpOverride: false,
      smtpHost: 'smtp.gmail.com',
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: '',
      smtpPass: '',
      fromName: `${storeId} Support`,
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
    templates: buildDefaultSupportTemplates(),
    autoSyncPublishedStores: true,
    syncedPublishedSlugs: [],
    stats: {
      totalSupportRepliesSent: 0,
    },
    updatedAt: new Date().toISOString(),
  };
}

function readAllStates(): Record<string, StoreSupportSettingsState> {
  try {
    if (fs.existsSync(SUPPORT_SETTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SUPPORT_SETTINGS_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function writeAllStates(all: Record<string, StoreSupportSettingsState>) {
  const dir = path.dirname(SUPPORT_SETTINGS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(SUPPORT_SETTINGS_FILE, JSON.stringify(all, null, 2), 'utf-8');
}

function getOrCreateState(rawStoreId: string): StoreSupportSettingsState {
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

function saveState(state: StoreSupportSettingsState) {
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

function sanitizeStateForClient(state: StoreSupportSettingsState): SupportSettingsHubResponse['state'] {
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

export function writeSupportSettingsToPublishedDir(storeId: string, outputDir: string): void {
  const state = getOrCreateState(storeId);
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  const publicPayload = {
    storeId: state.storeId,
    whatsappNumber: state.whatsappNumber,
    supportEmail: state.supportEmail,
    workingHours: state.workingHours,
    autoTicketCreation: state.autoTicketCreation,
    aiBotAutonomy: state.aiBotAutonomy,
    slaEscalationHours: state.slaEscalationHours,
    liveChatWidgetProvider: state.liveChatWidgetProvider,
    liveChatWidgetId: state.liveChatWidgetId,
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

  fs.writeFileSync(path.join(dataDir, 'support-settings.json'), JSON.stringify(publicPayload, null, 2), 'utf-8');

  const settingsPath = path.join(dataDir, 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      settingsJson.support = publicPayload;
      fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
    } catch {
      // ignore
    }
  }
}

async function syncSupportSettingsToSupabaseSilently(state: StoreSupportSettingsState): Promise<void> {
  try {
    const { syncStoreDomainSettingToSupabase } = await import('../storage/supabase-settings-sync');
    await syncStoreDomainSettingToSupabase(state.storeId, 'support', sanitizeStateForClient(state));
  } catch {}
}

export async function syncSupportSettingsToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const slugs = listPublishedFoldersForStore(storeId);
  for (const slug of slugs) {
    writeSupportSettingsToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
  }
  state.syncedPublishedSlugs = slugs;
  saveState(state);
  syncSupportSettingsToBuilderBlueprintSilently(state);
  void syncSupportSettingsToSupabaseSilently(state);
  return slugs;
}

const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function syncSupportSettingsToBuilderBlueprintSilently(state: StoreSupportSettingsState): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${state.storeId}.json`);
    if (!fs.existsSync(bpPath)) return;
    const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
    bp.support = {
      whatsappNumber: state.whatsappNumber,
      supportEmail: state.supportEmail,
      workingHours: state.workingHours,
      liveChatWidgetProvider: state.liveChatWidgetProvider,
      liveChatWidgetId: state.liveChatWidgetId,
      aiBotAutonomy: state.aiBotAutonomy,
      slaEscalationHours: state.slaEscalationHours,
      updatedAt: state.updatedAt,
    };
    fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
  } catch {}
}

export function getBuyerSupportWidgetConfig(rawStoreId: string): {
  storeId: string;
  whatsappNumber: string;
  supportEmail: string;
  workingHours: string;
  liveChatWidgetProvider: string;
  liveChatWidgetId: string;
  autoTicketCreation: boolean;
  aiBotAutonomy: boolean;
  slaEscalationHours: number;
  channels: StoreSupportSettingsState['channels'];
} {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  return {
    storeId: state.storeId,
    whatsappNumber: state.whatsappNumber,
    supportEmail: state.supportEmail,
    workingHours: state.workingHours,
    liveChatWidgetProvider: state.liveChatWidgetProvider,
    liveChatWidgetId: state.liveChatWidgetId,
    autoTicketCreation: Boolean(state.autoTicketCreation),
    aiBotAutonomy: Boolean(state.aiBotAutonomy),
    slaEscalationHours: Number(state.slaEscalationHours || 4),
    channels: state.channels,
  };
}

export async function getAdminSupportOverview(): Promise<{
  totalStoresConfigured: number;
  stores: Array<{
    storeId: string;
    liveChatWidgetProvider: string;
    whatsappNumber: string;
    supportEmail: string;
    slaEscalationHours: number;
    aiBotAutonomy: boolean;
    activeTemplatesCount: number;
    syncedStoresCount: number;
    updatedAt: string;
  }>;
}> {
  const all = readAllStates();
  const stores = Object.values(all).map((st) => ({
    storeId: st.storeId,
    liveChatWidgetProvider: st.liveChatWidgetProvider,
    whatsappNumber: st.whatsappNumber,
    supportEmail: st.supportEmail,
    slaEscalationHours: Number(st.slaEscalationHours || 4),
    aiBotAutonomy: Boolean(st.aiBotAutonomy),
    activeTemplatesCount: (st.templates || []).filter((t) => t.enabled).length,
    syncedStoresCount: (st.syncedPublishedSlugs || []).length,
    updatedAt: st.updatedAt,
  }));
  return { totalStoresConfigured: stores.length, stores };
}

export async function getSupportSettingsHub(rawStoreId: string): Promise<SupportSettingsHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  let state = getOrCreateState(storeId);
  if (!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1') {
    try {
      const { fetchSupabaseDomainStates } = await import('../storage/supabase-settings-sync');
      const rows = await fetchSupabaseDomainStates<Partial<StoreSupportSettingsState>>('support');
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

  let openTickets = 0;
  let avgFirstResponseSec = 0;
  let slaCompliancePercent = 100;
  let avgCsat = 0;
  try {
    const dash = await getStoreSupportDashboard(storeId);
    openTickets = dash.kpis.openCount + dash.kpis.inProgressCount;
    avgFirstResponseSec = dash.kpis.avgFirstResponseSec || 0;
    slaCompliancePercent = dash.kpis.slaCompliancePercent ?? 100;
    avgCsat = dash.kpis.avgCsat || 0;
  } catch {
    // ignore
  }

  return {
    storeId,
    storeName,
    providers: FREE_SUPPORT_PROVIDERS,
    state: {
      ...safeState,
      syncedPublishedSlugs: publishedSlugs.length > 0 ? publishedSlugs : state.syncedPublishedSlugs,
    },
    liveSupportSummary: {
      openTickets,
      avgFirstResponseSec,
      slaCompliancePercent,
      avgCsat,
    },
    kpis: {
      openTickets,
      avgCsat,
      enabledTemplatesCount: state.templates.filter((t) => t.enabled).length,
      syncedStoresCount: publishedSlugs.length,
      totalSupportRepliesSent: state.stats.totalSupportRepliesSent || 0,
    },
    syncedPublishedSlugs: publishedSlugs,
    lastSyncedAt: state.updatedAt,
  };
}

export async function updateSupportSettingsConfiguration(
  rawStoreId: string,
  patch: {
    whatsappNumber?: string;
    supportEmail?: string;
    workingHours?: string;
    autoTicketCreation?: boolean;
    aiBotAutonomy?: 'autonomous_24_7' | 'supervised';
    slaEscalationHours?: number;
    liveChatWidgetProvider?: 'sellerhub_ai' | 'tawk_to' | 'crisp' | 'whatsapp_floating';
    liveChatWidgetId?: string;
    channels?: Partial<StoreSupportSettingsState['channels']>;
    smtp?: Partial<SmtpOverrideConfig>;
    apiMcp?: Partial<ApiMcpOverrideConfig>;
    autoSyncPublishedStores?: boolean;
  }
): Promise<{ syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);

  if (patch.whatsappNumber !== undefined) state.whatsappNumber = String(patch.whatsappNumber).trim();
  if (patch.supportEmail !== undefined) state.supportEmail = String(patch.supportEmail).trim();
  if (patch.workingHours !== undefined) state.workingHours = String(patch.workingHours).trim();
  if (typeof patch.autoTicketCreation === 'boolean') state.autoTicketCreation = patch.autoTicketCreation;
  if (patch.aiBotAutonomy) state.aiBotAutonomy = patch.aiBotAutonomy;
  if (patch.slaEscalationHours !== undefined) {
    state.slaEscalationHours = Math.max(1, Number(patch.slaEscalationHours) || 2);
  }
  if (patch.liveChatWidgetProvider) state.liveChatWidgetProvider = patch.liveChatWidgetProvider;
  if (patch.liveChatWidgetId !== undefined) state.liveChatWidgetId = String(patch.liveChatWidgetId).trim();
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
    ? await syncSupportSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { syncedSlugs };
}

export async function saveSupportTemplate(
  rawStoreId: string,
  templatePatch: Partial<SupportTemplateConfig> & { eventId: string }
): Promise<{ template: SupportTemplateConfig; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const eventId = String(templatePatch.eventId || '').trim();
  if (!eventId) throw new Error('Support template eventId is required.');

  const now = new Date().toISOString();
  const idx = state.templates.findIndex((t) => t.eventId === eventId);
  let updated: SupportTemplateConfig;

  if (idx >= 0) {
    updated = { ...state.templates[idx], ...templatePatch, eventId, updatedAt: now };
    state.templates[idx] = updated;
  } else {
    updated = {
      eventId,
      label: templatePatch.label || eventId,
      enabled: templatePatch.enabled !== false,
      whatsappFormat: templatePatch.whatsappFormat || 'TEXT',
      whatsappTemplate: templatePatch.whatsappTemplate || 'Hi {{customer_name}}, ticket #{{ticket_number}} update from {{store_name}}.',
      emailFormat: templatePatch.emailFormat || 'TICKET_THREAD',
      emailSubject: templatePatch.emailSubject || 'Support Update #{{ticket_number}} — {{store_name}}',
      emailBody: templatePatch.emailBody || '<p>Hi {{customer_name}}, update on ticket #{{ticket_number}}.</p>',
      smsTemplate: templatePatch.smsTemplate || '{{store_name}}: Ticket #{{ticket_number}} update.',
      headerImageUrl: templatePatch.headerImageUrl || '',
      isCustom: templatePatch.isCustom !== false,
      updatedAt: now,
    };
    state.templates.push(updated);
  }

  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncSupportSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { template: updated, syncedSlugs };
}

export async function deleteSupportTemplate(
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
    ? await syncSupportSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;
  return { deleted, syncedSlugs };
}

export async function resetSupportTemplates(
  rawStoreId: string
): Promise<{ templates: SupportTemplateConfig[]; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  state.templates = buildDefaultSupportTemplates();
  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncSupportSettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;
  return { templates: state.templates, syncedSlugs };
}

export async function sendTestSupportDispatch(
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
  const tpl = state.templates.find((t) => t.eventId === (params.eventId || 'ticketCreated')) || state.templates[0];

  const sampleVars: Record<string, string> = {
    customer_name: 'Verified Customer (Preview)',
    ticket_number: 'TKT-0001',
    subject: 'Order Delivery Inquiry',
    agent_name: 'Support Concierge',
    sla_hours: String(state.slaEscalationHours || 2),
    order_id: 'ORD-0001',
    courier_name: 'Courier Partner',
    awb_number: 'AWB-PREVIEW',
    store_name: storeName,
    tracking_url: resolvePublishedStoreUrl(storeId, { page: 'track.html' }),
    support_url: resolvePublishedStoreUrl(storeId, { page: 'contact.html' }),
    csat_url: resolvePublishedStoreUrl(storeId, { page: 'contact.html?rate=TKT-4092' }),
  };

  if (params.channel === 'email') {
    const subject = renderNotificationTemplatePreview(tpl.emailSubject, sampleVars);
    const bodyHtml = renderNotificationTemplatePreview(tpl.emailBody, sampleVars);
    const to = (params.recipient || state.supportEmail || state.smtp.fromEmail || 'support-test@ethereal.email').trim();

    let provider = 'ethereal_free';
    let previewUrl: string | undefined;
    let messageId = `sup_msg_${Date.now()}`;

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

    state.stats.totalSupportRepliesSent = (state.stats.totalSupportRepliesSent || 0) + 1;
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

  state.stats.totalSupportRepliesSent = (state.stats.totalSupportRepliesSent || 0) + 1;
  state.stats.lastTestedAt = new Date().toISOString();
  state.stats.lastTestChannel = params.channel;
  state.stats.lastTestProvider =
    params.channel === 'whatsapp'
      ? state.apiMcp.whatsappProviderId
      : params.channel === 'push'
        ? state.liveChatWidgetProvider
        : state.apiMcp.dltSenderHeader;
  saveState(state);

  return {
    success: true,
    channel: params.channel,
    provider: state.stats.lastTestProvider || params.channel,
    renderedBody,
    messageId: `sup_${Date.now().toString(36)}`,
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

export function buildSupportSettingsCsv(hub: SupportSettingsHubResponse): string {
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

export function buildSupportSettingsXlsxBuffer(hub: SupportSettingsHubResponse): Buffer {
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
  <sheets><sheet name="SupportSettings" sheetId="1" r:id="rId1"/></sheets>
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

export function buildSupportSettingsPdfBuffer(hub: SupportSettingsHubResponse): Buffer {
  const s = hub.state;
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB SUPPORT DESK, FREE SMTP, CHAT & TEMPLATES REPORT', bold: true, size: 11 },
    {
      text: `Store: ${hub.storeName} (${hub.storeId})   |   Generated: ${hub.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: `Support Email: ${s.supportEmail}   |   WhatsApp: ${s.whatsappNumber}   |   SLA: ${s.slaEscalationHours}h`, size: 9 },
    { text: `Bot Mode: ${s.aiBotAutonomy}   |   Widget: ${s.liveChatWidgetProvider}   |   SMTP: ${s.smtp.activeProviderId}`, size: 9 },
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
