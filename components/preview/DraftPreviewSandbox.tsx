'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useBuilderStore } from '@/stores/builder-store';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { PageRenderer } from '@/components/preview/PageRenderer';
import { ViewportSwitcher, ViewportMode } from '@/components/preview/Viewports';
import { DataContextProvider, usePreviewData } from '@/components/preview/DataContext';
import { PageModel, StoreBlueprint } from '@/lib/schemas/blueprint';
import { isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { BuyerAuthModal } from '@/components/editor/BuyerAuthModal';
import { PreviewCartDrawer } from '@/components/preview/PreviewCartDrawer';
import { useBuyerAuthStore } from '@/stores/buyer-auth-store';
import { usePreviewCommerceStore, PreviewAccountTab } from '@/stores/preview-commerce-store';
import { buildGalleryThemePreviewBlueprint } from '@/lib/theme/themes-gallery';
import {
  buildBrandMonogramSvg,
  formatBrowserTabTitle,
  isGenericFaviconPlaceholder,
  isSampleArtisanLogoPlaceholder,
  resolveStoreAuthBrand,
  resolveStoreFaviconMimeType,
} from '@/lib/branding/store-branding';

function resolvePreviewStoreSlug(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const q = new URLSearchParams(window.location.search);
    const param = q.get('store') || q.get('storeId');
    if (param && param.trim()) return normalizeTenantStoreId(param);
    const cur = localStorage.getItem('sellerhub_current_store');
    if (cur) {
      const parsed = JSON.parse(cur);
      if (parsed?.slug || parsed?.id) return normalizeTenantStoreId(parsed.slug || parsed.id);
    }
  } catch { }
  return undefined;
}

function findMatchingPage(blueprint: StoreBlueprint, slugOrPath?: string): PageModel | undefined {
  if (!slugOrPath || slugOrPath === 'draft') return undefined;

  // Normalize slug (strip #hash, ?query, .html, leading /)
  const noHashOrQuery = slugOrPath.split('#')[0].split('?')[0];
  const clean = noHashOrQuery
    .split('/')
    .pop()!
    .replace(/\.html$/, '')
    .replace(/^\//, '')
    .toLowerCase()
    .trim();

  if (!clean || clean === 'index' || clean === 'home') {
    return (
      blueprint.pages.find((p) => p.path === '/' || p.id === 'page_home') ||
      blueprint.pages[0]
    );
  }

  // Exact ID match or exact path match
  const matched = blueprint.pages.find((p) => {
    const pPath = p.path.replace(/\.html$/, '').replace(/^\//, '').toLowerCase();
    const pId = p.id.toLowerCase();
    const pName = p.name.toLowerCase();

    return (
      pPath === clean ||
      pId === `page_${clean}` ||
      pId.includes(clean) ||
      pName === clean ||
      pPath.includes(clean)
    );
  });

  if (matched) return matched;

  // Resolve common sub-page aliases (e.g. `/story` -> `/about`, `/catalog` -> `/shop`, `/bag` -> `/cart`)
  const previewAliases: Record<string, string> = {
    story: 'about',
    'our-story': 'about',
    heritage: 'about',
    'brand-story': 'about',
    'about-us': 'about',
    atelier: 'about',
    catalog: 'shop',
    products: 'shop',
    collections: 'shop',
    collection: 'shop',
    bag: 'cart',
    'shopping-bag': 'cart',
    faqs: 'faq',
    'contact-us': 'contact',
    signin: 'login',
    signup: 'register',
    profile: 'account',
    orders: 'account',
  };
  const aliasTarget = previewAliases[clean];
  if (aliasTarget) {
    const aliasMatched = blueprint.pages.find((p) => {
      const pPath = p.path.replace(/\.html$/, '').replace(/^\//, '').toLowerCase();
      const pId = p.id.toLowerCase();
      return pPath === aliasTarget || pId === `page_${aliasTarget}`;
    });
    if (aliasMatched) return aliasMatched;
  }

  // If not found in blueprint, create high-fidelity fallback PageModel
  const headerLogo =
    blueprint.pages
      ?.flatMap((p) => p.sections || [])
      ?.find((s) => s.type === 'header' && s.props?.logoUrl)?.props?.logoUrl ||
    blueprint.store?.logoUrl ||
    '';
  return createClientFallbackPage(clean, blueprint.store.name, headerLogo as string);
}

function createClientFallbackPage(pageKey: string, storeName: string, logoUrl = ''): PageModel {
  const commonHeader = {
    id: `hdr_${pageKey}`,
    type: 'header',
    name: 'Navigation Header',
    props: {
      logoText: storeName,
      logoUrl,
      sticky: true,
      showUserAccount: true,
      menuLinks: [
        { label: 'Home', href: 'index.html' },
        { label: 'Shop', href: 'shop.html' },
        { label: 'Story', href: 'about.html' },
        { label: 'FAQ', href: 'faq.html' },
        { label: 'Contact', href: 'contact.html' },
      ],
    },
    styles: {
      backgroundColor: 'rgba(15, 23, 42, 0.95)',
      borderWidth: '1px',
      borderColor: '#1E293B',
      borderStyle: 'solid' as const,
      padding: '16px 24px',
    },
    children: [],
  };

  const commonFooter = {
    id: `ftr_${pageKey}`,
    type: 'footer',
    name: 'Storefront Footer',
    props: {
      storeName,
      copyrightText: `© ${new Date().getFullYear()} ${storeName}. All rights reserved.`,
    },
    styles: {},
    children: [],
  };

  if (pageKey === 'shop') {
    return {
      id: 'page_shop_fallback',
      name: 'Curated Shop',
      path: '/shop',
      title: `${storeName} - Curated Artifacts Collection`,
      seo: {
        title: `Curated Shop - ${storeName}`,
        description: 'Explore authentic GI-tagged brassware, textiles, and tribal decor direct from generational artisans.',
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_shop_hero',
          type: 'hero',
          name: 'Shop Collection Showcase',
          props: {
            title: 'Curated Artisan Masterworks',
            subtitle: 'Generational craftsmanship certified for Geographical Indication and authentic provenance.',
            buttonText: 'View All Pieces',
            buttonLink: '#products',
          },
          styles: {},
          children: [],
        },
        {
          id: 'sec_shop_products',
          type: 'product-grid',
          name: 'Masterworks Catalog Grid',
          props: {
            title: 'Available Artifacts',
            columns: 4,
            showFilters: true,
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  if (pageKey === 'cart') {
    return {
      id: 'page_cart_fallback',
      name: 'Shopping Bag',
      path: '/cart',
      title: `${storeName} - Your Shopping Bag`,
      seo: {
        title: `Shopping Bag - ${storeName}`,
        description: 'Review your handcrafted bag before checkout.',
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_cart_summary',
          type: 'cart-summary',
          name: 'Shopping Bag Line Items',
          props: {
            title: 'Your Selected Artifacts',
            emptyCartMessage: 'Your shopping bag is currently empty.',
            checkoutButtonText: 'Proceed to Secure Checkout',
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  if (pageKey === 'checkout') {
    return {
      id: 'page_checkout_fallback',
      name: 'Checkout',
      path: '/checkout',
      title: `${storeName} - Secure SellerHub Checkout`,
      seo: {
        title: `Encrypted Checkout - ${storeName}`,
        description: 'Secure, encrypted settlement with UPI, Cards, and Cash on Delivery.',
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_checkout_summary',
          type: 'checkout-summary',
          name: 'Order Summary & Settlement',
          props: {
            title: 'Review & Place Order',
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  if (pageKey === 'contact') {
    return {
      id: 'page_contact_fallback',
      name: 'Concierge & Inquiries',
      path: '/contact',
      title: `${storeName} - Customer Concierge`,
      seo: {
        title: `Contact Concierge - ${storeName}`,
        description: 'Connect with our artisan concierge for bespoke commissions and bulk orders.',
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_contact_form',
          type: 'contact-form',
          name: 'Concierge Inquiry Form',
          props: {
            title: 'Connect with Our Concierge',
            subtitle: 'Bespoke commissions, festive gifting, and interior styling consultations.',
            showPhone: true,
            submitLabel: 'Send Inquiry',
          },
          styles: {},
          children: [],
        },
        {
          id: 'sec_contact_map',
          type: 'store-map',
          name: 'Flagship Atelier & Map',
          props: {
            title: 'Visit Our Heritage Atelier & Foundry',
            subtitle: 'Experience generational craftsmanship firsthand at our royal showroom.',
            atelierName: `${storeName} Atelier`,
            address: '42 Hawa Mahal Road, Badi Chaupar, Jaipur, Rajasthan 302002',
            phone: '+91 98765 43210',
            email: 'concierge@artisancrafts.in',
            hours: 'Mon – Sat: 10:00 AM – 8:00 PM IST',
            directionsUrl: 'https://maps.google.com/?q=Hawa+Mahal+Jaipur',
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  if (pageKey === 'login' || pageKey === 'register' || pageKey === 'account' || pageKey === 'wishlist') {
    const isRegister = pageKey === 'register';
    const isLogin = pageKey === 'login';
    const isWishlist = pageKey === 'wishlist';
    const label = isRegister
      ? 'Create Customer Account'
      : isLogin
        ? 'Customer Sign In'
        : isWishlist
          ? 'Saved Wishlist'
          : 'My Account & Orders';
    return {
      id: `page_${pageKey}`,
      name: label,
      path: `/${pageKey}`,
      title: `${storeName} - ${label}`,
      seo: {
        title: `${label} - ${storeName}`,
        description: `Customer portal and saved preferences for ${storeName}.`,
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: `sec_${pageKey}_portal`,
          type: 'user-account',
          name: label,
          props: {
            title: label,
            allowAvatarUpload: true,
            showWallet: true,
            showAddresses: true,
            showOrders: true,
            ...(isLogin ? { initialAuthMode: 'signin' } : {}),
            ...(isRegister ? { initialAuthMode: 'register' } : {}),
            ...(isWishlist ? { initialTab: 'wishlist' } : {}),
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  // Generic fallback
  return {
    id: `page_${pageKey}_fallback`,
    name: pageKey.charAt(0).toUpperCase() + pageKey.slice(1),
    path: `/${pageKey}`,
    title: `${storeName} - ${pageKey.charAt(0).toUpperCase() + pageKey.slice(1)}`,
    seo: {
      title: `${pageKey.charAt(0).toUpperCase() + pageKey.slice(1)} - ${storeName}`,
      description: `Handcrafted collections from ${storeName}.`,
    },
    layout: 'default',
    sections: [
      commonHeader,
      {
        id: `sec_${pageKey}_hero`,
        type: 'hero',
        name: pageKey,
        props: {
          title: pageKey.charAt(0).toUpperCase() + pageKey.slice(1),
          subtitle: `Handcrafted artifacts from ${storeName}.`,
        },
        styles: {},
        children: [],
      },
      commonFooter,
    ],
  };
}

export interface DraftPreviewSandboxProps {
  initialPageSlug?: string;
}

function SandboxInner({ initialPageSlug }: DraftPreviewSandboxProps) {
  const store = useBuilderStore();
  const blueprint = store.blueprint || sampleStoreBlueprint;
  const previewData = usePreviewData();
  const buyerUser = useBuyerAuthStore((s) => s.user);
  const buyerToken = useBuyerAuthStore((s) => s.token);
  const toastMessage = usePreviewCommerceStore((s) => s.toastMessage);
  const selectedProductId = usePreviewCommerceStore((s) => s.selectedProductId);
  const isCartDrawerOpen = usePreviewCommerceStore((s) => s.isCartDrawerOpen);

  const [hasMounted, setHasMounted] = useState(false);
  const [isEmbeddedShowcase, setIsEmbeddedShowcase] = useState(false);
  useEffect(() => {
    setHasMounted(true);
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get('embed') === '1') {
        setIsEmbeddedShowcase(true);
      }
    } catch {}
  }, []);

  const [activeStoreId, setActiveStoreId] = useState<string>(() =>
    normalizeTenantStoreId(blueprint?.store?.slug)
  );

  // Resolve client query/localStorage store slug strictly post-mount to prevent SSR hydration mismatches
  useEffect(() => {
    const resolved = resolvePreviewStoreSlug();
    if (resolved && resolved !== activeStoreId) {
      setActiveStoreId(resolved);
    }
  }, [blueprint?.store?.slug]);

  // Initialize buyer session and tenant-scoped preview cart & wishlist
  useEffect(() => {
    useBuyerAuthStore.getState().initSession();
  }, []);

  useEffect(() => {
    usePreviewCommerceStore
      .getState()
      .initForStore(activeStoreId, buyerUser?.email, buyerToken || undefined);
  }, [activeStoreId, buyerUser?.email, buyerToken]);

  const [viewportMode, setViewportMode] = useState<ViewportMode>('desktop');
  const userSelectedViewportRef = React.useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncViewportFromWindow = () => {
      if (userSelectedViewportRef.current) return;
      const w = window.innerWidth;
      if (w < 640) setViewportMode('mobile');
      else if (w <= 1024) setViewportMode('tablet');
      else setViewportMode('desktop');
    };
    syncViewportFromWindow();
    window.addEventListener('resize', syncViewportFromWindow);
    return () => window.removeEventListener('resize', syncViewportFromWindow);
  }, []);

  const handleViewportChange = (mode: ViewportMode) => {
    userSelectedViewportRef.current = true;
    setViewportMode(mode);
  };

  // Determine initial page
  const initialMatched = findMatchingPage(blueprint, initialPageSlug);
  const [activePage, setActivePage] = useState<PageModel>(
    initialMatched ||
    blueprint.pages.find((p) => p.id === store.currentPageId) ||
    blueprint.pages[0]
  );
  const [currentPageId, setCurrentPageId] = useState<string>(activePage?.id || 'page_home');

  const currentPageIdRef = React.useRef(currentPageId);
  currentPageIdRef.current = currentPageId;
  const initialPageSlugRef = React.useRef(initialPageSlug);
  initialPageSlugRef.current = initialPageSlug;

  const applyDraftBlueprint = React.useCallback(
    (rawBlueprint: StoreBlueprint, preferredPageId?: string) => {
      store.resetBlueprint(rawBlueprint);
      const normalizedBp = useBuilderStore.getState().blueprint;
      const slug = initialPageSlugRef.current;
      const targetId = preferredPageId || currentPageIdRef.current;
      const matched =
        findMatchingPage(normalizedBp, slug) ||
        normalizedBp.pages?.find((p) => p.id === targetId) ||
        normalizedBp.pages?.[0];
      if (matched) {
        store.setCurrentPageId(matched.id);
        setCurrentPageId(matched.id);
        setActivePage(matched);
      }
    },
    [store]
  );

  // Hydrate from newest tenant-scoped localStorage draft (comparing timestamps) or API if uninitialized
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qParamsInitial = new URLSearchParams(window.location.search);
    const galleryThemeParam = qParamsInitial.get('theme')?.trim();
    if (galleryThemeParam) {
      const sampleNameParam = qParamsInitial.get('sampleName')?.trim() || undefined;
      const galleryBp = buildGalleryThemePreviewBlueprint(galleryThemeParam, sampleNameParam);
      setActiveStoreId(normalizeTenantStoreId(galleryBp.store.slug));
      applyDraftBlueprint(galleryBp, currentPageIdRef.current || 'page_home');
      return;
    }

    const activeSlug = resolvePreviewStoreSlug();

    const parseDraft = (raw: string | null) => {
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw);
        if (!parsed?.blueprint) return null;
        const draftStore = parsed.storeId || parsed.blueprint?.store?.slug;
        if (activeSlug && !isTenantMatch(draftStore, activeSlug)) {
          return null;
        }
        const ts =
          typeof parsed.timestamp === 'number'
            ? parsed.timestamp
            : parsed.lastEditedAt
              ? Date.parse(parsed.lastEditedAt) || 0
              : 0;
        const pageId = parsed.currentPageId || parsed.selectedPageId;
        return { blueprint: parsed.blueprint as StoreBlueprint, pageId, ts };
      } catch {
        return null;
      }
    };

    const scopedWorkingKey = activeSlug ? `sovereign_draft_working_blueprint_${activeSlug}` : null;
    const scopedSavedKey = activeSlug ? `sovereign_store_blueprint_${activeSlug}` : null;
    const allowUnscopedFallback = !activeSlug || isTenantMatch(activeSlug, 'artisancrafts');
    const working = parseDraft(
      scopedWorkingKey
        ? localStorage.getItem(scopedWorkingKey)
        : allowUnscopedFallback
          ? localStorage.getItem('sovereign_draft_working_blueprint')
          : null
    );
    const saved = parseDraft(
      scopedSavedKey
        ? localStorage.getItem(scopedSavedKey)
        : allowUnscopedFallback
          ? localStorage.getItem('sovereign_store_blueprint')
          : null
    );

    const newest =
      working && saved
        ? working.ts >= saved.ts
          ? working
          : saved
        : working || saved;

    if (newest) {
      applyDraftBlueprint(newest.blueprint, newest.pageId);
    } else if (activeSlug && !isTenantMatch(activeSlug, 'artisancrafts')) {
      const curBp = useBuilderStore.getState().blueprint || sampleStoreBlueprint;
      if (!isTenantMatch(curBp?.store?.slug, activeSlug)) {
        applyDraftBlueprint(
          {
            ...curBp,
            store: {
              ...curBp.store,
              id: activeSlug,
              slug: activeSlug,
              name: curBp.store?.name && curBp.store.name !== 'ArtisanCrafts by Priya' ? curBp.store.name : activeSlug,
              logoUrl: '',
              faviconUrl: '',
            },
          },
          currentPageIdRef.current
        );
      }
    }

    const qParams = new URLSearchParams(window.location.search);
    let storeSlugParam =
      qParams.get('store') ||
      qParams.get('storeId') ||
      undefined;
    if (!storeSlugParam) {
      try {
        const curStore = localStorage.getItem('sellerhub_current_store');
        if (curStore) {
          const parsedStore = JSON.parse(curStore);
          storeSlugParam = parsedStore.slug || parsedStore.id || undefined;
        }
      } catch { }
    }
    const targetLoadId = storeSlugParam ? normalizeTenantStoreId(storeSlugParam) : undefined;
    // Always check DB/Supabase in case another tab/session saved a newer version than localStorage
    fetch(`/api/store/load${targetLoadId ? `?storeId=${encodeURIComponent(targetLoadId)}` : ''}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (json) => {
        const env = json?.data;
        if (env?.blueprint) {
          const envStore = env.storeId || env.blueprint?.store?.slug;
          if (targetLoadId && !isTenantMatch(envStore, targetLoadId)) return;
          const serverTs = env.lastEditedAt ? Date.parse(env.lastEditedAt) || 0 : 0;
          const serverVer = Number(env.version ?? 1);
          if (!newest || (serverVer >= 1 && serverTs > newest.ts)) {
            applyDraftBlueprint(env.blueprint, env.selectedPageId || env.currentPageId);
          }
          return;
        }
        if (targetLoadId && !newest) {
          try {
            const ctxRes = await fetch(`/api/seller/${encodeURIComponent(targetLoadId)}/context`, { cache: 'no-store' });
            if (ctxRes.ok) {
              const ctxJson = await ctxRes.json();
              const sObj = ctxJson?.store;
              if (sObj) {
                const curBp = useBuilderStore.getState().blueprint || sampleStoreBlueprint;
                applyDraftBlueprint(
                  {
                    ...curBp,
                    store: {
                      ...curBp.store,
                      id: sObj.id || targetLoadId,
                      slug: normalizeTenantStoreId(sObj.slug || targetLoadId, targetLoadId),
                      name: sObj.name || targetLoadId,
                      logoUrl: sObj.logoUrl || '',
                      faviconUrl: sObj.faviconUrl || sObj.logoUrl || '',
                    },
                  },
                  currentPageIdRef.current
                );
              }
            }
          } catch {}
        }
      })
      .catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-time synchronization: listen for live canvas edits via BroadcastChannel and storage events
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('sovereign_builder_sync');
      channel.onmessage = (event) => {
        if (event.data?.type === 'DRAFT_UPDATED' && event.data.blueprint) {
          const activeSlug = resolvePreviewStoreSlug();
          const msgStore = event.data?.storeId || event.data?.blueprint?.store?.slug;
          if (activeSlug && !isTenantMatch(msgStore, activeSlug)) return;
          applyDraftBlueprint(
            event.data.blueprint,
            currentPageIdRef.current !== 'page_home' ? currentPageIdRef.current : event.data.currentPageId
          );
        } else if (event.data?.type === 'STORE_BRANDING_UPDATED' || event.data?.type === 'SETTINGS_UPDATED') {
          const activeSlug = resolvePreviewStoreSlug();
          const msgStore = event.data?.storeId || event.data?.storeSlug;
          if (activeSlug && msgStore && !isTenantMatch(msgStore, activeSlug)) return;
          const curBp = useBuilderStore.getState().blueprint;
          if (curBp?.store) {
            applyDraftBlueprint(
              {
                ...curBp,
                store: {
                  ...curBp.store,
                  ...(event.data.storeName ? { name: event.data.storeName } : {}),
                  ...(event.data.logoUrl !== undefined ? { logoUrl: event.data.logoUrl } : {}),
                  ...(event.data.faviconUrl !== undefined ? { faviconUrl: event.data.faviconUrl } : {}),
                },
              },
              currentPageIdRef.current
            );
          }
        }
      };
    } catch { }

    const handleStorage = (e: StorageEvent) => {
      const key = e.key || '';
      if (
        (key.startsWith('sovereign_draft_working_blueprint') ||
          key.startsWith('sovereign_store_blueprint')) &&
        e.newValue
      ) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && parsed.blueprint) {
            const activeSlug = resolvePreviewStoreSlug();
            const parsedStore = parsed.storeId || parsed.blueprint?.store?.slug;
            if (activeSlug && !isTenantMatch(parsedStore, activeSlug)) return;
            applyDraftBlueprint(
              parsed.blueprint,
              currentPageIdRef.current !== 'page_home'
                ? currentPageIdRef.current
                : parsed.currentPageId || parsed.selectedPageId
            );
          }
        } catch { }
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      if (channel) channel.close();
      window.removeEventListener('storage', handleStorage);
    };
  }, [applyDraftBlueprint]);

  // Update active page when initialPageSlug changes, or keep navigated page updated on blueprint edits
  useEffect(() => {
    const matched =
      findMatchingPage(blueprint, initialPageSlug) ||
      blueprint.pages?.find((p) => p.id === currentPageId) ||
      blueprint.pages?.[0];
    if (matched) {
      setActivePage(matched);
      setCurrentPageId(matched.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPageSlug]);

  useEffect(() => {
    const cur =
      blueprint.pages?.find((p) => p.id === currentPageIdRef.current) ||
      findMatchingPage(blueprint, initialPageSlugRef.current) ||
      blueprint.pages?.[0];
    if (cur) {
      setActivePage(cur);
      if (cur.id !== currentPageId) setCurrentPageId(cur.id);
    }
  }, [blueprint, currentPageId]);

  // Synchronize preview browser tab title, meta description, and favicon/store logo in real time
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const storeSlug = normalizeTenantStoreId(
      blueprint?.store?.slug || previewData?.store?.slug || activeStoreId
    );
    const storeName =
      String(blueprint?.store?.name || previewData?.store?.name || previewData?.settings?.storeName || storeSlug).trim();
    const tabTitle = formatBrowserTabTitle({
      pageTitle: activePage?.title,
      seoTitle: activePage?.seo?.title,
      storeName,
      storeSlug,
      pageName: activePage?.name,
      pagePath: activePage?.path,
      category: blueprint?.store?.category,
    });
    document.title = tabTitle;

    const rawLogo = blueprint?.store?.logoUrl || previewData?.settings?.logoUrl || previewData?.store?.logoUrl || '';
    const safeLogo = !isSampleArtisanLogoPlaceholder(rawLogo, storeSlug) ? rawLogo : '';
    const rawFav = blueprint?.store?.faviconUrl || previewData?.settings?.faviconUrl || '';
    const explicitIcon = !isGenericFaviconPlaceholder(rawFav) ? rawFav : safeLogo;

    const href = explicitIcon
      ? explicitIcon
      : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
          buildBrandMonogramSvg({
            storeName,
            storeSlug,
            primaryColor: blueprint?.theme?.colors?.primary,
            backgroundColor: blueprint?.theme?.colors?.background,
          })
        )}`;
    const mime = explicitIcon ? resolveStoreFaviconMimeType(explicitIcon) : 'image/svg+xml';

    document.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]').forEach((el) => {
      el.remove();
    });
    ['icon', 'shortcut icon', 'apple-touch-icon'].forEach((rel) => {
      const link = document.createElement('link');
      link.rel = rel;
      if (rel === 'icon') {
        link.type = mime;
        link.setAttribute('sizes', 'any');
      }
      link.href = href;
      document.head.appendChild(link);
    });
  }, [blueprint?.store?.name, blueprint?.store?.slug, blueprint?.store?.logoUrl, blueprint?.store?.faviconUrl, blueprint?.store?.category, blueprint?.theme?.colors?.primary, blueprint?.theme?.colors?.background, activePage?.id, activePage?.title, activePage?.seo?.title, activePage?.name, activePage?.path, previewData?.store?.name, previewData?.store?.logoUrl, previewData?.settings?.storeName, previewData?.settings?.logoUrl, previewData?.settings?.faviconUrl, activeStoreId]);

  // Helper to navigate within preview while preserving ?store= and syncing URL/hash
  const navigatePreviewSlug = React.useCallback(
    (rawTarget: string) => {
      const [pathPart, hashPart] = rawTarget.split('#');
      const [cleanPath, queryPart] = pathPart.split('?');
      const cleanSlug = cleanPath.replace(/\.html$/, '').replace(/^\//, '').toLowerCase() || 'index';

      if (cleanSlug === 'account' && hashPart) {
        const validTabs: PreviewAccountTab[] = ['orders', 'wishlist', 'wallet', 'addresses', 'profile'];
        const normalizedTab = hashPart.toLowerCase() as PreviewAccountTab;
        if (validTabs.includes(normalizedTab)) {
          usePreviewCommerceStore.getState().setActiveAccountTab(normalizedTab);
        }
      }
      if (cleanSlug === 'product' && queryPart) {
        const q = new URLSearchParams(queryPart);
        const pid = q.get('id') || q.get('productId');
        if (pid) usePreviewCommerceStore.getState().setSelectedProductId(pid);
      }

      const matched = findMatchingPage(blueprint, cleanSlug);
      if (matched) {
        setActivePage(matched);
        setCurrentPageId(matched.id);
        store.setCurrentPageId(matched.id);
        if (typeof window !== 'undefined') {
          const curParams = new URLSearchParams(window.location.search);
          curParams.delete('collection');
          curParams.delete('category');
          if (queryPart) {
            new URLSearchParams(queryPart).forEach((v, k) => curParams.set(k, v));
          }
          const qs = curParams.toString() ? `?${curParams.toString()}` : '';
          const hashSuffix = hashPart ? `#${hashPart}` : '';
          window.history.pushState({}, '', `/preview/${cleanSlug}.html${qs}${hashSuffix}`);
          window.dispatchEvent(new CustomEvent('sovereign-preview-nav'));
        }
      }
    },
    [blueprint, store]
  );

  // Synchronize active page when currentPageId changes
  const handlePageSelect = (pageId: string) => {
    setCurrentPageId(pageId);
    store.setCurrentPageId(pageId);
    const target = blueprint.pages.find((p) => p.id === pageId);
    if (target) {
      setActivePage(target);
      // Update browser URL seamlessly without full refresh (preserving ?store=)
      const cleanSlug = target.path === '/' ? 'index.html' : `${target.path.replace(/^\//, '')}.html`;
      if (typeof window !== 'undefined') {
        const qs = window.location.search || '';
        window.history.pushState({}, '', `/preview/${cleanSlug}${qs}`);
      }
    }
  };

  // Intercept in-canvas clicks on relative links, auth triggers, wishlist, cart, and mobile menu toggle
  const handleCanvasClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;

    // 1. Mobile hamburger toggle inside canvas
    const menuBtn = target.closest('.mobile-menu-btn');
    if (menuBtn) {
      e.preventDefault();
      const navLinks = menuBtn.closest('header')?.querySelector('.sovereign-nav-links');
      if (navLinks) {
        navLinks.classList.toggle('mobile-open');
        const isOpen = navLinks.classList.contains('mobile-open');
        menuBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      }
      return;
    }

    // 2. Buyer Auth Modal triggers (Sign In / Register / Profile)
    const authTrigger = target.closest('[data-buyer-auth-trigger], #header-auth-btn');
    if (authTrigger) {
      e.preventDefault();
      const triggerMode = authTrigger.getAttribute('data-buyer-auth-trigger');
      const tab = triggerMode === 'register' ? 'register' : triggerMode === 'profile' ? 'profile' : undefined;
      useBuyerAuthStore.getState().openAuthModal(tab);
      return;
    }

    // 3. Cart Drawer trigger
    const cartBtn = target.closest('.cart-icon-btn');
    if (cartBtn) {
      e.preventDefault();
      usePreviewCommerceStore.getState().openCartDrawer();
      return;
    }

    // 4. Add-to-Cart & Instant Buy Now buttons on Product Grid, Cards & Product Detail
    const addToCartBtn = target.closest('.btn-add-to-cart, [data-add-to-cart="true"], #product-add-to-cart-btn, #product-buy-now-btn') as HTMLElement | null;
    if (addToCartBtn) {
      e.preventDefault();
      e.stopPropagation();
      const isBuyNow = addToCartBtn.id === 'product-buy-now-btn';
      const sourceBtn = isBuyNow
        ? (addToCartBtn.closest('section, article, div')?.querySelector('#product-add-to-cart-btn, .btn-add-to-cart') as HTMLElement | null) || addToCartBtn
        : addToCartBtn;
      const card = sourceBtn.closest('[data-product-id], article') as HTMLElement | null;
      const productId =
        sourceBtn.getAttribute('data-id') ||
        sourceBtn.getAttribute('data-product-id') ||
        card?.getAttribute('data-product-id') ||
        `prod_${Date.now()}`;
      const name =
        sourceBtn.getAttribute('data-name') ||
        sourceBtn.getAttribute('data-product-name') ||
        card?.getAttribute('data-product-name') ||
        card?.querySelector('h3, h4, h1')?.textContent?.trim() ||
        'Artisan Creation';
      const rawPrice = Number(
        sourceBtn.getAttribute('data-price') ||
        sourceBtn.getAttribute('data-product-price') ||
        card?.getAttribute('data-product-price') ||
        0
      );
      const image =
        sourceBtn.getAttribute('data-image') ||
        sourceBtn.getAttribute('data-product-image') ||
        card?.getAttribute('data-product-image') ||
        (card?.querySelector('img') as HTMLImageElement | null)?.src ||
        '';
      const category =
        sourceBtn.getAttribute('data-category') ||
        sourceBtn.getAttribute('data-product-category') ||
        card?.getAttribute('data-product-category') ||
        'Handcrafted';
      usePreviewCommerceStore.getState().addToCart({
        id: productId,
        productId,
        name,
        price: rawPrice > 0 ? rawPrice : 149900,
        image,
        category,
        quantity: 1,
      });
      if (isBuyNow) {
        navigatePreviewSlug('checkout.html');
      }
      return;
    }

    // 5. Wishlist heart toggle buttons on Product Grid & Cards
    const wishlistBtn = target.closest('.btn-product-wishlist') as HTMLElement | null;
    if (wishlistBtn) {
      e.preventDefault();
      e.stopPropagation();
      const productId = wishlistBtn.getAttribute('data-wishlist-id') || '';
      if (productId) {
        const title = wishlistBtn.getAttribute('data-wishlist-title') || 'Artisan Creation';
        const price = Number(wishlistBtn.getAttribute('data-wishlist-price') || 0);
        const basePrice = Number(wishlistBtn.getAttribute('data-wishlist-base-price') || Math.round(price / 100));
        const image = wishlistBtn.getAttribute('data-wishlist-image') || '';
        const category = wishlistBtn.getAttribute('data-wishlist-category') || 'Masterpiece';
        const authState = useBuyerAuthStore.getState();
        usePreviewCommerceStore.getState().toggleWishlist(
          { productId, title, price, basePrice, image, category },
          authState.user ? { email: authState.user.email, token: authState.token || undefined } : undefined
        );
      }
      return;
    }

    // 6. Relative page links (including account.html#wishlist, login.html, checkout.html, product.html?id=...)
    const anchor = target.closest('a');
    if (!anchor) return;

    const href = anchor.getAttribute('href');
    if (
      !href ||
      href.startsWith('http://') ||
      href.startsWith('https://') ||
      href.startsWith('#') ||
      href.startsWith('tel:') ||
      href.startsWith('mailto:')
    ) {
      return;
    }

    e.preventDefault();
    navigatePreviewSlug(href);
  };

  const viewportWidthClass =
    viewportMode === 'mobile'
      ? 'w-full max-w-[390px] min-h-[844px] my-4 sm:my-6 rounded-2xl sm:rounded-[36px] border-2 sm:border-[8px] border-slate-800 shadow-2xl overflow-hidden overflow-x-hidden'
      : viewportMode === 'tablet'
        ? 'w-full max-w-[768px] min-h-[1024px] my-4 sm:my-6 rounded-2xl border-2 sm:border-[4px] border-slate-800 shadow-2xl overflow-hidden overflow-x-hidden'
        : 'w-full max-w-[1280px] min-h-screen my-0 shadow-xl border-x border-slate-900 overflow-x-hidden';

  return (
    <div className="min-h-screen bg-[#060911] text-slate-100 flex flex-col font-sans overflow-x-hidden">
      {/* Top Banner (hidden when embedded as clean live canvas preview inside /themes showcase) */}
      {!isEmbeddedShowcase && (
        <div className="h-11 bg-gradient-to-r from-amber-500/10 via-amber-600/10 to-orange-500/10 border-b border-amber-500/30 px-4 sm:px-6 flex items-center justify-between text-xs z-40 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="font-semibold text-amber-300">Unpublished Draft Preview</span>
            <span className="hidden sm:inline text-slate-500">•</span>
            <span className="hidden sm:inline text-slate-300 font-mono text-[11px]">
              v{store.savedVersion || 1}
            </span>
            <span className="hidden sm:inline text-slate-500">•</span>
            <span className="hidden md:inline text-slate-400 text-[11px]">
              {activePage?.name || 'Storefront Canvas'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href={(() => {
                if (!hasMounted) return '/builder';
                const urlSlug = resolvePreviewStoreSlug();
                const bpSlug = blueprint?.store?.slug ? normalizeTenantStoreId(blueprint.store.slug) : '';
                const s = urlSlug && (urlSlug !== 'artisancrafts' || !bpSlug || isTenantMatch(bpSlug, urlSlug))
                  ? urlSlug
                  : (bpSlug || urlSlug);
                return s ? `/builder?store=${encodeURIComponent(s)}` : '/builder';
              })()}
              className="px-3 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-xs font-semibold transition"
            >
              ← Back to Visual Editor
            </Link>
          </div>
        </div>
      )}

      {/* Viewport & Page Switcher Bar */}
      {!isEmbeddedShowcase && (
        <ViewportSwitcher
          currentMode={viewportMode}
          onModeChange={handleViewportChange}
          pages={blueprint.pages.map((p) => ({ id: p.id, name: p.name, path: p.path }))}
          currentPageId={currentPageId}
          onPageChange={handlePageSelect}
        />
      )}

      {/* Main Canvas Viewport Area */}
      <main
        className="flex-1 overflow-y-auto overflow-x-hidden bg-[#090D16] flex flex-col items-center px-2 sm:px-4"
        onClick={handleCanvasClick}
      >
        <div
          data-preview-frame={viewportMode}
          style={{
            width: '100%',
            maxWidth:
              viewportMode === 'mobile'
                ? '390px'
                : viewportMode === 'tablet'
                  ? '768px'
                  : '1280px',
          }}
          className={`${viewportWidthClass} transition-all duration-300 bg-slate-950 flex flex-col`}
        >
          <div data-viewport={viewportMode} className="w-full min-h-full flex flex-col">
            {activePage ? (() => {
              const resolvedBrand = resolveStoreAuthBrand({
                blueprint,
                currentPageId,
                previewData,
                explicitStoreId: activeStoreId,
              });
              const effectiveLogo = resolvedBrand.logoUrl;
              const effectiveName = resolvedBrand.storeName || activeStoreId || '';
              return (
              <PageRenderer
                page={activePage}
                theme={blueprint.theme}
                dataContext={{
                  ...previewData,
                  settings: {
                    ...previewData.settings,
                    storeName: effectiveName || previewData.settings?.storeName,
                    logoUrl: effectiveLogo || '',
                  },
                  store: {
                    ...previewData.store,
                    id: blueprint?.store?.id || activeStoreId || previewData.store?.id,
                    slug: activeStoreId || blueprint?.store?.slug || previewData.store?.slug,
                    name: effectiveName,
                    logoUrl: effectiveLogo || '',
                  },
                  selectedProductId,
                  activeStoreId,
                  onNavigatePreview: navigatePreviewSlug,
                }}
                interactive={false}
                activeViewport={viewportMode}
              />
              );
            })() : (
              <div className="p-12 text-center text-slate-400">
                Page not found in blueprint.
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Live Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-[10002] px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs shadow-2xl animate-in fade-in slide-in-from-bottom-2">
          ✓ {toastMessage}
        </div>
      )}

      {/* Interactive Buyer Sign-In / Register / Profile Modal */}
      <BuyerAuthModal />

      {/* Interactive Slide-Over Shopping Bag Drawer */}
      <PreviewCartDrawer
        isOpen={isCartDrawerOpen}
        onCheckout={() => navigatePreviewSlug('checkout.html')}
        onViewCartPage={() => navigatePreviewSlug('cart.html')}
      />
    </div>
  );
}

export function DraftPreviewSandbox(props: DraftPreviewSandboxProps) {
  return (
    <DataContextProvider>
      <SandboxInner {...props} />
    </DataContextProvider>
  );
}
