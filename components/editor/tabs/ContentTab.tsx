/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState } from 'react';
import { ComponentNode, StyleOverride } from '@/lib/schemas/blueprint';
import { getComponentDefinition } from '@/components/registry';
import { MediaUploadZone } from '../MediaUploadZone';
import { AnnouncementBarStudio } from './AnnouncementBarStudio';
import { SellerLocationStudio } from './SellerLocationStudio';
import { useBuilderStore } from '@/stores/builder-store';
import { useEditorStore } from '@/stores/editor-store';
import { StoreAssetType } from '@/lib/storage/supabase-storage';
import { isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { isArtisanTemplateCollection } from '@/lib/security/tenant-placeholders';
import { AccordionGroup, useExclusiveAccordion } from '../AccordionGroup';

interface ContentTabProps {
  node: ComponentNode;
  pageId: string;
  onUpdateProps: (props: Record<string, any>) => void;
  onUpdateStyles?: (styles: Partial<StyleOverride>) => void;
}

// Preset library of curated artisan images for quick 1-click picking
const IMAGE_PRESETS = [
  {
    label: 'Brass Urli & Diyas',
    url: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=800',
  },
  {
    label: 'Heritage Brassware',
    url: 'https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80',
  },
  {
    label: 'Banarasi Handloom Silk',
    url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=800',
  },
  {
    label: 'Kashmir Walnut Woodcraft',
    url: 'https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=800',
  },
  {
    label: 'Terracotta Pottery',
    url: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?q=80&w=800',
  },
  {
    label: 'Kundan Meenakari Jewelry',
    url: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?q=80&w=800',
  },
  {
    label: 'Royal Gold Necklace',
    url: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?q=80&w=800',
  },
  {
    label: 'Artisan Wall Decor',
    url: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?q=80&w=800',
  },
  {
    label: 'Handloom Weave Studio',
    url: 'https://images.unsplash.com/photo-1544717305-2782549b5136?q=80&w=800',
  },
];

// Presets for studio quick picks

// Product catalog options for product selector
const SAMPLE_PRODUCTS = [
  { id: 'prod_urli_01', name: 'Royal Peacock Brass Urli (14")' },
  { id: 'prod_diya_02', name: 'Handcrafted Brass Hanging Temple Diya' },
  { id: 'prod_saree_03', name: 'Pure Katan Banarasi Silk Saree' },
  { id: 'prod_box_04', name: 'Kashmir Walnut Carved Jewelry Box' },
  { id: 'prod_pottery_05', name: 'Bankura Terracotta Sacred Horse Figurine' },
  { id: 'prod_necklace_06', name: 'Kundan Meenakari Heritage Choker' },
];

// Collection categories
const SAMPLE_COLLECTIONS = [
  { id: 'brassware', name: 'Brassware & Idols' },
  { id: 'handloom', name: 'Handloom Textiles' },
  { id: 'woodcraft', name: 'Woodcraft & Carvings' },
  { id: 'terracotta', name: 'Clay & Terracotta' },
  { id: 'jewelry', name: 'Heritage Jewelry' },
];

// Presets for Product Category & Photo Showcase Studio
export const CATEGORY_PHOTO_PRESETS = [
  {
    name: 'Brass & Bell Metal',
    url: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=400',
    count: 18,
    link: 'shop.html?category=Brassware',
  },
  {
    name: 'Banarasi Handloom Silk',
    url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=400',
    count: 24,
    link: 'shop.html?category=Handloom',
  },
  {
    name: 'Royal Kundan Jewelry',
    url: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?q=80&w=400',
    count: 12,
    link: 'shop.html?category=Jewelry',
  },
  {
    name: 'Jaipur Blue Pottery',
    url: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?q=80&w=400',
    count: 16,
    link: 'shop.html?category=Ceramics',
  },
  {
    name: 'Kashmir Walnut Woodcraft',
    url: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?q=80&w=400',
    count: 9,
    link: 'shop.html?category=Woodcraft',
  },
  {
    name: 'Pashmina & Fine Wool',
    url: 'https://images.unsplash.com/photo-1544717305-2782549b5136?q=80&w=800',
    count: 14,
    link: 'shop.html?category=Apparel',
  },
  {
    name: 'Bankura Terracotta Crafts',
    url: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?q=80&w=400',
    count: 15,
    link: 'shop.html?category=Terracotta',
  },
  {
    name: 'Dhokra Tribal Metallurgy',
    url: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?q=80&w=400',
    count: 11,
    link: 'shop.html?category=Dhokra',
  },
];

// Presets for Video Product Showcase & Carousel Video Reels Studio
export const ARTISAN_VIDEO_PRESETS = [
  {
    title: 'Moradabad Master Brass Crucible',
    subtitle: 'Century-old lost-wax casting technique for handcrafted diya artifacts.',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=800',
    productName: 'Handcrafted Brass Mayur Diya',
    productPrice: 149900,
  },
  {
    title: 'Varanasi Master Handloom Weavers',
    subtitle: 'Pure gold and silver zari threads hand-woven on imperial wooden pit looms.',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=800',
    productName: 'Imperial Katan Silk Dupatta',
    productPrice: 799900,
  },
  {
    title: 'Jaipur Blue Pottery Glazing Wheel',
    subtitle: 'Egyptian quartz formula sculpted and cobalt hand-painted in Rajasthan.',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?q=80&w=800',
    productName: 'Jaipur Blue Pottery Vase',
    productPrice: 349900,
  },
];

export const ContentTab: React.FC<ContentTabProps> = ({
  node,
  pageId,
  onUpdateProps,
  onUpdateStyles,
}) => {
  const definition = getComponentDefinition(node.type);
  const props = node.props || {};
  const [openPresetField, setOpenPresetField] = useState<string | null>(null);
  const [collectionSyncMsg, setCollectionSyncMsg] = useState<string | null>(null);
  React.useEffect(() => {
    setOpenPresetField(null);
    setCollectionSyncMsg(null);
  }, [node.id]);
  const subscribedStoreMeta = useBuilderStore((state) => state.blueprint?.store);
  const subscribedPages = useBuilderStore((state) => state.blueprint?.pages || []);
  const isSSR = typeof window === 'undefined';
  const liveSnapshot = isSSR ? useBuilderStore.getState() : null;
  const storeMeta = isSSR ? liveSnapshot?.blueprint?.store : subscribedStoreMeta;
  const storeSlug = normalizeTenantStoreId(storeMeta?.slug || (storeMeta as any)?.id, 'artisancrafts');
  const storeName = storeMeta?.name || storeSlug;
  const isArtisanDemoStore = isTenantMatch('artisancrafts', storeSlug);
  const pages = (isSSR ? liveSnapshot?.blueprint?.pages : subscribedPages) || [];
  const openIconGalleryModal = useEditorStore((state) => state.openIconGalleryModal);
  const isHtmlBlock = node.type === 'bootstrap-element' || node.type === 'custom-html';

  const [storeCollections, setStoreCollections] = useState<any[]>([]);
  const [storeProducts, setStoreProducts] = useState<any[]>([]);
  const [storeMediaAssets, setStoreMediaAssets] = useState<Array<{ url: string; name: string; isVideo?: boolean }>>([]);

  const refreshStoreAssetsAndCollections = React.useCallback(async () => {
    if (typeof window === 'undefined' || !storeSlug) return;
    try {
      const [colRes, prodRes, mediaRes] = await Promise.allSettled([
        fetch(`/api/data/collections?storeId=${encodeURIComponent(storeSlug)}`),
        fetch(`/api/data/products?storeId=${encodeURIComponent(storeSlug)}`),
        fetch(`/api/store/${encodeURIComponent(storeSlug)}/media?scope=all`),
      ]);
      if (colRes.status === 'fulfilled' && colRes.value.ok) {
        const colJson = await colRes.value.json().catch(() => null);
        const list = Array.isArray(colJson?.collections)
          ? colJson.collections
          : Array.isArray(colJson?.data)
            ? colJson.data
            : [];
        setStoreCollections(list);
      }
      if (prodRes.status === 'fulfilled' && prodRes.value.ok) {
        const prodJson = await prodRes.value.json().catch(() => null);
        const list = Array.isArray(prodJson?.products)
          ? prodJson.products
          : Array.isArray(prodJson?.data)
            ? prodJson.data
            : [];
        setStoreProducts(list);
      }
      if (mediaRes.status === 'fulfilled' && mediaRes.value.ok) {
        const mediaJson = await mediaRes.value.json().catch(() => null);
        const list = Array.isArray(mediaJson?.data) ? mediaJson.data : [];
        setStoreMediaAssets(
          list
            .filter((m: any) => typeof m?.url === 'string' && m.url.trim())
            .map((m: any) => ({
              url: String(m.url).trim(),
              name: String(m.name || 'Store Asset').trim(),
              isVideo: Boolean(m.isVideo),
            }))
        );
      }
    } catch {}
  }, [storeSlug]);

  React.useEffect(() => {
    refreshStoreAssetsAndCollections();
    if (typeof window === 'undefined') return;
    const onStorageSync = (e: StorageEvent) => {
      if (
        e.key === 'sovereign_collection_sync_ts' ||
        e.key === 'sovereign_catalog_sync_ts' ||
        e.key === 'sovereign_media_sync' ||
        e.key === 'sovereign_media_sync_ts'
      ) {
        refreshStoreAssetsAndCollections();
      }
    };
    window.addEventListener('storage', onStorageSync);
    let ch: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        ch = new BroadcastChannel('sovereign_builder_sync');
        ch.onmessage = (ev) => {
          const t = ev?.data?.type;
          if (t === 'MEDIA_LIBRARY_UPDATED' || t === 'COLLECTIONS_UPDATED' || t === 'CATALOG_PRODUCTS_UPDATED') {
            refreshStoreAssetsAndCollections();
          }
        };
      }
    } catch {}
    return () => {
      window.removeEventListener('storage', onStorageSync);
      try { ch?.close(); } catch {}
    };
  }, [refreshStoreAssetsAndCollections]);

  const storeQuickImages = React.useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ label: string; url: string }> = [];
    const addImg = (url: unknown, label: string) => {
      const clean = typeof url === 'string' ? url.trim() : '';
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      out.push({ label: label || 'Store Image', url: clean });
    };
    for (const m of storeMediaAssets) {
      if (!m.isVideo) addImg(m.url, m.name);
    }
    for (const c of storeCollections) {
      addImg(c?.imageUrl || c?.image?.url, c?.title || 'Collection Image');
    }
    for (const p of storeProducts) {
      const firstImg =
        p?.coverImageUrl ||
        p?.imageUrl ||
        (Array.isArray(p?.images) ? p.images[0] : '');
      addImg(firstImg, p?.name || p?.title || 'Product Image');
    }
    return out;
  }, [storeMediaAssets, storeCollections, storeProducts]);

  const storeCategoryQuickPresets = React.useMemo(() => {
    const items: Array<{
      id?: string;
      name: string;
      url: string;
      count: number;
      link: string;
      description?: string;
      handle?: string;
      featured?: boolean;
      sortOrder?: string;
      collectionType?: string;
      seo?: any;
      metafields?: any[];
      productIds?: any[];
    }> = [];
    const seenTitles = new Set<string>();

    for (const c of storeCollections) {
      const title = String(c?.title || '').trim();
      if (!title || (!isArtisanDemoStore && isArtisanTemplateCollection(c))) continue;
      seenTitles.add(title.toLowerCase());
      items.push({
        id: c.id,
        name: title,
        handle: c.handle,
        url: String(c.imageUrl || c.image?.url || '').trim(),
        count: Number(c.productsCount ?? c.count ?? 0),
        link: `shop.html?collection=${encodeURIComponent(c.handle || c.id)}`,
        description: String(c.descriptionHtml || c.seo?.description || '').replace(/<[^>]*>/g, '').trim(),
        featured: Boolean(c.featured),
        sortOrder: c.sortOrder || 'BEST_SELLING',
        collectionType: c.collectionType || 'SMART',
        seo: c.seo || {},
        metafields: Array.isArray(c.metafields) ? c.metafields : [],
        productIds: Array.isArray(c.productIds) ? c.productIds : [],
      });
    }

    const prodCatMap = new Map<string, { title: string; count: number; url: string }>();
    for (const p of storeProducts) {
      const cat = String(p?.category || '').trim();
      if (!cat) continue;
      const key = cat.toLowerCase();
      if (seenTitles.has(key)) continue;
      const pImg = String(
        p?.coverImageUrl || p?.imageUrl || (Array.isArray(p?.images) ? p.images[0] : '') || ''
      ).trim();
      const ex = prodCatMap.get(key);
      if (ex) {
        ex.count += 1;
        if (!ex.url && pImg) ex.url = pImg;
      } else {
        prodCatMap.set(key, { title: cat, count: 1, url: pImg });
      }
    }
    for (const [, entry] of prodCatMap) {
      items.push({
        id: `cat_${entry.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`,
        name: entry.title,
        url: entry.url,
        count: entry.count,
        link: `shop.html?category=${encodeURIComponent(entry.title)}`,
        description: `Explore ${entry.count} ${entry.title} ${entry.count === 1 ? 'item' : 'items'} in ${storeName}.`,
      });
    }
    return items;
  }, [storeCollections, storeProducts, isArtisanDemoStore, storeName]);

  const allRoutes = React.useMemo(() => {
    const dynamicRoutes = pages.map((p) => ({
      label: `${p.name} (${p.path})`,
      value: p.path,
    }));
    const staticDefaults = [
      { label: 'Home (/)', value: '/' },
      { label: 'Shop / Catalog (/shop)', value: '/shop' },
      { label: 'About / Story (/about)', value: '/about' },
      { label: 'Concierge / Contact (/contact)', value: '/contact' },
      { label: 'FAQ (/faq)', value: '/faq' },
      { label: 'Privacy Policy (/privacy)', value: '/privacy' },
      { label: 'Transit Insurance (/transit-insurance)', value: '/transit-insurance' },
      { label: 'Terms of Service (/terms)', value: '/terms' },
    ];
    const combined = [...dynamicRoutes];
    for (const def of staticDefaults) {
      if (!combined.some((r) => r.value === def.value)) {
        combined.push(def);
      }
    }
    return combined;
  }, [pages]);

  const handlePropChange = (key: string, value: any) => {
    const liveProps =
      useBuilderStore.getState().findComponent(node.id, pageId)?.props || props;
    const nextProps: Record<string, any> = { [key]: value };

    if (key === 'title' && ('headline' in liveProps || node.type === 'hero' || node.type === 'image-with-text')) {
      nextProps.headline = value;
    } else if (key === 'headline' && ('title' in liveProps || node.type === 'hero' || node.type === 'image-with-text')) {
      nextProps.title = value;
    } else if (key === 'subtitle' && ('subheadline' in liveProps || node.type === 'hero')) {
      nextProps.subheadline = value;
    } else if (key === 'subheadline' && ('subtitle' in liveProps || node.type === 'hero')) {
      nextProps.subtitle = value;
    } else if (key === 'col1Heading' && node.type === 'footer') {
      nextProps.brandName = value;
    } else if (key === 'brandName' && node.type === 'footer') {
      nextProps.col1Heading = value;
    } else if (key === 'col1Subheading' && node.type === 'footer') {
      nextProps.tagline = value;
      nextProps.brandTagline = value;
    } else if (key === 'tagline' && node.type === 'footer') {
      nextProps.col1Subheading = value;
      nextProps.brandTagline = value;
    } else if (key === 'menuLinks' && node.type === 'footer') {
      nextProps.links = value;
    } else if (key === 'ctaText' && ('primaryCtaText' in liveProps || node.type === 'hero')) {
      nextProps.primaryCtaText = value;
    } else if (key === 'primaryCtaText' && ('ctaText' in liveProps || node.type === 'hero')) {
      nextProps.ctaText = value;
    } else if (key === 'ctaLink' && ('primaryCtaUrl' in liveProps || node.type === 'hero' || node.type === 'image-with-text')) {
      nextProps.primaryCtaUrl = value;
      nextProps.ctaUrl = value;
    } else if (key === 'primaryCtaUrl' && ('ctaLink' in liveProps || node.type === 'hero' || node.type === 'image-with-text')) {
      nextProps.ctaLink = value;
      nextProps.ctaUrl = value;
    } else if (key === 'rawHtml' || key === 'htmlMarkup') {
      nextProps.rawHtml = value;
      nextProps.htmlMarkup = value;
      nextProps.html = value;
    } else if (key === 'imageUrl' && ('backgroundUrl' in liveProps || node.type === 'hero' || node.type === 'image-with-text')) {
      nextProps.backgroundUrl = value;
      nextProps.bannerUrl = value;
      if (Array.isArray(liveProps.bannerImages) && liveProps.bannerImages.length > 0) {
        const updatedList = [...liveProps.bannerImages];
        const first = updatedList[0];
        updatedList[0] = typeof first === 'string' ? value : { ...first, url: value };
        nextProps.bannerImages = updatedList;
      }
    } else if (key === 'backgroundUrl' && ('imageUrl' in liveProps || node.type === 'hero' || node.type === 'image-with-text')) {
      nextProps.imageUrl = value;
      nextProps.bannerUrl = value;
    }
    onUpdateProps(nextProps);
  };

  const FOOTER_DEDICATED_KEYS = new Set([
    'logoUrl',
    'brandName',
    'col1Hidden', 'col1Heading', 'col1Subheading', 'tagline',
    'col2Hidden', 'col2Heading', 'col2Subheading',
    'col3Hidden', 'col3Heading', 'col3Subheading', 'contactEmail', 'contactPhone',
    'col4Hidden', 'col4Heading', 'col4Subheading', 'showNewsletter',
    'copyrightText', 'showLegalLinks', 'showSocialLinks',
  ]);
  const HTML_DEDICATED_KEYS = new Set([
    'htmlCode', 'html', 'htmlMarkup', 'rawHtml', 'customCss', 'customJs', 'bootstrapClasses',
  ]);
  const ANN_DEDICATED_KEYS = new Set([
    'displayMode', 'scrollMode', 'message', 'icon', 'imageUrl', 'showBadge', 'badgeText',
    'showCta', 'ctaText', 'linkUrl', 'ctaStyle', 'scrollSpeed', 'pauseOnHover', 'direction',
    'contentAlignment', 'barPlacement', 'barHeight', 'maxWidth', 'separatorStyle',
    'rotatorInterval', 'showArrows', 'closable',
  ]);

  // Get editable controls for props defined in registry, deduplicated against specialized panels
  const controls = (definition?.editableControls || []).filter((c) => {
    if (c.category === 'styles') return false;
    if (node.type === 'footer' && FOOTER_DEDICATED_KEYS.has(c.name)) return false;
    if (node.type === 'announcement-bar' && ANN_DEDICATED_KEYS.has(c.name)) return false;
    if (node.type === 'video-cards' && c.name === 'cards') return false;
    if (isHtmlBlock && HTML_DEDICATED_KEYS.has(c.name)) return false;
    return true;
  });

  const defaultContentControl =
    controls.find((c) => c.type === 'collections' || c.name === 'collections' || c.name === 'slides' || c.name === 'items') ||
    controls[0];
  const contentAccordion = useExclusiveAccordion(
    node.type === 'footer'
      ? 'footer_arch'
      : node.type === 'video-cards'
        ? 'video_cards_studio'
        : defaultContentControl
          ? `prop_${defaultContentControl.name}`
          : 'quick_tools'
  );
  const footerAccordion = useExclusiveAccordion('col1');

  return (
    <div className="space-y-3 text-xs">
      {/* Component Title Header */}
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <span className="font-bold text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Content & Messaging
        </span>
        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-500 dark:text-slate-400 font-mono text-[10px]">
          {node.type}
        </span>
      </div>

      {/* Design & Colors Quick Shortcut (Colors & Typography live exclusively in Design Tab) */}
      {!isHtmlBlock && (
        <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="material-symbols-outlined text-sm text-emerald-500 shrink-0" translate="no">palette</span>
            <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate">
              Colors, typography &amp; card shape
            </span>
          </div>
          <button
            type="button"
            onClick={() => useEditorStore.getState().setSidePanelTab('design')}
            className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-0.5 cursor-pointer shrink-0"
          >
            <span>Style in Design</span>
            <span className="material-symbols-outlined text-[10px]">arrow_forward</span>
          </button>
        </div>
      )}

      {/* Dedicated Footer Columns & Headings Architecture Manager */}
      {node.type === 'footer' && (
        <AccordionGroup
          id="footer_arch"
          title="Footer Column Architecture (4 Columns)"
          badge="Custom Headings & Hiding"
          icon="view_column"
          openKey={contentAccordion.openKey}
          onToggle={contentAccordion.toggle}
        >
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Customize column titles, subheadings, contact info, and toggle column visibility directly.
          </p>

          <div className="space-y-2 pt-1">
            {/* Column 1: Brand & Heritage */}
            <AccordionGroup
              id="col1"
              title="Column 1: Brand & Heritage Story"
              openKey={footerAccordion.openKey}
              onToggle={footerAccordion.toggle}
            >
              <div className="flex items-center justify-end">
                <label className="flex items-center gap-1.5 text-[10px] text-slate-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(props.col1Hidden)}
                    onChange={(e) => handlePropChange('col1Hidden', e.target.checked)}
                    className="accent-rose-500"
                  />
                  <span>Hide Column</span>
                </label>
              </div>
              {!props.col1Hidden && (
                <div className="space-y-2.5">
                  {/* Footer Logo Upload & Full Customization */}
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        Footer Logo &amp; Customization
                      </span>
                      {props.logoUrl && (
                        <button
                          type="button"
                          onClick={() => handlePropChange('logoUrl', '')}
                          className="text-[10px] text-rose-500 hover:underline cursor-pointer"
                        >
                          Remove Logo
                        </button>
                      )}
                    </div>
                    <MediaUploadZone
                      label="Footer Logo Image"
                      value={props.logoUrl || ''}
                      onChange={(url) => {
                        handlePropChange('logoUrl', url);
                        try {
                          const bState = useBuilderStore.getState();
                          const nextBp = bState.blueprint;
                          if (nextBp && url) {
                            const updatedPages = (nextBp.pages || []).map((p: any) => ({
                              ...p,
                              sections: (p.sections || []).map((sec: any) => {
                                if (sec.type === 'footer' || (sec.type === 'header' && !sec.props?.logoUrl)) {
                                  return { ...sec, props: { ...(sec.props || {}), logoUrl: url } };
                                }
                                return sec;
                              }),
                            }));
                            useBuilderStore.setState({
                              blueprint: {
                                ...nextBp,
                                store: { ...nextBp.store, logoUrl: url, faviconUrl: nextBp.store?.faviconUrl || url },
                                pages: updatedPages,
                              },
                              dirty: true,
                            });
                            if (typeof window !== 'undefined') {
                              try {
                                localStorage.setItem('sovereign_branding_sync_ts', String(Date.now()));
                              } catch {}
                            }
                            void fetch(`/api/seller/invoice-settings?storeId=${encodeURIComponent(storeSlug)}`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                action: 'save_config',
                                storeId: storeSlug,
                                logoUrl: url,
                                showLogoOnInvoice: true,
                                showStoreLogoOnLabel: true,
                              }),
                            }).catch(() => {});
                          }
                        } catch {}
                      }}
                      assetType="logos"
                      storeId={storeSlug}
                      accept="image/*"
                    />
                    {props.logoUrl && (
                      <button
                        type="button"
                        onClick={async () => {
                          const url = String(props.logoUrl || '').trim();
                          if (!url) return;
                          try {
                            const bState = useBuilderStore.getState();
                            const bp = bState.blueprint;
                            if (bp) {
                              const syncedPages = (bp.pages || []).map((p: any) => ({
                                ...p,
                                sections: (p.sections || []).map((sec: any) =>
                                  sec.type === 'header' || sec.type === 'footer'
                                    ? { ...sec, props: { ...(sec.props || {}), logoUrl: url } }
                                    : sec
                                ),
                              }));
                              const syncedBp = {
                                ...bp,
                                store: { ...bp.store, logoUrl: url, faviconUrl: url },
                                pages: syncedPages,
                              };
                              useBuilderStore.setState({ blueprint: syncedBp, dirty: true });
                              await Promise.allSettled([
                                fetch('/api/store/save', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ storeId: storeSlug, blueprint: syncedBp }),
                                }),
                                fetch(`/api/seller/invoice-settings?storeId=${encodeURIComponent(storeSlug)}`, {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    action: 'save_config',
                                    storeId: storeSlug,
                                    logoUrl: url,
                                    showLogoOnInvoice: true,
                                    showStoreLogoOnLabel: true,
                                  }),
                                }),
                              ]);
                              try {
                                localStorage.setItem('sovereign_branding_sync_ts', String(Date.now()));
                              } catch {}
                            }
                          } catch {}
                        }}
                        className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                        title="Sync this logo to Header, Side Menu Bar, Invoice, Shipping Label, Email & WhatsApp"
                      >
                        <span className="material-symbols-outlined text-xs notranslate" translate="no">sync</span>
                        <span>Sync to Header, Sidebar, Invoice, Label, Email &amp; WhatsApp</span>
                      </button>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">Logo Height (px)</label>
                        <input
                          type="number"
                          min={16}
                          max={160}
                          value={Number(props.footerLogoHeight) || 36}
                          onChange={(e) => handlePropChange('footerLogoHeight', Number(e.target.value) || 36)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-[11px] font-mono outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">Logo Width</label>
                        <input
                          type="text"
                          value={props.footerLogoWidth || 'auto'}
                          onChange={(e) => handlePropChange('footerLogoWidth', e.target.value)}
                          placeholder="auto or 120px"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-[11px] font-mono outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">Logo Fit</label>
                        <select
                          value={props.footerLogoFit || 'contain'}
                          onChange={(e) => handlePropChange('footerLogoFit', e.target.value)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-[11px] outline-none"
                        >
                          <option value="contain">Contain</option>
                          <option value="cover">Cover</option>
                          <option value="fill">Fill</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">Logo Shape</label>
                        <select
                          value={props.footerLogoShape || 'rounded'}
                          onChange={(e) => handlePropChange('footerLogoShape', e.target.value)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-[11px] outline-none"
                        >
                          <option value="rounded">Rounded</option>
                          <option value="square">Square</option>
                          <option value="circle">Circle</option>
                          <option value="pill">Pill</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">Logo Alignment</label>
                        <select
                          value={props.footerLogoAlign || 'left'}
                          onChange={(e) => handlePropChange('footerLogoAlign', e.target.value)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-[11px] outline-none"
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">Logo Link</label>
                        <input
                          type="text"
                          value={props.footerLogoLink || 'index.html'}
                          onChange={(e) => handlePropChange('footerLogoLink', e.target.value)}
                          placeholder="index.html"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-[11px] font-mono outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">Logo BG Fill</label>
                        <div className="flex items-center gap-1">
                          <input
                            type="color"
                            value={String(props.footerLogoBg || '').startsWith('#') ? props.footerLogoBg : '#ffffff'}
                            onChange={(e) => handlePropChange('footerLogoBg', e.target.value)}
                            className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                          />
                          <input
                            type="text"
                            value={props.footerLogoBg || ''}
                            onChange={(e) => handlePropChange('footerLogoBg', e.target.value)}
                            placeholder="None"
                            className="flex-1 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 text-[10px] font-mono outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">Logo Border</label>
                        <div className="flex items-center gap-1">
                          <input
                            type="color"
                            value={String(props.footerLogoBorder || '').startsWith('#') ? props.footerLogoBorder : '#334155'}
                            onChange={(e) => handlePropChange('footerLogoBorder', e.target.value)}
                            className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                          />
                          <input
                            type="text"
                            value={props.footerLogoBorder || ''}
                            onChange={(e) => handlePropChange('footerLogoBorder', e.target.value)}
                            placeholder="None"
                            className="flex-1 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 text-[10px] font-mono outline-none"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <label className="flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={props.footerLogoShowText !== false}
                          onChange={(e) => handlePropChange('footerLogoShowText', e.target.checked)}
                          className="accent-emerald-500"
                        />
                        <span>Show Brand Text Next to Logo</span>
                      </label>
                      <div className="flex items-center gap-1 text-[10px]">
                        <span className="text-slate-400">Opacity</span>
                        <input
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={props.footerLogoOpacity !== undefined ? Number(props.footerLogoOpacity) : 1}
                          onChange={(e) => handlePropChange('footerLogoOpacity', parseFloat(e.target.value))}
                          className="w-16 accent-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Store / Brand Name</label>
                      <input
                        type="text"
                        value={props.col1Heading && String(props.col1Heading).trim() !== '' ? props.col1Heading : (props.brandName ?? '')}
                        onChange={(e) => handlePropChange('col1Heading', e.target.value)}
                        placeholder="e.g. SellerHub Atelier"
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Tagline / Mission</label>
                      <input
                        type="text"
                        value={props.col1Subheading ?? props.tagline ?? ''}
                        onChange={(e) => handlePropChange('col1Subheading', e.target.value)}
                        placeholder="e.g. Generational craft direct from artisans"
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </AccordionGroup>

            {/* Column 2: Navigation & Catalog */}
            <AccordionGroup
              id="col2"
              title="Column 2: Navigation & Catalog Links"
              openKey={footerAccordion.openKey}
              onToggle={footerAccordion.toggle}
            >
              <div className="flex items-center justify-end">
                <label className="flex items-center gap-1.5 text-[10px] text-slate-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(props.col2Hidden)}
                    onChange={(e) => handlePropChange('col2Hidden', e.target.checked)}
                    className="accent-rose-500"
                  />
                  <span>Hide Column</span>
                </label>
              </div>
              {!props.col2Hidden && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Column Heading</label>
                    <input
                      type="text"
                      value={props.col2Heading ?? 'Explore'}
                      onChange={(e) => handlePropChange('col2Heading', e.target.value)}
                      placeholder="e.g. Explore"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Subheading / Note</label>
                    <input
                      type="text"
                      value={props.col2Subheading || ''}
                      onChange={(e) => handlePropChange('col2Subheading', e.target.value)}
                      placeholder="e.g. Curated Collections"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                </div>
              )}
            </AccordionGroup>

            {/* Column 3: Contact & Concierge */}
            <AccordionGroup
              id="col3"
              title="Column 3: Concierge & Customer Care"
              openKey={footerAccordion.openKey}
              onToggle={footerAccordion.toggle}
            >
              <div className="flex items-center justify-end">
                <label className="flex items-center gap-1.5 text-[10px] text-slate-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(props.col3Hidden)}
                    onChange={(e) => handlePropChange('col3Hidden', e.target.checked)}
                    className="accent-rose-500"
                  />
                  <span>Hide Column</span>
                </label>
              </div>
              {!props.col3Hidden && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Column Heading</label>
                      <input
                        type="text"
                        value={props.col3Heading ?? 'Atelier Concierge'}
                        onChange={(e) => handlePropChange('col3Heading', e.target.value)}
                        placeholder="e.g. Concierge Support"
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Subheading / Timings</label>
                      <input
                        type="text"
                        value={props.col3Subheading || ''}
                        onChange={(e) => handlePropChange('col3Subheading', e.target.value)}
                        placeholder="e.g. Mon - Sat 9:00 AM - 7:00 PM"
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Support Email</label>
                      <input
                        type="email"
                        value={props.contactEmail || ''}
                        onChange={(e) => handlePropChange('contactEmail', e.target.value)}
                        placeholder="concierge@store.com"
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Support Phone</label>
                      <input
                        type="text"
                        value={props.contactPhone || ''}
                        onChange={(e) => handlePropChange('contactPhone', e.target.value)}
                        placeholder="+91 80000 12345"
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </AccordionGroup>

            {/* Column 4: Newsletter & Updates */}
            <AccordionGroup
              id="col4"
              title="Column 4: Newsletter & Community"
              openKey={footerAccordion.openKey}
              onToggle={footerAccordion.toggle}
            >
              <div className="flex items-center justify-end">
                <label className="flex items-center gap-1.5 text-[10px] text-slate-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(props.col4Hidden)}
                    onChange={(e) => handlePropChange('col4Hidden', e.target.checked)}
                    className="accent-rose-500"
                  />
                  <span>Hide Column</span>
                </label>
              </div>
              {!props.col4Hidden && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Column Heading</label>
                      <input
                        type="text"
                        value={props.col4Heading ?? 'Stay Updated'}
                        onChange={(e) => handlePropChange('col4Heading', e.target.value)}
                        placeholder="e.g. Stay Updated"
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Subheading Description</label>
                      <input
                        type="text"
                        value={props.col4Subheading || ''}
                        onChange={(e) => handlePropChange('col4Subheading', e.target.value)}
                        placeholder="e.g. Subscribe for secret drops & artisan dispatch"
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={props.showNewsletter !== false}
                        onChange={(e) => handlePropChange('showNewsletter', e.target.checked)}
                        className="accent-emerald-500"
                      />
                      <span>Show Email Input Form</span>
                    </label>
                  </div>
                </div>
              )}
            </AccordionGroup>

            {/* Bottom Bar: Copyright & Policies */}
            <AccordionGroup
              id="col_bottom"
              title="Bottom Bar & Legal Credits"
              openKey={footerAccordion.openKey}
              onToggle={footerAccordion.toggle}
            >
              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">Copyright Notice Text</label>
                <input
                  type="text"
                  value={props.copyrightText || ''}
                  onChange={(e) => handlePropChange('copyrightText', e.target.value)}
                  placeholder="e.g. © 2026 SellerHub Storefront. All rights reserved."
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                />
              </div>
              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={props.showLegalLinks !== false}
                    onChange={(e) => handlePropChange('showLegalLinks', e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Show Legal Policy Links (Privacy, Terms, Transit)</span>
                </label>
                <label className="flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={props.showSocialLinks !== false}
                    onChange={(e) => handlePropChange('showSocialLinks', e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Show Social Icons</span>
                </label>
              </div>
            </AccordionGroup>
          </div>
        </AccordionGroup>
      )}

      {/* Dedicated Seller Location, Auto GPS & Reverse Geocode Studio */}
      {(node.type === 'contact-form' || node.type === 'map' || node.type === 'store-locator' || props.showMap !== undefined) && (
        <SellerLocationStudio node={node} storeSlug={storeSlug} onUpdateProps={onUpdateProps} />
      )}

      {/* Dedicated Multi-Element Announcement Bar Studio */}
      {node.type === 'announcement-bar' && (
        <AnnouncementBarStudio
          node={node}
          pageId={pageId}
          storeSlug={storeSlug}
          onUpdateProps={onUpdateProps}
          onUpdateStyles={onUpdateStyles}
        />
      )}

      {/* Dedicated Video Cards / Reels Manager */}
      {node.type === 'video-cards' && (
        <AccordionGroup
          id="video_cards_studio"
          title="Video Cards & Shoppable Reels Studio"
          badge={Array.isArray(props.cards) ? props.cards.length : 0}
          icon="smart_display"
          openKey={contentAccordion.openKey}
          onToggle={contentAccordion.toggle}
        >
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => {
                const currentCards = Array.isArray(props.cards) ? [...props.cards] : [];
                const fallbackPoster = isArtisanDemoStore
                  ? 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=600'
                  : (storeQuickImages[0]?.url || '');
                const fallbackProductImg = isArtisanDemoStore
                  ? 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=200'
                  : (storeQuickImages[0]?.url || '');
                currentCards.push({
                  id: `reel_${Date.now()}`,
                  title: isArtisanDemoStore ? 'New Product Showcase Reel' : `${storeName} Video Reel`,
                  subtitle: isArtisanDemoStore ? 'Live craft demo & quality review' : `Featured video showcase from ${storeName}`,
                  badge: 'New Reel',
                  videoUrl: isArtisanDemoStore ? 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4' : '',
                  posterUrl: fallbackPoster,
                  productName: storeProducts[0]?.name || storeProducts[0]?.title || (isArtisanDemoStore ? 'Handcrafted Urli' : `${storeName} Featured Item`),
                  productPrice: storeProducts[0]?.price || 249900,
                  productImage: fallbackProductImg,
                  ctaText: 'Shop Now',
                  ctaLink: 'shop.html',
                });
                handlePropChange('cards', currentCards);
              }}
              className="px-2 py-0.5 rounded bg-rose-500 text-slate-950 font-bold text-[10px] hover:bg-rose-400 transition cursor-pointer"
            >
              + Add Video Card
            </button>
          </div>

          <div className="space-y-3 pt-1">
            {(Array.isArray(props.cards) ? props.cards : []).map((card: any, cIdx: number) => (
              <div
                key={card.id || cIdx}
                className="p-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2 shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
                  <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                    Video Card #{cIdx + 1}: {card.title || 'Untitled Reel'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const updated = props.cards.filter((_: any, idx: number) => idx !== cIdx);
                      handlePropChange('cards', updated);
                    }}
                    className="p-1 text-rose-500 hover:text-rose-400 rounded hover:bg-rose-950/40 cursor-pointer"
                    title="Delete Video Card"
                  >
                    <span className="material-symbols-outlined text-xs">delete</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Video Title</label>
                    <input
                      type="text"
                      value={card.title || ''}
                      onChange={(e) => {
                        const next = [...props.cards];
                        next[cIdx] = { ...next[cIdx], title: e.target.value };
                        handlePropChange('cards', next);
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Badge / Tag</label>
                    <input
                      type="text"
                      value={card.badge || ''}
                      onChange={(e) => {
                        const next = [...props.cards];
                        next[cIdx] = { ...next[cIdx], badge: e.target.value };
                        handlePropChange('cards', next);
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                </div>

                <MediaUploadZone
                  label="Video File / URL (MP4 / WebM)"
                  value={card.videoUrl || ''}
                  onChange={(newUrl) => {
                    const next = [...props.cards];
                    next[cIdx] = { ...next[cIdx], videoUrl: newUrl };
                    handlePropChange('cards', next);
                  }}
                  assetType="videos"
                  storeId={storeSlug}
                  accept="video/mp4,video/webm,video/quicktime"
                />

                <MediaUploadZone
                  label="Poster Thumbnail"
                  value={card.posterUrl || ''}
                  onChange={(newUrl) => {
                    const next = [...props.cards];
                    next[cIdx] = { ...next[cIdx], posterUrl: newUrl };
                    handlePropChange('cards', next);
                  }}
                  assetType="banners"
                  storeId={storeSlug}
                  accept="image/*"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Subtitle / Description</label>
                    <input
                      type="text"
                      value={card.subtitle || ''}
                      onChange={(e) => {
                        const next = [...props.cards];
                        next[cIdx] = { ...next[cIdx], subtitle: e.target.value };
                        handlePropChange('cards', next);
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Attached Product Name</label>
                    <input
                      type="text"
                      value={card.productName || ''}
                      onChange={(e) => {
                        const next = [...props.cards];
                        next[cIdx] = { ...next[cIdx], productName: e.target.value };
                        handlePropChange('cards', next);
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Price (INR)</label>
                    <input
                      type="number"
                      value={card.productPrice ?? ''}
                      onChange={(e) => {
                        const next = [...props.cards];
                        next[cIdx] = { ...next[cIdx], productPrice: e.target.value === '' ? undefined : Number(e.target.value) };
                        handlePropChange('cards', next);
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">CTA Link</label>
                    <input
                      type="text"
                      value={card.ctaLink || ''}
                      onChange={(e) => {
                        const next = [...props.cards];
                        next[cIdx] = { ...next[cIdx], ctaLink: e.target.value };
                        handlePropChange('cards', next);
                      }}
                      placeholder="/shop"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </AccordionGroup>
      )}

      {isHtmlBlock && (
        <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-amber-500 text-xs flex items-center gap-1">
              <span className="material-symbols-outlined text-xs" translate="no">code_blocks</span>
              <span>{node.type === 'custom-html' ? 'Custom HTML Embed Studio' : 'Bootstrap Element Studio'}</span>
            </span>
            <button
              type="button"
              onClick={() => useEditorStore.getState().setSidePanelTab('code')}
              className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold text-[10px] hover:bg-amber-400 transition-colors cursor-pointer flex items-center gap-1"
            >
              <span>&lt;/&gt;</span>
              <span>Open Code Tab</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            Configure placement below or open HTML Studio for live markup, Bootstrap utility classes, scoped CSS, JS &amp; attributes.
          </p>
        </div>
      )}

      {controls.length === 0 ? (
        <div className="text-slate-500 dark:text-slate-400 p-4 border border-slate-200 dark:border-slate-800 rounded-lg text-center">
          No configurable content properties for this component type.
        </div>
      ) : (
        controls.map((ctrl) => {
          const renderControlBody = () => {
          const aliasVal =
            ctrl.name === 'title'
              ? props.headline
              : ctrl.name === 'subtitle'
                ? props.subheadline
                : ctrl.name === 'ctaText'
                  ? props.primaryCtaText
                  : ctrl.name === 'ctaLink'
                    ? props.primaryCtaUrl
                    : ctrl.name === 'imageUrl'
                      ? props.backgroundUrl
                      : undefined;
          const val =
            ctrl.name === 'imageUrl'
              ? (props.imageUrl || props.backgroundUrl || props.bannerUrl || ctrl.defaultValue || '')
              : props[ctrl.name] !== undefined && !(props[ctrl.name] === '' && aliasVal)
                ? props[ctrl.name]
                : aliasVal !== undefined
                  ? aliasVal
                  : ctrl.defaultValue ?? '';
          const isLinkField = ctrl.name.toLowerCase().includes('link') || ctrl.name.toLowerCase().includes('url');
          const isButtonField =
            (ctrl.name.toLowerCase().includes('cta') || ctrl.name.toLowerCase().includes('button') || (node.type === 'button' && ctrl.name === 'label')) &&
            !isLinkField;
          const isProductField = ctrl.name.toLowerCase().includes('product');
          const isCollectionField = ctrl.name.toLowerCase().includes('collection') || ctrl.name.toLowerCase().includes('category');
          const isHtmlField = ctrl.name.toLowerCase().includes('html') || node.type === 'custom-html' || node.type === 'bootstrap-element' || ctrl.name.toLowerCase().includes('css') || ctrl.name.toLowerCase().includes('js');
          const isRichTextField = ctrl.name.toLowerCase().includes('body') || ctrl.name.toLowerCase().includes('content') || ctrl.name.toLowerCase().includes('description');

          // 1a. Icon Picker (for Search Bar, Sign In, Cart, Wishlist, Feature Badges)
          if (
            ctrl.type === 'icon' ||
            (ctrl.type === 'text' &&
              (ctrl.name.toLowerCase().endsWith('icon') || ctrl.name.toLowerCase().includes('badgeicon')))
          ) {
            return (
              <div key={ctrl.name} className="space-y-1.5 border-b border-slate-200 dark:border-slate-800/60 pb-3">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block text-xs">
                    {ctrl.label}
                  </label>
                  <button
                    type="button"
                    onClick={() => openIconGalleryModal((picked) => handlePropChange(ctrl.name, picked), String(val))}
                    className="px-2 py-0.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-xs">category</span>
                    <span>Icon Gallery</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openIconGalleryModal((picked) => handlePropChange(ctrl.name, picked), String(val))}
                    className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 flex items-center justify-center text-lg shrink-0 cursor-pointer transition-colors shadow-xs"
                    title="Click to open Icon Gallery"
                  >
                    {/^[a-z0-9_]+$/i.test(String(val || '').trim()) ? (
                      <span className="material-symbols-outlined text-lg">{val}</span>
                    ) : (
                      val || '✦'
                    )}
                  </button>
                  <input
                    type="text"
                    value={val}
                    onChange={(e) => handlePropChange(ctrl.name, e.target.value)}
                    placeholder="Enter emoji or symbol..."
                    className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 rounded-lg px-3 py-2 text-slate-900 dark:text-slate-100 text-xs outline-none transition-colors"
                  />
                </div>
              </div>
            );
          }

          // 0a. Dedicated Video URL Upload + Presets Ribbon (must precede generic ctrl.type === 'text')
          if (ctrl.name === 'videoUrl') {
            return (
              <div key={ctrl.name} className="space-y-2 border-b border-slate-200 dark:border-slate-800/40 pb-3">
                {isArtisanDemoStore && (
                  <div className="space-y-1">
                    <span className="text-[10px] text-slate-400 block">Choose from Artisan Reel Presets:</span>
                    <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar">
                      {ARTISAN_VIDEO_PRESETS.map((vp, vIdx) => (
                        <button
                          key={vIdx}
                          type="button"
                          onClick={() => {
                            const patch: Record<string, any> = { videoUrl: vp.videoUrl };
                            if (props.posterUrl !== undefined) patch.posterUrl = vp.posterUrl;
                            if (props.title !== undefined) patch.title = vp.title;
                            if (props.subtitle !== undefined) patch.subtitle = vp.subtitle;
                            if (props.productName !== undefined) patch.productName = vp.productName;
                            if (props.productPrice !== undefined) patch.productPrice = vp.productPrice;
                            onUpdateProps(patch);
                          }}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[10px] text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 transition cursor-pointer inline-flex items-center gap-1"
                          title={`Load ${vp.title}`}
                        >
                          <span className="material-symbols-outlined text-[10px]">play_arrow</span>
                          <span>{vp.title.split(' ')[0]} {vp.title.split(' ')[1]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <MediaUploadZone
                  label={ctrl.label}
                  value={String(val || '')}
                  onChange={(newUrl) => handlePropChange(ctrl.name, newUrl)}
                  assetType="videos"
                  storeId={storeSlug}
                  accept="video/mp4,video/webm,video/quicktime"
                  helperText={ctrl.helper || 'Upload MP4/WebM or paste a CDN video URL'}
                />
              </div>
            );
          }

          // 0b. Icon Shape Visual Picker (must precede generic ctrl.type === 'select')
          if (ctrl.name === 'iconShape') {
            return (
              <div key={ctrl.name} className="space-y-1.5 border-b border-slate-200 dark:border-slate-800/40 pb-3">
                <label className="font-semibold text-slate-700 dark:text-slate-300 block text-xs">{ctrl.label}</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: 'Pill', value: 'pill', icon: 'pill' },
                    { label: 'Circle', value: 'circle', icon: 'circle' },
                    { label: 'Rounded', value: 'rounded', icon: 'crop_square' },
                    { label: 'Square', value: 'square', icon: 'square' },
                  ].map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => handlePropChange(ctrl.name, s.value)}
                      className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-xs transition cursor-pointer ${val === s.value
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                        }`}
                    >
                      <span className="material-symbols-outlined text-sm">{s.icon}</span>
                      <span className="text-[10px] mt-0.5">{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          }

          // 1. Text Input (with link / button label / badge / announcement helpers)
          if (ctrl.type === 'text') {
            return (
              <div key={ctrl.name} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block">{ctrl.label}</label>
                  {isButtonField && (
                    <span className="text-[10px] text-emerald-400 font-medium">Button Label</span>
                  )}
                  {ctrl.name.includes('badge') && (
                    <span className="text-[10px] text-purple-400 font-medium">Badge Text</span>
                  )}
                  {ctrl.name.includes('message') && (
                    <span className="text-[10px] text-amber-400 font-medium">Announcement</span>
                  )}
                </div>

                <input
                  type="text"
                  value={val}
                  onChange={(e) => handlePropChange(ctrl.name, e.target.value)}
                  placeholder={`Enter ${ctrl.label.toLowerCase()}...`}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 rounded-lg px-3 py-2 text-slate-900 dark:text-slate-100 outline-none transition-colors"
                />

                {/* Quick Link Selector if this is a URL/link field */}
                {isLinkField && (
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Link target:</span>
                    <select
                      value={allRoutes.some((r) => r.value === val) ? val : 'custom'}
                      onChange={(e) => {
                        if (e.target.value !== 'custom') {
                          handlePropChange(ctrl.name, e.target.value);
                        }
                      }}
                      className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded px-2 py-0.5 text-[11px] outline-none"
                    >
                      <option value="custom">Custom / Current URL</option>
                      {allRoutes.map((route) => (
                        <option key={route.value} value={route.value}>
                          {route.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Quick Collection / Category suggestions from active store */}
                {isCollectionField && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {(storeCollections.length > 0
                      ? storeCollections.map((c: any) => ({ id: c.handle || c.id, name: c.title }))
                      : (isArtisanDemoStore ? SAMPLE_COLLECTIONS : [])
                    ).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handlePropChange(ctrl.name, c.id)}
                        className={`px-2 py-0.5 rounded text-[11px] border transition-colors ${val === c.id
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-800 dark:text-emerald-300 font-semibold'
                            : 'bg-slate-100 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                          }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}

                {/* Quick Product suggestions from active store */}
                {isProductField && (storeProducts.length > 0 || isArtisanDemoStore) && (
                  <div className="mt-1">
                    <select
                      value={val}
                      onChange={(e) => handlePropChange(ctrl.name, e.target.value)}
                      className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Select a featured product...</option>
                      {(storeProducts.length > 0
                        ? storeProducts.map((p: any) => ({ id: p.id, name: p.name || p.title || p.id }))
                        : SAMPLE_PRODUCTS
                      ).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {ctrl.helper && <p className="text-[11px] text-slate-500">{ctrl.helper}</p>}
              </div>
            );
          }


          // 2. Textarea & Rich Text Optional
          if (ctrl.type === 'textarea') {
            return (
              <div key={ctrl.name} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block">{ctrl.label}</label>
                  {isRichTextField && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        title="Bold tag"
                        onClick={() => handlePropChange(ctrl.name, `${val} <strong>Bold Text</strong>`)}
                        className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-300 dark:hover:bg-slate-700 font-bold text-xs cursor-pointer"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        title="Italic tag"
                        onClick={() => handlePropChange(ctrl.name, `${val} <em>Italic Text</em>`)}
                        className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-300 dark:hover:bg-slate-700 italic text-xs cursor-pointer"
                      >
                        I
                      </button>
                    </div>
                  )}
                </div>

                <textarea
                  rows={4}
                  value={val}
                  onChange={(e) => handlePropChange(ctrl.name, e.target.value)}
                  placeholder={`Enter ${ctrl.label.toLowerCase()}...`}
                  className={`w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 rounded-lg p-2.5 text-slate-900 dark:text-slate-100 outline-none transition-colors resize-none ${isHtmlField ? 'font-mono text-[11px]' : ''
                    }`}
                />

                {isHtmlField && (
                  <p className="text-[10px] text-slate-500">
                    Custom HTML support: Safe inline tags, SVGs, and responsive structures.
                  </p>
                )}
              </div>
            );
          }


          // 3. Number Input
          if (ctrl.type === 'number') {
            return (
              <div key={ctrl.name} className="space-y-1.5">
                <label className="font-semibold text-slate-700 dark:text-slate-300 block">{ctrl.label}</label>
                <input
                  type="number"
                  value={val === undefined || val === null ? '' : val}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') {
                      handlePropChange(ctrl.name, '');
                    } else {
                      const num = parseFloat(raw);
                      if (!Number.isNaN(num)) handlePropChange(ctrl.name, num);
                    }
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 rounded-lg px-3 py-2 text-slate-900 dark:text-slate-100 outline-none transition-colors font-mono"
                />
              </div>
            );
          }


          // 4. Boolean Switch
          if (ctrl.type === 'boolean') {
            const rawBool =
              props[ctrl.name] !== undefined
                ? props[ctrl.name]
                : ctrl.defaultValue !== undefined
                  ? ctrl.defaultValue
                  : definition?.defaultProps?.[ctrl.name];
            const isChecked =
              rawBool !== undefined
                ? rawBool !== false && rawBool !== 'false' && Boolean(rawBool)
                : ctrl.name.startsWith('show') || ctrl.name === 'autoWorking' || ctrl.name === 'sticky';

            return (
              <label
                key={ctrl.name}
                className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/40 cursor-pointer select-none"
              >
                <span className="font-semibold text-slate-700 dark:text-slate-300">{ctrl.label}</span>
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) => handlePropChange(ctrl.name, e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                />
              </label>
            );
          }


          // 5. Select Dropdown (preserve numeric option types cleanly)
          if (ctrl.type === 'select' && ctrl.options) {
            return (
              <div key={ctrl.name} className="space-y-1.5">
                <label className="font-semibold text-slate-700 dark:text-slate-300 block">{ctrl.label}</label>
                <select
                  value={String(val)}
                  onChange={(e) => {
                    const matched = ctrl.options?.find((opt) => String(opt.value) === e.target.value);
                    handlePropChange(ctrl.name, matched ? matched.value : e.target.value);
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 rounded-lg px-3 py-2 text-slate-900 dark:text-slate-100 outline-none transition-colors cursor-pointer"
                >
                  {ctrl.options.map((opt) => (
                    <option key={String(opt.value)} value={String(opt.value)}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            );
          }

          // 5b. Color & Background Color Field with No Color Fill Option
          const isColorField =
            ctrl.type === 'color' ||
            ctrl.name.toLowerCase().includes('color') ||
            ctrl.name.toLowerCase().includes('background') ||
            ctrl.name.toLowerCase().includes('bgcolor');

          if (isColorField) {
            const isTransparent = val === 'transparent';
            const colorFallback = ctrl.defaultValue || '#10B981';
            return (
              <div key={ctrl.name} className="space-y-1.5 border-b border-slate-200 dark:border-slate-800/40 pb-3">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block">{ctrl.label}</label>
                  {isTransparent && (
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Transparent (No Fill)
                    </span>
                  )}
                </div>
                <div className="flex gap-2 items-center">
                  <div className="relative shrink-0">
                    <input
                      type="color"
                      value={typeof val === 'string' && val.startsWith('#') ? val : colorFallback}
                      onChange={(e) => handlePropChange(ctrl.name, e.target.value)}
                      className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
                    />
                    {isTransparent && (
                      <div
                        className="absolute inset-0 pointer-events-none rounded border border-emerald-500 flex items-center justify-center bg-slate-900/80 text-[10px]"
                        title="No color fill"
                      >
                        <span className="material-symbols-outlined text-xs text-rose-400">block</span>
                      </div>
                    )}
                  </div>
                  <input
                    type="text"
                    value={val || ''}
                    onChange={(e) => handlePropChange(ctrl.name, e.target.value)}
                    placeholder={`${colorFallback} or transparent`}
                    className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-emerald-500 rounded-lg px-3 py-1.5 font-mono text-[11px] text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handlePropChange(ctrl.name, isTransparent ? '' : 'transparent')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-all flex items-center gap-1 cursor-pointer ${isTransparent
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold'
                        : 'bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    title="No color fill (Transparent)"
                  >
                    <span className="material-symbols-outlined text-xs">block</span>
                    <span>No Color Fill (Transparent)</span>
                    {isTransparent && <span className="material-symbols-outlined text-xs">check</span>}
                  </button>
                  {val && (
                    <button
                      type="button"
                      onClick={() => handlePropChange(ctrl.name, '')}
                      className="text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            );
          }


          // 6. Image & Media Picker with Multi-Tenant Storage Upload & Preset Gallery
          const isMediaUrlField =
            (ctrl.type as string) !== 'banner-images' &&
            ctrl.name !== 'bannerImages' &&
            (ctrl.type === 'image' ||
              ((ctrl.name.toLowerCase().includes('url') || ctrl.name.toLowerCase().includes('image') || ctrl.name.toLowerCase().includes('video')) &&
                (ctrl.name.toLowerCase().includes('logo') ||
                  ctrl.name.toLowerCase().includes('banner') ||
                  ctrl.name.toLowerCase().includes('video') ||
                  ctrl.name.toLowerCase().includes('avatar') ||
                  ctrl.name.toLowerCase().includes('image'))));

          if (isMediaUrlField) {
            const assetType: StoreAssetType = ctrl.name.toLowerCase().includes('logo')
              ? 'logos'
              : ctrl.name.toLowerCase().includes('banner')
                ? 'banners'
                : ctrl.name.toLowerCase().includes('video')
                  ? 'videos'
                  : 'media';

            return (
              <div key={ctrl.name} className="space-y-2 border-b border-slate-200 dark:border-slate-800/60 pb-3">
                <MediaUploadZone
                  label={ctrl.label}
                  value={val}
                  onChange={(newUrl) => handlePropChange(ctrl.name, newUrl)}
                  assetType={assetType}
                  storeId={storeSlug}
                  accept={assetType === 'videos' ? 'video/mp4,video/webm' : 'image/*,video/mp4,video/webm'}
                  helperText={ctrl.helper}
                />

                {/* Quick 1-Click Store Media Gallery Toggle (for photos/banners) */}
                {assetType !== 'videos' && (() => {
                  const galleryPresets = isArtisanDemoStore ? IMAGE_PRESETS : storeQuickImages;
                  return (
                    <div>
                      <button
                        type="button"
                        onClick={() => setOpenPresetField(openPresetField === ctrl.name ? null : ctrl.name)}
                        className="text-[10px] text-emerald-400 hover:text-emerald-300 font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-xs">{openPresetField === ctrl.name ? 'expand_less' : 'palette'}</span>
                        <span>
                          {openPresetField === ctrl.name
                            ? 'Hide Library Presets'
                            : isArtisanDemoStore
                              ? `Pick from Curated Presets (${galleryPresets.length})`
                              : `Pick from ${storeName} Media (${galleryPresets.length})`}
                        </span>
                      </button>

                      {openPresetField === ctrl.name && (
                        <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-1.5 mt-1.5">
                          <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400 block uppercase tracking-wider">
                            {isArtisanDemoStore
                              ? `Curated Heritage Presets (${galleryPresets.length}):`
                              : `${storeName} Media Library (${galleryPresets.length}):`}
                          </span>
                          {galleryPresets.length === 0 ? (
                            <p className="text-[10px] text-slate-400 py-1">
                              Upload images in Store Library above to reuse them across {storeName}.
                            </p>
                          ) : (
                            <div className="grid grid-cols-3 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
                              {galleryPresets.map((preset) => (
                                <div
                                  key={`${preset.url}_${preset.label}`}
                                  onClick={() => handlePropChange(ctrl.name, preset.url)}
                                  className={`cursor-pointer rounded border overflow-hidden transition-all ${val === preset.url
                                      ? 'border-emerald-500 ring-1 ring-emerald-500'
                                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-600'
                                    }`}
                                >
                                  <img
src={preset.url}
                                    onError={(e) => { e.currentTarget.src = 'https://placehold.co/300x200?text=Image'; }}
                                    alt={preset.label}
                                    loading="lazy"
                                    className="w-full h-12 object-cover bg-slate-900"
                                  />
                                  <p className="text-[8px] p-0.5 truncate text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 text-center">
                                    {preset.label}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            );
          }


          // 6b. Multiple Banner Images Manager (Hero Slider)
          if ((ctrl.type as string) === 'banner-images' || ctrl.name === 'bannerImages') {
            const rawList: Array<{ url: string; label?: string }> = Array.isArray(val)
              ? val.map((item: any, idx: number) =>
                typeof item === 'string'
                  ? { url: item, label: `Banner ${idx + 1}` }
                  : { url: item?.url || '', label: item?.label || `Banner ${idx + 1}` }
              )
              : [];

            const syncBanners = (nextList: Array<{ url: string; label?: string }>) => {
              const firstUrl = nextList[0]?.url || '';
              onUpdateProps({
                ...props,
                bannerImages: nextList,
                imageUrl: firstUrl,
                backgroundUrl: firstUrl,
                bannerUrl: firstUrl,
              });
            };

            return (
              <div key={ctrl.name} className="space-y-2.5 border-b border-slate-200 dark:border-slate-800/60 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block text-xs">
                      {ctrl.label || 'Multiple Banner Images'} ({rawList.length})
                    </label>
                    {ctrl.helper && <p className="text-[10px] text-slate-500">{ctrl.helper}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      syncBanners([
                        ...rawList,
                        {
                          url: isArtisanDemoStore
                            ? IMAGE_PRESETS[rawList.length % IMAGE_PRESETS.length].url
                            : (storeQuickImages[rawList.length % Math.max(1, storeQuickImages.length)]?.url || ''),
                          label: `Banner ${rawList.length + 1}`,
                        },
                      ])
                    }
                    className="px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 font-bold text-[10px] border border-emerald-500/30 cursor-pointer shrink-0"
                  >
                    + Add Banner
                  </button>
                </div>

                {rawList.length > 0 && (
                  <div className="space-y-2">
                    {rawList.map((bItem, bIdx) => (
                      <div
                        key={bIdx}
                        className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300">
                            Banner {bIdx + 1} {bIdx === 0 ? '(Primary)' : ''}
                          </span>
                          <div className="flex items-center gap-1">
                            {bIdx > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...rawList];
                                  const [picked] = next.splice(bIdx, 1);
                                  next.unshift(picked);
                                  syncBanners(next);
                                }}
                                className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 text-[9px] font-semibold cursor-pointer"
                              >
                                Set Primary
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => syncBanners(rawList.filter((_, i) => i !== bIdx))}
                              className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 text-[9px] font-bold cursor-pointer"
                              title="Remove Banner"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                        <MediaUploadZone
                          label={`Banner ${bIdx + 1} Image`}
                          value={bItem.url}
                          onChange={(newUrl) => {
                            const next = [...rawList];
                            next[bIdx] = { ...next[bIdx], url: newUrl };
                            syncBanners(next);
                          }}
                          assetType="banners"
                          storeId={storeSlug}
                          accept="image/*"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          // 7. Navigation Links Manager (Header / Navigation Menu with Nested Dropdowns & Custom URLs)
          if (ctrl.type === 'nav-links' || ctrl.name === 'menuLinks') {
            type NavChildItem = { label: string; href: string; target?: string; description?: string; badge?: string };
            type NavLinkItem = { label: string; href: string; target?: string; badge?: string; children?: NavChildItem[] };
            const rawLinks: NavLinkItem[] = Array.isArray(val)
              ? val
              : [
                { label: 'Home', href: '/' },
                { label: 'Shop', href: '/shop' },
                { label: 'Story', href: '/about' },
                { label: 'FAQ', href: '/faq' },
                { label: 'Contact', href: '/contact' },
              ];

            const updateLink = (index: number, patch: Partial<NavLinkItem>) => {
              const next = rawLinks.map((l, i) => (i === index ? { ...l, ...patch } : l));
              handlePropChange(ctrl.name, next);
            };

            const removeLink = (index: number) => {
              const next = rawLinks.filter((_, i) => i !== index);
              handlePropChange(ctrl.name, next);
            };

            const moveLink = (index: number, direction: 'up' | 'down') => {
              const targetIdx = direction === 'up' ? index - 1 : index + 1;
              if (targetIdx < 0 || targetIdx >= rawLinks.length) return;
              const next = [...rawLinks];
              const temp = next[index];
              next[index] = next[targetIdx];
              next[targetIdx] = temp;
              handlePropChange(ctrl.name, next);
            };

            const addLink = () => {
              const next = [...rawLinks, { label: 'New Link', href: '/shop' }];
              handlePropChange(ctrl.name, next);
            };

            const addSubLink = (parentIdx: number) => {
              const parent = rawLinks[parentIdx];
              const existing = Array.isArray(parent.children) ? parent.children : [];
              updateLink(parentIdx, {
                children: [...existing, { label: 'Submenu Item', href: '/shop' }],
              });
            };

            const updateSubLink = (parentIdx: number, subIdx: number, patch: Partial<NavChildItem>) => {
              const parent = rawLinks[parentIdx];
              const existing = Array.isArray(parent.children) ? parent.children : [];
              updateLink(parentIdx, {
                children: existing.map((c, i) => (i === subIdx ? { ...c, ...patch } : c)),
              });
            };

            const removeSubLink = (parentIdx: number, subIdx: number) => {
              const parent = rawLinks[parentIdx];
              const existing = Array.isArray(parent.children) ? parent.children : [];
              updateLink(parentIdx, {
                children: existing.filter((_, i) => i !== subIdx),
              });
            };

            return (
              <div key={ctrl.name} className="space-y-3 border-b border-slate-200 dark:border-slate-800/80 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                      {ctrl.label}
                    </label>
                    <span className="text-[10px] text-slate-500">Edit labels, custom URLs, badges &amp; dropdown submenus</span>
                  </div>
                  <button
                    type="button"
                    onClick={addLink}
                    className="px-2.5 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-500 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                  >
                    <span>+</span> Add Link
                  </button>
                </div>

                <div className="space-y-2">
                  {rawLinks.map((link, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono text-slate-500 font-bold">#{idx + 1}</span>
                          {Array.isArray(link.children) && link.children.length > 0 && (
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                              Dropdown ({link.children.length})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => addSubLink(idx)}
                            className="px-1.5 py-0.5 text-[10px] font-semibold text-emerald-500 hover:bg-emerald-500/10 rounded border border-emerald-500/30 cursor-pointer"
                            title="Add Dropdown Submenu Item"
                          >
                            + Sub
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveLink(idx, 'up')}
                            className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                            title="Move Up"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            disabled={idx === rawLinks.length - 1}
                            onClick={() => moveLink(idx, 'down')}
                            className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                            title="Move Down"
                          >
                            ▼
                          </button>
                          <button
                            type="button"
                            onClick={() => removeLink(idx)}
                            className="p-1 text-rose-500 hover:text-rose-400 rounded hover:bg-rose-500/10 cursor-pointer"
                            title="Remove Link"
                          >
                            ✕
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5">Label</label>
                          <input
                            type="text"
                            value={link.label}
                            onChange={(e) => updateLink(idx, { label: e.target.value })}
                            placeholder="e.g. Shop, Collections"
                            className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5">Destination URL</label>
                          <div className="space-y-1">
                            <select
                              value={allRoutes.some((r) => r.value === link.href) ? link.href : '__custom__'}
                              onChange={(e) => {
                                if (e.target.value !== '__custom__') updateLink(idx, { href: e.target.value });
                              }}
                              className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                            >
                              {allRoutes.map((r) => (
                                <option key={r.value} value={r.value}>
                                  {r.label}
                                </option>
                              ))}
                              <option value="__custom__">Custom URL / Anchor…</option>
                            </select>
                            <input
                              type="text"
                              value={link.href}
                              onChange={(e) => updateLink(idx, { href: e.target.value })}
                              placeholder="/shop, #section, https://..."
                              className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-slate-900 dark:text-slate-100 outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5">Badge (optional)</label>
                          <input
                            type="text"
                            value={link.badge || ''}
                            onChange={(e) => updateLink(idx, { badge: e.target.value })}
                            placeholder="New, Hot, -20%"
                            className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[11px] text-slate-900 dark:text-slate-100 outline-none"
                          />
                        </div>
                        <div className="flex items-end pb-1">
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={link.target === '_blank'}
                              onChange={(e) => updateLink(idx, { target: e.target.checked ? '_blank' : '_self' })}
                              className="rounded border-slate-400 accent-emerald-500"
                            />
                            Open in new tab
                          </label>
                        </div>
                      </div>

                      {Array.isArray(link.children) && link.children.length > 0 && (
                        <div className="mt-2 pl-2.5 border-l-2 border-emerald-500/40 space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-500">
                            Dropdown Submenu Items
                          </div>
                          {link.children.map((sub, subIdx) => (
                            <div key={subIdx} className="p-2 rounded-lg bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={sub.label}
                                  onChange={(e) => updateSubLink(idx, subIdx, { label: e.target.value })}
                                  placeholder="Submenu label"
                                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[11px] text-slate-900 dark:text-slate-100 outline-none"
                                />
                                <input
                                  type="text"
                                  value={sub.href}
                                  onChange={(e) => updateSubLink(idx, subIdx, { href: e.target.value })}
                                  placeholder="/shop?category=..."
                                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-slate-900 dark:text-slate-100 outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeSubLink(idx, subIdx)}
                                  className="p-1 text-rose-500 hover:text-rose-400 text-xs cursor-pointer"
                                  title="Remove Submenu Item"
                                >
                                  ✕
                                </button>
                              </div>
                              <input
                                type="text"
                                value={sub.description || ''}
                                onChange={(e) => updateSubLink(idx, subIdx, { description: e.target.value })}
                                placeholder="Short subtitle / description (optional)"
                                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[10px] text-slate-700 dark:text-slate-300 outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          // 7b. Product Category & Photo Showcase Studio
          const isCollectionsField =
            ctrl.type === 'collections' ||
            ctrl.name === 'collections' ||
            ctrl.name === 'categories';

          if (isCollectionsField) {
            const rawCollections: Array<{
              id?: string;
              title: string;
              description?: string;
              badgeText?: string;
              count?: number;
              imageUrl?: string;
              image?: { url?: string };
              linkUrl?: string;
            }> = Array.isArray(val) ? val : [];
            const collections = isArtisanDemoStore
              ? rawCollections
              : rawCollections.filter((c) => !isArtisanTemplateCollection(c));
            const activeStoreIdForUpload = storeSlug;

            const updateCollection = (idx: number, patch: Record<string, any>) => {
              const next = [...collections];
              next[idx] = { ...next[idx], ...patch };
              handlePropChange(ctrl.name, next);
            };

            const addCollection = (preset?: {
              id?: string;
              name: string;
              url: string;
              count: number;
              link: string;
              description?: string;
              handle?: string;
              featured?: boolean;
              sortOrder?: string;
              collectionType?: string;
              seo?: any;
              metafields?: any[];
              productIds?: any[];
            }) => {
              const newItem = preset
                ? {
                  ...(preset.id ? { id: preset.id } : {}),
                  ...(preset.handle ? { handle: preset.handle } : {}),
                  title: preset.name,
                  count: preset.count,
                  imageUrl: preset.url,
                  linkUrl: preset.link,
                  ...(preset.description ? { description: preset.description } : {}),
                  ...(preset.featured !== undefined ? { featured: preset.featured } : {}),
                  ...(preset.sortOrder ? { sortOrder: preset.sortOrder } : {}),
                  ...(preset.collectionType ? { collectionType: preset.collectionType } : {}),
                  ...(preset.seo ? { seo: preset.seo } : {}),
                  ...(preset.metafields ? { metafields: preset.metafields } : {}),
                  ...(preset.productIds ? { productIds: preset.productIds } : {}),
                }
                : {
                  title: isArtisanDemoStore
                    ? `Craft Category ${collections.length + 1}`
                    : `${storeName} Category ${collections.length + 1}`,
                  count: 0,
                  imageUrl: isArtisanDemoStore
                    ? 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=400'
                    : (storeQuickImages[0]?.url || ''),
                  linkUrl: 'shop.html',
                };
              handlePropChange(ctrl.name, [...collections, newItem]);
            };

            const removeCollection = (idx: number) => {
              handlePropChange(
                ctrl.name,
                collections.filter((_, i) => i !== idx)
              );
            };

            const moveCollection = (idx: number, dir: -1 | 1) => {
              const targetIdx = idx + dir;
              if (targetIdx < 0 || targetIdx >= collections.length) return;
              const next = [...collections];
              const [moved] = next.splice(idx, 1);
              next.splice(targetIdx, 0, moved);
              handlePropChange(ctrl.name, next);
            };

            const quickPresetsToShow = isArtisanDemoStore
              ? CATEGORY_PHOTO_PRESETS
              : storeCategoryQuickPresets;
            const perCardThumbPresets = isArtisanDemoStore
              ? CATEGORY_PHOTO_PRESETS.slice(0, 6).map((p) => ({ name: p.name, url: p.url }))
              : storeQuickImages.slice(0, 8).map((m) => ({ name: m.label, url: m.url }));

            return (
              <div
                key={ctrl.name}
                className="space-y-3 border-b border-slate-200 dark:border-slate-800/60 pb-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                      {ctrl.label || 'Product Categories & Photo Showcase'}
                    </label>
                    <span className="text-[10px] text-slate-400">
                      Configure category names, photo galleries, item counts, and links for {storeName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const [colRes, prodRes] = await Promise.all([
                            fetch(`/api/data/collections?storeId=${encodeURIComponent(activeStoreIdForUpload)}`),
                            fetch(`/api/data/products?storeId=${encodeURIComponent(activeStoreIdForUpload)}`),
                          ]);
                          const colData = await colRes.json().catch(() => ({}));
                          const prodData = await prodRes.json().catch(() => ({}));
                          const rawList = Array.isArray(colData?.collections)
                            ? colData.collections
                            : Array.isArray(colData?.data)
                              ? colData.data
                              : [];
                          const list = isArtisanDemoStore
                            ? rawList
                            : rawList.filter((c: any) => !isArtisanTemplateCollection(c));
                          const prods = Array.isArray(prodData?.products) ? prodData.products : [];

                          setStoreCollections(rawList);
                          setStoreProducts(prods);

                          const customCollections = list.filter(
                            (c: any) => String(c?.id || '') !== 'all-products' && String(c?.handle || '') !== 'all-products'
                          );
                          if (customCollections.length > 0) {
                            handlePropChange(
                              ctrl.name,
                              customCollections.map((c: any) => ({
                                id: c.id,
                                title: c.title,
                                handle: c.handle,
                                description: String(c.descriptionHtml || c.seo?.description || '').replace(/<[^>]*>/g, '').trim(),
                                count: c.productsCount ?? 0,
                                imageUrl: c.imageUrl || c.image?.url || '',
                                linkUrl: `shop.html?collection=${encodeURIComponent(c.handle || c.id)}`,
                                sortOrder: c.sortOrder || 'BEST_SELLING',
                                collectionType: c.collectionType || 'SMART',
                                featured: Boolean(c.featured),
                                seo: c.seo || {},
                                metafields: Array.isArray(c.metafields) ? c.metafields : [],
                                productIds: Array.isArray(c.productIds) ? c.productIds : [],
                              }))
                            );
                            setCollectionSyncMsg(`Synced ${customCollections.length} live collections for ${storeName}.`);
                          } else if (prods.length > 0) {
                            const catMap = new Map<string, { title: string; count: number; imageUrl: string }>();
                            for (const p of prods) {
                              const cat = String(p?.category || 'Featured').trim() || 'Featured';
                              const key = cat.toLowerCase();
                              const img = String(p?.coverImageUrl || p?.imageUrl || (Array.isArray(p?.images) ? p.images[0] : '') || '').trim();
                              const ex = catMap.get(key);
                              if (ex) {
                                ex.count += 1;
                                if (!ex.imageUrl && img) ex.imageUrl = img;
                              } else {
                                catMap.set(key, { title: cat, count: 1, imageUrl: img });
                              }
                            }
                            const derived = Array.from(catMap.values()).map((c) => ({
                              id: `cat_${c.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`,
                              title: c.title,
                              description: `Explore ${c.count} ${c.title} ${c.count === 1 ? 'item' : 'items'} in ${storeName}.`,
                              count: c.count,
                              imageUrl: c.imageUrl,
                              linkUrl: `shop.html?category=${encodeURIComponent(c.title)}`,
                            }));
                            handlePropChange(ctrl.name, derived);
                            setCollectionSyncMsg(`Synced ${derived.length} product categories from ${storeName} catalog.`);
                          } else if (list.length > 0) {
                            handlePropChange(
                              ctrl.name,
                              list.map((c: any) => ({
                                id: c.id,
                                title: c.title,
                                handle: c.handle,
                                description: String(c.descriptionHtml || c.seo?.description || '').replace(/<[^>]*>/g, '').trim(),
                                count: c.productsCount ?? 0,
                                imageUrl: c.imageUrl || c.image?.url || '',
                                linkUrl: `shop.html?collection=${encodeURIComponent(c.handle || c.id)}`,
                                sortOrder: c.sortOrder || 'BEST_SELLING',
                                collectionType: c.collectionType || 'SMART',
                                featured: Boolean(c.featured),
                                seo: c.seo || {},
                                metafields: Array.isArray(c.metafields) ? c.metafields : [],
                                productIds: Array.isArray(c.productIds) ? c.productIds : [],
                              }))
                            );
                            setCollectionSyncMsg(`Synced ${list.length} collection for ${storeName}.`);
                          } else {
                            setCollectionSyncMsg(`No collections or product categories found yet for ${storeName}.`);
                          }
                        } catch { }
                      }}
                      className="px-2 py-1 rounded bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 font-bold text-[10px] border border-purple-500/30 transition-colors cursor-pointer"
                    >
                      Sync Live Collections
                    </button>
                    <button
                      type="button"
                      onClick={() => addCollection()}
                      className="px-2.5 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold text-[10px] border border-emerald-500/30 transition-colors cursor-pointer"
                    >
                      + Add Category
                    </button>
                  </div>
                </div>

                {collectionSyncMsg && (
                  <p className="text-[10px] text-emerald-500 dark:text-emerald-400 font-medium">
                    {collectionSyncMsg}
                  </p>
                )}

                {/* Quick Add Store-Scoped Collections / Presets Ribbon */}
                {(quickPresetsToShow.length > 0 || !isArtisanDemoStore) && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-500 block uppercase tracking-wider">
                      {isArtisanDemoStore
                        ? 'Quick Add From Artisan Photo Presets:'
                        : `Quick Add From ${storeName} Collections & Categories:`}
                    </span>
                    {quickPresetsToShow.length > 0 ? (
                      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                        {quickPresetsToShow.map((p, pIdx) => (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => addCollection(p)}
                            className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[10px] text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                            title={`Add ${p.name}`}
                          >
                            {p.url ? (
                              <img
                                src={p.url}
                                alt={p.name}
                                className="w-3.5 h-3.5 rounded object-cover"
                              />
                            ) : (
                              <span className="material-symbols-outlined text-xs text-emerald-500">category</span>
                            )}
                            <span>{p.name}</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-400 italic">
                        No collections or product categories created yet for {storeName}. Click + Add Category or create collections in Catalog.
                      </p>
                    )}
                  </div>
                )}

                {/* Empty Custom List Info Banner for Non-Artisan Stores */}
                {collections.length === 0 && !isArtisanDemoStore && (
                  <div className="p-2.5 rounded-lg bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-[10px] text-slate-600 dark:text-slate-300 space-y-1">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Showing Live Store Collections for {storeName}
                    </p>
                    <p>
                      Default placeholder templates from other stores are hidden. Use <strong>Sync Live Collections</strong> or <strong>+ Add Category</strong> above to customize cards specifically for {storeName}.
                    </p>
                  </div>
                )}

                {/* Category Items List */}
                <div className="space-y-3 pt-1">
                  {collections.map((col, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2.5 shadow-xs"
                    >
                      {/* Item Header */}
                      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 pb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 shrink-0">
                            {col.imageUrl ? (
                              <img
                                src={col.imageUrl}
                                alt={col.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xs">
                                <span className="material-symbols-outlined text-xs text-slate-400">category</span>
                              </div>
                            )}
                          </div>
                          <span className="font-bold text-xs text-slate-800 dark:text-slate-200 truncate">
                            {col.title || `Category ${idx + 1}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveCollection(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 text-slate-400 hover:text-slate-200 disabled:opacity-30 rounded hover:bg-slate-800"
                            title="Move Up"
                          >
                            <span className="material-symbols-outlined text-xs leading-none">arrow_upward</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => moveCollection(idx, 1)}
                            disabled={idx === collections.length - 1}
                            className="p-1 text-slate-400 hover:text-slate-200 disabled:opacity-30 rounded hover:bg-slate-800"
                            title="Move Down"
                          >
                            <span className="material-symbols-outlined text-xs leading-none">arrow_downward</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeCollection(idx)}
                            className="p-1 text-rose-500 hover:text-rose-400 rounded hover:bg-rose-950/40"
                            title="Delete Category"
                          >
                            <span className="material-symbols-outlined text-xs leading-none">delete</span>
                          </button>
                        </div>
                      </div>

                      {/* Fields */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">
                            Category Title
                          </label>
                          <input
                            type="text"
                            value={col.title || ''}
                            onChange={(e) => updateCollection(idx, { title: e.target.value })}
                            placeholder={isArtisanDemoStore ? 'e.g. Brassware' : `e.g. ${storeName} Collection`}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">
                            Item Count Badge
                          </label>
                          <input
                            type="number"
                            value={col.count ?? 0}
                            onChange={(e) =>
                              updateCollection(idx, { count: Number(e.target.value) || 0 })
                            }
                            placeholder="12"
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                          />
                        </div>
                      </div>

                      {/* Photo Category Upload + URL + Preset Pickers */}
                      <div className="space-y-1.5">
                        <MediaUploadZone
                          label="Upload or Pick Collection Image"
                          value={col.imageUrl || col.image?.url || ''}
                          onChange={(newUrl) => updateCollection(idx, { imageUrl: newUrl })}
                          assetType="media"
                          storeId={activeStoreIdForUpload}
                          accept="image/*"
                        />
                        <input
                          type="text"
                          value={col.imageUrl || col.image?.url || ''}
                          onChange={(e) => updateCollection(idx, { imageUrl: e.target.value })}
                          placeholder="/uploads/... or https://..."
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                        />
                        {perCardThumbPresets.length > 0 && (
                          <div className="flex items-center gap-1 pt-1 overflow-x-auto no-scrollbar">
                            {perCardThumbPresets.map((preset, prIdx) => (
                              <button
                                key={prIdx}
                                type="button"
                                onClick={() =>
                                  updateCollection(idx, {
                                    imageUrl: preset.url,
                                    title: col.title || preset.name,
                                  })
                                }
                                className="w-6 h-6 rounded border border-slate-700 hover:border-emerald-400 overflow-hidden shrink-0 transition-transform hover:scale-105"
                                title={`Use photo for ${preset.name}`}
                              >
                                <img
                                  src={preset.url}
                                  alt={preset.name}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Category Description & Badge */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">
                            Category Description
                          </label>
                          <input
                            type="text"
                            value={col.description || ''}
                            onChange={(e) => updateCollection(idx, { description: e.target.value })}
                            placeholder="Short category subtitle..."
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">
                            Badge Tag (Optional)
                          </label>
                          <input
                            type="text"
                            value={col.badgeText || ''}
                            onChange={(e) => updateCollection(idx, { badgeText: e.target.value })}
                            placeholder="e.g. New Arrival"
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                          />
                        </div>
                      </div>

                      {/* Destination Link */}
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">
                          Destination Page / Filter URL
                        </label>
                        <input
                          type="text"
                          value={col.linkUrl || ''}
                          onChange={(e) => updateCollection(idx, { linkUrl: e.target.value })}
                          placeholder="shop.html?category=..."
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          // 7c. Carousel Slides & Video Showcase Studio
          const isSlidesField =
            (ctrl.type as string) === 'slides' ||
            ctrl.name === 'slides';

          if (isSlidesField) {
            const slides: Array<{
              title: string;
              subtitle?: string;
              mediaType?: 'image' | 'video';
              imageUrl?: string;
              videoUrl?: string;
              posterUrl?: string;
              ctaText?: string;
              ctaLink?: string;
            }> = Array.isArray(val) ? val : [];

            const updateSlide = (idx: number, patch: Record<string, any>) => {
              const next = [...slides];
              next[idx] = { ...next[idx], ...patch };
              handlePropChange(ctrl.name, next);
            };

            const addSlide = (preset?: (typeof ARTISAN_VIDEO_PRESETS)[0]) => {
              const newItem = preset
                ? {
                  title: preset.title,
                  subtitle: preset.subtitle,
                  mediaType: 'video' as const,
                  videoUrl: preset.videoUrl,
                  posterUrl: preset.posterUrl,
                  imageUrl: preset.posterUrl,
                  ctaText: 'Discover Artifact',
                  ctaLink: 'shop.html',
                }
                : {
                  title: isArtisanDemoStore ? `Artisan Creation ${slides.length + 1}` : `${storeName} Showcase ${slides.length + 1}`,
                  subtitle: isArtisanDemoStore
                    ? 'Centuries-old heirloom craftsmanship from master guilds.'
                    : `Discover curated highlights from ${storeName}.`,
                  mediaType: 'image' as const,
                  imageUrl: isArtisanDemoStore
                    ? 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=800'
                    : (storeQuickImages[0]?.url || ''),
                  ctaText: 'Explore Collection',
                  ctaLink: 'shop.html',
                };
              handlePropChange(ctrl.name, [...slides, newItem]);
            };

            const removeSlide = (idx: number) => {
              handlePropChange(
                ctrl.name,
                slides.filter((_, i) => i !== idx)
              );
            };

            const moveSlide = (idx: number, dir: -1 | 1) => {
              const targetIdx = idx + dir;
              if (targetIdx < 0 || targetIdx >= slides.length) return;
              const next = [...slides];
              const [moved] = next.splice(idx, 1);
              next.splice(targetIdx, 0, moved);
              handlePropChange(ctrl.name, next);
            };

            return (
              <div
                key={ctrl.name}
                className="space-y-3 border-b border-slate-200 dark:border-slate-800/60 pb-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <label className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                      {ctrl.label || 'Carousel Slides & Video Showcases'}
                    </label>
                    <span className="text-[10px] text-slate-400">
                      Configure slide images, video reels, craft stories &amp; links
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => addSlide()}
                    className="px-2.5 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold text-[10px] border border-emerald-500/30 transition-colors cursor-pointer"
                  >
                    + Add Slide
                  </button>
                </div>

                {/* Quick Add Video Reel Presets Ribbon (only for Artisan demo store) */}
                {isArtisanDemoStore && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-500 block uppercase tracking-wider">
                      Quick Add Artisan Video Reel:
                    </span>
                    <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {ARTISAN_VIDEO_PRESETS.map((p, pIdx) => (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() => addSlide(p)}
                          className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[10px] text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                          title={`Add Video Reel: ${p.title}`}
                        >
                          <span className="material-symbols-outlined text-xs">movie</span>
                          <span>{p.title.split(' ')[0]} {p.title.split(' ')[1]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Slides List */}
                <div className="space-y-3 pt-1">
                  {slides.map((slide, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2.5 shadow-xs"
                    >
                      {/* Header */}
                      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 pb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="material-symbols-outlined text-xs text-slate-400">
                            {slide.mediaType === 'video' ? 'movie' : 'image'}
                          </span>
                          <span className="font-bold text-xs text-slate-800 dark:text-slate-200 truncate">
                            {slide.title || `Slide ${idx + 1}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveSlide(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 text-slate-400 hover:text-slate-200 disabled:opacity-30 rounded hover:bg-slate-800"
                            title="Move Up"
                          >
                            <span className="material-symbols-outlined text-xs leading-none">arrow_upward</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSlide(idx, 1)}
                            disabled={idx === slides.length - 1}
                            className="p-1 text-slate-400 hover:text-slate-200 disabled:opacity-30 rounded hover:bg-slate-800"
                            title="Move Down"
                          >
                            <span className="material-symbols-outlined text-xs leading-none">arrow_downward</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSlide(idx)}
                            className="p-1 text-rose-400 hover:text-rose-300 rounded hover:bg-rose-950/40"
                            title="Remove Slide"
                          >
                            <span className="material-symbols-outlined text-xs leading-none">close</span>
                          </button>
                        </div>
                      </div>

                      {/* Media Type Toggle */}
                      <div className="flex items-center gap-2">
                        <label className="text-[10px] text-slate-500 font-medium">Type:</label>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => updateSlide(idx, { mediaType: 'image' })}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition inline-flex items-center gap-1 ${slide.mediaType !== 'video'
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                              }`}
                          >
                            <span className="material-symbols-outlined text-xs">image</span>
                            <span>Image</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSlide(idx, { mediaType: 'video' })}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition inline-flex items-center gap-1 ${slide.mediaType === 'video'
                                ? 'bg-rose-500 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                              }`}
                          >
                            <span className="material-symbols-outlined text-xs">movie</span>
                            <span>Video Reel</span>
                          </button>
                        </div>
                      </div>

                      {/* Slide Title & Heading Tag */}
                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-2">
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">Slide Heading / Title</label>
                          <input
                            type="text"
                            value={slide.title || ''}
                            onChange={(e) => updateSlide(idx, { title: e.target.value })}
                            placeholder="e.g. Master Brass Artisans"
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">Heading Tag</label>
                          <select
                            value={(slide as any).headingTag || 'h3'}
                            onChange={(e) => updateSlide(idx, { headingTag: e.target.value })}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-1.5 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                          >
                            <option value="h1">H1</option>
                            <option value="h2">H2</option>
                            <option value="h3">H3</option>
                            <option value="h4">H4</option>
                            <option value="h5">H5</option>
                            <option value="h6">H6</option>
                          </select>
                        </div>
                      </div>

                      {/* Slide Badge & Alignment */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">Eyebrow / Badge Text</label>
                          <input
                            type="text"
                            value={(slide as any).badgeText || ''}
                            onChange={(e) => updateSlide(idx, { badgeText: e.target.value })}
                            placeholder={`Slide ${idx + 1} of ${slides.length}`}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">Text Alignment</label>
                          <select
                            value={(slide as any).textAlign || ''}
                            onChange={(e) => updateSlide(idx, { textAlign: e.target.value })}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-1.5 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                          >
                            <option value="">Default</option>
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                        </div>
                      </div>

                      {/* Per-Slide Colors */}
                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { key: 'headingColor', label: 'Heading' },
                          { key: 'textColor', label: 'Body' },
                          { key: 'ctaBgColor', label: 'CTA BG' },
                          { key: 'ctaTextColor', label: 'CTA Txt' },
                        ].map((cf) => (
                          <div key={cf.key} className="space-y-0.5">
                            <span className="text-[9px] text-slate-500 block">{cf.label}</span>
                            <div className="flex items-center gap-1">
                              <input
                                type="color"
                                value={String((slide as any)[cf.key] || '').startsWith('#') ? String((slide as any)[cf.key]) : '#FFFFFF'}
                                onChange={(e) => updateSlide(idx, { [cf.key]: e.target.value })}
                                className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 bg-transparent p-0 cursor-pointer"
                              />
                              {(slide as any)[cf.key] && (
                                <button
                                  type="button"
                                  onClick={() => updateSlide(idx, { [cf.key]: '' })}
                                  className="text-[9px] text-rose-500 cursor-pointer"
                                  title="Clear"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Subtitle */}
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">Story Narrative</label>
                        <textarea
                          rows={2}
                          value={slide.subtitle || ''}
                          onChange={(e) => updateSlide(idx, { subtitle: e.target.value })}
                          placeholder="Short description of the craft..."
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none resize-none"
                        />
                      </div>

                      {/* Video URL (if video) */}
                      {slide.mediaType === 'video' ? (
                        <MediaUploadZone
                          label="Video File / URL (MP4 / WebM)"
                          value={slide.videoUrl || ''}
                          onChange={(newUrl) => updateSlide(idx, { videoUrl: newUrl })}
                          assetType="videos"
                          storeId={storeSlug}
                          accept="video/mp4,video/webm,video/quicktime"
                        />
                      ) : (
                        <MediaUploadZone
                          label="Slide Image"
                          value={slide.imageUrl || ''}
                          onChange={(newUrl) => updateSlide(idx, { imageUrl: newUrl })}
                          assetType="banners"
                          storeId={storeSlug}
                          accept="image/*"
                        />
                      )}

                      {/* CTA Text and Link */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">CTA Button</label>
                          <input
                            type="text"
                            value={slide.ctaText || ''}
                            onChange={(e) => updateSlide(idx, { ctaText: e.target.value })}
                            placeholder="Discover Now"
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-medium">Target Link</label>
                          <input
                            type="text"
                            value={slide.ctaLink || ''}
                            onChange={(e) => updateSlide(idx, { ctaLink: e.target.value })}
                            placeholder="shop.html"
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          // 7f. FAQ Questions & Answers List Editor
          if ((ctrl.type as string) === 'faq-items') {
            const faqList: Array<{ question: string; answer: string }> = Array.isArray(val) ? val : [];
            const updateFaq = (next: Array<{ question: string; answer: string }>) =>
              handlePropChange(ctrl.name, next);
            return (
              <div key={ctrl.name} className="space-y-2.5 border-b border-slate-200 dark:border-slate-800/40 pb-3">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 text-xs">{ctrl.label}</label>
                  <button
                    type="button"
                    onClick={() => updateFaq([...faqList, { question: 'New Question', answer: 'Answer details here.' }])}
                    className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-bold text-[10px] cursor-pointer"
                  >
                    + Add Q&amp;A
                  </button>
                </div>
                {faqList.map((item, fIdx) => (
                  <div key={fIdx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold text-slate-500">Item #{fIdx + 1}</span>
                      <div className="flex items-center gap-1">
                        {fIdx > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...faqList];
                              [next[fIdx - 1], next[fIdx]] = [next[fIdx], next[fIdx - 1]];
                              updateFaq(next);
                            }}
                            className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] cursor-pointer"
                            title="Move Up"
                          >
                            ↑
                          </button>
                        )}
                        {fIdx < faqList.length - 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...faqList];
                              [next[fIdx], next[fIdx + 1]] = [next[fIdx + 1], next[fIdx]];
                              updateFaq(next);
                            }}
                            className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] cursor-pointer"
                            title="Move Down"
                          >
                            ↓
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => updateFaq(faqList.filter((_, i) => i !== fIdx))}
                          className="text-rose-500 hover:text-rose-400 text-xs font-bold px-1 cursor-pointer"
                          title="Delete Item"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={item.question || ''}
                      onChange={(e) => {
                        const next = [...faqList];
                        next[fIdx] = { ...next[fIdx], question: e.target.value };
                        updateFaq(next);
                      }}
                      placeholder="Question..."
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs font-semibold text-slate-900 dark:text-slate-100 outline-none"
                    />
                    <textarea
                      rows={2}
                      value={item.answer || ''}
                      onChange={(e) => {
                        const next = [...faqList];
                        next[fIdx] = { ...next[fIdx], answer: e.target.value };
                        updateFaq(next);
                      }}
                      placeholder="Answer..."
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none resize-none"
                    />
                  </div>
                ))}
              </div>
            );
          }

          // 7g. Generic Array / List Editor (reviews, policies, tags, etc.)
          if (ctrl.type === 'list') {
            const listItems: any[] = Array.isArray(val) ? val : [];
            const updateList = (next: any[]) => handlePropChange(ctrl.name, next);
            const createEmptyItem = () => {
              if (ctrl.name === 'policies') return { icon: 'verified', title: 'Policy Title', summary: 'Policy details...' };
              if (ctrl.name === 'reviews') return { name: 'Verified Customer', rating: 5, text: 'Great product and craftsmanship!', role: 'Verified Buyer' };
              return typeof listItems[0] === 'object' && listItems[0] !== null
                ? Object.fromEntries(Object.keys(listItems[0]).map((k) => [k, typeof listItems[0][k] === 'number' ? 5 : '']))
                : 'New Item';
            };
            return (
              <div key={ctrl.name} className="space-y-2 border-b border-slate-200 dark:border-slate-800/40 pb-3">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 text-xs">{ctrl.label}</label>
                  <button
                    type="button"
                    onClick={() => updateList([...listItems, createEmptyItem()])}
                    className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-[10px] cursor-pointer"
                  >
                    + Add Item
                  </button>
                </div>
                {listItems.map((entry, lIdx) => (
                  <div key={lIdx} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-500">Item #{lIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => updateList(listItems.filter((_, i) => i !== lIdx))}
                        className="text-rose-500 hover:text-rose-400 text-xs font-bold px-1 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                    {typeof entry === 'object' && entry !== null ? (
                      Object.entries(entry).map(([k, v]) => (
                        <div key={k} className="space-y-0.5">
                          <label className="text-[10px] uppercase tracking-wider text-slate-400 block">{k}</label>
                          <input
                            type={typeof v === 'number' ? 'number' : 'text'}
                            value={v === undefined || v === null ? '' : String(v)}
                            onChange={(e) => {
                              const next = [...listItems];
                              const nextVal = typeof v === 'number' ? (e.target.value === '' ? 0 : Number(e.target.value)) : e.target.value;
                              next[lIdx] = { ...next[lIdx], [k]: nextVal };
                              updateList(next);
                            }}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                          />
                        </div>
                      ))
                    ) : (
                      <input
                        type="text"
                        value={String(entry ?? '')}
                        onChange={(e) => {
                          const next = [...listItems];
                          next[lIdx] = e.target.value;
                          updateList(next);
                        }}
                        className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            );
          }

          return null;
          };
          const controlBody = renderControlBody();
          if (!controlBody) return null;
          return (
            <AccordionGroup
              key={ctrl.name}
              id={`prop_${ctrl.name}`}
              title={ctrl.label}
              openKey={contentAccordion.openKey}
              onToggle={contentAccordion.toggle}
            >
              {controlBody}
            </AccordionGroup>
          );
        })
      )}

      {/* Universal Quick Actions: Icons, HTML & Multi-Element Tools */}
      <AccordionGroup
        id="quick_tools"
        title="Quick Tools (Icons, HTML & Placement)"
        icon="handyman"
        openKey={contentAccordion.openKey}
        onToggle={contentAccordion.toggle}
      >
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() =>
              openIconGalleryModal(
                (picked) => handlePropChange('icon', picked),
                props.icon || 'verified'
              )
            }
            className="px-2.5 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">category</span>
            <span>Pick Icon</span>
          </button>
          <button
            type="button"
            onClick={() => useEditorStore.getState().setSidePanelTab('code')}
            className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">code</span>
            <span>HTML / Bootstrap</span>
          </button>
          <button
            type="button"
            onClick={() => useEditorStore.getState().setSidePanelTab('design')}
            className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">palette</span>
            <span>Formatting</span>
          </button>
          <button
            type="button"
            onClick={() => useEditorStore.getState().setSidePanelTab('layout')}
            className="px-2.5 py-1 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-600 dark:text-sky-400 border border-sky-500/30 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">aspect_ratio</span>
            <span>Size &amp; Position</span>
          </button>
        </div>
      </AccordionGroup>
    </div>
  );
};