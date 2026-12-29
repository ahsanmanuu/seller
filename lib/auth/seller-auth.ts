import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { prisma } from '../prisma';
import { blueprintStorage } from '../data/blueprint-storage';
import { sampleStoreBlueprint } from '../data/sample-blueprint';
import { normalizeStoreBlueprint } from '../schemas/blueprint-normalizer';
import { sampleSettings } from '../data/binding';
import { settingsService } from '../data/settings';
import { sanitizeStoreId } from '../security/sanitize';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
import { sanitizeCollectionPropsForStore } from '../security/tenant-placeholders';
import { supabaseAdmin, isSupabaseConfigured } from '../storage/supabase-storage';
import { ensureHydratedFromSupabase } from '../storage/supabase-hydration';
import { persistSellerLocationEverywhere, resolveCompleteSellerLocation, safeSupabaseUpsert } from '../geo/persist-location';
import { resolvePublishedStoreUrl } from '../branding/store-url';
import { recordPlanSubscriptionTransaction } from '../data/wallet-service';
import { THEME_PRESETS_CATALOG, adaptNodeStylesForMode } from '../theme/presets';
import { findProStudioTheme, applyStudioThemeToBlueprint } from '../theme/studio-themes';
import { buildGalleryThemePreviewBlueprint, getGalleryThemeEntry } from '../theme/themes-gallery';
import { resolveAdminSession } from './admin-auth';
import { createClient } from '@supabase/supabase-js';

export const SELLER_SESSION_COOKIE = 'sellerhub_seller_session';
const SELLER_AUTH_SECRET = process.env.SELLER_AUTH_SECRET || process.env.BUYER_AUTH_SECRET || 'sovereign_seller_auth_secret_key_2026';

export interface SellerCategoryOption {
  value: string;
  label: string;
  defaultTheme: string;
  defaultGstMode: 'registered' | 'msme_udyam' | 'exempt';
  gstHeading: string;
  gstGuidance: string;
  exemptLabel: string;
  msmeLabel: string;
  registeredLabel: string;
}

export const SELLER_STORE_CATEGORIES: SellerCategoryOption[] = [
  {
    value: 'heritage',
    label: 'Handloom, Heritage Art & GI Crafts',
    defaultTheme: 'sovereign-obsidian-gold',
    defaultGstMode: 'exempt',
    gstHeading: 'Handloom & Handicraft Compliance (GST / Artisan)',
    gstGuidance: 'Handicrafts & GI artisans under ₹40L inter-state exemption threshold can sell with MSME / Artisan ID or register GSTIN.',
    exemptLabel: 'Artisan / Handicraft Exempt (Under Threshold)',
    msmeLabel: 'MSME / Udyam Artisan Registered',
    registeredLabel: 'GSTIN Registered Entity',
  },
  {
    value: 'electronics',
    label: 'Electronics, Computers & Mobile Accessories',
    defaultTheme: 'cyber-kinetic-neon',
    defaultGstMode: 'registered',
    gstHeading: 'Electronics Retail Tax & MSME Compliance',
    gstGuidance: 'Electronics & tech accessories attract 18% GST and usually require GSTIN for inter-state B2C/B2B invoicing and input credit.',
    exemptLabel: 'Intra-State Sole Proprietor (Under ₹40L)',
    msmeLabel: 'MSME / Udyam Tech Enterprise',
    registeredLabel: 'GSTIN Registered (Regular / Composition)',
  },
  {
    value: 'tech',
    label: 'Studio Acoustics, Audio & Smart Gadgets',
    defaultTheme: 'cyber-kinetic-neon',
    defaultGstMode: 'registered',
    gstHeading: 'Audio & Smart Hardware Tax Compliance',
    gstGuidance: 'Audio & electronics brands typically use Regular GSTIN (18% HSN) or MSME Udyam registration for intra-state micro-businesses.',
    exemptLabel: 'Intra-State Micro Seller (Under Threshold)',
    msmeLabel: 'MSME / Udyam Hardware Enterprise',
    registeredLabel: 'GSTIN Registered (18% HSN Ready)',
  },
  {
    value: 'fashion',
    label: 'Fashion, Apparel & Ethnic Wear',
    defaultTheme: 'ivory-editorial-atelier',
    defaultGstMode: 'msme_udyam',
    gstHeading: 'Apparel & Fashion Tax Compliance (5% / 12% GST)',
    gstGuidance: 'Apparel uses 5% GST (up to ₹1,000) or 12% GST; MSME Udyam unlocks textile subsidies and threshold intra-state exemption.',
    exemptLabel: 'Intra-State Apparel Exempt (Under Threshold)',
    msmeLabel: 'MSME / Udyam Apparel Brand',
    registeredLabel: 'GSTIN Registered Apparel Entity',
  },
  {
    value: 'footwear',
    label: 'Performance Footwear & Streetwear',
    defaultTheme: 'monolith-bento-arch',
    defaultGstMode: 'registered',
    gstHeading: 'Footwear Tax & BIS Quality Compliance',
    gstGuidance: 'Footwear attracts 12% GST; GSTIN or MSME Udyam enables B2B wholesale invoicing and BIS compliant labeling.',
    exemptLabel: 'Intra-State Proprietor (Under Threshold)',
    msmeLabel: 'MSME / Udyam Footwear Workshop',
    registeredLabel: 'GSTIN Registered Footwear Brand',
  },
  {
    value: 'jewelry',
    label: 'Jewelry, Silverware & Gemstones',
    defaultTheme: 'sovereign-obsidian-gold',
    defaultGstMode: 'registered',
    gstHeading: 'Jewelry Tax & BIS Hallmark Compliance',
    gstGuidance: 'Precious metals & fine jewelry attract 3% GST and generally operate with GSTIN + BIS Hallmark certification.',
    exemptLabel: 'Imitation / Studio Jewelry (Under Threshold)',
    msmeLabel: 'MSME / Udyam Jewelry Studio',
    registeredLabel: 'GSTIN Registered Jeweler (3% GST / BIS)',
  },
  {
    value: 'wellness',
    label: 'Health, Ayurveda & Personal Wellness',
    defaultTheme: 'botanical-vedic-sage',
    defaultGstMode: 'msme_udyam',
    gstHeading: 'Ayurveda, Wellness & AYUSH Tax Compliance',
    gstGuidance: 'Ayurvedic & herbal formulations typically use 12%–18% GST and MSME Udyam / AYUSH or FSSAI licensing where applicable.',
    exemptLabel: 'Small-Batch Formulator (Under Threshold)',
    msmeLabel: 'MSME / Udyam Wellness Brand (AYUSH)',
    registeredLabel: 'GSTIN + AYUSH / FSSAI Registered',
  },
  {
    value: 'beauty',
    label: 'Beauty, Cosmetics & Skincare',
    defaultTheme: 'ivory-editorial-atelier',
    defaultGstMode: 'registered',
    gstHeading: 'Cosmetics & Skincare Tax Compliance',
    gstGuidance: 'Cosmetics & skincare items carry 18% GST and benefit from GSTIN invoicing + CDSCO/MSME registration.',
    exemptLabel: 'Intra-State Boutique (Under Threshold)',
    msmeLabel: 'MSME / Udyam Skincare Studio',
    registeredLabel: 'GSTIN Registered Cosmetics Brand',
  },
  {
    value: 'gourmet',
    label: 'Grocery, Organic Foods, Coffee & Spices',
    defaultTheme: 'botanical-vedic-sage',
    defaultGstMode: 'msme_udyam',
    gstHeading: 'Food, Grocery & FSSAI Compliance',
    gstGuidance: 'Food & beverage merchants typically register FSSAI + Composition/Regular GSTIN or MSME Udyam under ₹40L/₹20L state limits.',
    exemptLabel: 'Unbranded / Farm Direct (FSSAI Basic)',
    msmeLabel: 'MSME / Udyam Food Producer (FSSAI)',
    registeredLabel: 'GSTIN + FSSAI Registered Merchant',
  },
  {
    value: 'home',
    label: 'Home Decor, Furniture & Living',
    defaultTheme: 'sovereign-obsidian-gold',
    defaultGstMode: 'msme_udyam',
    gstHeading: 'Home Decor & Furniture Tax Compliance',
    gstGuidance: 'Furniture & decor sellers operate under 12%–18% GST; MSME Udyam covers workshops under intra-state exemption.',
    exemptLabel: 'Local Decor Studio (Under Threshold)',
    msmeLabel: 'MSME / Udyam Decor & Woodcraft',
    registeredLabel: 'GSTIN Registered Furniture Brand',
  },
  {
    value: 'books',
    label: 'Books, Stationery & Educational Supplies',
    defaultTheme: 'monolith-bento-arch',
    defaultGstMode: 'exempt',
    gstHeading: 'Books & Stationery Tax Compliance',
    gstGuidance: 'Printed books are generally GST-exempt (0%), while stationery carries 12%–18% GST. Choose MSME or GSTIN as applicable.',
    exemptLabel: 'GST-Exempt Printed Books / Under Threshold',
    msmeLabel: 'MSME / Udyam Publishing & Stationery',
    registeredLabel: 'GSTIN Registered Books & Stationery',
  },
  {
    value: 'sports',
    label: 'Sports, Fitness & Outdoor Gear',
    defaultTheme: 'monolith-bento-arch',
    defaultGstMode: 'registered',
    gstHeading: 'Sports & Fitness Equipment Compliance',
    gstGuidance: 'Sports & fitness equipment attracts 12%–18% GST depending on HSN code.',
    exemptLabel: 'Intra-State Retail (Under Threshold)',
    msmeLabel: 'MSME / Udyam Sports Manufacturer',
    registeredLabel: 'GSTIN Registered Sports Brand',
  },
  {
    value: 'toys',
    label: 'Toys, Games & Baby Care',
    defaultTheme: 'ivory-editorial-atelier',
    defaultGstMode: 'registered',
    gstHeading: 'Toys & Baby Care Tax & BIS Safety Compliance',
    gstGuidance: 'Toys carry 12%–18% GST and BIS toy safety rules; select GSTIN or MSME Udyam registration.',
    exemptLabel: 'Boutique Toy Maker (Under Threshold)',
    msmeLabel: 'MSME / Udyam Toys Enterprise',
    registeredLabel: 'GSTIN + BIS Registered Brand',
  },
  {
    value: 'automotive',
    label: 'Automotive Parts & Accessories',
    defaultTheme: 'cyber-kinetic-neon',
    defaultGstMode: 'registered',
    gstHeading: 'Automotive Components Tax Compliance',
    gstGuidance: 'Automotive accessories & spare parts typically carry 18%–28% GST with mandatory B2B/B2C tax invoices.',
    exemptLabel: 'Local Garage / Accessories (Under Threshold)',
    msmeLabel: 'MSME / Udyam Auto Ancillary',
    registeredLabel: 'GSTIN Registered Auto Supplier',
  },
  {
    value: 'b2b',
    label: 'B2B Wholesale, Packaging & Industrial',
    defaultTheme: 'monolith-bento-arch',
    defaultGstMode: 'registered',
    gstHeading: 'B2B Wholesale Tax & Input Credit Compliance',
    gstGuidance: 'B2B buyers require GSTIN tax invoices for Input Tax Credit (ITC). MSME Udyam enables priority MSME payment terms.',
    exemptLabel: 'Sole Proprietor (Non-ITC Intra-State)',
    msmeLabel: 'MSME / Udyam Registered Supplier',
    registeredLabel: 'GSTIN Registered B2B (ITC Invoices)',
  },
  {
    value: 'general',
    label: 'General Retail & Multi-Category Store',
    defaultTheme: 'sovereign-obsidian-gold',
    defaultGstMode: 'msme_udyam',
    gstHeading: 'General D2C Tax & MSME Compliance',
    gstGuidance: 'Choose GSTIN if selling across states or claiming ITC, or MSME / Exempt if intra-state within statutory turnover limits.',
    exemptLabel: 'Intra-State Sole Proprietor (Under Threshold)',
    msmeLabel: 'MSME / Udyam Registered Business',
    registeredLabel: 'GSTIN Registered Business',
  },
];

export function getCategoryMeta(category?: string): SellerCategoryOption {
  const clean = String(category || '').trim().toLowerCase();
  const found = SELLER_STORE_CATEGORIES.find(
    (c) => c.value === clean || c.label.toLowerCase() === clean || c.label.toLowerCase().includes(clean)
  );
  return found || SELLER_STORE_CATEGORIES[0];
}

export function deriveCleanSlug(raw: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || `store-${Date.now().toString(36)}`;
}

const DB_JSON_PATH = path.resolve(process.cwd(), 'data', 'db.json');

function readDbJsonSafe(): Record<string, any> {
  try {
    if (!fs.existsSync(DB_JSON_PATH)) return { stores: [], products: [] };
    return JSON.parse(fs.readFileSync(DB_JSON_PATH, 'utf-8'));
  } catch {
    return { stores: [], products: [] };
  }
}

function writeDbJsonSafe(data: Record<string, any>): void {
  try {
    const dir = path.dirname(DB_JSON_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(DB_JSON_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err: any) {
    console.warn('[seller-auth] Failed writing data/db.json:', err?.message);
  }
}

function hashSellerPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifySellerPassword(password: string, hash: string, salt: string): boolean {
  try {
    const computed = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(hash, 'hex');
    if (computed.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(computed, storedBuf);
  } catch {
    return false;
  }
}

export function signSellerToken(payload: { email: string; storeId: string; role?: string }): string {
  const body = {
    email: payload.email,
    storeId: payload.storeId,
    role: payload.role || 'SELLER',
    iat: Date.now(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(body)).toString('base64url');
  const sig = crypto.createHmac('sha256', SELLER_AUTH_SECRET).update(encoded).digest('base64url');
  return `sh_tok_${encoded}.${sig}`;
}

export function verifySellerToken(
  token?: string | null
): { email: string; storeId: string; role: string; iat: number; exp: number } | null {
  try {
    const raw = String(token || '').trim();
    if (!raw.startsWith('sh_tok_')) return null;
    const bodyAndSig = raw.slice('sh_tok_'.length);
    const dotIdx = bodyAndSig.indexOf('.');
    if (dotIdx <= 0) return null;
    const encoded = bodyAndSig.slice(0, dotIdx);
    const sig = bodyAndSig.slice(dotIdx + 1);
    const expectedSig = crypto
      .createHmac('sha256', SELLER_AUTH_SECRET)
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
    if (!parsed || typeof parsed.storeId !== 'string' || !parsed.storeId.trim()) return null;
    if (typeof parsed.exp === 'number' && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function resolveAuthenticatedSellerStoreId(request?: {
  cookies?: { get(name: string): { value: string } | undefined };
  headers?: { get(name: string): string | null };
}): string | undefined {
  if (!request) return undefined;
  try {
    let token = request.cookies?.get?.(SELLER_SESSION_COOKIE)?.value;
    if (!token && request.headers) {
      const cookieHeader = request.headers.get('cookie') || '';
      const parts = cookieHeader.split(';');
      for (const p of parts) {
        const [k, ...rest] = p.split('=');
        if (k && k.trim() === SELLER_SESSION_COOKIE) {
          token = decodeURIComponent(rest.join('=').trim());
          break;
        }
      }
    }
    const verified = verifySellerToken(token);
    if (verified?.storeId) {
      return normalizeTenantStoreId(verified.storeId);
    }
  } catch {}
  return undefined;
}

// Strict cookie-wins tenant resolution for seller APIs:
// 1. If a valid SuperAdmin session is present AND an explicit storeId is supplied, honor it (admin preview/support).
// 2. Otherwise, a valid signed Seller session cookie ALWAYS determines the store — client-supplied
//    storeId/query/header/body/formData can NEVER read, merge, or write another seller's tenant.
// 3. Only when no session cookie exists (unauthenticated public/demo/unit-test flows) fall back to explicit/fallback.
export function resolveSellerTargetStoreId(
  request: { url: string; headers?: { get(name: string): string | null }; cookies?: { get(name: string): { value: string } | undefined } },
  body?: any,
  fallback = 'artisancrafts'
): string {
  let explicit: string | undefined;
  try {
    explicit = extractStoreIdFromRequest(request as any, body);
  } catch {}

  try {
    if (explicit && explicit !== 'store_artisan_01' && resolveAdminSession(request as any)) {
      return normalizeTenantStoreId(explicit, fallback);
    }
  } catch {}

  const cookieStore = resolveAuthenticatedSellerStoreId(request as any);
  if (cookieStore) return normalizeTenantStoreId(cookieStore, fallback);

  if (explicit && explicit !== 'store_artisan_01') return normalizeTenantStoreId(explicit, fallback);
  return normalizeTenantStoreId(explicit || fallback, fallback);
}

/**
 * Cookie-wins tenant resolver for multipart/form-data upload routes (`kyc/upload`,
 * `invoice-settings/upload`, `catalog/upload-media`, `catalog/bulk-upload`, `/api/upload`).
 */
export function resolveSellerTargetStoreIdFromForm(
  request: { url: string; headers?: { get(name: string): string | null }; cookies?: { get(name: string): { value: string } | undefined } },
  formData?: FormData | null,
  fallback = 'artisancrafts'
): string {
  const formStore = formData ? String(formData.get('storeId') || formData.get('store') || '').trim() : '';
  return resolveSellerTargetStoreId(request, formStore ? { storeId: formStore } : undefined, fallback);
}

async function resolveUniqueSlug(preferredSlug: string, excludeStoreId?: string): Promise<string> {
  let candidate = sanitizeStoreId(deriveCleanSlug(preferredSlug));
  const checkCollision = async (slugToTest: string): Promise<boolean> => {
    try {
      const existing = await prisma.store.findFirst({
        where: { OR: [{ id: slugToTest }, { slug: slugToTest }] },
        select: { id: true, slug: true },
      });
      if (existing && existing.id !== excludeStoreId && existing.slug !== excludeStoreId) {
        return true;
      }
    } catch {}
    const db = readDbJsonSafe();
    const list = Array.isArray(db.stores) ? db.stores : [];
    return list.some(
      (s: any) =>
        (s.id === slugToTest || s.slug === slugToTest) &&
        s.id !== excludeStoreId &&
        s.slug !== excludeStoreId
    );
  };

  if (!(await checkCollision(candidate))) {
    return candidate;
  }

  for (let i = 0; i < 6; i++) {
    const suffixed = sanitizeStoreId(`${candidate}-${crypto.randomBytes(2).toString('hex')}`);
    if (!(await checkCollision(suffixed))) {
      return suffixed;
    }
  }
  return sanitizeStoreId(`${candidate}-${Date.now().toString(36).slice(-4)}`);
}

function adaptNodeTreeStyles(nodes: any[] | undefined, mode: 'light' | 'dark', colors: Record<string, any>) {
  if (!Array.isArray(nodes)) return;
  nodes.forEach((node) => {
    if (!node) return;
    if (node.styles) {
      node.styles = adaptNodeStylesForMode(node.styles, node.type || 'section', mode, colors);
    }
    if (Array.isArray(node.children)) adaptNodeTreeStyles(node.children, mode, colors);
    if (Array.isArray(node.subsections)) adaptNodeTreeStyles(node.subsections, mode, colors);
  });
}

function applyOnboardingThemeToBlueprint(rawBlueprint: any, themeId?: string, primaryColor?: string) {
  const normalized = normalizeStoreBlueprint(rawBlueprint);
  const proMatch = themeId ? findProStudioTheme(themeId) : undefined;
  if (proMatch) {
    const upgraded = normalizeStoreBlueprint(applyStudioThemeToBlueprint(normalized, proMatch.id, 'full'));
    if (primaryColor && upgraded.theme?.colors) {
      upgraded.theme.colors.primary = primaryColor;
    }
    return upgraded;
  }

  // Check if themeId is one of the designed Studio Gallery presets (so merchant also gets its full designed Home sections & images!)
  const galleryMatch = themeId ? getGalleryThemeEntry(themeId) : undefined;
  if (galleryMatch) {
    const built = buildGalleryThemePreviewBlueprint(galleryMatch.id, normalized.store?.name);
    built.store = {
      ...built.store,
      ...normalized.store,
    };
    const storeName = built.store.name;
    const logoUrl = built.store.logoUrl || '';
    if (Array.isArray(built.pages)) {
      built.pages.forEach((p: any) => {
        if (!Array.isArray(p?.sections)) return;
        p.sections.forEach((s: any) => {
          if (s.type === 'header' && s.props) {
            s.props.logoText = storeName;
            if (logoUrl) s.props.logoUrl = logoUrl;
          }
          if (s.type === 'footer' && s.props) {
            s.props.brandName = storeName;
            if (logoUrl) s.props.logoUrl = logoUrl;
            if (built.store.contactEmail) s.props.contactEmail = built.store.contactEmail;
            if (built.store.contactPhone) s.props.contactPhone = built.store.contactPhone;
          }
        });
      });
    }
    if (primaryColor && built.theme?.colors) {
      built.theme.colors.primary = primaryColor;
    }
    return normalizeStoreBlueprint(built);
  }

  const matchedPreset =
    THEME_PRESETS_CATALOG.find((p: any) => p.id === themeId) ||
    THEME_PRESETS_CATALOG.find((p: any) => p.id === 'royal-jaipur') ||
    THEME_PRESETS_CATALOG[0];

  if (matchedPreset && normalized.theme) {
    normalized.theme.preset = matchedPreset.id;
    normalized.theme.mode = matchedPreset.mode;
    normalized.theme.colors = { ...(normalized.theme.colors || {}), ...matchedPreset.colors };
    if (primaryColor) normalized.theme.colors.primary = primaryColor;
    if (matchedPreset.typography) {
      normalized.theme.typography = { ...(normalized.theme.typography || {}), ...matchedPreset.typography };
    }
    if (Array.isArray(normalized.pages)) {
      normalized.pages.forEach((p: any) => adaptNodeTreeStyles(p?.sections, matchedPreset.mode, normalized.theme.colors));
    }
  }
  return normalized;
}

export function buildTailoredBlueprint(params: {
  storeId: string;
  slug: string;
  name: string;
  categoryLabel: string;
  email: string;
  phone: string;
  themeId: string;
  catalogMode: string;
}) {
  const bp = JSON.parse(JSON.stringify(sampleStoreBlueprint));
  bp.store.id = params.storeId;
  bp.store.slug = params.slug;
  bp.store.name = params.name;
  bp.store.category = params.categoryLabel;
  bp.store.contactEmail = params.email || bp.store.contactEmail;
  bp.store.contactPhone = params.phone || bp.store.contactPhone;
  bp.store.logoUrl = '';
  bp.store.faviconUrl = '';

  // Clear sample header logoUrl so fresh store starts clean instead of mixing ArtisanCrafts assets
  if (Array.isArray(bp.pages)) {
    bp.pages.forEach((p: any) => {
      if (Array.isArray(p.sections)) {
        p.sections.forEach((s: any) => {
          if (s.type === 'header' && s.props) {
            s.props.logoUrl = '';
            s.props.logoText = params.name;
          }
          if (s.type === 'footer' && s.props) {
            s.props.logoUrl = '';
            s.props.brandName = params.name;
            if (params.email) s.props.contactEmail = params.email;
            if (params.phone) s.props.contactPhone = params.phone;
          }
          if (s.type === 'collection-list' && s.props) {
            s.props = sanitizeCollectionPropsForStore(s.props, {
              id: params.storeId,
              slug: params.slug,
              name: params.name,
            });
          }
        });
      }
    });
  }

  return applyOnboardingThemeToBlueprint(bp, params.themeId);
}

export async function checkSellerExists(params: { email?: string; phone?: string; mobile?: string }) {
  const queryEmail = String(params.email || '').trim().toLowerCase();

  if (!queryEmail) {
    return { exists: false, alreadyExists: false };
  }

  // 1. Check Prisma Store & StoreSettings by isolated merchant email
  try {
    const storeByEmail = await prisma.store.findFirst({
      where: { ownerEmail: queryEmail },
      select: { id: true, slug: true, name: true, ownerEmail: true },
    });
    if (storeByEmail) {
      return {
        exists: true,
        alreadyExists: true,
        message: 'Your credentials already exist! Please try to log in.',
        storeName: storeByEmail.name,
        storeId: storeByEmail.id,
        storeSlug: storeByEmail.slug,
        ownerEmail: storeByEmail.ownerEmail || queryEmail,
        ownerPhone: '',
        matchedBy: 'email',
      };
    }

    const allSettings = await prisma.storeSettings.findMany({
      select: { storeId: true, storeName: true, email: true, phone: true, socialLinks: true },
    });
    for (const st of allSettings) {
      let authEmail = '';
      try {
        const social = typeof st.socialLinks === 'string' ? JSON.parse(st.socialLinks) : (st.socialLinks || {});
        authEmail = String(social?._sellerAuth?.email || '').trim().toLowerCase();
      } catch {}
      const stEmail = String(authEmail || st.email || '').trim().toLowerCase();
      if (stEmail && stEmail === queryEmail) {
        return {
          exists: true,
          alreadyExists: true,
          message: 'Your credentials already exist! Please try to log in.',
          storeName: st.storeName || st.storeId,
          storeId: st.storeId,
          storeSlug: st.storeId,
          ownerEmail: stEmail,
          ownerPhone: st.phone || '',
          matchedBy: 'email',
        };
      }
    }
  } catch {}

  // 2. Check data/db.json stores by isolated merchant email
  const db = readDbJsonSafe();
  const stores = Array.isArray(db.stores) ? db.stores : [];
  for (const s of stores) {
    const sEmail = String(s._sellerAuth?.email || s.owner_email || s.owner?.email || s.email || '').trim().toLowerCase();
    if (sEmail && sEmail === queryEmail) {
      return {
        exists: true,
        alreadyExists: true,
        message: 'Your credentials already exist! Please try to log in.',
        storeName: s.name,
        storeId: s.id,
        storeSlug: s.slug || s.id,
        ownerEmail: sEmail,
        ownerPhone: s.phone || s.owner?.phone || '',
        matchedBy: 'email',
      };
    }
  }

  // 3. Bounded Supabase sellers check by isolated merchant email
  if (isSupabaseConfigured() && supabaseAdmin) {
    try {
      const sbRes = await Promise.race([
        supabaseAdmin
          .from('sellers')
          .select('store_id, store_name, email, phone')
          .eq('email', queryEmail)
          .limit(1)
          .maybeSingle(),
        new Promise<{ data: null }>((resolve) => setTimeout(() => resolve({ data: null }), 1200)),
      ]);
      const row = (sbRes as any)?.data;
      if (row?.email) {
        return {
          exists: true,
          alreadyExists: true,
          message: 'Your credentials already exist! Please try to log in.',
          storeName: row.store_name || row.store_id || 'Registered Store',
          storeId: row.store_id || '',
          storeSlug: row.store_id || '',
          ownerEmail: String(row.email).trim().toLowerCase(),
          ownerPhone: row.phone || '',
          matchedBy: 'email',
        };
      }
    } catch {}
  }

  return { exists: false, alreadyExists: false };
}

export async function registerSellerAndStore(body: Record<string, any>) {
  // Ensure local data is hydrated from Supabase after Render sleep/restart
  try { await ensureHydratedFromSupabase(false); } catch {}

  const userEmail = String(body.email || '').trim().toLowerCase();
  const rawMobile = String(body.mobile || body.phone || '').trim();
  const cleanDigits = rawMobile.replace(/\D/g, '');
  const userStoreName = String(body.storeName || body.store_name || body.brandName || body.name || '').trim();
  const pwd = String(body.password || '');
  const confPwd = String(body.confirmPassword || body.confirm_password || '');
  const isAgreementChecked =
    body.agreementAccepted === true || body.agreement_accepted === true || body.agreementAccepted === 'true';

  if (!userStoreName) {
    return { status: 400, success: false, error: 'Store / Brand name is required.' };
  }
  if (!userEmail || !userEmail.includes('@')) {
    return { status: 400, success: false, error: 'A valid merchant email address is required.' };
  }
  if (cleanDigits.length < 10) {
    return { status: 400, success: false, error: 'A valid 10-digit WhatsApp/mobile number is required.' };
  }
  if (pwd.length < 6) {
    return { status: 400, success: false, error: 'Password must be at least 6 characters.' };
  }
  if (confPwd && pwd !== confPwd) {
    return { status: 400, success: false, error: 'Password and Confirm Password do not match.' };
  }
  if (!isAgreementChecked) {
    return { status: 400, success: false, error: 'Please review and accept the SellerHub Merchant Operating Agreement.' };
  }

  const gstMode = String(body.gstMode || body.gstOpt || 'exempt').trim();
  const gstin = String(body.gstin || '').trim().toUpperCase();
  const msmeUdyam = String(body.msmeUdyam || body.udyamNumber || '').trim().toUpperCase();
  if (gstMode === 'registered' && gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
    return { status: 400, success: false, error: 'Invalid GSTIN format. Expected 15 characters (e.g. 27AABCU9603R1ZM).' };
  }

  const dup = await checkSellerExists({ email: userEmail, mobile: cleanDigits });
  if (dup.exists) {
    return {
      status: 409,
      success: false,
      alreadyExists: true,
      code: 'SELLER_ALREADY_EXISTS',
      error: dup.message || 'Your credentials already exist! Please try to log in.',
      message: dup.message,
      storeName: dup.storeName,
      storeId: dup.storeId,
      storeSlug: dup.storeSlug,
      ownerEmail: dup.ownerEmail,
      ownerPhone: dup.ownerPhone,
      matchedBy: dup.matchedBy,
    };
  }

  const catMeta = getCategoryMeta(body.category);
  const slug = await resolveUniqueSlug(String(body.slug || userStoreName));
  const storeId = slug;
  const themeId = String(body.themeId || catMeta.defaultTheme || 'sovereign-obsidian-gold');
  const acceptedAt = String(body.agreementAcceptedAt || new Date().toISOString());
  const { hash, salt } = hashSellerPassword(pwd);
  const localStoreUrl = `/preview/index.html?store=${encodeURIComponent(slug)}`;
  const publishedUrl = resolvePublishedStoreUrl(slug);

  // 1. Prisma Store
  try {
    await prisma.store.upsert({
      where: { id: storeId },
      update: {
        name: userStoreName,
        slug,
        ownerEmail: userEmail,
        category: catMeta.value,
      },
      create: {
        id: storeId,
        name: userStoreName,
        slug,
        ownerId: `owner_${crypto.randomUUID().slice(0, 8)}`,
        ownerEmail: userEmail,
        category: catMeta.value,
        description: `${userStoreName} — ${catMeta.label}`,
      },
    });
  } catch (err: any) {
    console.warn('[registerSellerAndStore] Prisma Store warning:', err?.message);
  }

  const starterStartedAt = new Date();
  const starterExpiresAt = new Date(starterStartedAt.getTime() + 120 * 24 * 60 * 60 * 1000);
  const defaultStarterMembership = {
    planType: 'starter',
    planLabel: 'Starter Plan (120 Days Free)',
    billingCycle: 'MONTHLY',
    durationMonths: 4,
    startedAt: starterStartedAt.toISOString(),
    expiresAt: starterExpiresAt.toISOString(),
    daysRemaining: 120,
    autoRenew: true,
    commissionRate: 0,
    status: 'ACTIVE',
  };

  try {
    const { activateStarterPlanOnRegistration } = await import('../data/kyc-service');
    await activateStarterPlanOnRegistration(storeId, userStoreName, userEmail, rawMobile);
  } catch (kycErr: any) {
    console.warn('[registerSellerAndStore] Starter plan activation warning:', kycErr?.message);
  }

  // 2a. Create wallet + plan subscription transaction for the new store (syncs to SuperAdmin & Supabase)
  try {
    const { recordPlanSubscriptionTransaction } = await import('../data/wallet-service');
    const { invalidateAdminTransactionsCache } = await import('../data/admin-transactions-service');
    const { invalidateAdminEscrowCache } = await import('../data/admin-escrow-service');
    recordPlanSubscriptionTransaction(storeId, {
      planType: defaultStarterMembership.planType,
      planLabel: defaultStarterMembership.planLabel,
      billingCycle: defaultStarterMembership.billingCycle,
      durationMonths: defaultStarterMembership.durationMonths,
      amountInr: 0,
      actionLabel: 'Activated on Registration',
      ownerEmail: userEmail,
      storeName: userStoreName,
      referenceId: `PLAN-${storeId}`,
      paymentMethod: 'Platform Trial Credit',
    });
    invalidateAdminTransactionsCache();
    invalidateAdminEscrowCache();
  } catch (walletErr: any) {
    console.warn('[registerSellerAndStore] Wallet creation warning:', walletErr?.message);
  }

  // 2. Prisma StoreSettings (with isolated _sellerAuth + _merchantProfile)
  const socialPayload: Record<string, any> = {
    _sellerAuth: {
      email: userEmail,
      passwordHash: hash,
      salt,
      agreementAccepted: true,
      agreementAcceptedAt: acceptedAt,
      onboardingStatus: 'IN_PROGRESS',
      onboardingStep: 1,
    },
    _merchantProfile: {
      name: userStoreName,
      email: userEmail,
      phone: rawMobile,
      businessType: catMeta.label,
      category: catMeta.value,
      gstMode,
      gstin,
      msmeUdyam,
    },
    membership: defaultStarterMembership,
  };

  try {
    const existingSettings = await settingsService.get(undefined, storeId);
    if (existingSettings?.id) {
      await settingsService.update(existingSettings.id, {
        storeId,
        storeName: userStoreName,
        email: userEmail,
        phone: rawMobile,
        socialLinks: JSON.stringify(socialPayload),
      });
    } else {
      await settingsService.create({
        id: `settings_${storeId}`,
        storeId,
        storeName: userStoreName,
        logoUrl: '',
        faviconUrl: '',
        currency: 'INR',
        locale: 'en-IN',
        email: userEmail,
        phone: rawMobile,
        address: '',
        socialLinks: JSON.stringify(socialPayload),
        paymentMethods: JSON.stringify(['upi', 'cards', 'netbanking', 'cod']),
        policies: JSON.stringify({}),
        version: 1,
      });
    }
  } catch (err: any) {
    console.warn('[registerSellerAndStore] StoreSettings warning:', err?.message);
  }

  // 3. Isolated Blueprint
  const blueprint = buildTailoredBlueprint({
    storeId,
    slug,
    name: userStoreName,
    categoryLabel: catMeta.label,
    email: userEmail,
    phone: rawMobile,
    themeId,
    catalogMode: 'clean_blank',
  });
  await blueprintStorage.save({
    storeId,
    blueprint,
    dataSourceMode: 'live',
  });

  // 4. Legacy data/db.json mirror for backward compatibility
  const storeObj: any = {
    id: storeId,
    name: userStoreName,
    slug,
    category: catMeta.value,
    categoryDisplayName: catMeta.label,
    status: 'ACTIVE',
    themeId,
    owner_email: userEmail,
    phone: rawMobile,
    gstin,
    msmeUdyam,
    gstMode,
    localStoreUrl,
    publishedUrl,
    onboardingCompleted: false,
    _sellerAuth: {
      email: userEmail,
      passwordHash: hash,
      salt,
      agreementAccepted: true,
      agreementAcceptedAt: acceptedAt,
    },
    preferences: {
      themeMode: 'light',
      agreement_accepted: true,
      onboarding_status: 'IN_PROGRESS',
      onboarding_step: 1,
      gstMode,
      gstin,
      msmeUdyam,
      membership: defaultStarterMembership,
    },
    membership: defaultStarterMembership,
    createdAt: new Date().toISOString(),
  };

  const db = readDbJsonSafe();
  if (!Array.isArray(db.stores)) db.stores = [];
  db.stores = [storeObj, ...db.stores.filter((s: any) => s.id !== storeId && s.slug !== slug)];
  writeDbJsonSafe(db);

  // Resolve seller registration location BEFORE Supabase sync so stores, sellers & store_settings get it in one atomic flow
  const preResolvedLoc = await resolveCompleteSellerLocation(body).catch(() => null);
  const locFormattedAddress = preResolvedLoc
    ? preResolvedLoc.address ||
      [preResolvedLoc.street, preResolvedLoc.city, preResolvedLoc.state, preResolvedLoc.pincode, preResolvedLoc.country]
        .filter(Boolean)
        .join(', ')
    : '';
  const locFields = preResolvedLoc
    ? {
        address: locFormattedAddress || null,
        city: preResolvedLoc.city || null,
        state: preResolvedLoc.state || null,
        pincode: preResolvedLoc.pincode || null,
        country: preResolvedLoc.country || 'India',
        latitude: preResolvedLoc.latitude,
        longitude: preResolvedLoc.longitude,
      }
    : {};

  // 5. Bounded Supabase sync (sequential stores -> sellers -> store_members & store_settings)
  // On cloud deployments where Supabase is configured, NEVER return 201 if neither
  // auth.users nor seller_credentials_vault nor sellers persisted — otherwise the
  // merchant would build a store that locks them out on the next Render restart!
  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    const sbAdmin = supabaseAdmin;
    let cloudStoreSaved = false;
    let cloudAuthCreated = false;
    let cloudVaultSaved = false;
    let cloudSellerSaved = false;
    try {
      const syncSellerRegistration = async () => {
        const nowIso = new Date().toISOString();
        const sellerPreferences = {
          ...(storeObj.preferences || {}),
          _sellerAuth: { email: userEmail, passwordHash: hash, salt },
          gstMode,
          gstin,
          msmeUdyam,
          membership: defaultStarterMembership,
          ...(preResolvedLoc ? { location: { ...locFields, updatedAt: nowIso } } : {}),
        };
        const mergedSettings = {
          storeName: userStoreName,
          email: userEmail,
          phone: rawMobile,
          currency: 'INR',
          locale: 'en-IN',
          socialLinks: socialPayload,
          paymentMethods: ['upi', 'cards', 'netbanking', 'cod'],
          _sellerAuth: { email: userEmail, passwordHash: hash, salt },
          membership: defaultStarterMembership,
          ...(preResolvedLoc ? locFields : {}),
          updatedAt: nowIso,
        };

        // Step A: Create auth user directly first (avoid slow full listUsers scan on every signup)
        let authUserId: string | null = null;
        try {
          const { data: createdAuth, error: authErr } = await sbAdmin.auth.admin.createUser({
            email: userEmail,
            password: pwd,
            email_confirm: true,
            user_metadata: {
              full_name: userStoreName,
              phone: rawMobile,
              store_id: storeId,
              store_name: userStoreName,
              agreement_accepted: true,
              agreement_accepted_at: acceptedAt,
              role: 'SELLER',
              ...(preResolvedLoc ? { city: preResolvedLoc.city, state: preResolvedLoc.state, pincode: preResolvedLoc.pincode } : {}),
            },
          });
          if (!authErr && createdAuth?.user?.id) {
            authUserId = createdAuth.user.id;
            cloudAuthCreated = true;
          } else if (authErr && /already|exists|registered/i.test(authErr.message || '')) {
            let existingAuth: any = null;
            for (let pg = 1; pg <= 10 && !existingAuth; pg++) {
              const { data: listData } = await sbAdmin.auth.admin.listUsers({ page: pg, perPage: 100 });
              const users = Array.isArray(listData?.users) ? listData.users : [];
              existingAuth = users.find((u: any) => String(u.email || '').toLowerCase() === userEmail) || null;
              if (users.length < 100) break;
            }
            if (existingAuth) {
              const existingMetaStore = String(existingAuth.user_metadata?.store_id || '').trim();
              if (!existingMetaStore || isTenantMatch(existingMetaStore, storeId)) {
                authUserId = existingAuth.id;
                const { error: updErr } = await sbAdmin.auth.admin.updateUserById(existingAuth.id, {
                  password: pwd,
                  user_metadata: {
                    ...(existingAuth.user_metadata || {}),
                    full_name: userStoreName,
                    phone: rawMobile,
                    store_id: storeId,
                    store_name: userStoreName,
                    role: 'SELLER',
                  },
                });
                if (!updErr) cloudAuthCreated = true;
              }
            }
          } else if (authErr) {
            console.warn('[SellerAuth] auth.admin.createUser notice:', authErr.message);
          }
        } catch (authEx: any) {
          console.warn('[SellerAuth] Auth provisioning notice:', authEx?.message || authEx);
        }

        // Step B: Resiliently upsert public.stores FIRST so FK stores(id) exists before sellers/store_members/store_settings
        const storePayload = {
          id: storeId,
          name: userStoreName,
          slug,
          ...(authUserId ? { owner_id: authUserId } : {}),
          owner_email: userEmail,
          phone: rawMobile,
          gst_number: gstin || null,
          category: catMeta.value,
          theme_config: blueprint.theme || {},
          preferences: sellerPreferences,
          settings: mergedSettings,
          ...locFields,
          updated_at: nowIso,
        };
        cloudStoreSaved = await safeSupabaseUpsert('stores', storePayload, 'id');
        if (!cloudStoreSaved) {
          console.warn('[SellerAuth] Retrying public.stores upsert for', storeId);
          cloudStoreSaved = await safeSupabaseUpsert('stores', storePayload, 'id');
        }
        if (!cloudStoreSaved) {
          console.error('[SellerAuth] FAILED to persist public.stores row for', storeId);
        }

        // Step C: Resiliently upsert dedicated seller_credentials_vault + public.sellers (retry once on failure)
        try {
          const mirrorOk = await persistSellerCredentialMirror({
            email: userEmail,
            storeId,
            storeSlug: slug,
            storeName: userStoreName,
            phone: rawMobile,
            passwordHash: hash,
            passwordSalt: salt,
            authUserId,
            onboardingStatus: 'IN_PROGRESS',
            onboardingStep: 1,
          });
          cloudVaultSaved = Boolean(mirrorOk?.vaultSaved);
          cloudSellerSaved = Boolean(mirrorOk?.sellerSaved);
        } catch (mirrorErr: any) {
          console.warn('[SellerAuth] Retrying persistSellerCredentialMirror for', storeId, mirrorErr?.message);
          const retryMirror = await persistSellerCredentialMirror({
            email: userEmail,
            storeId,
            storeSlug: slug,
            storeName: userStoreName,
            phone: rawMobile,
            passwordHash: hash,
            passwordSalt: salt,
            authUserId,
            onboardingStatus: 'IN_PROGRESS',
            onboardingStep: 1,
          }).catch((e: any) => {
            console.error('[SellerAuth] Vault mirror retry failed:', e?.message);
            return { vaultSaved: false, sellerSaved: false };
          });
          cloudVaultSaved = Boolean(retryMirror?.vaultSaved);
          cloudSellerSaved = Boolean(retryMirror?.sellerSaved);
        }
        if (!cloudSellerSaved) {
          cloudSellerSaved = await safeSupabaseUpsert(
            'sellers',
            {
              ...(authUserId ? { user_id: authUserId } : {}),
              store_id: storeId,
              email: userEmail,
              phone: rawMobile,
              full_name: userStoreName,
              store_name: userStoreName,
              role: 'SELLER',
              agreement_accepted: true,
              agreement_accepted_at: acceptedAt,
              onboarding_status: 'IN_PROGRESS',
              onboarding_step: 1,
              theme_id: themeId,
              gstin: gstin || null,
              password_hash: hash,
              password_salt: salt,
              ...locFields,
              updated_at: nowIso,
            },
            'email'
          );
        }

        // Step D: Resiliently upsert public.store_members & public.store_settings
        const ops: Array<PromiseLike<any>> = [
          safeSupabaseUpsert(
            'store_settings',
            {
              store_id: storeId,
              settings: mergedSettings,
              ...(preResolvedLoc ? { ...locFields, address: locFormattedAddress || '' } : {}),
              updated_at: nowIso,
            },
            'store_id'
          ),
        ];
        if (authUserId) {
          ops.push(
            safeSupabaseUpsert(
              'store_members',
              {
                store_id: storeId,
                user_id: authUserId,
                role: 'owner',
                is_active: true,
                updated_at: nowIso,
              },
              'store_id,user_id'
            )
          );
        }
        await Promise.allSettled(ops);
      };

      await Promise.race([
        syncSellerRegistration(),
        new Promise((resolve) => setTimeout(resolve, 25000)),
      ]);
    } catch (syncEx: any) {
      console.warn('[SellerAuth] Supabase sync error:', syncEx?.message || syncEx);
    }

    if (!cloudAuthCreated && !cloudVaultSaved && !cloudSellerSaved) {
      console.error('[SellerAuth] Registration cloud durability check failed for', storeId, {
        cloudStoreSaved,
        cloudAuthCreated,
        cloudVaultSaved,
        cloudSellerSaved,
      });
      return {
        status: 503,
        success: false,
        error: 'Cloud authentication service is temporarily busy and could not save your merchant credentials. Please retry in a moment.',
      };
    }
  }

  const token = signSellerToken({ email: userEmail, storeId });

  // Persist seller registration location (GPS + city/state/pincode/country/address) across Prisma, db.json, Blueprint & Supabase
  let savedLocation: any = null;
  try {
    const resolvedLoc = preResolvedLoc || (await resolveCompleteSellerLocation(body));
    if (resolvedLoc) {
      savedLocation = await persistSellerLocationEverywhere(storeId, resolvedLoc, {
        email: userEmail,
        ownerName: userStoreName,
        storeName: userStoreName,
      });
      storeObj.address = {
        street: savedLocation.street || savedLocation.address || '',
        city: savedLocation.city || '',
        state: savedLocation.state || '',
        pincode: savedLocation.pincode || '',
        country: savedLocation.country || 'India',
        lat: savedLocation.latitude,
        lng: savedLocation.longitude,
        coordinates: { lat: savedLocation.latitude, lng: savedLocation.longitude },
      };
    }
  } catch (locErr: any) {
    console.warn('[registerSellerAndStore] Location persistence warning:', locErr?.message);
  }

  return {
    status: 201,
    success: true,
    message: 'Store and seller registered successfully! Initializing Onboarding...',
    redirect: `/seller?onboarding=true&storeId=${encodeURIComponent(storeId)}`,
    localStoreUrl,
    publishedUrl,
    token,
    user: {
      email: userEmail,
      phone: rawMobile,
      full_name: userStoreName,
      store_name: userStoreName,
      store_id: storeId,
      agreement_accepted: true,
      agreement_accepted_at: acceptedAt,
      onboarding_status: 'IN_PROGRESS',
      onboarding_step: 1,
      role: 'SELLER',
      membership: defaultStarterMembership,
    },
    membership: defaultStarterMembership,
    store: storeObj,
  };
}

/**
 * Verifies a seller's password against Supabase Auth using an EPHEMERAL client
 * so we NEVER overwrite the singleton `supabaseAdmin` service-role session.
 */
async function verifySupabaseAuthPasswordIsolated(email: string, password: string): Promise<any | null> {
  const url = String(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/^["']|["']$/g, '');
  const key = String(
    process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SECRET_KEY ||
      ''
  ).trim();
  if (!url || !key) return null;
  try {
    const tempClient = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const res = await Promise.race([
      tempClient.auth.signInWithPassword({ email, password }),
      new Promise<{ data: null; error: { message: string } }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: { message: 'timeout' } }), 12000)
      ),
    ]);
    if (!(res as any)?.error && (res as any)?.data?.user) {
      return (res as any).data.user;
    }
  } catch {}
  return null;
}

/**
 * Persists seller credentials redundantly to `seller_credentials_vault` + `sellers`
 * (with select -> update/insert fallback if unique constraint on bare `email` is missing).
 */
async function persistSellerCredentialMirror(params: {
  email: string;
  storeId: string;
  storeSlug: string;
  storeName: string;
  phone?: string;
  passwordHash: string;
  passwordSalt: string;
  authUserId?: string | null;
  onboardingStatus?: string;
  onboardingStep?: number;
}): Promise<{ vaultSaved: boolean; sellerSaved: boolean }> {
  if (!isSupabaseConfigured() || !supabaseAdmin || process.env.VITEST) {
    return { vaultSaved: false, sellerSaved: false };
  }
  const nowIso = new Date().toISOString();
  const cleanEmail = params.email.trim().toLowerCase();

  // Dedicated tamper-proof credential vault (never overwritten by store/branding/location updates)
  const vaultSaved = await safeSupabaseUpsert(
    'seller_credentials_vault',
    {
      email: cleanEmail,
      store_id: params.storeId,
      store_slug: params.storeSlug,
      store_name: params.storeName,
      phone: params.phone || null,
      password_hash: params.passwordHash,
      password_salt: params.passwordSalt,
      ...(params.authUserId ? { auth_user_id: params.authUserId } : {}),
      onboarding_status: params.onboardingStatus || 'IN_PROGRESS',
      onboarding_step: params.onboardingStep || 1,
      updated_at: nowIso,
    },
    'email'
  ).catch((err: any) => {
    console.warn('[SellerAuth] seller_credentials_vault upsert error:', err?.message || err);
    return false;
  });
  if (!vaultSaved) {
    console.warn('[SellerAuth] seller_credentials_vault upsert returned false for', params.storeId);
  }

  // Also ensure `public.sellers` row has hash/salt even if `onConflict: 'email'` fails due to functional lower(email) index
  const sellerPayload: Record<string, any> = {
    ...(params.authUserId ? { user_id: params.authUserId } : {}),
    store_id: params.storeId,
    email: cleanEmail,
    phone: params.phone || '',
    full_name: params.storeName,
    store_name: params.storeName,
    role: 'SELLER',
    password_hash: params.passwordHash,
    password_salt: params.passwordSalt,
    updated_at: nowIso,
  };
  let sellerSaved = await safeSupabaseUpsert('sellers', sellerPayload, 'email').catch(() => false);
  if (!sellerSaved) {
    try {
      const { data: existing } = await supabaseAdmin
        .from('sellers')
        .select('id')
        .ilike('email', cleanEmail)
        .limit(1)
        .maybeSingle();
      if (existing?.id) {
        const { error: updErr } = await supabaseAdmin
          .from('sellers')
          .update({
            store_id: params.storeId,
            password_hash: params.passwordHash,
            password_salt: params.passwordSalt,
            updated_at: nowIso,
          })
          .eq('id', existing.id);
        sellerSaved = !updErr;
      } else {
        const { error: insErr } = await supabaseAdmin.from('sellers').insert(sellerPayload);
        sellerSaved = !insErr;
      }
    } catch {}
  }
  return { vaultSaved: Boolean(vaultSaved), sellerSaved: Boolean(sellerSaved) };
}

/**
 * Repairs local Prisma StoreSettings & db.json after a verified Supabase login so future logins
 * are instant and never hit stale-hash 401 errors.
 */
async function healLocalSellerCredentialCache(params: {
  email: string;
  password: string;
  storeId: string;
  storeSlug: string;
  storeName: string;
  phone?: string;
  category?: string;
  passwordHash?: string;
  passwordSalt?: string;
}): Promise<void> {
  const cleanEmail = params.email.trim().toLowerCase();
  const creds =
    params.passwordHash && params.passwordSalt
      ? { hash: params.passwordHash, salt: params.passwordSalt }
      : hashSellerPassword(params.password);
  try {
    const existing = await prisma.storeSettings.findFirst({
      where: { storeId: { in: [params.storeId, params.storeSlug] } },
    });
    let social: Record<string, any> = {};
    try {
      social =
        typeof existing?.socialLinks === 'string'
          ? JSON.parse(existing.socialLinks)
          : (existing?.socialLinks || {});
    } catch {}
    if (typeof social !== 'object' || social === null || Array.isArray(social)) social = {};
    social._sellerAuth = {
      ...(social._sellerAuth || {}),
      email: cleanEmail,
      passwordHash: creds.hash,
      salt: creds.salt,
    };
    if (existing?.id) {
      await prisma.storeSettings.update({
        where: { id: existing.id },
        data: { socialLinks: JSON.stringify(social) },
      });
    } else {
      await prisma.storeSettings.upsert({
        where: { id: `settings_${params.storeSlug}` },
        update: { socialLinks: JSON.stringify(social) },
        create: {
          id: `settings_${params.storeSlug}`,
          storeId: params.storeSlug,
          storeName: params.storeName || params.storeSlug,
          email: cleanEmail,
          phone: params.phone || '',
          address: '',
          currency: 'INR',
          locale: 'en-IN',
          socialLinks: JSON.stringify(social),
          paymentMethods: JSON.stringify(['upi', 'cards', 'netbanking', 'cod']),
          policies: JSON.stringify({}),
        },
      });
    }
  } catch {}
  try {
    const db = readDbJsonSafe();
    if (!Array.isArray(db.stores)) db.stores = [];
    const idx = db.stores.findIndex(
      (s: any) =>
        String(s.id || '').toLowerCase() === params.storeId.toLowerCase() ||
        String(s.slug || '').toLowerCase() === params.storeSlug.toLowerCase()
    );
    const authBlock = { email: cleanEmail, passwordHash: creds.hash, salt: creds.salt };
    if (idx >= 0) {
      db.stores[idx]._sellerAuth = { ...(db.stores[idx]._sellerAuth || {}), ...authBlock };
      db.stores[idx].owner_email = cleanEmail;
    } else {
      db.stores.unshift({
        id: params.storeId,
        slug: params.storeSlug,
        name: params.storeName || params.storeSlug,
        category: params.category || 'general',
        owner_email: cleanEmail,
        phone: params.phone || '',
        _sellerAuth: authBlock,
      });
    }
    writeDbJsonSafe(db);
  } catch {}
}

function parseJsonSafe(raw: any): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

export async function loginSeller(body: Record<string, any>) {
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const requestedStoreId = body.storeId ? normalizeTenantStoreId(body.storeId) : undefined;
  if (!email || !password) {
    return { status: 400, success: false, error: 'Email and password are required.' };
  }

  // Ensure local data is hydrated from Supabase after Render sleep/restart
  try { await ensureHydratedFromSupabase(false); } catch {}

  // Demo ArtisanCrafts seller credential support
  if (email === 'priya@artisancrafts.in' && password === 'sellerhub-secure-passkey') {
    const token = signSellerToken({ email, storeId: 'artisancrafts' });
    return {
      status: 200,
      success: true,
      token,
      user: { email, store_id: 'artisancrafts', store_name: 'ArtisanCrafts by Priya', role: 'SELLER' },
      store: { id: 'artisancrafts', slug: 'artisancrafts', name: 'ArtisanCrafts by Priya', owner_email: email },
    };
  }

  // 1. Check Prisma StoreSettings (_sellerAuth)
  // NOTE: On local hash mismatch, DO NOT return 401 immediately — always fall through to
  // Supabase authoritative credentials so stale local/ephemeral caches never lock out a seller.
  let localMatchedWrongPassword = false;
  try {
    const allSettings = await prisma.storeSettings.findMany();
    for (const st of allSettings) {
      if (requestedStoreId && !isTenantMatch(requestedStoreId, st.storeId)) continue;
      const social = parseJsonSafe(st.socialLinks);
      const auth = social._sellerAuth;
      if (auth && String(auth.email || '').trim().toLowerCase() === email) {
        if (auth.passwordHash && auth.salt && verifySellerPassword(password, auth.passwordHash, auth.salt)) {
          const storeRow = await prisma.store.findFirst({
            where: { OR: [{ id: st.storeId }, { slug: st.storeId }] },
          });
          const storeObj = {
            id: storeRow?.id || st.storeId,
            slug: storeRow?.slug || st.storeId,
            name: storeRow?.name || st.storeName,
            category: storeRow?.category || 'general',
            owner_email: email,
            phone: st.phone,
          };
          const token = signSellerToken({ email, storeId: storeObj.slug });
          return {
            status: 200,
            success: true,
            token,
            user: { email, store_id: storeObj.id, store_name: storeObj.name, role: 'SELLER' },
            store: storeObj,
          };
        }
        localMatchedWrongPassword = true;
      }
    }
  } catch {}

  // 2. Check data/db.json stores (_sellerAuth)
  try {
    const db = readDbJsonSafe();
    const stores = Array.isArray(db.stores) ? db.stores : [];
    for (const s of stores) {
      if (requestedStoreId && !isTenantMatch(requestedStoreId, s.id || s.slug)) continue;
      const auth = s._sellerAuth;
      const sEmail = String(auth?.email || s.owner_email || '').trim().toLowerCase();
      if (auth && sEmail === email && auth.passwordHash && auth.salt) {
        if (verifySellerPassword(password, auth.passwordHash, auth.salt)) {
          const storeObj = {
            id: s.id || s.slug,
            slug: s.slug || s.id,
            name: s.name,
            category: s.category || 'general',
            owner_email: email,
            phone: s.phone || '',
          };
          const token = signSellerToken({ email, storeId: storeObj.slug });
          return {
            status: 200,
            success: true,
            token,
            user: { email, store_id: storeObj.id, store_name: storeObj.name, role: 'SELLER' },
            store: storeObj,
          };
        }
        localMatchedWrongPassword = true;
      }
    }
  } catch {}

  // 3. Authoritative Supabase check (vault -> sellers -> stores -> store_settings -> isolated Auth)
  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    try {
      let supabaseErrorCount = 0;
      const escapeLike = (v: string) => v.replace(/[%_\\]/g, (ch) => '\\' + ch);
      const finishSupabaseLogin = async (rawStoreObj: {
        id: string;
        slug: string;
        name: string;
        category: string;
        owner_email: string;
        phone: string;
      }, hash?: string, salt?: string) => {
        // Resolve canonical id/slug/name from public.stores so mismatched store_id vs slug never opens a wrong tenant
        let storeObj = { ...rawStoreObj };
        try {
          const { data: canonicalStore } = await supabaseAdmin!
            .from('stores')
            .select('id, slug, name, category, owner_email, phone')
            .or(`id.eq.${rawStoreObj.id},slug.eq.${rawStoreObj.slug},slug.eq.${rawStoreObj.id}`)
            .limit(1)
            .maybeSingle();
          if (canonicalStore?.id) {
            storeObj = {
              id: String(canonicalStore.id),
              slug: String(canonicalStore.slug || canonicalStore.id),
              name: String(canonicalStore.name || rawStoreObj.name || canonicalStore.slug),
              category: String(canonicalStore.category || rawStoreObj.category || 'general'),
              owner_email: email,
              phone: String(canonicalStore.phone || rawStoreObj.phone || ''),
            };
          }
        } catch {}
        // Heal local cache synchronously (bounded to 2.5s) so the immediate /seller redirect sees the store row
        await Promise.race([
          healLocalSellerCredentialCache({
            email,
            password,
            storeId: storeObj.id,
            storeSlug: storeObj.slug,
            storeName: storeObj.name,
            phone: storeObj.phone,
            category: storeObj.category,
            passwordHash: hash,
            passwordSalt: salt,
          }).catch(() => {}),
          new Promise<void>((r) => setTimeout(r, 2500)),
        ]);
        const creds = hash && salt ? { hash, salt } : hashSellerPassword(password);
        void persistSellerCredentialMirror({
          email,
          storeId: storeObj.id,
          storeSlug: storeObj.slug,
          storeName: storeObj.name,
          phone: storeObj.phone,
          passwordHash: creds.hash,
          passwordSalt: creds.salt,
        }).catch(() => {});
        // Self-heal public.stores.owner_email + preferences._sellerAuth if wiped earlier
        void (async () => {
          try {
            const { data: curSt } = await supabaseAdmin!
              .from('stores')
              .select('id, owner_email, preferences')
              .eq('id', storeObj.id)
              .limit(1)
              .maybeSingle();
            if (curSt?.id) {
              const curPrefs = parseJsonSafe(curSt.preferences);
              if (!curSt.owner_email || !curPrefs?._sellerAuth?.passwordHash) {
                curPrefs._sellerAuth = { email, passwordHash: creds.hash, salt: creds.salt };
                await supabaseAdmin!
                  .from('stores')
                  .update({ owner_email: curSt.owner_email || email, preferences: curPrefs })
                  .eq('id', curSt.id);
              }
            }
          } catch {}
        })();
        const token = signSellerToken({ email, storeId: storeObj.slug });
        return {
          status: 200,
          success: true,
          token,
          user: { email, store_id: storeObj.id, store_name: storeObj.name, role: 'SELLER' },
          store: storeObj,
        };
      };

      // 3a. Check dedicated seller_credentials_vault first (never wiped by settings/location updates)
      try {
        let vaultRes: any = await Promise.race([
          supabaseAdmin
            .from('seller_credentials_vault')
            .select('store_id, store_slug, store_name, phone, password_hash, password_salt')
            .eq('email', email)
            .limit(1)
            .maybeSingle(),
          new Promise<{ data: null; error: { message: string } }>((resolve) =>
            setTimeout(() => resolve({ data: null, error: { message: 'timeout' } }), 12000)
          ),
        ]);
        if (vaultRes?.error) {
          console.warn('[loginSeller] vault lookup error:', vaultRes.error.message || vaultRes.error);
          if (/timeout|fetch/i.test(String(vaultRes.error.message || ''))) supabaseErrorCount++;
        }
        if (!vaultRes?.data) {
          const fallbackVault: any = await Promise.race([
            supabaseAdmin
              .from('seller_credentials_vault')
              .select('store_id, store_slug, store_name, phone, password_hash, password_salt')
              .ilike('email', escapeLike(email))
              .limit(1)
              .maybeSingle(),
            new Promise<{ data: null }>((resolve) => setTimeout(() => resolve({ data: null }), 8000)),
          ]);
          if (fallbackVault?.data) vaultRes = fallbackVault;
        }
        const vRow = (vaultRes as any)?.data;
        if (vRow?.password_hash && vRow?.password_salt) {
          if (!requestedStoreId || isTenantMatch(requestedStoreId, vRow.store_slug || vRow.store_id || '')) {
            if (verifySellerPassword(password, vRow.password_hash, vRow.password_salt)) {
              const sid = vRow.store_id || vRow.store_slug || requestedStoreId || 'artisancrafts';
              return await finishSupabaseLogin(
                {
                  id: sid,
                  slug: vRow.store_slug || sid,
                  name: vRow.store_name || sid,
                  category: 'general',
                  owner_email: email,
                  phone: vRow.phone || '',
                },
                vRow.password_hash,
                vRow.password_salt
              );
            }
          }
        }
      } catch {}

      // 3b. Check public.sellers
      let sbSeller: any = await Promise.race([
        supabaseAdmin
          .from('sellers')
          .select('store_id, store_name, email, phone, password_hash, password_salt')
          .eq('email', email)
          .limit(1)
          .maybeSingle(),
        new Promise<{ data: null; error: { message: string } }>((resolve) =>
          setTimeout(() => resolve({ data: null, error: { message: 'timeout' } }), 12000)
        ),
      ]);
      if (sbSeller?.error) {
        console.warn('[loginSeller] sellers lookup error:', sbSeller.error.message || sbSeller.error);
        if (/timeout|fetch/i.test(String(sbSeller.error.message || ''))) supabaseErrorCount++;
      }
      if (!sbSeller?.data) {
        const fbSeller: any = await Promise.race([
          supabaseAdmin
            .from('sellers')
            .select('store_id, store_name, email, phone, password_hash, password_salt')
            .ilike('email', escapeLike(email))
            .limit(1)
            .maybeSingle(),
          new Promise<{ data: null }>((resolve) => setTimeout(() => resolve({ data: null }), 8000)),
        ]);
        if (fbSeller?.data) sbSeller = fbSeller;
      }
      const sellerRow = (sbSeller as any)?.data;

      if (sellerRow?.password_hash && sellerRow?.password_salt) {
        if (!requestedStoreId || isTenantMatch(requestedStoreId, sellerRow.store_id || '')) {
          if (verifySellerPassword(password, sellerRow.password_hash, sellerRow.password_salt)) {
            const sid = sellerRow.store_id || requestedStoreId || 'artisancrafts';
            return await finishSupabaseLogin(
              {
                id: sid,
                slug: sid,
                name: sellerRow.store_name || sid,
                category: 'general',
                owner_email: email,
                phone: sellerRow.phone || '',
              },
              sellerRow.password_hash,
              sellerRow.password_salt
            );
          }
        }
      }

      // 3c. Check public.stores (owner_email -> preferences._sellerAuth / settings._sellerAuth)
      const sbStoresRes = await Promise.race([
        supabaseAdmin
          .from('stores')
          .select('id, slug, name, category, owner_email, phone, preferences, settings')
          .ilike('owner_email', email)
          .limit(5),
        new Promise<{ data: null }>((resolve) => setTimeout(() => resolve({ data: null }), 12000)),
      ]);
      const sbStores = Array.isArray((sbStoresRes as any)?.data) ? (sbStoresRes as any).data : [];
      for (const st of sbStores) {
        if (requestedStoreId && !isTenantMatch(requestedStoreId, st.id || st.slug)) continue;
        const prefs = parseJsonSafe(st.preferences);
        const stSettings = parseJsonSafe(st.settings);
        const stSocial = parseJsonSafe(stSettings.socialLinks);
        const auth = prefs._sellerAuth || stSettings._sellerAuth || stSocial._sellerAuth;
        if (auth && String(auth.email || '').trim().toLowerCase() === email && auth.passwordHash && auth.salt) {
          if (verifySellerPassword(password, auth.passwordHash, auth.salt)) {
            return await finishSupabaseLogin(
              {
                id: st.id,
                slug: st.slug || st.id,
                name: st.name || st.slug,
                category: st.category || 'general',
                owner_email: email,
                phone: st.phone || sellerRow?.phone || '',
              },
              auth.passwordHash,
              auth.salt
            );
          }
        }
      }

      // 3d. Check public.store_settings directly (covers sellers whose credentials live only in store_settings.settings)
      try {
        const candidateStoreIds = Array.from(
          new Set(
            [
              sellerRow?.store_id,
              ...sbStores.map((st: any) => st.id),
              ...sbStores.map((st: any) => st.slug),
              requestedStoreId,
            ].filter(Boolean)
          )
        );
        const ssQuery =
          candidateStoreIds.length > 0
            ? supabaseAdmin.from('store_settings').select('store_id, settings').in('store_id', candidateStoreIds).limit(10)
            : supabaseAdmin.from('store_settings').select('store_id, settings').limit(500);
        const ssRes = await Promise.race([
          ssQuery,
          new Promise<{ data: null }>((resolve) => setTimeout(() => resolve({ data: null }), 12000)),
        ]);
        for (const row of Array.isArray((ssRes as any)?.data) ? (ssRes as any).data : []) {
          if (!row?.store_id || row.store_id === '__platform_admin__') continue;
          if (requestedStoreId && !isTenantMatch(requestedStoreId, row.store_id)) continue;
          const sObj = parseJsonSafe(row.settings);
          const sSocial = parseJsonSafe(sObj.socialLinks);
          const auth = sObj._sellerAuth || sSocial._sellerAuth;
          if (auth && String(auth.email || '').trim().toLowerCase() === email && auth.passwordHash && auth.salt) {
            if (verifySellerPassword(password, auth.passwordHash, auth.salt)) {
              return await finishSupabaseLogin(
                {
                  id: row.store_id,
                  slug: row.store_id,
                  name: String(sObj.storeName || sellerRow?.store_name || row.store_id),
                  category: 'general',
                  owner_email: email,
                  phone: String(sObj.phone || sellerRow?.phone || ''),
                },
                auth.passwordHash,
                auth.salt
              );
            }
          }
        }
      } catch {}

      // 3e. Isolated Supabase Auth password verification (ephemeral client — NEVER mutates supabaseAdmin!)
      const authUser = await verifySupabaseAuthPasswordIsolated(email, password);
      if (authUser) {
        const metaStoreId = String(
          authUser.user_metadata?.store_id || sellerRow?.store_id || sbStores[0]?.slug || sbStores[0]?.id || ''
        ).trim();
        if (metaStoreId && (!requestedStoreId || isTenantMatch(requestedStoreId, metaStoreId))) {
          return await finishSupabaseLogin({
            id: metaStoreId,
            slug: metaStoreId,
            name: authUser.user_metadata?.store_name || sellerRow?.store_name || sbStores[0]?.name || metaStoreId,
            category: sbStores[0]?.category || 'general',
            owner_email: email,
            phone: authUser.user_metadata?.phone || sellerRow?.phone || sbStores[0]?.phone || '',
          });
        }
      }
      if (supabaseErrorCount >= 2 && !localMatchedWrongPassword) {
        return {
          status: 503,
          success: false,
          error: 'Authentication service is waking up. Please try signing in again in a moment.',
        };
      }
    } catch (sbEx: any) {
      console.warn('[loginSeller] Supabase auth error:', sbEx?.message || sbEx);
    }
  }

  void localMatchedWrongPassword;
  return { status: 401, success: false, error: 'Invalid merchant email or password.' };
}

export async function completeOrUpdateOnboarding(body: Record<string, any>, fallbackStoreId?: string) {
  const rawStoreId = body.storeId || fallbackStoreId;
  const oldStoreId = rawStoreId ? normalizeTenantStoreId(rawStoreId) : undefined;
  const storeName = String(body.storeName || body.name || '').trim();
  const requestedSlug = body.slug ? deriveCleanSlug(String(body.slug)) : (storeName ? deriveCleanSlug(storeName) : undefined);
  const catMeta = body.category ? getCategoryMeta(body.category) : undefined;
  const upiId = String(body.upiId || '').trim();
  const phone = String(body.phone || '').trim();
  const gstMode = body.gstMode ? String(body.gstMode).trim() : undefined;
  const gstin = body.gstin !== undefined ? String(body.gstin).trim().toUpperCase() : undefined;
  const msmeUdyam = body.msmeUdyam !== undefined ? String(body.msmeUdyam).trim().toUpperCase() : undefined;
  const themeId = body.themeId ? String(body.themeId).trim() : undefined;
  const catalogMode = body.catalogMode ? String(body.catalogMode).trim() : undefined;
  const status = String(body.status || 'IN_PROGRESS');
  const step = Number(body.step || 1);

  if (gstMode === 'registered' && gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
    return { status: 400, success: false, error: 'Invalid GSTIN format. Must be 15 characters (e.g. 27AABCU9603R1ZM).' };
  }

  let targetStoreId = oldStoreId || (requestedSlug ? await resolveUniqueSlug(requestedSlug) : 'artisancrafts');
  let finalSlug = requestedSlug || targetStoreId;

  // If seller changed storeName / slug during onboarding, make sure slug stays clean & unique
  if (requestedSlug && oldStoreId && requestedSlug !== oldStoreId && !isTenantMatch('artisancrafts', oldStoreId)) {
    finalSlug = await resolveUniqueSlug(requestedSlug, oldStoreId);
  }

  // Update Prisma Store
  try {
    const existingStore = await prisma.store.findFirst({
      where: { OR: [{ id: targetStoreId }, { slug: targetStoreId }, ...(finalSlug ? [{ slug: finalSlug }] : [])] },
    });
    if (existingStore) {
      await prisma.store.update({
        where: { id: existingStore.id },
        data: {
          ...(storeName ? { name: storeName } : {}),
          ...(catMeta ? { category: catMeta.value } : {}),
          ...(finalSlug && finalSlug !== existingStore.slug ? { slug: finalSlug } : {}),
        },
      });
    } else if (storeName) {
      await prisma.store.create({
        data: {
          id: targetStoreId,
          slug: finalSlug,
          name: storeName,
          ownerEmail: String(body.email || '').trim().toLowerCase() || undefined,
          category: catMeta?.value || 'general',
        },
      });
    }
  } catch (err: any) {
    console.warn('[completeOrUpdateOnboarding] Prisma store warning:', err?.message);
  }

  // Update StoreSettings
  try {
    let resolvedName = storeName;
    let resolvedCategory = catMeta;
    let resolvedPhone = phone;

    const existingSettings = await settingsService.get(undefined, targetStoreId);
    let social: Record<string, any> = {};
    try {
      social = existingSettings?.socialLinks
        ? (typeof existingSettings.socialLinks === 'string' ? JSON.parse(existingSettings.socialLinks) : existingSettings.socialLinks)
        : {};
    } catch {}

    if (!resolvedName && existingSettings?.storeName) resolvedName = existingSettings.storeName;
    if (!resolvedPhone && existingSettings?.phone) resolvedPhone = existingSettings.phone;
    if (!resolvedCategory && social._merchantProfile?.category) {
      resolvedCategory = getCategoryMeta(social._merchantProfile.category);
    }

    const existingStatus = String(social._sellerAuth?.onboardingStatus || social._onboarding?.status || '');
    const effectiveStatus = existingStatus === 'COMPLETED' && status !== 'COMPLETED' ? 'COMPLETED' : status;
    const effectiveStep = existingStatus === 'COMPLETED' && step < 6 ? 6 : step;

    social._merchantProfile = {
      ...(social._merchantProfile || {}),
      ...(resolvedName ? { name: resolvedName } : {}),
      ...(resolvedPhone ? { phone: resolvedPhone } : {}),
      ...(resolvedCategory ? { businessType: resolvedCategory.label, category: resolvedCategory.value } : {}),
      ...(gstMode ? { gstMode } : {}),
      ...(gstin !== undefined ? { gstin } : {}),
      ...(msmeUdyam !== undefined ? { msmeUdyam } : {}),
      ...(upiId ? { upiId } : {}),
      ...(body.bankAccount ? { bankAccount: String(body.bankAccount) } : {}),
      ...(body.ifsc ? { ifsc: String(body.ifsc).toUpperCase() } : {}),
    };
    social._sellerAuth = {
      ...(social._sellerAuth || {}),
      onboardingStatus: effectiveStatus,
      onboardingStep: effectiveStep,
      ...(body.paymentVerified !== undefined ? { paymentVerified: Boolean(body.paymentVerified) } : {}),
      ...(body.utrNumber ? { utrNumber: String(body.utrNumber) } : {}),
    };
    social._onboarding = {
      ...(social._onboarding || {}),
      status: effectiveStatus,
      step: effectiveStep,
      updatedAt: new Date().toISOString(),
    };

    if (existingSettings?.id) {
      await settingsService.update(existingSettings.id, {
        ...(storeName ? { storeName } : {}),
        ...(phone ? { phone } : {}),
        ...(body.logoUrl ? { logoUrl: String(body.logoUrl).trim() } : {}),
        ...(body.faviconUrl || body.logoUrl ? { faviconUrl: String(body.faviconUrl || body.logoUrl).trim() } : {}),
        ...(body.email ? { email: String(body.email).trim().toLowerCase() } : {}),
        socialLinks: JSON.stringify(social),
      });
    } else {
      const isArtisan = isTenantMatch(targetStoreId, 'artisancrafts');
      await settingsService.create({
        ...(isArtisan
          ? sampleSettings
          : {
              currency: 'INR',
              locale: 'en-IN',
              paymentMethods: '["upi","cards","netbanking","cod"]',
              policies: '{}',
              version: 1,
            }),
        id: `settings_${targetStoreId}`,
        storeId: targetStoreId,
        storeName: resolvedName || targetStoreId,
        logoUrl: body.logoUrl ? String(body.logoUrl).trim() : '',
        faviconUrl: body.faviconUrl || body.logoUrl ? String(body.faviconUrl || body.logoUrl).trim() : '',
        email: String(body.email || ''),
        phone: resolvedPhone || '',
        address: '',
        socialLinks: JSON.stringify(social),
      } as any);
    }
  } catch (err: any) {
    console.warn('[completeOrUpdateOnboarding] StoreSettings warning:', err?.message);
  }

  // Update Blueprint
  let resolvedBlueprintTheme: any = {};
  try {
    const bpRes = await blueprintStorage.load({ storeId: targetStoreId });
    const baseBlueprint =
      bpRes.success && bpRes.data?.blueprint
        ? bpRes.data.blueprint
        : buildTailoredBlueprint({
            storeId: targetStoreId,
            slug: finalSlug,
            name: storeName || targetStoreId,
            categoryLabel: catMeta?.label || 'General Retail & Multi-Category Store',
            email: String(body.email || ''),
            phone,
            themeId: themeId || catMeta?.defaultTheme || 'sovereign-obsidian-gold',
            catalogMode: catalogMode || 'clean_blank',
          });

    if (storeName && baseBlueprint.store) baseBlueprint.store.name = storeName;
    if (finalSlug && baseBlueprint.store) baseBlueprint.store.slug = finalSlug;
    if (catMeta && baseBlueprint.store) baseBlueprint.store.category = catMeta.label;
    if (phone && baseBlueprint.store) baseBlueprint.store.contactPhone = phone;
    if (body.tagline && baseBlueprint.store) baseBlueprint.store.description = String(body.tagline).trim();
    if (body.logoUrl && baseBlueprint.store) baseBlueprint.store.logoUrl = String(body.logoUrl).trim();
    if (body.faviconUrl && baseBlueprint.store) baseBlueprint.store.faviconUrl = String(body.faviconUrl).trim();
    if (storeName && Array.isArray(baseBlueprint.pages)) {
      baseBlueprint.pages.forEach((p: any) => {
        if (!Array.isArray(p?.sections)) return;
        p.sections.forEach((s: any) => {
          if (s.type === 'header' && s.props) {
            if (!s.props.logoText || /ArtisanCrafts/i.test(String(s.props.logoText))) {
              s.props.logoText = storeName;
            }
            if (body.logoUrl) s.props.logoUrl = String(body.logoUrl).trim();
          }
          if (s.type === 'footer' && s.props) {
            if (!s.props.brandName || /ArtisanCrafts/i.test(String(s.props.brandName))) {
              s.props.brandName = storeName;
            }
            if (body.logoUrl) s.props.logoUrl = String(body.logoUrl).trim();
          }
        });
      });
    }
    const normalizedOnboardingBp = applyOnboardingThemeToBlueprint(
      baseBlueprint,
      themeId || undefined,
      body.primaryColor ? String(body.primaryColor).trim() : undefined
    );
    resolvedBlueprintTheme = normalizedOnboardingBp.theme || {};

    const mode = catalogMode === 'sample' || catalogMode === 'sample_pack' ? 'sample' : 'live';
    await blueprintStorage.save({
      storeId: targetStoreId,
      blueprint: normalizedOnboardingBp,
      dataSourceMode: mode,
    });
  } catch (err: any) {
    console.warn('[completeOrUpdateOnboarding] Blueprint warning:', err?.message);
  }

  const localStoreUrl = `/preview/index.html?store=${encodeURIComponent(finalSlug)}`;
  const publishedUrl = resolvePublishedStoreUrl(finalSlug);

  const latestStore = await prisma.store.findFirst({ where: { id: targetStoreId } }).catch(() => null);
  const effectiveCategory = catMeta || (latestStore?.category ? getCategoryMeta(latestStore.category) : undefined);

  const resolvedThemeId = themeId || effectiveCategory?.defaultTheme || 'sovereign-obsidian-gold';
  const updatedStore = {
    id: targetStoreId,
    slug: finalSlug,
    name: storeName || latestStore?.name || targetStoreId,
    category: effectiveCategory?.value || 'general',
    categoryDisplayName: effectiveCategory?.label || 'General Retail & Multi-Category Store',
    phone,
    gstMode,
    gstin,
    msmeUdyam,
    upiId,
    logoUrl: body.logoUrl ? String(body.logoUrl).trim() : undefined,
    faviconUrl: (body.faviconUrl || body.logoUrl) ? String(body.faviconUrl || body.logoUrl).trim() : undefined,
    tagline: body.tagline ? String(body.tagline).trim() : undefined,
    themeId: resolvedThemeId,
    localStoreUrl,
    publishedUrl,
    onboardingStep: step,
    onboardingCompleted: status === 'COMPLETED',
  };

  // Update db.json store entry
  const db = readDbJsonSafe();
  if (!Array.isArray(db.stores)) db.stores = [];
  const idx = db.stores.findIndex((s: any) => s.id === targetStoreId || s.id === oldStoreId);
  if (idx !== -1) {
    db.stores[idx] = { ...db.stores[idx], ...updatedStore, updatedAt: new Date().toISOString() };
  } else {
    db.stores.unshift({ ...updatedStore, owner_email: body.email || '', createdAt: new Date().toISOString() });
  }
  writeDbJsonSafe(db);

  // Sync Supabase reliably (sequential stores -> sellers -> store_themes -> store_settings, exact live columns)
  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    const sbAdmin = supabaseAdmin;
    try {
      const nowIso = new Date().toISOString();
      const syncOnboarding = async () => {
        const { data: existingStore } = await sbAdmin
          .from('stores')
          .select('preferences,settings,owner_email')
          .eq('id', targetStoreId)
          .maybeSingle();

        const prevPrefs = (existingStore?.preferences && typeof existingStore.preferences === 'object')
          ? existingStore.preferences
          : {};
        const prevSettings = (existingStore?.settings && typeof existingStore.settings === 'object')
          ? existingStore.settings
          : {};
        const resolvedEmail = String(body.email || existingStore?.owner_email || latestStore?.ownerEmail || '').trim().toLowerCase();

        const nextPrefs = {
          ...prevPrefs,
          onboarding_status: status,
          onboarding_step: step,
          upi_id: upiId || prevPrefs.upi_id || '',
          gstin: gstin || prevPrefs.gstin || '',
          gstMode,
          msmeUdyam,
          payment_verified: Boolean(body.paymentVerified ?? prevPrefs.payment_verified),
          utr_number: body.utrNumber || prevPrefs.utr_number || null,
          ...(body.logoUrl ? { logoUrl: String(body.logoUrl).trim() } : {}),
          ...(body.faviconUrl || body.logoUrl ? { faviconUrl: String(body.faviconUrl || body.logoUrl).trim() } : {}),
        };
        const nextSettings = {
          ...prevSettings,
          storeName: updatedStore.name,
          category: updatedStore.category,
          ...(resolvedEmail ? { email: resolvedEmail } : {}),
          ...(phone ? { phone } : {}),
          ...(body.logoUrl ? { logoUrl: String(body.logoUrl).trim() } : {}),
          ...(body.faviconUrl || body.logoUrl ? { faviconUrl: String(body.faviconUrl || body.logoUrl).trim() } : {}),
          updatedAt: nowIso,
        };

        const { error: stErr } = await sbAdmin.from('stores').upsert(
          {
            id: targetStoreId,
            name: updatedStore.name,
            slug: finalSlug,
            ...(resolvedEmail ? { owner_email: resolvedEmail } : {}),
            phone: phone || null,
            gst_number: gstin || null,
            category: updatedStore.category,
            ...(Object.keys(resolvedBlueprintTheme).length ? { theme_config: resolvedBlueprintTheme } : {}),
            preferences: nextPrefs,
            settings: nextSettings,
          },
          { onConflict: 'id' }
        );
        if (stErr) console.warn('[SellerAuth.onboarding] stores upsert error:', stErr.message);

        if (resolvedEmail) {
          const { error: slErr } = await sbAdmin.from('sellers').upsert(
            {
              store_id: targetStoreId,
              email: resolvedEmail,
              phone: phone || '',
              full_name: updatedStore.name,
              store_name: updatedStore.name,
              onboarding_status: status,
              onboarding_step: step,
              theme_id: updatedStore.themeId,
              upi_id: upiId || '',
              gstin: gstin || null,
              updated_at: nowIso,
            },
            { onConflict: 'email' }
          );
          if (slErr) console.warn('[SellerAuth.onboarding] sellers upsert error:', slErr.message);
          // Keep seller_credentials_vault slug/name/onboarding metadata synced strictly for this owner email
          await sbAdmin
            .from('seller_credentials_vault')
            .update({
              store_id: targetStoreId,
              store_slug: finalSlug,
              store_name: updatedStore.name,
              onboarding_status: status,
              onboarding_step: step,
              updated_at: nowIso,
            })
            .eq('email', resolvedEmail)
            .eq('store_id', targetStoreId);
        }

        await Promise.allSettled([
          sbAdmin
            .from('store_themes')
            .upsert(
              {
                id: `theme_${targetStoreId}_${resolvedThemeId}`,
                store_id: targetStoreId,
                active_theme_id: resolvedThemeId,
                name: `${updatedStore.name} Theme`,
                primary_color: resolvedBlueprintTheme?.colors?.primary || '#10b981',
                ...(body.logoUrl ? { logo_url: String(body.logoUrl).trim() } : {}),
                is_published: false,
                updated_at: nowIso,
              },
              { onConflict: 'id' }
            ),
          sbAdmin
            .from('store_settings')
            .upsert(
              {
                store_id: targetStoreId,
                settings: nextSettings,
                updated_at: nowIso,
              },
              { onConflict: 'store_id' }
            ),
        ]);
      };
      await Promise.race([
        syncOnboarding(),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    } catch (syncErr: any) {
      console.warn('[SellerAuth.onboarding] Supabase sync warning:', syncErr?.message || syncErr);
    }
  }

  // 3b. Record plan activation transaction if not yet recorded (syncs to SuperAdmin & Supabase)
  try {
    const { invalidateAdminTransactionsCache } = await import('../data/admin-transactions-service');
    const { invalidateAdminEscrowCache } = await import('../data/admin-escrow-service');
    recordPlanSubscriptionTransaction(targetStoreId, {
      planType: 'starter',
      planLabel: 'Starter Plan (120 Days Free)',
      billingCycle: 'MONTHLY',
      durationMonths: 4,
      amountInr: 0,
      actionLabel: `Activated via onboarding (${finalSlug})`,
      ownerEmail: String(body.email || latestStore?.ownerEmail || '').toLowerCase(),
      storeName: updatedStore?.name || finalSlug,
      referenceId: `PLAN-${targetStoreId}`,
      paymentMethod: 'Platform Trial Credit',
    });
    invalidateAdminTransactionsCache();
    invalidateAdminEscrowCache();
  } catch (walletErr: any) {
    console.warn('[completeOrUpdateOnboarding] Wallet creation warning:', walletErr?.message);
  }

  const refreshedToken = signSellerToken({
    email: String(body.email || latestStore?.ownerEmail || 'seller@sellerhub.in').trim().toLowerCase(),
    storeId: finalSlug,
  });

  // Persist seller location updates supplied during onboarding (Step 1-6) across Prisma, db.json, Blueprint & Supabase
  try {
    const resolvedLoc = await resolveCompleteSellerLocation(body);
    if (resolvedLoc) {
      const savedLocation = await persistSellerLocationEverywhere(finalSlug, resolvedLoc, {
        email: String(body.email || latestStore?.ownerEmail || '').trim().toLowerCase() || undefined,
        storeName: updatedStore.name,
      });
      (updatedStore as any).address = {
        street: savedLocation.street || savedLocation.address || '',
        city: savedLocation.city || '',
        state: savedLocation.state || '',
        pincode: savedLocation.pincode || '',
        country: savedLocation.country || 'India',
        lat: savedLocation.latitude,
        lng: savedLocation.longitude,
        coordinates: { lat: savedLocation.latitude, lng: savedLocation.longitude },
      };
    }
  } catch (locErr: any) {
    console.warn('[completeOrUpdateOnboarding] Location persistence warning:', locErr?.message);
  }

  return {
    status: 200,
    success: true,
    message: status === 'COMPLETED' ? 'Store onboarding completed!' : 'Onboarding step synced.',
    token: refreshedToken,
    store: updatedStore,
    localStoreUrl,
    publishedUrl,
  };
}

export async function discardSellerOnboarding(params: { storeId?: string; email?: string }) {
  const storeId = params.storeId ? normalizeTenantStoreId(params.storeId) : '';
  const email = String(params.email || '').trim().toLowerCase();
  if (!storeId || isTenantMatch('artisancrafts', storeId)) {
    return { success: true, message: 'Draft onboarding cleared locally.' };
  }

  // Verify it is actually an incomplete IN_PROGRESS draft before purging DB records
  let isIncompleteDraft = false;
  try {
    const existingSettings = await settingsService.get(undefined, storeId);
    if (existingSettings?.socialLinks) {
      const social = typeof existingSettings.socialLinks === 'string'
        ? JSON.parse(existingSettings.socialLinks)
        : existingSettings.socialLinks;
      if (social?._sellerAuth?.onboardingStatus === 'IN_PROGRESS') {
        if (!email || String(social._sellerAuth.email || '').toLowerCase() === email) {
          isIncompleteDraft = true;
        }
      }
    }
  } catch {}

  if (isIncompleteDraft) {
    try {
      await prisma.storeSettings.deleteMany({ where: { storeId } });
      await prisma.blueprintRecord.deleteMany({ where: { storeId } });
      await prisma.store.deleteMany({ where: { id: storeId } });
    } catch {}

    const db = readDbJsonSafe();
    if (Array.isArray(db.stores)) {
      db.stores = db.stores.filter((s: any) => s.id !== storeId && s.slug !== storeId);
      writeDbJsonSafe(db);
    }

    if (isSupabaseConfigured() && supabaseAdmin) {
      try {
        await Promise.race([
          Promise.allSettled([
            supabaseAdmin.from('sellers').delete().eq('store_id', storeId),
            supabaseAdmin.from('stores').delete().eq('id', storeId),
          ]),
          new Promise((resolve) => setTimeout(resolve, 1200)),
        ]);
      } catch {}
    }
  }

  return { success: true, message: 'Draft onboarding discarded.' };
}
