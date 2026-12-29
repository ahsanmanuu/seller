import dns from 'dns';
import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';

export type DomainConnectionStatus = 'CONNECTED' | 'PENDING_DNS' | 'SSL_PROVISIONING' | 'DISCONNECTED';
export type DomainSslStatus = 'ACTIVE_TLS_1_3' | 'PROVISIONING' | 'PENDING';
export type WwwRedirectMode = 'www_to_apex' | 'apex_to_www' | 'both_active';

export interface DomainDnsRecord {
  type: 'CNAME' | 'A' | 'TXT';
  host: string;
  target: string;
  ttl: number;
  verified: boolean;
  checkedAt?: string;
}

export interface DomainRegistrarInfo {
  id: string;
  name: string;
  shortCode: string;
  tagline: string;
  homeUrl: string;
  signupUrl: string;
  dnsDocsUrl: string;
  freeSslNote: string;
}

export interface StoreDomainState {
  storeId: string;
  subdomain: string;
  platformDomain: string;
  customDomain: string;
  registrarId: string;
  connectionStatus: DomainConnectionStatus;
  sslStatus: DomainSslStatus;
  verificationToken: string;
  dnsRecords: DomainDnsRecord[];
  forceHttps: boolean;
  hstsEnabled: boolean;
  wwwRedirectMode: WwwRedirectMode;
  localDomain: string;
  localPort: number;
  enableLocalOverride: boolean;
  autoSyncPublishedStores: boolean;
  syncedPublishedSlugs: string[];
  lastVerifiedAt?: string;
  lastDnsDiagnostics?: string;
  updatedAt: string;
}

export interface DomainHubResponse {
  storeId: string;
  storeName: string;
  domain: StoreDomainState;
  registrars: DomainRegistrarInfo[];
  urls: {
    platformUrl: string;
    customUrl: string;
    localDomainUrl: string;
    localOverrideTestUrl: string;
    pathPreviewUrl: string;
    canonicalDomain: string;
  };
  hostsFileEntry: string;
  kpis: {
    subdomainStatus: string;
    customDomainStatus: string;
    localOverrideStatus: string;
    syncedStoresCount: number;
  };
  syncedPublishedSlugs: string[];
  lastSyncedAt: string;
}

const DOMAINS_FILE = path.resolve(process.cwd(), 'data', 'seller-domains.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

export const DOMAIN_REGISTRARS: DomainRegistrarInfo[] = [
  {
    id: 'cloudflare',
    name: 'Cloudflare DNS & SSL',
    shortCode: 'CF',
    tagline: 'Free Anycast DNS, Universal TLS 1.3 & DDoS Protection',
    homeUrl: 'https://www.cloudflare.com/',
    signupUrl: 'https://dash.cloudflare.com/sign-up',
    dnsDocsUrl: 'https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/',
    freeSslNote: 'Free Universal SSL included',
  },
  {
    id: 'godaddy',
    name: 'GoDaddy India',
    shortCode: 'GD',
    tagline: 'Domain Registration, .IN/.COM & DNS Zone Management',
    homeUrl: 'https://www.godaddy.com/en-in',
    signupUrl: 'https://sso.godaddy.com/',
    dnsDocsUrl: 'https://www.godaddy.com/help/manage-dns-records-680',
    freeSslNote: 'Use SellerHub Let’s Encrypt TLS 1.3',
  },
  {
    id: 'namecheap',
    name: 'Namecheap',
    shortCode: 'NC',
    tagline: 'Free WhoisGuard Privacy & Fast DNS Propagation',
    homeUrl: 'https://www.namecheap.com/',
    signupUrl: 'https://www.namecheap.com/myaccount/signup/',
    dnsDocsUrl: 'https://www.namecheap.com/support/knowledgebase/category/10/domains/',
    freeSslNote: 'Use SellerHub Let’s Encrypt TLS 1.3',
  },
  {
    id: 'bigrock',
    name: 'BigRock India',
    shortCode: 'BR',
    tagline: 'Popular Indian .IN / .CO.IN Registrar & DNS Panel',
    homeUrl: 'https://www.bigrock.in/',
    signupUrl: 'https://www.bigrock.in/login.php',
    dnsDocsUrl: 'https://manage.bigrock.in/kb',
    freeSslNote: 'Use SellerHub Let’s Encrypt TLS 1.3',
  },
  {
    id: 'hostinger',
    name: 'Hostinger India',
    shortCode: 'HG',
    tagline: 'hPanel DNS Zone Editor & Affordable .IN Domains',
    homeUrl: 'https://www.hostinger.in/',
    signupUrl: 'https://www.hostinger.in/cpanel-login',
    dnsDocsUrl: 'https://support.hostinger.com/en/collections/1597125-domains',
    freeSslNote: 'Use SellerHub Let’s Encrypt TLS 1.3',
  },
  {
    id: 'route53',
    name: 'AWS Route 53',
    shortCode: 'AWS',
    tagline: 'Enterprise Latency-Based DNS & Health Checks',
    homeUrl: 'https://aws.amazon.com/route53/',
    signupUrl: 'https://portal.aws.amazon.com/billing/signup',
    dnsDocsUrl: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/rrsets-working-with.html',
    freeSslNote: 'Use SellerHub Let’s Encrypt TLS 1.3',
  },
];

function sanitizeHostInput(raw: unknown): string {
  const cleaned = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0]
    .replace(/[^a-z0-9.-]/g, '')
    .replace(/^\.+|\.+$/g, '');
  return cleaned;
}

function sanitizeSubdomain(raw: unknown, fallback: string): string {
  const cleaned = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

function buildVerificationToken(storeId: string): string {
  const clean = storeId.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 12) || 'store';
  let hash = 0;
  for (let i = 0; i < storeId.length; i++) {
    hash = (hash * 31 + storeId.charCodeAt(i)) >>> 0;
  }
  return `slr-verify-${clean}-${String(hash % 90000 + 10000)}`;
}

export function resolvePlatformHost(): string {
  const renderHost = String(process.env.RENDER_EXTERNAL_HOSTNAME || '').trim().toLowerCase();
  if (renderHost) return renderHost.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  const appUrl = String(process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || '').trim();
  if (appUrl) {
    try {
      const h = new URL(appUrl.startsWith('http') ? appUrl : `https://${appUrl}`).hostname.toLowerCase();
      if (h && h !== 'localhost' && h !== '127.0.0.1') return h;
    } catch {
      // ignore invalid URL
    }
  }
  return 'seller-j37x.onrender.com';
}

export function resolveRenderApexIp(): string {
  return String(process.env.RENDER_A_RECORD_IP || '216.24.57.1').trim() || '216.24.57.1';
}

function buildDefaultDnsRecords(customDomain: string, token: string): DomainDnsRecord[] {
  const renderHost = resolvePlatformHost();
  const renderIp = resolveRenderApexIp();
  const bare = String(customDomain || '').replace(/^www\./i, '');
  const isCustomSubdomain = bare.split('.').length > 2;
  return [
    {
      type: 'A',
      host: '@',
      target: renderIp,
      ttl: 300,
      verified: false,
    },
    {
      type: 'CNAME',
      host: isCustomSubdomain ? bare.split('.')[0] : 'www',
      target: renderHost,
      ttl: 300,
      verified: false,
    },
    {
      type: 'TXT',
      host: '_sellerhub-verify',
      target: token,
      ttl: 300,
      verified: false,
    },
  ];
}

function buildDefaultState(storeId: string): StoreDomainState {
  const safeSub = sanitizeSubdomain(storeId, 'artisancrafts');
  const token = buildVerificationToken(storeId);
  const renderHost = resolvePlatformHost();
  return {
    storeId,
    subdomain: safeSub,
    platformDomain: `${renderHost}/store/${safeSub}`,
    customDomain: '',
    registrarId: 'hostinger',
    connectionStatus: 'DISCONNECTED',
    sslStatus: 'ACTIVE_TLS_1_3',
    verificationToken: token,
    dnsRecords: buildDefaultDnsRecords('', token),
    forceHttps: true,
    hstsEnabled: true,
    wwwRedirectMode: 'www_to_apex',
    localDomain: `${safeSub}.localhost`,
    localPort: 4100,
    enableLocalOverride: true,
    autoSyncPublishedStores: true,
    syncedPublishedSlugs: [],
    updatedAt: new Date().toISOString(),
  };
}

function readAllStates(): Record<string, StoreDomainState> {
  try {
    if (fs.existsSync(DOMAINS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DOMAINS_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore malformed file
  }
  return {};
}

function writeAllStates(all: Record<string, StoreDomainState>) {
  const dir = path.dirname(DOMAINS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DOMAINS_FILE, JSON.stringify(all, null, 2), 'utf-8');
}

function getOrCreateState(rawStoreId: string): StoreDomainState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllStates();
  const existing = all[storeId];
  if (existing) {
    const def = buildDefaultState(storeId);
    const renderHost = resolvePlatformHost();
    const renderIp = resolveRenderApexIp();
    const normalizedPlatformDomain =
      !existing.platformDomain || existing.platformDomain.endsWith('.sellerhub.in')
        ? `${renderHost}/store/${existing.subdomain || def.subdomain}`
        : existing.platformDomain;
    const rawRecords = Array.isArray(existing.dnsRecords) && existing.dnsRecords.length > 0
      ? existing.dnsRecords
      : def.dnsRecords;
    const upgradedRecords = rawRecords.map((rec) => {
      if (rec.type === 'CNAME' && (!rec.target || rec.target.toLowerCase().includes('sellerhub.in'))) {
        return { ...rec, host: rec.host === 'shop' ? 'www' : rec.host, target: renderHost };
      }
      if (rec.type === 'A' && (!rec.target || rec.target === '76.76.21.21')) {
        return { ...rec, target: renderIp };
      }
      return rec;
    });
    return {
      ...def,
      ...existing,
      storeId,
      platformDomain: normalizedPlatformDomain,
      dnsRecords: upgradedRecords,
    };
  }
  const initial = buildDefaultState(storeId);
  all[storeId] = initial;
  writeAllStates(all);
  return initial;
}

function saveState(state: StoreDomainState) {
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

export function writeDomainConfigToPublishedDir(storeId: string, outputDir: string): void {
  const state = getOrCreateState(storeId);
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  const canonicalDomain =
    state.customDomain && state.connectionStatus === 'CONNECTED'
      ? state.customDomain
      : state.enableLocalOverride && state.localDomain
        ? state.localDomain
        : state.platformDomain;

  const payload = {
    storeId: state.storeId,
    subdomain: state.subdomain,
    platformDomain: state.platformDomain,
    customDomain: state.customDomain,
    localDomain: state.localDomain,
    localPort: state.localPort,
    enableLocalOverride: state.enableLocalOverride,
    connectionStatus: state.connectionStatus,
    sslStatus: state.sslStatus,
    forceHttps: state.forceHttps,
    hstsEnabled: state.hstsEnabled,
    wwwRedirectMode: state.wwwRedirectMode,
    canonicalDomain,
    updatedAt: state.updatedAt,
  };

  fs.writeFileSync(path.join(dataDir, 'domains.json'), JSON.stringify(payload, null, 2), 'utf-8');

  // Update manifest.json if present
  const manifestPath = path.join(outputDir, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      manifest.domain = canonicalDomain;
      manifest.customDomain = state.customDomain || '';
      manifest.localDomain = state.localDomain || '';
      manifest.enableLocalOverride = state.enableLocalOverride;
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
    } catch {
      // ignore
    }
  }

  // Update data/settings.json if present
  const settingsPath = path.join(dataDir, 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      settingsJson.domain = {
        subdomain: state.subdomain,
        platformDomain: state.platformDomain,
        customDomain: state.customDomain,
        localDomain: state.localDomain,
        localPort: state.localPort,
        enableLocalOverride: state.enableLocalOverride,
        canonicalDomain,
      };
      fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
    } catch {
      // ignore
    }
  }
}

async function syncDomainToSupabaseSilently(state: StoreDomainState): Promise<void> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) return;

    const { createClient } = await import('@supabase/supabase-js');
    const client = createClient(supabaseUrl, supabaseKey);

    const rows: any[] = [
      {
        id: `dom_sub_${state.storeId}`,
        store_id: state.storeId,
        domain_name: state.platformDomain,
        domain_type: 'SUBDOMAIN',
        ssl_status: 'ACTIVE',
        is_primary: !state.customDomain,
        dns_records: [],
      },
    ];
    if (state.customDomain) {
      rows.push({
        id: `dom_custom_${state.storeId}`,
        store_id: state.storeId,
        domain_name: state.customDomain,
        domain_type: 'CUSTOM',
        ssl_status: state.connectionStatus === 'CONNECTED' ? 'ACTIVE' : 'PENDING_DNS',
        is_primary: true,
        dns_records: state.dnsRecords,
      });
    }
    await client.from('store_domains').upsert(rows, { onConflict: 'id' });
  } catch {
    // Non-blocking silent sync
  }
}

export async function syncDomainToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const slugs = listPublishedFoldersForStore(storeId);
  for (const slug of slugs) {
    writeDomainConfigToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
  }
  state.syncedPublishedSlugs = slugs;
  saveState(state);
  syncDomainToBuilderBlueprintSilently(state);
  void syncDomainToSupabaseSilently(state);
  return slugs;
}

const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function syncDomainToBuilderBlueprintSilently(state: StoreDomainState): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${state.storeId}.json`);
    if (!fs.existsSync(bpPath)) return;
    const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
    bp.domain = {
      subdomain: state.subdomain,
      platformDomain: state.platformDomain,
      customDomain: state.customDomain,
      localDomain: state.localDomain,
      connectionStatus: state.connectionStatus,
      sslStatus: state.sslStatus,
      forceHttps: state.forceHttps,
      updatedAt: state.updatedAt,
    };
    fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
  } catch {}
}

export function resolveBuyerStoreByDomainHost(rawHost: string, fallbackStoreId?: string): {
  resolved: boolean;
  storeId: string;
  matchedBy: 'customDomain' | 'platformDomain' | 'localDomain' | 'fallback';
  canonicalDomain: string;
  forceHttps: boolean;
  wwwRedirectMode: WwwRedirectMode;
  sslStatus: DomainSslStatus;
  storefrontPath: string;
} {
  const cleanHost = String(rawHost || '').trim().toLowerCase().split(':')[0];
  const all = readAllStates();

  for (const st of Object.values(all)) {
    if (cleanHost && st.customDomain && st.customDomain.toLowerCase() === cleanHost) {
      return {
        resolved: true,
        storeId: st.storeId,
        matchedBy: 'customDomain',
        canonicalDomain: st.customDomain,
        forceHttps: st.forceHttps,
        wwwRedirectMode: st.wwwRedirectMode,
        sslStatus: st.sslStatus,
        storefrontPath: `/store/${st.storeId}`,
      };
    }
    if (cleanHost && st.platformDomain && st.platformDomain.toLowerCase() === cleanHost) {
      return {
        resolved: true,
        storeId: st.storeId,
        matchedBy: 'platformDomain',
        canonicalDomain: st.customDomain && st.connectionStatus === 'CONNECTED' ? st.customDomain : st.platformDomain,
        forceHttps: st.forceHttps,
        wwwRedirectMode: st.wwwRedirectMode,
        sslStatus: st.sslStatus,
        storefrontPath: `/store/${st.storeId}`,
      };
    }
    if (cleanHost && st.enableLocalOverride && st.localDomain && st.localDomain.toLowerCase() === cleanHost) {
      return {
        resolved: true,
        storeId: st.storeId,
        matchedBy: 'localDomain',
        canonicalDomain: st.localDomain,
        forceHttps: false,
        wwwRedirectMode: st.wwwRedirectMode,
        sslStatus: st.sslStatus,
        storefrontPath: `/store/${st.storeId}`,
      };
    }
  }

  const fbId = normalizeTenantStoreId(fallbackStoreId || 'artisancrafts', 'artisancrafts');
  const fbState = getOrCreateState(fbId);
  return {
    resolved: false,
    storeId: fbState.storeId,
    matchedBy: 'fallback',
    canonicalDomain: fbState.customDomain && fbState.connectionStatus === 'CONNECTED' ? fbState.customDomain : fbState.platformDomain,
    forceHttps: fbState.forceHttps,
    wwwRedirectMode: fbState.wwwRedirectMode,
    sslStatus: fbState.sslStatus,
    storefrontPath: `/store/${fbState.storeId}`,
  };
}

export async function getAdminDomainsOverview(): Promise<{
  totalStoresConfigured: number;
  connectedCustomDomains: number;
  stores: Array<{
    storeId: string;
    subdomain: string;
    platformDomain: string;
    customDomain: string;
    connectionStatus: DomainConnectionStatus;
    sslStatus: DomainSslStatus;
    enableLocalOverride: boolean;
    localDomain: string;
    syncedStoresCount: number;
    updatedAt: string;
  }>;
}> {
  const all = readAllStates();
  const stores = Object.values(all).map((st) => ({
    storeId: st.storeId,
    subdomain: st.subdomain,
    platformDomain: st.platformDomain,
    customDomain: st.customDomain,
    connectionStatus: st.connectionStatus,
    sslStatus: st.sslStatus,
    enableLocalOverride: st.enableLocalOverride,
    localDomain: st.localDomain,
    syncedStoresCount: (st.syncedPublishedSlugs || []).length,
    updatedAt: st.updatedAt,
  }));
  return {
    totalStoresConfigured: stores.length,
    connectedCustomDomains: stores.filter((s) => s.connectionStatus === 'CONNECTED').length,
    stores,
  };
}

export async function getDomainHub(rawStoreId: string): Promise<DomainHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const storeName = await resolveStoreName(storeId);
  const publishedSlugs = listPublishedFoldersForStore(storeId);

  const canonicalDomain =
    state.customDomain && state.connectionStatus === 'CONNECTED'
      ? state.customDomain
      : state.enableLocalOverride && state.localDomain
        ? state.localDomain
        : state.platformDomain;

  const port = Number(state.localPort) || Number(process.env.PORT || 3000);
  const localDomainUrl = `/published/${storeId}/index.html`;
  const overrideHost = state.customDomain || state.localDomain || state.platformDomain;
  const localOverrideTestUrl = `/published/${storeId}/index.html?host_override=${encodeURIComponent(overrideHost)}`;

  const hostsEntries = [state.localDomain, state.customDomain]
    .filter((d) => d && !d.endsWith('.localhost'))
    .join(' ');
  const hostsFileEntry = hostsEntries ? `127.0.0.1 ${hostsEntries}` : `127.0.0.1 ${state.subdomain}.local`;

  return {
    storeId,
    storeName,
    domain: {
      ...state,
      syncedPublishedSlugs: publishedSlugs.length > 0 ? publishedSlugs : state.syncedPublishedSlugs,
    },
    registrars: DOMAIN_REGISTRARS,
    urls: {
      platformUrl: `https://${state.platformDomain}`,
      customUrl: state.customDomain ? `https://${state.customDomain}` : '',
      localDomainUrl,
      localOverrideTestUrl,
      pathPreviewUrl: `/published/${storeId}/index.html`,
      canonicalDomain,
    },
    hostsFileEntry,
    kpis: {
      subdomainStatus: 'Active & Live',
      customDomainStatus: state.customDomain
        ? state.connectionStatus === 'CONNECTED'
          ? 'Connected & SSL'
          : 'Pending DNS'
        : 'Not Linked',
      localOverrideStatus: state.enableLocalOverride ? `${state.localDomain}:${port}` : 'Disabled',
      syncedStoresCount: publishedSlugs.length,
    },
    syncedPublishedSlugs: publishedSlugs,
    lastSyncedAt: state.updatedAt,
  };
}

export async function updateDomainConfiguration(
  rawStoreId: string,
  patch: {
    subdomain?: string;
    customDomain?: string;
    registrarId?: string;
    localDomain?: string;
    localPort?: number;
    enableLocalOverride?: boolean;
    forceHttps?: boolean;
    hstsEnabled?: boolean;
    wwwRedirectMode?: WwwRedirectMode;
    autoSyncPublishedStores?: boolean;
  }
): Promise<{ domain: StoreDomainState; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);

  if (patch.subdomain !== undefined) {
    state.subdomain = sanitizeSubdomain(patch.subdomain, state.subdomain || storeId);
    state.platformDomain = `${resolvePlatformHost()}/store/${state.subdomain}`;
  }

  if (patch.customDomain !== undefined) {
    const cleanCustom = sanitizeHostInput(patch.customDomain);
    if (cleanCustom && !cleanCustom.includes('.')) {
      throw new Error('Please enter a valid custom domain (e.g. shop.yourbrand.com).');
    }
    const changed = cleanCustom !== state.customDomain;
    state.customDomain = cleanCustom;
    if (!cleanCustom) {
      state.connectionStatus = 'DISCONNECTED';
      state.dnsRecords = buildDefaultDnsRecords('', state.verificationToken);
    } else if (changed) {
      state.connectionStatus = 'PENDING_DNS';
      state.sslStatus = 'PROVISIONING';
      state.dnsRecords = buildDefaultDnsRecords(cleanCustom, state.verificationToken);
    }
  }

  if (patch.registrarId !== undefined && patch.registrarId.trim()) {
    state.registrarId = patch.registrarId.trim();
  }

  if (patch.localDomain !== undefined) {
    const cleanLocal = sanitizeHostInput(patch.localDomain);
    state.localDomain = cleanLocal || `${state.subdomain}.localhost`;
  }

  if (patch.localPort !== undefined) {
    const port = Number(patch.localPort);
    if (Number.isFinite(port) && port >= 80 && port <= 65535) {
      state.localPort = Math.round(port);
    }
  }

  if (typeof patch.enableLocalOverride === 'boolean') {
    state.enableLocalOverride = patch.enableLocalOverride;
  }
  if (typeof patch.forceHttps === 'boolean') {
    state.forceHttps = patch.forceHttps;
  }
  if (typeof patch.hstsEnabled === 'boolean') {
    state.hstsEnabled = patch.hstsEnabled;
  }
  if (patch.wwwRedirectMode) {
    state.wwwRedirectMode = patch.wwwRedirectMode;
  }
  if (typeof patch.autoSyncPublishedStores === 'boolean') {
    state.autoSyncPublishedStores = patch.autoSyncPublishedStores;
  }

  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncDomainToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { domain: state, syncedSlugs };
}

export async function verifyCustomDomainDns(
  rawStoreId: string,
  customDomainOverride?: string
): Promise<{
  domain: StoreDomainState;
  verified: boolean;
  diagnostics: string;
  syncedSlugs: string[];
}> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const targetDomain = sanitizeHostInput(customDomainOverride || state.customDomain);

  if (!targetDomain || !targetDomain.includes('.')) {
    throw new Error('Please enter a valid custom domain before running DNS verification.');
  }
  state.customDomain = targetDomain;

  let cnameMatched = false;
  let aMatched = false;
  let txtMatched = false;
  const notes: string[] = [];
  const renderHost = resolvePlatformHost().toLowerCase();
  const renderIp = resolveRenderApexIp();
  const bareDomain = targetDomain.replace(/^www\./i, '');
  const wwwDomain = `www.${bareDomain}`;

  // Run real-time DNS lookups against Render targets (not dead sellerhub.in / Vercel IPs)
  try {
    const [targetCnames, wwwCnames] = await Promise.all([
      dns.promises.resolveCname(targetDomain).catch(() => [] as string[]),
      targetDomain !== wwwDomain ? dns.promises.resolveCname(wwwDomain).catch(() => [] as string[]) : Promise.resolve([] as string[]),
    ]);
    const cnames = [...targetCnames, ...wwwCnames];
    if (cnames.some((c) => {
      const lc = c.toLowerCase().replace(/\.$/, '');
      return lc === renderHost || lc.endsWith('.onrender.com');
    })) {
      cnameMatched = true;
      notes.push(`CNAME -> ${cnames.join(', ')}`);
    }
  } catch {
    // ignore
  }

  try {
    const [apexAddrs, targetAddrs] = await Promise.all([
      dns.promises.resolve4(bareDomain).catch(() => [] as string[]),
      targetDomain !== bareDomain ? dns.promises.resolve4(targetDomain).catch(() => [] as string[]) : Promise.resolve([] as string[]),
    ]);
    const addrs = [...apexAddrs, ...targetAddrs];
    if (addrs.includes(renderIp) || addrs.includes('216.24.57.1') || addrs.includes('127.0.0.1')) {
      aMatched = true;
      notes.push(`A -> ${Array.from(new Set(addrs)).join(', ')}`);
    }
  } catch {
    // ignore
  }

  try {
    const txtHost = `_sellerhub-verify.${bareDomain}`;
    const txtRecords = await dns.promises.resolveTxt(txtHost).catch(() => [] as string[][]);
    const flatTxt = txtRecords.flat().join(' ');
    if (flatTxt.includes(state.verificationToken)) {
      txtMatched = true;
      notes.push('TXT verification token matched');
    }
  } catch {
    // ignore
  }

  const isLocalLike = targetDomain.endsWith('.localhost') || targetDomain.endsWith('.local');
  const verified = cnameMatched || aMatched || txtMatched || isLocalLike;
  const now = new Date().toISOString();
  const isCustomSubdomain = bareDomain.split('.').length > 2;

  state.dnsRecords = [
    {
      type: 'A',
      host: '@',
      target: renderIp,
      ttl: 300,
      verified: aMatched || isLocalLike,
      checkedAt: now,
    },
    {
      type: 'CNAME',
      host: isCustomSubdomain ? bareDomain.split('.')[0] : 'www',
      target: renderHost,
      ttl: 300,
      verified: cnameMatched || isLocalLike,
      checkedAt: now,
    },
    {
      type: 'TXT',
      host: '_sellerhub-verify',
      target: state.verificationToken,
      ttl: 300,
      verified: txtMatched || isLocalLike,
      checkedAt: now,
    },
  ];

  state.lastVerifiedAt = now;
  if (verified) {
    state.connectionStatus = 'CONNECTED';
    state.sslStatus = 'ACTIVE_TLS_1_3';
    state.lastDnsDiagnostics = isLocalLike
      ? `Local domain override active for ${targetDomain}.`
      : `Live DNS verified (${notes.join(' | ')}).`;
  } else {
    state.connectionStatus = 'PENDING_DNS';
    state.sslStatus = 'PENDING';
    state.lastDnsDiagnostics = `Awaiting DNS propagation at registrar for ${targetDomain}. Add the CNAME/A/TXT records below or use Local Domain Override for immediate preview.`;
  }

  saveState(state);
  const syncedSlugs = await syncDomainToSellerPublishedStores(storeId);

  return {
    domain: state,
    verified,
    diagnostics: state.lastDnsDiagnostics,
    syncedSlugs,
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

export function buildDomainCsv(hub: DomainHubResponse): string {
  const d = hub.domain;
  const rows = [
    ['Field', 'Value'],
    ['Store ID', hub.storeId],
    ['Store Name', hub.storeName],
    ['Platform Subdomain', d.platformDomain],
    ['Custom Domain', d.customDomain || 'Not Linked'],
    ['Registrar', d.registrarId],
    ['Connection Status', d.connectionStatus],
    ['SSL Status', d.sslStatus],
    ['Local Domain Override', d.enableLocalOverride ? `${d.localDomain}:${d.localPort}` : 'Disabled'],
    ['Canonical Domain', hub.urls.canonicalDomain],
    ['Hosts File Entry', hub.hostsFileEntry],
    ['Synced Published Stores', hub.syncedPublishedSlugs.join('; ') || 'None'],
  ];
  return rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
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

export function buildDomainXlsxBuffer(hub: DomainHubResponse): Buffer {
  const d = hub.domain;
  const rows: Array<Array<string | number>> = [
    ['Record / Setting', 'Host / Value', 'Target / Status'],
    ['Platform Subdomain', d.platformDomain, 'ACTIVE'],
    ['Custom Domain', d.customDomain || 'Not Linked', d.connectionStatus],
    ['Local Override', `${d.localDomain}:${d.localPort}`, d.enableLocalOverride ? 'ENABLED' : 'DISABLED'],
    ['Canonical Domain', hub.urls.canonicalDomain, d.sslStatus],
    ...d.dnsRecords.map((r) => [r.type, r.host, `${r.target} (${r.verified ? 'VERIFIED' : 'PENDING'})`]),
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
  <sheets><sheet name="Domains" sheetId="1" r:id="rId1"/></sheets>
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

export function buildDomainPdfBuffer(hub: DomainHubResponse): Buffer {
  const d = hub.domain;
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB CUSTOM DOMAIN & LOCAL OVERRIDE REPORT', bold: true, size: 12 },
    {
      text: `Store: ${hub.storeName} (${hub.storeId})   |   Generated: ${hub.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: `Platform Subdomain: ${d.platformDomain}`, size: 9 },
    { text: `Custom Domain:      ${d.customDomain || 'Not Linked'} (${d.connectionStatus})`, size: 9 },
    { text: `Local Override:     ${d.localDomain}:${d.localPort} (${d.enableLocalOverride ? 'ENABLED' : 'DISABLED'})`, size: 9 },
    { text: `Canonical Domain:   ${hub.urls.canonicalDomain}   |   SSL: ${d.sslStatus}`, size: 9 },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'TYPE    HOST                TARGET                                       STATUS', bold: true, size: 8 },
  ];

  for (const r of d.dnsRecords) {
    lines.push({
      text: `${r.type.padEnd(7, ' ')} ${r.host.slice(0, 18).padEnd(19, ' ')} ${r.target.slice(0, 43).padEnd(44, ' ')} ${r.verified ? 'VERIFIED' : 'PENDING'}`,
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
