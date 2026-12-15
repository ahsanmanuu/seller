import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';

export type TwoFactorMethod = 'authenticator' | 'sms' | 'email';

export interface SecuritySessionItem {
  id: string;
  device: string;
  location: string;
  ipMasked: string;
  lastActiveAt: string;
  current: boolean;
}

export interface SecurityAuditLogItem {
  id: string;
  action: string;
  actor: string;
  severity: 'INFO' | 'WARN' | 'CRITICAL';
  detail: string;
  timestamp: string;
}

export interface StoreSecuritySettingsState {
  storeId: string;
  twoFactorRequired: boolean;
  twoFactorMethod: TwoFactorMethod;
  sessionTimeoutMinutes: number;
  passwordMinLength: number;
  ipAllowlist: string[];
  enforceAdminApprovalForSensitiveActions: boolean;
  buyerEmailVerificationRequired: boolean;
  checkoutOtpThresholdInr: number;
  rateLimitRpm: number;
  botShieldEnabled: boolean;
  cspStrictMode: boolean;
  corsAllowedOrigins: string[];
  maskCustomerPiiInExports: boolean;
  webhookUrl: string;
  webhookSigningSecret: string;
  webhookSigningSecretMasked?: string;
  hasWebhookSecret?: boolean;
  webhookEvents: string[];
  activeSessions: SecuritySessionItem[];
  auditLogs: SecurityAuditLogItem[];
  autoSyncPublishedStores: boolean;
  syncedPublishedSlugs: string[];
  updatedAt: string;
}

export interface SecuritySettingsHubResponse {
  storeId: string;
  storeName: string;
  state: StoreSecuritySettingsState;
  kpis: {
    securityScorePercent: number;
    shieldGrade: 'A+' | 'A' | 'B' | 'C';
    twoFactorRequired: boolean;
    activeSessionsCount: number;
    botShieldEnabled: boolean;
    syncedStoresCount: number;
  };
}

const SECURITY_FILE = path.resolve(process.cwd(), 'data', 'seller-security-settings.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');
const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function maskSecret(val?: string): string | undefined {
  const clean = String(val || '').trim();
  if (!clean) return undefined;
  if (clean.length <= 6) return '••••••';
  return `${clean.slice(0, 4)}${'•'.repeat(Math.min(10, clean.length - 6))}${clean.slice(-2)}`;
}

function readAllStates(): Record<string, StoreSecuritySettingsState> {
  try {
    if (!fs.existsSync(SECURITY_FILE)) return {};
    const raw = fs.readFileSync(SECURITY_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllStates(map: Record<string, StoreSecuritySettingsState>): void {
  const dir = path.dirname(SECURITY_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(SECURITY_FILE, JSON.stringify(map, null, 2), 'utf-8');
}

function getOrCreateState(rawStoreId: string): StoreSecuritySettingsState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllStates();
  if (all[storeId]) return all[storeId];

  const now = new Date().toISOString();
  const initial: StoreSecuritySettingsState = {
    storeId,
    twoFactorRequired: true,
    twoFactorMethod: 'authenticator',
    sessionTimeoutMinutes: 30,
    passwordMinLength: 10,
    ipAllowlist: [],
    enforceAdminApprovalForSensitiveActions: true,
    buyerEmailVerificationRequired: false,
    checkoutOtpThresholdInr: 5000,
    rateLimitRpm: 120,
    botShieldEnabled: true,
    cspStrictMode: true,
    corsAllowedOrigins: [`https://${storeId}.sellerhub.in`],
    maskCustomerPiiInExports: true,
    webhookUrl: `https://api.${storeId}.in/webhooks/orders`,
    webhookSigningSecret: `whsec_${crypto.randomBytes(12).toString('hex')}`,
    webhookEvents: ['order.created', 'order.paid', 'refund.issued'],
    activeSessions: [
      {
        id: `sess_${storeId}_1`,
        device: 'Chrome on Windows 11 (Primary)',
        location: 'Mumbai, IN',
        ipMasked: '103.21.•••.42',
        lastActiveAt: now,
        current: true,
      },
      {
        id: `sess_${storeId}_2`,
        device: 'SellerHub Mobile App (iOS)',
        location: 'New Delhi, IN',
        ipMasked: '49.36.•••.18',
        lastActiveAt: now,
        current: false,
      },
    ],
    auditLogs: [
      {
        id: `aud_${Date.now()}`,
        action: 'SECURITY_BASELINE_PROVISIONED',
        actor: 'system',
        severity: 'INFO',
        detail: 'Initialized A+ Enterprise security baseline with 2FA and Bot Shield.',
        timestamp: now,
      },
    ],
    autoSyncPublishedStores: true,
    syncedPublishedSlugs: [],
    updatedAt: now,
  };

  all[storeId] = initial;
  writeAllStates(all);
  return initial;
}

function saveState(state: StoreSecuritySettingsState): void {
  const all = readAllStates();
  state.updatedAt = new Date().toISOString();
  all[state.storeId] = state;
  writeAllStates(all);
}

function sanitizeStateForClient(state: StoreSecuritySettingsState): StoreSecuritySettingsState {
  const hasSecret = Boolean(state.webhookSigningSecret && state.webhookSigningSecret.trim());
  return {
    ...state,
    webhookSigningSecret: '',
    webhookSigningSecretMasked: maskSecret(state.webhookSigningSecret),
    hasWebhookSecret: hasSecret,
  };
}

function computeSecurityScore(state: StoreSecuritySettingsState): {
  securityScorePercent: number;
  shieldGrade: 'A+' | 'A' | 'B' | 'C';
} {
  let score = 40;
  if (state.twoFactorRequired) score += 20;
  if (state.botShieldEnabled) score += 15;
  if (state.cspStrictMode) score += 10;
  if (state.enforceAdminApprovalForSensitiveActions) score += 10;
  if (state.sessionTimeoutMinutes <= 60) score += 5;
  const clamped = Math.min(100, Math.max(0, score));
  const shieldGrade: 'A+' | 'A' | 'B' | 'C' =
    clamped >= 95 ? 'A+' : clamped >= 85 ? 'A' : clamped >= 70 ? 'B' : 'C';
  return { securityScorePercent: clamped, shieldGrade };
}

async function listPublishedFoldersForStore(storeId: string): Promise<string[]> {
  const candidates = new Set<string>([storeId]);
  try {
    const current = await prisma.store.findFirst({
      where: { OR: [{ id: storeId }, { slug: storeId }] },
      select: { ownerEmail: true, ownerId: true, slug: true },
    });
    if (current?.slug) candidates.add(normalizeTenantStoreId(current.slug, storeId));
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
        if (s.slug) candidates.add(normalizeTenantStoreId(s.slug, storeId));
      }
    }
  } catch {
    // ignore DB lookup failure
  }

  const existing: string[] = [];
  for (const slug of candidates) {
    if (fs.existsSync(path.join(PUBLISHED_DIR, slug))) existing.push(slug);
  }
  return existing;
}

export function buildPublicSecurityPolicy(state: StoreSecuritySettingsState) {
  return {
    storeId: state.storeId,
    twoFactorRequired: Boolean(state.twoFactorRequired),
    sessionTimeoutMinutes: Number(state.sessionTimeoutMinutes || 30),
    buyerEmailVerificationRequired: Boolean(state.buyerEmailVerificationRequired),
    checkoutOtpThresholdInr: Number(state.checkoutOtpThresholdInr || 5000),
    rateLimitRpm: Number(state.rateLimitRpm || 120),
    botShieldEnabled: Boolean(state.botShieldEnabled),
    cspStrictMode: Boolean(state.cspStrictMode),
    corsAllowedOrigins: state.corsAllowedOrigins || [],
    updatedAt: state.updatedAt,
  };
}

export function writeSecuritySettingsToPublishedDir(rawStoreId: string, outputDir: string): void {
  try {
    const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
    const state = getOrCreateState(storeId);
    const dataDir = path.join(outputDir, 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

    const publicPolicy = buildPublicSecurityPolicy(state);
    fs.writeFileSync(
      path.join(dataDir, 'security-settings.json'),
      JSON.stringify(publicPolicy, null, 2),
      'utf-8'
    );

    const settingsPath = path.join(dataDir, 'settings.json');
    if (fs.existsSync(settingsPath)) {
      try {
        const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
        settingsJson.security = publicPolicy;
        fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
      } catch {
        // ignore
      }
    }
  } catch (err) {
    console.warn('[SecuritySettingsService] Failed to write published security-settings.json:', err);
  }
}

function syncSecuritySettingsToBuilderBlueprintSilently(state: StoreSecuritySettingsState): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${state.storeId}.json`);
    if (!fs.existsSync(bpPath)) return;
    const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
    bp.security = buildPublicSecurityPolicy(state);
    fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
  } catch {
    // non-blocking builder blueprint sync
  }
}

async function syncSecuritySettingsToSupabaseSilently(state: StoreSecuritySettingsState): Promise<void> {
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
          security_settings: safeState,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
  } catch {
    // Non-blocking silent sync
  }
}

export async function syncSecuritySettingsToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const slugs = await listPublishedFoldersForStore(storeId);
  for (const slug of slugs) {
    writeSecuritySettingsToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
  }
  state.syncedPublishedSlugs = slugs;
  saveState(state);
  syncSecuritySettingsToBuilderBlueprintSilently(state);
  void syncSecuritySettingsToSupabaseSilently(state);
  return slugs;
}

export async function getSecuritySettingsHub(rawStoreId: string): Promise<SecuritySettingsHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  let storeName = storeId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  try {
    const store = await prisma.store.findFirst({
      where: { OR: [{ id: storeId }, { slug: storeId }] },
      select: { name: true },
    });
    if (store?.name) storeName = store.name;
  } catch {
    // ignore
  }

  const { securityScorePercent, shieldGrade } = computeSecurityScore(state);
  return {
    storeId,
    storeName,
    state: sanitizeStateForClient(state),
    kpis: {
      securityScorePercent,
      shieldGrade,
      twoFactorRequired: state.twoFactorRequired,
      activeSessionsCount: state.activeSessions.length,
      botShieldEnabled: state.botShieldEnabled,
      syncedStoresCount: (state.syncedPublishedSlugs || []).length,
    },
  };
}

export async function updateSecuritySettingsConfiguration(
  rawStoreId: string,
  patch: Partial<StoreSecuritySettingsState>
): Promise<{ state: StoreSecuritySettingsState; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);

  if (typeof patch.twoFactorRequired === 'boolean') state.twoFactorRequired = patch.twoFactorRequired;
  if (patch.twoFactorMethod) state.twoFactorMethod = patch.twoFactorMethod;
  if (patch.sessionTimeoutMinutes !== undefined) {
    state.sessionTimeoutMinutes = Math.max(5, Math.min(1440, Number(patch.sessionTimeoutMinutes || 30)));
  }
  if (patch.passwordMinLength !== undefined) {
    state.passwordMinLength = Math.max(8, Math.min(32, Number(patch.passwordMinLength || 10)));
  }
  if (Array.isArray(patch.ipAllowlist)) {
    state.ipAllowlist = patch.ipAllowlist.map((ip) => String(ip).trim()).filter(Boolean);
  }
  if (typeof patch.enforceAdminApprovalForSensitiveActions === 'boolean') {
    state.enforceAdminApprovalForSensitiveActions = patch.enforceAdminApprovalForSensitiveActions;
  }
  if (typeof patch.buyerEmailVerificationRequired === 'boolean') {
    state.buyerEmailVerificationRequired = patch.buyerEmailVerificationRequired;
  }
  if (patch.checkoutOtpThresholdInr !== undefined) {
    state.checkoutOtpThresholdInr = Math.max(0, Number(patch.checkoutOtpThresholdInr || 0));
  }
  if (patch.rateLimitRpm !== undefined) {
    state.rateLimitRpm = Math.max(10, Math.min(5000, Number(patch.rateLimitRpm || 120)));
  }
  if (typeof patch.botShieldEnabled === 'boolean') state.botShieldEnabled = patch.botShieldEnabled;
  if (typeof patch.cspStrictMode === 'boolean') state.cspStrictMode = patch.cspStrictMode;
  if (Array.isArray(patch.corsAllowedOrigins)) {
    state.corsAllowedOrigins = patch.corsAllowedOrigins.map((o) => String(o).trim()).filter(Boolean);
  }
  if (typeof patch.maskCustomerPiiInExports === 'boolean') {
    state.maskCustomerPiiInExports = patch.maskCustomerPiiInExports;
  }
  if (patch.webhookUrl !== undefined) state.webhookUrl = String(patch.webhookUrl || '').trim();
  if (patch.webhookSigningSecret && !String(patch.webhookSigningSecret).includes('•')) {
    state.webhookSigningSecret = String(patch.webhookSigningSecret).trim();
  }
  if (Array.isArray(patch.webhookEvents)) {
    state.webhookEvents = patch.webhookEvents.map((e) => String(e).trim()).filter(Boolean);
  }
  if (typeof patch.autoSyncPublishedStores === 'boolean') {
    state.autoSyncPublishedStores = patch.autoSyncPublishedStores;
  }

  state.auditLogs = [
    {
      id: `aud_${Date.now()}`,
      action: 'SECURITY_POLICY_UPDATED',
      actor: 'seller',
      severity: 'INFO' as const,
      detail: `Updated security policy (2FA=${state.twoFactorRequired}, BotShield=${state.botShieldEnabled}, Timeout=${state.sessionTimeoutMinutes}m).`,
      timestamp: new Date().toISOString(),
    },
    ...(state.auditLogs || []),
  ].slice(0, 50);

  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncSecuritySettingsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { state: sanitizeStateForClient(state), syncedSlugs };
}

export async function rotateWebhookSigningSecret(
  rawStoreId: string
): Promise<{ state: StoreSecuritySettingsState; rotatedSecretOnce: string; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const newSecret = `whsec_${crypto.randomBytes(16).toString('hex')}`;
  state.webhookSigningSecret = newSecret;
  state.auditLogs = [
    {
      id: `aud_${Date.now()}`,
      action: 'WEBHOOK_SECRET_ROTATED',
      actor: 'seller',
      severity: 'WARN' as const,
      detail: 'Outbound webhook signing secret rotated.',
      timestamp: new Date().toISOString(),
    },
    ...(state.auditLogs || []),
  ].slice(0, 50);
  saveState(state);
  const syncedSlugs = await syncSecuritySettingsToSellerPublishedStores(storeId);
  return { state: sanitizeStateForClient(state), rotatedSecretOnce: newSecret, syncedSlugs };
}

export async function revokeSecuritySession(
  rawStoreId: string,
  sessionId: string
): Promise<{ state: StoreSecuritySettingsState }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  state.activeSessions = (state.activeSessions || []).filter((s) => s.id !== sessionId || s.current);
  state.auditLogs = [
    {
      id: `aud_${Date.now()}`,
      action: 'SESSION_REVOKED',
      actor: 'seller',
      severity: 'WARN' as const,
      detail: `Revoked session ${sessionId}.`,
      timestamp: new Date().toISOString(),
    },
    ...(state.auditLogs || []),
  ].slice(0, 50);
  saveState(state);
  return { state: sanitizeStateForClient(state) };
}

export function getBuyerSecurityPolicy(rawStoreId: string) {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  return {
    storeId: state.storeId,
    buyerEmailVerificationRequired: Boolean(state.buyerEmailVerificationRequired),
    checkoutOtpThresholdInr: Number(state.checkoutOtpThresholdInr || 5000),
    botShieldEnabled: Boolean(state.botShieldEnabled),
    cspStrictMode: Boolean(state.cspStrictMode),
    rateLimitRpm: Number(state.rateLimitRpm || 120),
    updatedAt: state.updatedAt,
  };
}

export async function getAdminSecurityOverview() {
  const all = readAllStates();
  const stores = Object.values(all).map((st) => {
    const { securityScorePercent, shieldGrade } = computeSecurityScore(st);
    return {
      storeId: st.storeId,
      securityScorePercent,
      shieldGrade,
      twoFactorRequired: Boolean(st.twoFactorRequired),
      botShieldEnabled: Boolean(st.botShieldEnabled),
      cspStrictMode: Boolean(st.cspStrictMode),
      sessionTimeoutMinutes: Number(st.sessionTimeoutMinutes || 30),
      activeSessionsCount: (st.activeSessions || []).length,
      syncedStoresCount: (st.syncedPublishedSlugs || []).length,
      updatedAt: st.updatedAt,
    };
  });
  const avgSecurityScore =
    stores.length > 0
      ? Math.round(stores.reduce((acc, s) => acc + s.securityScorePercent, 0) / stores.length)
      : 0;
  return {
    totalStoresConfigured: stores.length,
    storesWith2FaCount: stores.filter((s) => s.twoFactorRequired).length,
    storesWithBotShieldCount: stores.filter((s) => s.botShieldEnabled).length,
    avgSecurityScore,
    stores,
  };
}
