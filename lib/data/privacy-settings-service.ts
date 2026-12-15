import fs from 'fs';
import path from 'path';

// Universal (platform-wide) privacy & cookie-consent configuration.
// Controlled from SuperAdmin only; applied silently on the landing page,
// user dashboard, already-published stores (injected at serve time) and
// future published stores (generator template). No privacy-settings UI is
// rendered on buyer-facing surfaces.

export interface PrivacySettings {
  showBanner: boolean;
  analyticsConsent: boolean;
  marketingConsent: boolean;
  policyVersion: string;
  bannerTitle: string;
  bannerText: string;
  necessaryConsent: true;
  updatedAt: string;
}

export interface ConsentRecord {
  id: string;
  storeId: string;
  email: string;
  marketingConsent: boolean;
  analyticsConsent: boolean;
  necessaryConsent: boolean;
  policyVersion: string;
  source: string;
  createdAt: string;
  updatedAt: string;
}

const SETTINGS_FILE = path.resolve(process.cwd(), 'data', 'privacy-settings.json');

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  showBanner: false,
  analyticsConsent: false,
  marketingConsent: false,
  policyVersion: '2026-11',
  bannerTitle: 'Your privacy choices',
  bannerText: 'We use necessary cookies to run the store. With your permission we also use analytics and marketing cookies.',
  necessaryConsent: true,
  updatedAt: new Date().toISOString(),
};

function readAll(): { settings: PrivacySettings; records: ConsentRecord[] } {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'));
      return {
        settings: { ...DEFAULT_PRIVACY_SETTINGS, ...(parsed?.settings || {}) },
        records: Array.isArray(parsed?.records) ? parsed.records : [],
      };
    }
  } catch {
    // ignore corrupt/missing file -> defaults
  }
  return { settings: { ...DEFAULT_PRIVACY_SETTINGS }, records: [] };
}

function writeAll(data: { settings: PrivacySettings; records: ConsentRecord[] }) {
  const dir = path.dirname(SETTINGS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

export function getPrivacySettings(): PrivacySettings {
  return readAll().settings;
}

export function normalizePrivacyPatch(patch: any): Partial<PrivacySettings> {
  const out: Partial<PrivacySettings> = {};
  if (!patch || typeof patch !== 'object') return out;
  if (typeof patch.showBanner === 'boolean') out.showBanner = patch.showBanner;
  if (typeof patch.analyticsConsent === 'boolean') out.analyticsConsent = patch.analyticsConsent;
  if (typeof patch.marketingConsent === 'boolean') out.marketingConsent = patch.marketingConsent;
  if (typeof patch.policyVersion === 'string' && patch.policyVersion.trim())
    out.policyVersion = patch.policyVersion.trim().slice(0, 32);
  if (typeof patch.bannerTitle === 'string' && patch.bannerTitle.trim())
    out.bannerTitle = patch.bannerTitle.trim().slice(0, 120);
  if (typeof patch.bannerText === 'string' && patch.bannerText.trim())
    out.bannerText = patch.bannerText.trim().slice(0, 400);
  return out;
}

export function updatePrivacySettings(patch: any): PrivacySettings {
  const all = readAll();
  const settings: PrivacySettings = {
    ...all.settings,
    ...normalizePrivacyPatch(patch),
    necessaryConsent: true,
    updatedAt: new Date().toISOString(),
  };
  writeAll({ settings, records: all.records });
  return settings;
}

export function recordConsent(input: {
  storeId?: string;
  email?: string;
  marketingConsent?: boolean;
  analyticsConsent?: boolean;
  necessaryConsent?: boolean;
  source?: string;
  policyVersion?: string;
}): ConsentRecord {
  const all = readAll();
  const now = new Date().toISOString();
  const record: ConsentRecord = {
    id: `consent_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    storeId: String(input.storeId || 'store_artisan_01'),
    email: String(input.email || '').trim().toLowerCase(),
    marketingConsent: Boolean(input.marketingConsent),
    analyticsConsent: Boolean(input.analyticsConsent),
    necessaryConsent: true,
    policyVersion: String(input.policyVersion || all.settings.policyVersion),
    source: String(input.source || 'cookie_banner'),
    createdAt: now,
    updatedAt: now,
  };
  // Keep one latest record per (storeId,email); anonymous records are kept as-is.
  const rest = record.email
    ? all.records.filter((r) => !(r.email === record.email && r.storeId === record.storeId))
    : all.records;
  writeAll({ settings: all.settings, records: [...rest, record].slice(-500) });
  return record;
}

export function getConsentRecord(storeId: string, email: string): ConsentRecord | null {
  const { records } = readAll();
  const e = String(email || '').trim().toLowerCase();
  if (!e) return null;
  const found = [...records].reverse().find((r) => r.email === e && (!storeId || r.storeId === storeId));
  return found || null;
}

export function countConsentRecords(): number {
  return readAll().records.length;
}
