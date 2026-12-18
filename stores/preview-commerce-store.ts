import { create } from 'zustand';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export interface PreviewCartItem {
  id: string;
  productId: string;
  name: string;
  price: number; // paise
  basePrice?: number; // rupees
  image: string;
  category?: string;
  quantity: number;
  variant?: string;
}

export interface PreviewWishlistItem {
  productId: string;
  title: string;
  price: number; // paise
  basePrice: number; // rupees
  image: string;
  category?: string;
  createdAt?: string;
}

export type PreviewAccountTab = 'orders' | 'wishlist' | 'wallet' | 'addresses' | 'profile';

interface PreviewCommerceState {
  storeId: string;
  cart: PreviewCartItem[];
  wishlist: PreviewWishlistItem[];
  isCartDrawerOpen: boolean;
  activeAccountTab: PreviewAccountTab;
  selectedProductId: string | null;
  toastMessage: string | null;
  lastConfirmedOrder: any | null;

  initForStore: (storeId?: string, email?: string, token?: string) => void;
  setActiveAccountTab: (tab: PreviewAccountTab) => void;
  setSelectedProductId: (id: string | null) => void;
  setLastConfirmedOrder: (order: any | null) => void;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  showToast: (msg: string) => void;

  addToCart: (item: Omit<PreviewCartItem, 'quantity'> & { quantity?: number }) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;

  toggleWishlist: (
    item: PreviewWishlistItem,
    auth?: { email?: string; token?: string }
  ) => Promise<boolean>;
  syncWishlistFromServer: (storeId: string, email?: string, token?: string) => Promise<void>;
}

const cartKey = (storeId: string) => `sovereign_preview_cart_${normalizeTenantStoreId(storeId)}`;
const wishKey = (storeId: string) => `sovereign_preview_wishlist_${normalizeTenantStoreId(storeId)}`;

function persistList(key: string, items: any[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {}
}

function readList<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const usePreviewCommerceStore = create<PreviewCommerceState>((set, get) => ({
  storeId: normalizeTenantStoreId(),
  cart: [],
  wishlist: [],
  isCartDrawerOpen: false,
  activeAccountTab: 'orders',
  selectedProductId: null,
  toastMessage: null,
  lastConfirmedOrder: null,

  initForStore: (rawStoreId, email, token) => {
    const safeStore = normalizeTenantStoreId(rawStoreId);
    const cart = readList<PreviewCartItem>(cartKey(safeStore));
    const wishlist = readList<PreviewWishlistItem>(wishKey(safeStore));
    set({ storeId: safeStore, cart, wishlist });
    if (email || token) {
      get().syncWishlistFromServer(safeStore, email, token);
    }
  },

  setActiveAccountTab: (tab) => set({ activeAccountTab: tab }),
  setSelectedProductId: (id) => set({ selectedProductId: id }),
  setLastConfirmedOrder: (order) => set({ lastConfirmedOrder: order }),
  openCartDrawer: () => set({ isCartDrawerOpen: true }),
  closeCartDrawer: () => set({ isCartDrawerOpen: false }),

  showToast: (msg) => {
    set({ toastMessage: msg });
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ toastMessage: null }), 2600);
  },

  addToCart: (item) => {
    const { storeId, cart } = get();
    const productId = item.productId || item.id;
    const qty = Math.max(1, Number(item.quantity) || 1);
    const existingIdx = cart.findIndex((c) => c.productId === productId || c.id === productId);
    let nextCart: PreviewCartItem[];
    if (existingIdx >= 0) {
      nextCart = cart.map((c, idx) =>
        idx === existingIdx ? { ...c, quantity: c.quantity + qty } : c
      );
    } else {
      nextCart = [
        ...cart,
        {
          id: productId,
          productId,
          name: item.name || 'Artisan Creation',
          price: Number(item.price) || 0,
          basePrice: item.basePrice,
          image: item.image || '',
          category: item.category || 'Handcrafted',
          quantity: qty,
          variant: item.variant,
        },
      ];
    }
    persistList(cartKey(storeId), nextCart);
    set({ cart: nextCart, lastConfirmedOrder: null });
    get().showToast(`Added "${item.name || 'Item'}" to your bag`);
  },

  updateCartQuantity: (productId, quantity) => {
    const { storeId, cart } = get();
    const nextCart =
      quantity <= 0
        ? cart.filter((c) => c.productId !== productId && c.id !== productId)
        : cart.map((c) =>
            c.productId === productId || c.id === productId ? { ...c, quantity } : c
          );
    persistList(cartKey(storeId), nextCart);
    set({ cart: nextCart });
  },

  removeFromCart: (productId) => {
    const { storeId, cart } = get();
    const nextCart = cart.filter((c) => c.productId !== productId && c.id !== productId);
    persistList(cartKey(storeId), nextCart);
    set({ cart: nextCart });
  },

  clearCart: () => {
    const { storeId } = get();
    persistList(cartKey(storeId), []);
    set({ cart: [] });
  },

  toggleWishlist: async (item, auth) => {
    const { storeId, wishlist } = get();
    const exists = wishlist.some((w) => w.productId === item.productId);
    const next = exists
      ? wishlist.filter((w) => w.productId !== item.productId)
      : [{ ...item, createdAt: item.createdAt || new Date().toISOString() }, ...wishlist];

    persistList(wishKey(storeId), next);
    set({ wishlist: next });
    get().showToast(exists ? `Removed "${item.title}" from wishlist` : `Saved "${item.title}" to wishlist`);

    if (auth?.email || auth?.token) {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (auth.token) headers['Authorization'] = `Bearer ${auth.token}`;
        await fetch('/api/buyer/wishlist', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            storeId,
            email: auth.email,
            productId: item.productId,
            title: item.title,
            price: item.price,
            basePrice: item.basePrice,
            image: item.image,
            category: item.category,
            action: exists ? 'remove' : 'add',
          }),
        });
      } catch {}
    }

    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const ch = new BroadcastChannel('sovereign_builder_sync');
        ch.postMessage({ type: 'WISHLIST_UPDATED', storeId });
        ch.close();
      }
    } catch {}

    return !exists;
  },

  syncWishlistFromServer: async (rawStoreId, email, token) => {
    const safeStore = normalizeTenantStoreId(rawStoreId);
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const qs = new URLSearchParams({ storeId: safeStore });
      if (email) qs.set('email', email);
      const res = await fetch(`/api/buyer/wishlist?${qs.toString()}`, { headers });
      const json = await res.json();
      const wishList = Array.isArray(json.data)
        ? json.data
        : Array.isArray(json.data?.data)
          ? json.data.data
          : null;
      if (json.success && wishList && wishList.length > 0) {
        persistList(wishKey(safeStore), wishList);
        set({ wishlist: wishList });
      }
    } catch {}
  },
}));
