/**
 * Data Binding & Hydration Service for SellerHub Storefront Studio
 * Connects Admin / Database state (products, inventory, logistics, settings, orders)
 * to storefront components and preview renderers with sample/live/snapshot mode switching.
 */

import { formatPrice } from '@/components/registry/helpers';
import {
  ProductData,
  InventoryData,
  OrderData,
  LogisticsMethodData,
  StoreSettingsData,
} from './types';
import fallbackProductsData from './fallback/products.json';
import fallbackInventoryData from './fallback/inventory.json';
import fallbackOrdersData from './fallback/orders.json';
import fallbackLogisticsData from './fallback/logistics.json';
import fallbackSettingsData from './fallback/settings.json';

export type { ProductData, InventoryData, OrderData, LogisticsMethodData, StoreSettingsData };
export type DataSourceMode = 'sample' | 'live' | 'snapshot';

export interface StorefrontDataContext {
  products: ProductData[];
  collections?: any[];
  inventory: InventoryData[];
  orders: OrderData[];
  logistics: LogisticsMethodData[];
  settings: StoreSettingsData;
  store: { name: string; logoUrl?: string };
  mode: DataSourceMode;
  isLoading: boolean;
  lastRefreshedAt?: string;
}

// In-memory point-in-time snapshot cache
let activeSnapshot: StorefrontDataContext | null = null;

// ==============================================================================
// 1. DATA BINDING HELPERS FOR REGISTERED COMPONENTS
// ==============================================================================

/**
 * Resolves a dotted or bracketed slot path from a data context object.
 */
export function resolveDataBinding(slotPath: string, context: Record<string, any>): any {
  if (!slotPath || !context) return undefined;
  const cleanPath = slotPath.replace(/\[(\w+)\]/g, '.$1');
  const parts = cleanPath.split('.');
  let current: any = context;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    current = current[part];
  }
  return current;
}

/**
 * Maps raw products and inventory into enriched product grid items.
 */
export function bindProductGrid(
  products: ProductData[] = [],
  inventory: InventoryData[] = [],
  categoryFilter?: string,
  limit: number = 8,
  currency: string = 'INR'
) {
  let filtered = [...products];

  if (categoryFilter && categoryFilter !== 'all' && categoryFilter !== 'All') {
    filtered = filtered.filter(
      (p) => p.category?.toLowerCase() === categoryFilter.toLowerCase()
    );
  }

  return filtered.slice(0, limit).map((product) => {
    const inv = inventory.find((i) => i.productId === product.id);
    const stockStatus = inv?.stockStatus || (product.inventory?.stockStatus) || product.stockStatus || 'in_stock';
    const effectiveCurrency = product.currency || currency || 'INR';
    const name = product.title || product.name || 'Artisan Craft';
    const effectivePrice =
      typeof product.basePrice === 'number' && product.basePrice > 0
        ? product.basePrice * 100
        : product.price || 0;
    const effectiveComparePrice =
      typeof product.baseMrp === 'number' && product.baseMrp > 0
        ? product.baseMrp * 100
        : product.comparePrice || null;

    return {
      ...product,
      name,
      title: name,
      stockStatus,
      stockQuantity: inv?.stockQuantity ?? product.stockQuantity ?? 10,
      formattedPrice: formatPrice(effectivePrice, effectiveCurrency),
      formattedComparePrice: effectiveComparePrice
        ? formatPrice(effectiveComparePrice, effectiveCurrency)
        : null,
    };
  });
}

/**
 * Enriches a single product card with its physical warehouse stock status.
 */
export function bindProductCard(
  product: Partial<ProductData>,
  inventoryItem?: Partial<InventoryData> | null,
  currency: string = 'INR'
) {
  const stockStatus = inventoryItem?.stockStatus || product.stockStatus || 'in_stock';
  const effectiveCurrency = product.currency || currency || 'INR';
  const name = product.title || product.name || 'Artisan Craft';
  const effectivePrice =
    typeof product.basePrice === 'number' && product.basePrice > 0
      ? product.basePrice * 100
      : product.price || 0;
  const effectiveComparePrice =
    typeof product.baseMrp === 'number' && product.baseMrp > 0
      ? product.baseMrp * 100
      : product.comparePrice || null;

  return {
    ...product,
    name,
    title: name,
    stockStatus,
    formattedPrice: formatPrice(effectivePrice, effectiveCurrency),
    formattedComparePrice: effectiveComparePrice
      ? formatPrice(effectiveComparePrice, effectiveCurrency)
      : null,
  };
}

/**
 * Computes status badge copy and color variant based on stock and featured flags.
 */
export function bindStockBadge(stockStatus?: string, isFeatured?: boolean) {
  if (stockStatus === 'out_of_stock') {
    return {
      text: 'Sold Out',
      variant: 'danger',
    };
  }
  if (stockStatus === 'low_stock') {
    return {
      text: 'Low Stock',
      variant: 'warning',
    };
  }
  if (isFeatured) {
    return {
      text: 'Featured Masterwork',
      variant: 'royal',
    };
  }
  return {
    text: 'In Stock',
    variant: 'success',
  };
}

/**
 * Resolves announcement banner copy incorporating free shipping threshold from logistics.
 */
export function bindAnnouncementBar(
  settings?: Partial<StoreSettingsData> | null,
  logistics: LogisticsMethodData[] = []
) {
  // If logistics defines a freeAbove threshold, format a dynamic shipping message
  const activeMethods = logistics.filter((m) => m.active);
  const freeThresholdMethod = activeMethods.find(
    (m) => typeof m.freeAbove === 'number' && m.freeAbove > 0
  );

  const currency = settings?.currency || 'INR';

  if (freeThresholdMethod && freeThresholdMethod.freeAbove) {
    const formattedThreshold = formatPrice(freeThresholdMethod.freeAbove, currency);
    return {
      message: `✨ Complimentary Express Shipping on all orders over ${formattedThreshold} | Handcrafted Guarantee`,
      linkUrl: '/shop',
      ctaText: 'Claim Delivery Offer',
    };
  }

  // Fallback to settings or default promo
  const message =
    (settings as any)?.announcementMessage ||
    '✨ Festive Heritage Offer: Complimentary Express Transit on orders over ₹1,999';

  return {
    message,
    linkUrl: '/shop',
    ctaText: 'Explore',
  };
}

/**
 * Resolves header brand title and logo.
 */
export function bindHeader(settings?: Partial<StoreSettingsData> | null) {
  return {
    storeName: settings?.storeName || 'SellerHub Heritage Crafts',
    logoUrl: settings?.logoUrl || '',
  };
}

/**
 * Resolves footer contact, address, policies, and social links.
 */
export function bindFooter(settings?: Partial<StoreSettingsData> | null) {
  let socialLinks: Record<string, string> = {
    instagram: 'https://instagram.com',
    twitter: 'https://twitter.com',
    whatsapp: 'https://wa.me/919876543210',
  };

  if (typeof settings?.socialLinks === 'string') {
    try {
      socialLinks = JSON.parse(settings.socialLinks);
    } catch {}
  } else if (settings?.socialLinks && typeof settings.socialLinks === 'object') {
    socialLinks = settings.socialLinks as any;
  }

  return {
    storeName: settings?.storeName || 'SellerHub Heritage Crafts',
    email: settings?.email || 'concierge@heritagecrafts.in',
    phone: settings?.phone || '+91 98765 43210',
    address: settings?.address || 'Guild House, Artisan Quarter, New Delhi, India',
    socialLinks,
  };
}

/**
 * Resolves contact form recipient and customer support channels.
 */
export function bindContactForm(settings?: Partial<StoreSettingsData> | null) {
  return {
    recipientEmail: settings?.email || 'concierge@heritagecrafts.in',
    phone: settings?.phone || '+91 98765 43210',
    address: settings?.address || 'Guild House, Artisan Quarter, New Delhi, India',
  };
}

/**
 * Calculates cart and checkout summary totals including logistics courier rates.
 */
export function bindCartSummary(
  items: Array<{ price: number; quantity: number }>,
  logistics: LogisticsMethodData[] = [],
  currency: string = 'INR'
) {
  const subtotal = items.reduce((sum, item) => sum + (item.price || 0) * (item.quantity || 1), 0);
  const activeMethod = logistics.find((m) => m.active) || logistics[0];

  let shippingCost = activeMethod?.cost || 0;
  if (activeMethod?.freeAbove && subtotal >= activeMethod.freeAbove) {
    shippingCost = 0;
  }

  const freeShippingRemaining =
    activeMethod?.freeAbove && subtotal < activeMethod.freeAbove
      ? activeMethod.freeAbove - subtotal
      : 0;

  const total = subtotal + shippingCost;

  return {
    subtotal,
    shippingCost,
    freeShippingRemaining,
    total,
    currency,
    formattedSubtotal: formatPrice(subtotal, currency),
    formattedShipping: shippingCost === 0 ? 'FREE' : formatPrice(shippingCost, currency),
    formattedTotal: formatPrice(total, currency),
    courierName: activeMethod?.name || 'Standard Express',
    estimatedDays: activeMethod?.estimatedDays || '2-4 business days',
  };
}

// ==============================================================================
// 2. DATA SOURCE MODE & REFRESH REPOSITORY HYDRATION
// ==============================================================================

export const sampleSettings: StoreSettingsData = {
  id: 'settings_default',
  storeName: 'ArtisanCrafts by Priya',
  logoUrl: '',
  faviconUrl: '',
  currency: 'INR',
  locale: 'en-IN',
  email: 'concierge@artisancrafts.in',
  phone: '+91 98765 43210',
  address: 'No. 42, Heritage Weavers Colony, Varanasi, UP, 221001',
  socialLinks: JSON.stringify({
    instagram: 'https://instagram.com/artisancrafts',
    twitter: 'https://x.com/artisancrafts',
    whatsapp: 'https://wa.me/919876543210',
  }),
  paymentMethods: JSON.stringify(['upi', 'cards', 'netbanking', 'cod']),
  policies: JSON.stringify({
    shipping: 'Insured transit across India via BlueDart & Delhivery within 2-4 business days.',
    returns: '7-day hassle-free doorstep reverse exchange on all unused artifacts.',
  }),
  version: 1,
  updatedAt: new Date().toISOString(),
};

/**
 * Fetch and construct StorefrontDataContext based on requested mode.
 */
export async function fetchStorefrontData(
  mode: DataSourceMode = 'sample',
  storeId?: string
): Promise<StorefrontDataContext> {
  const { isTenantMatch, normalizeTenantStoreId } = await import('../security/tenant');

  let resolvedStoreId = storeId ? normalizeTenantStoreId(storeId) : undefined;
  if (!resolvedStoreId && typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const qStore = params.get('storeId') || params.get('store');
      if (qStore && qStore.trim()) {
        resolvedStoreId = normalizeTenantStoreId(qStore);
      } else {
        const pathMatch = window.location.pathname.match(/^\/(?:store|published)\/([^/?#]+)/);
        if (pathMatch?.[1]) {
          resolvedStoreId = normalizeTenantStoreId(pathMatch[1]);
        } else {
          const cur = localStorage.getItem('sellerhub_current_store');
          if (cur) {
            const parsed = JSON.parse(cur);
            if (parsed?.slug || parsed?.id) {
              resolvedStoreId = normalizeTenantStoreId(parsed.slug || parsed.id);
            }
          }
        }
      }
    } catch {}
  }

  const isLegacyArtisan = !resolvedStoreId || isTenantMatch('artisancrafts', resolvedStoreId);
  const qs = resolvedStoreId ? `?storeId=${encodeURIComponent(resolvedStoreId)}` : '';

  if (mode === 'snapshot' && activeSnapshot) {
    return {
      ...activeSnapshot,
      mode: 'snapshot',
      lastRefreshedAt: new Date().toISOString(),
    };
  }

  if (mode === 'live') {
    if (typeof window !== 'undefined') {
      try {
        const [pRes, iRes, oRes, lRes, sRes, cRes] = await Promise.all([
          fetch(`/api/data/products${qs}`).then((r) => r.json()),
          fetch(`/api/data/inventory${qs}`).then((r) => r.json()),
          fetch(`/api/data/orders${qs}`).then((r) => r.json()),
          fetch(`/api/data/logistics${qs}`).then((r) => r.json()),
          fetch(`/api/data/settings${qs}`).then((r) => r.json()),
          fetch(`/api/data/collections${qs}`).then((r) => r.json()).catch(() => ({ data: [] })),
        ]);

        const products = (Array.isArray(pRes?.data)
          ? pRes.data
          : isLegacyArtisan
          ? fallbackProductsData
          : []) as unknown as ProductData[];
        const collections = Array.isArray(cRes?.data) ? cRes.data : [];
        const inventory = (Array.isArray(iRes?.data)
          ? iRes.data
          : isLegacyArtisan
          ? fallbackInventoryData
          : []) as unknown as InventoryData[];
        const orders = (Array.isArray(oRes?.data)
          ? oRes.data
          : isLegacyArtisan
          ? fallbackOrdersData
          : []) as unknown as OrderData[];
        const logistics = (Array.isArray(lRes?.data)
          ? lRes.data
          : isLegacyArtisan
          ? fallbackLogisticsData
          : []) as unknown as LogisticsMethodData[];
        const settings = (sRes?.data ||
          (isLegacyArtisan
            ? fallbackSettingsData
            : { ...sampleSettings, storeId: resolvedStoreId, storeName: resolvedStoreId || sampleSettings.storeName, logoUrl: '', email: '', phone: '' })) as unknown as StoreSettingsData;

        return {
          products,
          collections,
          inventory,
          orders,
          logistics,
          settings,
          store: {
            name: settings.storeName,
            logoUrl: settings.logoUrl || undefined,
          },
          mode: 'live',
          isLoading: false,
          lastRefreshedAt: new Date().toISOString(),
        };
      } catch (err) {
        console.warn('[DataBinding] Client fetch error, falling back to static:', err);
      }
    } else {
      // Server/Vitest Node context: dynamic import of server services
      try {
        const { productsService } = await import('./products');
        const { inventoryService } = await import('./inventory');
        const { ordersService } = await import('./orders');
        const { logisticsService } = await import('./logistics');
        const { settingsService } = await import('./settings');

        const [products, inventory, orders, logistics, settings] = await Promise.all([
          productsService.list(resolvedStoreId ? { storeId: resolvedStoreId } : undefined),
          inventoryService.list(resolvedStoreId ? { storeId: resolvedStoreId } : undefined),
          ordersService.list(resolvedStoreId ? { storeId: resolvedStoreId } : undefined),
          logisticsService.list(resolvedStoreId ? { storeId: resolvedStoreId } : undefined),
          settingsService.get(undefined, resolvedStoreId),
        ]);

        const effectiveSettings =
          settings ||
          (isLegacyArtisan
            ? (fallbackSettingsData as unknown as StoreSettingsData)
            : {
                ...sampleSettings,
                id: `settings_${resolvedStoreId}`,
                storeId: resolvedStoreId,
                storeName: resolvedStoreId || sampleSettings.storeName,
                logoUrl: '',
                email: '',
                phone: '',
              });

        return {
          products,
          inventory,
          orders,
          logistics,
          settings: effectiveSettings,
          store: {
            name: effectiveSettings.storeName,
            logoUrl: effectiveSettings.logoUrl || undefined,
          },
          mode: 'live',
          isLoading: false,
          lastRefreshedAt: new Date().toISOString(),
        };
      } catch (err) {
        console.warn('[DataBinding] Node server import error, falling back to static:', err);
      }
    }
  }

  // Default: Sample mode
  return {
    products: fallbackProductsData as unknown as ProductData[],
    inventory: fallbackInventoryData as unknown as InventoryData[],
    orders: fallbackOrdersData as unknown as OrderData[],
    logistics: fallbackLogisticsData as unknown as LogisticsMethodData[],
    settings: { ...sampleSettings },
    store: {
      name: sampleSettings.storeName,
      logoUrl: sampleSettings.logoUrl || undefined,
    },
    mode: 'sample',
    isLoading: false,
    lastRefreshedAt: new Date().toISOString(),
  };
}

/**
 * Freeze a point-in-time snapshot of the current storefront data.
 */
export function setSnapshotData(data: StorefrontDataContext): void {
  activeSnapshot = JSON.parse(JSON.stringify(data));
}

/**
 * Clears current point-in-time snapshot.
 */
export function clearSnapshotData(): void {
  activeSnapshot = null;
}
