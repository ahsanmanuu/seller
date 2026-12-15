import { ComponentNode, DataBinding } from '@/lib/schemas/blueprint';
import { formatPrice } from '@/components/registry/helpers';

export interface DataContextLike {
  products?: any[];
  collections?: any[];
  inventory?: any[];
  orders?: any[];
  logistics?: any[];
  settings?: Record<string, any>;
  store?: Record<string, any>;
  reviews?: any[];
  faqs?: any[];
  [key: string]: any;
}

export function resolveBoundProducts(binding: DataBinding | undefined, dataContext?: DataContextLike): any[] {
  const sourceList = Array.isArray(dataContext?.products) ? [...dataContext!.products!] : [];
  if (!binding) return sourceList;

  let items = sourceList;
  const filter = binding.filter || {};

  if (binding.source === 'recent_imports' || filter.importedOnly) {
    items = items.filter((p) => p?.importedFrom === 'URL_IMPORT' || String(p?.id || '').startsWith('prod_imp_'));
  }
  if (binding.source === 'inventory' || filter.inStockOnly) {
    items = items.filter((p) => p?.stockStatus !== 'out_of_stock' && (p?.stockQuantity ?? 1) > 0);
  }
  if (filter.category) {
    const targetCat = String(filter.category).trim().toLowerCase();
    items = items.filter((p) => String(p?.category || '').trim().toLowerCase() === targetCat);
  }
  if (filter.featured) {
    items = items.filter((p) => Boolean(p?.featured));
  }

  const sort = binding.sort || 'featured';
  items.sort((a, b) => {
    const priceA = Number(a?.basePrice ?? a?.price ?? 0);
    const priceB = Number(b?.basePrice ?? b?.price ?? 0);
    if (sort === 'price_asc') return priceA - priceB;
    if (sort === 'price_desc') return priceB - priceA;
    if (sort === 'name_asc') return String(a?.title || a?.name || '').localeCompare(String(b?.title || b?.name || ''));
    if (sort === 'newest') {
      const tA = new Date(a?.updatedAt || a?.createdAt || 0).getTime();
      const tB = new Date(b?.updatedAt || b?.createdAt || 0).getTime();
      return tB - tA;
    }
    return (b?.featured ? 1 : 0) - (a?.featured ? 1 : 0);
  });

  if (binding.limit && binding.limit > 0) {
    items = items.slice(0, binding.limit);
  }
  return items;
}

export function resolveBoundCollections(binding: DataBinding | undefined, dataContext?: DataContextLike): any[] {
  let items = Array.isArray(dataContext?.collections) ? [...dataContext!.collections!] : [];
  if (binding?.filter?.featured) {
    items = items.filter((c) => Boolean(c?.featured));
  }
  if (binding?.filter?.category) {
    const cat = String(binding.filter.category).trim().toLowerCase();
    items = items.filter((c) => String(c?.title || c?.handle || '').toLowerCase().includes(cat));
  }
  if (binding?.sort === 'name_asc') {
    items.sort((a, b) => String(a?.title || '').localeCompare(String(b?.title || '')));
  } else if (binding?.sort === 'newest') {
    items.sort((a, b) => new Date(b?.updatedAt || 0).getTime() - new Date(a?.updatedAt || 0).getTime());
  }
  if (binding?.limit && binding.limit > 0) {
    items = items.slice(0, binding.limit);
  }
  return items;
}

export function interpolateDataPlaceholders(
  rawText: string,
  dataContext?: DataContextLike,
  binding?: DataBinding
): string {
  if (!rawText || typeof rawText !== 'string' || !rawText.includes('{{')) {
    return rawText;
  }
  const products = resolveBoundProducts(binding, dataContext);
  const collections = resolveBoundCollections(binding, dataContext);
  const store = dataContext?.store || {};
  const settings = dataContext?.settings || {};
  const logistics = Array.isArray(dataContext?.logistics) ? dataContext!.logistics! : [];
  const orders = Array.isArray(dataContext?.orders) ? dataContext!.orders! : [];
  const currency = settings.currency || store.currency || 'INR';

  const lookupToken = (tokenPath: string): string | undefined => {
    const key = tokenPath.trim();
    if (key === 'store.name') return String(settings.storeName || store.name || '');
    if (key === 'store.email' || key === 'settings.email') return String(settings.email || store.email || '');
    if (key === 'store.phone' || key === 'settings.phone') return String(settings.phone || store.phone || '');
    if (key === 'store.address' || key === 'settings.address') return String(settings.address || store.address || '');
    if (key === 'store.currency' || key === 'settings.currency') return String(currency);
    if (key === 'store.description') return String(store.description || '');
    if (key === 'products.count') return String(products.length);
    if (key === 'products.list') {
      return products
        .slice(0, 6)
        .map((p: any) => String(p.title || p.name || '').trim())
        .filter(Boolean)
        .join(', ');
    }
    if (key === 'collections.count') return String(collections.length);
    if (key === 'collections.list') {
      return collections
        .slice(0, 6)
        .map((c: any) => String(c.title || '').trim())
        .filter(Boolean)
        .join(', ');
    }
    if (key === 'settings.contact' || key === 'store.contact') {
      return [settings.email || store.email, settings.phone || store.phone]
        .filter(Boolean)
        .join(' • ');
    }
    if (key === 'orders.count') return String(orders.length);
    if (key === 'logistics.count') return String(logistics.length);

    const prodMatch = key.match(/^product\.(\d+)\.([a-zA-Z0-9_]+)$/);
    if (prodMatch) {
      const idx = Number(prodMatch[1]);
      const field = prodMatch[2];
      const p = products[idx];
      if (!p) return '';
      if (field === 'title' || field === 'name') return String(p.title || p.name || '');
      if (field === 'price') return formatPrice(Number(p.basePrice ?? p.price ?? 0), currency);
      if (field === 'image' || field === 'imageUrl') {
        const img = p.coverImageUrl || p.imageUrl || (Array.isArray(p.images) ? p.images[0] : '');
        return String(img || '');
      }
      if (field === 'category') return String(p.category || '');
      if (field === 'url' || field === 'linkUrl') return `product.html?id=${encodeURIComponent(String(p.id || p.slug || ''))}`;
      return p[field] !== undefined ? String(p[field]) : '';
    }

    const colMatch = key.match(/^collection\.(\d+)\.([a-zA-Z0-9_]+)$/);
    if (colMatch) {
      const idx = Number(colMatch[1]);
      const field = colMatch[2];
      const c = collections[idx];
      if (!c) return '';
      if (field === 'title') return String(c.title || '');
      if (field === 'count') return String(c.productsCount ?? c.count ?? 0);
      if (field === 'image' || field === 'imageUrl') return String(c.imageUrl || c.image?.url || '');
      if (field === 'description') return String(c.descriptionHtml || c.description || '').replace(/<[^>]*>/g, '').trim();
      if (field === 'url' || field === 'linkUrl') return String(c.linkUrl || `shop.html?collection=${encodeURIComponent(c.handle || c.id || '')}`);
      return c[field] !== undefined ? String(c[field]) : '';
    }

    return undefined;
  };

  return rawText.replace(/\{\{([a-zA-Z0-9_.]+)\}\}/g, (full, token) => {
    const resolved = lookupToken(token);
    return resolved !== undefined ? resolved : full;
  });
}

export function resolveDataBoundNode(
  node: ComponentNode,
  dataContext?: DataContextLike
): { node: ComponentNode; hiddenByFallback: boolean } {
  const binding = node.dataBinding;
  if (!binding || !dataContext) {
    return { node, hiddenByFallback: false };
  }

  const nextProps: Record<string, any> = { ...(node.props || {}) };
  let hiddenByFallback = false;

  // 1. Hide component fallback check when bound list is empty
  if (binding.fallback === 'hide_component') {
    if (['products', 'recent_imports', 'inventory'].includes(binding.source)) {
      if (resolveBoundProducts(binding, dataContext).length === 0) hiddenByFallback = true;
    } else if (binding.source === 'collections') {
      if (resolveBoundCollections(binding, dataContext).length === 0) hiddenByFallback = true;
    } else if (binding.source === 'orders') {
      if (!Array.isArray(dataContext.orders) || dataContext.orders.length === 0) hiddenByFallback = true;
    } else if (binding.source === 'logistics') {
      if (!Array.isArray(dataContext.logistics) || dataContext.logistics.length === 0) hiddenByFallback = true;
    }
  }

  // 2. Apply template interpolation to text/HTML props on bound components
  for (const key of ['title', 'headline', 'subtitle', 'subheadline', 'content', 'text', 'rawHtml', 'htmlMarkup', 'html', 'ctaText']) {
    if (typeof nextProps[key] === 'string' && nextProps[key].includes('{{')) {
      nextProps[key] = interpolateDataPlaceholders(nextProps[key], dataContext, binding);
    }
  }

  // 3. Settings / Store / Logistics bindings for Announcement Bar, Contact Form, Footer, Store Map
  if (binding.source === 'settings' || binding.source === 'store') {
    const s = dataContext.settings || {};
    const st = dataContext.store || {};
    if (node.type === 'contact-form' || node.type === 'store-map' || node.type === 'footer') {
      if (s.email && !nextProps.email) nextProps.email = s.email;
      if (s.phone && !nextProps.phone) nextProps.phone = s.phone;
      if (s.address && !nextProps.address) nextProps.address = s.address;
    }
    if ((node.type === 'hero' || node.type === 'banner' || node.type === 'header') && st.name && !nextProps.brandName) {
      nextProps.brandName = st.name;
    }
  }
  if (node.type === 'announcement-bar' && binding.source === 'logistics') {
    const freeRule = (dataContext.logistics || []).find((l: any) => Number(l?.freeAbove) > 0);
    if (freeRule) {
      nextProps.text = `Complimentary insured shipping above ₹${Number(freeRule.freeAbove).toLocaleString('en-IN')} via ${freeRule.name}`;
    }
  }

  return {
    node: {
      ...node,
      props: nextProps,
    },
    hiddenByFallback,
  };
}
