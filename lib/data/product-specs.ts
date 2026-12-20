/**
 * Unified Product Specification Normalization & Category Intelligence
 * Single source of truth used across:
 * - Seller Catalog Add/Edit/URL Import
 * - API Catalog Service & Products Service
 * - Supabase Sync & Published Data Snapshot
 * - Builder Canvas/Preview & Published Storefront Product Details
 */

export const HERITAGE_CATEGORY_KEYWORDS = [
  'brass',
  'diya',
  'urli',
  'sculpture',
  'handloom',
  'saree',
  'banarasi',
  'chanderi',
  'tussar',
  'zari',
  'heritage',
  'pottery',
  'ceramic',
  'terracotta',
  'clay',
  'woodcraft',
  'carving',
  'sheesham',
  'marble',
  'stone inlay',
  'dhokra',
  'bell craft',
  'madhubani',
  'pattachitra',
  'warli',
  'silver filigree',
  'temple jewelry',
  'handmade jewelry',
  'juttis',
  'artisan',
  'dhoop',
];

export const NON_HERITAGE_CATEGORY_KEYWORDS = [
  'electronics',
  'computer',
  'mobile',
  'tablet',
  'tv',
  'appliance',
  'automotive',
  'two-wheeler',
  'industrial',
  'hardware',
  'tool',
  'pet supplies',
  'office supplies',
  'sports',
  'fitness',
  'toys',
  'games',
  'grocery',
  'beauty',
  'grooming',
  'footwear & luggage',
  'books, media',
  'watches & eyewear',
  "men's fashion",
  'musical instruments',
];

const HERITAGE_ONLY_SPEC_KEYS = new Set([
  'Craft Technique',
  'GI Tag Registry',
  'Artisan Guild',
  'Certified Purity',
]);

const LEGACY_POLLUTED_STRING_VALUES = new Set([
  '28 cm (height) x 18 cm (width) x 18 cm (depth)',
  '28 cm (h) x 18 cm (w) x 18 cm (d)',
  '24 cm (length) x 18 cm (width) x 15 cm (height)',
  '22cm x 15cm x 15cm',
  '1,650 grams (approx.)',
  '1,450 grams (approx.)',
  '850 grams (approx.)',
  '1.45 kg',
  'certified authentic artisan craft',
  'certified authentic handcrafted material',
  'master artisan standard grade',
  'heirloom handcraft',
  'generational artisan handcrafting',
  'ancestral handcrafting & chasing',
  'master hand chasing & ancestral surface inlay work',
  'traditional handcraft',
  'artisan cluster authenticated',
  'artisan guild authenticated',
  'master artisans guild',
  'sovereign guild of indian artisans',
  '100% certified authentic craftsmanship',
  '100% authentic handcrafted heritage certified',
  '1-year artisan craftsmanship warranty',
  'artisan assured • 100% authentic handcrafted',
  'moradabad, uttar pradesh (gi tag hub)',
  'jaipur, rajasthan (gi tag registered craft hub)',
  'artisan handcrafted creation',
]);

const SPEC_KEY_ALIAS_MAP: Record<string, string> = {
  sku: 'SKU',
  'sku code': 'SKU',
  'item code': 'SKU',
  'product sku': 'SKU',
  'source sku': 'SKU',
  brand: 'Brand',
  vendor: 'Brand',
  'vendor / brand': 'Brand',
  manufacturer: 'Manufacturer',
  'manufactured by': 'Manufacturer',
  'manufacturer details': 'Manufacturer',
  packer: 'Packer',
  'packed by': 'Packer',
  'packer details': 'Packer',
  importer: 'Importer',
  'imported by': 'Importer',
  'importer details': 'Importer',
  material: 'Material',
  'primary material': 'Material',
  fabric: 'Material',
  dimensions: 'Dimensions',
  dimension: 'Dimensions',
  'product dimensions': 'Dimensions',
  'item dimensions': 'Dimensions',
  weight: 'Weight',
  'weight (approx.)': 'Weight',
  'weight (approx)': 'Weight',
  'net weight': 'Weight',
  'item weight': 'Weight',
  origin: 'Country of Origin',
  'country of origin': 'Country of Origin',
  'gi tag origin & hub': 'Country of Origin',
  'artisan origin': 'Country of Origin',
  'place of origin': 'Country of Origin',
  'made in': 'Country of Origin',
  'craft technique': 'Craft Technique',
  craftsmanship: 'Craft Technique',
  technique: 'Craft Technique',
  'gi tag': 'GI Tag Registry',
  'gi tag registry': 'GI Tag Registry',
  'gi status': 'GI Tag Registry',
  'artisan guild': 'Artisan Guild',
  guild: 'Artisan Guild',
  'certified purity': 'Certified Purity',
  purity: 'Certified Purity',
  'stock status': 'Stock Status',
  availability: 'Stock Status',
  'cash on delivery': 'Cash on Delivery',
  cod: 'Cash on Delivery',
  'cod available': 'Cash on Delivery',
  warranty: 'Warranty',
  'warranty period': 'Warranty',
  'manufacturer warranty': 'Warranty',
  'warranty details': 'Warranty Details',
  'warranty summary': 'Warranty Details',
  'warranty description': 'Warranty Details',
  'service type': 'Warranty Details',
  'return policy': 'Return Policy',
  returns: 'Return Policy',
  'dispatch timeline': 'Dispatch Timeline',
  'dispatch time': 'Dispatch Timeline',
  'delivery estimate': 'Delivery Estimate',
  'delivery time': 'Delivery Estimate',
  'care instructions': 'Care Instructions',
  'care & preservation': 'Care Instructions',
  'care guide': 'Care Instructions',
  'support phone': 'Support Phone',
  'customer care': 'Support Phone',
  'helpline': 'Support Phone',
  'support email': 'Support Email',
  whatsapp: 'WhatsApp',
  'whatsapp support': 'WhatsApp',
  'support hours': 'Support Hours',
  'hsn code': 'HSN Code',
  hsn: 'HSN Code',
  'gst rate': 'GST Rate',
  gst: 'GST Rate',
  'warranty claim url': 'Warranty Claim',
  'claim url': 'Warranty Claim',
  'manual url': 'Product Manual',
  'spec sheet': 'Product Manual',
  'datasheet': 'Product Manual',
  compliance: 'Compliance',
  certifications: 'Compliance',
  'bis number': 'BIS Certification',
  'iso certification': 'ISO Certification',
  'fssai number': 'FSSAI License',
  'ce certification': 'CE Certification',
};

const NOISY_SCRAPED_SPEC_KEYS = new Set([
  'customer reviews',
  'best sellers rank',
  'date first available',
  'unspsc code',
  'is discontinued by manufacturer',
]);

const MANUFACTURING_TAB_KEYS = new Set([
  'Manufacturer',
  'Packer',
  'Importer',
  'Country of Origin',
  'Brand',
  'Material',
  'Care Instructions',
  'Craft Technique',
  'GI Tag Registry',
  'Artisan Guild',
  'Certified Purity',
]);

const WARRANTY_TAB_KEYS = new Set([
  'Warranty',
  'Warranty Details',
  'Return Policy',
  'Dispatch Timeline',
  'Delivery Estimate',
  'Cash on Delivery',
]);

const SUPPORT_TAB_KEYS = new Set([
  'Support Phone',
  'Support Email',
  'WhatsApp',
  'Support Hours',
]);

export function isPollutedArtisanFallback(val?: any): boolean {
  if (typeof val !== 'string') return false;
  const cleaned = val.trim().toLowerCase();
  if (!cleaned) return true;
  return LEGACY_POLLUTED_STRING_VALUES.has(cleaned);
}

export function isHeritageArtisanCategory(
  category?: string,
  title?: string,
  extra?: { isGiTagged?: boolean; category?: string }
): boolean {
  if (extra?.isGiTagged === true) return true;
  const catLower = String(category || extra?.category || '').toLowerCase();
  const titleLower = String(title || '').toLowerCase();

  if (NON_HERITAGE_CATEGORY_KEYWORDS.some((kw) => catLower.includes(kw))) {
    return false;
  }
  if (HERITAGE_CATEGORY_KEYWORDS.some((kw) => catLower.includes(kw))) {
    return true;
  }
  // Fall back to explicit heritage title check only when category is empty or generic
  if (!catLower || catLower === 'general') {
    return HERITAGE_CATEGORY_KEYWORDS.some((kw) => titleLower.includes(kw));
  }
  return false;
}

export function getCategoryComplianceDefaults(category?: string): {
  hsnCode: string;
  gstRate: number;
} {
  const c = String(category || '').toLowerCase();
  if (c.includes('mobile') || c.includes('phone') || c.includes('tablet')) {
    return { hsnCode: '85171300', gstRate: 18 };
  }
  if (c.includes('electronic') || c.includes('computer') || c.includes('audio') || c.includes('tv')) {
    return { hsnCode: '85176290', gstRate: 18 };
  }
  if (c.includes('saree') || c.includes('handloom') || c.includes('textile') || c.includes('apparel') || c.includes('fashion') || c.includes('zari')) {
    return { hsnCode: '50072010', gstRate: 5 };
  }
  if (c.includes('footwear') || c.includes('leather') || c.includes('luggage')) {
    return { hsnCode: '64039990', gstRate: 12 };
  }
  if (c.includes('jewelry') || c.includes('jewellery') || c.includes('silver') || c.includes('eyewear')) {
    return { hsnCode: '71131120', gstRate: 3 };
  }
  if (c.includes('ayurved') || c.includes('wellness') || c.includes('beauty') || c.includes('fragrance')) {
    return { hsnCode: '30049011', gstRate: 12 };
  }
  if (c.includes('food') || c.includes('grocery') || c.includes('spice')) {
    return { hsnCode: '09109910', gstRate: 5 };
  }
  if (c.includes('ceramic') || c.includes('pottery') || c.includes('terracotta')) {
    return { hsnCode: '69139000', gstRate: 12 };
  }
  if (c.includes('wood')) {
    return { hsnCode: '44209090', gstRate: 12 };
  }
  if (c.includes('brass') || c.includes('dhokra') || c.includes('metal')) {
    return { hsnCode: '74199990', gstRate: 12 };
  }
  return { hsnCode: '998319', gstRate: 18 };
}

export function canonicalizeSpecKey(rawKey: string): string {
  const trimmed = String(rawKey || '').replace(/[:\-_]+$/, '').trim();
  if (!trimmed) return '';
  const mapped = SPEC_KEY_ALIAS_MAP[trimmed.toLowerCase()];
  return mapped || trimmed;
}

export function pickSpecAlias(specs: Record<string, any> | undefined, canonicalKey: string): string {
  if (!specs || typeof specs !== 'object') return '';
  for (const [k, v] of Object.entries(specs)) {
    if (canonicalizeSpecKey(k) === canonicalKey && v !== undefined && v !== null) {
      const str = String(v).trim();
      if (str) return str;
    }
  }
  return '';
}

export function cleanVideoUrl(rawUrl?: string, isHeritage = false): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  if (!isHeritage && trimmed.includes('mixkit-traditional-diya-lamp-lighting-ritual')) {
    return undefined;
  }
  return trimmed;
}

const ORDERED_CANONICAL_KEYS = [
  'SKU',
  'Brand',
  'Material',
  'Dimensions',
  'Weight',
  'Country of Origin',
  'Manufacturer',
  'Packer',
  'Importer',
  'Craft Technique',
  'GI Tag Registry',
  'Artisan Guild',
  'Certified Purity',
  'Stock Status',
  'Cash on Delivery',
  'Warranty',
  'Warranty Details',
  'Return Policy',
  'Dispatch Timeline',
  'Care Instructions',
];

export interface NormalizedProductProfile {
  isHeritage: boolean;
  sku: string;
  brand?: string;
  manufacturer?: string;
  packer?: string;
  importer?: string;
  material?: string;
  dimensions?: string;
  weight?: string;
  origin?: string;
  craftTechnique?: string;
  giTagStatus?: string;
  artisanGuild?: string;
  certifiedPurity?: string;
  warranty?: string;
  warrantyDetails?: string;
  returnPolicy: string;
  dispatchTime: string;
  deliveryTime: string;
  careInstructions?: string;
  supportPhone?: string;
  supportEmail?: string;
  supportWhatsapp?: string;
  supportHours?: string;
  warrantyClaimUrl?: string;
  hsnCode?: string;
  gstRate?: number;
  manualUrl?: string;
  complianceInfo?: Record<string, string>;
  storeAssuredTag: string;
  subtitle?: string;
  videoUrl?: string;
  videoAspectRatio: string;
  isCodAvailable: boolean;
  specifications: Record<string, string>;
  compactSpecifications: Record<string, string>;
  manufacturingInfo: Record<string, string>;
  warrantyInfo: Record<string, string>;
  supportInfo: {
    phone?: string;
    whatsapp?: string;
    email?: string;
    hours?: string;
  };
  tabAvailability: {
    specs: boolean;
    manufacturing: boolean;
    warranty: boolean;
    contact: boolean;
  };
}

const VALID_VIDEO_ASPECT_RATIOS = new Set(['16:9', '9:16', '1:1', '4:5', '4:3', '21:9']);

export function normalizeVideoAspectRatio(rawValue: any): string {
  const val = String(rawValue || '').trim();
  if (VALID_VIDEO_ASPECT_RATIOS.has(val)) return val;
  return '16:9';
}

/**
 * Produces a unified, deduplicated, domain-clean product attribute & specification profile.
 * Never injects fake dimensions/weights/artisan guild tags on non-heritage products
 * and guarantees canonical keys so fields never duplicate under alias labels.
 */
export function normalizeProductSpecificationProfile(raw: any): NormalizedProductProfile {
  const category = String(raw?.category || 'General');
  const title = String(raw?.title || raw?.name || '');
  const isHeritage = isHeritageArtisanCategory(category, title, {
    isGiTagged: raw?.isGiTagged,
    category,
  });

  const rawSpecs: Record<string, any> =
    raw?.specifications && typeof raw.specifications === 'object' ? raw.specifications : {};

  // Build canonicalized map from raw.specifications, scrubbing polluted artisan fallbacks for non-heritage products
  const canonicalSpecs: Record<string, string> = {};
  for (const [k, rawV] of Object.entries(rawSpecs)) {
    const ck = canonicalizeSpecKey(k);
    if (!ck) continue;
    if (NOISY_SCRAPED_SPEC_KEYS.has(ck.toLowerCase())) continue;
    const valStr = rawV === undefined || rawV === null ? '' : String(rawV).trim();
    if (!valStr) continue;
    if (!isHeritage) {
      if (HERITAGE_ONLY_SPEC_KEYS.has(ck) && isPollutedArtisanFallback(valStr)) continue;
      if (isPollutedArtisanFallback(valStr)) continue;
    }
    if (!canonicalSpecs[ck] || ck === k) {
      canonicalSpecs[ck] = valStr;
    }
  }

  const pickClean = (directVal: any, specKey: string, heritageFallback?: string): string | undefined => {
    const specVal = canonicalSpecs[specKey] || '';
    const directStr = typeof directVal === 'string' ? directVal.trim() : '';

    if (specVal && (isHeritage || !isPollutedArtisanFallback(specVal))) {
      return specVal;
    }
    if (directStr && (isHeritage || !isPollutedArtisanFallback(directStr))) {
      return directStr;
    }
    if (isHeritage && heritageFallback) {
      return heritageFallback;
    }
    return undefined;
  };

  const sku =
    canonicalSpecs['SKU'] ||
    (typeof raw?.sku === 'string' && raw.sku.trim()) ||
    raw?.inventory?.sku ||
    `SKU-${String(raw?.id || 'ITEM').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;

  const brand = pickClean(raw?.brand, 'Brand');
  const manufacturer = pickClean(raw?.manufacturer, 'Manufacturer');
  const packer = pickClean(raw?.packer, 'Packer');
  const importer = pickClean(raw?.importer, 'Importer');
  const material = pickClean(raw?.material, 'Material');
  const dimensions = pickClean(raw?.dimensions, 'Dimensions');
  const weight = pickClean(raw?.weight, 'Weight');
  const origin = pickClean(raw?.origin, 'Country of Origin', isHeritage ? 'India' : undefined);

  const craftTechnique = isHeritage ? pickClean(raw?.craftTechnique, 'Craft Technique') : pickClean(raw?.craftTechnique, 'Craft Technique');
  const giTagStatus = isHeritage ? pickClean(raw?.giTagStatus, 'GI Tag Registry') : undefined;
  const artisanGuild = isHeritage ? pickClean(raw?.artisanGuild, 'Artisan Guild') : undefined;
  const certifiedPurity = isHeritage ? pickClean(raw?.certifiedPurity, 'Certified Purity') : undefined;

  const warranty = pickClean(
    raw?.warranty,
    'Warranty',
    isHeritage ? '1-Year Artisan Craftsmanship Warranty' : undefined
  );
  const warrantyDetails = pickClean(raw?.warrantyDetails, 'Warranty Details');
  const supportPhone = pickClean(raw?.supportPhone, 'Support Phone');
  const supportEmail = pickClean(raw?.supportEmail, 'Support Email');
  const supportWhatsapp = pickClean(raw?.supportWhatsapp, 'WhatsApp');
  const supportHours = pickClean(raw?.supportHours, 'Support Hours');
  const warrantyClaimUrl =
    (typeof raw?.warrantyClaimUrl === 'string' && raw.warrantyClaimUrl.trim()) ||
    canonicalSpecs['Warranty Claim'] ||
    undefined;
  const manualUrl =
    (typeof raw?.manualUrl === 'string' && raw.manualUrl.trim()) ||
    canonicalSpecs['Product Manual'] ||
    undefined;
  const hsnCode =
    (typeof raw?.hsnCode === 'string' && raw.hsnCode.trim()) ||
    canonicalSpecs['HSN Code'] ||
    undefined;
  const rawGst = raw?.gstRate !== undefined && raw?.gstRate !== null && raw?.gstRate !== ''
    ? Number(raw.gstRate)
    : canonicalSpecs['GST Rate']
      ? Number(String(canonicalSpecs['GST Rate']).replace(/[^\d.]/g, ''))
      : undefined;
  const gstRate = typeof rawGst === 'number' && Number.isFinite(rawGst) ? rawGst : undefined;
  const complianceInfo: Record<string, string> = {};
  if (raw?.complianceInfo && typeof raw.complianceInfo === 'object') {
    for (const [ck, cv] of Object.entries(raw.complianceInfo)) {
      if (cv !== undefined && cv !== null && String(cv).trim()) {
        complianceInfo[ck] = String(cv).trim();
      }
    }
  }
  for (const cKey of ['Compliance', 'BIS Certification', 'ISO Certification', 'FSSAI License', 'CE Certification']) {
    if (!complianceInfo[cKey] && canonicalSpecs[cKey]) {
      complianceInfo[cKey] = canonicalSpecs[cKey];
    }
  }
  if (hsnCode && !complianceInfo['HSN Code']) complianceInfo['HSN Code'] = hsnCode;
  if (gstRate !== undefined && !complianceInfo['GST Rate']) complianceInfo['GST Rate'] = `${gstRate}%`;
  const returnPolicy =
    pickClean(raw?.returnPolicy, 'Return Policy') || '7-Day Hassle-Free Returns & Replacements';
  const dispatchTime =
    pickClean(raw?.dispatchTime, 'Dispatch Timeline') ||
    'Dispatches within 24–48 Business Hours via Insured Air Courier';
  const deliveryTime =
    (typeof raw?.deliveryTime === 'string' && raw.deliveryTime.trim()) ||
    'Free Express Delivery in 3–5 Business Days';
  const careInstructions = pickClean(raw?.careInstructions, 'Care Instructions');

  const isCodAvailable = raw?.isCodAvailable !== false;
  const stockQty = raw?.stockQuantity ?? raw?.inventory?.stockQuantity;
  const stockStatusLabel =
    stockQty !== undefined && stockQty !== null
      ? Number(stockQty) <= 0
        ? 'Out of Stock'
        : Number(stockQty) < 5
          ? `Low Stock (${stockQty} remaining)`
          : `In Stock (${stockQty} units ready)`
      : canonicalSpecs['Stock Status'];

  const storeAssuredTag =
    typeof raw?.storeAssuredTag === 'string' &&
    raw.storeAssuredTag.trim() &&
    (isHeritage || !isPollutedArtisanFallback(raw.storeAssuredTag))
      ? raw.storeAssuredTag.trim()
      : isHeritage
        ? 'Artisan Assured • 100% Authentic Handcrafted'
        : brand
          ? `${brand} • Quality Assured`
          : 'Quality Assured • Verified Seller';

  const subtitle =
    typeof raw?.subtitle === 'string' &&
    raw.subtitle.trim() &&
    (isHeritage || !isPollutedArtisanFallback(raw.subtitle))
      ? raw.subtitle.trim()
      : isHeritage
        ? 'Artisan handcrafted creation'
        : brand
          ? `${brand} • ${category}`
          : category;

  const videoUrl = cleanVideoUrl(raw?.videoUrl, isHeritage);
  const videoAspectRatio = normalizeVideoAspectRatio(raw?.videoAspectRatio || raw?.video_aspect_ratio);

  // Compose final ordered, deduplicated specification map
  const orderedValues: Record<string, string | undefined> = {
    SKU: sku,
    Brand: brand,
    Material: material,
    Dimensions: dimensions,
    Weight: weight,
    'Country of Origin': origin,
    Manufacturer: manufacturer,
    Packer: packer,
    Importer: importer,
    'Craft Technique': craftTechnique,
    'GI Tag Registry': giTagStatus,
    'Artisan Guild': artisanGuild,
    'Certified Purity': certifiedPurity,
    'Stock Status': stockStatusLabel,
    'Cash on Delivery': isCodAvailable ? 'Available Across India' : 'Prepaid Only',
    Warranty: warranty,
    'Warranty Details': warrantyDetails,
    'Return Policy': returnPolicy,
    'Dispatch Timeline': dispatchTime,
    'Care Instructions': careInstructions,
  };

  const mergedSpecs: Record<string, string> = {};
  for (const key of ORDERED_CANONICAL_KEYS) {
    const val = orderedValues[key];
    if (val && String(val).trim()) {
      mergedSpecs[key] = String(val).trim();
    }
  }

  // Append all additional seller/imported custom specs (Model, Frequency, Channels, Color, Battery, etc.)
  for (const [k, v] of Object.entries(canonicalSpecs)) {
    if (!ORDERED_CANONICAL_KEYS.includes(k) && !SUPPORT_TAB_KEYS.has(k) && v && !mergedSpecs[k]) {
      mergedSpecs[k] = v;
    }
  }

  // Build concise partitioned views for PDP tabs so specifications never renders a giant noisy table
  const manufacturingInfo: Record<string, string> = {};
  const addMfg = (k: string, v?: string) => {
    if (v && String(v).trim()) manufacturingInfo[k] = String(v).trim();
  };
  addMfg('Manufacturer', manufacturer);
  addMfg('Brand', brand);
  addMfg('Country of Origin', origin);
  addMfg('Packer', packer);
  addMfg('Importer', importer);
  addMfg('Material', material);
  addMfg('Dimensions', dimensions);
  addMfg('Weight', weight);
  addMfg('Care Instructions', careInstructions);
  if (hsnCode) addMfg('HSN Code', hsnCode);
  if (gstRate !== undefined) addMfg('GST Rate', `${gstRate}%`);
  for (const [ck, cv] of Object.entries(complianceInfo)) {
    if (ck !== 'HSN Code' && ck !== 'GST Rate' && cv) {
      addMfg(ck, cv);
    }
  }
  if (isHeritage) {
    addMfg('Craft Technique', craftTechnique);
    addMfg('Artisan Guild', artisanGuild);
    addMfg('GI Tag Registry', giTagStatus);
    addMfg('Certified Purity', certifiedPurity);
  }

  const warrantyInfo: Record<string, string> = {};
  const addWarr = (k: string, v?: string) => {
    if (v && String(v).trim()) warrantyInfo[k] = String(v).trim();
  };
  addWarr('Warranty', warranty);
  addWarr('Warranty Details', warrantyDetails);
  if (warrantyClaimUrl) addWarr('Warranty Claim Portal', warrantyClaimUrl);
  addWarr('Return Policy', returnPolicy);
  addWarr('Dispatch Timeline', dispatchTime);
  addWarr('Delivery Estimate', deliveryTime);
  addWarr('Cash on Delivery', isCodAvailable ? 'Available Across India' : 'Prepaid Online Only');

  const compactSpecifications: Record<string, string> = {};
  for (const [k, v] of Object.entries(mergedSpecs)) {
    if (MANUFACTURING_TAB_KEYS.has(k) && k !== 'Brand' && k !== 'Material' && k !== 'Country of Origin') continue;
    if (k === 'Manufacturer' || k === 'Packer' || k === 'Importer' || k === 'Warranty Details') continue;
    if (WARRANTY_TAB_KEYS.has(k)) continue;
    compactSpecifications[k] = v;
    if (Object.keys(compactSpecifications).length >= 12) break;
  }

  const hasExplicitWarranty = Boolean(
    warranty ||
      warrantyDetails ||
      (typeof raw?.returnPolicy === 'string' && raw.returnPolicy.trim()) ||
      canonicalSpecs['Return Policy']
  );

  return {
    isHeritage,
    sku,
    ...(brand ? { brand } : {}),
    ...(manufacturer ? { manufacturer } : {}),
    ...(packer ? { packer } : {}),
    ...(importer ? { importer } : {}),
    ...(material ? { material } : {}),
    ...(dimensions ? { dimensions } : {}),
    ...(weight ? { weight } : {}),
    ...(origin ? { origin } : {}),
    ...(craftTechnique ? { craftTechnique } : {}),
    ...(giTagStatus ? { giTagStatus } : {}),
    ...(artisanGuild ? { artisanGuild } : {}),
    ...(certifiedPurity ? { certifiedPurity } : {}),
    ...(warranty ? { warranty } : {}),
    ...(warrantyDetails ? { warrantyDetails } : {}),
    returnPolicy,
    dispatchTime,
    deliveryTime,
    ...(careInstructions ? { careInstructions } : {}),
    ...(supportPhone ? { supportPhone } : {}),
    ...(supportEmail ? { supportEmail } : {}),
    ...(supportWhatsapp ? { supportWhatsapp } : {}),
    ...(supportHours ? { supportHours } : {}),
    ...(warrantyClaimUrl ? { warrantyClaimUrl } : {}),
    ...(hsnCode ? { hsnCode } : {}),
    ...(gstRate !== undefined ? { gstRate } : {}),
    ...(manualUrl ? { manualUrl } : {}),
    ...(Object.keys(complianceInfo).length > 0 ? { complianceInfo } : {}),
    storeAssuredTag,
    subtitle,
    ...(videoUrl ? { videoUrl } : {}),
    videoAspectRatio,
    isCodAvailable,
    specifications: mergedSpecs,
    compactSpecifications,
    manufacturingInfo,
    warrantyInfo,
    supportInfo: {
      ...(supportPhone ? { phone: supportPhone } : {}),
      ...(supportWhatsapp ? { whatsapp: supportWhatsapp } : {}),
      ...(supportEmail ? { email: supportEmail } : {}),
      ...(supportHours ? { hours: supportHours } : {}),
    },
    tabAvailability: {
      specs: Object.keys(compactSpecifications).length > 0,
      manufacturing: Object.keys(manufacturingInfo).length > 0,
      warranty: hasExplicitWarranty,
      contact: Boolean(supportPhone || supportWhatsapp || supportEmail),
    },
  };
}
