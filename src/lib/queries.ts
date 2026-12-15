import { Database } from '../db/database.js';

export interface StoreSummary {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  isPopular: boolean;
  isTrending: boolean;
  category: string;
  categorySlug: string;
  categoryDisplayName: string;
  customDomain?: string;
  themeId?: string;
}

export interface ProductSummary {
  id: string;
  name: string;
  slug: string;
  price: number;
  regular_price?: number;
  sale_price?: number;
  thumbnail?: string;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  customer: { name: string; email: string; phone: string };
  storeId: string;
  orderStatus: string;
  createdAt: string;
  total: number;
}

export interface BuyerAccountSummary {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
}

/**
 * Retrieve a paginated, filtered list of stores.
 * Filters: name contains (case‑insensitive), isActive, isPopular, isTrending, categorySlug.
 */
export function getStores(
  db: Database,
  page = 1,
  limit = 50,
  filters?: { name?: string; isActive?: boolean; isPopular?: boolean; isTrending?: boolean; categorySlug?: string }
): {
  items: StoreSummary[];
  total: number;
  page: number;
  pages: number;
} {
  const all = db.stores.filter((s: any) => {
    if (filters?.name && !s.name.toLowerCase().includes(filters.name.toLowerCase())) return false;
    if (filters?.isActive !== undefined && s.isActive !== filters.isActive) return false;
    if (filters?.isPopular !== undefined && s.isPopular !== filters.isPopular) return false;
    if (filters?.isTrending !== undefined && s.isTrending !== filters.isTrending) return false;
    if (filters?.categorySlug && s.categorySlug !== filters.categorySlug) return false;
    return true;
  });

  const total = all.length;
  const pages = Math.ceil(total / limit);
  const start = (page - 1) * limit;
  const items = all.slice(start, start + limit).map((s: any) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    isActive: s.isActive !== false,
    isPopular: !!s.isPopular,
    isTrending: !!s.isTrending,
    category: s.category || '',
    categorySlug: s.categorySlug || '',
    categoryDisplayName: s.categoryDisplayName || '',
    customDomain: s.customDomain,
    themeId: s.themeId,
  }));

  return { items, total, page, pages };
}

/**
 * Find a single store by id or slug.
 */
export function getStoreByIdOrSlug(db: Database, idOrSlug: string): StoreSummary | null {
  const store = db.stores.find(
    (s: any) => s.id === idOrSlug || s.slug === idOrSlug
  );
  if (!store) return null;
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    isActive: store.isActive !== false,
    isPopular: !!store.isPopular,
    isTrending: !!store.isTrending,
    category: store.category || '',
    categorySlug: store.categorySlug || '',
    categoryDisplayName: store.categoryDisplayName || '',
    customDomain: store.customDomain,
    themeId: store.themeId,
  };
}

/**
 * Retrieve a paginated list of products for a given store, with optional category filter.
 */
export function getProducts(
  db: Database,
  page = 1,
  limit = 50,
  storeId?: string,
  categorySlug?: string
): {
  items: ProductSummary[];
  total: number;
  page: number;
  pages: number;
} {
  const all = db.products.filter(
    (p: any) => (!storeId || p.storeId === storeId) && (!categorySlug || p.categorySlug === categorySlug)
  );

  const total = all.length;
  const pages = Math.ceil(total / limit);
  const start = (page - 1) * limit;
  const items = all.slice(start, start + limit).map((p: any) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    price: p.price,
    regular_price: p.regular_price,
    sale_price: p.sale_price,
    thumbnail: p.thumbnail,
  }));

  return { items, total, page, pages };
}

/**
 * Retrieve a paginated list of orders for a given store, with optional status filter.
 */
export function getOrders(
  db: Database,
  page = 1,
  limit = 50,
  storeId?: string,
  status?: string
): {
  items: OrderSummary[];
  total: number;
  page: number;
  pages: number;
} {
  const all = db.orders.filter(
    (o: any) => (!storeId || o.storeId === storeId) && (!status || o.orderStatus === status)
  );

  const total = all.length;
  const pages = Math.ceil(total / limit);
  const start = (page - 1) * limit;
  const items = all.slice(start, start + limit).map((o: any) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    customer: {
      name: o.customer?.name || '',
      email: o.customer?.email || '',
      phone: o.customer?.phone || '',
    },
    storeId: o.storeId,
    orderStatus: o.orderStatus,
    createdAt: o.createdAt,
    total: o.total,
  }));

  return { items, total, page, pages };
}

/**
 * Retrieve a paginated list of buyer accounts.
 */
export function getBuyerAccounts(
  db: Database,
  page = 1,
  limit = 50,
  emailFilter?: string
): {
  items: BuyerAccountSummary[];
  total: number;
  page: number;
  pages: number;
} {
  const all = db.buyerAccounts.filter(
    (a: any) => (!emailFilter || a.email.toLowerCase().includes(emailFilter.toLowerCase()))
  );

  const total = all.length;
  const pages = Math.ceil(total / limit);
  const start = (page - 1) * limit;
  const items = all.slice(start, start + limit).map((a: any) => ({
    id: a.id,
    email: a.email,
    name: a.name,
    role: a.role,
    isActive: a.isActive,
  }));

  return { items, total, page, pages };
}

export {};