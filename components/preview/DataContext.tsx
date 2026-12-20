'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  DataSourceMode,
  fetchStorefrontData,
  setSnapshotData,
  sampleSettings,
  StorefrontDataContext,
} from '@/lib/data/binding';
import { isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { useBuilderStore } from '@/stores/builder-store';
import { useSupabaseRealtimeSync } from '@/hooks/useSupabaseRealtimeSync';
import { getGalleryThemeEntry, getGalleryThemeSampleProducts } from '@/lib/theme/themes-gallery';

function resolveClientStoreId(explicitStoreId?: string): string | undefined {
  if (explicitStoreId && explicitStoreId.trim()) {
    return normalizeTenantStoreId(explicitStoreId);
  }
  if (typeof window === 'undefined') return undefined;
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('storeId') || params.get('store');
    if (q && q.trim()) return normalizeTenantStoreId(q);
    const match = window.location.pathname.match(/^\/(?:store|published)\/([^/?#]+)/);
    if (match?.[1]) return normalizeTenantStoreId(match[1]);
    const raw = localStorage.getItem('sellerhub_current_store');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.slug || parsed?.id) return normalizeTenantStoreId(parsed.slug || parsed.id);
    }
  } catch {}
  return undefined;
}

export interface DataContextValue {
  products: any[];
  collections?: any[];
  inventory: any[];
  orders: any[];
  logistics: any[];
  settings: any;
  store: any;
  isLoading: boolean;
  mode: DataSourceMode;
  setMode: (mode: DataSourceMode) => Promise<void>;
  refetch: () => Promise<void>;
  saveSnapshot: () => void;
  mutateContext: (updates: Partial<DataContextValue>) => void;
  lastRefreshedAt?: string;
  selectedProductId: string | null;
  setSelectedProductId: (id: string | null) => void;
}

const defaultLogistics = [
  {
    id: 'log_1',
    name: 'BlueDart Express Air',
    cost: 0,
    estimatedDays: '2-3 business days',
    freeAbove: 199900,
    active: true,
  },
  {
    id: 'log_2',
    name: 'Delhivery Surface Premium',
    cost: 12000,
    estimatedDays: '4-6 business days',
    active: true,
  },
];

const defaultProducts = [
  {
    id: 'prod_1',
    name: 'Handcrafted Brass Mayur Diya',
    slug: 'handcrafted-brass-mayur-diya',
    category: 'Handicrafts & Decor',
    price: 149900,
    comparePrice: 189900,
    currency: 'INR',
    featured: true,
    images: ['https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=600'],
  },
  {
    id: 'prod_2',
    name: 'Pure Banarasi Katan Silk Saree',
    slug: 'banarasi-katan-silk-saree',
    category: 'Apparel & Ethnic Fashion',
    price: 899900,
    comparePrice: 1199900,
    currency: 'INR',
    featured: true,
    images: ['https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=600'],
  },
  {
    id: 'prod_3',
    name: 'Kundan Polki Meenakari Choker Set',
    slug: 'kundan-polki-meenakari-choker',
    category: 'Fine Jewelry & Gems',
    price: 1549900,
    comparePrice: 1999900,
    currency: 'INR',
    featured: true,
    images: ['https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?q=80&w=600'],
  },
  {
    id: 'prod_4',
    name: 'Royal Heritage Sheesham Wood Jharokha',
    slug: 'sheesham-wood-jharokha-frame',
    category: 'Handicrafts & Decor',
    price: 449900,
    comparePrice: 549900,
    currency: 'INR',
    featured: false,
    images: ['https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=600'],
  },
];

const initialData: DataContextValue = {
  products: defaultProducts,
  inventory: [
    { id: 'inv_1', productId: 'prod_1', stockStatus: 'in_stock', stockQuantity: 24 },
    { id: 'inv_2', productId: 'prod_2', stockStatus: 'low_stock', stockQuantity: 3 },
  ],
  orders: [
    { id: 'ord_1001', customerName: 'Rajesh Varma', total: 299800, status: 'shipped', currency: 'INR' },
    { id: 'ord_1002', customerName: 'Sunita Mehra', total: 899900, status: 'confirmed', currency: 'INR' },
  ],
  logistics: defaultLogistics,
  settings: sampleSettings,
  store: { name: sampleSettings.storeName },
  isLoading: false,
  mode: 'live',
  setMode: async () => {},
  refetch: async () => {},
  saveSnapshot: () => {},
  mutateContext: () => {},
  selectedProductId: null,
  setSelectedProductId: () => {},
};

const DataContext = createContext<DataContextValue>(initialData);

export const DataContextProvider: React.FC<{
  children: React.ReactNode;
  initialMode?: DataSourceMode;
  storeId?: string;
  initialStoreProductId?: string | null;
}> = ({ children, initialMode = 'live', storeId, initialStoreProductId = null }) => {
  const builderStoreSlug = useBuilderStore((s) => s.blueprint?.store?.slug);
  // SSR-safe store identifier (never read window/localStorage during initial render)
  const ssrStoreId = storeId
    ? normalizeTenantStoreId(storeId)
    : builderStoreSlug
      ? normalizeTenantStoreId(builderStoreSlug)
      : '';
  const [mode, setModeState] = useState<DataSourceMode>(initialMode);
  const [data, setData] = useState<Omit<DataContextValue, 'setMode' | 'refetch' | 'saveSnapshot' | 'mutateContext'>>({
    products: initialMode === 'live' ? [] : defaultProducts,
    collections: [],
    inventory: initialMode === 'live' ? [] : [
      { id: 'inv_1', productId: 'prod_1', stockStatus: 'in_stock', stockQuantity: 24 },
      { id: 'inv_2', productId: 'prod_2', stockStatus: 'low_stock', stockQuantity: 3 },
    ],
    orders: initialMode === 'live' ? [] : [
      { id: 'ord_1001', customerName: 'Rajesh Varma', total: 299800, status: 'shipped', currency: 'INR' },
      { id: 'ord_1002', customerName: 'Sunita Mehra', total: 899900, status: 'confirmed', currency: 'INR' },
    ],
    logistics: initialMode === 'live' ? [] : defaultLogistics,
    settings:
      initialMode === 'live'
        ? {
            ...sampleSettings,
            storeId: ssrStoreId,
            storeName: ssrStoreId,
            logoUrl: '',
            email: '',
            phone: '',
            address: '',
          }
        : sampleSettings,
    store:
      initialMode === 'live'
        ? { name: ssrStoreId, logoUrl: undefined }
        : { name: sampleSettings.storeName, logoUrl: sampleSettings.logoUrl || undefined },
    isLoading: initialMode === 'live',
    mode: initialMode,
    lastRefreshedAt: '',
    selectedProductId: initialStoreProductId,
    setSelectedProductId: () => {},
  });

  const refetch = useCallback(async () => {
    setData((prev) => ({ ...prev, isLoading: true }));
    try {
      const targetStore = resolveClientStoreId(storeId) || ssrStoreId;
      const fetched = await fetchStorefrontData(mode, targetStore);
      setData((prev) => ({
        ...prev,
        ...fetched,
        isLoading: false,
        lastRefreshedAt: new Date().toISOString(),
      }));
    } catch {
      setData((prev) => ({ ...prev, isLoading: false }));
    }
  }, [mode, storeId, ssrStoreId]);

  useSupabaseRealtimeSync({
    storeId: ssrStoreId || undefined,
    enabled: Boolean(ssrStoreId),
    onCatalogChange: refetch,
    onSettingsChange: refetch,
    onBlueprintChange: refetch,
  });

  // Automatically hydrate live products and catalog on initial mount and when active store changes
  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      // If previewing a specific Builder showcase theme (?theme=...), serve curated sample store data immediately
      if (typeof window !== 'undefined') {
        try {
          const params = new URLSearchParams(window.location.search);
          const galleryThemeId = params.get('theme')?.trim();
          if (galleryThemeId) {
            const galleryEntry = getGalleryThemeEntry(galleryThemeId);
            if (galleryEntry && isMounted) {
              const sampleProducts = getGalleryThemeSampleProducts(galleryThemeId);
              const sampleCols = galleryEntry.sampleStore.carouselImages.map((imgUrl, idx) => ({
                id: `col_${galleryThemeId}_${idx + 1}`,
                title: galleryEntry.sampleStore.collectionTitles[idx] || `Collection ${idx + 1}`,
                description: galleryEntry.sampleStore.tagline,
                imageUrl: imgUrl,
                badge: galleryEntry.sampleStore.tagLabels[idx] || galleryEntry.sampleStore.badgeTag,
                productsCount: 8 + idx * 4,
                slug: `/shop?collection=${idx + 1}`,
              }));
              setData((prev) => ({
                ...prev,
                products: sampleProducts as any[],
                collections: sampleCols,
                inventory: sampleProducts.map((p) => ({
                  id: `inv_${p.id}`,
                  productId: p.id,
                  stockStatus: p.stockStatus,
                  stockQuantity: p.stockQuantity,
                })),
                logistics: defaultLogistics,
                settings: {
                  ...sampleSettings,
                  storeId: galleryEntry.sampleStore.slug,
                  storeName: galleryEntry.sampleStore.name,
                  logoUrl: '',
                },
                store: {
                  name: galleryEntry.sampleStore.name,
                  slug: galleryEntry.sampleStore.slug,
                  logoUrl: undefined,
                } as any,
                mode: 'sample',
                isLoading: false,
                lastRefreshedAt: new Date().toISOString(),
              }));
              return;
            }
          }
        } catch {}
      }

      setData((prev) => ({ ...prev, isLoading: true }));
      try {
        const targetStore = resolveClientStoreId(storeId) || ssrStoreId;
        const fetched = await fetchStorefrontData(mode, targetStore);
        if (isMounted) {
          setData((prev) => ({
            ...prev,
            ...fetched,
            isLoading: false,
            lastRefreshedAt: new Date().toISOString(),
          }));
        }
      } catch {
        if (isMounted) {
          setData((prev) => ({ ...prev, isLoading: false }));
        }
      }
    };
    init();

    let channel: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel('sovereign_builder_sync');
        channel.onmessage = (event) => {
          const t = event?.data?.type;
          const eventStore = event?.data?.storeId;
          const currentTargetStore = resolveClientStoreId(storeId) || ssrStoreId;
          if (currentTargetStore && eventStore && !isTenantMatch(eventStore, currentTargetStore)) {
            return;
          }
          if (
            t === 'CATALOG_PRODUCTS_UPDATED' ||
            t === 'PRODUCTS_UPDATED' ||
            t === 'INVENTORY_UPDATED' ||
            t === 'MEDIA_LIBRARY_UPDATED' ||
            t === 'COLLECTIONS_UPDATED' ||
            t === 'POLICIES_UPDATED' ||
            t === 'STORE_SETTINGS_UPDATED' ||
            t === 'STORE_BRANDING_UPDATED' ||
            t === 'SETTINGS_UPDATED' ||
            t === 'STORE_PUBLISHED' ||
            t === 'THEME_UPDATED'
          ) {
            init();
          }
        };
      }
    } catch {}

    const onStorage = (ev: StorageEvent) => {
      if (
        ev.key === 'sovereign_catalog_sync_ts' ||
        ev.key === 'sovereign_policies_sync_ts' ||
        ev.key === 'sovereign_settings_sync_ts'
      ) {
        init();
      }
    };
    const onFocus = () => init();
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);

    return () => {
      isMounted = false;
      try {
        channel?.close();
      } catch {}
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
    };
  }, [mode, storeId, ssrStoreId]);

  const setMode = useCallback(async (newMode: DataSourceMode) => {
    setModeState(newMode);
    setData((prev) => ({ ...prev, mode: newMode, isLoading: true }));
    try {
      const fetched = await fetchStorefrontData(newMode, resolveClientStoreId(storeId));
      setData((prev) => ({
        ...prev,
        ...fetched,
        isLoading: false,
        lastRefreshedAt: new Date().toISOString(),
      }));
    } catch {
      setData((prev) => ({ ...prev, isLoading: false }));
    }
  }, []);

  const saveSnapshot = useCallback(() => {
    setSnapshotData({
      products: data.products,
      collections: data.collections,
      inventory: data.inventory,
      orders: data.orders,
      logistics: data.logistics,
      settings: data.settings,
      store: data.store,
      mode: 'snapshot',
      isLoading: false,
    });
  }, [data]);

  const mutateContext = useCallback((updates: Partial<DataContextValue>) => {
    setData((prev) => ({
      ...prev,
      ...updates,
      lastRefreshedAt: new Date().toISOString(),
    }));
  }, []);

  const setSelectedProductId = useCallback((id: string | null) => {
    setData((prev) => ({ ...prev, selectedProductId: id }));
  }, []);

  const value: DataContextValue = {
    ...data,
    setMode,
    refetch,
    saveSnapshot,
    mutateContext,
    selectedProductId: data.selectedProductId,
    setSelectedProductId,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export function usePreviewData(): DataContextValue {
  return useContext(DataContext);
}
