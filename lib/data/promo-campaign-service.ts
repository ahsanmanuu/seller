import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { settingsService } from './settings';
import { getStoreCustomersTelemetry } from './customers-service';
import { PromotionOffer } from './promotions';
import { normalizeTenantStoreId } from '../security/tenant';

export type PromoReminderChannel = 'NOTIFICATION' | 'EMAIL' | 'MOBILE';
export type PromoTargetSegment = 'ALL' | 'VIP' | 'NEW_BUYERS' | 'ABANDONED_CART';

export interface SellerPromoCampaign {
  id: string;
  storeId: string;
  code: string;
  title: string;
  description: string;
  discountType: 'percentage' | 'fixed' | 'shipping';
  discountValue: number;
  minSpend: number;
  maxDiscount?: number;
  badge: string;
  bonusPointsOnRedeem: number;
  usageCount: number;
  usageLimit: number;
  targetSegment: PromoTargetSegment;
  active: boolean;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PromoReminderLog {
  id: string;
  storeId: string;
  promoId: string;
  promoCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  channels: PromoReminderChannel[];
  message: string;
  status: 'SENT' | 'REDEEMED';
  sentAt: string;
}

export interface PromoCustomerBonusEntry {
  customerEmail: string;
  customerName: string;
  totalPoints: number;
  redemptionsCount: number;
  lastAwardedAt: string;
}

export interface PromoAutomationSettings {
  channelsEnabled: {
    notification: boolean;
    email: boolean;
    mobile: boolean;
  };
  defaultBonusPoints: number;
  autoRemindExpiringHours: number;
}

export interface StorePromoState {
  storeId: string;
  promos: SellerPromoCampaign[];
  reminders: PromoReminderLog[];
  customerPoints: Record<string, PromoCustomerBonusEntry>;
  settings: PromoAutomationSettings;
  updatedAt: string;
}

export interface PromoDashboardResponse {
  storeId: string;
  storeName: string;
  kpis: {
    totalPromosCount: number;
    activePromosCount: number;
    totalRedemptions: number;
    totalBonusPointsAwarded: number;
    remindersSentCount: number;
    conversionRatePercent: number;
  };
  promos: SellerPromoCampaign[];
  reminders: PromoReminderLog[];
  customerPoints: PromoCustomerBonusEntry[];
  settings: PromoAutomationSettings;
  lastSyncedAt: string;
}

import { DATA_DIR, LEGACY_FALLBACK_DIR, resolveRuntimeDataFile } from './runtime-paths';

const PROMOS_STORE_FILE = path.join(DATA_DIR, 'seller-promotions.json');
const CHECKOUT_PROMOS_FILE = resolveRuntimeDataFile('promotions.json', [
  path.join(LEGACY_FALLBACK_DIR, 'promotions.json'),
]);

function readAllPromoStates(): Record<string, StorePromoState> {
  try {
    if (!fs.existsSync(PROMOS_STORE_FILE)) return {};
    const raw = fs.readFileSync(PROMOS_STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllPromoStates(map: Record<string, StorePromoState>): void {
  const dir = path.dirname(PROMOS_STORE_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(PROMOS_STORE_FILE, JSON.stringify(map, null, 2), 'utf-8');
}

function syncStorePromosToCheckout(storeId: string, promos: SellerPromoCampaign[]): void {
  try {
    let existing: PromotionOffer[] = [];
    if (fs.existsSync(CHECKOUT_PROMOS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CHECKOUT_PROMOS_FILE, 'utf-8'));
      if (Array.isArray(parsed)) existing = parsed;
    }
    const others = existing.filter((p) => p.storeId !== storeId);
    const mapped: PromotionOffer[] = promos.map((p) => ({
      id: p.id,
      code: p.code,
      title: p.title,
      description: p.description,
      discountType: p.discountType,
      discountValue: p.discountValue,
      minSpend: p.minSpend,
      maxDiscount: p.maxDiscount,
      badge: p.badge,
      isPopular: p.usageCount > 0,
      storeId,
      active: p.active,
      expiresAt: p.expiresAt,
    }));
    const dir = path.dirname(CHECKOUT_PROMOS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CHECKOUT_PROMOS_FILE, JSON.stringify([...others, ...mapped], null, 2), 'utf-8');
  } catch (err) {
    console.warn('[PromoCampaignService] Checkout sync skipped:', err);
  }
}

function getOrCreatePromoState(rawStoreId: string): StorePromoState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllPromoStates();
  if (all[storeId]) {
    return all[storeId];
  }

  const now = new Date().toISOString();
  const initial: StorePromoState = {
    storeId,
    promos: [],
    reminders: [],
    customerPoints: {},
    settings: {
      channelsEnabled: {
        notification: true,
        email: true,
        mobile: true,
      },
      defaultBonusPoints: 100,
      autoRemindExpiringHours: 48,
    },
    updatedAt: now,
  };

  all[storeId] = initial;
  writeAllPromoStates(all);
  return initial;
}

function savePromoState(state: StorePromoState): void {
  const all = readAllPromoStates();
  state.updatedAt = new Date().toISOString();
  all[state.storeId] = state;
  writeAllPromoStates(all);
  syncStorePromosToCheckout(state.storeId, state.promos);
}

export async function getStorePromoDashboard(
  rawStoreId: string,
  filters?: {
    status?: string;
    type?: string;
    search?: string;
  }
): Promise<PromoDashboardResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreatePromoState(storeId);
  const settings = await settingsService.get(undefined, storeId).catch(() => null);
  const storeName =
    settings?.storeName ||
    storeId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const allPromos = [...state.promos].sort(
    (a, b) => (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0)
  );

  const activePromosCount = allPromos.filter((p) => p.active).length;
  const totalRedemptions = allPromos.reduce((acc, p) => acc + Number(p.usageCount || 0), 0);
  const totalBonusPointsAwarded = Object.values(state.customerPoints).reduce(
    (acc, c) => acc + Number(c.totalPoints || 0),
    0
  );
  const remindersSentCount = state.reminders.length;
  const redeemedReminders = state.reminders.filter((r) => r.status === 'REDEEMED').length;
  const conversionRatePercent =
    remindersSentCount > 0 ? Math.round((redeemedReminders / remindersSentCount) * 1000) / 10 : 0;

  let filtered = allPromos;
  if (filters?.status === 'ACTIVE') {
    filtered = filtered.filter((p) => p.active);
  } else if (filters?.status === 'PAUSED') {
    filtered = filtered.filter((p) => !p.active);
  }
  if (filters?.type && filters.type !== 'ALL') {
    filtered = filtered.filter((p) => p.discountType === filters.type);
  }
  if (filters?.search) {
    const q = filters.search.toLowerCase().trim();
    filtered = filtered.filter(
      (p) =>
        p.code.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }

  const customerPoints = Object.values(state.customerPoints).sort(
    (a, b) => b.totalPoints - a.totalPoints
  );

  return {
    storeId,
    storeName,
    kpis: {
      totalPromosCount: allPromos.length,
      activePromosCount,
      totalRedemptions,
      totalBonusPointsAwarded,
      remindersSentCount,
      conversionRatePercent,
    },
    promos: filtered,
    reminders: state.reminders.slice(0, 60),
    customerPoints,
    settings: state.settings,
    lastSyncedAt: new Date().toISOString(),
  };
}

export function createStorePromo(
  rawStoreId: string,
  input: {
    code: string;
    title: string;
    description?: string;
    discountType?: 'percentage' | 'fixed' | 'shipping';
    discountValue?: number;
    minSpend?: number;
    maxDiscount?: number;
    bonusPointsOnRedeem?: number;
    usageLimit?: number;
    targetSegment?: PromoTargetSegment;
    expiresAt?: string;
  }
): SellerPromoCampaign {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreatePromoState(storeId);

  const cleanCode = String(input.code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode || cleanCode.length < 3 || !input.title?.trim()) {
    throw new Error('Promo code (min 3 chars) and offer title are required.');
  }
  if (state.promos.some((p) => p.code === cleanCode)) {
    throw new Error(`Promo code ${cleanCode} already exists for this store.`);
  }

  const discountType = input.discountType || 'percentage';
  const discountValue = Math.max(0, Number(input.discountValue ?? 10));
  const badge =
    discountType === 'shipping'
      ? 'FREE SHIPPING'
      : discountType === 'fixed'
        ? `₹${discountValue} OFF`
        : `${discountValue}% OFF`;

  const now = new Date();
  const defaultExpiry = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

  const created: SellerPromoCampaign = {
    id: `promo_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
    storeId,
    code: cleanCode,
    title: input.title.trim(),
    description:
      (input.description || '').trim() ||
      `Use code ${cleanCode} for ${badge} and earn bonus loyalty points.`,
    discountType,
    discountValue,
    minSpend: Math.max(0, Number(input.minSpend || 0)),
    maxDiscount: input.maxDiscount ? Math.max(0, Number(input.maxDiscount)) : undefined,
    badge,
    bonusPointsOnRedeem:
      typeof input.bonusPointsOnRedeem === 'number' && input.bonusPointsOnRedeem >= 0
        ? Math.round(input.bonusPointsOnRedeem)
        : state.settings.defaultBonusPoints,
    usageCount: 0,
    usageLimit: Math.max(1, Number(input.usageLimit || 500)),
    targetSegment: input.targetSegment || 'ALL',
    active: true,
    expiresAt: input.expiresAt || defaultExpiry,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  state.promos.unshift(created);
  savePromoState(state);
  return created;
}

export function toggleStorePromo(rawStoreId: string, promoId: string): SellerPromoCampaign {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreatePromoState(storeId);
  const promo = state.promos.find((p) => p.id === promoId);
  if (!promo) throw new Error('Promo offer not found.');
  promo.active = !promo.active;
  promo.updatedAt = new Date().toISOString();
  savePromoState(state);
  return promo;
}

export function deleteStorePromo(rawStoreId: string, promoId: string): void {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreatePromoState(storeId);
  state.promos = state.promos.filter((p) => p.id !== promoId);
  savePromoState(state);
}

export function sendPromoReminder(
  rawStoreId: string,
  input: {
    promoId: string;
    customerName: string;
    customerEmail: string;
    customerPhone?: string;
    channels?: PromoReminderChannel[];
    customMessage?: string;
  }
): PromoReminderLog {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreatePromoState(storeId);
  const promo = state.promos.find((p) => p.id === input.promoId || p.code === input.promoId);
  if (!promo) throw new Error('Selected offer/promo not found.');
  if (!input.customerName?.trim() || !input.customerEmail?.trim()) {
    throw new Error('Customer name and email are required.');
  }

  const channels: PromoReminderChannel[] =
    Array.isArray(input.channels) && input.channels.length > 0
      ? input.channels
      : (['NOTIFICATION', 'EMAIL', 'MOBILE'] as PromoReminderChannel[]).filter((ch) => {
          if (ch === 'NOTIFICATION') return state.settings.channelsEnabled.notification;
          if (ch === 'EMAIL') return state.settings.channelsEnabled.email;
          return state.settings.channelsEnabled.mobile;
        });

  const log: PromoReminderLog = {
    id: `prem_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
    storeId,
    promoId: promo.id,
    promoCode: promo.code,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim().toLowerCase(),
    customerPhone: input.customerPhone?.trim() || undefined,
    channels: channels.length > 0 ? channels : ['NOTIFICATION', 'EMAIL'],
    message:
      input.customMessage?.trim() ||
      `Exclusive Offer: Use code ${promo.code} (${promo.badge}) & earn +${promo.bonusPointsOnRedeem} Bonus Points on submission!`,
    status: 'SENT',
    sentAt: new Date().toISOString(),
  };

  state.reminders.unshift(log);
  savePromoState(state);
  return log;
}

export async function broadcastPromoToCustomers(
  rawStoreId: string,
  input: { promoId: string; channels?: PromoReminderChannel[] }
): Promise<{ sentCount: number; reminders: PromoReminderLog[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const telemetry = await getStoreCustomersTelemetry(storeId).catch(() => null);
  const customers = telemetry?.customers || [];
  const sent: PromoReminderLog[] = [];

  for (const cust of customers.slice(0, 50)) {
    if (!cust.email) continue;
    const log = sendPromoReminder(storeId, {
      promoId: input.promoId,
      customerName: cust.name || 'Valued Buyer',
      customerEmail: cust.email,
      customerPhone: cust.phone,
      channels: input.channels,
    });
    sent.push(log);
  }
  return { sentCount: sent.length, reminders: sent };
}

export function redeemPromoAndAwardPoints(
  rawStoreId: string,
  input: {
    promoCode: string;
    customerName: string;
    customerEmail: string;
  }
): { promo: SellerPromoCampaign; pointsAwarded: number; totalCustomerPoints: number } {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreatePromoState(storeId);
  const codeUpper = String(input.promoCode || '').trim().toUpperCase();
  const promo = state.promos.find((p) => p.code === codeUpper && p.active);
  if (!promo) throw new Error(`Active promo ${codeUpper} not found.`);
  if (!input.customerEmail?.trim()) throw new Error('Customer email is required.');

  promo.usageCount += 1;
  promo.updatedAt = new Date().toISOString();

  const pts = Number(promo.bonusPointsOnRedeem || 0);
  const emailKey = input.customerEmail.trim().toLowerCase();
  const now = new Date().toISOString();
  const existing = state.customerPoints[emailKey];
  if (existing) {
    existing.totalPoints += pts;
    existing.redemptionsCount += 1;
    existing.lastAwardedAt = now;
  } else {
    state.customerPoints[emailKey] = {
      customerEmail: emailKey,
      customerName: (input.customerName || emailKey).trim(),
      totalPoints: pts,
      redemptionsCount: 1,
      lastAwardedAt: now,
    };
  }

  for (const rem of state.reminders) {
    if (rem.promoCode === codeUpper && rem.customerEmail === emailKey) {
      rem.status = 'REDEEMED';
    }
  }

  savePromoState(state);
  return {
    promo,
    pointsAwarded: pts,
    totalCustomerPoints: state.customerPoints[emailKey].totalPoints,
  };
}

export function updatePromoAutomationSettings(
  rawStoreId: string,
  patch: Partial<PromoAutomationSettings>
): PromoAutomationSettings {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreatePromoState(storeId);
  state.settings = {
    ...state.settings,
    ...(patch.channelsEnabled
      ? {
          channelsEnabled: {
            notification: Boolean(patch.channelsEnabled.notification),
            email: Boolean(patch.channelsEnabled.email),
            mobile: Boolean(patch.channelsEnabled.mobile),
          },
        }
      : {}),
    ...(typeof patch.defaultBonusPoints === 'number' && patch.defaultBonusPoints >= 0
      ? { defaultBonusPoints: Math.round(patch.defaultBonusPoints) }
      : {}),
    ...(typeof patch.autoRemindExpiringHours === 'number' && patch.autoRemindExpiringHours >= 1
      ? { autoRemindExpiringHours: Math.round(patch.autoRemindExpiringHours) }
      : {}),
  };
  savePromoState(state);
  return state.settings;
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildPromosCsv(promos: SellerPromoCampaign[]): string {
  const headers = [
    'Code',
    'Title',
    'Discount Type',
    'Discount Value',
    'Min Spend (INR)',
    'Bonus Points',
    'Redemptions',
    'Usage Limit',
    'Segment',
    'Active',
    'Expires At',
  ];
  const rows = promos.map((p) => [
    p.code,
    p.title,
    p.discountType,
    p.discountValue,
    p.minSpend,
    p.bonusPointsOnRedeem,
    p.usageCount,
    p.usageLimit,
    p.targetSegment,
    p.active ? 'Active' : 'Paused',
    p.expiresAt.slice(0, 10),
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
          return `<c r="${ref}" t="inlineStr"${styleId}><is><t>${xmlEscape(cell)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`;
}

export function buildPromosExcelBuffer(dashboard: PromoDashboardResponse): Buffer {
  const zip = new AdmZip();

  const promoRows: Array<Array<string | number>> = [
    ['Code', 'Title', 'Type', 'Value', 'Min Spend', 'Bonus Points', 'Redemptions', 'Status', 'Expires'],
    ...dashboard.promos.map((p) => [
      p.code,
      p.title,
      p.discountType,
      p.discountValue,
      p.minSpend,
      p.bonusPointsOnRedeem,
      p.usageCount,
      p.active ? 'Active' : 'Paused',
      p.expiresAt.slice(0, 10),
    ]),
  ];

  const reminderRows: Array<Array<string | number>> = [
    ['Sent At', 'Promo Code', 'Customer', 'Email', 'Channels', 'Status', 'Message'],
    ...dashboard.reminders.map((r) => [
      r.sentAt.slice(0, 19).replace('T', ' '),
      r.promoCode,
      r.customerName,
      r.customerEmail,
      r.channels.join(' | '),
      r.status,
      r.message,
    ]),
  ];

  zip.addFile(
    '[Content_Types].xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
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
    'xl/workbook.xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Offers &amp; Promos" sheetId="1" r:id="rId1"/>
    <sheet name="Reminders &amp; Bonus" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`,
      'utf-8'
    )
  );
  zip.addFile(
    'xl/_rels/workbook.xml.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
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
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(buildSheetXml(promoRows), 'utf-8'));
  zip.addFile('xl/worksheets/sheet2.xml', Buffer.from(buildSheetXml(reminderRows), 'utf-8'));
  return zip.toBuffer();
}

function pdfEscape(str: string): string {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function buildPromosPdfBuffer(dashboard: PromoDashboardResponse): Buffer {
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB OFFERS, PROMO CAMPAIGNS & BONUS POINTS REPORT', bold: true, size: 12 },
    {
      text: `Store: ${dashboard.storeName} (${dashboard.storeId})   |   Generated: ${dashboard.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    {
      text: `Active Promos: ${dashboard.kpis.activePromosCount}/${dashboard.kpis.totalPromosCount}   |   Redemptions: ${dashboard.kpis.totalRedemptions}   |   Bonus Points: ${dashboard.kpis.totalBonusPointsAwarded}`,
      bold: true,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'CODE            BADGE          PTS    USED    STATUS    EXPIRES     TITLE', bold: true, size: 8 },
  ];

  for (const p of dashboard.promos.slice(0, 38)) {
    const c = p.code.slice(0, 14).padEnd(15, ' ');
    const b = p.badge.slice(0, 13).padEnd(14, ' ');
    const pts = String(p.bonusPointsOnRedeem).padEnd(6, ' ');
    const u = String(p.usageCount).padEnd(7, ' ');
    const st = (p.active ? 'ACTIVE' : 'PAUSED').padEnd(9, ' ');
    const exp = p.expiresAt.slice(0, 10).padEnd(11, ' ');
    const t = p.title.slice(0, 26);
    lines.push({ text: `${c} ${b} ${pts} ${u} ${st} ${exp} ${t}`, size: 8 });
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
