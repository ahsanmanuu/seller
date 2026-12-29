import fs from 'fs';
import path from 'path';
import { settingsService } from './settings';
import { sampleSettings } from './binding';
import { isSupabaseConfigured, supabaseAdmin } from '@/src/services/supabaseService';
import { normalizeTenantStoreId } from '../security/tenant';

export interface PolicyClause {
  id: string;
  heading: string;
  body: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category?: string;
}

export interface CustomPolicySection {
  id: string;
  title: string;
  subtitle?: string;
  slug: string;
  icon?: string;
  status?: 'live' | 'draft';
  content: string;
  clauses?: PolicyClause[];
  showInFooter?: boolean;
}

export interface NormalizedPolicyHub {
  privacyTitle: string;
  privacySubtitle: string;
  privacyStatus: 'live' | 'draft';
  privacyContent: string;
  privacyClauses: PolicyClause[];

  transitTitle: string;
  transitSubtitle: string;
  transitStatus: 'live' | 'draft';
  transitCoverage: string;
  transitContent: string;
  transitClauses: PolicyClause[];

  faqTitle: string;
  faqSubtitle: string;
  faqStatus: 'live' | 'draft';
  faqContent: string;
  faqItems: FaqItem[];

  termsTitle: string;
  termsSubtitle: string;
  termsStatus: 'live' | 'draft';
  termsJurisdiction: string;
  termsContent: string;
  termsClauses: PolicyClause[];

  customSections: CustomPolicySection[];

  // Legacy compatibility aliases for storefront generator & settings consumers
  privacy: string;
  transitInsurance: string;
  transit: string;
  faq: string;
  terms: string;
  shipping?: string;
  returns?: string;
  updatedAt: string;
}

export const DEFAULT_POLICY_HUB: NormalizedPolicyHub = {
  privacyTitle: 'Privacy Policy & User Data Protection',
  privacySubtitle: '256-Bit Encrypted Privacy & Zero Data Commercialization',
  privacyStatus: 'live',
  privacyContent:
    'We honor the trust placed in us by customers across India and globally. This Privacy Policy outlines our protocols for collecting, safeguarding, and utilizing your personal and transaction data.',
  privacyClauses: [
    {
      id: 'priv_1',
      heading: '1. Direct Data Collection & SellerHub Safeguards',
      body: 'We collect essential information required solely to authenticate orders, coordinate express air transit, and provide bespoke consultations—including name, shipping address, contact email, and phone number.',
    },
    {
      id: 'priv_2',
      heading: '2. Encrypted Transactions & Zero Data Commercialization',
      body: 'We never store raw payment card numbers, CVVs, or UPI PINs. All settlements are tokenized and processed through PCI-DSS certified gateways. Your personal information is never sold or leased.',
    },
    {
      id: 'priv_3',
      heading: '3. Customer Privacy Rights & Data Erasure',
      body: 'You retain full sovereignty over your profile and may request complete data portability or immediate account erasure at any time.',
    },
  ],

  transitTitle: 'Transit Insurance & Secure Dispatch',
  transitSubtitle: '100% Invoice Value Protection from Dispatch to Doorstep',
  transitStatus: 'live',
  transitCoverage: '100% Invoice Value • 48h Video Claim',
  transitContent:
    'Every order dispatched from our store is protected by end-to-end, comprehensive transit insurance from the moment it leaves our facility until it is securely delivered into your hands.',
  transitClauses: [
    {
      id: 'tr_1',
      heading: '1. Coverage for Breakage, Loss & Courier Perils',
      body: 'Our transit policy covers 100% of the invoice valuation against transit impact, accidental breakage, pilferage, and non-delivery during air or surface courier transit.',
    },
    {
      id: 'tr_2',
      heading: '2. 48-Hour Unboxing Inspection Protocol',
      body: 'Upon receiving your parcel, inspect the external tamper-evident seal. In the rare event of parcel tampering or internal damage, record a brief unboxing video and alert support within 48 hours.',
    },
    {
      id: 'tr_3',
      heading: '3. Priority Replacement or Full Refund',
      body: 'Once verified, we immediately dispatch a prioritized replacement or issue a 100% full reimbursement to your original payment method with zero deductions.',
    },
  ],

  faqTitle: 'Frequently Asked Questions',
  faqSubtitle: 'Shipping, Authenticity, Transit Protection & Order Support',
  faqStatus: 'live',
  faqContent: 'Find clear answers regarding product provenance, insured dispatch timelines, and returns.',
  faqItems: [
    {
      id: 'faq_1',
      question: 'How do I authenticate Geographical Indication (GI) tagged pieces?',
      answer:
        'Every piece is accompanied by a tamper-proof provenance seal and registered QR code linked directly to the corresponding origin registry number.',
      category: 'Authenticity',
    },
    {
      id: 'faq_2',
      question: 'What is your air transit and insured courier timeline?',
      answer:
        'All orders undergo multi-layer protective packaging and dispatch via insured express air courier within 24–48 hours. Domestic transit takes 2–4 business days.',
      category: 'Shipping',
    },
    {
      id: 'faq_3',
      question: 'Do you accept bespoke or bulk commissions?',
      answer:
        'Yes, our team regularly crafts bespoke editions and curated bulk commissions with dedicated timelines and insured delivery.',
      category: 'Orders',
    },
  ],

  termsTitle: 'Terms of Service & Store Conditions',
  termsSubtitle: 'Clear Order Settlement, Provenance & Governing Law',
  termsStatus: 'live',
  termsJurisdiction: 'Laws of India',
  termsContent:
    'By placing an order or browsing this storefront, you agree to these Terms of Service governing order confirmation, pricing, insured dispatch, and dispute resolution.',
  termsClauses: [
    {
      id: 'trm_1',
      heading: '1. Order Confirmation & Secure Settlement',
      body: 'Orders are confirmed upon successful authorization of payment via our encrypted gateway. Displayed pricing is inclusive of applicable GST unless noted otherwise.',
    },
    {
      id: 'trm_2',
      heading: '2. Insured Dispatch Timelines',
      body: 'Ready-to-ship items are dispatched within 24 to 48 hours. Custom commissions follow the crafting lead time indicated on the product page.',
    },
    {
      id: 'trm_3',
      heading: '3. Governing Law & Concierge Resolution',
      body: 'These terms are governed by the laws of India. Any disputes are addressed amicably through our dedicated support concierge prior to formal mediation.',
    },
  ],

  customSections: [],
  privacy: '',
  transitInsurance: '',
  transit: '',
  faq: '',
  terms: '',
  updatedAt: new Date().toISOString(),
};

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Strip active content from seller-authored raw HTML before it reaches buyer pages.
// (Regex-based, consistent with the existing sanitizer approach — not a full HTML parser.)
function stripDangerousPolicyHtml(html: string): string {
  return String(html || '')
    .replace(/<(script|iframe|object|embed|form|link|meta|base|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|iframe|object|embed|form|link|meta|base|title)\b[^>]*\/?>/gi, '')
    .replace(/\s(on\w+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(href|src|xlink:href)\s*=\s*(["'])\s*(javascript:|data\s*:\s*text\/html)/gi, ' $1="#"');
}

export function buildPolicyHtmlFromDoc(intro: string, clauses: PolicyClause[] = []): string {
  const parts: string[] = [];
  const trimmedIntro = (intro || '').trim();
  if (trimmedIntro) {
    if (trimmedIntro.includes('<p>') || trimmedIntro.includes('<h2>') || trimmedIntro.includes('<div>')) {
      parts.push(stripDangerousPolicyHtml(trimmedIntro));
    } else {
      trimmedIntro
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)
        .forEach((p) => parts.push(`<p>${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`));
    }
  }
  for (const c of clauses || []) {
    const h = (c.heading || '').trim();
    const b = (c.body || '').trim();
    if (!h && !b) continue;
    if (h) parts.push(`<h2>${escapeHtml(h)}</h2>`);
    if (b) {
      if (b.includes('<p>') || b.includes('<ul>')) parts.push(stripDangerousPolicyHtml(b));
      else parts.push(`<p>${escapeHtml(b).replace(/\n/g, '<br/>')}</p>`);
    }
  }
  return parts.join('\n');
}

export function sanitizePolicySlug(rawSlug: string, fallbackTitle: string): string {
  const base = (rawSlug || fallbackTitle || 'custom-policy')
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/\.html$/i, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || `custom-policy-${Date.now()}`;
}

export function normalizePolicyHub(rawInput: any): NormalizedPolicyHub {
  let parsed: Record<string, any> = {};
  if (typeof rawInput === 'string') {
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      parsed = {};
    }
  } else if (rawInput && typeof rawInput === 'object') {
    parsed = { ...rawInput };
  }

  const normalizeClauses = (val: any, fallback: PolicyClause[]): PolicyClause[] => {
    if (!Array.isArray(val)) return fallback;
    return val
      .map((c: any, idx: number) => ({
        id: String(c?.id || `clause_${idx}_${Date.now()}`),
        heading: String(c?.heading || '').trim(),
        body: String(c?.body || '').trim(),
      }))
      .filter((c) => c.heading || c.body);
  };

  const normalizeFaqItems = (val: any, fallback: FaqItem[]): FaqItem[] => {
    if (!Array.isArray(val)) return fallback;
    return val
      .map((f: any, idx: number) => ({
        id: String(f?.id || `faq_${idx}_${Date.now()}`),
        question: String(f?.question || '').trim(),
        answer: String(f?.answer || '').trim(),
        category: String(f?.category || 'General').trim(),
      }))
      .filter((f) => f.question || f.answer);
  };

  const normalizeCustomSections = (val: any, legacyCustom: any): CustomPolicySection[] => {
    const list: CustomPolicySection[] = [];
    if (Array.isArray(val)) {
      val.forEach((sec: any, idx: number) => {
        const title = String(sec?.title || '').trim();
        if (!title && !sec?.content) return;
        const slug = sanitizePolicySlug(String(sec?.slug || ''), title || `custom-${idx + 1}`);
        list.push({
          id: String(sec?.id || `custom_${idx}_${Date.now()}`),
          title: title || 'Custom Policy',
          subtitle: String(sec?.subtitle || '').trim(),
          slug,
          icon: String(sec?.icon || '✨').trim(),
          status: sec?.status === 'draft' ? 'draft' : 'live',
          content: String(sec?.content || '').trim(),
          clauses: Array.isArray(sec?.clauses) ? normalizeClauses(sec.clauses, []) : [],
          showInFooter: sec?.showInFooter !== false,
        });
      });
    } else if (legacyCustom && (legacyCustom.title || legacyCustom.content)) {
      const title = String(legacyCustom.title || 'Special Provision').trim();
      list.push({
        id: 'custom_legacy',
        title,
        subtitle: '',
        slug: sanitizePolicySlug(String(legacyCustom.slug || 'custom-policy'), title),
        icon: '✨',
        status: 'live',
        content: String(legacyCustom.content || '').trim(),
        clauses: [],
        showInFooter: true,
      });
    }
    return list;
  };

  const privacyClauses = normalizeClauses(parsed.privacyClauses, DEFAULT_POLICY_HUB.privacyClauses);
  const transitClauses = normalizeClauses(parsed.transitClauses, DEFAULT_POLICY_HUB.transitClauses);
  const termsClauses = normalizeClauses(parsed.termsClauses, DEFAULT_POLICY_HUB.termsClauses);
  const faqItems = normalizeFaqItems(parsed.faqItems, DEFAULT_POLICY_HUB.faqItems);
  const customSections = normalizeCustomSections(parsed.customSections, parsed.custom);
  // Dedupe slugs and protect reserved core-page slugs from collisions/overwrites.
  const RESERVED_POLICY_SLUGS = new Set(['privacy', 'transit-insurance', 'transit', 'terms', 'faq', 'index', 'shop', 'home', 'checkout', 'cart', 'login', 'register']);
  const seenSlugs = new Set<string>();
  for (const sec of customSections) {
    let slug = sec.slug;
    if (RESERVED_POLICY_SLUGS.has(slug)) slug = `custom-${slug}`;
    if (seenSlugs.has(slug)) {
      let n = 2;
      while (seenSlugs.has(`${slug}-${n}`)) n += 1;
      slug = `${slug}-${n}`;
    }
    seenSlugs.add(slug);
    sec.slug = slug;
  }

  const privacyContent = String(
    parsed.privacyContent ?? parsed.privacy ?? DEFAULT_POLICY_HUB.privacyContent
  );
  const transitContent = String(
    parsed.transitContent ?? parsed.transitInsurance ?? parsed.transit ?? parsed.shipping ?? DEFAULT_POLICY_HUB.transitContent
  );
  const faqContent = String(parsed.faqContent ?? parsed.faq ?? DEFAULT_POLICY_HUB.faqContent);
  const termsContent = String(parsed.termsContent ?? parsed.terms ?? DEFAULT_POLICY_HUB.termsContent);

  const privacyHtml = buildPolicyHtmlFromDoc(privacyContent, parsed.privacyClauses !== undefined ? privacyClauses : (parsed.privacy ? [] : privacyClauses));
  const transitHtml = buildPolicyHtmlFromDoc(transitContent, parsed.transitClauses !== undefined ? transitClauses : (parsed.transitInsurance || parsed.transit ? [] : transitClauses));
  const termsHtml = buildPolicyHtmlFromDoc(termsContent, parsed.termsClauses !== undefined ? termsClauses : (parsed.terms ? [] : termsClauses));

  return {
    privacyTitle: String(parsed.privacyTitle || DEFAULT_POLICY_HUB.privacyTitle),
    privacySubtitle: String(parsed.privacySubtitle || DEFAULT_POLICY_HUB.privacySubtitle),
    privacyStatus: parsed.privacyStatus === 'draft' ? 'draft' : 'live',
    privacyContent,
    privacyClauses,

    transitTitle: String(parsed.transitTitle || DEFAULT_POLICY_HUB.transitTitle),
    transitSubtitle: String(parsed.transitSubtitle || DEFAULT_POLICY_HUB.transitSubtitle),
    transitStatus: parsed.transitStatus === 'draft' ? 'draft' : 'live',
    transitCoverage: String(parsed.transitCoverage || DEFAULT_POLICY_HUB.transitCoverage),
    transitContent,
    transitClauses,

    faqTitle: String(parsed.faqTitle || DEFAULT_POLICY_HUB.faqTitle),
    faqSubtitle: String(parsed.faqSubtitle || DEFAULT_POLICY_HUB.faqSubtitle),
    faqStatus: parsed.faqStatus === 'draft' ? 'draft' : 'live',
    faqContent,
    faqItems,

    termsTitle: String(parsed.termsTitle || DEFAULT_POLICY_HUB.termsTitle),
    termsSubtitle: String(parsed.termsSubtitle || DEFAULT_POLICY_HUB.termsSubtitle),
    termsStatus: parsed.termsStatus === 'draft' ? 'draft' : 'live',
    termsJurisdiction: String(parsed.termsJurisdiction || DEFAULT_POLICY_HUB.termsJurisdiction),
    termsContent,
    termsClauses,

    customSections,

    privacy: privacyHtml,
    transitInsurance: transitHtml,
    transit: transitHtml,
    faq: faqContent,
    terms: termsHtml,
    shipping: parsed.shipping ? String(parsed.shipping) : transitHtml,
    returns: parsed.returns ? String(parsed.returns) : undefined,
    updatedAt: String(parsed.updatedAt || new Date().toISOString()),
  };
}

async function syncPoliciesToSupabase(storeId: string, hub: NormalizedPolicyHub): Promise<boolean> {
  if (!isSupabaseConfigured() || !supabaseAdmin) return false;
  try {
    const rows = [
      {
        store_id: storeId,
        policy_key: 'privacy',
        title: hub.privacyTitle,
        subtitle: hub.privacySubtitle,
        slug: 'privacy',
        icon: '🛡️',
        status: hub.privacyStatus,
        content_html: hub.privacy,
        structured_clauses: hub.privacyClauses,
        faq_items: [],
        show_in_footer: true,
        display_order: 1,
        metadata: { rawContent: hub.privacyContent },
        updated_at: new Date().toISOString(),
      },
      {
        store_id: storeId,
        policy_key: 'transit',
        title: hub.transitTitle,
        subtitle: hub.transitSubtitle,
        slug: 'transit-insurance',
        icon: '✈️',
        status: hub.transitStatus,
        content_html: hub.transitInsurance,
        structured_clauses: hub.transitClauses,
        faq_items: [],
        show_in_footer: true,
        display_order: 2,
        metadata: { rawContent: hub.transitContent, coverage: hub.transitCoverage },
        updated_at: new Date().toISOString(),
      },
      {
        store_id: storeId,
        policy_key: 'faq',
        title: hub.faqTitle,
        subtitle: hub.faqSubtitle,
        slug: 'faq',
        icon: '❓',
        status: hub.faqStatus,
        content_html: hub.faqContent,
        structured_clauses: [],
        faq_items: hub.faqItems,
        show_in_footer: true,
        display_order: 3,
        metadata: { rawContent: hub.faqContent },
        updated_at: new Date().toISOString(),
      },
      {
        store_id: storeId,
        policy_key: 'terms',
        title: hub.termsTitle,
        subtitle: hub.termsSubtitle,
        slug: 'terms',
        icon: '📜',
        status: hub.termsStatus,
        content_html: hub.terms,
        structured_clauses: hub.termsClauses,
        faq_items: [],
        show_in_footer: true,
        display_order: 4,
        metadata: { rawContent: hub.termsContent, jurisdiction: hub.termsJurisdiction },
        updated_at: new Date().toISOString(),
      },
      ...hub.customSections.map((sec, idx) => ({
        store_id: storeId,
        policy_key: `custom:${sec.slug}`,
        title: sec.title,
        subtitle: sec.subtitle || '',
        slug: sec.slug,
        icon: sec.icon || '✨',
        status: sec.status || 'live',
        content_html: buildPolicyHtmlFromDoc(sec.content, sec.clauses || []),
        structured_clauses: sec.clauses || [],
        faq_items: [],
        show_in_footer: sec.showInFooter !== false,
        display_order: 10 + idx,
        metadata: { id: sec.id, rawContent: sec.content },
        updated_at: new Date().toISOString(),
      })),
    ];

    const { error } = await supabaseAdmin
      .from('store_policies')
      .upsert(rows, { onConflict: 'store_id,policy_key' });

    if (error) {
      console.warn('[PolicyService] Supabase store_policies upsert notice:', error.message);
      return false;
    }

    // Remove deleted custom sections from Supabase
    const activeKeys = new Set(rows.map((r) => r.policy_key));
    const { data: existingRows } = await supabaseAdmin
      .from('store_policies')
      .select('policy_key')
      .eq('store_id', storeId)
      .like('policy_key', 'custom:%');

    if (Array.isArray(existingRows)) {
      const toDelete = existingRows
        .map((r: any) => r.policy_key)
        .filter((k: string) => !activeKeys.has(k));
      if (toDelete.length > 0) {
        await supabaseAdmin
          .from('store_policies')
          .delete()
          .eq('store_id', storeId)
          .in('policy_key', toDelete);
      }
    }
    return true;
  } catch (err) {
    console.warn('[PolicyService] Supabase sync warning:', err);
    return false;
  }
}

// In-process realtime bus: SSE routes subscribe per store; saves notify.
const policyListeners = new Map<string, Set<(storeId: string) => void>>();

export function subscribePolicyChanges(rawStoreId: string, listener: (storeId: string) => void): () => void {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  if (!policyListeners.has(storeId)) policyListeners.set(storeId, new Set());
  policyListeners.get(storeId)!.add(listener);
  return () => {
    policyListeners.get(storeId)?.delete(listener);
  };
}

export function notifyPolicyChange(rawStoreId: string): void {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  policyListeners.get(storeId)?.forEach((fn) => {
    try {
      fn(storeId);
    } catch {}
  });
  if (storeId === 'artisancrafts') {
    policyListeners.get('store_artisan_01')?.forEach((fn) => {
      try {
        fn(storeId);
      } catch {}
    });
  }
}

// --- Version snapshots (audit + one-click restore; capped at 20 per store) ---
export interface PolicyVersionSnapshot {
  version: number;
  savedAt: string;
  hub: NormalizedPolicyHub;
}

const VERSIONS_FILE = path.resolve(process.cwd(), 'data', 'policy-versions.json');
const VERSIONS_LOCK = `${VERSIONS_FILE}.lock`;

function withVersionsLock<T>(fn: () => T): T {
  let fd: number | undefined;
  const deadline = Date.now() + 10000;
  while (fd === undefined && Date.now() < deadline) {
    try {
      fd = fs.openSync(VERSIONS_LOCK, 'wx');
    } catch {
      try {
        if (Date.now() - fs.statSync(VERSIONS_LOCK).mtimeMs > 30000) fs.unlinkSync(VERSIONS_LOCK);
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
        fs.unlinkSync(VERSIONS_LOCK);
      } catch {}
    }
  }
}

function readVersions(): Record<string, PolicyVersionSnapshot[]> {
  try {
    if (!fs.existsSync(VERSIONS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(VERSIONS_FILE, 'utf-8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function recordPolicyVersion(storeId: string, hub: NormalizedPolicyHub): PolicyVersionSnapshot {
  return withVersionsLock(() => {
    const all = readVersions();
    const list = Array.isArray(all[storeId]) ? all[storeId] : [];
    const version = list.length > 0 ? Math.max(...list.map((v) => v.version)) + 1 : 1;
    const snapshot: PolicyVersionSnapshot = { version, savedAt: new Date().toISOString(), hub };
    list.push(snapshot);
    all[storeId] = list.slice(-20);
    const dir = path.dirname(VERSIONS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${VERSIONS_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(all, null, 2), 'utf-8');
    try {
      fs.renameSync(tmp, VERSIONS_FILE);
    } catch {
      fs.writeFileSync(VERSIONS_FILE, JSON.stringify(all, null, 2), 'utf-8');
    }
    return snapshot;
  });
}

export interface PolicyVersionSummary {
  version: number;
  savedAt: string;
  updatedAt: string;
  statuses: { privacy: string; transit: string; faq: string; terms: string };
  customSections: number;
}

export function listPolicyVersions(rawStoreId: string): PolicyVersionSummary[] {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const list = readVersions()[storeId] || [];
  return list.map((v) => ({
    version: v.version,
    savedAt: v.savedAt,
    updatedAt: v.hub.updatedAt,
    statuses: {
      privacy: v.hub.privacyStatus,
      transit: v.hub.transitStatus,
      faq: v.hub.faqStatus,
      terms: v.hub.termsStatus,
    },
    customSections: v.hub.customSections?.length || 0,
  }));
}

export function getPolicyVersion(rawStoreId: string, version: number): PolicyVersionSnapshot | null {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const list = readVersions()[storeId] || [];
  return list.find((v) => v.version === version) || null;
}

export interface PolicyStoreOverview {
  storeId: string;
  updatedAt: string;
  statuses: { privacy: string; transit: string; faq: string; terms: string };
  customSections: number;
  versions: number;
}

export async function listAllPolicyOverviews(): Promise<PolicyStoreOverview[]> {
  const rows = await settingsService.list().catch(() => []);
  const overviews: PolicyStoreOverview[] = [];
  for (const row of rows as any[]) {
    const storeId = normalizeTenantStoreId(row?.storeId, 'artisancrafts');
    const hub = await policyService.get(storeId).catch(() => null);
    if (!hub) continue;
    overviews.push({
      storeId,
      updatedAt: hub.updatedAt,
      statuses: { privacy: hub.privacyStatus, transit: hub.transitStatus, faq: hub.faqStatus, terms: hub.termsStatus },
      customSections: hub.customSections?.length || 0,
      versions: listPolicyVersions(storeId).length,
    });
  }
  return overviews;
}

export const policyService = {
  async get(storeId: string = 'dtech-cart'): Promise<NormalizedPolicyHub> {
    const scopedStoreId = normalizeTenantStoreId(storeId, 'dtech-cart');
    const settings = await settingsService.get(undefined, scopedStoreId);
    const base = normalizePolicyHub(settings?.policies || {});

    if (isSupabaseConfigured() && supabaseAdmin) {
      try {
        const { data: rows } = await supabaseAdmin
          .from('store_policies')
          .select('*')
          .eq('store_id', scopedStoreId)
          .order('display_order', { ascending: true });
        if (Array.isArray(rows) && rows.length > 0) {
          const merged: any = { ...base };
          const supaCustom: CustomPolicySection[] = [];
          for (const row of rows) {
            if (row.policy_key === 'privacy') {
              merged.privacyTitle = row.title || merged.privacyTitle;
              merged.privacySubtitle = row.subtitle ?? merged.privacySubtitle;
              merged.privacyStatus = row.status === 'draft' ? 'draft' : 'live';
              merged.privacyContent = row.metadata?.rawContent ?? merged.privacyContent;
              if (Array.isArray(row.structured_clauses) && row.structured_clauses.length > 0) {
                merged.privacyClauses = row.structured_clauses;
              }
            } else if (row.policy_key === 'transit') {
              merged.transitTitle = row.title || merged.transitTitle;
              merged.transitSubtitle = row.subtitle ?? merged.transitSubtitle;
              merged.transitStatus = row.status === 'draft' ? 'draft' : 'live';
              merged.transitCoverage = row.metadata?.coverage ?? merged.transitCoverage;
              merged.transitContent = row.metadata?.rawContent ?? merged.transitContent;
              if (Array.isArray(row.structured_clauses) && row.structured_clauses.length > 0) {
                merged.transitClauses = row.structured_clauses;
              }
            } else if (row.policy_key === 'faq') {
              merged.faqTitle = row.title || merged.faqTitle;
              merged.faqSubtitle = row.subtitle ?? merged.faqSubtitle;
              merged.faqStatus = row.status === 'draft' ? 'draft' : 'live';
              merged.faqContent = row.metadata?.rawContent ?? merged.faqContent;
              if (Array.isArray(row.faq_items)) {
                merged.faqItems = row.faq_items;
              }
            } else if (row.policy_key === 'terms') {
              merged.termsTitle = row.title || merged.termsTitle;
              merged.termsSubtitle = row.subtitle ?? merged.termsSubtitle;
              merged.termsStatus = row.status === 'draft' ? 'draft' : 'live';
              merged.termsJurisdiction = row.metadata?.jurisdiction ?? merged.termsJurisdiction;
              merged.termsContent = row.metadata?.rawContent ?? merged.termsContent;
              if (Array.isArray(row.structured_clauses) && row.structured_clauses.length > 0) {
                merged.termsClauses = row.structured_clauses;
              }
            } else if (String(row.policy_key || '').startsWith('custom:')) {
              supaCustom.push({
                id: String(row.metadata?.id || row.id),
                title: row.title,
                subtitle: row.subtitle || '',
                slug: row.slug,
                icon: row.icon || '✨',
                status: row.status === 'draft' ? 'draft' : 'live',
                content: String(row.metadata?.rawContent || row.content_html || ''),
                clauses: Array.isArray(row.structured_clauses) ? row.structured_clauses : [],
                showInFooter: row.show_in_footer !== false,
              });
            }
          }
          if (supaCustom.length > 0) merged.customSections = supaCustom;
          return normalizePolicyHub(merged);
        }
      } catch (err) {
        console.warn('[PolicyService.get] Supabase read notice:', err);
      }
    }

    return base;
  },

  async save(storeId: string, partialInput: Partial<NormalizedPolicyHub> & Record<string, any>): Promise<{
    hub: NormalizedPolicyHub;
    supabaseSynced: boolean;
    version: number;
  }> {
    const scopedStoreId = normalizeTenantStoreId(storeId, 'artisancrafts');
    const existing = await this.get(scopedStoreId);
    const merged = normalizePolicyHub({
      ...existing,
      ...partialInput,
      updatedAt: new Date().toISOString(),
    });

    const policiesJson = JSON.stringify(merged);
    const currentSettings = await settingsService.get(undefined, scopedStoreId);
    if (currentSettings) {
      await settingsService.update(currentSettings.id, { policies: policiesJson });
    } else {
      const isArtisan = /^(artisancrafts|store_artisan_01)$/i.test(scopedStoreId);
      await settingsService.create({
        ...(isArtisan
          ? sampleSettings
          : {
              storeName: scopedStoreId,
              logoUrl: '',
              faviconUrl: '',
              currency: 'INR',
              locale: 'en-IN',
              email: '',
              phone: '',
              address: '',
              socialLinks: '{}',
              paymentMethods: '["upi","cards","netbanking","cod"]',
              version: 1,
            }),
        id: `settings_${scopedStoreId}`,
        storeId: scopedStoreId,
        policies: policiesJson,
      } as any);
    }

    const supabaseSynced = await syncPoliciesToSupabase(scopedStoreId, merged);
    let version = 0;
    try {
      version = recordPolicyVersion(scopedStoreId, merged).version;
    } catch {}
    notifyPolicyChange(scopedStoreId);
    return { hub: merged, supabaseSynced, version };
  },

  async restoreVersion(storeId: string, version: number): Promise<{
    hub: NormalizedPolicyHub;
    supabaseSynced: boolean;
    version: number;
  } | null> {
    const scopedStoreId = normalizeTenantStoreId(storeId, 'artisancrafts');
    const snapshot = getPolicyVersion(scopedStoreId, version);
    if (!snapshot) return null;
    return this.save(scopedStoreId, snapshot.hub as any);
  },
};
