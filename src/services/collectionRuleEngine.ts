import { Product, CollectionRule, CollectionRuleSet, CollectionSortOrder } from '../db/schema';

export interface SmartRuleColumnMeta {
  value: string;
  label: string;
  group: 'Core' | 'Pricing & Margin' | 'Inventory & Fulfillment' | 'Specs & Provenance' | 'Media & Signals';
  kind: 'string' | 'number' | 'boolean' | 'tags';
}

export const COLLECTION_RULE_COLUMNS: SmartRuleColumnMeta[] = [
  { value: 'title', label: 'Product title', group: 'Core', kind: 'string' },
  { value: 'type', label: 'Product category / type', group: 'Core', kind: 'string' },
  { value: 'vendor', label: 'Brand / Vendor', group: 'Core', kind: 'string' },
  { value: 'tag', label: 'Product tag', group: 'Core', kind: 'tags' },
  { value: 'sku', label: 'SKU code', group: 'Core', kind: 'string' },
  { value: 'status', label: 'Product status (ACTIVE / DRAFT)', group: 'Core', kind: 'string' },

  { value: 'price', label: 'Selling price (INR)', group: 'Pricing & Margin', kind: 'number' },
  { value: 'compare_at_price', label: 'Compare-at MRP (INR)', group: 'Pricing & Margin', kind: 'number' },
  { value: 'discount_percent', label: 'Discount % off MRP', group: 'Pricing & Margin', kind: 'number' },
  { value: 'margin_percent', label: 'Margin %', group: 'Pricing & Margin', kind: 'number' },
  { value: 'gst_rate', label: 'GST Rate %', group: 'Pricing & Margin', kind: 'number' },
  { value: 'hsn_code', label: 'HSN Code', group: 'Pricing & Margin', kind: 'string' },

  { value: 'inventory_stock', label: 'Inventory stock', group: 'Inventory & Fulfillment', kind: 'number' },
  { value: 'weight', label: 'Weight (grams)', group: 'Inventory & Fulfillment', kind: 'number' },
  { value: 'is_cod_available', label: 'Cash on Delivery (COD)', group: 'Inventory & Fulfillment', kind: 'boolean' },
  { value: 'dispatch_time', label: 'Dispatch timeline', group: 'Inventory & Fulfillment', kind: 'string' },
  { value: 'return_policy', label: 'Return policy', group: 'Inventory & Fulfillment', kind: 'string' },

  { value: 'material', label: 'Primary material', group: 'Specs & Provenance', kind: 'string' },
  { value: 'origin', label: 'Country / Origin', group: 'Specs & Provenance', kind: 'string' },
  { value: 'craft_technique', label: 'Craft technique', group: 'Specs & Provenance', kind: 'string' },
  { value: 'is_gi_tagged', label: 'GI Tagged / Heritage', group: 'Specs & Provenance', kind: 'boolean' },
  { value: 'warranty', label: 'Warranty', group: 'Specs & Provenance', kind: 'string' },

  { value: 'has_video', label: 'Has product video', group: 'Media & Signals', kind: 'boolean' },
  { value: 'rating', label: 'Customer rating (0-5)', group: 'Media & Signals', kind: 'number' },
  { value: 'order_count', label: 'Units sold / orders', group: 'Media & Signals', kind: 'number' },
  { value: 'created_days_ago', label: 'Age (days since created)', group: 'Media & Signals', kind: 'number' },
];

const NUMERIC_COLUMNS = new Set([
  'price',
  'productprice',
  'compareatprice',
  'mrp',
  'discountpercent',
  'discount',
  'marginpercent',
  'margin',
  'gstrate',
  'weight',
  'weightgrams',
  'inventorystock',
  'inventory',
  'stock',
  'stockquantity',
  'rating',
  'ordercount',
  'unitssold',
  'createddaysago',
  'daysold',
]);

const BOOLEAN_COLUMNS = new Set([
  'iscodavailable',
  'cod',
  'isgitagged',
  'gitagged',
  'hasvideo',
  'video',
]);

function normalizeKey(value: string): string {
  return String(value || '').toLowerCase().trim().replace(/[\s_-]+/g, '');
}

/**
 * Normalizes rule column identifiers to standard product attributes across all SellerHub schemas.
 */
export function getProductColumnValue(product: Product, column: string): string | number | boolean {
  const col = normalizeKey(column);
  const p: any = product || {};
  const specs: Record<string, any> = p.specifications || {};

  const price = Number(p.basePrice ?? p.price ?? 0);
  const mrp = Number(p.baseMrp ?? p.compareAtPrice ?? p.comparePrice ?? 0);

  switch (col) {
    case 'title':
    case 'producttitle':
    case 'name':
      return p.title || p.name || '';

    case 'type':
    case 'producttype':
    case 'category':
      return p.category || '';

    case 'vendor':
    case 'productvendor':
    case 'brand':
      return p.brand || p.vendor || specs['Brand'] || '';

    case 'sku':
    case 'skucode':
      return p.sku || specs['SKU'] || '';

    case 'status':
      return p.status || (p.active === false ? 'DRAFT' : 'ACTIVE');

    case 'price':
    case 'productprice':
      return price;

    case 'compareatprice':
    case 'mrp':
      return mrp;

    case 'discountpercent':
    case 'discount':
      if (mrp > price && mrp > 0) {
        return Math.round(((mrp - price) / mrp) * 100);
      }
      return 0;

    case 'marginpercent':
    case 'margin':
      if (p.marginPercent !== undefined) return Number(p.marginPercent);
      if (p.costPrice > 0 && price > 0) {
        return Math.round(((price - Number(p.costPrice)) / price) * 100);
      }
      return 0;

    case 'gstrate':
      return Number(p.gstRate ?? 0);

    case 'hsncode':
      return p.hsnCode || '';

    case 'tag':
    case 'producttag':
    case 'tags':
      return Array.isArray(p.tags) ? p.tags.join(' ') : String(p.tags || '');

    case 'weight':
    case 'weightgrams': {
      if (p.weightGrams !== undefined && p.weightGrams !== null) return Number(p.weightGrams);
      const rawWeight = String(p.weight || specs['Weight'] || '').replace(/,/g, '');
      const parsed = parseFloat(rawWeight);
      if (!isNaN(parsed)) {
        return /kg/i.test(rawWeight) ? parsed * 1000 : parsed;
      }
      return 0;
    }

    case 'inventorystock':
    case 'inventory':
    case 'stock':
    case 'stockquantity':
      return Number(p.stockQuantity ?? p.inventoryCount ?? p.inventory?.stockQuantity ?? 0);

    case 'iscodavailable':
    case 'cod':
      return p.isCodAvailable !== false;

    case 'dispatchtime':
      return p.dispatchTime || specs['Dispatch Timeline'] || '';

    case 'returnpolicy':
      return p.returnPolicy || specs['Return Policy'] || '';

    case 'material':
      return p.material || specs['Material'] || specs['Primary Material'] || '';

    case 'origin':
    case 'countryoforigin':
      return p.origin || specs['Country of Origin'] || '';

    case 'crafttechnique':
      return p.craftTechnique || specs['Craft Technique'] || '';

    case 'isgitagged':
    case 'gitagged':
      return Boolean(p.isGiTagged || p.giTagStatus || specs['GI Tag Registry']);

    case 'warranty':
      return p.warranty || specs['Warranty'] || '';

    case 'hasvideo':
    case 'video':
      return Boolean(p.videoUrl && String(p.videoUrl).trim());

    case 'rating':
      return Number(p.rating ?? 0);

    case 'ordercount':
    case 'unitssold':
      return Number(p.orderCount ?? p.unitsSold ?? 0);

    case 'createddaysago':
    case 'daysold': {
      const ts = p.createdAt ? new Date(p.createdAt).getTime() : Date.now();
      return Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)));
    }

    default:
      return p[column] ?? specs[column] ?? '';
  }
}

/**
 * Evaluates whether a product matches an individual smart collection condition rule.
 */
export function evaluateProductMatchesRule(product: Product, rule: CollectionRule): boolean {
  if (!rule || !rule.column) return true;

  const colKey = normalizeKey(rule.column);
  const rawValue = getProductColumnValue(product, rule.column);
  const targetCondition = String(rule.condition ?? '').trim();
  const relation = normalizeKey(rule.relation || 'equals');

  // Empty / non-empty checks work across any type
  if (relation === 'isempty') {
    if (Array.isArray(rawValue)) return rawValue.length === 0;
    return String(rawValue ?? '').trim() === '';
  }
  if (relation === 'isnotempty') {
    if (Array.isArray(rawValue)) return rawValue.length > 0;
    return String(rawValue ?? '').trim() !== '';
  }

  // Boolean comparisons
  if (BOOLEAN_COLUMNS.has(colKey) || relation === 'istrue' || relation === 'isfalse') {
    const boolVal = Boolean(rawValue) && String(rawValue).toLowerCase() !== 'false' && String(rawValue) !== '0';
    if (relation === 'istrue') return boolVal;
    if (relation === 'isfalse') return !boolVal;
    const expected = ['true', 'yes', '1', 'available'].includes(targetCondition.toLowerCase());
    if (relation === 'notequals' || relation === 'isnotequalto' || relation === '!=') {
      return boolVal !== expected;
    }
    return boolVal === expected;
  }

  // Numeric comparisons
  if (NUMERIC_COLUMNS.has(colKey)) {
    const numVal = Number(rawValue) || 0;
    if (relation === 'between' && targetCondition.includes(',')) {
      const [minStr, maxStr] = targetCondition.split(',');
      const min = Number(minStr);
      const max = Number(maxStr);
      if (!isNaN(min) && !isNaN(max)) return numVal >= min && numVal <= max;
    }
    const numTarget = Number(targetCondition);
    if (!isNaN(numTarget)) {
      switch (relation) {
        case 'greaterthan':
        case '>':
          return numVal > numTarget;
        case 'greaterthanorequal':
        case '>=':
          return numVal >= numTarget;
        case 'lessthan':
        case '<':
          return numVal < numTarget;
        case 'lessthanorequal':
        case '<=':
          return numVal <= numTarget;
        case 'equals':
        case 'isequalto':
        case '=':
          return numVal === numTarget;
        case 'notequals':
        case 'isnotequalto':
        case '!=':
          return numVal !== numTarget;
        default:
          break;
      }
    }
  }

  // Tag exact / partial matching
  const isTagCol = colKey === 'tag' || colKey === 'producttag' || colKey === 'tags';
  const tagsList = Array.isArray((product as any)?.tags)
    ? (product as any).tags.map((t: any) => String(t).trim().toLowerCase()).filter(Boolean)
    : [];
  const strVal = String(rawValue ?? '').toLowerCase();
  const strTarget = targetCondition.toLowerCase();

  switch (relation) {
    case 'equals':
    case 'isequalto':
    case '=':
      return isTagCol ? tagsList.includes(strTarget) : strVal === strTarget;

    case 'notequals':
    case 'isnotequalto':
    case '!=':
      return isTagCol ? !tagsList.includes(strTarget) : strVal !== strTarget;

    case 'startswith':
      return isTagCol ? tagsList.some((t: string) => t.startsWith(strTarget)) : strVal.startsWith(strTarget);

    case 'endswith':
      return isTagCol ? tagsList.some((t: string) => t.endsWith(strTarget)) : strVal.endsWith(strTarget);

    case 'contains':
      return strVal.includes(strTarget);

    case 'notcontains':
    case 'doesnotcontain':
      return !strVal.includes(strTarget);

    case 'greaterthan':
    case '>':
      return Number(strVal) > Number(strTarget);

    case 'lessthan':
    case '<':
      return Number(strVal) < Number(strTarget);

    default:
      return strVal.includes(strTarget);
  }
}

/**
 * Filters a product catalog list against a Smart RuleSet (and handles manual includes & exclusions).
 */
export function filterProductsByCollectionRules(
  products: Product[],
  ruleSet: CollectionRuleSet | null,
  manualProductIds: string[] = [],
  excludeProductIds: string[] = []
): Product[] {
  const excludedSet = new Set((excludeProductIds || []).map((id) => String(id)));
  const manualSet = new Set((manualProductIds || []).map((id) => String(id)));

  // If no rules, treat as manual collection (only explicitly picked products when manualSet exists, else none unless no ruleSet)
  if (!ruleSet || !Array.isArray(ruleSet.rules) || ruleSet.rules.length === 0) {
    if (manualSet.size > 0) {
      return products.filter(
        (p) => (manualSet.has(String(p.id)) || manualSet.has(String(p.handle || ''))) && !excludedSet.has(String(p.id))
      );
    }
    return ruleSet === null ? products.filter((p) => !excludedSet.has(String(p.id))) : [];
  }

  const { appliedDisjunctively, rules, excludeRules, excludeAppliedDisjunctively } = ruleSet;

  return products.filter((product) => {
    const pid = String(product.id);
    if (excludedSet.has(pid)) return false;

    const isManuallyAttached = manualSet.has(pid) || manualSet.has(String(product.handle || ''));

    // 1. Evaluate include conditions
    let matchesRules = true;
    if (rules.length > 0) {
      if (appliedDisjunctively) {
        matchesRules = rules.some((rule) => evaluateProductMatchesRule(product, rule));
      } else {
        matchesRules = rules.every((rule) => evaluateProductMatchesRule(product, rule));
      }
    }

    if (!matchesRules && !isManuallyAttached) return false;

    // 2. Evaluate exclude conditions (if any)
    if (excludeRules && excludeRules.length > 0 && !isManuallyAttached) {
      const isExcluded = excludeAppliedDisjunctively === false
        ? excludeRules.every((rule) => evaluateProductMatchesRule(product, rule))
        : excludeRules.some((rule) => evaluateProductMatchesRule(product, rule));
      if (isExcluded) return false;
    }

    return true;
  });
}

/**
 * Sorts collection products by standard catalog sort keys.
 */
export function sortCollectionProducts(
  products: Product[],
  sortOrder: CollectionSortOrder = 'BEST_SELLING',
  manualOrderMap: Record<string, number> = {}
): Product[] {
  const cloned = [...products];

  switch (sortOrder) {
    case 'TITLE_ASC':
      return cloned.sort((a, b) => (a.title || '').localeCompare(b.title || ''));

    case 'TITLE_DESC':
      return cloned.sort((a, b) => (b.title || '').localeCompare(a.title || ''));

    case 'PRICE_ASC':
      return cloned.sort((a, b) => Number(a.basePrice ?? 0) - Number(b.basePrice ?? 0));

    case 'PRICE_DESC':
      return cloned.sort((a, b) => Number(b.basePrice ?? 0) - Number(a.basePrice ?? 0));

    case 'CREATED_DESC':
      return cloned.sort((a, b) => {
        const timeA = (a as any).createdAt ? new Date((a as any).createdAt).getTime() : 0;
        const timeB = (b as any).createdAt ? new Date((b as any).createdAt).getTime() : 0;
        return timeB - timeA;
      });

    case 'MANUAL':
      return cloned.sort((a, b) => {
        const posA = manualOrderMap[a.id] ?? 999999;
        const posB = manualOrderMap[b.id] ?? 999999;
        return posA - posB;
      });

    case 'BEST_SELLING':
    default:
      return cloned.sort((a, b) => {
        const scoreA = (a.orderCount || 0) * 10 + (a.viewCount || 0);
        const scoreB = (b.orderCount || 0) * 10 + (b.viewCount || 0);
        return scoreB - scoreA;
      });
  }
}
