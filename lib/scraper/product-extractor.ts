import { uploadStoreMedia, isSupabaseConfigured } from '../storage/supabase-storage';
import { ALL_MARKETPLACE_CATEGORIES } from '../data/categories';
import { normalizeProductSpecificationProfile, isHeritageArtisanCategory } from '../data/product-specs';

export interface ExtractedProduct {
  id: string;
  storeId: string;
  title: string;
  slug: string;
  handle: string;
  subtitle?: string;
  description: string;
  category: string;
  brand?: string;
  dimensions?: string;
  weight?: string;
  videoUrl?: string;
  basePrice: number;
  baseMrp: number;
  costPrice: number;
  marginPercent: number;
  currency: string;
  images: string[];
  imageDetails: Array<{
    url: string;
    isCover: boolean;
    storageType: 'local_disk' | 'supabase_storage' | 'external';
    originalUrl?: string;
  }>;
  specifications: Record<string, string>;
  compactSpecifications?: Record<string, string>;
  manufacturingInfo?: Record<string, string>;
  warrantyInfo?: Record<string, string>;
  manufacturer?: string;
  packer?: string;
  importer?: string;
  material?: string;
  craftTechnique?: string;
  origin?: string;
  giTagStatus?: string;
  artisanGuild?: string;
  careInstructions?: string;
  certifiedPurity?: string;
  warranty?: string;
  warrantyDetails?: string;
  returnPolicy?: string;
  dispatchTime?: string;
  deliveryTime?: string;
  supportPhone?: string;
  supportEmail?: string;
  supportWhatsapp?: string;
  supportHours?: string;
  storeAssuredTag?: string;
  materialIcon?: string;
  dimensionsCm?: { length: number; width: number; height: number };
  weightGrams?: number;
  hsnCode: string;
  gstRate: number;
  sku: string;
  stockQuantity: number;
  lowStockThreshold: number;
  status: 'ACTIVE' | 'DRAFT';
  isCodAvailable: boolean;
  tags: string[];
  variants?: Array<{
    name: string;
    price: number;
    sku?: string;
    options?: Record<string, string>;
  }>;
  sourceUrl: string;
  sourceDomain: string;
  extractionMethod: 'shopify_json' | 'json_ld' | 'opengraph' | 'html_dom' | 'heuristic';
  blocked?: boolean;
  warning?: string;
}

/**
 * Standard Marketplace & Indian D2C Catalog Categories
 */
export const CATALOG_CATEGORIES = ALL_MARKETPLACE_CATEGORIES;

/**
 * Smart classification rule for categories, HSN codes, and GST rates
 */
export function classifyProduct(title: string, description: string, specs: Record<string, string>): {
  category: string;
  hsnCode: string;
  gstRate: number;
  tags: string[];
} {
  const combined = `${title} ${description} ${Object.values(specs).join(' ')}`.toLowerCase();

  // Specific Indian Artisan / Heritage subcategories first
  if (combined.includes('brass') || combined.includes('diya') || combined.includes('urli') || combined.includes('bronze') || combined.includes('idol') || combined.includes('bell')) {
    return {
      category: 'Brass Sculptures & Diyas',
      hsnCode: '74199990',
      gstRate: 12,
      tags: ['Brass', 'Sculpture', 'Diya', 'Home Decor', 'Heritage'],
    };
  }

  if (combined.includes('saree') || combined.includes('handloom') || combined.includes('chanderi') || combined.includes('tussar') || combined.includes('banarasi') || combined.includes('dupatta')) {
    return {
      category: 'Handloom Textiles & Sarees',
      hsnCode: '50072010',
      gstRate: 5,
      tags: ['Handloom', 'Textiles', 'Saree', 'Festive', 'Artisan Crafted'],
    };
  }

  if (combined.includes('sheesham') || combined.includes('teak') || combined.includes('woodcraft') || combined.includes('carving') || combined.includes('wooden box')) {
    return {
      category: 'Woodcraft & Carvings',
      hsnCode: '44209090',
      gstRate: 12,
      tags: ['Woodcraft', 'Hand Carved', 'Sheesham', 'Artisan'],
    };
  }

  if (combined.includes('pottery') || combined.includes('ceramic') || combined.includes('khurja')) {
    return {
      category: 'Ceramics & Pottery',
      hsnCode: '69139000',
      gstRate: 12,
      tags: ['Ceramics', 'Studio Pottery', 'Handmade', 'Kitchen & Dining'],
    };
  }

  if (combined.includes('marble') || combined.includes('pietra dura') || combined.includes('stone inlay')) {
    return {
      category: 'Marble & Stone Inlay Art',
      hsnCode: '68029900',
      gstRate: 18,
      tags: ['Marble', 'Stone Inlay', 'Luxury Decor', 'Heritage'],
    };
  }

  if (combined.includes('terracotta') || combined.includes('earthen') || combined.includes('mitti')) {
    return {
      category: 'Terracotta & Clay Artifacts',
      hsnCode: '69120010',
      gstRate: 5,
      tags: ['Terracotta', 'Eco-friendly', 'Earthenware', 'Clay Craft'],
    };
  }

  if (combined.includes('madhubani') || combined.includes('pattachitra') || combined.includes('warli') || combined.includes('painting')) {
    return {
      category: 'Heritage Paintings & Art',
      hsnCode: '97011010',
      gstRate: 12,
      tags: ['Painting', 'Folk Art', 'Heritage', 'Hand Painted'],
    };
  }

  if (combined.includes('ayurved') || combined.includes('herbal') || combined.includes('khameera') || combined.includes('chyawanprash')) {
    return {
      category: 'Ayurvedic & Herbal Wellness',
      hsnCode: '30049011',
      gstRate: 12,
      tags: ['Ayurveda', 'Wellness', 'Organic', 'Natural Remedies'],
    };
  }

  // Major Marketplace Categories
  if (combined.includes('smartphone') || combined.includes('iphone') || combined.includes('mobile') || combined.includes('tablet') || combined.includes('ipad') || combined.includes('5g phone')) {
    return {
      category: 'Mobiles & Tablets',
      hsnCode: '85171300',
      gstRate: 18,
      tags: ['Mobiles', 'Tablets', 'Smartphones', 'Electronics'],
    };
  }

  if (combined.includes('laptop') || combined.includes('macbook') || combined.includes('headphone') || combined.includes('earbud') || combined.includes('smartwatch') || combined.includes('camera') || combined.includes('keyboard') || combined.includes('monitor') || combined.includes('bluetooth')) {
    return {
      category: 'Electronics & Computers',
      hsnCode: '84713010',
      gstRate: 18,
      tags: ['Electronics', 'Computers', 'Tech', 'Gadgets'],
    };
  }

  if (combined.includes('television') || combined.includes('smart tv') || combined.includes('refrigerator') || combined.includes('washing machine') || combined.includes('air conditioner')) {
    return {
      category: 'TV, Appliances & Electronics',
      hsnCode: '85287219',
      gstRate: 18,
      tags: ['TV', 'Home Appliances', 'Electronics'],
    };
  }

  if (combined.includes('shoe') || combined.includes('sneaker') || combined.includes('sandal') || combined.includes('boot') || combined.includes('luggage') || combined.includes('backpack') || combined.includes('suitcase') || combined.includes('jutti')) {
    return {
      category: 'Footwear & Luggage',
      hsnCode: '64039990',
      gstRate: 12,
      tags: ['Footwear', 'Shoes', 'Bags', 'Luggage'],
    };
  }

  if (combined.includes('kurti') || combined.includes('lehenga') || combined.includes('women') || combined.includes('dress') || combined.includes('blouse') || combined.includes('legging')) {
    return {
      category: "Women's Fashion & Sarees",
      hsnCode: '62044290',
      gstRate: 12,
      tags: ['Womenswear', 'Fashion', 'Apparel'],
    };
  }

  if (combined.includes('shirt') || combined.includes('t-shirt') || combined.includes('jeans') || combined.includes('trouser') || combined.includes('kurta') || combined.includes('jacket') || combined.includes('hoodie') || combined.includes('menswear')) {
    return {
      category: "Men's Fashion & Apparel",
      hsnCode: '62052000',
      gstRate: 12,
      tags: ['Menswear', 'Apparel', 'Fashion'],
    };
  }

  if (combined.includes('kids') || combined.includes('baby') || combined.includes('diaper') || combined.includes('stroller') || combined.includes('infant')) {
    return {
      category: "Kids' Fashion & Baby Care",
      hsnCode: '62092000',
      gstRate: 12,
      tags: ['Kids', 'Baby Care', 'Apparel'],
    };
  }

  if (combined.includes('serum') || combined.includes('moisturizer') || combined.includes('lipstick') || combined.includes('shampoo') || combined.includes('perfume') || combined.includes('grooming') || combined.includes('trimmer') || combined.includes('skincare') || combined.includes('beauty')) {
    return {
      category: 'Beauty, Personal Care & Grooming',
      hsnCode: '33049990',
      gstRate: 18,
      tags: ['Beauty', 'Skincare', 'Personal Care', 'Grooming'],
    };
  }

  if (combined.includes('mixer') || combined.includes('grinder') || combined.includes('air fryer') || combined.includes('cookware') || combined.includes('kettle') || combined.includes('microwave') || combined.includes('kitchen')) {
    return {
      category: 'Home & Kitchen Appliances',
      hsnCode: '85094090',
      gstRate: 18,
      tags: ['Kitchen', 'Home Appliances', 'Cookware'],
    };
  }

  if (combined.includes('sofa') || combined.includes('chair') || combined.includes('table') || combined.includes('desk') || combined.includes('wardrobe') || combined.includes('mattress') || combined.includes('furniture') || combined.includes('lamp')) {
    return {
      category: 'Furniture & Lighting',
      hsnCode: '94036000',
      gstRate: 18,
      tags: ['Furniture', 'Lighting', 'Home Living'],
    };
  }

  if (combined.includes('necklace') || combined.includes('earring') || combined.includes('kundan') || combined.includes('meenakari') || combined.includes('jewelry') || combined.includes('jewellery') || combined.includes('watch') || combined.includes('sunglass') || combined.includes('silver')) {
    return {
      category: 'Jewelry, Watches & Eyewear',
      hsnCode: '71131120',
      gstRate: 3,
      tags: ['Jewelry', 'Watches', 'Eyewear', 'Accessories'],
    };
  }

  if (combined.includes('spice') || combined.includes('coffee') || combined.includes('tea') || combined.includes('honey') || combined.includes('ghee') || combined.includes('grocery') || combined.includes('gourmet') || combined.includes('snack')) {
    return {
      category: 'Grocery & Gourmet Foods',
      hsnCode: '21069099',
      gstRate: 5,
      tags: ['Grocery', 'Gourmet', 'Organic Pantry'],
    };
  }

  if (combined.includes('protein') || combined.includes('vitamin') || combined.includes('supplement') || combined.includes('nutrition') || combined.includes('oximeter')) {
    return {
      category: 'Health, Wellness & Nutrition',
      hsnCode: '21069099',
      gstRate: 12,
      tags: ['Health', 'Wellness', 'Nutrition'],
    };
  }

  if (combined.includes('dumbbell') || combined.includes('treadmill') || combined.includes('yoga') || combined.includes('cricket') || combined.includes('badminton') || combined.includes('fitness') || combined.includes('camping')) {
    return {
      category: 'Sports, Fitness & Outdoors',
      hsnCode: '95069190',
      gstRate: 12,
      tags: ['Sports', 'Fitness', 'Outdoors'],
    };
  }

  if (combined.includes('toy') || combined.includes('lego') || combined.includes('board game') || combined.includes('puzzle') || combined.includes('doll') || combined.includes('action figure')) {
    return {
      category: 'Toys, Games & Hobby',
      hsnCode: '95030090',
      gstRate: 12,
      tags: ['Toys', 'Games', 'Kids Fun'],
    };
  }

  if (combined.includes('book') || combined.includes('novel') || combined.includes('notebook') || combined.includes('stationery') || combined.includes('pen') || combined.includes('diary')) {
    return {
      category: 'Books, Media & Stationery',
      hsnCode: '49011010',
      gstRate: 5,
      tags: ['Books', 'Stationery', 'Media'],
    };
  }

  if (combined.includes('helmet') || combined.includes('car ') || combined.includes('bike ') || combined.includes('dashcam') || combined.includes('tyre') || combined.includes('automotive')) {
    return {
      category: 'Automotive & Two-Wheeler',
      hsnCode: '87089900',
      gstRate: 18,
      tags: ['Automotive', 'Car & Bike Accessories'],
    };
  }

  if (combined.includes('dog ') || combined.includes('cat ') || combined.includes('pet food') || combined.includes('pet ')) {
    return {
      category: 'Pet Supplies',
      hsnCode: '23091000',
      gstRate: 18,
      tags: ['Pets', 'Pet Care'],
    };
  }

  if (combined.includes('guitar') || combined.includes('piano') || combined.includes('tabla') || combined.includes('harmonium') || combined.includes('flute') || combined.includes('microphone')) {
    return {
      category: 'Musical Instruments & Audio',
      hsnCode: '92029000',
      gstRate: 18,
      tags: ['Musical Instruments', 'Audio'],
    };
  }

  if (combined.includes('drill') || combined.includes('wrench') || combined.includes('hardware') || combined.includes('power tool') || combined.includes('industrial')) {
    return {
      category: 'Industrial, Tools & Hardware',
      hsnCode: '84672100',
      gstRate: 18,
      tags: ['Tools', 'Hardware', 'Industrial'],
    };
  }

  if (combined.includes('curtain') || combined.includes('bedsheet') || combined.includes('carpet') || combined.includes('rug') || combined.includes('cushion') || combined.includes('decor')) {
    return {
      category: 'Home Decor & Furnishings',
      hsnCode: '63049200',
      gstRate: 12,
      tags: ['Home Decor', 'Furnishings', 'Interior'],
    };
  }

  return {
    category: 'Heritage Crafts & Decor',
    hsnCode: '998319',
    gstRate: 12,
    tags: ['Artisan Crafted', 'Authentic', 'Indian Heritage', 'D2C Exclusive'],
  };
}

/**
 * Normalizes and upgrades image URLs to high resolution
 */
export function cleanHighResImageUrl(rawUrl: string, baseUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let url = rawUrl.trim();

  // Resolve protocol-relative URLs
  if (url.startsWith('//')) {
    url = 'https:' + url;
  } else if (url.startsWith('/') && baseUrl) {
    try {
      url = new URL(url, baseUrl).toString();
    } catch { }
  }

  // Remove Amazon dynamic sizing/thumbnail parameters (e.g. ._AC_US40_, ._SX300_)
  url = url.replace(/\._[A-Z0-9,_-]+_\./g, '.');

  // Remove Shopify thumbnail resizing parameters (e.g. _small., _compact., _100x100.)
  url = url.replace(/_(small|compact|medium|large|grande|100x100|200x200|300x300)\./g, '.');
  url = url.replace(/&width=\d+/g, '&width=1600').replace(/\?width=\d+/g, '?width=1600');

  // Remove Etsy thumbnail parameters
  url = url.replace(/\/il_\d+x[a-zA-Z0-9]+\./, '/il_1588xN.');

  // Upgrade Flipkart rukminim CDN image templates & small thumbnails to high-res
  url = url.replace(/\{@width\}/g, '1280').replace(/\{@height\}/g, '1280').replace(/\{@quality\}/g, '90');
  url = url.replace(/\/image\/\d{2,3}\/\d{2,3}\//, '/image/1280/1280/');

  return url;
}

/**
 * Strips HTML tags and excessive whitespace
 */
export function cleanHtmlText(html: string): string {
  if (!html) return '';
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    .replace(/<br\s*[\/]?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts JSON-LD scripts from HTML
 */
function extractJsonLdProducts(html: string): any[] {
  const products: any[] = [];
  const scriptRegex = /<script\s+[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;

  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const content = match[1].trim();
      const parsed = JSON.parse(content);

      const items = Array.isArray(parsed)
        ? parsed
        : parsed['@graph'] && Array.isArray(parsed['@graph'])
          ? parsed['@graph']
          : [parsed];

      for (const item of items) {
        if (!item) continue;
        const type = String(item['@type'] || '').toLowerCase();
        if (type === 'product' || type.includes('product')) {
          products.push(item);
        }
      }
    } catch { }
  }

  return products;
}

/**
 * Extracts OpenGraph and Meta tags from HTML
 */
function extractMetaTags(html: string): Record<string, string> {
  const meta: Record<string, string> = {};
  const metaRegex = /<meta\s+[^>]*?(?:name|property)=["']([^"']+)["'][^>]*?content=["']([^"']*)["'][^>]*?>/gi;
  let match;
  while ((match = metaRegex.exec(html)) !== null) {
    meta[match[1].toLowerCase()] = match[2];
  }

  const metaRegexReverse = /<meta\s+[^>]*?content=["']([^"']*)["'][^>]*?(?:name|property)=["']([^"']+)["'][^>]*?>/gi;
  while ((match = metaRegexReverse.exec(html)) !== null) {
    meta[match[2].toLowerCase()] = match[1];
  }

  return meta;
}

function extractAllMetaImages(html: string, baseUrl: string): string[] {
  const imgs: string[] = [];
  const metaKeys = '(?:og:image|og:image:url|og:image:secure_url|twitter:image|twitter:image:src|product:image)';
  const re1 = new RegExp(`<meta\\s+[^>]*?(?:name|property)=["']${metaKeys}["'][^>]*?content=["']([^"']+)["'][^>]*?>`, 'gi');
  const re2 = new RegExp(`<meta\\s+[^>]*?content=["']([^"']+)["'][^>]*?(?:name|property)=["']${metaKeys}["'][^>]*?>`, 'gi');
  let m;
  while ((m = re1.exec(html)) !== null) {
    const clean = cleanHighResImageUrl(m[1].replace(/&amp;/g, '&'), baseUrl);
    if (clean && !imgs.includes(clean)) imgs.push(clean);
  }
  while ((m = re2.exec(html)) !== null) {
    const clean = cleanHighResImageUrl(m[1].replace(/&amp;/g, '&'), baseUrl);
    if (clean && !imgs.includes(clean)) imgs.push(clean);
  }
  return imgs;
}

/**
 * Extracts images and specs from embedded JSON payloads (Amazon colorImages, __NEXT_DATA__, __INITIAL_STATE__, __myx)
 */
function extractEmbeddedJsonAssets(html: string, baseUrl: string): {
  images: string[];
  specs: Record<string, string>;
  brand?: string;
  description?: string;
  videoUrl?: string;
} {
  const images: string[] = [];
  const specs: Record<string, string> = {};
  let brand: string | undefined;
  let description: string | undefined;
  let videoUrl: string | undefined;

  const pushImg = (raw: any) => {
    if (typeof raw !== 'string') return;
    const unesc = raw.replace(/\\\//g, '/').replace(/\\u002F/gi, '/').replace(/&amp;/g, '&').trim();
    if (!unesc || !/^https?:\/\//i.test(unesc)) return;
    if (/\.(svg|ico)(\?|$)/i.test(unesc)) return;
    if (/(sprite|pixel|spacer|placeholder|loading|spinner|favicon|1x1|grey-pixel|transparent|play-icon)/i.test(unesc)) return;
    const clean = cleanHighResImageUrl(unesc, baseUrl);
    if (clean && !images.includes(clean)) images.push(clean);
  };

  // Amazon colorImages / hiRes / large gallery URLs
  const hiResRe = /"(?:hiRes|large|mainUrl|zoomUrl|superSize)"\s*:\s*"(https?:[^"]+)"/gi;
  let m;
  while ((m = hiResRe.exec(html)) !== null && images.length < 18) {
    pushImg(m[1]);
  }

  // Flipkart rukminim CDN image URLs (with {@width}/{@height} templates)
  const fkImgRe = /(https?:\\?\/\\?\/rukminim\d*\.flixcart\.com[^"'\s<>)]+)/gi;
  while ((m = fkImgRe.exec(html)) !== null && images.length < 18) {
    pushImg(m[1].replace(/\{@width\}/g, '1280').replace(/\{@height\}/g, '1280').replace(/\{@quality\}/g, '90'));
  }

  // __NEXT_DATA__ script parsing
  const nextDataMatch = /<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (nextDataMatch) {
    try {
      const nextJson = JSON.parse(nextDataMatch[1]);
      const visit = (node: any, depth: number) => {
        if (!node || typeof node !== 'object' || depth > 7) return;
        if (Array.isArray(node)) {
          for (const item of node.slice(0, 30)) visit(item, depth + 1);
          return;
        }
        if (!brand && typeof node.brand === 'string' && node.brand.length < 80) brand = node.brand;
        if (!description && typeof node.description === 'string' && node.description.length > 40) description = cleanHtmlText(node.description);
        for (const [k, v] of Object.entries(node)) {
          const kl = k.toLowerCase();
          if ((kl === 'images' || kl === 'gallery' || kl === 'media' || kl === 'productimages') && Array.isArray(v)) {
            for (const entry of v.slice(0, 14)) {
              if (typeof entry === 'string') pushImg(entry);
              else if (entry && typeof entry === 'object') {
                pushImg((entry as any).url || (entry as any).src || (entry as any).imageUrl || (entry as any).secureUrl);
              }
            }
          } else if ((kl === 'specifications' || kl === 'attributes' || kl === 'specs') && v && typeof v === 'object' && !Array.isArray(v)) {
            for (const [sk, sv] of Object.entries(v as Record<string, any>)) {
              if (sk && typeof sv === 'string' && sv.trim() && sv.length < 250 && !specs[sk]) {
                specs[sk.trim()] = sv.trim();
              }
            }
          } else if (v && typeof v === 'object') {
            visit(v, depth + 1);
          }
        }
      };
      visit(nextJson?.props?.pageProps || nextJson, 0);
    } catch {}
  }

  // Embedded product video URLs inside script JSON payloads
  const jsonVidRe = /"(?:videoUrl|playbackUrl|contentUrl|mp4Url|hlsUrl)"\s*:\s*"(https?:[^"]+\.(?:mp4|webm|mov|m3u8)[^"]*)"/i;
  const jvm = jsonVidRe.exec(html);
  if (jvm) {
    videoUrl = jvm[1].replace(/\\\//g, '/').replace(/\\u002F/gi, '/').replace(/&amp;/g, '&').trim();
  }

  return { images, specs, brand, description, videoUrl };
}

/**
 * Extracts specifications from HTML tables and definition lists
 */
function extractHtmlSpecifications(html: string): Record<string, string> {
  const specs: Record<string, string> = {};

  // 1. Table rows: <tr><th/td>Key</th><td/th>Value</td></tr>
  const rowRegex = /<tr[^>]*>[\s\S]*?<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>[\s\S]*?<(?:td|th)[^>]*>([\s\S]*?)<\/(?:td|th)>[\s\S]*?<\/tr>/gi;
  let match;
  while ((match = rowRegex.exec(html)) !== null) {
    const key = cleanHtmlText(match[1]).replace(/[:\-_]+$/, '').trim();
    const val = cleanHtmlText(match[2]).trim();
    if (key && val && key.length < 50 && val.length < 300 && !specs[key]) {
      specs[key] = val;
    }
  }

  // 2. Definition lists: <dt>Key</dt><dd>Value</dd>
  const dlRegex = /<dt[^>]*>([\s\S]*?)<\/dt>[\s\S]*?<dd[^>]*>([\s\S]*?)<\/dd>/gi;
  while ((match = dlRegex.exec(html)) !== null) {
    const key = cleanHtmlText(match[1]).replace(/[:\-_]+$/, '').trim();
    const val = cleanHtmlText(match[2]).trim();
    if (key && val && key.length < 50 && val.length < 300 && !specs[key]) {
      specs[key] = val;
    }
  }

  // 3. Amazon tech spec rows & detail bullets
  const amzTechRegex = /<th\s+class=["'][^"']*prodDetSectionEntry[^"']*["'][^>]*>([\s\S]*?)<\/th>[\s\S]*?<td\s+class=["'][^"']*prodDetAttrValue[^"']*["'][^>]*>([\s\S]*?)<\/td>/gi;
  while ((match = amzTechRegex.exec(html)) !== null) {
    const key = cleanHtmlText(match[1]).replace(/[:\-_]+$/, '').trim();
    const val = cleanHtmlText(match[2]).trim();
    if (key && val) specs[key] = val;
  }

  const amzBulletRegex = /<span\s+class=["'][^"']*a-text-bold[^"']*["'][^>]*>([\s\S]*?)<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>/gi;
  while ((match = amzBulletRegex.exec(html)) !== null) {
    const key = cleanHtmlText(match[1]).replace(/[:\u200f\u200e\-_]+/g, ' ').trim();
    const val = cleanHtmlText(match[2]).replace(/[\u200f\u200e]+/g, '').trim();
    if (key && val && key.length < 50 && val.length < 300 && !specs[key]) {
      specs[key] = val;
    }
  }

  // 4. Myntra specification rows (index-rowKey / index-rowValue)
  const myntraRegex = /class=["'][^"']*index-rowKey[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>[\s\S]{0,120}?class=["'][^"']*index-rowValue[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/gi;
  while ((match = myntraRegex.exec(html)) !== null) {
    const key = cleanHtmlText(match[1]).replace(/[:\-_]+$/, '').trim();
    const val = cleanHtmlText(match[2]).trim();
    if (key && val && key.length < 50 && val.length < 300 && !specs[key]) specs[key] = val;
  }

  // 5. Flipkart specification rows (col-3-12 + col-9-12)
  const fkRegex = /class=["'][^"']*col-3-12[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>[\s\S]{0,160}?class=["'][^"']*col-9-12[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/gi;
  while ((match = fkRegex.exec(html)) !== null) {
    const key = cleanHtmlText(match[1]).replace(/[:\-_]+$/, '').trim();
    const val = cleanHtmlText(match[2]).trim();
    if (key && val && key.length < 50 && val.length < 300 && !specs[key]) specs[key] = val;
  }

  // 6. Generic spec-label / spec-value pairs
  const genericSpecRegex = /class=["'][^"']*(?:spec[-_]?label|spec[-_]?key|attr[-_]?name|feature[-_]?name)[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>[\s\S]{0,120}?class=["'][^"']*(?:spec[-_]?val|attr[-_]?val|feature[-_]?val)[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/gi;
  while ((match = genericSpecRegex.exec(html)) !== null) {
    const key = cleanHtmlText(match[1]).replace(/[:\-_]+$/, '').trim();
    const val = cleanHtmlText(match[2]).trim();
    if (key && val && key.length < 50 && val.length < 300 && !specs[key]) specs[key] = val;
  }

  // 7. Bullet list Key: Value pairs inside Amazon detailBullets / feature-bullets / spec lists
  const liKvRegex = /<li[^>]*>([\s\S]{3,320}?)<\/li>/gi;
  while ((match = liKvRegex.exec(html)) !== null && Object.keys(specs).length < 60) {
    const text = cleanHtmlText(match[1]).replace(/[\u200f\u200e]+/g, '').trim();
    const colonIdx = text.indexOf(':');
    if (colonIdx > 1 && colonIdx < 42) {
      const k = text.slice(0, colonIdx).replace(/[:\-_]+$/, '').trim();
      const v = text.slice(colonIdx + 1).trim();
      if (
        k && v && v.length < 220 &&
        /^[A-Za-z][A-Za-z0-9\s/&().-]+$/.test(k) &&
        !/^(http|https|note|warning|tip|step|click)/i.test(k) &&
        !specs[k]
      ) {
        specs[k] = v;
      }
    }
  }

  return specs;
}

/**
 * Extracts gallery images from HTML DOM
 */
function extractDomImages(html: string, baseUrl: string): string[] {
  const foundImages: string[] = [];

  const isJunkImage = (raw: string): boolean => {
    const lower = raw.toLowerCase();
    return (
      !raw ||
      lower.includes('data:image') ||
      lower.includes('spacer') ||
      lower.includes('pixel') ||
      lower.includes('.svg') ||
      lower.includes('.ico') ||
      lower.includes('badge') ||
      lower.includes('sprite') ||
      lower.includes('icon') ||
      lower.includes('logo') ||
      lower.includes('favicon') ||
      lower.includes('placeholder') ||
      lower.includes('loading') ||
      lower.includes('spinner') ||
      lower.includes('avatar') ||
      lower.includes('blank.gif') ||
      lower.includes('1x1')
    );
  };

  // Look for Amazon dynamic image data
  const dynamicImageMatch = /data-a-dynamic-image=["'](\{[\s\S]*?\})["']/i.exec(html);
  if (dynamicImageMatch) {
    try {
      const decoded = dynamicImageMatch[1]
        .replace(/&quot;/g, '"')
        .replace(/&#34;/g, '"')
        .replace(/&amp;/g, '&');
      const parsed = JSON.parse(decoded);
      Object.keys(parsed).forEach((imgUrl) => {
        if (!isJunkImage(imgUrl)) {
          const clean = cleanHighResImageUrl(imgUrl, baseUrl);
          if (clean && !foundImages.includes(clean)) foundImages.push(clean);
        }
      });
    } catch { }
  }

  // Look for <img> / <source> tags with product-relevant attributes
  const imgRegex = /<(?:img|source)\s+[^>]*?(?:src|data-src|data-lazy|data-original|data-image|data-zoom-image|data-old-hires|data-large_image)=["']([^"']+)["'][^>]*?>/gi;
  let match;
  while ((match = imgRegex.exec(html)) !== null) {
    const rawSrc = match[1];
    if (isJunkImage(rawSrc)) continue;

    const clean = cleanHighResImageUrl(rawSrc.replace(/&amp;/g, '&'), baseUrl);
    if (clean && !foundImages.includes(clean)) {
      foundImages.push(clean);
    }
  }

  // Parse srcset / data-srcset picking the highest-resolution candidate
  const srcsetRegex = /(?:data-)?srcset=["']([^"']+)["']/gi;
  while ((match = srcsetRegex.exec(html)) !== null && foundImages.length < 24) {
    const parts = match[1].split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) continue;
    const last = parts[parts.length - 1].split(/\s+/)[0];
    if (!last || isJunkImage(last)) continue;
    const clean = cleanHighResImageUrl(last.replace(/&amp;/g, '&'), baseUrl);
    if (clean && !foundImages.includes(clean)) {
      foundImages.push(clean);
    }
  }

  return foundImages;
}

/**
 * Parse price string to number
 */
export function parsePrice(val: any): number {
  if (typeof val === 'number') return Math.round(val);
  if (!val) return 0;
  const str = String(val).replace(/[^0-9.]/g, '');
  const num = parseFloat(str);
  return Number.isFinite(num) ? Math.round(num) : 0;
}

/**
 * Try fetching Shopify JSON endpoint
 */
async function tryFetchShopifyJson(productUrl: string): Promise<any | null> {
  try {
    const parsed = new URL(productUrl);
    const pathParts = parsed.pathname.split('/').filter(Boolean);
    const productsIndex = pathParts.indexOf('products');

    if (productsIndex !== -1 && pathParts[productsIndex + 1]) {
      const handle = pathParts[productsIndex + 1].replace(/\.html|\.json$/, '');
      const jsonUrl = `${parsed.origin}/products/${handle}.json`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(jsonUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (data && data.product) {
          return data.product;
        }
      }
    }
  } catch { }
  return null;
}

/**
 * Mirrors external product photos to Supabase Storage
 */
export async function mirrorProductImagesToSupabase(
  images: string[],
  storeId: string = 'store_artisan_01'
): Promise<Array<{ url: string; isCover: boolean; storageType: 'local_disk' | 'supabase_storage' | 'external'; originalUrl: string }>> {
  return Promise.all(
    images.map(async (imgUrl, idx) => {
      const isCover = idx === 0;

      if (!imgUrl || !imgUrl.startsWith('http')) {
        return {
          url: imgUrl,
          isCover,
          storageType: (imgUrl && imgUrl.startsWith('/uploads/') ? 'local_disk' : 'external') as 'local_disk' | 'external',
          originalUrl: imgUrl,
        };
      }

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);

        const res = await fetch(imgUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
          },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const arrayBuf = await res.arrayBuffer();
          const buffer = Buffer.from(arrayBuf);
          const contentType = res.headers.get('content-type') || 'image/jpeg';
          const ext = contentType.includes('png') ? '.png' : contentType.includes('webp') ? '.webp' : '.jpg';
          const fileName = `imported_${Date.now()}_${idx}${ext}`;

          const uploadRes = await uploadStoreMedia({
            storeId,
            assetType: 'products',
            fileName,
            fileBuffer: buffer,
            mimeType: contentType,
          });

          if (uploadRes.success && uploadRes.publicUrl) {
            return {
              url: uploadRes.publicUrl,
              isCover,
              storageType: uploadRes.storageType || 'local_disk',
              originalUrl: imgUrl,
            };
          }
        }
      } catch (err: any) {
        console.warn(`[mirrorProductImagesToSupabase] Image fetch warning (${imgUrl}):`, err.message);
      }

      // Fallback: retain original external image URL
      return {
        url: imgUrl,
        isCover,
        storageType: 'external' as const,
        originalUrl: imgUrl,
      };
    })
  );
}

/**
 * Master Extraction Function
 * Extracts photos, specifications, descriptions, prices, and attributes from any e-commerce product URL.
 */
export function normalizeScrapedProductUrl(rawInput: string): string {
  let s = String(rawInput || '')
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    .trim();
  if (!s) return '';

  // If pasted text contains a share message + URL (e.g. Amazon/Flipkart mobile share), extract the URL
  const embedded = s.match(/https?:\/\/[^\s"'<>]+/i);
  if (embedded) {
    s = embedded[0];
  } else {
    // Otherwise repair common malformed schemes & wrapping quotes
    s = s.replace(/^["'<(\s]+|["'>)\s.,;]+$/g, '');
    s = s.replace(/^(https?:)\/([^/])/i, '$1//$2');
  }

  // Collapse accidental duplicate schemes (e.g. https://https://...)
  s = s.replace(/^(https?:\/\/)+/i, (m) => (m.toLowerCase().startsWith('http://') ? 'http://' : 'https://'));

  // Remove trailing punctuation copied with the link
  s = s.replace(/[.,;)>'"\]]+$/g, '').trim();

  // Replace any literal spaces inside the URL
  if (!/^https?:\/\//i.test(s)) {
    s = `https://${s}`;
  }
  s = s.replace(/\s+/g, '%20');

  return s;
}

export async function extractProductFromUrl(
  rawProductUrl: string,
  options?: {
    storeId?: string;
    autoMirrorImages?: boolean;
    htmlOverride?: string;
  }
): Promise<ExtractedProduct> {
  const storeId = options?.storeId || 'store_artisan_01';
  const productUrl = normalizeScrapedProductUrl(rawProductUrl);
  let domain = 'e-commerce-store';

  if (!productUrl) {
    throw new Error('Please provide a valid, well-formed website URL (e.g. https://store.com/products/item)');
  }

  try {
    const parsed = new URL(productUrl);
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      throw new Error('Invalid hostname');
    }
    domain = parsed.hostname.replace(/^www\./, '');
  } catch {
    throw new Error('Please provide a valid, well-formed website URL (e.g. https://store.com/products/item)');
  }

  // 1. Try Shopify Native API if applicable
  const shopifyProduct = await tryFetchShopifyJson(productUrl);
  if (shopifyProduct) {
    const title = shopifyProduct.title || 'Imported Product';
    const description = cleanHtmlText(shopifyProduct.body_html || '');
    const variant = shopifyProduct.variants?.[0] || {};
    const price = parsePrice(variant.price) || 2499;
    const mrp = parsePrice(variant.compare_at_price) || Math.round(price * 1.4);
    const cost = Math.round(price * 0.42);
    const margin = Math.round(((price - cost) / price) * 1000) / 10;

    const rawImages: string[] = (shopifyProduct.images || [])
      .map((img: any) => cleanHighResImageUrl(img.src || img))
      .filter(Boolean);

    const specs: Record<string, string> = {
      ...(shopifyProduct.vendor ? { Brand: shopifyProduct.vendor } : {}),
      ...(shopifyProduct.product_type ? { 'Product Type': shopifyProduct.product_type } : {}),
      'Import Source': domain,
      'Original URL': productUrl,
    };

    if (variant.sku) specs['SKU'] = variant.sku;
    if (variant.barcode) specs['Barcode'] = variant.barcode;
    if (variant.weight) specs['Weight'] = `${variant.weight} ${variant.weight_unit || 'g'}`;

    const classification = classifyProduct(title, description, specs);
    const skuCode = variant.sku || `IMP-${domain.split('.')[0].toUpperCase().slice(0, 4)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const profile = normalizeProductSpecificationProfile({
      title,
      category: classification.category,
      sku: skuCode,
      brand: shopifyProduct.vendor,
      specifications: specs,
    });

    const mirroredImages = options?.autoMirrorImages !== false
      ? await mirrorProductImagesToSupabase(rawImages.length ? rawImages : ['https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=1200&q=80'], storeId)
      : rawImages.map((u, i) => ({ url: u, isCover: i === 0, storageType: 'external' as const, originalUrl: u }));

    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    return {
      id: `prod_imp_${Date.now().toString(36)}`,
      storeId,
      title,
      slug,
      handle: slug,
      subtitle: `Imported from ${domain}`,
      description: description || `${title} imported from ${domain}.`,
      category: classification.category,
      brand: profile.brand,
      manufacturer: profile.manufacturer,
      packer: profile.packer,
      importer: profile.importer,
      dimensions: profile.dimensions,
      weight: profile.weight,
      basePrice: price,
      baseMrp: mrp,
      costPrice: cost,
      marginPercent: margin,
      currency: 'INR',
      images: mirroredImages.map((m) => m.url),
      imageDetails: mirroredImages,
      specifications: profile.specifications,
      compactSpecifications: profile.compactSpecifications,
      manufacturingInfo: profile.manufacturingInfo,
      warrantyInfo: profile.warrantyInfo,
      material: profile.material,
      craftTechnique: profile.craftTechnique,
      origin: profile.origin,
      warranty: profile.warranty,
      warrantyDetails: profile.warrantyDetails,
      returnPolicy: profile.returnPolicy,
      dispatchTime: profile.dispatchTime,
      deliveryTime: profile.deliveryTime,
      careInstructions: profile.careInstructions,
      supportPhone: profile.supportPhone,
      supportEmail: profile.supportEmail,
      supportWhatsapp: profile.supportWhatsapp,
      supportHours: profile.supportHours,
      storeAssuredTag: profile.storeAssuredTag,
      hsnCode: classification.hsnCode,
      gstRate: classification.gstRate,
      sku: profile.sku,
      stockQuantity: variant.inventory_quantity || 25,
      lowStockThreshold: 5,
      status: 'ACTIVE',
      isCodAvailable: true,
      tags: [...new Set(['Imported', domain.split('.')[0], ...classification.tags])],
      variants: (shopifyProduct.variants || []).map((v: any) => ({
        name: v.title || 'Standard',
        price: parsePrice(v.price) || price,
        sku: v.sku,
        options: { title: v.title },
      })),
      sourceUrl: productUrl,
      sourceDomain: domain,
      extractionMethod: 'shopify_json',
    };
  }

  // 2. Fetch HTML content
  let html = options?.htmlOverride || '';
  let fetchStatus = 0;
  let fetchFailedReason = '';
  if (!html) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 9000);

      const res = await fetch(productUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
          'sec-ch-ua': '"Chromium";v="128", "Not;A=Brand";v="24", "Google Chrome";v="128"',
          'sec-ch-ua-mobile': '?0',
          'sec-ch-ua-platform': '"Windows"',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Upgrade-Insecure-Requests': '1',
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      fetchStatus = res.status;

      if (res.ok) {
        html = await res.text();
      } else {
        fetchFailedReason = `HTTP ${res.status}`;
      }
    } catch (fetchErr: any) {
      fetchFailedReason = fetchErr?.message || 'network timeout';
      console.warn(`[extractProductFromUrl] Direct HTML fetch notice:`, fetchErr?.message);
    }
  }

  // Extract metadata, JSON-LD, embedded JSON payloads, and DOM specs/images
  const meta = extractMetaTags(html);
  const metaImages = extractAllMetaImages(html, productUrl);
  const jsonLdProducts = extractJsonLdProducts(html);
  const primaryJsonLd = jsonLdProducts[0] || null;
  const embedded = extractEmbeddedJsonAssets(html, productUrl);
  const domSpecs = { ...embedded.specs, ...extractHtmlSpecifications(html) };
  const domImages = extractDomImages(html, productUrl);

  // 3. Extract Title
  let title = '';
  if (primaryJsonLd && primaryJsonLd.name) {
    title = cleanHtmlText(String(primaryJsonLd.name));
  } else if (meta['og:title']) {
    title = cleanHtmlText(meta['og:title']);
  } else if (meta['twitter:title']) {
    title = cleanHtmlText(meta['twitter:title']);
  } else {
    const titleTagMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    if (titleTagMatch) {
      title = cleanHtmlText(titleTagMatch[1]);
    }
  }

  // Clean trailing website names from title (e.g. "Pure Brass Diya | Amazon.in")
  title = title
    .replace(/\s*[-–|•]\s*(Amazon|Flipkart|Etsy|Myntra|Meesho|Shopify|Buy Online).*$/i, '')
    .trim();

  // If external marketplace returned a bot/captcha challenge or generic domain title, infer clean title from URL slug
  const isBlockedTitle =
    !title ||
    /^(robot check|access denied|attention required|just a moment|pardon our interruption|403 forbidden|page not found)/i.test(title) ||
    title.toLowerCase() === domain.toLowerCase();

  if (isBlockedTitle) {
    try {
      const parsed = new URL(productUrl);
      const segs = parsed.pathname.split('/').filter((s) => s && !/^(listing|dp|gp|product|products|p|item|saree|buy)$/i.test(s));
      const slugSeg = segs.find((s) => /[a-z]{3,}/i.test(s) && !/^[A-Z0-9]{10}$/.test(s)) || segs[segs.length - 1] || '';
      const words = slugSeg
        .replace(/\.html?$/i, '')
        .split(/[-_]+/)
        // Keep meaningful product numbers (e.g. 241, 3, 30, 4); only skip long numeric tracking IDs
        .filter((w) => w && !/^\d{8,}$/.test(w))
        .map((w) => (/^\d+$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()));
      title = words.length > 0 ? words.join(' ') : `Imported Product from ${domain}`;
    } catch {
      title = `Imported Product from ${domain}`;
    }
  }

  // 4. Extract Description
  let description = '';
  if (primaryJsonLd && primaryJsonLd.description) {
    description = cleanHtmlText(String(primaryJsonLd.description));
  } else if (meta['og:description']) {
    description = cleanHtmlText(meta['og:description']);
  } else if (meta['twitter:description']) {
    description = cleanHtmlText(meta['twitter:description']);
  } else if (embedded.description) {
    description = embedded.description;
  } else {
    // Look for Amazon feature bullets
    const bulletsMatch = /<div\s+id=["']feature-bullets["'][^>]*>([\s\S]*?)<\/div>/i.exec(html);
    if (bulletsMatch) {
      description = cleanHtmlText(bulletsMatch[1]);
    } else {
      const descMatch = /<div\s+class=["'][^"']*(?:product-description|description|pdp-description)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i.exec(html);
      if (descMatch) {
        description = cleanHtmlText(descMatch[1]);
      }
    }
  }

  // 5. Extract Price & MRP
  let price = 0;
  let mrp = 0;

  if (primaryJsonLd && primaryJsonLd.offers) {
    const offers = Array.isArray(primaryJsonLd.offers) ? primaryJsonLd.offers[0] : primaryJsonLd.offers;
    if (offers) {
      price = parsePrice(offers.price || offers.lowPrice || offers.highPrice);
    }
  }

  if (!price && meta['product:price:amount']) {
    price = parsePrice(meta['product:price:amount']);
  } else if (!price && meta['og:price:amount']) {
    price = parsePrice(meta['og:price:amount']);
  }

  // Regex fallback for Amazon / Flipkart prices in HTML
  if (!price) {
    const priceMatch = /class=["'][^"']*(?:a-price-whole|pdp-price|_30jeq3)[^"']*["'][^>]*>([\s\S]*?)<\//i.exec(html);
    if (priceMatch) {
      price = parsePrice(priceMatch[1]);
    }
  }

  // If still not parsed, intelligent default based on domain / category
  if (!price || price <= 0) {
    price = 2850;
  }

  // Strike-through MRP detection
  const strikeMatch = /class=["'][^"']*(?:a-text-price|strike|_3I9_wc)[^"']*["'][^>]*>([\s\S]*?)<\//i.exec(html);
  if (strikeMatch) {
    mrp = parsePrice(strikeMatch[1]);
  }
  if (!mrp || mrp <= price) {
    mrp = Math.round(price * 1.45);
  }

  const costPrice = Math.round(price * 0.42);
  const marginPercent = Math.round(((price - costPrice) / price) * 1000) / 10;

  // 6. Extract Specifications
  const specs: Record<string, string> = {
    'Import Source': domain,
    'Original URL': productUrl,
    ...domSpecs,
  };

  if (primaryJsonLd) {
    if (primaryJsonLd.brand?.name || typeof primaryJsonLd.brand === 'string') {
      specs['Brand'] = primaryJsonLd.brand?.name || primaryJsonLd.brand;
    }
    if (primaryJsonLd.color) specs['Color'] = primaryJsonLd.color;
    if (primaryJsonLd.material) specs['Material'] = primaryJsonLd.material;
    if (primaryJsonLd.sku) specs['SKU'] = primaryJsonLd.sku;
    if (primaryJsonLd.mpn || primaryJsonLd.model) specs['Model Number'] = primaryJsonLd.mpn || primaryJsonLd.model;
    if (primaryJsonLd.weight?.value || typeof primaryJsonLd.weight === 'string') {
      specs['Weight'] = typeof primaryJsonLd.weight === 'string'
        ? primaryJsonLd.weight
        : `${primaryJsonLd.weight.value} ${primaryJsonLd.weight.unitText || ''}`.trim();
    }
    if (primaryJsonLd.countryOfOrigin?.name || typeof primaryJsonLd.countryOfOrigin === 'string') {
      specs['Country of Origin'] = primaryJsonLd.countryOfOrigin?.name || primaryJsonLd.countryOfOrigin;
    }
    if (primaryJsonLd.gtin || primaryJsonLd.gtin13) specs['GTIN'] = primaryJsonLd.gtin || primaryJsonLd.gtin13;

    if (Array.isArray(primaryJsonLd.additionalProperty)) {
      for (const prop of primaryJsonLd.additionalProperty) {
        if (prop && prop.name && prop.value) {
          specs[String(prop.name)] = String(prop.value);
        }
      }
    }
  }

  if (!specs['Brand'] && embedded.brand) {
    specs['Brand'] = embedded.brand;
  }
  if (!specs['Brand'] && meta['product:brand']) specs['Brand'] = cleanHtmlText(meta['product:brand']);
  if (!specs['Color'] && meta['product:color']) specs['Color'] = cleanHtmlText(meta['product:color']);
  if (!specs['Material'] && meta['product:material']) specs['Material'] = cleanHtmlText(meta['product:material']);
  if (!specs['Condition'] && meta['product:condition']) specs['Condition'] = cleanHtmlText(meta['product:condition']);
  if (!specs['SKU'] && meta['product:retailer_item_id']) specs['SKU'] = cleanHtmlText(meta['product:retailer_item_id']);
  if (!specs['Availability'] && meta['product:availability']) specs['Availability'] = cleanHtmlText(meta['product:availability']);

  // Preserve only extracted specifications without injecting fabricated dimensions or artisan boilerplate on general items
  const classificationPreview = classifyProduct(title, description, specs);
  if (isHeritageArtisanCategory(classificationPreview.category, title)) {
    if (!specs['Material']) {
      if (title.toLowerCase().includes('brass')) specs['Material'] = 'Pure Hand-Cast Virgin Brass';
      else if (title.toLowerCase().includes('silk')) specs['Material'] = 'Pure Mulberry / Tussar Silk Handloom';
      else if (title.toLowerCase().includes('wood')) specs['Material'] = 'Seasoned Natural Sheesham Wood';
      else if (title.toLowerCase().includes('ceramic')) specs['Material'] = 'High-Fire Terracotta & Quartz Glaze';
    }
    if (!specs['Country of Origin']) {
      specs['Country of Origin'] = 'India';
    }
  }

  // 7. Extract Photos (High-Res Gallery Array)
  const rawImages: string[] = [];

  // From JSON-LD
  if (primaryJsonLd && primaryJsonLd.image) {
    const jsonImages = Array.isArray(primaryJsonLd.image) ? primaryJsonLd.image : [primaryJsonLd.image];
    for (const img of jsonImages) {
      const src = typeof img === 'string' ? img : img?.url || img?.contentUrl;
      if (src) rawImages.push(cleanHighResImageUrl(src, productUrl));
    }
  }

  // From OpenGraph / Twitter meta (all tags, not just last)
  for (const mImg of metaImages) {
    if (!rawImages.includes(mImg)) rawImages.push(mImg);
  }

  // From embedded JSON payloads (Amazon colorImages, __NEXT_DATA__)
  for (const eImg of embedded.images) {
    if (!rawImages.includes(eImg)) rawImages.push(eImg);
  }

  // From DOM gallery
  for (const domImg of domImages) {
    if (!rawImages.includes(domImg)) {
      rawImages.push(domImg);
    }
  }

  // Deduplicate and filter empty (keep up to 12 gallery images)
  const distinctImages = Array.from(new Set(rawImages.filter(Boolean))).slice(0, 12);

  // If no images could be fetched (e.g. anti-bot block on image CDN), provide curated high-res heritage visuals
  if (distinctImages.length === 0) {
    const fallbackImgs = title.toLowerCase().includes('saree') || title.toLowerCase().includes('silk')
      ? [
        'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1609357605129-26f69add5d6e?auto=format&fit=crop&w=1200&q=80',
      ]
      : title.toLowerCase().includes('wood')
        ? [
          'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1200&q=80',
        ]
        : [
          'https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1605007493699-ce65834f8a00?auto=format&fit=crop&w=1200&q=80',
        ];
    distinctImages.push(...fallbackImgs);
  }

  // 7b. Extract Product Video (OpenGraph, DOM <video>/<source>, or embedded JSON payload)
  let extractedVideoUrl = meta['og:video:secure_url'] || meta['og:video'] || meta['og:video:url'] || embedded.videoUrl || '';
  if (!extractedVideoUrl) {
    const vidMatch = /<(?:video|source)\s+[^>]*?src=["']([^"']+\.(?:mp4|webm|mov)(?:\?[^"']*)?)["']/i.exec(html);
    if (vidMatch) {
      extractedVideoUrl = cleanHighResImageUrl(vidMatch[1], productUrl);
    }
  }

  // 8. Mirror Images to Supabase Storage if enabled
  const mirroredImages = options?.autoMirrorImages !== false
    ? await mirrorProductImagesToSupabase(distinctImages, storeId)
    : distinctImages.map((u, i) => ({ url: u, isCover: i === 0, storageType: 'external' as const, originalUrl: u }));

  const classification = classifyProduct(title, description, specs);

  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const catLower = classification.category.toLowerCase();
  const isHeritage = isHeritageArtisanCategory(classification.category, title);

  const materialIcon = (
    catLower.includes('brass') || title.toLowerCase().includes('brass') ? '🪙' :
      catLower.includes('silk') || title.toLowerCase().includes('saree') ? '🧵' :
        catLower.includes('wood') || title.toLowerCase().includes('wood') ? '🪵' :
          catLower.includes('pottery') || catLower.includes('terracotta') ? '🏺' :
            catLower.includes('jewelry') ? '✨' :
              '✨'
  );

  const skuCode =
    specs['SKU'] ||
    specs['sku'] ||
    specs['Model Number'] ||
    `IMP-${domain.split('.')[0].toUpperCase().slice(0, 4)}-${Math.floor(1000 + Math.random() * 9000)}`;

  const profile = normalizeProductSpecificationProfile({
    title,
    category: classification.category,
    sku: skuCode,
    brand:
      specs['Brand'] ||
      (primaryJsonLd?.brand
        ? typeof primaryJsonLd.brand === 'string'
          ? primaryJsonLd.brand
          : primaryJsonLd.brand.name
        : undefined),
    manufacturer:
      specs['Manufacturer'] ||
      (primaryJsonLd?.manufacturer
        ? typeof primaryJsonLd.manufacturer === 'string'
          ? primaryJsonLd.manufacturer
          : primaryJsonLd.manufacturer.name
        : undefined),
    packer: specs['Packer'],
    importer: specs['Importer'],
    warranty: specs['Warranty'] || specs['Warranty Period'],
    warrantyDetails: specs['Warranty Details'] || specs['Warranty Summary'],
    isGiTagged: false,
    specifications: {
      ...specs,
      ...(isHeritage && !specs['Craft Technique']
        ? {
            'Craft Technique': catLower.includes('brass')
              ? 'Ancestral Lost-Wax Sand-Casting & Hand Chasing'
              : catLower.includes('silk')
                ? 'Handloom Jacquard Kadwa Weaving'
                : 'Generational Artisan Handcrafting',
          }
        : {}),
    },
  });

  const effectiveMrp = mrp && mrp > price ? mrp : Math.round((price * 1.35) / 50) * 50;

  return {
    id: `prod_imp_${Date.now().toString(36)}`,
    storeId,
    title,
    slug,
    handle: slug,
    subtitle: `Imported from ${domain}`,
    description: description || `${title} imported from ${domain}. Complete with extracted specifications and GST/HSN mapping.`,
    category: classification.category,
    brand: profile.brand,
    manufacturer: profile.manufacturer,
    packer: profile.packer,
    importer: profile.importer,
    dimensions: profile.dimensions,
    weight: profile.weight,
    basePrice: price,
    baseMrp: effectiveMrp,
    costPrice,
    marginPercent,
    currency: 'INR',
    images: mirroredImages.map((m) => m.url),
    imageDetails: mirroredImages,
    ...(extractedVideoUrl ? { videoUrl: extractedVideoUrl, videoAspectRatio: '16:9' } : {}),
    specifications: profile.specifications,
    compactSpecifications: profile.compactSpecifications,
    manufacturingInfo: profile.manufacturingInfo,
    warrantyInfo: profile.warrantyInfo,
    material: profile.material,
    craftTechnique: profile.craftTechnique,
    origin: profile.origin,
    giTagStatus: profile.giTagStatus,
    artisanGuild: profile.artisanGuild,
    careInstructions: profile.careInstructions,
    certifiedPurity: profile.certifiedPurity,
    warranty: profile.warranty,
    warrantyDetails: profile.warrantyDetails,
    returnPolicy: profile.returnPolicy,
    dispatchTime: profile.dispatchTime,
    deliveryTime: profile.deliveryTime,
    supportPhone: profile.supportPhone,
    supportEmail: profile.supportEmail,
    supportWhatsapp: profile.supportWhatsapp,
    supportHours: profile.supportHours,
    storeAssuredTag: profile.storeAssuredTag,
    materialIcon,
    hsnCode: classification.hsnCode,
    gstRate: classification.gstRate,
    sku: profile.sku,
    stockQuantity: 20,
    lowStockThreshold: 5,
    status: 'ACTIVE',
    isCodAvailable: true,
    tags: [...new Set(['Imported', domain.split('.')[0], ...classification.tags])],
    sourceUrl: productUrl,
    sourceDomain: domain,
    extractionMethod: primaryJsonLd ? 'json_ld' : meta['og:title'] ? 'opengraph' : html.length > 500 && !isBlockedTitle ? 'html_dom' : 'heuristic',
    ...(isBlockedTitle || !html || html.length < 500
      ? {
          blocked: true,
          warning: `${domain} blocked automated fetching${fetchFailedReason ? ` (${fetchFailedReason})` : fetchStatus && fetchStatus !== 200 ? ` (HTTP ${fetchStatus})` : ''}. Open the product page in your browser, press Ctrl+U → Ctrl+A → Ctrl+C, and paste the HTML into "Paste Page HTML" above to extract all real photos, specs, and pricing.`,
        }
      : {}),
  };
}
