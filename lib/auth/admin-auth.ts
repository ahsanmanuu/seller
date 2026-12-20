import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';

export const ADMIN_SESSION_COOKIE = 'sellerhub_admin_session';
export const CSRF_COOKIE = 'sellerhub_csrf_token';

const ADMIN_AUTH_SECRET =
  process.env.ADMIN_AUTH_SECRET ||
  process.env.ADMIN_API_TOKEN ||
  process.env.SELLER_AUTH_SECRET ||
  'sovereign_admin_auth_secret_key_2026';

const CSRF_SECRET = process.env.CSRF_SECRET || 'sellerhub-csrf-secret-2026';
const CSRF_TTL_MS = 60 * 60 * 1000; // 1 hour

const ADMIN_CREDS_FILE = path.resolve(process.cwd(), 'data', 'admin-credentials.json');
const ADMIN_AUDIT_FILE = path.resolve(process.cwd(), 'data', 'admin-auth-audit.json');

interface StoredAdminCredentials {
  email: string;
  passwordHash: string;
  salt: string;
  updatedAt: string;
}

export interface AdminTokenPayload {
  email: string;
  role: 'SUPERADMIN';
  iat: number;
  exp: number;
}

function safeEqual(expected: string, provided: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const computed = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { hash: computed, salt: useSalt };
}

function verifyPasswordHash(password: string, hash: string, salt: string): boolean {
  try {
    const computed = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(hash, 'hex');
    if (computed.length !== stored.length) return false;
    return crypto.timingSafeEqual(computed, stored);
  } catch {
    return false;
  }
}

function readStoredCredentials(): StoredAdminCredentials | null {
  try {
    if (!fs.existsSync(ADMIN_CREDS_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(ADMIN_CREDS_FILE, 'utf-8'));
    if (raw && raw.email && raw.passwordHash && raw.salt) return raw;
  } catch {}
  return null;
}

function writeStoredCredentials(creds: StoredAdminCredentials): void {
  const dir = path.dirname(ADMIN_CREDS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(ADMIN_CREDS_FILE, JSON.stringify(creds, null, 2), 'utf-8');
}

// Initialize default admin credentials if not exist (for production deployments without env vars)
export function ensureAdminCredentialsInitialized(): void {
  if (fs.existsSync(ADMIN_CREDS_FILE)) return;
  
  try {
    const defaultPassword = 'sellerhub-master-key-2026';
    const { hash, salt } = hashPassword(defaultPassword);
    const creds: StoredAdminCredentials = {
      email: 'superadmin@sellerhub.in',
      passwordHash: hash,
      salt,
      updatedAt: new Date().toISOString(),
    };
    writeStoredCredentials(creds);
    console.log('[ADMIN_AUTH] Initialized default admin credentials file');
  } catch (e) {
    console.warn('[ADMIN_AUTH] Failed to initialize default credentials:', e);
  }
}

// Auto-initialize default credentials if missing (for production deployments)
ensureAdminCredentialsInitialized();

function syncAdminAuditToSupabase(entry: {
  id: string;
  event: string;
  email: string;
  ip?: string;
  details?: string;
  timestamp: string;
}): void {
  const sb = supabaseAdmin;
  if (process.env.VITEST || !isSupabaseConfigured() || !sb) return;
  void (async () => {
    try {
      await sb.from('admin_auth_audit').insert({
        id: entry.id,
        event: entry.event,
        email: entry.email,
        ip: entry.ip || null,
        details: entry.details || null,
        created_at: entry.timestamp,
      });
    } catch {}
  })();
}

function syncAdminAccountToSupabase(creds: StoredAdminCredentials): void {
  const sb = supabaseAdmin;
  if (process.env.VITEST || !isSupabaseConfigured() || !sb) return;
  void (async () => {
    try {
      await sb.from('admin_accounts').upsert(
        {
          email: creds.email.trim().toLowerCase(),
          role: 'SUPERADMIN',
          password_hash: creds.passwordHash,
          password_salt: creds.salt,
          is_active: true,
          updated_at: creds.updatedAt,
        },
        { onConflict: 'email' }
      );
    } catch {}
  })();
}

async function readSupabaseAdminAccount(email: string): Promise<StoredAdminCredentials | null> {
  const sb = supabaseAdmin;
  if (process.env.VITEST || !isSupabaseConfigured() || !sb) return null;
  try {
    const query = sb
      .from('admin_accounts')
      .select('email,password_hash,password_salt,is_active,updated_at')
      .ilike('email', email)
      .limit(1);
    const res = await Promise.race([
      query,
      new Promise<{ data: null }>((r) => setTimeout(() => r({ data: null }), 2500)),
    ]);
    const row = Array.isArray((res as any)?.data) ? (res as any).data[0] : null;
    if (!row || row.is_active === false || !row.password_hash || !row.password_salt) return null;
    return {
      email: String(row.email).trim().toLowerCase(),
      passwordHash: String(row.password_hash),
      salt: String(row.password_salt),
      updatedAt: String(row.updated_at || new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export function appendAdminAuthAudit(entry: {
  event: 'LOGIN_SUCCESS' | 'LOGIN_FAILED' | 'LOGOUT' | 'PASSWORD_ROTATED' | '2FA_VERIFIED' | '2FA_FAILED';
  email: string;
  ip?: string;
  details?: string;
}): void {
  try {
    const dir = path.dirname(ADMIN_AUDIT_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    let list: any[] = [];
    if (fs.existsSync(ADMIN_AUDIT_FILE)) {
      list = JSON.parse(fs.readFileSync(ADMIN_AUDIT_FILE, 'utf-8'));
      if (!Array.isArray(list)) list = [];
    }
    const record = {
      id: `adm_aud_${Date.now()}`,
      ...entry,
      timestamp: new Date().toISOString(),
    };
    list.unshift(record);
    fs.writeFileSync(ADMIN_AUDIT_FILE, JSON.stringify(list.slice(0, 200), null, 2), 'utf-8');
    syncAdminAuditToSupabase(record);
  } catch {}
}

export function signAdminToken(payload: { email: string; role?: 'SUPERADMIN'; ttlMs?: number }): string {
  const now = Date.now();
  const body: AdminTokenPayload = {
    email: String(payload.email || 'superadmin@sellerhub.in').trim().toLowerCase(),
    role: 'SUPERADMIN',
    iat: now,
    exp: now + (payload.ttlMs || 7 * 24 * 60 * 60 * 1000),
  };
  const encoded = Buffer.from(JSON.stringify(body)).toString('base64url');
  const sig = crypto.createHmac('sha256', ADMIN_AUTH_SECRET).update(encoded).digest('base64url');
  return `sh_adm_${encoded}.${sig}`;
}

export function verifyAdminToken(token?: string | null): AdminTokenPayload | null {
  try {
    const raw = String(token || '').trim();
    if (!raw.startsWith('sh_adm_')) return null;
    const rest = raw.slice('sh_adm_'.length);
    const dot = rest.indexOf('.');
    if (dot <= 0) return null;
    const encoded = rest.slice(0, dot);
    const sig = rest.slice(dot + 1);
    const expected = crypto.createHmac('sha256', ADMIN_AUTH_SECRET).update(encoded).digest('base64url');
    if (!safeEqual(expected, sig)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (!parsed || !parsed.email || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function getConfiguredAdminEmails(extraEmail?: string): Set<string> {
  const emails = new Set<string>(['superadmin@sellerhub.in', 'admin@sellerhub.in']);
  const rawSources = [
    process.env.ADMIN_EMAIL,
    process.env.ADMIN_EMAILS,
    process.env.SUPERADMIN_EMAIL,
    extraEmail,
  ];
  for (const raw of rawSources) {
    if (!raw) continue;
    for (const part of String(raw).split(/[,;\s]+/)) {
      const cleaned = part.trim().toLowerCase();
      if (cleaned && cleaned.includes('@')) emails.add(cleaned);
    }
  }
  return emails;
}

function getConfiguredEnvAdminPasswords(): string[] {
  const candidates = [
    process.env.ADMIN_PASSWORD,
    process.env.SUPERADMIN_PASSWORD,
    process.env.ADMIN_MASTER_PASSWORD,
    process.env.ADMIN_API_TOKEN,
  ];
  return candidates
    .map((v) => String(v || '').trim())
    .filter((v) => v.length > 0);
}

export async function verifyAdminCredentials(rawEmail: string, rawPassword: string): Promise<{
  valid: boolean;
  email: string;
}> {
  const email = String(rawEmail || '').trim().toLowerCase();
  const password = String(rawPassword || '').trim();
  if (!email || !password) return { valid: false, email };

  const stored = readStoredCredentials();
  const sbAccount = await readSupabaseAdminAccount(email);
  const allowedEmails = getConfiguredAdminEmails(stored?.email);
  if (sbAccount?.email) allowedEmails.add(sbAccount.email);
  if (!allowedEmails.has(email)) return { valid: false, email };

  // Always honor explicit environment passkeys first so Render/host env updates take effect immediately
  const envPasswords = getConfiguredEnvAdminPasswords();
  for (const envPass of envPasswords) {
    if (safeEqual(envPass, password)) {
      return { valid: true, email };
    }
  }

  // Honor rotated passkeys persisted in Supabase (shared across localhost & Render)
  if (sbAccount && verifyPasswordHash(password, sbAccount.passwordHash, sbAccount.salt)) {
    return { valid: true, email };
  }

  // Also honor rotated passkeys stored in admin-credentials.json
  if (stored && verifyPasswordHash(password, stored.passwordHash, stored.salt)) {
    return { valid: true, email };
  }

  const hasExplicitCredentials = envPasswords.length > 0 || Boolean(stored) || Boolean(sbAccount);

  // In local development, also allow the UI's "Load Demo Credentials" passkey
  if (process.env.NODE_ENV !== 'production') {
    if (safeEqual('sellerhub-master-key-2026', password)) {
      return { valid: true, email };
    }
  } else if (!hasExplicitCredentials || process.env.ALLOW_DEFAULT_ADMIN_PASSWORD === 'true') {
    // Production fallback: if NO explicit credentials are configured, allow default with STRONG WARNING
    // This is a safety valve for initial setup - MUST set ADMIN_PASSWORD or ADMIN_API_TOKEN for real use
    console.warn('[ADMIN_AUTH] ⚠️ SECURITY WARNING: Using default admin password in production because no explicit credentials are configured. Set ADMIN_PASSWORD or ADMIN_API_TOKEN environment variable immediately!');
    if (safeEqual('sellerhub-master-key-2026', password)) {
      return { valid: true, email };
    }
  }
  return { valid: false, email };
}

export function resetAdminPasswordWithToken(
  email: string,
  newPassword: string
): { success: boolean; error?: string } {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const allowedEmails = getConfiguredAdminEmails();
  if (!allowedEmails.has(cleanEmail)) {
    return { success: false, error: 'Unauthorized admin email.' };
  }
  const cleanPassword = String(newPassword || '').trim();
  if (cleanPassword.length < 8) {
    return { success: false, error: 'New passkey must be at least 8 characters.' };
  }
  const { hash, salt } = hashPassword(cleanPassword);
  const creds: StoredAdminCredentials = {
    email: cleanEmail,
    passwordHash: hash,
    salt,
    updatedAt: new Date().toISOString(),
  };
  writeStoredCredentials(creds);
  syncAdminAccountToSupabase(creds);
  appendAdminAuthAudit({ event: 'PASSWORD_ROTATED', email: cleanEmail, details: 'Reset via verified recovery token' });
  return { success: true };
}

export async function rotateAdminPassword(
  email: string,
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const check = await verifyAdminCredentials(email, currentPassword);
  if (!check.valid) return { success: false, error: 'Current passkey is incorrect.' };
  if (String(newPassword || '').trim().length < 8) {
    return { success: false, error: 'New passkey must be at least 8 characters.' };
  }
  const { hash, salt } = hashPassword(String(newPassword).trim());
  const creds: StoredAdminCredentials = {
    email: check.email,
    passwordHash: hash,
    salt,
    updatedAt: new Date().toISOString(),
  };
  writeStoredCredentials(creds);
  syncAdminAccountToSupabase(creds);
  appendAdminAuthAudit({ event: 'PASSWORD_ROTATED', email: check.email });
  return { success: true };
}

// ===== CSRF FUNCTIONS =====
export function generateCsrfToken(): string {
  const timestamp = Date.now();
  const random = crypto.randomBytes(16).toString('hex');
  const payload = `${timestamp}.${random}`;
  const sig = crypto.createHmac('sha256', CSRF_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifyCsrfToken(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const payload = `${parts[0]}.${parts[1]}`;
    const sig = parts[2];
    const expected = crypto.createHmac('sha256', CSRF_SECRET).update(payload).digest('hex');
    if (!safeEqual(expected, sig)) return false;
    const timestamp = parseInt(parts[0], 10);
    if (Date.now() - timestamp > CSRF_TTL_MS) return false;
    return true;
  } catch {
    return false;
  }
}

export function extractCsrfToken(request: {
  cookies?: { get(name: string): { value: string } | undefined };
  headers?: { get(name: string): string | null };
}): string | undefined {
  if (!request) return undefined;
  return request.headers?.get?.('x-csrf-token') || undefined;
}

// ===== RATE LIMIT HELPERS =====
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 5;

export async function checkAdminRateLimit(identifier: string): Promise<{
  allowed: boolean;
  attempts: number;
  remaining: number;
  resetAt: number;
}> {
  // This is a stub - actual implementation uses Redis in the API route
  // Kept for interface consistency
  return {
    allowed: true,
    attempts: 0,
    remaining: MAX_LOGIN_ATTEMPTS,
    resetAt: Date.now() + RATE_LIMIT_WINDOW_MS,
  };
}

export function extractAdminCookieToken(request?: {
  cookies?: { get(name: string): { value: string } | undefined };
  headers?: { get(name: string): string | null };
}): string | undefined {
  if (!request) return undefined;
  let token = request.cookies?.get?.(ADMIN_SESSION_COOKIE)?.value;
  if (!token && request.headers) {
    const cookieHeader = request.headers.get('cookie') || '';
    for (const part of cookieHeader.split(';')) {
      const [k, ...rest] = part.split('=');
      if (k && k.trim() === ADMIN_SESSION_COOKIE) {
        token = decodeURIComponent(rest.join('=').trim());
        break;
      }
    }
  }
  return token;
}

export function resolveAdminSession(request?: {
  cookies?: { get(name: string): { value: string } | undefined };
  headers?: { get(name: string): string | null };
}): AdminTokenPayload | null {
  const cookieToken = extractAdminCookieToken(request);
  const parsed = verifyAdminToken(cookieToken);
  if (parsed) return parsed;

  const configuredApiToken = String(process.env.ADMIN_API_TOKEN || '').trim();
  if (configuredApiToken && request?.headers) {
    const headerToken = String(request.headers.get('x-admin-token') || '').trim();
    const authHeader = String(request.headers.get('authorization') || '').trim();
    const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const provided = headerToken || bearer;
    if (provided && safeEqual(configuredApiToken, provided)) {
      return {
        email: String(process.env.ADMIN_EMAIL || 'superadmin@sellerhub.in'),
        role: 'SUPERADMIN',
        iat: Date.now(),
        exp: Date.now() + 3600000,
      };
    }
  }

  return null;
}

export function isAdminRequestAuthenticated(request?: {
  cookies?: { get(name: string): { value: string } | undefined };
  headers?: { get(name: string): string | null };
}): boolean {
  return Boolean(resolveAdminSession(request));
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function encodeBase32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(input: string): Buffer {
  const clean = String(input || '').toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpSecret(): string {
  return encodeBase32(crypto.randomBytes(20));
}

export function verifyTotpToken(secret: string, token: string, window = 1): boolean {
  const key = decodeBase32(secret);
  if (!key.length || !/^\d{6}$/.test(String(token || '').trim())) return false;
  const epoch = Math.floor(Date.now() / 1000 / 30);
  for (let i = -window; i <= window; i++) {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(epoch + i));
    const hmac = crypto.createHmac('sha1', key).update(counter).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const code =
      ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff);
    const totp = (code % 1000000).toString().padStart(6, '0');
    if (totp === token) return true;
  }
  return false;
}