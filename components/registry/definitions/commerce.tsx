/* eslint-disable react-hooks/rules-of-hooks -- registry renderer callbacks invoke hooks in host render scope by design; runtime behavior unchanged */
/* eslint-disable @next/next/no-img-element */
import React from 'react';
import { ComponentDefinition } from '../types';
import { convertStylesToCss, formatPrice, ImagePlaceholder, stripOuterLayoutStyles } from '../helpers';
import { SkeletonGrid, SkeletonDetail, SkeletonInfiniteScroll } from './skeleton';

function normalizeCommerceImg(u: any): string {
  if (typeof u !== 'string') return '';
  let s = u.trim();
  if (!s) return '';
  if (s.startsWith('//')) s = 'https:' + s;
  if (s.startsWith('uploads/')) s = '/' + s;
  if (
    s.startsWith('http://') ||
    s.startsWith('https://') ||
    s.startsWith('data:image/') ||
    s.startsWith('assets/') ||
    s.startsWith('/assets/') ||
    s.startsWith('/uploads/') ||
    s.startsWith('/api/')
  ) {
    return s;
  }
  return '';
}

function resolveRupeeAmount(explicitRupees: any, rawValue: any, fallback = 0): number {
  if (typeof explicitRupees === 'number' && explicitRupees > 0) return explicitRupees;
  if (typeof rawValue === 'number' && !Number.isNaN(rawValue)) {
    return rawValue >= 100000 && rawValue % 100 === 0 ? rawValue / 100 : rawValue;
  }
  const n = Number(rawValue);
  if (n > 0) return n >= 100000 && n % 100 === 0 ? n / 100 : n;
  return fallback;
}
import { bindStockBadge } from '@/lib/data/binding';
import { normalizeProductSpecificationProfile } from '@/lib/data/product-specs';
import { LiveUserAccountPortal } from '@/components/preview/LiveUserAccountPortal';
import { LiveCartSummary, LiveCheckoutSummary } from '@/components/preview/LiveCartAndCheckout';
import { isArtisanStoreIdentity, isArtisanTemplateCollection } from '@/lib/security/tenant-placeholders';
import { resolveStoreAuthBrand } from '@/lib/branding/store-branding';
import { useBuilderStore } from '@/stores/builder-store';

// Universal Helper: Safe useState that never throws in SSR / Static Markup Generation
function useSafeState<T>(initial: T | (() => T)): [T, (val: T | ((prev: T) => T)) => void] {
  if (typeof window === 'undefined') {
    const initVal = typeof initial === 'function' ? (initial as () => T)() : initial;
    return [initVal, () => {}];
  }
  try {
    if (typeof React.useState === 'function') {
      const res = React.useState(initial);
      if (Array.isArray(res) && res.length >= 2) {
        return res;
      }
    }
  } catch {
    // Fallback if useState throws or dispatcher is missing
  }
  const initVal = typeof initial === 'function' ? (initial as () => T)() : initial;
  return [initVal, () => {}];
}

function useSafeEffect(effect: React.EffectCallback, deps?: React.DependencyList): void {
  if (typeof window === 'undefined') return;
  try {
    if (typeof React.useEffect === 'function') {
      React.useEffect(effect, deps);
    }
  } catch {
    // Ignore when rendered outside React hook dispatcher
  }
}

function buildPdpTabStyleVars(styles?: Record<string, any>): React.CSSProperties {
  if (!styles || typeof styles !== 'object') return {};
  const vars: Record<string, string> = {};
  if (styles.tabBgColor) vars['--pdp-tab-bg'] = String(styles.tabBgColor);
  if (styles.tabActiveBgColor) vars['--pdp-tab-active-bg'] = String(styles.tabActiveBgColor);
  if (styles.tabActiveTextColor) vars['--pdp-tab-active-color'] = String(styles.tabActiveTextColor);
  if (styles.tabInactiveTextColor) vars['--pdp-tab-inactive-color'] = String(styles.tabInactiveTextColor);
  if (styles.tabBorderColor) vars['--pdp-tab-border'] = String(styles.tabBorderColor);
  if (styles.specCardBgColor) vars['--pdp-spec-bg'] = String(styles.specCardBgColor);
  if (styles.specCardBorderColor) vars['--pdp-spec-border'] = String(styles.specCardBorderColor);
  return vars as React.CSSProperties;
}

// Universal Helper: Pool tenant-scoped products across Products, Collections, and Inventory stock records
function mergeStoreProductSources(dataContext: any): any[] {
  const baseProducts = Array.isArray(dataContext?.products) ? dataContext.products : [];
  const collections = Array.isArray(dataContext?.collections) ? dataContext.collections : [];
  const inventoryList = Array.isArray(dataContext?.inventory) ? dataContext.inventory : [];

  const invByProductId = new Map<string, any>();
  const invBySku = new Map<string, any>();
  for (const inv of inventoryList) {
    if (inv?.productId) invByProductId.set(String(inv.productId).toLowerCase(), inv);
    if (inv?.sku) invBySku.set(String(inv.sku).toLowerCase(), inv);
  }

  const byId = new Map<string, any>();
  const pushItem = (raw: any) => {
    if (!raw || typeof raw !== 'object') return;
    const pid = String(raw.id || raw.productId || '').trim();
    if (!pid) return;
    const key = pid.toLowerCase();
    const inv = invByProductId.get(key) || (raw.sku ? invBySku.get(String(raw.sku).toLowerCase()) : undefined);
    const enriched = inv
      ? {
          ...raw,
          stockQuantity: raw.stockQuantity ?? inv.stockQuantity,
          stockStatus: raw.stockStatus || inv.stockStatus,
        }
      : raw;
    const existing = byId.get(key);
    byId.set(key, existing ? { ...enriched, ...existing } : enriched);
  };

  for (const p of baseProducts) pushItem(p);
  for (const col of collections) {
    if (Array.isArray(col?.products)) {
      for (const cp of col.products) pushItem(cp);
    }
  }

  return Array.from(byId.values());
}

// Shared Helper: Resolve rich product card presentation, shapes, typography alignment, and CTA styles
export function resolveProductCardAppearance(node: any, defaultCtaLabel = 'Add') {
  const props = node?.props || {};
  const styles = node?.styles || {};
  const cardStyle = props.cardStyle || 'bordered';
  const imageShape = props.imageShape || 'square';
  const badgePlacement = props.badgePlacement || 'top-left';
  const cardTextAlign = props.cardTextAlign || styles.textAlign || 'left';
  const titleLines = String(props.titleLines || '2');
  const imageHoverEffect = props.imageHoverEffect || 'zoom';
  const buttonShape = props.buttonShape || 'rounded-lg';
  const buttonStyle = props.buttonStyle || 'soft';
  const ctaText = props.ctaText || defaultCtaLabel;

  const cardStyleClass =
    cardStyle === 'minimal'
      ? 'bg-transparent border-b border-slate-800 rounded-none pb-4'
      : cardStyle === 'elevated'
        ? 'bg-slate-900 border-none shadow-2xl rounded-2xl hover:shadow-emerald-950/50'
        : cardStyle === 'artisanal'
          ? 'bg-slate-900/70 border border-amber-500/30 rounded-2xl hover:border-amber-400'
          : cardStyle === 'glass'
            ? 'bg-slate-900/40 backdrop-blur-md border border-white/10 rounded-2xl'
            : cardStyle === 'outlined-bold'
              ? 'bg-slate-950/70 border-2 border-slate-700 rounded-xl hover:border-emerald-400'
              : cardStyle === 'neo-brutalist'
                ? 'bg-slate-900 border-2 border-white/80 rounded-none shadow-[4px_4px_0px_#10B981]'
                : 'bg-slate-900/50 border border-slate-800 rounded-xl hover:border-emerald-500/50';

  const imageShapeClass =
    imageShape === 'portrait'
      ? 'aspect-[3/4]'
      : imageShape === 'landscape'
        ? 'aspect-[4/3]'
        : imageShape === 'tall'
          ? 'aspect-[2/3]'
          : imageShape === 'rounded-2xl'
            ? 'aspect-square rounded-2xl m-2'
            : imageShape === 'squircle'
              ? 'aspect-square rounded-[28px] m-1.5'
              : imageShape === 'circle'
                ? 'aspect-square rounded-full m-2.5'
                : imageShape === 'arched'
                  ? 'aspect-[4/5] rounded-t-full rounded-b-xl'
                  : imageShape === 'pill'
                    ? 'aspect-[4/5] rounded-full m-2'
                    : 'aspect-square';

  const imageHoverClass =
    imageHoverEffect === 'none'
      ? ''
      : imageHoverEffect === 'lift'
        ? 'group-hover:-translate-y-1 transition-transform duration-300'
        : imageHoverEffect === 'fade'
          ? 'group-hover:opacity-85 transition-opacity duration-300'
          : 'group-hover:scale-105 transition-transform duration-500';

  const badgePosClass =
    badgePlacement === 'top-right'
      ? 'top-2.5 right-2.5'
      : badgePlacement === 'bottom-left'
        ? 'bottom-2.5 left-2.5'
        : badgePlacement === 'bottom-right'
          ? 'bottom-2.5 right-2.5'
          : 'top-2.5 left-2.5';

  const cardAlignClass =
    cardTextAlign === 'center'
      ? 'text-center items-center'
      : cardTextAlign === 'right'
        ? 'text-right items-end'
        : 'text-left items-start';

  const explicitTitleLines = props.titleLines ? String(props.titleLines) : undefined;
  const titleLineClass =
    titleLines === '1' ? 'truncate' : titleLines === 'full' ? '' : 'line-clamp-2';

  const buttonShapeClass =
    buttonShape === 'rounded-full'
      ? 'rounded-full'
      : buttonShape === 'rounded-none'
        ? 'rounded-none'
        : buttonShape === 'rounded-2xl'
          ? 'rounded-2xl'
          : 'rounded-lg';

  const buttonStyleClass =
    buttonStyle === 'solid'
      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-transparent'
      : buttonStyle === 'outline'
        ? 'bg-transparent hover:bg-emerald-500/15 text-emerald-400 border border-emerald-500/60'
        : buttonStyle === 'gradient'
          ? 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:opacity-90 text-slate-950 border-transparent shadow-md'
          : 'bg-emerald-500/10 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/30';

  const accentColor = styles.accentColor;
  const ctaBg = styles.ctaBgColor || (buttonStyle === 'solid' && accentColor ? accentColor : undefined);
  const ctaFg = styles.ctaTextColor;
  const buttonInlineStyle: React.CSSProperties | undefined =
    ctaBg || ctaFg
      ? {
          ...(ctaBg
            ? buttonStyle === 'outline'
              ? { borderColor: ctaBg, color: ctaFg || ctaBg, backgroundColor: 'transparent' }
              : { background: ctaBg, backgroundColor: ctaBg, borderColor: ctaBg }
            : {}),
          ...(ctaFg ? { color: ctaFg } : {}),
        }
      : undefined;

  const cardContainerStyle: React.CSSProperties = {
    backgroundColor: styles.cardBgColor || undefined,
    borderColor: styles.cardBorderColor || undefined,
    borderRadius: styles.cardRadius || undefined,
    boxShadow: styles.cardShadow || undefined,
    padding: styles.cardPadding || undefined,
    width: styles.cardWidth || props.cardWidth || undefined,
    minHeight: styles.cardHeight || props.cardHeight || undefined,
    fontFamily: styles.fontFamily || undefined,
  };

  return {
    cardStyleClass,
    imageShapeClass,
    imageHoverClass,
    badgePosClass,
    cardAlignClass,
    cardTextAlign,
    explicitTitleLines,
    titleLineClass,
    buttonShapeClass,
    buttonStyleClass,
    buttonInlineStyle,
    ctaText,
    cardContainerStyle,
  };
}

// ==============================================================================
// 8. PRODUCT GRID
// ==============================================================================
export const productGridDefinition: ComponentDefinition = {
  type: 'product-grid',
  label: 'Product Grid',
  category: 'commerce',
  defaultProps: {
    title: 'Featured Masterpieces',
    subtitle: 'Hand-selected generational creations direct from artisan guilds',
    columns: 4,
    limit: 8,
    cardStyle: 'bordered',
    imageShape: 'square',
    badgePlacement: 'top-left',
    cardTextAlign: 'left',
    titleLines: '2',
    imageHoverEffect: 'zoom',
    ctaText: 'Add',
    buttonShape: 'rounded-lg',
    buttonStyle: 'soft',
    showAddToCart: true,
    showWishlistButton: true,
    showCategoryLabel: true,
    showSort: true,
    showFilter: true,
    showMrpStrikeThrough: true,
    showDiscountBadge: true,
    showQuickView: true,
    hoverImageSwap: true,
    showPriceFilter: true,
    showVariantSwatches: true,
    enableScrollReveal: true,
    imageFit: 'cover',
    showReturnBadge: false,
    returnPolicyText: '7-Day Easy Returns',
    showWarrantyBadge: false,
    warrantyText: '1-Year Warranty',
    showCodBadge: false,
    codText: 'COD Available',
    showDeliveryTime: false,
    dispatchText: 'Dispatches in 24-48 hrs',
    showAssuredTag: true,
    assuredText: 'Artisan Assured',
    showMaterialIcon: true,
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Grid Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Subtitle', type: 'text', category: 'props' },
    {
      name: 'cardStyle',
      label: 'Card Visual Theme',
      type: 'select',
      options: [
        { label: 'Bordered Slate (Classic)', value: 'bordered' },
        { label: 'Minimalist Clean', value: 'minimal' },
        { label: 'Elevated Floating Shadow', value: 'elevated' },
        { label: 'Artisanal Gold Accent', value: 'artisanal' },
        { label: 'Modern Glassmorphic', value: 'glass' },
        { label: 'Sharp Editorial Outline', value: 'outlined-bold' },
        { label: 'Neo-Brutalist Contrast', value: 'neo-brutalist' },
      ],
      category: 'props',
    },
    {
      name: 'imageShape',
      label: 'Product Card & Image Shape',
      type: 'select',
      options: [
        { label: '1:1 Balanced Square', value: 'square' },
        { label: '3:4 Portrait Aesthetic', value: 'portrait' },
        { label: '4:3 Classic Landscape', value: 'landscape' },
        { label: '2:3 Editorial Tall', value: 'tall' },
        { label: 'Rounded-2XL Soft Frame', value: 'rounded-2xl' },
        { label: 'Smooth Squircle', value: 'squircle' },
        { label: 'Circle Frame', value: 'circle' },
        { label: 'Arched Royal Archway', value: 'arched' },
        { label: 'Pill Capsule Frame', value: 'pill' },
      ],
      category: 'props',
    },
    {
      name: 'cardTextAlign',
      label: 'Card Content Alignment',
      type: 'select',
      options: [
        { label: 'Left Aligned', value: 'left' },
        { label: 'Centered Showcase', value: 'center' },
        { label: 'Right Aligned', value: 'right' },
      ],
      category: 'props',
    },
    {
      name: 'titleLines',
      label: 'Product Title Formatting',
      type: 'select',
      options: [
        { label: 'Single Line (Compact)', value: '1' },
        { label: 'Two Lines (Balanced)', value: '2' },
        { label: 'Full Multi-line Title', value: 'full' },
      ],
      category: 'props',
    },
    {
      name: 'imageHoverEffect',
      label: 'Image Hover Animation',
      type: 'select',
      options: [
        { label: 'Smooth Zoom In', value: 'zoom' },
        { label: 'Gentle Float Lift', value: 'lift' },
        { label: 'Soft Opacity Fade', value: 'fade' },
        { label: 'Static (None)', value: 'none' },
      ],
      category: 'props',
    },
    { name: 'ctaText', label: 'Card Action Button Text', type: 'text', category: 'props' },
    {
      name: 'buttonStyle',
      label: 'Action Button Style',
      type: 'select',
      options: [
        { label: 'Soft Tint Fill', value: 'soft' },
        { label: 'Solid Bold Fill', value: 'solid' },
        { label: 'Outline Border', value: 'outline' },
        { label: 'Luxury Gradient', value: 'gradient' },
      ],
      category: 'props',
    },
    {
      name: 'buttonShape',
      label: 'Action Button Shape',
      type: 'select',
      options: [
        { label: 'Rounded Corners', value: 'rounded-lg' },
        { label: 'Pill / Capsule', value: 'rounded-full' },
        { label: 'Extra Rounded', value: 'rounded-2xl' },
        { label: 'Sharp Square', value: 'rounded-none' },
      ],
      category: 'props',
    },
    {
      name: 'badgePlacement',
      label: 'Status Badge Placement',
      type: 'select',
      options: [
        { label: 'Top Left (Prominent)', value: 'top-left' },
        { label: 'Top Right (Corner)', value: 'top-right' },
        { label: 'Bottom Left (Over Image)', value: 'bottom-left' },
        { label: 'Bottom Right (Over Image)', value: 'bottom-right' },
      ],
      category: 'props',
    },
    {
      name: 'cardWidth',
      label: 'Product Card Width',
      type: 'select',
      options: [
        { label: 'Auto (Grid Column)', value: '' },
        { label: '220px (Compact)', value: '220px' },
        { label: '260px (Small)', value: '260px' },
        { label: '300px (Medium)', value: '300px' },
        { label: '340px (Wide)', value: '340px' },
        { label: '400px (Extra Wide)', value: '400px' },
        { label: '100% (Full Width)', value: '100%' },
      ],
      category: 'styles',
    },
    {
      name: 'cardHeight',
      label: 'Product Card Length / Height',
      type: 'select',
      options: [
        { label: 'Auto (Natural)', value: '' },
        { label: '240px (Compact)', value: '240px' },
        { label: '300px (Standard)', value: '300px' },
        { label: '360px (Tall)', value: '360px' },
        { label: '420px (Editorial)', value: '420px' },
        { label: '500px (Showcase)', value: '500px' },
      ],
      category: 'styles',
    },
    {
      name: 'cardPosition',
      label: 'Card Position / Grid Alignment',
      type: 'select',
      options: [
        { label: 'Stretch Full Grid (Default)', value: 'stretch' },
        { label: 'Centered Cards', value: 'center' },
        { label: 'Left Aligned Cards', value: 'left' },
        { label: 'Right Aligned Cards', value: 'right' },
      ],
      category: 'props',
    },
    {
      name: 'wishlistButtonPosition',
      label: 'Wishlist Heart Position',
      type: 'select',
      options: [
        { label: 'Top Right of Image', value: 'top-right' },
        { label: 'Top Left of Image', value: 'top-left' },
        { label: 'Bottom Right of Image', value: 'bottom-right' },
      ],
      category: 'props',
    },
    {
      name: 'ctaPosition',
      label: 'Action Button Position',
      type: 'select',
      options: [
        { label: 'Beside Price (Inline)', value: 'bottom-row' },
        { label: 'Full-Width Below Price', value: 'full-width' },
      ],
      category: 'props',
    },
    { name: 'showCategoryLabel', label: 'Show Category Label', type: 'boolean', category: 'props' },
    { name: 'showWishlistButton', label: 'Show Wishlist Heart Button', type: 'boolean', category: 'props' },
    { name: 'showAddToCart', label: 'Show Add / Action Button', type: 'boolean', category: 'props' },
    { name: 'showSort', label: 'Show Live Sort Selector', type: 'boolean', category: 'props' },
    { name: 'showFilter', label: 'Show Category Filter Tags', type: 'boolean', category: 'props' },
    { name: 'showMrpStrikeThrough', label: 'Show Strike-through MRP & Discount', type: 'boolean', category: 'props' },
    { name: 'showQuickView', label: 'Show Quick View Action', type: 'boolean', category: 'props' },
    { name: 'showDiscountBadge', label: 'Show % Discount Badge', type: 'boolean', category: 'props' },
    { name: 'hoverImageSwap', label: 'Swap to 2nd Image on Hover', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'showPriceFilter', label: 'Show Live Price Range Slider', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'showVariantSwatches', label: 'Show Variant Color/Size Swatches', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'enableScrollReveal', label: 'Enable Scroll Reveal Animation', type: 'boolean', category: 'props', defaultValue: true },
    {
      name: 'imageFit',
      label: 'Product Image Fit',
      type: 'select',
      options: [
        { label: 'Fill Frame (Cover)', value: 'cover' },
        { label: 'Show Full Product (Contain)', value: 'contain' },
      ],
      category: 'props',
    },
    { name: 'showAssuredTag', label: 'Show Artisan Assured Shield', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'assuredText', label: 'Assured Shield Text', type: 'text', category: 'props' },
    { name: 'showMaterialIcon', label: 'Show Material Pill with Icons', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'showCodBadge', label: 'Show Cash on Delivery (COD) Badge', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'codText', label: 'COD Badge Text', type: 'text', category: 'props' },
    { name: 'showDeliveryTime', label: 'Show Dispatch & Delivery Estimate', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'dispatchText', label: 'Dispatch Estimate Text', type: 'text', category: 'props' },
    { name: 'showReturnBadge', label: 'Show Return Policy Pill', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'returnPolicyText', label: 'Return Policy Text', type: 'text', category: 'props' },
    { name: 'showWarrantyBadge', label: 'Show Craftsmanship Warranty Pill', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'warrantyText', label: 'Warranty Badge Text', type: 'text', category: 'props' },
    { name: 'showBadge', label: 'Show Product Status Badge', type: 'boolean', category: 'props', defaultValue: true },
    {
      name: 'columns',
      label: 'Columns (Desktop)',
      type: 'select',
      options: [
        { label: '2 Columns', value: 2 },
        { label: '3 Columns', value: 3 },
        { label: '4 Columns', value: 4 },
        { label: '6 Columns', value: 6 },
      ],
      category: 'props',
    },
    {
      name: 'columnsMobile',
      label: 'Columns (Mobile)',
      type: 'select',
      options: [
        { label: '1 Column (Full Card)', value: 1 },
        { label: '2 Columns (Compact Grid)', value: 2 },
      ],
      category: 'props',
    },
    { name: 'categoryFilter', label: 'Filter by Category (optional)', type: 'text', category: 'props' },
    {
      name: 'sectionAlign',
      label: 'Header Section Alignment',
      type: 'select',
      options: [
        { label: 'Left Aligned', value: 'left' },
        { label: 'Center Aligned', value: 'center' },
        { label: 'Right Aligned', value: 'right' },
      ],
      category: 'props',
    },
    { name: 'limit', label: 'Item Limit', type: 'number', category: 'props' },
    { name: 'showAllInventory', label: 'Show All Inventory Products', type: 'boolean', category: 'props' },
  ],
  dataBindingSlots: ['products', 'inventory'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: ['product-card'],
  renderer: ({ node, dataContext, interactive, activeViewport }) => {
    const [sortBy, setSortBy] = useSafeState<string>('featured');
    const [activeCategory, setActiveCategory] = useSafeState<string>('all');
    const [maxPriceFilter, setMaxPriceFilter] = useSafeState<number>(50000);
    const [quickViewProduct, setQuickViewProduct] = useSafeState<any | null>(null);
    const [urlQueryState, setUrlQueryState] = useSafeState<{ category: string; collection: string }>({
      category: '',
      collection: '',
    });

    useSafeEffect(() => {
      if (typeof window === 'undefined') return;
      const syncUrl = () => {
        const sp = new URLSearchParams(window.location.search);
        setUrlQueryState({
          category: (sp.get('category') || '').trim(),
          collection: (sp.get('collection') || '').trim(),
        });
      };
      syncUrl();
      window.addEventListener('sovereign-preview-nav', syncUrl);
      window.addEventListener('popstate', syncUrl);
      return () => {
        window.removeEventListener('sovereign-preview-nav', syncUrl);
        window.removeEventListener('popstate', syncUrl);
      };
    }, [setUrlQueryState]);

    // Check if data is loading from DataContext
    const isLoading = Boolean(dataContext?.isLoading);

    const title = node.props.title || 'Curated Catalog';
    const subtitle = node.props.subtitle;
    const columns = Number(node.props.columns) || 4;
    const columnsMobile = Number(node.props.columnsMobile) === 2 ? 2 : 1;
    const limit = Number(node.props.limit) || 8;
    const appearance = resolveProductCardAppearance(node, 'Add');
    const showCategoryLabel = node.props.showCategoryLabel !== false;
    const showWishlistButton = node.props.showWishlistButton !== false;
    const showAddToCart = node.props.showAddToCart !== false;
    const showSort = node.props.showSort !== false;
    const showFilter = node.props.showFilter !== false;
    const showPriceFilter = node.props.showPriceFilter !== false;
    const showMrpStrikeThrough = node.props.showMrpStrikeThrough !== false;
    const showDiscountBadge = node.props.showDiscountBadge !== false;
    const showQuickView = node.props.showQuickView !== false;
    const hoverImageSwap = node.props.hoverImageSwap !== false;
    const showVariantSwatches = node.props.showVariantSwatches !== false;
    const enableScrollReveal = node.props.enableScrollReveal !== false;
    const imageFit = node.props.imageFit === 'contain' ? 'contain' : 'cover';
    const showAssuredTag = node.props.showAssuredTag !== false;
    const showMaterialIcon = node.props.showMaterialIcon !== false;
    const showCodBadge = node.props.showCodBadge === true;
    const showDeliveryTime = node.props.showDeliveryTime === true;
    const showReturnBadge = node.props.showReturnBadge === true;
    const showWarrantyBadge = node.props.showWarrantyBadge === true;
    const assuredLabel = node.props.assuredText || 'Artisan Assured';
    const codLabel = node.props.codText || 'COD';
    const dispatchLabel = node.props.dispatchText || 'Ships 24–48h';

    // Resolve products from dataContext (products + collections + inventory stock) and apply Data Binding filters/sorting
    let processedProducts = mergeStoreProductSources(dataContext);
    const binding = node.dataBinding;

    const defaultCap = binding?.limit || limit || 8;
    const isDefaultBlueprintCap =
      (node.props.limit === undefined || node.props.limit === 8 || node.props.limit === 24) &&
      (!binding?.limit || binding.limit === 8 || binding.limit === 24);
    const shouldShowAll =
      node.props.showAllInventory === true ||
      (Boolean(interactive) && node.props.showAllInventory !== false && isDefaultBlueprintCap);

    if (binding) {
      // 1. Filter by Commerce Data Source
      const isExplicitImportsSource = binding.source === 'recent_imports';
      if (isExplicitImportsSource || (binding.filter?.importedOnly && !(shouldShowAll && binding.source !== 'recent_imports'))) {
        const importedFiltered = processedProducts.filter(
          (p: any) => p.importedFrom === 'URL_IMPORT' || p.id?.startsWith('prod_imp_')
        );
        if (isExplicitImportsSource || importedFiltered.length > 0) {
          processedProducts = importedFiltered;
        }
      }
      if (binding.source === 'inventory' || binding.filter?.inStockOnly) {
        processedProducts = processedProducts.filter(
          (p: any) => p.stockStatus !== 'out_of_stock' && (p.stockQuantity ?? 1) > 0
        );
      }

      // 2. Filter by Category
      const cat = binding.filter?.category || node.props.categoryFilter;
      if (cat && cat !== 'all' && cat !== 'All') {
        processedProducts = processedProducts.filter(
          (p: any) => p.category?.toLowerCase() === cat.toLowerCase()
        );
      }

      // 3. Filter by Featured (keep seller's real inventory visible when showing all or if none are marked featured yet)
      if (!shouldShowAll && binding.filter?.featured && binding.source !== 'recent_imports' && !binding.filter?.importedOnly) {
        const featuredOnly = processedProducts.filter((p: any) => Boolean(p.featured));
        if (featuredOnly.length > 0) {
          processedProducts = featuredOnly;
        }
      }

      // 4. Sort
      const sort = binding.sort || 'featured';
      if (sort === 'newest') {
        processedProducts.sort((a: any, b: any) => {
          const aIsImp = a.importedFrom === 'URL_IMPORT' || a.id?.startsWith('prod_imp_');
          const bIsImp = b.importedFrom === 'URL_IMPORT' || b.id?.startsWith('prod_imp_');
          if (aIsImp && !bIsImp) return -1;
          if (!aIsImp && bIsImp) return 1;
          const aT = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const bT = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return bT - aT;
        });
      } else if (sort === 'price_asc') {
        processedProducts.sort((a: any, b: any) => {
          const pA = resolveRupeeAmount(a.basePrice || a.priceInRupees, a.price, 0);
          const pB = resolveRupeeAmount(b.basePrice || b.priceInRupees, b.price, 0);
          return pA - pB;
        });
      } else if (sort === 'price_desc') {
        processedProducts.sort((a: any, b: any) => {
          const pA = resolveRupeeAmount(a.basePrice || a.priceInRupees, a.price, 0);
          const pB = resolveRupeeAmount(b.basePrice || b.priceInRupees, b.price, 0);
          return pB - pA;
        });
      } else if (sort === 'name_asc') {
        processedProducts.sort((a: any, b: any) => {
          const nA = (a.title || a.name || '').toLowerCase();
          const nB = (b.title || b.name || '').toLowerCase();
          return nA.localeCompare(nB);
        });
      } else if (sort === 'featured') {
        processedProducts.sort((a: any, b: any) => {
          const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
          const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : (b.createdAt ? new Date(b.createdAt).getTime() : 0);
          const aRecent = a.importedFrom === 'SELLER_MANUAL' || a.importedFrom === 'URL_IMPORT' || a.importedFrom === 'INVENTORY_ADMIN' || String(a.id || '').startsWith('prod_imp_');
          const bRecent = b.importedFrom === 'SELLER_MANUAL' || b.importedFrom === 'URL_IMPORT' || b.importedFrom === 'INVENTORY_ADMIN' || String(b.id || '').startsWith('prod_imp_');
          if (aTime !== bTime && (aRecent || bRecent)) return bTime - aTime;
          if (a.featured && !b.featured) return -1;
          if (!a.featured && b.featured) return 1;
          return bTime - aTime;
        });
      }
    } else if (node.props.categoryFilter && node.props.categoryFilter !== 'all') {
      processedProducts = processedProducts.filter(
        (p: any) => p.category?.toLowerCase() === node.props.categoryFilter.toLowerCase()
      );
    }

    const rawProducts = dataContext?.products || [];
    const orderedForCategories = [...processedProducts, ...rawProducts];
    const categories = Array.from(
      new Set(orderedForCategories.map((p: any) => String(p.category || '').trim()).filter(Boolean))
    );

    const maxProductPriceRupees = Math.max(
      50000,
      ...processedProducts.map((p: any) => Math.ceil(resolveRupeeAmount(p.basePrice || p.priceInRupees, p.price, 0)))
    );

    const urlCategoryParam = urlQueryState.category;
    const urlCollectionParam = urlQueryState.collection;

    const dataCollections = Array.isArray(dataContext?.collections) ? dataContext.collections : [];
    const activeUrlCollection = urlCollectionParam
      ? dataCollections.find(
          (c: any) =>
            String(c.handle || '').toLowerCase() === urlCollectionParam.toLowerCase() ||
            String(c.id || '').toLowerCase() === urlCollectionParam.toLowerCase() ||
            String(c.title || c.name || '').toLowerCase() === urlCollectionParam.toLowerCase()
        ) || null
      : null;

    if (activeUrlCollection && Array.isArray(activeUrlCollection.productIds) && activeUrlCollection.productIds.length > 0) {
      const colIdSet = new Set(activeUrlCollection.productIds.map((pid: any) => String(pid)));
      processedProducts = processedProducts.filter((p: any) => colIdSet.has(String(p.id)));
    } else if (urlCollectionParam) {
      const colSlugLower = urlCollectionParam.replace(/^cat_/, '').replace(/_/g, ' ').toLowerCase();
      const matchedColName = String(activeUrlCollection?.title || activeUrlCollection?.name || '').toLowerCase();
      processedProducts = processedProducts.filter((p: any) => {
        const cat = String(p.category || '').trim().toLowerCase();
        return cat === colSlugLower || cat.replace(/[^a-z0-9]+/g, '-') === urlCollectionParam.toLowerCase() || (matchedColName && cat === matchedColName);
      });
    }

    const effectiveActiveCategory = activeCategory !== 'all' ? activeCategory : (urlCategoryParam || 'all');

    if (effectiveActiveCategory !== 'all') {
      processedProducts = processedProducts.filter(
        (p: any) => String(p.category || '').trim().toLowerCase() === effectiveActiveCategory.toLowerCase()
      );
    }

    if (showPriceFilter && maxPriceFilter < 50000) {
      processedProducts = processedProducts.filter(
        (p: any) => resolveRupeeAmount(p.basePrice || p.priceInRupees, p.price, 0) <= maxPriceFilter
      );
    }

    if (sortBy === 'price-asc') {
      processedProducts = [...processedProducts].sort(
        (a: any, b: any) =>
          resolveRupeeAmount(a.basePrice || a.priceInRupees, a.price, 0) -
          resolveRupeeAmount(b.basePrice || b.priceInRupees, b.price, 0)
      );
    } else if (sortBy === 'price-desc') {
      processedProducts = [...processedProducts].sort(
        (a: any, b: any) =>
          resolveRupeeAmount(b.basePrice || b.priceInRupees, b.price, 0) -
          resolveRupeeAmount(a.basePrice || a.priceInRupees, a.price, 0)
      );
    } else if (sortBy === 'name') {
      processedProducts = [...processedProducts].sort((a: any, b: any) =>
        String(a.title || a.name || '').localeCompare(String(b.title || b.name || ''))
      );
    }

    const effectiveLimit = shouldShowAll ? Math.max(processedProducts.length, defaultCap) : defaultCap;
    const products = processedProducts.slice(0, effectiveLimit);

    const customStyles = stripOuterLayoutStyles(
      convertStylesToCss({
        borderRadius: node.styles.borderRadius || 'var(--radius-card, 12px)',
        boxShadow: node.styles.boxShadow || 'var(--shadow-card, 0 4px 6px rgba(0,0,0,0.4))',
        ...node.styles,
      })
    );

    // Map column count to Tailwind grid classes (respecting explicit builder viewport simulation)
    const effectiveViewport = activeViewport as string | undefined;
    const mobileGridCls = columnsMobile === 2 ? 'grid-cols-2' : 'grid-cols-1';
    const gridColsClass =
      effectiveViewport === 'mobile'
        ? mobileGridCls
        : effectiveViewport === 'tablet'
        ? 'grid-cols-2'
        : effectiveViewport === 'laptop'
        ? (columns >= 3 ? 'grid-cols-3' : 'grid-cols-2')
        : columns === 2
        ? `${mobileGridCls} sm:grid-cols-2`
        : columns === 3
        ? `${mobileGridCls} sm:grid-cols-2 lg:grid-cols-3`
        : columns === 6
        ? `${mobileGridCls} sm:grid-cols-3 lg:grid-cols-6`
        : `${mobileGridCls} sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4`;

    const {
      cardStyleClass,
      imageShapeClass,
      imageHoverClass,
      badgePosClass,
      cardAlignClass,
      cardTextAlign,
      explicitTitleLines,
      titleLineClass,
      buttonShapeClass,
      buttonStyleClass,
      buttonInlineStyle,
      ctaText,
      cardContainerStyle,
    } = appearance;

    const sectionAlign = node.props.sectionAlign || node.styles?.textAlign || 'left';
    const headerAlignClass =
      sectionAlign === 'center' ? 'text-center items-center' : sectionAlign === 'right' ? 'text-right items-end' : '';
    const cardPosition = node.props.cardPosition || node.props.cardAlignment || 'stretch';
    const cardWrapClass =
      cardPosition === 'stretch' ? 'w-full max-w-sm' : 'w-full max-w-sm';
    const stGrid = (node.styles || {}) as Record<string, any>;

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type={node.type}
        data-animate={enableScrollReveal ? 'fade-up' : undefined}
        data-card-style={node.props.cardStyle || 'bordered'}
        data-image-shape={node.props.imageShape || 'square'}
        data-image-hover={node.props.imageHoverEffect || 'zoom'}
        data-hover-image-swap={String(hoverImageSwap)}
        data-show-variant-swatches={String(showVariantSwatches)}
        data-scroll-reveal={String(enableScrollReveal)}
        data-category-filter={node.props.categoryFilter || 'all'}
        data-button-shape={node.props.buttonShape || 'rounded-lg'}
        data-button-style={node.props.buttonStyle || 'soft'}
        data-cta-text={ctaText}
        data-badge-placement={node.props.badgePlacement || 'top-left'}
        data-show-badge={String(node.props.showBadge !== false)}
        data-show-discount-badge={String(showDiscountBadge)}
        data-show-quick-view={String(showQuickView)}
        data-card-position={cardPosition}
        data-card-text-align={cardTextAlign}
        data-wishlist-position={node.props.wishlistButtonPosition || 'top-right'}
        data-cta-position={node.props.ctaPosition || 'bottom-row'}
        data-title-lines={String(node.props.titleLines || '2')}
        data-return-text={node.props.returnPolicyText || '7-Day Easy Returns'}
        data-warranty-text={node.props.warrantyText || '1-Year Warranty'}
        data-show-category={String(showCategoryLabel)}
        data-show-wishlist={String(showWishlistButton)}
        data-show-add-to-cart={String(showAddToCart)}
        data-show-mrp={String(showMrpStrikeThrough)}
        data-show-assured={String(showAssuredTag)}
        data-show-material={String(showMaterialIcon)}
        data-show-cod={String(showCodBadge)}
        data-show-delivery={String(showDeliveryTime)}
        data-show-return={String(showReturnBadge)}
        data-image-fit={imageFit}
        data-limit={String(limit)}
        data-show-all-inventory={String(shouldShowAll)}
        data-assured-text={assuredLabel}
        data-cod-text={codLabel}
        data-dispatch-text={dispatchLabel}
        data-card-title-color={stGrid.cardTitleColor || ''}
        data-card-title-size={stGrid.cardTitleSize || ''}
        data-card-price-color={stGrid.cardPriceColor || ''}
        data-card-price-size={stGrid.cardPriceSize || ''}
        data-show-warranty={String(showWarrantyBadge)}
        data-card-bg={stGrid.cardBgColor || ''}
        data-card-border={stGrid.cardBorderColor || ''}
        data-card-color={stGrid.cardColor || ''}
        data-card-radius={stGrid.cardRadius || ''}
        data-card-shadow={stGrid.cardShadow || ''}
        data-cta-bg={stGrid.ctaBgColor || ''}
        data-cta-text-color={stGrid.ctaTextColor || ''}
        data-heading-color={stGrid.headingColor || ''}
        data-muted-color={stGrid.mutedColor || ''}
        data-accent-color={stGrid.accentColor || ''}
        data-badge-bg={stGrid.badgeBgColor || ''}
        data-badge-color={stGrid.badgeColor || ''}
        data-badge-border={stGrid.badgeBorderColor || ''}
        style={{
          ...customStyles,
          ['--img-object-fit' as any]: imageFit,
        }}
        className="sovereign-product-grid-section w-full py-10 px-4 sm:py-16 sm:px-6 overflow-hidden"
      >
        <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8">
          {(activeUrlCollection || urlCategoryParam) && (
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/75 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {activeUrlCollection?.imageUrl && (
                  <img
                    src={activeUrlCollection.imageUrl}
                    alt={activeUrlCollection.title || activeUrlCollection.name || 'Collection'}
                    className="w-14 h-14 rounded-xl object-cover border border-slate-700 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-400 block">
                    {activeUrlCollection ? 'Collection Detail' : 'Category Filter'}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-white truncate">
                    {activeUrlCollection?.title || activeUrlCollection?.name || urlCategoryParam}
                  </h3>
                  {activeUrlCollection?.description && (
                    <p className="text-xs text-slate-400 line-clamp-2 mt-0.5">{activeUrlCollection.description}</p>
                  )}
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    Showing {processedProducts.length} {processedProducts.length === 1 ? 'item' : 'items'}
                  </span>
                </div>
              </div>
              <a
                href="shop.html"
                className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white whitespace-nowrap self-start sm:self-center"
              >
                View All Products
              </a>
            </div>
          )}
          <div className={`flex flex-col ${sectionAlign === 'center' ? 'items-center text-center' : 'md:flex-row md:items-end justify-between'} gap-4 border-b border-slate-800 pb-4`}>
            <div className={headerAlignClass}>
              {node.id === 'sec_shop_grid' || node.props.headingLevel === 'h1' ? (
                <h1
                  className="font-heading text-2xl sm:text-3xl font-bold text-white tracking-tight break-words"
                  style={{ color: node.styles?.headingColor || undefined }}
                >
                  {title}
                </h1>
              ) : (
                <h2
                  className="font-heading text-2xl sm:text-3xl font-bold text-white tracking-tight break-words"
                  style={{ color: node.styles?.headingColor || undefined }}
                >
                  {title}
                </h2>
              )}
              {subtitle && (
                <p
                  className="text-xs sm:text-sm text-slate-400 mt-1 break-words"
                  style={{ color: node.styles?.mutedColor || undefined }}
                >
                  {subtitle}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {showPriceFilter && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 bg-slate-950/80 border border-slate-800 rounded-full px-3 py-1.5">
                  <span>Max Price:</span>
                  <input
                    type="range"
                    data-price-range="true"
                    min={100}
                    max={maxProductPriceRupees}
                    step={100}
                    value={Math.min(maxPriceFilter, maxProductPriceRupees)}
                    onChange={(e) => setMaxPriceFilter(Number(e.target.value))}
                    className="w-24 accent-emerald-500 cursor-pointer"
                  />
                  <output data-price-output="true" className="font-mono text-emerald-400 font-semibold">
                    Up to {formatPrice(maxPriceFilter, dataContext?.settings?.currency || 'INR')}
                  </output>
                </label>
              )}
              {showSort && (
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort product catalog"
                  className="sovereign-sort-select h-9 bg-slate-950 border border-slate-800 rounded-full px-3.5 text-xs font-semibold text-slate-200 outline-none cursor-pointer hover:border-emerald-500/50 transition-colors"
                >
                  <option value="featured">Featured Artisanal</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="name">Craft Name (A-Z)</option>
                </select>
              )}
              <a
                href="shop.html"
                className="sovereign-view-all-link inline-flex items-center gap-1.5 h-9 px-1.5 rounded-full border border-slate-800 bg-slate-900/70 text-xs font-semibold cursor-pointer no-underline transition-all shrink-0"
              >
                <span className="sovereign-count-chip px-2.5 py-1 rounded-full text-[11px] font-mono text-slate-300 tabular-nums">
                  {products.length} of {rawProducts.length || 0} items
                </span>
                <span className="sovereign-action-chip inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 font-bold text-[11px]">
                  <span>View All</span>
                  <span className="material-symbols-outlined text-[13px] leading-none notranslate" translate="no">arrow_forward</span>
                </span>
              </a>
            </div>
          </div>

          {showFilter && categories.length > 0 && (
            <div className="sovereign-category-filters flex flex-col sm:flex-row sm:items-center gap-2.5 pb-2 w-full max-w-full">
              <div className="sovereign-category-rail flex items-center gap-2 overflow-x-auto no-scrollbar flex-nowrap w-full sm:flex-1 min-w-0 py-0.5">
                <button
                  type="button"
                  data-filter-category="all"
                  onClick={() => setActiveCategory('all')}
                  className={`product-filter-btn shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    activeCategory === 'all'
                      ? 'bg-emerald-500 text-slate-950 shadow-xs'
                      : 'border border-slate-800 bg-slate-900/60 text-slate-300 hover:text-white hover:border-slate-600'
                  }`}
                >
                  All Products ({rawProducts.length || 0})
                </button>
                {categories.slice(0, 5).map((cat: any) => (
                  <button
                    type="button"
                    key={cat}
                    data-filter-category={cat}
                    onClick={() => setActiveCategory(String(cat))}
                    className={`product-filter-btn shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                      activeCategory === String(cat)
                        ? 'bg-emerald-500 text-slate-950 font-semibold shadow-xs'
                        : 'border border-slate-800 bg-slate-900/60 text-slate-300 hover:text-white hover:border-slate-600'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              {categories.length > 5 && (
                <select
                  aria-label="All product categories"
                  value={activeCategory}
                  onChange={(e) => setActiveCategory(e.target.value)}
                  className="sovereign-category-select w-full sm:w-auto sm:max-w-[200px] shrink-0 bg-slate-950 border border-slate-800 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-200 outline-none cursor-pointer hover:border-emerald-500/50 transition-colors"
                >
                  <option value="all">All Categories ({categories.length})</option>
                  {categories.map((cat: any) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {products.length === 0 ? (
            <>
              {isLoading && (
                <SkeletonGrid
                  count={limit || 8}
                  columns={columns as 1 | 2 | 3 | 4 | 6}
                  columnsMobile={columnsMobile}
                  shape={node.props.imageShape as any}
                  gap={6}
                  data-testid="product-grid-skeleton"
                />
              )}
              {!isLoading && (
                <>
                  <div
                    data-empty-state="true"
                    className="p-8 sm:p-12 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-900/30"
                  >
                    <span className="text-3xl mb-3 block">📦</span>
                    <p className="text-sm font-semibold text-slate-300">No products available</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Products added to your inventory will automatically populate this live showcase.
                    </p>
                  </div>
                  <div
                    style={{ gap: stGrid.gap || undefined }}
                    data-empty-ssr="true"
                    className={`sovereign-products-grid hidden grid ${gridColsClass} gap-4 sm:gap-6 ${
                      cardPosition === 'center'
                        ? 'justify-items-center'
                        : cardPosition === 'right'
                          ? 'justify-items-end'
                          : cardPosition === 'left'
                            ? 'justify-items-start'
                            : ''
                    }`}
                  />
                </>
              )}
            </>
          ) : (
            <>
              {isLoading && (
                <SkeletonGrid
                  count={limit || 8}
                  columns={columns as 1 | 2 | 3 | 4 | 6}
                  columnsMobile={columnsMobile}
                  shape={node.props.imageShape as any}
                  gap={6}
                  data-testid="product-grid-skeleton"
                />
              )}
              {!isLoading && (
                <div
                  style={{ gap: stGrid.gap || undefined }}
                  className={`sovereign-products-grid grid ${gridColsClass} gap-4 sm:gap-6 ${
                    cardPosition === 'center'
                      ? 'justify-items-center'
                      : cardPosition === 'right'
                        ? 'justify-items-end'
                        : cardPosition === 'left'
                          ? 'justify-items-start'
                          : ''
                  }`}
                >
                  {products.map((prod: any) => {
                const inv = dataContext?.inventory?.find((i: any) => i.productId === prod.id);
                const stockStatus = inv?.stockStatus || prod.stockStatus || 'in_stock';
                const effectiveCurrency = dataContext?.settings?.currency || prod.currency || 'INR';
                const name = prod.title || prod.name || 'Artisan Craft';
                const isImported = prod.importedFrom === 'URL_IMPORT' || prod.id?.startsWith('prod_imp_');

                const priceInRupees = resolveRupeeAmount(prod.basePrice || prod.priceInRupees, prod.price, 0);
                const comparePriceInRupees = prod.comparePrice || prod.baseMrp || prod.comparePriceInRupees
                  ? resolveRupeeAmount(prod.baseMrp || prod.comparePriceInRupees, prod.comparePrice, 0)
                  : undefined;

                const priceInPaise = Math.round(priceInRupees * 100);
                const candidateImgs: string[] = [];
                const pushValidImg = (u: any) => {
                  const n = normalizeCommerceImg(u);
                  if (n && !candidateImgs.includes(n)) candidateImgs.push(n);
                };
                pushValidImg(prod.coverImageUrl);
                if (Array.isArray(prod.imageDetails)) {
                  const coverDet = prod.imageDetails.find((d: any) => d.isCover && normalizeCommerceImg(d.url));
                  if (coverDet) pushValidImg(coverDet.url);
                }
                if (typeof prod.images === 'string') {
                  try {
                    const parsed = JSON.parse(prod.images);
                    if (Array.isArray(parsed)) parsed.forEach(pushValidImg);
                  } catch {
                    pushValidImg(prod.images);
                  }
                } else if (Array.isArray(prod.images)) {
                  prod.images.forEach(pushValidImg);
                }
                if (Array.isArray(prod.imageDetails)) {
                  prod.imageDetails.forEach((d: any) => pushValidImg(d.url));
                }
                const imgUrl = candidateImgs[0] || 'assets/images/placeholder.svg';
                const secondaryImgUrl = hoverImageSwap && candidateImgs.length > 1 ? candidateImgs[1] : '';
                const imgFitCls = imageFit === 'contain' ? 'object-contain p-2' : 'object-cover';

                return (
                  <article
                    key={prod.id}
                    role="article"
                    data-animate={enableScrollReveal ? 'fade-up' : undefined}
                    data-category={prod.category}
                    data-price={priceInPaise}
                    data-base-price={priceInRupees}
                    data-name={name}
                    className={`sovereign-product-card product-card group ${cardStyleClass} ${cardWrapClass} transition-all flex flex-col justify-between overflow-hidden`}
                    style={cardContainerStyle}
                  >
                    <div className={`relative ${imageShapeClass} overflow-hidden bg-slate-950`}>
                      <a href={`product.html?id=${encodeURIComponent(prod.id)}`} aria-label={`View ${name}`} className="block w-full h-full cursor-pointer relative">
                        {imgUrl ? (
                          <>
                            <img
                              src={imgUrl}
                              alt={name}
                              loading="lazy"
                              decoding="async"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = 'assets/images/placeholder.svg';
                              }}
                              className={`w-full h-full ${imgFitCls} ${imageHoverClass} ${secondaryImgUrl ? 'transition-opacity duration-300 group-hover:opacity-0' : ''}`}
                            />
                            {secondaryImgUrl && (
                              <img
                                src={secondaryImgUrl}
                                alt={`${name} alternate view`}
                                loading="lazy"
                                decoding="async"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                                className={`absolute inset-0 w-full h-full ${imgFitCls} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}
                              />
                            )}
                          </>
                        ) : (
                          <ImagePlaceholder label={name} className="w-full h-full" />
                        )}
                      </a>
                      {showQuickView && (
                        <button
                          type="button"
                          data-quick-view="true"
                          data-product-id={prod.id}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (interactive) {
                              setQuickViewProduct({ ...prod, _imgUrl: imgUrl, _priceInRupees: priceInRupees, _comparePriceInRupees: comparePriceInRupees, _currency: effectiveCurrency });
                            }
                          }}
                          aria-label={`Quick view ${name}`}
                          className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2.5 right-2.5 z-10 px-2.5 py-1 rounded-full bg-slate-900/90 border border-slate-700 text-[10px] font-semibold text-slate-200 hover:bg-emerald-500 hover:text-slate-950 cursor-pointer shadow"
                        >
                          Quick View
                        </button>
                      )}
                      {/* Saved Wishlist Toggle Button */}
                      {showWishlistButton && (
                      <button
                        type="button"
                        data-wishlist-id={prod.id}
                        data-wishlist-title={name}
                        data-wishlist-price={priceInPaise}
                        data-wishlist-base-price={priceInRupees}
                        data-wishlist-image={imgUrl}
                        data-wishlist-category={prod.category || 'Masterpiece'}
                        aria-label={`Save ${name} to Wishlist`}
                        title="Save to Wishlist"
                        className={`btn-product-wishlist absolute ${
                          node.props.wishlistButtonPosition === 'top-left'
                            ? 'top-2.5 left-2.5'
                            : node.props.wishlistButtonPosition === 'bottom-right'
                              ? 'bottom-2.5 right-2.5'
                              : 'top-2.5 right-2.5'
                        } w-8 h-8 rounded-full bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-rose-400 border border-slate-700/60 flex items-center justify-center transition-all cursor-pointer z-10 shadow-sm`}
                      >
                        <span className="material-symbols-outlined wishlist-icon text-[15px] leading-none pointer-events-none notranslate" translate="no">
                          favorite
                        </span>
                      </button>
                      )}

                      {node.props.showBadge !== false && (isImported ? (
                        <span className={`absolute ${badgePosClass} px-2 py-0.5 rounded bg-cyan-500 text-slate-950 font-bold text-[10px] uppercase tracking-wider pointer-events-none shadow-md flex items-center gap-1`}>
                          <span className="material-symbols-outlined text-[11px] leading-none notranslate" translate="no">star</span> Imported
                        </span>
                      ) : prod.featured ? (
                        <span className={`absolute ${badgePosClass} px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-[10px] uppercase tracking-wider pointer-events-none shadow-md`}>
                          Featured
                        </span>
                      ) : null)}

                      {stockStatus === 'out_of_stock' ? (
                        <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-rose-600 text-white font-bold text-[10px] uppercase tracking-wider shadow pointer-events-none">
                          Out of Stock
                        </span>
                      ) : stockStatus === 'low_stock' ? (
                        <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold text-[10px] uppercase tracking-wider shadow pointer-events-none">
                          Low Stock
                        </span>
                      ) : null}
                    </div>

                    {/* Card Content Studio with Trust Features & Strike-through MRP */}
                    <div className={`p-4 space-y-2.5 flex-1 flex flex-col justify-between ${cardTextAlign === 'center' ? 'text-center' : cardTextAlign === 'right' ? 'text-right' : 'text-left'}`}>
                      <div className={`space-y-1.5 flex flex-col ${cardAlignClass}`}>
                        {(showCategoryLabel || showAssuredTag) && (
                        <div className={`flex flex-wrap items-center gap-2 w-full ${cardTextAlign === 'center' ? 'justify-center' : 'justify-between'}`}>
                          {showCategoryLabel && (
                          <span
                            className="text-[10px] text-slate-400 uppercase tracking-wider font-mono break-words"
                            style={{ color: node.styles?.mutedColor || undefined }}
                          >
                            {prod.category}
                          </span>
                          )}
                          {showAssuredTag && (
                            <span
                              data-badge-tag="true"
                              style={{
                                backgroundColor: node.styles?.badgeBgColor || undefined,
                                color: node.styles?.badgeColor || undefined,
                                borderColor: node.styles?.badgeBorderColor || undefined,
                              }}
                              className="sovereign-badge-tag shrink-0 inline-flex items-center gap-1 text-[9px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-1.5 py-0.5 rounded-full shadow-xs"
                            >
                              <span className="material-symbols-outlined text-[11px] leading-none notranslate" translate="no">verified_user</span>
                              <span>{prod.storeAssuredTag ? prod.storeAssuredTag.split('•')[0].trim() : assuredLabel}</span>
                            </span>
                          )}
                        </div>
                        )}

                        {(() => {
                          const rawCardTag = String(node.props?.headingTag || 'h3').toLowerCase();
                          const CardTitleTag = (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(rawCardTag) ? rawCardTag : 'h3') as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
                          const titleColor = node.styles?.cardTitleColor || (node.styles as any)?.[`${CardTitleTag}Color`] || node.styles?.headingColor || node.styles?.cardColor || node.styles?.color || undefined;
                          const titleSize = node.styles?.cardTitleSize || (node.styles as any)?.[`${CardTitleTag}Size`] || node.styles?.fontSize || undefined;
                          return (
                            <CardTitleTag
                              data-card-title="true"
                              data-explicit-title-lines={explicitTitleLines}
                              className={`font-semibold text-xs sm:text-sm text-slate-100 group-hover:text-emerald-300 transition-colors ${titleLineClass} break-words w-full`}
                              style={{ color: titleColor, fontSize: titleSize }}
                            >
                              <a href={`product.html?id=${encodeURIComponent(prod.id)}`} className="hover:underline text-inherit" style={{ color: 'inherit' }}>
                                {name}
                              </a>
                            </CardTitleTag>
                          );
                        })()}

                        {showVariantSwatches && Array.isArray(prod.variants) && prod.variants.length > 0 && (
                          <div className={`flex flex-wrap items-center gap-1 pt-0.5 ${cardTextAlign === 'center' ? 'justify-center' : ''}`}>
                            {prod.variants.slice(0, 4).map((v: any, vIdx: number) => (
                              <span
                                key={v.id || vIdx}
                                title={v.label || v.color || v.size || ''}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700/70 text-[9px] text-slate-300"
                              >
                                {v.hex && (
                                  <span className="w-2 h-2 rounded-full border border-white/30" style={{ backgroundColor: v.hex }} />
                                )}
                                <span>{v.label || v.color || v.size || `Var ${vIdx + 1}`}</span>
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Material Pill with Dynamic Icon */}
                        {showMaterialIcon && (
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-300 pt-0.5">
                            <span className="material-symbols-outlined text-[13px] leading-none shrink-0 text-amber-400 notranslate" translate="no">
                              {prod.materialIcon && /^[a-z0-9_]+$/i.test(String(prod.materialIcon).trim()) ? prod.materialIcon : 'auto_awesome'}
                            </span>
                            <span data-card-subtitle="true" className="break-words leading-snug text-slate-300 font-medium">
                              {prod.material || 'Artisan Handcrafted'}
                            </span>
                          </div>
                        )}

                        {/* E-Commerce Trust Strips: COD, Dispatch & Returns */}
                        <div className={`flex items-center gap-x-2.5 gap-y-1.5 pt-1 text-[10px] text-slate-400 flex-wrap ${cardTextAlign === 'center' ? 'justify-center' : ''}`}>
                          {showCodBadge && prod.isCodAvailable !== false && (
                            <span className="inline-flex items-center gap-1 text-emerald-400/90 font-semibold bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-800/30">
                              <span className="material-symbols-outlined text-[12px] leading-none notranslate" translate="no">payments</span>
                              <span>{codLabel}</span>
                            </span>
                          )}
                          {showDeliveryTime && (
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <span className="material-symbols-outlined text-[12px] leading-none notranslate" translate="no">local_shipping</span>
                              <span>{dispatchLabel}</span>
                            </span>
                          )}
                          {showReturnBadge && (
                            <span className={`inline-flex items-center gap-1 text-sky-400/90 ${cardTextAlign === 'center' ? '' : 'ml-auto'}`}>
                              <span className="material-symbols-outlined text-[12px] leading-none notranslate" translate="no">published_with_changes</span>
                              <span>{node.props.returnPolicyText || '7-Day Easy Returns'}</span>
                            </span>
                          )}
                          {showWarrantyBadge && (
                            <span className="inline-flex items-center gap-1 text-amber-300/90">
                              <span className="material-symbols-outlined text-[12px] leading-none notranslate" translate="no">workspace_premium</span>
                              <span>{node.props.warrantyText || '1-Year Warranty'}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className={`pt-2 flex flex-wrap gap-2 ${node.props.ctaPosition === 'full-width' ? 'flex-col items-stretch gap-2.5' : 'items-center justify-between'} border-t border-slate-800/80`}>
                        {(() => {
                          const effectiveComparePriceInRupees =
                            comparePriceInRupees && comparePriceInRupees > priceInRupees
                              ? comparePriceInRupees
                              : null;
                          const discountPct =
                            effectiveComparePriceInRupees && effectiveComparePriceInRupees > priceInRupees
                              ? Math.round(((effectiveComparePriceInRupees - priceInRupees) / effectiveComparePriceInRupees) * 100)
                              : 0;
                          return (
                            <div className="flex flex-wrap items-baseline gap-1.5">
                              <span
                                data-card-price="true"
                                className="text-sm font-bold text-emerald-400 font-mono"
                                style={{
                                  color: node.styles?.cardPriceColor || node.styles?.accentColor || undefined,
                                  fontSize: node.styles?.cardPriceSize || undefined,
                                }}
                              >
                                {formatPrice(priceInRupees, effectiveCurrency)}
                              </span>
                              {showMrpStrikeThrough && effectiveComparePriceInRupees && effectiveComparePriceInRupees > priceInRupees && (
                                <>
                                  <span
                                    className="text-xs text-slate-400 line-through font-mono"
                                    style={{ color: node.styles?.mutedColor || undefined }}
                                  >
                                    {formatPrice(effectiveComparePriceInRupees, effectiveCurrency)}
                                  </span>
                                  {showDiscountBadge && discountPct > 0 && (
                                    <span className="text-[10px] font-bold text-rose-400 bg-rose-500/15 border border-rose-500/20 px-1 py-0.2 rounded">
                                      -{discountPct}%
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          );
                        })()}
                        {showAddToCart && (
                        <button
                          type="button"
                          aria-label={`${ctaText} ${name}`}
                          data-add-to-cart="true"
                          data-id={prod.id}
                          data-name={name}
                          data-price={priceInPaise}
                          data-base-price={priceInRupees}
                          data-image={imgUrl}
                          style={buttonInlineStyle}
                          className={`btn-add-to-cart px-3 py-1 ${node.props.ctaPosition === 'full-width' ? 'w-full py-2 text-center justify-center' : ''} ${buttonShapeClass} ${buttonStyleClass} text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer shrink-0`}
                        >
                          {ctaText}
                        </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {quickViewProduct && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
              onClick={() => setQuickViewProduct(null)}
            >
              <div
                className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl space-y-4 text-left"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                      {quickViewProduct.category || 'Catalog Item'}
                    </p>
                    <h4 className="text-lg font-bold text-white mt-0.5">
                      {quickViewProduct.title || quickViewProduct.name}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuickViewProduct(null)}
                    className="w-7 h-7 rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="aspect-square rounded-xl overflow-hidden bg-slate-950 border border-slate-800">
                    <img
                      src={quickViewProduct._imgUrl || 'assets/images/placeholder.svg'}
                      alt={quickViewProduct.title || quickViewProduct.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-bold font-mono text-emerald-400">
                        {formatPrice(quickViewProduct._priceInRupees || 0, quickViewProduct._currency || 'INR')}
                      </span>
                      {quickViewProduct._comparePriceInRupees > quickViewProduct._priceInRupees && (
                        <span className="text-xs text-slate-400 line-through font-mono">
                          {formatPrice(quickViewProduct._comparePriceInRupees, quickViewProduct._currency || 'INR')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300 line-clamp-4">
                      {quickViewProduct.description || 'Crafted with meticulous attention to detail and heritage materials.'}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        data-add-to-cart="true"
                        data-id={quickViewProduct.id}
                        data-name={quickViewProduct.title || quickViewProduct.name}
                        data-price={Math.round((quickViewProduct._priceInRupees || 0) * 100)}
                        data-base-price={quickViewProduct._priceInRupees || 0}
                        data-image={quickViewProduct._imgUrl}
                        onClick={() => setQuickViewProduct(null)}
                        className="btn-add-to-cart flex-1 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        {ctaText}
                      </button>
                      <a
                        href={`product.html?id=${encodeURIComponent(quickViewProduct.id)}`}
                        className="px-3 py-2 rounded-lg border border-slate-700 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                      >
                        Details
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
      </>
    )}
        {/* Infinite scroll loading indicator */}
        {products.length > 0 && (
          <SkeletonInfiniteScroll
            isLoading={isLoading}
            hasMore={products.length < processedProducts.length}
            data-testid="product-grid-infinite-scroll"
          />
        )}
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const columns = Number(node.props.columns) || 4;
    const colsMobile = Number(node.props.columnsMobile) === 2 ? 'grid-cols-2' : 'grid-cols-1';
    const colsClass =
      columns === 2
        ? `${colsMobile} sm:grid-cols-2`
        : columns === 3
          ? `${colsMobile} sm:grid-cols-2 lg:grid-cols-3`
          : columns === 6
            ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
            : `${colsMobile} sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4`;
    const cardStyleAttr = node.props.cardStyle || 'bordered';
    const imageShapeAttr = node.props.imageShape || 'square';
    const buttonShapeAttr = node.props.buttonShape || 'rounded-lg';
    const buttonStyleAttr = node.props.buttonStyle || 'soft';
    const ctaTextAttr = node.props.ctaText || 'Add';
    const badgePlacement = node.props.badgePlacement || 'top-left';
    const cardPosition = node.props.cardPosition || 'stretch';
    const cardTextAlign = node.props.cardTextAlign || node.styles?.textAlign || 'left';
    const wishlistPos = node.props.wishlistButtonPosition || 'top-right';
    const ctaPos = node.props.ctaPosition || 'bottom-row';
    const titleLines = String(node.props.titleLines || '2');
    const esc = (v: any) => String(v ?? '').replace(/"/g, '&quot;');
    const st = (node.styles || {}) as Record<string, any>;
    const secAlign = node.props.sectionAlign || st.textAlign || 'left';
    const justifyCls =
      cardPosition === 'center'
        ? 'justify-items-center'
        : cardPosition === 'right'
          ? 'justify-items-end'
          : cardPosition === 'left'
            ? 'justify-items-start'
            : '';

    const imageHover = node.props.imageHoverEffect || 'zoom';
    const catFilter = node.props.categoryFilter || 'all';
    const retText = node.props.returnPolicyText || '7D Return';
    const warText = node.props.warrantyText || '1-Yr Warranty';

    return `<section data-component-id="${esc(node.id)}" data-component-type="product-grid" class="sovereign-product-grid-section w-full py-10 px-4 sm:py-16 sm:px-6 overflow-hidden" data-card-style="${esc(cardStyleAttr)}" data-image-shape="${esc(imageShapeAttr)}" data-image-hover="${esc(imageHover)}" data-hover-image-swap="${node.props.hoverImageSwap !== false}" data-show-variant-swatches="${node.props.showVariantSwatches !== false}" data-scroll-reveal="${node.props.enableScrollReveal !== false}" data-category-filter="${esc(catFilter)}" data-button-shape="${esc(buttonShapeAttr)}" data-button-style="${esc(buttonStyleAttr)}" data-cta-text="${esc(ctaTextAttr)}" data-badge-placement="${esc(badgePlacement)}" data-show-badge="${node.props.showBadge !== false}" data-card-position="${esc(cardPosition)}" data-card-text-align="${esc(cardTextAlign)}" data-wishlist-position="${esc(wishlistPos)}" data-cta-position="${esc(ctaPos)}" data-title-lines="${esc(titleLines)}" data-return-text="${esc(retText)}" data-warranty-text="${esc(warText)}" data-show-category="${node.props.showCategoryLabel !== false}" data-show-wishlist="${node.props.showWishlistButton !== false}" data-show-add-to-cart="${node.props.showAddToCart !== false}" data-show-mrp="${node.props.showMrpStrikeThrough !== false}" data-show-assured="${node.props.showAssuredTag !== false}" data-show-material="${node.props.showMaterialIcon !== false}" data-show-cod="${node.props.showCodBadge !== false}" data-show-delivery="${node.props.showDeliveryTime !== false}" data-show-return="${node.props.showReturnBadge !== false}" data-show-warranty="${node.props.showWarrantyBadge !== false}" data-card-bg="${esc(st.cardBgColor)}" data-card-border="${esc(st.cardBorderColor)}" data-card-color="${esc(st.cardColor)}" data-card-radius="${esc(st.cardRadius)}" data-card-shadow="${esc(st.cardShadow)}" data-cta-bg="${esc(st.ctaBgColor)}" data-cta-text-color="${esc(st.ctaTextColor)}" data-heading-color="${esc(st.headingColor)}" data-muted-color="${esc(st.mutedColor)}" data-accent-color="${esc(st.accentColor)}" data-badge-bg="${esc(st.badgeBgColor)}" data-badge-color="${esc(st.badgeColor)}" data-badge-border="${esc(st.badgeBorderColor)}">
      <div class="max-w-6xl mx-auto space-y-6 sm:space-y-8">
        <div class="flex flex-wrap ${secAlign === 'center' ? 'flex-col items-center text-center' : 'justify-between items-end'} border-b border-slate-800 pb-4 mb-6 gap-4">
          <div>
            <h2 class="text-2xl font-bold text-white" style="${node.styles?.headingColor ? `color:${node.styles.headingColor};` : ''}">${node.props.title || 'Curated Masterpieces'}</h2>
            ${node.props.subtitle ? `<p class="text-xs text-slate-400 mt-1" style="${node.styles?.mutedColor ? `color:${node.styles.mutedColor};` : ''}">${node.props.subtitle}</p>` : ''}
          </div>
          <div class="flex flex-wrap items-center gap-3">
            ${node.props.showPriceFilter !== false ? `<label class="inline-flex items-center gap-2 text-xs text-slate-300 bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-1.5"><span>Max Price:</span><input type="range" data-price-range min="100" max="50000" step="100" value="50000" class="w-24 accent-emerald-500 cursor-pointer" /><output data-price-output class="font-mono text-emerald-400 font-semibold">Up to ₹50,000</output></label>` : ''}
            ${node.props.showSort !== false ? `<select class="sovereign-sort-select bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 outline-none">
              <option value="featured">Featured Artisanal</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Craft Name (A-Z)</option>
            </select>` : ''}
            <a href="shop.html" class="text-xs text-emerald-400 font-semibold hover:underline">View All →</a>
          </div>
        </div>
        <div class="sovereign-products-grid grid ${colsClass} ${justifyCls} gap-6"><!-- Products dynamically injected --></div>
      </div>
    </section>`;
  },
};

// ==============================================================================
// 9. PRODUCT CARD
// ==============================================================================
export const productCardDefinition: ComponentDefinition = {
  type: 'product-card',
  label: 'Single Product Card',
  category: 'commerce',
  defaultProps: {
    productId: 'sample_prod_1',
    name: 'Handcrafted Brass Mayur Diya',
    price: 149900,
    comparePrice: 189900,
    imageUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=600',
    stockStatus: 'in_stock',
    cardStyle: 'bordered',
    imageShape: 'square',
    badgePlacement: 'top-left',
    cardTextAlign: 'left',
    titleLines: 'full',
    imageHoverEffect: 'zoom',
    ctaText: 'Order',
    buttonShape: 'rounded-lg',
    buttonStyle: 'solid',
    showAddToCart: true,
    showWishlistButton: true,
    showCategoryLabel: true,
    showMrpStrikeThrough: true,
    showAssuredTag: true,
    showMaterialIcon: true,
    showCodBadge: true,
    showDeliveryTime: true,
    showReturnBadge: true,
    showWarrantyBadge: true,
  },
  defaultStyles: {
    borderRadius: '12px',
    backgroundColor: 'var(--color-surface, #0F172A)',
  },
  editableControls: [
    { name: 'productId', label: 'Bound Product ID (optional)', type: 'text', category: 'props' },
    { name: 'slotIndex', label: 'Inventory Slot Index', type: 'number', category: 'props' },
    { name: 'name', label: 'Product Title', type: 'text', category: 'props' },
    { name: 'imageUrl', label: 'Custom Product Image URL', type: 'image', category: 'props' },
    { name: 'price', label: 'Price (Paise/Cents)', type: 'number', category: 'props' },
    { name: 'comparePrice', label: 'Compare MRP', type: 'number', category: 'props' },
    {
      name: 'stockStatus', label: 'Stock Status', type: 'select', options: [
        { label: 'In Stock', value: 'in_stock' },
        { label: 'Low Stock', value: 'low_stock' },
        { label: 'Out of Stock', value: 'out_of_stock' },
      ], category: 'props'
    },
    {
      name: 'cardStyle',
      label: 'Card Visual Theme',
      type: 'select',
      options: [
        { label: 'Bordered Slate (Classic)', value: 'bordered' },
        { label: 'Minimalist Clean', value: 'minimal' },
        { label: 'Elevated Floating Shadow', value: 'elevated' },
        { label: 'Artisanal Gold Accent', value: 'artisanal' },
        { label: 'Modern Glassmorphic', value: 'glass' },
        { label: 'Sharp Editorial Outline', value: 'outlined-bold' },
        { label: 'Neo-Brutalist Contrast', value: 'neo-brutalist' },
      ],
      category: 'props',
    },
    {
      name: 'imageShape',
      label: 'Product Card & Image Shape',
      type: 'select',
      options: [
        { label: '1:1 Balanced Square', value: 'square' },
        { label: '3:4 Portrait Aesthetic', value: 'portrait' },
        { label: '4:3 Classic Landscape', value: 'landscape' },
        { label: '2:3 Editorial Tall', value: 'tall' },
        { label: 'Rounded-2XL Soft Frame', value: 'rounded-2xl' },
        { label: 'Smooth Squircle', value: 'squircle' },
        { label: 'Circle Frame', value: 'circle' },
        { label: 'Arched Royal Archway', value: 'arched' },
        { label: 'Pill Capsule Frame', value: 'pill' },
      ],
      category: 'props',
    },
    {
      name: 'cardTextAlign',
      label: 'Card Content Alignment',
      type: 'select',
      options: [
        { label: 'Left Aligned', value: 'left' },
        { label: 'Centered Showcase', value: 'center' },
        { label: 'Right Aligned', value: 'right' },
      ],
      category: 'props',
    },
    {
      name: 'titleLines',
      label: 'Title Line Clamp',
      type: 'select',
      options: [
        { label: 'Single Line (Compact)', value: '1' },
        { label: 'Two Lines (Balanced)', value: '2' },
        { label: 'Full Multi-line Title', value: 'full' },
      ],
      category: 'props',
    },
    {
      name: 'imageHoverEffect',
      label: 'Image Hover Animation',
      type: 'select',
      options: [
        { label: 'Smooth Zoom In', value: 'zoom' },
        { label: 'Gentle Float Lift', value: 'lift' },
        { label: 'Soft Opacity Fade', value: 'fade' },
        { label: 'Static (None)', value: 'none' },
      ],
      category: 'props',
    },
    { name: 'ctaText', label: 'Card Action Button Text', type: 'text', category: 'props' },
    {
      name: 'buttonStyle',
      label: 'Action Button Style',
      type: 'select',
      options: [
        { label: 'Solid Bold Fill', value: 'solid' },
        { label: 'Soft Tint Fill', value: 'soft' },
        { label: 'Outline Border', value: 'outline' },
        { label: 'Luxury Gradient', value: 'gradient' },
      ],
      category: 'props',
    },
    {
      name: 'buttonShape',
      label: 'Action Button Shape',
      type: 'select',
      options: [
        { label: 'Rounded Corners', value: 'rounded-lg' },
        { label: 'Pill / Capsule', value: 'rounded-full' },
        { label: 'Extra Rounded', value: 'rounded-2xl' },
        { label: 'Sharp Square', value: 'rounded-none' },
      ],
      category: 'props',
    },
    {
      name: 'badgePlacement',
      label: 'Status Badge Placement',
      type: 'select',
      options: [
        { label: 'Top Left (Prominent)', value: 'top-left' },
        { label: 'Top Right (Corner)', value: 'top-right' },
        { label: 'Bottom Left (Over Image)', value: 'bottom-left' },
        { label: 'Bottom Right (Over Image)', value: 'bottom-right' },
      ],
      category: 'props',
    },
    {
      name: 'cardWidth',
      label: 'Product Card Width',
      type: 'select',
      options: [
        { label: 'Auto (Grid Column)', value: '' },
        { label: '220px (Compact)', value: '220px' },
        { label: '260px (Small)', value: '260px' },
        { label: '300px (Medium)', value: '300px' },
        { label: '340px (Wide)', value: '340px' },
        { label: '400px (Extra Wide)', value: '400px' },
        { label: '100% (Full Width)', value: '100%' },
      ],
      category: 'styles',
    },
    {
      name: 'cardHeight',
      label: 'Product Card Length / Height',
      type: 'select',
      options: [
        { label: 'Auto (Natural)', value: '' },
        { label: '240px (Compact)', value: '240px' },
        { label: '300px (Standard)', value: '300px' },
        { label: '360px (Tall)', value: '360px' },
        { label: '420px (Editorial)', value: '420px' },
        { label: '500px (Showcase)', value: '500px' },
      ],
      category: 'styles',
    },
    {
      name: 'cardPosition',
      label: 'Card Position / Grid Alignment',
      type: 'select',
      options: [
        { label: 'Stretch Full Grid (Default)', value: 'stretch' },
        { label: 'Centered Cards', value: 'center' },
        { label: 'Left Aligned Cards', value: 'left' },
        { label: 'Right Aligned Cards', value: 'right' },
      ],
      category: 'props',
    },
    {
      name: 'wishlistButtonPosition',
      label: 'Wishlist Heart Position',
      type: 'select',
      options: [
        { label: 'Top Right of Image', value: 'top-right' },
        { label: 'Top Left of Image', value: 'top-left' },
        { label: 'Bottom Right of Image', value: 'bottom-right' },
      ],
      category: 'props',
    },
    {
      name: 'ctaPosition',
      label: 'Action Button Position',
      type: 'select',
      options: [
        { label: 'Beside Price (Inline)', value: 'bottom-row' },
        { label: 'Full-Width Below Price', value: 'full-width' },
      ],
      category: 'props',
    },
    { name: 'showCategoryLabel', label: 'Show Category Label', type: 'boolean', category: 'props' },
    { name: 'showWishlistButton', label: 'Show Wishlist Heart Button', type: 'boolean', category: 'props' },
    { name: 'showAddToCart', label: 'Show Action Button', type: 'boolean', category: 'props' },
    { name: 'showMrpStrikeThrough', label: 'Show Strike-through MRP & Discount', type: 'boolean', category: 'props' },
    { name: 'showQuickView', label: 'Show Quick View Action', type: 'boolean', category: 'props' },
    { name: 'showDiscountBadge', label: 'Show % Discount Badge', type: 'boolean', category: 'props' },
    { name: 'hoverImageSwap', label: 'Swap to 2nd Image on Hover', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'showPriceFilter', label: 'Show Live Price Range Slider', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'showVariantSwatches', label: 'Show Variant Color/Size Swatches', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'enableScrollReveal', label: 'Enable Scroll Reveal Animation', type: 'boolean', category: 'props', defaultValue: true },
    {
      name: 'imageFit',
      label: 'Product Image Fit',
      type: 'select',
      options: [
        { label: 'Fill Frame (Cover)', value: 'cover' },
        { label: 'Show Full Product (Contain)', value: 'contain' },
      ],
      category: 'props',
    },
    { name: 'showAssuredTag', label: 'Show Artisan Assured Shield', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'assuredText', label: 'Assured Shield Text', type: 'text', category: 'props' },
    { name: 'showMaterialIcon', label: 'Show Material Pill with Icons', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'showCodBadge', label: 'Show Cash on Delivery (COD) Badge', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'codText', label: 'COD Badge Text', type: 'text', category: 'props' },
    { name: 'showDeliveryTime', label: 'Show Dispatch & Delivery Estimate', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'dispatchText', label: 'Dispatch Estimate Text', type: 'text', category: 'props' },
    { name: 'showReturnBadge', label: 'Show Return Policy Pill', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'returnPolicyText', label: 'Return Policy Text', type: 'text', category: 'props' },
    { name: 'showWarrantyBadge', label: 'Show Craftsmanship Warranty Pill', type: 'boolean', category: 'props', defaultValue: true },
    { name: 'warrantyText', label: 'Warranty Badge Text', type: 'text', category: 'props' },
    { name: 'showBadge', label: 'Show Product Status Badge', type: 'boolean', category: 'props', defaultValue: true },
  ],
  dataBindingSlots: ['product.id', 'product.price', 'inventory.stockStatus'],
  allowedParents: ['product-grid', 'carousel', 'grid-container', 'section-container'],
  allowedChildren: ['badge', 'button'],
  renderer: ({ node, dataContext }) => {
    const mergedProducts = mergeStoreProductSources(dataContext);
    const requestedProductId = node.props.productId || node.dataBinding?.map?.productId || node.dataBinding?.filter?.productId;
    const explicitMatch = requestedProductId
      ? mergedProducts.find((p: any) => p.id === requestedProductId || p.slug === requestedProductId)
      : undefined;
    const isPlaceholderId = !requestedProductId || /^sample_prod_|^prod_\d+$/i.test(String(requestedProductId));
    const hasSellerEditedCardFields = Boolean(
      isPlaceholderId &&
      !node.dataBinding?.source &&
      ((node.props.name && node.props.name !== 'Handcrafted Brass Mayur Diya') ||
        (node.props.imageUrl && !String(node.props.imageUrl).includes('photo-1606744837616')) ||
        (node.props.price !== undefined && Number(node.props.price) !== 149900))
    );
    const slotIdx = Math.max(0, Number(node.props.slotIndex || 0) || 0);
    const boundProduct =
      explicitMatch ||
      (!hasSellerEditedCardFields && isPlaceholderId && mergedProducts.length > 0
        ? (mergedProducts[slotIdx] || mergedProducts[0])
        : undefined);

    const name = boundProduct?.title || boundProduct?.name || node.props.name || 'Sample Masterpiece';
    const priceInRupees = resolveRupeeAmount(
      boundProduct?.basePrice || boundProduct?.priceInRupees,
      boundProduct?.price ?? node.props.price,
      999
    );

    const comparePriceInRupees =
      boundProduct?.baseMrp || boundProduct?.comparePriceInRupees || boundProduct?.comparePrice || node.props.comparePrice
        ? resolveRupeeAmount(
            boundProduct?.baseMrp || boundProduct?.comparePriceInRupees,
            boundProduct?.comparePrice ?? node.props.comparePrice,
            0
          )
        : undefined;

    const price = Math.round(priceInRupees * 100);
    const comparePrice = comparePriceInRupees ? Math.round(comparePriceInRupees * 100) : null;

    const inv = dataContext?.inventory?.find((i: any) => i.productId === (boundProduct?.id || node.props.productId));
    const stockStatus = inv?.stockStatus || boundProduct?.stockStatus || node.props.stockStatus || 'in_stock';
    const currency = dataContext?.settings?.currency || boundProduct?.currency || 'INR';

    const cardImgs: string[] = [];
    const pushCardImg = (u: any) => {
      const norm = normalizeCommerceImg(u);
      if (norm && !cardImgs.includes(norm)) cardImgs.push(norm);
    };
    pushCardImg(boundProduct?.coverImageUrl);
    if (Array.isArray(boundProduct?.imageDetails)) {
      const cov = boundProduct.imageDetails.find((d: any) => d.isCover);
      if (cov) pushCardImg(cov.url);
    }
    if (boundProduct) {
      if (typeof boundProduct.images === 'string') {
        try {
          const parsed = JSON.parse(boundProduct.images);
          if (Array.isArray(parsed)) parsed.forEach(pushCardImg);
        } catch {
          pushCardImg(boundProduct.images);
        }
      } else if (Array.isArray(boundProduct.images)) {
        boundProduct.images.forEach(pushCardImg);
      }
      if (Array.isArray(boundProduct.imageDetails)) {
        boundProduct.imageDetails.forEach((d: any) => pushCardImg(d.url));
      }
    }
    pushCardImg(node.props.imageUrl);
    const imageUrl = cardImgs[0] || 'assets/images/placeholder.svg';
    const hoverImageSwap = node.props.hoverImageSwap !== false;
    const secondaryImageUrl = hoverImageSwap && cardImgs.length > 1 ? cardImgs[1] : '';
    const imageFit = node.props.imageFit === 'contain' ? 'contain' : 'cover';
    const cardImgFitCls = imageFit === 'contain' ? 'object-contain p-2' : 'object-cover';
    const showBadge = node.props.showBadge !== false;
    const showDiscountBadge = node.props.showDiscountBadge !== false;
    const enableScrollReveal = node.props.enableScrollReveal !== false;
    const assuredLabel = node.props.assuredText || 'Artisan Assured';
    const codLabel = node.props.codText || 'COD';
    const dispatchLabel = node.props.dispatchText || 'Ships 24–48h';

    const isImported = boundProduct?.importedFrom === 'URL_IMPORT' || boundProduct?.id?.startsWith('prod_imp_');
    const appearance = resolveProductCardAppearance(node, 'Order');
    const {
      cardStyleClass,
      imageShapeClass,
      imageHoverClass,
      badgePosClass,
      cardAlignClass,
      cardTextAlign,
      explicitTitleLines,
      titleLineClass,
      buttonShapeClass,
      buttonStyleClass,
      buttonInlineStyle,
      ctaText,
      cardContainerStyle,
    } = appearance;

    const showCategoryLabel = node.props.showCategoryLabel !== false;
    const showWishlistButton = node.props.showWishlistButton !== false;
    const showAddToCart = node.props.showAddToCart !== false;

    const customStyles = stripOuterLayoutStyles(
      convertStylesToCss({
        borderRadius: node.styles.borderRadius || 'var(--radius-card, 12px)',
        boxShadow: node.styles.boxShadow || 'var(--shadow-card, 0 4px 6px rgba(0,0,0,0.4))',
        ...node.styles,
      })
    );

    const cardPosition = node.props.cardPosition || node.props.cardAlignment || 'stretch';
    const cardPosClass =
      cardPosition === 'stretch'
        ? 'w-full max-w-sm'
        : cardPosition === 'left'
          ? 'w-full max-w-sm mr-auto ml-0'
          : cardPosition === 'right'
            ? 'w-full max-w-sm ml-auto mr-0'
            : 'w-full max-w-sm mx-auto';
    const wishlistPosClass =
      node.props.wishlistButtonPosition === 'top-left'
        ? 'top-2 left-2'
        : node.props.wishlistButtonPosition === 'bottom-right'
          ? 'bottom-2 right-2'
          : 'top-2 right-2';

    return (
      <article
        role="article"
        data-product-id={boundProduct?.id || node.props.productId || 'sample_prod_1'}
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type={node.type}
        data-animate={enableScrollReveal ? 'fade-up' : undefined}
        style={{
          ...customStyles,
          ...cardContainerStyle,
          ['--img-object-fit' as any]: imageFit,
        }}
        className={`sovereign-product-card product-card group ${cardStyleClass} p-4 space-y-3 ${cardPosClass} transition-all flex flex-col justify-between overflow-hidden ${cardTextAlign === 'center' ? 'text-center' : cardTextAlign === 'right' ? 'text-right' : 'text-left'}`}
      >
        <div className={`relative ${imageShapeClass} overflow-hidden bg-slate-950`}>
          {imageUrl ? (
            boundProduct?.id ? (
              <a href={`product.html?id=${encodeURIComponent(boundProduct.id)}`} aria-label={`View ${name}`} className="block w-full h-full cursor-pointer relative">
                <img
                  src={imageUrl}
                  alt={name}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = 'assets/images/placeholder.svg';
                  }}
                  className={`w-full h-full ${cardImgFitCls} ${imageHoverClass} ${secondaryImageUrl ? 'transition-opacity duration-300 group-hover:opacity-0' : ''}`}
                />
                {secondaryImageUrl && (
                  <img
                    src={secondaryImageUrl}
                    alt={`${name} alternate view`}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                    className={`absolute inset-0 w-full h-full ${cardImgFitCls} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}
                  />
                )}
              </a>
            ) : (
              <img
                src={imageUrl}
                alt={name}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = 'assets/images/placeholder.svg';
                }}
                className={`w-full h-full ${cardImgFitCls} ${imageHoverClass}`}
              />
            )
          ) : (
            <ImagePlaceholder label={name} className="w-full h-full" />
          )}
          {showWishlistButton && (
          <button
            type="button"
            data-wishlist-id={boundProduct?.id || node.props.productId || 'sample_prod_1'}
            data-wishlist-title={name}
            data-wishlist-price={price}
            data-wishlist-image={imageUrl}
            data-wishlist-category="Masterpiece"
            aria-label={`Save ${name} to Wishlist`}
            title="Save to Wishlist"
            className={`btn-product-wishlist absolute ${wishlistPosClass} w-7 h-7 rounded-full bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-rose-400 border border-slate-700/60 flex items-center justify-center transition cursor-pointer z-10`}
          >
            <svg className="wishlist-icon w-3 h-3 fill-current pointer-events-none" viewBox="0 0 24 24">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
          </button>
          )}
          {showBadge && isImported && (
            <span className={`absolute ${badgePosClass} px-2 py-0.5 rounded bg-cyan-500 text-slate-950 font-bold text-[10px] uppercase tracking-wider shadow`}>
              ★ Imported
            </span>
          )}
          <span
            className={`absolute bottom-2 left-2 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${stockStatus === 'out_of_stock'
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
              : stockStatus === 'low_stock'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              }`}
          >
            {stockStatus.replace('_', ' ')}
          </span>
        </div>
        <div className={`space-y-1.5 flex flex-col ${cardAlignClass}`}>
          {(showCategoryLabel || node.props.showAssuredTag !== false) && (
          <div className={`flex flex-wrap items-center gap-2 w-full ${cardTextAlign === 'center' ? 'justify-center' : 'justify-between'}`}>
            {showCategoryLabel && (
            <span
              className="text-[10px] text-slate-400 uppercase tracking-wider font-mono break-words"
              style={{ color: node.styles?.mutedColor || undefined }}
            >
              {boundProduct?.category || 'Handcrafted'}
            </span>
            )}
            {node.props.showAssuredTag !== false && (
              <span
                data-badge-tag="true"
                style={{
                  backgroundColor: node.styles?.badgeBgColor || undefined,
                  color: node.styles?.badgeColor || undefined,
                  borderColor: node.styles?.badgeBorderColor || undefined,
                }}
                className="sovereign-badge-tag shrink-0 inline-flex items-center gap-1 text-[9px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-1.5 py-0.5 rounded-full"
              >
                <span>🛡️</span>
                <span>{boundProduct?.storeAssuredTag ? boundProduct.storeAssuredTag.split('•')[0].trim() : assuredLabel}</span>
              </span>
            )}
          </div>
          )}

          {(() => {
            const rawCardTag = String(node.props?.headingTag || 'h3').toLowerCase();
            const CardTitleTag = (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(rawCardTag) ? rawCardTag : 'h3') as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
            const titleColor = node.styles?.cardTitleColor || (node.styles as any)?.[`${CardTitleTag}Color`] || node.styles?.headingColor || node.styles?.cardColor || node.styles?.color || undefined;
            const titleSize = node.styles?.cardTitleSize || (node.styles as any)?.[`${CardTitleTag}Size`] || node.styles?.fontSize || undefined;
            return (
              <CardTitleTag
                data-card-title="true"
                data-explicit-title-lines={explicitTitleLines}
                className={`font-semibold text-sm text-slate-100 ${titleLineClass} break-words w-full`}
                style={{ color: titleColor, fontSize: titleSize }}
              >
                {name}
              </CardTitleTag>
            );
          })()}

          {/* Material Pill with Dynamic Icon */}
          {node.props.showMaterialIcon !== false && (
            <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
              <span className="text-xs shrink-0">{boundProduct?.materialIcon || '✨'}</span>
              <span data-card-subtitle="true" className="break-words leading-snug text-slate-300 font-medium">
                {boundProduct?.material || 'Artisan Handcrafted'}
              </span>
            </div>
          )}

          {/* E-Commerce Trust Badges: COD & Dispatch */}
          <div className={`flex items-center gap-x-2.5 gap-y-1.5 pt-0.5 text-[10px] text-slate-400 flex-wrap ${cardTextAlign === 'center' ? 'justify-center' : ''}`}>
            {node.props.showCodBadge !== false && boundProduct?.isCodAvailable !== false && (
              <span className="inline-flex items-center gap-1 text-emerald-400/90 font-semibold bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-800/30">
                <span>💵</span>
                <span>{codLabel}</span>
              </span>
            )}
            {node.props.showDeliveryTime !== false && (
              <span className="inline-flex items-center gap-1 text-slate-400">
                <span>⚡</span>
                <span>{dispatchLabel}</span>
              </span>
            )}
            {node.props.showReturnBadge !== false && (
              <span className={`inline-flex items-center gap-1 text-sky-400/90 ${cardTextAlign === 'center' ? '' : 'ml-auto'}`}>
                <span>🔄</span>
                <span>{node.props.returnPolicyText || '7D Return'}</span>
              </span>
            )}
            {node.props.showWarrantyBadge !== false && (
              <span className="inline-flex items-center gap-1 text-amber-300/90">
                <span>🛡️</span>
                <span>{node.props.warrantyText || '1-Yr Warranty'}</span>
              </span>
            )}
          </div>
        </div>

        <div className={`flex flex-wrap gap-2 ${node.props.ctaPosition === 'full-width' ? 'flex-col items-stretch gap-2.5' : 'items-center justify-between'} pt-1 border-t border-slate-800/80`}>
          {(() => {
            const effectiveComparePrice =
              comparePrice && comparePrice > price ? comparePrice : null;
            const discountPct =
              effectiveComparePrice && effectiveComparePrice > price
                ? Math.round(((effectiveComparePrice - price) / effectiveComparePrice) * 100)
                : 0;
            return (
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span
                  data-card-price="true"
                  className="font-mono font-bold text-emerald-400 text-sm"
                  style={{
                    color: node.styles?.cardPriceColor || node.styles?.accentColor || undefined,
                    fontSize: node.styles?.cardPriceSize || undefined,
                  }}
                >
                  {formatPrice(price, currency)}
                </span>
                {node.props.showMrpStrikeThrough !== false && effectiveComparePrice && effectiveComparePrice > price && (
                  <>
                    <span
                      className="font-mono text-xs text-slate-400 line-through"
                      style={{ color: node.styles?.mutedColor || undefined }}
                    >
                      {formatPrice(effectiveComparePrice, currency)}
                    </span>
                    {showDiscountBadge && discountPct > 0 && (
                      <span className="text-[10px] font-bold text-rose-400 bg-rose-500/15 border border-rose-500/20 px-1 py-0.2 rounded">
                        -{discountPct}%
                      </span>
                    )}
                  </>
                )}
              </div>
            );
          })()}
          {showAddToCart && (
          <button
            type="button"
            aria-label={`${ctaText} ${name}`}
            data-add-to-cart="true"
            data-id={boundProduct?.id || node.props.productId || 'sample_prod_1'}
            data-name={name}
            data-price={price}
            data-base-price={price}
            data-image={imageUrl}
            style={buttonInlineStyle}
            className={`btn-add-to-cart px-3 py-1 ${node.props.ctaPosition === 'full-width' ? 'w-full py-2 text-center justify-center' : ''} ${buttonShapeClass} ${buttonStyleClass} text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer shrink-0`}
          >
            {ctaText}
          </button>
          )}
        </div>
      </article>
    );
  },
  exportTemplate: (node) => {
    const appearance = resolveProductCardAppearance(node, 'Order');
    const name = node.props.name || 'Artisan Masterpiece';
    const price = Number(node.props.price) > 0 ? Number(node.props.price) / 100 : 1499;
    const imgUrl = node.props.imageUrl || 'assets/images/placeholder.svg';
    const cardRadius = node.styles?.cardRadius || node.styles?.borderRadius || '12px';
    const cardBg = node.styles?.cardBgColor || node.styles?.backgroundColor || '#0F172A';
    const cardBorder = node.styles?.cardBorderColor ? `border-color:${node.styles.cardBorderColor};` : '';
    const ctaBg = node.styles?.ctaBgColor || node.styles?.accentColor || '#10B981';
    const ctaFg = node.styles?.ctaTextColor || '#020617';
    const cardPos = node.props.cardPosition || 'stretch';
    const cardPosClass =
      cardPos === 'stretch' ? 'w-full' : cardPos === 'left' ? 'w-full max-w-sm mr-auto' : cardPos === 'right' ? 'w-full max-w-sm ml-auto' : 'w-full max-w-sm mx-auto';
    const alignClass = appearance.cardTextAlign === 'center' ? 'text-center' : appearance.cardTextAlign === 'right' ? 'text-right' : 'text-left';
    const ctaFull = node.props.ctaPosition === 'full-width';
    const imgFit = node.props.imageFit === 'contain' ? 'object-contain p-2' : 'object-cover';
    const compareRaw = Number(node.props.comparePrice);
    const compareInRupees = compareRaw > 0 ? (compareRaw >= 1000 && compareRaw % 100 === 0 ? compareRaw / 100 : compareRaw) : 0;
    const hasDisc = compareInRupees > price;
    const discPct = hasDisc ? Math.round(((compareInRupees - price) / compareInRupees) * 100) : 0;
    return `<article role="article" data-component-id="${node.id}" data-component-type="product-card" class="sovereign-product-card product-card group ${appearance.cardStyleClass} p-4 space-y-3 ${cardPosClass} ${alignClass} flex flex-col justify-between overflow-hidden transition-all hover:-translate-y-0.5" style="background-color:${cardBg};border-radius:${cardRadius};${cardBorder}"><div class="relative ${appearance.imageShapeClass} overflow-hidden bg-slate-950"><img src="${imgUrl}" alt="${name}" onerror="this.onerror=null;this.src='assets/images/placeholder.svg';" class="w-full h-full ${imgFit} ${appearance.imageHoverClass}" />${hasDisc ? `<span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">-${discPct}%</span>` : ''}${node.props.showWishlistButton !== false ? `<button type="button" aria-label="Save to Wishlist" data-wishlist-id="${node.props.productId || node.id}" class="btn-wishlist-toggle absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-slate-950/75 text-slate-200 hover:text-rose-400 flex items-center justify-center border border-slate-700/70 transition-colors cursor-pointer"><span class="material-symbols-outlined text-base">favorite_border</span></button>` : ''}</div><div class="space-y-1.5">${node.props.category ? `<span class="text-[10px] uppercase tracking-wider font-semibold text-emerald-400 block">${node.props.category}</span>` : ''}<h3 data-explicit-title-lines="${appearance.explicitTitleLines || '2'}" class="font-semibold text-sm text-slate-100 ${appearance.titleLineClass}" style="${node.styles?.headingColor ? `color:${node.styles.headingColor};` : ''}">${name}</h3><div class="flex flex-wrap gap-2 ${ctaFull ? 'flex-col items-stretch gap-2' : 'items-center justify-between'} pt-2 border-t border-slate-800/80"><div class="flex items-baseline gap-1.5"><span class="font-mono font-bold text-sm" style="color:${node.styles?.accentColor || '#10B981'};">₹${price.toLocaleString('en-IN')}</span>${hasDisc ? `<span class="text-xs text-slate-400 line-through font-mono">₹${compareInRupees.toLocaleString('en-IN')}</span>` : ''}</div>${node.props.showAddToCart !== false ? `<button type="button" class="btn-add-to-cart px-3.5 py-1.5 ${ctaFull ? 'w-full py-2 text-center' : ''} ${appearance.buttonShapeClass} text-xs font-bold transition-all hover:opacity-90 cursor-pointer" style="background-color:${ctaBg};color:${ctaFg};">${appearance.ctaText}</button>` : ''}</div></div></article>`;
  },
};

// ==============================================================================
// 10. COLLECTION LIST
// ==============================================================================
// ==============================================================================
// 10. COLLECTION LIST (ENHANCED CATEGORY STYLING, SHAPE, SIZE & HIDE/UNHIDE)
// ==============================================================================
export const collectionListDefinition: ComponentDefinition = {
  type: 'collection-list',
  label: 'Collection List',
  category: 'commerce',
  defaultProps: {
    title: 'Curated Guild Collections',
    subtitle: 'Browse master crafts categorized by provenance and artisanal guilds',
    showHeader: true,
    showExploreLink: true,
    exploreLinkText: 'Explore All Categories →',
    exploreLinkUrl: 'shop.html',
    layout: 'grid',
    cardShape: 'rounded-2xl',
    cardSize: 'medium',
    columns: 3,
    maxItems: 12,
    sectionAlign: 'left',
    cardAlignment: 'left',
    cardTextAlign: 'left',
    textPlacement: 'overlay-bottom',
    imageFit: 'cover',
    imagePosition: 'center',
    overlayOpacity: '60',
    showCount: true,
    countLabel: 'Pieces',
    showDescription: true,
    useLiveCollections: true,
    hide: false,
    collections: [
      { title: 'Brass & Bell Metal', count: 18, imageUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=400', linkUrl: 'shop.html?category=Brassware' },
      { title: 'Banarasi Handloom', count: 24, imageUrl: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=400', linkUrl: 'shop.html?category=Handloom' },
      { title: 'Royal Kundan Jewelry', count: 12, imageUrl: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?q=80&w=400', linkUrl: 'shop.html?category=Jewelry' },
      { title: 'Blue Pottery & Ceramics', count: 16, imageUrl: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?q=80&w=400', linkUrl: 'shop.html?category=Ceramics' },
      { title: 'Tribal Woodcarving', count: 9, imageUrl: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?q=80&w=400', linkUrl: 'shop.html?category=Woodcraft' },
      { title: 'Pashmina & Fine Wool', count: 14, imageUrl: 'https://images.unsplash.com/photo-1607344645866-009c320c5ab8?q=80&w=400', linkUrl: 'shop.html?category=Apparel' },
    ],
  },
  defaultStyles: {
    backgroundColor: 'var(--color-background, #090D16)',
    padding: '48px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Subtitle Description', type: 'text', category: 'props' },
    { name: 'showHeader', label: 'Show Section Header', type: 'boolean', category: 'props' },
    { name: 'showExploreLink', label: 'Show Explore All Link', type: 'boolean', category: 'props' },
    { name: 'exploreLinkText', label: 'Explore Link Text', type: 'text', category: 'props' },
    { name: 'exploreLinkUrl', label: 'Explore Link URL', type: 'text', category: 'props' },
    { name: 'hide', label: 'Hide / Unhide Section', type: 'boolean', category: 'props' },
    {
      name: 'layout',
      label: 'Layout Preset',
      type: 'select',
      options: [
        { label: 'Rich Grid Showcase', value: 'grid' },
        { label: 'Circular Avatar Row', value: 'circular-avatars' },
        { label: 'Interactive Pill Chips', value: 'pills' },
        { label: 'Editorial Cards Overlay', value: 'cards-overlay' },
        { label: 'Compact Tags Ribbon', value: 'compact-chips' },
        { label: 'Horizontal Carousel', value: 'carousel' },
        { label: 'Bento Spotlight (Hero First)', value: 'bento-spotlight' },
        { label: 'Editorial Split Cards', value: 'editorial-split' },
        { label: 'Minimal List Rows', value: 'minimal-list' },
      ],
      category: 'props',
    },
    {
      name: 'cardShape',
      label: 'Category Card Shape',
      type: 'select',
      options: [
        { label: 'Rounded 2XL (Modern)', value: 'rounded-2xl' },
        { label: 'Rounded XL', value: 'rounded-xl' },
        { label: 'Sharp Square', value: 'rounded-none' },
        { label: 'Full Circle Avatar', value: 'circle' },
        { label: 'Squircle Smooth', value: 'squircle' },
        { label: 'Arched Royal Frame', value: 'arched' },
        { label: 'Pill Capsule', value: 'pill' },
        { label: 'Leaf Diagonal (TL/BR)', value: 'diamond-soft' },
        { label: 'Bevel Cut (TR/BL)', value: 'bevel' },
      ],
      category: 'props',
    },
    {
      name: 'cardStyle',
      label: 'Collection Card Style',
      type: 'select',
      options: [
        { label: 'Elevated Shadow', value: 'elevated' },
        { label: 'Bordered Slate', value: 'bordered' },
        { label: 'Glassmorphic', value: 'glass' },
        { label: 'Minimal Clean', value: 'minimal' },
        { label: 'Neo-Brutalist Bold', value: 'neo-brutalist' },
        { label: 'Soft Tinted Surface', value: 'soft-tint' },
        { label: 'Dark Gold Luxury', value: 'dark-luxury' },
        { label: 'Gradient Accent Frame', value: 'gradient-frame' },
      ],
      category: 'props',
    },
    {
      name: 'hoverEffect',
      label: 'Card Hover Animation',
      type: 'select',
      options: [
        { label: 'Smooth Image Zoom', value: 'zoom' },
        { label: 'Card Float Lift', value: 'lift' },
        { label: 'Zoom + Float Lift', value: 'zoom-lift' },
        { label: 'Emerald Aura Glow', value: 'glow' },
        { label: 'Grayscale to Color Reveal', value: 'grayscale-reveal' },
        { label: 'Soft Fade', value: 'fade' },
        { label: 'None', value: 'none' },
      ],
      category: 'props',
    },
    { name: 'showCta', label: 'Show Explore CTA Text', type: 'boolean', category: 'props' },
    { name: 'ctaText', label: 'Explore CTA Text', type: 'text', category: 'props' },
    {
      name: 'cardSize',
      label: 'Card Aspect & Scale',
      type: 'select',
      options: [
        { label: 'Compact (16:9)', value: 'compact' },
        { label: 'Medium Standard (4:3)', value: 'medium' },
        { label: 'Square (1:1)', value: 'square' },
        { label: 'Large Portrait (3:4)', value: 'large' },
        { label: 'Ultra Cinema (21:9)', value: 'cinema' },
        { label: 'Editorial Tall (2:3)', value: 'tall' },
      ],
      category: 'props',
    },
    {
      name: 'cardWidth',
      label: 'Collection Card Width',
      type: 'select',
      options: [
        { label: 'Auto (Grid Column)', value: '' },
        { label: '200px (Compact)', value: '200px' },
        { label: '240px (Small)', value: '240px' },
        { label: '280px (Medium)', value: '280px' },
        { label: '340px (Wide)', value: '340px' },
        { label: '420px (Showcase)', value: '420px' },
        { label: '100% (Full Width)', value: '100%' },
      ],
      category: 'styles',
    },
    {
      name: 'cardHeight',
      label: 'Collection Card Length / Height',
      type: 'select',
      options: [
        { label: 'Auto (Aspect Ratio)', value: '' },
        { label: '180px (Compact)', value: '180px' },
        { label: '240px (Standard)', value: '240px' },
        { label: '300px (Tall)', value: '300px' },
        { label: '380px (Editorial)', value: '380px' },
        { label: '460px (Hero Card)', value: '460px' },
      ],
      category: 'styles',
    },
    {
      name: 'columns',
      label: 'Columns in Grid',
      type: 'select',
      options: [
        { label: '1 Column', value: 1 },
        { label: '2 Columns', value: 2 },
        { label: '3 Columns', value: 3 },
        { label: '4 Columns', value: 4 },
        { label: '5 Columns', value: 5 },
        { label: '6 Columns', value: 6 },
      ],
      category: 'props',
    },
    {
      name: 'maxItems',
      label: 'Max Categories Shown',
      type: 'select',
      options: [
        { label: '4 Categories', value: 4 },
        { label: '6 Categories', value: 6 },
        { label: '8 Categories', value: 8 },
        { label: '12 Categories', value: 12 },
        { label: '24 Categories', value: 24 },
      ],
      category: 'props',
    },
    {
      name: 'sectionAlign',
      label: 'Section Heading Placing',
      type: 'select',
      options: [
        { label: 'Left Aligned', value: 'left' },
        { label: 'Center Aligned', value: 'center' },
        { label: 'Right Aligned', value: 'right' },
      ],
      category: 'props',
    },
    {
      name: 'cardAlignment',
      label: 'Collection Cards Placing',
      type: 'select',
      options: [
        { label: 'Left / Stretch', value: 'left' },
        { label: 'Centered Showcase', value: 'center' },
        { label: 'Right Aligned', value: 'right' },
      ],
      category: 'props',
    },
    {
      name: 'cardTextAlign',
      label: 'Card Label Text Alignment',
      type: 'select',
      options: [
        { label: 'Left Aligned', value: 'left' },
        { label: 'Centered', value: 'center' },
        { label: 'Right Aligned', value: 'right' },
      ],
      category: 'props',
    },
    {
      name: 'textPlacement',
      label: 'Category Text Placement',
      type: 'select',
      options: [
        { label: 'Overlay Bottom', value: 'overlay-bottom' },
        { label: 'Overlay Center', value: 'overlay-center' },
        { label: 'Overlay Top', value: 'overlay-top' },
        { label: 'Below Image (Clean Card)', value: 'below-image' },
        { label: 'Above Image (Header Top)', value: 'above-image' },
        { label: 'Floating Glass Pill', value: 'floating-pill' },
        { label: 'Side-by-Side (Image + Text)', value: 'side-by-side' },
      ],
      category: 'props',
    },
    {
      name: 'imageFit',
      label: 'Image Fit Mode',
      type: 'select',
      options: [
        { label: 'Cover (Crop to Fill)', value: 'cover' },
        { label: 'Contain (Full Image)', value: 'contain' },
        { label: 'Fill (Stretch)', value: 'fill' },
      ],
      category: 'props',
    },
    {
      name: 'imagePosition',
      label: 'Image Focal Position',
      type: 'select',
      options: [
        { label: 'Center', value: 'center' },
        { label: 'Top', value: 'top' },
        { label: 'Bottom', value: 'bottom' },
        { label: 'Left', value: 'left' },
        { label: 'Right', value: 'right' },
      ],
      category: 'props',
    },
    {
      name: 'overlayOpacity',
      label: 'Image Overlay Darkness',
      type: 'select',
      options: [
        { label: 'None (0%)', value: '0' },
        { label: 'Subtle (25%)', value: '25' },
        { label: 'Balanced (45%)', value: '45' },
        { label: 'Rich (60%)', value: '60' },
        { label: 'Deep (85%)', value: '85' },
      ],
      category: 'props',
    },
    { name: 'showCount', label: 'Show Product Count Badge', type: 'boolean', category: 'props' },
    { name: 'countLabel', label: 'Count Badge Suffix', type: 'text', category: 'props' },
    { name: 'showDescription', label: 'Show Category Description Text', type: 'boolean', category: 'props' },
    { name: 'useLiveCollections', label: 'Auto-Sync Live Seller Collections', type: 'boolean', category: 'props' },
    { name: 'collections', label: 'Product Categories & Photo Showcase', type: 'collections', category: 'props' },
  ],
  dataBindingSlots: ['collections.list'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: ['category-tile'],
  renderer: ({ node, dataContext, activeViewport }) => {
    if (node.props.hide) return null;

    const normalizeColImg = (raw: any): string => {
      if (typeof raw !== 'string') return '';
      const t = raw.trim();
      if (!t) return '';
      if (t.startsWith('uploads/')) return `/${t}`;
      return t;
    };

    const title = node.props.title || 'Curated Guild Collections';
    const subtitle = node.props.subtitle;
    const showHeader = node.props.showHeader !== false;
    const showExploreLink = node.props.showExploreLink !== false;
    const exploreLinkText = node.props.exploreLinkText || 'Explore All Categories →';
    const exploreLinkUrl = node.props.exploreLinkUrl || 'shop.html';
    const maxItems =
      node.props.maxItems !== undefined && Number(node.props.maxItems) > 0
        ? Number(node.props.maxItems)
        : node.dataBinding?.limit && node.dataBinding.limit > 0
          ? Number(node.dataBinding.limit)
          : 12;
    const countLabel = typeof node.props.countLabel === 'string' && node.props.countLabel.trim()
      ? node.props.countLabel.trim()
      : 'Pieces';

    const rawLiveCollections = Array.isArray(dataContext?.collections) ? dataContext.collections : [];
    const liveCollections = rawLiveCollections
      .filter((c: any) => !node.dataBinding?.filter?.featured || Boolean(c?.featured))
      .filter((c: any) => {
        if (!node.dataBinding?.filter?.category) return true;
        const f = String(node.dataBinding.filter.category).toLowerCase();
        return String(c?.title || c?.handle || '').toLowerCase().includes(f);
      });
    const liveProducts = Array.isArray(dataContext?.products) ? dataContext.products : [];
    const fallbackCollections = Array.isArray(collectionListDefinition.defaultProps?.collections)
      ? collectionListDefinition.defaultProps.collections
      : [];
    const propCollections = Array.isArray(node.props.collections) ? node.props.collections : [];

    // Dynamically derive store category collections from live products when DB collections are empty
    const derivedFromProducts = (() => {
      if (liveProducts.length === 0) return [];
      const catMap = new Map<string, { title: string; count: number; imageUrl: string; handle: string }>();
      for (const p of liveProducts) {
        const cat = String(p?.category || 'Featured').trim() || 'Featured';
        const key = cat.toLowerCase();
        const img = normalizeColImg(p?.coverImageUrl || p?.imageUrl || (Array.isArray(p?.images) ? p.images[0] : ''));
        const existing = catMap.get(key);
        if (existing) {
          existing.count += 1;
          if (!existing.imageUrl && img) existing.imageUrl = img;
        } else {
          catMap.set(key, {
            title: cat,
            count: 1,
            imageUrl: img,
            handle: cat.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'featured',
          });
        }
      }
      return Array.from(catMap.values()).map((c) => ({
        id: `cat_${c.handle}`,
        title: c.title,
        handle: c.handle,
        description: `Explore ${c.count} curated ${c.title} ${c.count === 1 ? 'piece' : 'pieces'}`,
        count: c.count,
        imageUrl: c.imageUrl,
        linkUrl: `shop.html?category=${encodeURIComponent(c.title)}`,
      }));
    })();

    const mappedLive = liveCollections.map((c: any) => {
      const cleanDesc = String(c.descriptionHtml || c.description || c.seo?.description || '')
        .replace(/<[^>]*>/g, '')
        .trim();
      const count = c.productsCount ?? c.count ?? (Array.isArray(c.productIds) ? c.productIds.length : 0);
      return {
        id: c.id,
        title: c.title,
        handle: c.handle,
        description: cleanDesc || (count > 0 ? `Explore ${count} curated ${c.title} pieces` : ''),
        count,
        imageUrl: normalizeColImg(c.imageUrl || c.image?.url),
        linkUrl: c.linkUrl || `shop.html?collection=${encodeURIComponent(c.handle || c.id)}`,
        sortOrder: c.sortOrder || 'BEST_SELLING',
        collectionType: c.collectionType || 'SMART',
        featured: Boolean(c.featured),
        seo: c.seo || {},
        metafields: Array.isArray(c.metafields) ? c.metafields : [],
        productIds: Array.isArray(c.productIds) ? c.productIds : [],
        ruleSet: c.ruleSet || null,
      };
    });

    const isArtisanDefaultStore = isArtisanStoreIdentity(dataContext?.store);

    // Filter out default ArtisanCrafts template placeholder cards on non-Artisan tenant storefronts
    const sellerPropCollections = propCollections.filter((pc: any) => {
      if (isArtisanDefaultStore) return true;
      return !isArtisanTemplateCollection(pc);
    });

    // Merge seller Right-Panel edits on top of live collections so uploaded images & custom texts are never overwritten
    const baseLive = mappedLive.length > 0 ? mappedLive : derivedFromProducts;
    let collections: any[];
    if (node.props.useLiveCollections !== false && baseLive.length > 0) {
      const merged = baseLive.map((liveCol: any) => {
        const match = sellerPropCollections.find((pc: any) =>
          (pc.id && liveCol.id && String(pc.id) === String(liveCol.id)) ||
          (pc.handle && liveCol.handle && String(pc.handle).toLowerCase() === String(liveCol.handle).toLowerCase()) ||
          (pc.title && liveCol.title && String(pc.title).trim().toLowerCase() === String(liveCol.title).trim().toLowerCase())
        );
        if (!match) return liveCol;
        const customImg = normalizeColImg(match.imageUrl || match.image?.url);
        return {
          ...liveCol,
          ...match,
          title: match.title || liveCol.title,
          description: match.description !== undefined && match.description !== '' ? match.description : liveCol.description,
          imageUrl: customImg || liveCol.imageUrl,
          linkUrl: match.linkUrl || liveCol.linkUrl,
          count: match.count !== undefined ? match.count : liveCol.count,
          _hasSellerOverride: true,
        };
      });
      // Append only explicit seller-created custom cards (never template placeholders)
      for (const pc of sellerPropCollections) {
        const exists = merged.some((m: any) =>
          (pc.id && m.id && String(pc.id) === String(m.id)) ||
          (pc.title && m.title && String(pc.title).trim().toLowerCase() === String(m.title).trim().toLowerCase())
        );
        if (!exists && pc.title && (pc.isCustom || normalizeColImg(pc.imageUrl || pc.image?.url).startsWith('/uploads/'))) {
          merged.push({
            ...pc,
            imageUrl: normalizeColImg(pc.imageUrl || pc.image?.url),
          });
        }
      }
      collections = merged;
    } else if (sellerPropCollections.length > 0) {
      collections = sellerPropCollections.map((pc: any) => ({
        ...pc,
        imageUrl: normalizeColImg(pc.imageUrl || pc.image?.url),
        description: pc.description || (pc.count ? `Explore ${pc.count} curated ${pc.title} pieces` : ''),
      }));
    } else if (derivedFromProducts.length > 0) {
      collections = derivedFromProducts;
    } else {
      collections = isArtisanDefaultStore ? fallbackCollections : [];
    }
    collections = collections.slice(0, maxItems);

    const showDescription = node.props.showDescription !== false;
    const layout = node.props.layout || 'grid';
    const cardShape = node.props.cardShape || 'rounded-2xl';
    const cardSize = node.props.cardSize || 'medium';
    const columns = Number(node.props.columns) || 3;
    const showCount = node.props.showCount !== false;
    const sectionAlign = node.props.sectionAlign || node.styles?.textAlign || 'left';
    const cardAlignment = node.props.cardAlignment || node.props.cardPosition || 'left';
    const cardTextAlign = node.props.cardTextAlign || (cardShape === 'circle' ? 'center' : sectionAlign);
    const textPlacement = node.props.textPlacement || 'overlay-bottom';
    const overlayOpacityNum = Math.min(100, Math.max(0, Number(node.props.overlayOpacity ?? 60)));
    const effectiveViewport = activeViewport as string | undefined;

    const cardTextAlignClass =
      cardTextAlign === 'center' ? 'text-center items-center' : cardTextAlign === 'right' ? 'text-right items-end' : 'text-left items-start';
    const gridJustifyClass =
      cardAlignment === 'center' ? 'justify-items-center justify-center' : cardAlignment === 'right' ? 'justify-items-end justify-end' : 'justify-items-stretch justify-start';
    const rowJustifyClass =
      cardAlignment === 'center' ? 'justify-center' : cardAlignment === 'right' ? 'justify-end' : 'justify-start';
    const overlayVerticalClass =
      textPlacement === 'overlay-top' ? 'justify-start' : textPlacement === 'overlay-center' ? 'justify-center' : 'justify-end';

    const shapeClass =
      cardShape === 'circle'
        ? 'rounded-full aspect-square text-center'
        : cardShape === 'pill'
        ? 'rounded-full'
        : cardShape === 'rounded-none'
        ? 'rounded-none'
        : cardShape === 'rounded-xl'
        ? 'rounded-xl'
        : cardShape === 'squircle'
        ? 'rounded-3xl'
        : cardShape === 'arched'
        ? 'rounded-t-full rounded-b-xl'
        : cardShape === 'diamond-soft'
        ? 'rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md'
        : cardShape === 'bevel'
        ? 'rounded-tr-3xl rounded-bl-3xl rounded-tl-md rounded-br-md'
        : 'rounded-2xl';

    const aspectClass =
      cardShape === 'circle'
        ? 'aspect-square'
        : cardSize === 'compact'
        ? 'aspect-[16/9]'
        : cardSize === 'cinema'
        ? 'aspect-[21/9]'
        : cardSize === 'tall'
        ? 'aspect-[2/3]'
        : cardSize === 'square'
        ? 'aspect-square'
        : cardSize === 'large'
        ? 'aspect-[3/4]'
        : 'aspect-[4/3]';

    const colClass =
      effectiveViewport === 'mobile'
        ? 'grid-cols-1'
        : effectiveViewport === 'tablet'
          ? columns === 1 ? 'grid-cols-1' : 'grid-cols-2'
          : columns === 1
            ? 'grid-cols-1'
            : columns === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : columns === 4
                ? 'grid-cols-2 md:grid-cols-4'
                : columns === 5
                  ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
                  : columns === 6
                    ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-6'
                    : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3';

    const customStyles = stripOuterLayoutStyles(
      convertStylesToCss({
        borderRadius: node.styles.borderRadius || 'var(--radius-card, 12px)',
        boxShadow: node.styles.boxShadow || 'var(--shadow-card, 0 4px 6px rgba(0,0,0,0.4))',
        ...node.styles,
      })
    );
    const colCardStyleProp = node.props.cardStyle || 'elevated';
    const colCardStyleClass =
      colCardStyleProp === 'minimal'
        ? 'border-transparent shadow-none'
        : colCardStyleProp === 'glass'
          ? 'backdrop-blur-md border-white/20 shadow-lg bg-slate-900/50'
          : colCardStyleProp === 'bordered'
            ? 'border-slate-700 shadow-sm'
            : colCardStyleProp === 'neo-brutalist'
              ? 'border-2 border-slate-950 dark:border-white shadow-[4px_4px_0px_0px_rgba(16,185,129,0.9)]'
              : colCardStyleProp === 'soft-tint'
                ? 'border-emerald-500/25 bg-emerald-950/20 shadow-md'
                : colCardStyleProp === 'dark-luxury'
                  ? 'border-amber-500/40 bg-slate-950 shadow-[0_12px_32px_rgba(0,0,0,0.65)]'
                  : colCardStyleProp === 'gradient-frame'
                    ? 'border-2 border-emerald-400/60 shadow-[0_0_24px_rgba(16,185,129,0.2)]'
                    : 'border-slate-800 shadow-xl';
    const shapeInlineStyle: React.CSSProperties =
      cardShape === 'circle'
        ? { borderRadius: '9999px', aspectRatio: '1 / 1' }
        : cardShape === 'pill'
          ? { borderRadius: '9999px' }
          : cardShape === 'rounded-none'
            ? { borderRadius: '0px' }
            : cardShape === 'rounded-xl'
              ? { borderRadius: '12px' }
              : cardShape === 'squircle'
                ? { borderRadius: '28px' }
                : cardShape === 'arched'
                  ? { borderRadius: '9999px 9999px 14px 14px' }
                  : cardShape === 'diamond-soft'
                    ? { borderRadius: '28px 6px 28px 6px' }
                    : cardShape === 'bevel'
                      ? { borderRadius: '6px 28px 6px 28px' }
                      : { borderRadius: '16px' };
    const aspectInlineStyle: React.CSSProperties =
      cardShape === 'circle'
        ? { aspectRatio: '1 / 1' }
        : cardSize === 'compact'
          ? { aspectRatio: '16 / 9' }
          : cardSize === 'cinema'
            ? { aspectRatio: '21 / 9' }
            : cardSize === 'tall'
              ? { aspectRatio: '2 / 3' }
              : cardSize === 'square'
                ? { aspectRatio: '1 / 1' }
                : cardSize === 'large'
                  ? { aspectRatio: '3 / 4' }
                  : { aspectRatio: '4 / 3' };
    const colHoverEffectProp = node.props.hoverEffect || 'zoom';
    const colHoverCardCls =
      colHoverEffectProp === 'lift'
        ? 'hover:-translate-y-1.5 transition-all duration-300'
        : colHoverEffectProp === 'zoom-lift'
          ? 'hover:-translate-y-1.5 shadow-lg hover:shadow-2xl transition-all duration-300'
          : colHoverEffectProp === 'glow'
            ? 'hover:shadow-[0_0_26px_rgba(16,185,129,0.35)] hover:border-emerald-400/70 transition-all duration-300'
            : '';
    const colImgHoverCls =
      colHoverEffectProp === 'none'
        ? ''
        : colHoverEffectProp === 'fade'
          ? 'group-hover:opacity-80 transition-opacity duration-300'
          : colHoverEffectProp === 'grayscale-reveal'
            ? 'grayscale group-hover:grayscale-0 group-hover:scale-105 transition-all duration-500'
            : colHoverEffectProp === 'zoom' || colHoverEffectProp === 'zoom-lift'
              ? 'group-hover:scale-105 transition-transform duration-500'
              : '';
    const colShowCta = node.props.showCta !== false;
    const colCtaText = node.props.ctaText || 'Explore →';

    const cardSurfaceStyle: React.CSSProperties = {
      ...shapeInlineStyle,
      ...(node.styles?.cardBgColor ? { backgroundColor: node.styles.cardBgColor } : {}),
      ...(node.styles?.cardBorderColor ? { borderColor: node.styles.cardBorderColor } : {}),
      ...(node.styles?.cardBorderWidth ? { borderWidth: node.styles.cardBorderWidth as any, borderStyle: 'solid' as const } : {}),
      ...(node.styles?.cardRadius ? { borderRadius: node.styles.cardRadius } : {}),
      ...(node.styles?.cardShadow ? { boxShadow: node.styles.cardShadow } : {}),
      ...(node.styles?.cardPadding ? { padding: node.styles.cardPadding } : {}),
      ...(node.styles?.cardWidth || node.props.cardWidth ? { width: node.styles?.cardWidth || node.props.cardWidth, maxWidth: '100%' } : {}),
      ...(node.styles?.cardHeight || node.props.cardHeight ? { minHeight: node.styles?.cardHeight || node.props.cardHeight } : {}),
      ...(node.styles?.cardColor ? { color: node.styles.cardColor } : {}),
    };
    const gridGapStyle: React.CSSProperties | undefined = node.styles?.gap ? { gap: node.styles.gap } : undefined;
    const imgFit = node.props.imageFit || node.styles?.objectFit || 'cover';
    const imgPos = node.props.imagePosition || node.styles?.objectPosition || 'center';
    const headingTypoStyle: React.CSSProperties = {
      ...(node.styles?.headingColor ? { color: node.styles.headingColor } : {}),
      ...(node.styles?.fontFamily ? { fontFamily: node.styles.fontFamily } : {}),
      ...(node.styles?.textTransform ? { textTransform: node.styles.textTransform as any } : {}),
      ...(node.styles?.letterSpacing ? { letterSpacing: node.styles.letterSpacing } : {}),
    };
    const opStrong = (overlayOpacityNum / 100).toFixed(2);
    const opMid = ((overlayOpacityNum * 0.45) / 100).toFixed(2);
    const scrimStyle: React.CSSProperties =
      textPlacement === 'overlay-top'
        ? {
            background: `linear-gradient(to bottom, rgba(2,6,23,${opStrong}) 0%, rgba(2,6,23,${opMid}) 55%, rgba(2,6,23,0.05) 100%)`,
          }
        : textPlacement === 'overlay-center'
          ? {
              background: `linear-gradient(to bottom, rgba(2,6,23,${opMid}) 0%, rgba(2,6,23,${opStrong}) 50%, rgba(2,6,23,${opMid}) 100%)`,
            }
          : {
              background: `linear-gradient(to top, rgba(2,6,23,${opStrong}) 0%, rgba(2,6,23,${opMid}) 50%, rgba(2,6,23,0.05) 100%)`,
            };

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type={node.type}
        data-use-live-collections={String(node.props.useLiveCollections !== false)}
        data-show-count={String(showCount)}
        data-show-description={String(showDescription)}
        data-count-label={countLabel}
        data-layout={layout}
        data-text-placement={textPlacement}
        data-card-shape={cardShape}
        data-card-size={cardSize}
        data-max-items={String(maxItems)}
        style={customStyles}
        className="w-full py-12 px-4 sm:px-6 overflow-hidden"
      >
        <div className="max-w-6xl mx-auto space-y-6">
          {showHeader && (
            <div className={`flex flex-col ${sectionAlign === 'center' ? 'items-center text-center' : sectionAlign === 'right' ? 'items-end text-right' : 'sm:flex-row sm:items-end justify-between'} gap-2 border-b border-slate-200 dark:border-slate-800 pb-3`}>
              <div>
                <h2
                  className="font-heading text-xl sm:text-2xl font-bold tracking-tight break-words"
                  style={{ color: node.styles?.headingColor || 'var(--color-text, #111827)', ...headingTypoStyle }}
                >
                  {title}
                </h2>
                {subtitle && (
                  <p
                    className="text-xs mt-1"
                    style={{ color: node.styles?.mutedColor || node.styles?.textColor || 'var(--color-muted, #64748B)' }}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
              {showExploreLink && (
                <a
                  href={exploreLinkUrl}
                  className="text-xs hover:underline font-semibold shrink-0"
                  style={{ color: node.styles?.accentColor || 'var(--color-accent, #10B981)' }}
                >
                  {exploreLinkText}
                </a>
              )}
            </div>
          )}

          {collections.length === 0 ? (
            <div data-collections-container="true" className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No collections published for this store yet.
            </div>
          ) : layout === 'pills' || layout === 'compact-chips' ? (
            <div className={`flex flex-wrap gap-2.5 ${rowJustifyClass}`} style={gridGapStyle} data-collections-container="true">
              {collections.map((col: any, idx: number) => (
                <a
                  key={col.id || idx}
                  href={col.linkUrl || `shop.html?category=${encodeURIComponent(col.title)}`}
                  style={cardSurfaceStyle}
                  className={`sovereign-card ${layout === 'compact-chips' ? 'px-3 py-1.5 text-[11px]' : 'px-4 py-2 text-xs'} rounded-full border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 hover:bg-emerald-500 hover:text-slate-950 font-semibold transition-all flex items-center gap-2 group cursor-pointer`}
                >
                  {col.imageUrl && (
                    <img
                      src={col.imageUrl}
                      alt={col.title}
                      style={{ objectFit: imgFit as any, objectPosition: imgPos }}
                      className="w-5 h-5 rounded-full object-cover shrink-0"
                    />
                  )}
                  <span style={{ color: node.styles?.cardColor || node.styles?.headingColor || undefined }}>{col.title}</span>
                  {showCount && col.count !== undefined && (
                    <span
                      className="sovereign-badge-tag bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] px-2 py-0.5 rounded-full font-mono"
                      style={{
                        backgroundColor: node.styles?.badgeBgColor || undefined,
                        color: node.styles?.badgeColor || undefined,
                      }}
                    >
                      {col.count}
                    </span>
                  )}
                </a>
              ))}
            </div>
          ) : layout === 'circular-avatars' ? (
            <div className={`grid ${effectiveViewport === 'mobile' ? 'grid-cols-2' : effectiveViewport === 'tablet' ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-6'} gap-4 ${gridJustifyClass}`} style={gridGapStyle} data-collections-container="true">
              {collections.map((col: any, idx: number) => (
                <a
                  key={col.id || idx}
                  href={col.linkUrl || `shop.html?category=${encodeURIComponent(col.title)}`}
                  className={`flex flex-col ${cardTextAlignClass} gap-2 group cursor-pointer`}
                >
                  <div
                    style={cardSurfaceStyle}
                    className="sovereign-card w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 border-slate-200 dark:border-slate-800 group-hover:border-emerald-500 shadow-xl bg-slate-100 dark:bg-slate-950 relative"
                  >
                    {col.imageUrl ? (
                      <img
                        src={col.imageUrl}
                        alt={col.title}
                        style={{ objectFit: imgFit as any, objectPosition: imgPos }}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      />
                    ) : (
                      <ImagePlaceholder label={col.title} className="w-full h-full" />
                    )}
                  </div>
                  <span
                    className="text-xs font-semibold group-hover:text-emerald-500 transition-colors"
                    style={{ color: node.styles?.headingColor || node.styles?.cardColor || 'var(--color-text, #111827)' }}
                  >
                    {col.title}
                  </span>
                  {showDescription && col.description && (
                    <span
                      className="text-[10px] leading-snug line-clamp-2"
                      style={{ color: node.styles?.mutedColor || 'var(--color-muted, #64748B)' }}
                    >
                      {col.description}
                    </span>
                  )}
                  {showCount && col.count !== undefined && (
                    <span
                      className="text-[10px] font-mono -mt-1"
                      style={{ color: node.styles?.badgeColor || node.styles?.accentColor || 'var(--color-muted, #64748B)' }}
                    >
                      {col.count} {countLabel}
                    </span>
                  )}
                </a>
              ))}
            </div>
          ) : layout === 'minimal-list' ? (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden" data-collections-container="true">
              {collections.map((col: any, idx: number) => (
                <a
                  key={col.id || idx}
                  href={col.linkUrl || `shop.html?category=${encodeURIComponent(col.title)}`}
                  style={cardSurfaceStyle}
                  className={`sovereign-card flex items-center justify-between gap-4 p-4 bg-white/80 dark:bg-slate-900/60 hover:bg-emerald-500/5 transition-colors cursor-pointer group ${colHoverCardCls}`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    {col.imageUrl && (
                      <img
                        src={col.imageUrl}
                        alt={col.title}
                        style={{ objectFit: imgFit as any, objectPosition: imgPos }}
                        className={`w-14 h-14 ${shapeClass} object-cover shrink-0 border border-slate-200 dark:border-slate-700 ${colImgHoverCls}`}
                      />
                    )}
                    <div className="min-w-0">
                      <h3 className="font-heading font-bold text-sm sm:text-base group-hover:text-emerald-500 transition-colors truncate" style={{ color: node.styles?.headingColor || node.styles?.cardColor || undefined }}>
                        {col.title}
                      </h3>
                      {showDescription && col.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{col.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {showCount && col.count !== undefined && (
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {col.count} {countLabel}
                      </span>
                    )}
                    {colShowCta && <span className="text-xs font-semibold text-emerald-500">{colCtaText}</span>}
                  </div>
                </a>
              ))}
            </div>
          ) : layout !== 'cards-overlay' && layout !== 'bento-spotlight' && (textPlacement === 'below-image' || textPlacement === 'above-image' || textPlacement === 'side-by-side' || layout === 'editorial-split') ? (
            <div
              className={
                layout === 'carousel'
                  ? 'flex overflow-x-auto snap-x snap-mandatory gap-4 sm:gap-6 pb-2 no-scrollbar'
                  : `grid ${colClass} gap-4 sm:gap-6 ${gridJustifyClass}`
              }
              style={gridGapStyle}
              data-collections-container="true"
            >
              {collections.map((col: any, idx: number) => {
                const isSideSplit = textPlacement === 'side-by-side' || layout === 'editorial-split';
                const isAboveImg = textPlacement === 'above-image' && !isSideSplit;
                const mediaBox = (
                  <div
                    style={isSideSplit ? undefined : aspectInlineStyle}
                    className={`relative ${isSideSplit ? (effectiveViewport === 'mobile' ? 'w-full aspect-[16/10]' : 'w-full sm:w-[42%] aspect-[4/3] sm:aspect-auto sm:min-h-[170px]') : `w-full ${aspectClass}`} overflow-hidden bg-slate-100 dark:bg-slate-950 shrink-0`}
                  >
                    {col.imageUrl ? (
                      <img
                        src={col.imageUrl}
                        alt={col.title}
                        style={{ objectFit: imgFit as any, objectPosition: imgPos }}
                        className={`w-full h-full object-cover ${colImgHoverCls}`}
                      />
                    ) : (
                      <ImagePlaceholder label={col.title} className="w-full h-full" />
                    )}
                  </div>
                );
                const contentBox = (
                  <div className={`p-4 space-y-1.5 flex flex-col flex-1 justify-center ${cardTextAlignClass}`}>
                    {col.badgeText && (
                      <span
                        className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600"
                        style={{
                          backgroundColor: node.styles?.badgeBgColor || undefined,
                          color: node.styles?.badgeColor || node.styles?.accentColor || undefined,
                        }}
                      >
                        {col.badgeText}
                      </span>
                    )}
                    <h3
                      className="font-heading font-bold text-base sm:text-lg group-hover:text-emerald-600 transition-colors break-words w-full"
                      style={{ color: node.styles?.headingColor || node.styles?.cardColor || 'var(--color-text, #111827)' }}
                    >
                      {col.title}
                    </h3>
                    {showDescription && col.description && (
                      <p
                        className="text-xs break-words leading-snug w-full"
                        style={{ color: node.styles?.mutedColor || node.styles?.textColor || 'var(--color-muted, #475569)' }}
                      >
                        {col.description}
                      </p>
                    )}
                    {(showCount && col.count !== undefined) || colShowCta ? (
                      <div className={`flex flex-wrap items-center gap-2 w-full pt-1.5 ${cardTextAlign === 'center' ? 'justify-center' : cardTextAlign === 'right' ? 'justify-end' : 'justify-between'}`}>
                        {showCount && col.count !== undefined && (
                          <span
                            className="sovereign-badge-tag text-[11px] font-mono inline-flex items-center whitespace-nowrap shrink-0 px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700"
                            style={{
                              backgroundColor: node.styles?.badgeBgColor || undefined,
                              color: node.styles?.badgeColor || node.styles?.accentColor || 'var(--color-accent, #10B981)',
                              borderColor: node.styles?.badgeBorderColor || undefined,
                            }}
                          >
                            {col.count} {countLabel}
                          </span>
                        )}
                        {colShowCta && (
                          <span
                            className="text-xs font-semibold text-emerald-500 group-hover:underline whitespace-nowrap shrink-0"
                            style={{ color: node.styles?.accentColor || undefined }}
                          >
                            {colCtaText}
                          </span>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
                return (
                <a
                  key={col.id || idx}
                  href={col.linkUrl || `shop.html?category=${encodeURIComponent(col.title)}`}
                  style={cardSurfaceStyle}
                  className={`sovereign-card group ${shapeClass} overflow-hidden border ${colCardStyleClass} ${colHoverCardCls} ${
                    layout === 'carousel' ? 'min-w-[260px] sm:min-w-[300px] snap-start shrink-0' : 'w-full min-w-0'
                  } ${
                    cardAlignment === 'center' || cardAlignment === 'right' ? 'max-w-[280px]' : ''
                  } bg-white dark:bg-slate-900 flex ${isSideSplit ? (effectiveViewport === 'mobile' ? 'flex-col' : 'flex-col sm:flex-row items-stretch') : 'flex-col'} cursor-pointer transition-all`}
                >
                  {isAboveImg ? (
                    <>
                      {contentBox}
                      {mediaBox}
                    </>
                  ) : (
                    <>
                      {mediaBox}
                      {contentBox}
                    </>
                  )}
                </a>
                );
              })}
            </div>
          ) : (
            <div
              className={
                layout === 'carousel'
                  ? 'flex overflow-x-auto snap-x snap-mandatory gap-4 sm:gap-6 pb-2 no-scrollbar'
                  : `grid ${colClass} gap-4 sm:gap-6 ${gridJustifyClass}`
              }
              style={gridGapStyle}
              data-collections-container="true"
            >
              {collections.map((col: any, idx: number) => (
                <a
                  key={col.id || idx}
                  href={col.linkUrl || `shop.html?category=${encodeURIComponent(col.title)}`}
                  data-surface-tone="dark"
                  data-seller-custom={col._hasSellerOverride || col.isCustom || Boolean(col.imageUrl && String(col.imageUrl).includes('/uploads/')) ? 'true' : undefined}
                  style={{ ...aspectInlineStyle, ...cardSurfaceStyle }}
                  className={`sovereign-card sovereign-overlay-card group relative ${shapeClass} overflow-hidden border ${colCardStyleClass} ${colHoverCardCls} ${
                    layout === 'carousel' ? 'min-w-[260px] sm:min-w-[300px] snap-start shrink-0' : 'w-full'
                  } ${
                    layout === 'bento-spotlight' && idx === 0 ? 'sm:col-span-2 sm:row-span-2' : ''
                  } ${
                    cardAlignment === 'center' || cardAlignment === 'right' ? 'max-w-[280px]' : ''
                  } ${aspectClass} bg-slate-950 flex flex-col ${overlayVerticalClass} ${textPlacement === 'floating-pill' ? 'p-3 sm:p-4' : 'p-5 sm:p-6'} cursor-pointer transition-all`}
                >
                  {col.imageUrl ? (
                    <img
                      src={col.imageUrl}
                      alt={col.title}
                      style={{ objectFit: imgFit as any, objectPosition: imgPos }}
                      className={`absolute inset-0 w-full h-full object-cover ${layout === 'cards-overlay' ? 'opacity-90' : 'opacity-80'} ${colImgHoverCls}`}
                    />
                  ) : (
                    <ImagePlaceholder label={col.title} className="absolute inset-0 w-full h-full" />
                  )}
                  <div className="absolute inset-0 pointer-events-none" style={scrimStyle} />
                  <div className={`relative z-10 space-y-1 flex flex-col ${cardTextAlignClass} ${
                    textPlacement === 'floating-pill' ? 'bg-slate-950/75 backdrop-blur-md border border-white/15 rounded-2xl p-3.5 shadow-xl' : ''
                  }`}>
                    {col.badgeText && (
                      <span
                        className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300"
                        style={{
                          backgroundColor: node.styles?.badgeBgColor || undefined,
                          color: node.styles?.badgeColor || node.styles?.accentColor || undefined,
                        }}
                      >
                        {col.badgeText}
                      </span>
                    )}
                    <h3
                      className="font-heading font-bold text-base sm:text-lg text-white group-hover:text-emerald-300 transition-colors break-words w-full"
                      style={{ color: node.styles?.headingColor || node.styles?.cardColor || undefined }}
                    >
                      {col.title}
                    </h3>
                    {showDescription && col.description && (
                      <p
                        className="text-[11px] text-slate-200 break-words leading-snug w-full"
                        style={{ color: node.styles?.textColor || undefined }}
                      >
                        {col.description}
                      </p>
                    )}
                    {(showCount && col.count !== undefined) || colShowCta ? (
                      <div className={`flex items-center gap-3 w-full pt-0.5 ${cardTextAlign === 'center' ? 'justify-center' : cardTextAlign === 'right' ? 'justify-end' : 'justify-between'}`}>
                        {showCount && col.count !== undefined && (
                          <span
                            className="sovereign-badge-tag text-xs text-emerald-400 font-mono inline-block bg-slate-950/70 px-2 py-0.5 rounded border border-slate-800"
                            style={{
                              backgroundColor: node.styles?.badgeBgColor || undefined,
                              color: node.styles?.badgeColor || node.styles?.accentColor || undefined,
                              borderColor: node.styles?.badgeBorderColor || undefined,
                            }}
                          >
                            {col.count} {countLabel}
                          </span>
                        )}
                        {colShowCta && (
                          <span
                            className="text-xs font-semibold text-white/90 group-hover:text-emerald-300 transition-colors"
                            style={{ color: node.styles?.accentColor || undefined }}
                          >
                            {colCtaText}
                          </span>
                        )}
                      </div>
                    ) : null}
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    if (node.props.hide) return '';

    const title = node.props.title || 'Curated Guild Collections';
    const subtitleText = node.props.subtitle || '';
    const subtitle = subtitleText
      ? `<p class="text-xs text-slate-400 mt-1" style="${node.styles?.mutedColor ? `color:${node.styles.mutedColor};` : ''}">${subtitleText}</p>`
      : '';
    const collections =
      Array.isArray(node.props.collections) && node.props.collections.length > 0
        ? node.props.collections
        : Array.isArray(collectionListDefinition.defaultProps?.collections)
        ? collectionListDefinition.defaultProps.collections
        : [];
    const layout = node.props.layout || 'grid';
    const cardShape = node.props.cardShape || 'rounded-2xl';
    const cardSize = node.props.cardSize || 'medium';
    const columns = Number(node.props.columns) || 3;
    const showCount = node.props.showCount !== false;
    const showDescription = Boolean(node.props.showDescription);
    const secAlign = node.props.sectionAlign || node.styles?.textAlign || 'left';
    const cardAlignment = node.props.cardAlignment || node.props.cardPosition || 'left';
    const cardTextAlign = node.props.cardTextAlign || (cardShape === 'circle' ? 'center' : secAlign);
    const rowJustify = cardAlignment === 'center' ? 'justify-center' : cardAlignment === 'right' ? 'justify-end' : 'justify-start';
    const gridJustify = cardAlignment === 'center' ? 'justify-items-center' : cardAlignment === 'right' ? 'justify-items-end' : '';
    const cardStParts: string[] = [];
    if (node.styles?.cardBgColor) cardStParts.push(`background-color:${node.styles.cardBgColor}`);
    if (node.styles?.cardBorderColor) cardStParts.push(`border-color:${node.styles.cardBorderColor}`);
    if (node.styles?.cardRadius) cardStParts.push(`border-radius:${node.styles.cardRadius}`);
    if (node.styles?.cardShadow) cardStParts.push(`box-shadow:${node.styles.cardShadow}`);
    if (node.styles?.cardPadding) cardStParts.push(`padding:${node.styles.cardPadding}`);
    const cardInline = cardStParts.join(';');
    const secBg = node.styles?.backgroundColor ? `background-color:${node.styles.backgroundColor};` : '';
    const hColor = node.styles?.headingColor ? `color:${node.styles.headingColor};` : '';

    const shapeClass =
      cardShape === 'circle'
        ? 'rounded-full aspect-square text-center'
        : cardShape === 'squircle'
        ? 'rounded-3xl'
        : cardShape === 'arched'
        ? 'rounded-t-full rounded-b-xl'
        : 'rounded-2xl';

    const colClass =
      columns === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : columns === 4
        ? 'grid-cols-2 md:grid-cols-4'
        : columns === 6
        ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-6'
        : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3';

    const headerHtml = `<div class="border-b border-slate-800 pb-3 flex flex-col ${secAlign === 'center' ? 'items-center text-center' : secAlign === 'right' ? 'items-end text-right' : 'sm:flex-row sm:justify-between sm:items-end'} gap-2"><div><h2 class="text-2xl font-bold text-white" style="${hColor}">${title}</h2>${subtitle}</div><a href="shop.html" class="text-xs text-emerald-400 hover:underline" style="${node.styles?.accentColor ? `color:${node.styles.accentColor};` : ''}">Explore All Categories →</a></div>`;

    if (layout === 'pills' || layout === 'compact-chips') {
      const pills = collections
        .map(
          (c: any) =>
            `<a href="${c.linkUrl || `shop.html?category=${encodeURIComponent(c.title)}`}" style="${cardInline}" class="sovereign-card ${layout === 'compact-chips' ? 'px-3 py-1.5 text-[11px]' : 'px-4 py-2 text-xs'} rounded-full border border-slate-800 bg-slate-900/60 hover:bg-emerald-500 hover:text-slate-950 text-slate-200 font-semibold transition-all inline-flex items-center gap-2">${c.title} ${
              showCount && c.count !== undefined ? `<span class="bg-slate-800 text-slate-400 text-[10px] px-2 py-0.5 rounded-full font-mono">${c.count}</span>` : ''
            }</a>`
        )
        .join('');
      return `<section class="collections py-12 px-6" style="${secBg}"><div class="max-w-6xl mx-auto space-y-6">${headerHtml}<div class="flex flex-wrap gap-2.5 ${rowJustify}">${pills}</div></div></section>`;
    }

    if (layout === 'circular-avatars') {
      const avatars = collections
        .map(
          (c: any) =>
            `<a href="${c.linkUrl || `shop.html?category=${encodeURIComponent(c.title)}`}" class="flex flex-col items-center gap-2 text-center group cursor-pointer"><div style="${cardInline}" class="sovereign-card w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 border-slate-800 group-hover:border-emerald-500 shadow-xl bg-slate-950"><img src="${c.imageUrl || 'assets/images/placeholder.svg'}" alt="${c.title}" class="w-full h-full object-cover group-hover:scale-110 transition-transform" /></div><span class="text-xs font-semibold text-white" style="${hColor}">${c.title}</span>${
              showCount && c.count !== undefined ? `<span class="text-[10px] text-slate-400 font-mono">${c.count} Items</span>` : ''
            }</a>`
        )
        .join('');
      return `<section class="collections py-12 px-6" style="${secBg}"><div class="max-w-6xl mx-auto space-y-6">${headerHtml}<div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 ${gridJustify}">${avatars}</div></div></section>`;
    }

    const colHover = node.props.hoverEffect === 'lift' ? 'hover:-translate-y-1' : node.props.hoverEffect === 'none' ? '' : '';
    const imgHover = node.props.hoverEffect === 'none' ? '' : node.props.hoverEffect === 'fade' ? 'group-hover:opacity-90' : 'group-hover:scale-105';
    const colStyle = node.props.cardStyle || 'elevated';
    const colCardClass = colStyle === 'minimal' ? 'border-transparent shadow-none' : colStyle === 'glass' ? 'backdrop-blur-md border-white/15 shadow-lg' : colStyle === 'bordered' ? 'border-slate-700 shadow-sm' : 'border-slate-800 shadow-xl';
    const isBelowImage = node.props.textPlacement === 'below-image';
    const overlayAlpha = Number(node.props.overlayOpacity) >= 0 ? Number(node.props.overlayOpacity) / 100 : 0.65;
    const aspectCls =
      cardSize === 'compact'
        ? 'aspect-[16/9]'
        : cardSize === 'square'
          ? 'aspect-square'
          : cardSize === 'large'
            ? 'aspect-[3/4]'
            : 'aspect-[4/3]';
    const ctaText = node.props.ctaText || 'Explore →';
    const showCta = node.props.showCta !== false;

    const cards = collections
      .map((c: any) => {
        const href = c.linkUrl || `shop.html?category=${encodeURIComponent(c.title)}`;
        if (isBelowImage) {
          return `<a href="${href}" style="${cardInline}" class="sovereign-card group ${shapeClass} overflow-hidden border ${colCardClass} ${colHover} w-full ${cardAlignment === 'center' || cardAlignment === 'right' ? 'max-w-sm' : ''} bg-slate-900 flex flex-col cursor-pointer transition-all text-${cardTextAlign}"><div class="${aspectCls} w-full overflow-hidden bg-slate-950"><img src="${c.imageUrl || 'assets/images/placeholder.svg'}" alt="${c.title}" class="w-full h-full object-cover ${imgHover} transition-transform duration-300" /></div><div class="p-4 space-y-1.5"><h3 class="font-bold text-base text-white group-hover:text-emerald-300 transition-colors" style="${hColor}">${c.title}</h3>${showDescription && c.description ? `<p class="text-xs text-slate-300 leading-snug">${c.description}</p>` : ''}<div class="flex items-center justify-between pt-1">${showCount && c.count !== undefined ? `<span class="text-[11px] text-emerald-400 font-mono">${c.count} Pieces</span>` : '<span></span>'}${showCta ? `<span class="text-xs font-semibold text-emerald-400">${ctaText}</span>` : ''}</div></div></a>`;
        }
        return `<a href="${href}" data-surface-tone="dark" style="${cardInline}" class="sovereign-card sovereign-overlay-card group relative ${shapeClass} overflow-hidden border ${colCardClass} ${colHover} w-full min-h-[240px] ${cardAlignment === 'center' || cardAlignment === 'right' ? 'max-w-sm' : ''} ${aspectCls} bg-slate-950 flex flex-col justify-end p-6 cursor-pointer transition-all text-${cardTextAlign}"><img src="${c.imageUrl || 'assets/images/placeholder.svg'}" alt="${c.title}" class="absolute inset-0 w-full h-full object-cover ${layout === 'cards-overlay' ? 'opacity-85' : 'opacity-70'} ${imgHover} group-hover:opacity-90 transition-all duration-300" /><div class="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" style="opacity:${overlayAlpha};"></div><div class="relative z-10 space-y-1.5"><h3 class="font-bold text-lg text-white group-hover:text-emerald-300 transition-colors" style="${hColor}">${c.title}</h3>${showDescription && c.description ? `<p class="text-[11px] text-slate-200 leading-snug">${c.description}</p>` : ''}<div class="flex items-center justify-between gap-2 pt-0.5">${showCount && c.count !== undefined ? `<span class="text-xs text-emerald-400 font-mono inline-block bg-slate-950/75 px-2 py-0.5 rounded border border-slate-800">${c.count} Pieces</span>` : '<span></span>'}${showCta ? `<span class="text-xs font-semibold text-white/90 group-hover:text-emerald-300 transition-colors">${ctaText}</span>` : ''}</div></div></a>`;
      })
      .join('');

    return `<section class="collections py-12 px-6" style="${secBg}"><div class="max-w-6xl mx-auto space-y-6">${headerHtml}<div class="grid ${colClass} gap-6 ${gridJustify}">${cards}</div></div></section>`;
  },
};

// ==============================================================================
// 11. CATEGORY TILE
// ==============================================================================
export const categoryTileDefinition: ComponentDefinition = {
  type: 'category-tile',
  label: 'Category Tile',
  category: 'commerce',
  defaultProps: {
    title: 'Brassware & Urlis',
    linkUrl: 'shop.html?category=Brassware',
    icon: '🪔',
    shape: 'rounded-xl',
    size: 'md',
    hide: false,
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    borderRadius: '12px',
    padding: '16px',
  },
  editableControls: [
    { name: 'title', label: 'Category Label', type: 'text', category: 'props' },
    { name: 'linkUrl', label: 'Link URL', type: 'text', category: 'props' },
    { name: 'icon', label: 'Icon Emoji', type: 'text', category: 'props' },
    { name: 'imageUrl', label: 'Photo Category Image URL', type: 'image', category: 'props' },
    {
      name: 'shape',
      label: 'Shape',
      type: 'select',
      options: [
        { label: 'Rounded Box', value: 'rounded-xl' },
        { label: 'Pill Capsule', value: 'pill' },
        { label: 'Circle Icon', value: 'circle' },
      ],
      category: 'props',
    },
    { name: 'hide', label: 'Hide Tile', type: 'boolean', category: 'props' },
    {
      name: 'hoverEffect',
      label: 'Hover Animation',
      type: 'select',
      options: [
        { label: 'Float Lift', value: 'lift' },
        { label: 'Image Zoom', value: 'zoom' },
        { label: 'None', value: 'none' },
      ],
      category: 'props',
    },
    {
      name: 'size',
      label: 'Tile Size',
      type: 'select',
      options: [
        { label: 'Small', value: 'sm' },
        { label: 'Medium', value: 'md' },
        { label: 'Large', value: 'lg' },
      ],
      category: 'props',
      defaultValue: 'md',
    },
    { name: 'showItemCount', label: 'Show Item Count', type: 'boolean', category: 'props' },
    { name: 'itemCount', label: 'Item Count', type: 'number', category: 'props' },
  ],
  dataBindingSlots: ['category.title'],
  allowedParents: ['collection-list', 'grid-container', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext }) => {
    if (node.props.hide) return null;

    const title = node.props.title || 'Category';
    const icon = node.props.icon || '🏷️';
    const imageUrl = node.props.imageUrl;
    const shape = node.props.shape || 'rounded-xl';
    const size = node.props.size || 'md';
    const hoverEffect = node.props.hoverEffect || 'lift';
    const showItemCount = Boolean(node.props.showItemCount);
    const liveMatchingCount = Array.isArray(dataContext?.products)
      ? dataContext.products.filter(
          (p: any) => String(p.category || '').trim().toLowerCase() === String(title).trim().toLowerCase()
        ).length
      : 0;
    const itemCount = node.props.itemCount !== undefined && node.props.itemCount !== '' ? node.props.itemCount : liveMatchingCount || undefined;
    const sizeCls =
      size === 'sm' ? 'px-3 py-2 text-[11px]' : size === 'lg' ? 'px-5 py-4 text-sm' : 'p-4';
    const shapeClass =
      shape === 'pill'
        ? 'rounded-full px-5 py-2.5'
        : shape === 'circle'
          ? 'rounded-full p-4 flex-col text-center'
          : `rounded-xl ${sizeCls}`;
    const hoverCls =
      hoverEffect === 'none'
        ? ''
        : hoverEffect === 'zoom'
          ? 'hover:border-emerald-500/50 hover:bg-slate-800/80'
          : 'hover:-translate-y-0.5 hover:border-emerald-500/50 hover:bg-slate-800/80';

    const customStyles = stripOuterLayoutStyles(
      convertStylesToCss({
        borderRadius: node.styles.borderRadius || 'var(--radius-card, 12px)',
        boxShadow: node.styles.boxShadow || 'var(--shadow-card, 0 4px 6px rgba(0,0,0,0.4))',
        ...node.styles,
      })
    );

    return (
      <a
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type={node.type}
        href={node.props.linkUrl || 'shop.html'}
        style={{
          ...customStyles,
          ...(node.styles?.cardBgColor ? { backgroundColor: node.styles.cardBgColor } : {}),
          ...(node.styles?.cardBorderColor ? { borderColor: node.styles.cardBorderColor } : {}),
        }}
        className={`sovereign-card group ${shapeClass} border border-slate-800 bg-slate-900/60 flex items-center gap-3 ${hoverCls} cursor-pointer transition-all shadow-md`}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={title}
            style={{
              objectFit: (node.styles?.objectFit as any) || 'cover',
              objectPosition: (node.styles?.objectPosition as any) || 'center',
            }}
            className={`${size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-8 h-8' : 'w-10 h-10'} rounded-lg object-cover shrink-0 border border-slate-700/60 ${hoverEffect === 'zoom' ? 'group-hover:scale-105 transition-transform' : ''}`}
          />
        ) : (
          <span className={size === 'lg' ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'}>{icon}</span>
        )}
        <span
          className="text-xs font-semibold text-slate-200"
          style={{ color: node.styles?.headingColor || node.styles?.cardColor || node.styles?.color || undefined }}
        >
          {title}
        </span>
        {showItemCount && itemCount !== undefined && (
          <span className="text-[10px] font-mono text-emerald-400 bg-slate-950/70 px-1.5 py-0.5 rounded border border-slate-800">
            {itemCount}
          </span>
        )}
      </a>
    );
  },
  exportTemplate: (node) => {
    if (node.props.hide) return '';
    const shape = node.props.shape || 'rounded-xl';
    const shapeCls = shape === 'pill' ? 'rounded-full px-5 py-2.5' : shape === 'circle' ? 'rounded-full p-4 flex-col text-center' : 'rounded-xl p-4';
    const inlineCss = [
      node.styles?.cardBgColor ? `background-color:${node.styles.cardBgColor};` : '',
      node.styles?.cardBorderColor ? `border-color:${node.styles.cardBorderColor};` : '',
      node.styles?.padding ? `padding:${node.styles.padding};` : '',
    ].filter(Boolean).join('');
    const imgHtml = node.props.imageUrl
      ? `<img src="${node.props.imageUrl}" alt="${node.props.title || ''}" class="w-10 h-10 rounded-lg object-cover shrink-0 border border-slate-700/60 group-hover:scale-105 transition-transform" />`
      : `<span>${node.props.icon || '🏷️'}</span>`;
    const countHtml = node.props.showItemCount && node.props.itemCount !== undefined
      ? `<span class="text-[10px] font-mono text-emerald-400 ml-1">(${node.props.itemCount})</span>`
      : '';
    return `<a href="${node.props.linkUrl || 'shop.html'}" style="${inlineCss}" class="category-tile sovereign-card group ${shapeCls} border border-slate-800 bg-slate-900/60 inline-flex items-center gap-2.5 text-xs font-semibold text-white hover:border-emerald-500 hover:-translate-y-0.5 transition-all">${imgHtml}<span>${node.props.title || ''}</span>${countHtml}</a>`;
  },
};

// ==============================================================================
// 12. BADGE
// ==============================================================================
export const badgeDefinition: ComponentDefinition = {
  type: 'badge',
  label: 'Status / Promo Badge',
  category: 'commerce',
  defaultProps: {
    badgeType: 'gi_tag',
    text: 'GI Tag Authenticated',
    icon: '📜',
    variant: 'emerald',
    autoWorking: true,
  },
  defaultStyles: {
    borderRadius: '9999px',
    padding: '4px 10px',
    fontSize: '11px',
    fontWeight: '700',
  },
  editableControls: [
    {
      name: 'badgeType',
      label: 'Badge Category / Type',
      type: 'select',
      options: [
        { label: '📜 GI Tag Authenticated', value: 'gi_tag' },
        { label: '🛡️ 100% Transit Insured', value: 'transit_insured' },
        { label: '💎 Handcrafted Heritage', value: 'handcrafted' },
        { label: '👑 Master Artisan Certified', value: 'artisan_certified' },
        { label: '⚡ Express 2-Day Dispatch', value: 'fast_dispatch' },
        { label: '🌿 100% Sustainable & Organic', value: 'eco_friendly' },
        { label: '📦 Live Auto Stock Level', value: 'stock_status' },
        { label: '✨ Custom Text & Icon', value: 'custom' },
      ],
      category: 'props',
    },
    { name: 'text', label: 'Badge Text', type: 'text', category: 'props' },
    { name: 'icon', label: 'Badge Icon', type: 'icon', category: 'props' },
    { name: 'autoWorking', label: 'Auto-Sync with Live Product & Inventory Data', type: 'boolean', category: 'props' },
    {
      name: 'variant',
      label: 'Variant Style / Color',
      type: 'select',
      options: [
        { label: 'Emerald / Success', value: 'emerald' },
        { label: 'Amber / Warning', value: 'amber' },
        { label: 'Cyan / Info', value: 'cyan' },
        { label: 'Purple / Royal', value: 'purple' },
        { label: 'Rose / Danger', value: 'danger' },
      ],
      category: 'props',
    },
    {
      name: 'blockAlign',
      label: 'Badge Alignment',
      type: 'select',
      options: [
        { label: 'Left / Inline', value: 'left' },
        { label: 'Center', value: 'center' },
        { label: 'Right', value: 'right' },
      ],
      category: 'props',
      defaultValue: 'left',
    },
  ],
  dataBindingSlots: ['product.badge', 'inventory.stockStatus'],
  allowedParents: ['product-card', 'hero', 'header', 'checkout-summary', 'grid-container', 'column-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext }) => {
    const autoWorking = node.props.autoWorking !== false;
    const badgeType = node.props.badgeType || 'custom';
    const stockStatus = dataContext?.inventory?.[0]?.stockStatus;
    const isFeatured = node.props.featured;
    const explicitVariant = node.props.variant;
    const hasCustomText =
      Boolean(node.props.text) &&
      node.props.text !== 'GI Tag Authenticated';
    const hasCustomIcon =
      Boolean(node.props.icon) &&
      node.props.icon !== '📜';
    const hasCustomVariant =
      Boolean(explicitVariant) &&
      explicitVariant !== 'emerald';

    let text = hasCustomText ? node.props.text : '';
    let icon = hasCustomIcon ? node.props.icon : '';
    let variant = hasCustomVariant ? explicitVariant : 'emerald';

    if (badgeType === 'gi_tag') {
      text = text || 'GI Tag Authenticated';
      icon = icon || '📜';
      if (!hasCustomVariant) variant = 'emerald';
    } else if (badgeType === 'transit_insured') {
      text = text || '100% Transit Insured';
      icon = icon || '🛡️';
      if (!hasCustomVariant) variant = 'cyan';
    } else if (badgeType === 'handcrafted') {
      text = text || 'Handcrafted Heritage';
      icon = icon || '💎';
      if (!hasCustomVariant) variant = 'amber';
    } else if (badgeType === 'artisan_certified') {
      text = text || 'Master Artisan Certified';
      icon = icon || '👑';
      if (!hasCustomVariant) variant = 'purple';
    } else if (badgeType === 'fast_dispatch') {
      text = text || 'Express 2-Day Courier';
      icon = icon || '⚡';
      if (!hasCustomVariant) variant = 'emerald';
    } else if (badgeType === 'eco_friendly') {
      text = text || '100% Natural & Sustainable';
      icon = icon || '🌿';
      if (!hasCustomVariant) variant = 'emerald';
    } else if (badgeType === 'stock_status' || (autoWorking && stockStatus && !text)) {
      const bound = bindStockBadge(stockStatus, isFeatured);
      text = bound.text;
      if (!hasCustomVariant) variant = bound.variant as any;
      icon = stockStatus === 'out_of_stock' ? '⚠️' : stockStatus === 'low_stock' ? '⚡' : '✓';
    } else {
      text = node.props.text || 'Featured';
      icon = node.props.icon || '';
      variant = explicitVariant || 'emerald';
    }

    const variantStyles =
      variant === 'warning' || variant === 'amber'
        ? 'bg-amber-950/60 text-amber-300 border-amber-700/60'
        : variant === 'danger'
          ? 'bg-rose-950/60 text-rose-300 border-rose-700/60'
          : variant === 'purple' || variant === 'royal'
            ? 'bg-purple-950/60 text-purple-300 border-purple-700/60'
            : variant === 'cyan' || variant === 'info'
              ? 'bg-cyan-950/60 text-cyan-300 border-cyan-700/60'
              : 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60';

    const customStyles = stripOuterLayoutStyles(
      convertStylesToCss({
        borderRadius: node.styles.borderRadius || 'var(--radius-card, 12px)',
        boxShadow: node.styles.boxShadow || 'var(--shadow-card, 0 4px 6px rgba(0,0,0,0.4))',
        ...node.styles,
        ...(node.styles?.badgeBgColor ? { backgroundColor: node.styles.badgeBgColor } : {}),
        ...(node.styles?.badgeColor ? { color: node.styles.badgeColor } : {}),
        ...(node.styles?.badgeBorderColor ? { borderColor: node.styles.badgeBorderColor } : {}),
      })
    );

    const hasCustomBg = Boolean(node.styles?.badgeBgColor || node.styles?.backgroundColor);
    const blockAlign = node.props.blockAlign || 'left';
    const iconEl = icon ? (
      /^[a-z0-9_]+$/i.test(String(icon).trim()) ? (
        <span className="material-symbols-outlined text-[1.15em] leading-none notranslate" translate="no">
          {String(icon).trim()}
        </span>
      ) : (
        <span>{icon}</span>
      )
    ) : null;

    const badgeNode = (
      <span
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type={node.type}
        data-badge-tag="true"
        style={customStyles}
        className={`sovereign-badge-tag inline-flex items-center gap-1 uppercase tracking-wider text-[10px] font-bold border rounded-full px-2.5 py-0.5 ${
          hasCustomBg ? '' : variantStyles
        }`}
      >
        {iconEl}
        <span>{text}</span>
      </span>
    );
    if (blockAlign === 'center' || blockAlign === 'right') {
      return <div className={`flex w-full ${blockAlign === 'center' ? 'justify-center' : 'justify-end'}`}>{badgeNode}</div>;
    }
    return badgeNode;
  },
  exportTemplate: (node) => {
    const iconRaw = String(node.props.icon || '').trim();
    const iconHtml = iconRaw
      ? (/^[a-z0-9_]+$/i.test(iconRaw)
          ? `<span class="material-symbols-outlined text-[1.15em] leading-none notranslate" translate="no">${iconRaw}</span>`
          : `<span>${iconRaw}</span>`)
      : '';
    const text = node.props.text || 'Verified';
    const variant = node.props.variant || 'emerald';
    const variantCls =
      variant === 'warning' || variant === 'amber'
        ? 'border-amber-700/60 bg-amber-950/60 text-amber-300'
        : variant === 'danger'
          ? 'border-rose-700/60 bg-rose-950/60 text-rose-300'
          : variant === 'purple' || variant === 'royal'
            ? 'border-purple-700/60 bg-purple-950/60 text-purple-300'
            : variant === 'cyan' || variant === 'info'
              ? 'border-cyan-700/60 bg-cyan-950/60 text-cyan-300'
              : 'border-emerald-700/60 bg-emerald-950/60 text-emerald-300';
    const cssObj = {
      ...convertStylesToCss(node.styles),
      ...(node.styles?.badgeBgColor ? { backgroundColor: node.styles.badgeBgColor } : {}),
      ...(node.styles?.badgeColor ? { color: node.styles.badgeColor } : {}),
      ...(node.styles?.badgeBorderColor ? { borderColor: node.styles.badgeBorderColor } : {}),
    };
    const styleAttr = Object.entries(cssObj)
      .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
      .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/([A-Z])/g, '-$1').toLowerCase()}:${v}`)
      .join(';');
    return `<span class="sovereign-badge-tag badge inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${variantCls}" data-badge-tag="true"${styleAttr ? ` style="${styleAttr}"` : ''}>${iconHtml}<span>${text}</span></span>`;
  },
};

// ==============================================================================
// 19. CART SUMMARY
// ==============================================================================
export const cartSummaryDefinition: ComponentDefinition = {
  type: 'cart-summary',
  label: 'Cart Summary',
  category: 'commerce',
  defaultProps: {
    emptyCartMessage: 'Your shopping bag is currently empty.',
    title: 'Your Selected Artifacts',
    checkoutButtonText: 'Proceed to Secure Checkout',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-background, #090D16)',
    padding: '48px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'emptyCartMessage', label: 'Empty Message', type: 'text', category: 'props' },
    { name: 'checkoutButtonText', label: 'Checkout Button Text', type: 'text', category: 'props' },
  ],
  dataBindingSlots: ['cart.items', 'cart.subtotal', 'orders'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: ['button'],
  renderer: ({ node, dataContext, interactive }) => {
    const title = node.props.title || 'Your Selected Artifacts';
    const emptyMessage = node.props.emptyCartMessage || 'Your shopping bag is currently empty.';
    const checkoutText = node.props.checkoutButtonText || 'Proceed to Secure Checkout';
    const customStyles = stripOuterLayoutStyles(
      convertStylesToCss({
        borderRadius: node.styles.borderRadius || 'var(--radius-card, 16px)',
        boxShadow: node.styles.boxShadow || 'var(--shadow-card, 0 4px 6px rgba(0,0,0,0.4))',
        ...node.styles,
      })
    );
    if (!interactive && typeof window !== 'undefined' && typeof LiveCartSummary === 'function') {
      return (
        <LiveCartSummary
          nodeId={node.id}
          title={title}
          emptyCartMessage={emptyMessage}
          checkoutButtonText={checkoutText}
          customStyle={customStyles}
          onNavigate={dataContext?.onNavigatePreview}
        />
      );
    }

    return (
      <div
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="cart-page-container w-full max-w-6xl mx-auto p-3 sm:p-6 overflow-x-hidden mb-16 sm:mb-24 pb-8 sm:pb-12"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 sm:pb-6 border-b border-slate-800 gap-3 sm:gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              COMMERCE PIPELINE
            </span>
            <h1 className="font-heading text-xl sm:text-3xl font-bold text-white tracking-tight break-words truncate max-w-[200px] sm:max-w-md">
              {title}
            </h1>
          </div>
          <a
            href="shop.html"
            className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 transition-colors"
          >
            ← Continue Browsing Artifacts
          </a>
        </div>

        {/* Live Dynamic Cart Container (Populated by store.js; starts hidden until cart has items) */}
        <div id="sovereign-cart-page-container" className="hidden mt-6 sm:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          {/* Items Table / Cards */}
          <div className="lg:col-span-8 space-y-4">
            {/* Delivery Destination Ribbon */}
            {/* Guest delivery address banner (shown when not signed in) */}
            <div
              id="cart-page-guest-addr-banner"
              className="hidden p-3.5 sm:p-4 rounded-2xl border border-amber-800/40 bg-amber-950/30 flex items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-amber-400 text-lg shrink-0">location_off</span>
                <span className="text-amber-200/80">Sign in to save and select your delivery address</span>
              </div>
              <button type="button" data-buyer-auth-trigger="signin" className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-colors shrink-0 cursor-pointer">Sign In</button>
            </div>
            <div
              id="cart-page-address-bar"
              className="p-3.5 sm:p-4 rounded-2xl border border-slate-800 bg-slate-900/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-md"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="material-symbols-outlined text-emerald-400 text-lg shrink-0">location_on</span>
                <div className="min-w-0">
                  <span className="text-slate-400 font-medium">Deliver to: </span>
                  <span id="cart-page-active-address" className="font-semibold text-white">
                  </span>
                </div>
              </div>
              <button
                type="button"
                id="cart-page-change-addr-btn"
                className="px-3 py-1.5 rounded-xl border border-slate-700 hover:border-emerald-500/60 text-slate-300 hover:text-emerald-400 font-semibold transition-colors shrink-0 cursor-pointer"
              >
                Change Destination
              </button>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 shadow-xl">
              <div className="hidden sm:flex items-center justify-between pb-4 border-b border-slate-800/80 text-xs font-semibold text-slate-400">
                <span>Artifact &amp; Specification</span>
                <span className="text-right">Quantity &amp; Subtotal</span>
              </div>

              <div id="cart-page-items-list" className="divide-y divide-slate-800/60">
                {/* Populated dynamically by store.js from Cart.getItems() */}
              </div>

              <div className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-t border-slate-800 text-xs">
                <button
                  type="button"
                  id="cart-page-clear-btn"
                  className="text-rose-400 hover:text-rose-300 font-medium transition-colors cursor-pointer"
                >
                  Clear Shopping Bag
                </button>
                <span className="text-slate-500 text-[11px]">Free Shipping on all domestic orders</span>
              </div>
            </div>
          </div>

          {/* Cart Totals & Coupon Sidebar */}
          <div className="lg:col-span-4 space-y-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-6 space-y-6 shadow-xl">
              <h3 className="font-heading font-bold text-sm text-white uppercase tracking-wider">
                Order Summary
              </h3>

              <div className="space-y-3 text-xs text-slate-300 border-b border-slate-800 pb-4">
                <div className="flex justify-between">
                  <span>Bag Subtotal</span>
                  <span id="cart-page-subtotal" className="font-mono font-bold text-white">₹0.00</span>
                </div>
                <div className="flex justify-between">
                  <span>Insured Express Shipping</span>
                  <span id="cart-page-shipping" className="font-mono text-emerald-400 font-semibold">Complimentary</span>
                </div>
                <div id="cart-page-discount-row" className="flex justify-between text-emerald-400 hidden">
                  <span>Privilege Discount</span>
                  <span id="cart-page-discount" className="font-mono font-semibold">-₹0.00</span>
                </div>
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>GST (18% Included)</span>
                  <span>Calculated</span>
                </div>
              </div>

              {/* Promo Code Input & Applied Chip */}
              <div className="space-y-2">
                <label htmlFor="cart-page-coupon-input" className="text-[11px] font-semibold text-slate-400 flex items-center justify-between">
                  <span>Promotional Voucher</span>
                  <span className="text-[10px] text-emerald-400 font-mono">FESTIVE2026 / ARTISAN10</span>
                </label>
                <div id="cart-page-coupon-input-group" className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    id="cart-page-coupon-input"
                    placeholder="e.g. FESTIVE2026"
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white uppercase placeholder:normal-case placeholder:text-slate-600 outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    id="cart-page-coupon-btn"
                    className="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                <div
                  id="cart-page-applied-chip"
                  className="hidden p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-800/80 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm">🎟️</span>
                    <span id="cart-page-applied-code" className="font-mono font-bold text-emerald-400 truncate"></span>
                    <span id="cart-page-applied-desc" className="text-[11px] text-emerald-300/80 truncate"></span>
                  </div>
                  <button
                    type="button"
                    id="cart-page-coupon-remove-btn"
                    className="text-rose-400 hover:text-rose-300 font-semibold text-xs transition-colors shrink-0 cursor-pointer"
                    title="Remove voucher"
                  >
                    ✕ Remove
                  </button>
                </div>
                <div id="cart-page-coupon-msg" className="hidden text-xs text-rose-400"></div>
              </div>

              <div className="flex justify-between items-baseline pt-2">
                <span className="font-bold text-sm text-white">Estimated Total</span>
                <span id="cart-page-total" className="font-mono font-bold text-xl text-emerald-400">
                  ₹0.00
                </span>
              </div>

              <a
                href="checkout.html"
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
              >
                <span>{checkoutText}</span>
                <span>→</span>
              </a>

              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-[11px] text-slate-400 flex items-center gap-2.5">
                <span className="material-symbols-outlined text-base text-emerald-400">verified_user</span>
                <span>Encrypted 256-Bit Checkout • Authentic GI Provenance</span>
              </div>
            </div>
          </div>
        </div>

        {/* Curated Accompaniments / Suggested Products in cards */}
        <section id="cart-page-suggestions-section" className="mt-12 pt-8 border-t border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-500 dark:text-amber-400 flex items-center gap-2">
                <span className="cart-page-sugg-icon-badge inline-flex items-center justify-center w-5 h-5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-600 dark:text-amber-400 shrink-0 shadow-xs" aria-hidden="true">
                  <span className="material-symbols-outlined text-xs leading-none">diamond</span>
                </span>
                <span>CURATED ACCOMPANIMENTS</span>
              </span>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-white mt-1">
                You May Also Cherish
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Masterwork pairings certified for GI provenance and authentic heritage.
            </p>
          </div>
          <div id="cart-page-suggestions-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {/* Populated dynamically by store.js */}
          </div>
        </section>

        {/* Empty State (Shown by default until store.js hydrates non-empty cart items) */}
        <div
          id="sovereign-cart-page-empty"
          className="mt-8 text-center py-20 px-6 rounded-2xl border border-slate-800 bg-slate-900/40 space-y-5"
        >
          <div className="w-16 h-16 rounded-full bg-slate-800/80 border border-slate-700 mx-auto flex items-center justify-center text-3xl">
            🛒
          </div>
          <div className="space-y-1">
            <h3 className="font-heading text-xl font-bold text-white">Your Shopping Bag is Empty</h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">{emptyMessage}</p>
          </div>
          <div>
            <a
              href="shop.html"
              className="inline-flex items-center gap-2 py-3 px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/20"
            >
              <span>Explore Curated Collections</span>
              <span>→</span>
            </a>
          </div>
        </div>
      </div>
    );
  },
  exportTemplate: (node) => {
    return `<div class="cart-summary p-6 max-w-6xl mx-auto"><h3 class="text-2xl font-bold">Shopping Cart</h3></div>`;
  },
};

// ==============================================================================
// 20. CHECKOUT SUMMARY & FULL INTERACTIVE CHECKOUT EXPERIENCE
// ==============================================================================
export const checkoutSummaryDefinition: ComponentDefinition = {
  type: 'checkout-summary',
  label: 'Checkout Summary',
  category: 'commerce',
  defaultProps: {
    title: 'Review & Place Order',
    taxLabel: 'GST Included (18%)',
    shippingGuarantee: 'Insured Courier Delivery Guarantee',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    borderRadius: '16px',
    padding: '32px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Checkout Heading (H1)', type: 'text', category: 'props' },
    { name: 'taxLabel', label: 'Tax Label', type: 'text', category: 'props' },
    { name: 'shippingGuarantee', label: 'Shipping Guarantee Text', type: 'text', category: 'props' },
    { name: 'showUpsells', label: 'Show Recommended Add-ons', type: 'boolean', category: 'props' },
    { name: 'upsellsTitle', label: 'Recommendations Title', type: 'text', category: 'props' },
    { name: 'allowMapPicker', label: 'Enable Map Location Picker', type: 'boolean', category: 'props' },
    { name: 'showBillingToggle', label: 'Enable Separate Billing Address', type: 'boolean', category: 'props' },
  ],
  dataBindingSlots: ['checkout.breakdown', 'logistics', 'orders'],
  allowedParents: ['page', 'column-container', 'section-container'],
  allowedChildren: ['badge', 'button'],
  renderer: ({ node, dataContext, interactive }) => {
    const guarantee = node.props.shippingGuarantee || 'Insured Delivery Guarantee';
    const taxLabel = node.props.taxLabel || 'Taxes Included';
    const allowMapPicker = node.props.allowMapPicker !== false;
    const showBillingToggle = node.props.showBillingToggle !== false;
    const showUpsells = node.props.showUpsells !== false;
    const upsellsTitle = node.props.upsellsTitle || 'Recommended for You';
    const customStyles = stripOuterLayoutStyles(
      convertStylesToCss({
        borderRadius: node.styles.borderRadius || 'var(--radius-card, 16px)',
        boxShadow: node.styles.boxShadow || 'var(--shadow-card, 0 4px 6px rgba(0,0,0,0.4))',
        ...node.styles,
      })
    );
    if (!interactive && typeof window !== 'undefined' && typeof LiveCheckoutSummary === 'function') {
      return (
        <LiveCheckoutSummary
          nodeId={node.id}
          storeId={dataContext?.activeStoreId || 'artisancrafts'}
          title={node.props.title}
          taxLabel={taxLabel}
          shippingGuarantee={guarantee}
          allowMapPicker={allowMapPicker}
          showBillingToggle={showBillingToggle}
          showUpsells={showUpsells}
          upsellsTitle={upsellsTitle}
          customStyle={customStyles}
          onNavigate={dataContext?.onNavigatePreview}
        />
      );
    }
    const logistics = dataContext?.logistics?.[0];
    const shippingCost = logistics ? formatPrice(logistics.cost) : 'Free';

    return (
      <div
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="checkout-page-container w-full max-w-6xl mx-auto p-3 sm:p-6 mb-16 sm:mb-24 pb-8 sm:pb-12 overflow-x-hidden"
      >
        <div className="mb-6 sm:mb-8 pb-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              ENCRYPTED SELLERHUB CHECKOUT
            </span>
            <h1 className="font-heading text-xl sm:text-3xl font-bold text-white tracking-tight break-words">
              {node.props.title || 'Review & Place Order'}
            </h1>
          </div>
          <div className="flex items-center gap-1.5 text-emerald-400 text-xs">
            <span className="material-symbols-outlined text-sm">lock</span>
            <span className="font-semibold">SSL 256-Bit Protection</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          {/* LEFT Column: Order Summary & Promo Breakdown */}
          <div className="lg:col-span-5 space-y-6 order-1">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-6 space-y-4 sm:space-y-6 shadow-xl lg:sticky lg:top-24">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-heading font-bold text-sm text-white uppercase tracking-wider">
                  Order Summary
                </h3>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  Live Pricing
                </span>
              </div>

              <div id="checkout-items-list" className="space-y-3 border-b border-slate-800 pb-4 max-h-60 overflow-y-auto">
                {/* Populated dynamically by store.js */}
              </div>

              {/* Offer / Promo Voucher Code Section */}
              <div className="space-y-2 border-b border-slate-800 pb-4">
                <div className="flex items-center justify-between">
                  <label htmlFor="checkout-coupon-input" className="text-[11px] font-semibold text-slate-300">
                    🏷️ Privilege Coupon / Offer Code
                  </label>
                  <span className="text-[10px] text-emerald-400 font-mono">Try: FESTIVE2026</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    id="checkout-coupon-input"
                    placeholder="ENTER CODE"
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono uppercase text-white placeholder:text-slate-600 outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    id="checkout-coupon-apply"
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-emerald-600 text-white text-xs font-bold transition-all cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                <div
                  id="checkout-active-coupon"
                  className="hidden items-center justify-between p-2 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-xs"
                >
                  <div className="flex items-center gap-1.5 text-emerald-400">
                    <span>✓</span>
                    <span id="checkout-coupon-tag" className="font-mono font-bold">PROMO</span>
                    <span id="checkout-coupon-discount-text" className="text-[11px] text-emerald-300">(-15%)</span>
                  </div>
                  <button
                    type="button"
                    id="checkout-coupon-remove"
                    className="text-rose-400 hover:text-rose-300 text-xs font-bold p-1 cursor-pointer"
                  >
                    Remove ✕
                  </button>
                </div>

                {/* Available Store Offers Tray (Live fetched from store) */}
                <div id="checkout-available-promos-container" className="space-y-1.5 pt-1">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block">
                    ⚡ Available Store Offers (Click to Apply):
                  </span>
                  <div id="checkout-available-promos" className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      data-promo="FESTIVE2026"
                      className="promo-chip px-2.5 py-1 rounded-lg bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span className="font-bold">FESTIVE2026</span>
                      <span className="text-emerald-400 bg-emerald-500/20 px-1 rounded font-sans">15% OFF</span>
                    </button>
                    <button
                      type="button"
                      data-promo="GIHERITAGE"
                      className="promo-chip px-2.5 py-1 rounded-lg bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span className="font-bold">GIHERITAGE</span>
                      <span className="text-emerald-400 bg-emerald-500/20 px-1 rounded font-sans">20% OFF</span>
                    </button>
                    <button
                      type="button"
                      data-promo="ARTISAN10"
                      className="promo-chip px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span className="font-bold">ARTISAN10</span>
                      <span className="text-slate-400 bg-slate-800 px-1 rounded font-sans">10% OFF</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-3 text-xs text-slate-300 border-b border-slate-800 pb-4">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span id="checkout-subtotal" className="font-mono font-bold text-white">₹0.00</span>
                </div>
                <div id="checkout-discount-row" className="hidden justify-between text-emerald-400">
                  <span>Coupon Discount</span>
                  <span id="checkout-discount" className="font-mono font-bold">-₹0.00</span>
                </div>
                <div className="flex justify-between">
                  <span>Shipping ({logistics?.name || 'BlueDart Air'})</span>
                  <span id="checkout-shipping" className="font-mono text-emerald-400 font-semibold">{shippingCost}</span>
                </div>
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>{taxLabel}</span>
                  <span>Included</span>
                </div>
              </div>

              <div className="flex justify-between items-baseline pt-1">
                <span className="font-bold text-sm text-white">Total Payable</span>
                <span id="checkout-total" className="font-mono font-bold text-xl text-emerald-400">
                  ₹0.00
                </span>
              </div>

              <div className="insured-delivery-guarantee-badge p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-[11px] text-emerald-300 flex items-center gap-2">
                <span>🛡️</span>
                <span>{guarantee}</span>
              </div>
            </div>

            {/* Relevant Product Add Suggestions / Checkout Upsells (hidden until store has other listed products) */}
            {showUpsells && (
            <div id="checkout-upsells-box" className="hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm">shopping_bag</span>
                  <span>{upsellsTitle}</span>
                </h4>
                <span className="text-[10px] text-slate-400 font-mono">1-Click Add</span>
              </div>
              <div id="checkout-upsells-list" className="space-y-2.5">
                {/* Injected dynamically via store.js */}
              </div>
            </div>
            )}
          </div>

          {/* RIGHT Column: Delivery Address, Courier & Real-Time Seller Payment Details */}
          <div className="lg:col-span-7 space-y-6 order-2">
            {/* Step 1: Customer & Delivery Address */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center">
                    1
                  </span>
                  <h3 className="font-heading font-bold text-sm text-white uppercase tracking-wider">
                    Shipping &amp; Delivery Destination
                  </h3>
                </div>
                {allowMapPicker && (
                  <button
                    type="button"
                    id="btn-checkout-map-picker"
                    className="px-2.5 py-1 rounded-lg bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-500/40 text-emerald-400 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>🗺️</span>
                    <span>Pin on Map / GPS</span>
                  </button>
                )}
              </div>

              {/* Live Address Validation Status Badge */}
              <div id="checkout-address-status-badge" className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs transition-colors">
                <div className="flex items-center gap-2">
                  <span id="checkout-address-status-icon" className="material-symbols-outlined text-sm text-amber-400">pending</span>
                  <span id="checkout-address-status-text" className="text-slate-300 font-medium">Delivery destination required (fill manually or use Pin on Map)</span>
                </div>
                <span id="checkout-address-badge-hint" className="text-[10px] text-emerald-400 font-mono font-semibold hidden sm:inline">Auto-verified</span>
              </div>

              {/* Checkout Address Error Alert Banner */}
              <div id="checkout-address-error-banner" className="hidden p-3 rounded-xl bg-rose-950/40 border border-rose-500/50 text-rose-300 text-xs flex items-center gap-2">
                <span className="material-symbols-outlined text-rose-400 text-base shrink-0">error</span>
                <span id="checkout-address-error-text" className="font-medium">Please enter your complete delivery address (street, city, state, and 6-digit PIN code) before confirming your order.</span>
              </div>

              {/* Guest Delivery Address Notice */}
              <div
                id="checkout-guest-address-notice"
                className="hidden p-3.5 sm:p-4 rounded-2xl border border-amber-800/40 bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm mb-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-amber-400 text-lg shrink-0">lock</span>
                  <span className="text-amber-200/90 text-xs">
                    Checking out as Guest. Sign in to access your saved address book.
                  </span>
                </div>
                <button
                  type="button"
                  id="btn-checkout-signin-prompt"
                  data-buyer-auth-trigger="signin"
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-colors shrink-0 cursor-pointer text-xs"
                >
                  Sign In
                </button>
              </div>

              {/* Saved Addresses Selector Ribbon (Shown only for authenticated buyers) */}
              <div id="checkout-saved-addresses-ribbon" className="hidden space-y-1.5 pb-2 border-b border-slate-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Saved Addresses &amp; Destination Presets:
                  </span>
                  <button
                    type="button"
                    id="btn-checkout-edit-addr"
                    className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                  >
                    ✏️ Edit Fields
                  </button>
                </div>
                <div id="checkout-saved-addresses-list" className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {/* Injected via JavaScript */}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1 sm:col-span-2">
                  <label htmlFor="checkout-name" className="text-[11px] font-semibold text-slate-300">
                    Full Recipient Name *
                  </label>
                  <input
                    type="text"
                    id="checkout-name"
                    required
                    defaultValue=""
                    placeholder="Enter full legal name"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="checkout-email" className="text-[11px] font-semibold text-slate-300">
                    Email for Invoice *
                  </label>
                  <input
                    type="email"
                    id="checkout-email"
                    required
                    defaultValue=""
                    placeholder="name@example.com"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="checkout-phone" className="text-[11px] font-semibold text-slate-300">
                    Mobile for Dispatch Updates *
                  </label>
                  <input
                    type="tel"
                    id="checkout-phone"
                    required
                    defaultValue=""
                    placeholder="+91 98765 43210"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label htmlFor="checkout-address" className="text-[11px] font-semibold text-slate-300">
                    Street Address &amp; Residence *
                  </label>
                  <input
                    type="text"
                    id="checkout-address"
                    required
                    defaultValue=""
                    placeholder="House, apartment, street address"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1 sm:col-span-1">
                  <label htmlFor="checkout-state" className="text-[11px] font-semibold text-slate-300">
                    State / UT *
                  </label>
                  <select
                    id="checkout-state"
                    required
                    defaultValue=""
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
                  >
                    <option value="">Select State / UT</option>
                    <option value="Andhra Pradesh">Andhra Pradesh</option>
                    <option value="Arunachal Pradesh">Arunachal Pradesh</option>
                    <option value="Assam">Assam</option>
                    <option value="Bihar">Bihar</option>
                    <option value="Chhattisgarh">Chhattisgarh</option>
                    <option value="Goa">Goa</option>
                    <option value="Gujarat">Gujarat</option>
                    <option value="Haryana">Haryana</option>
                    <option value="Himachal Pradesh">Himachal Pradesh</option>
                    <option value="Jharkhand">Jharkhand</option>
                    <option value="Karnataka">Karnataka</option>
                    <option value="Kerala">Kerala</option>
                    <option value="Madhya Pradesh">Madhya Pradesh</option>
                    <option value="Maharashtra">Maharashtra</option>
                    <option value="Manipur">Manipur</option>
                    <option value="Meghalaya">Meghalaya</option>
                    <option value="Mizoram">Mizoram</option>
                    <option value="Nagaland">Nagaland</option>
                    <option value="Odisha">Odisha</option>
                    <option value="Punjab">Punjab</option>
                    <option value="Rajasthan">Rajasthan</option>
                    <option value="Sikkim">Sikkim</option>
                    <option value="Tamil Nadu">Tamil Nadu</option>
                    <option value="Telangana">Telangana</option>
                    <option value="Tripura">Tripura</option>
                    <option value="Uttar Pradesh">Uttar Pradesh</option>
                    <option value="Uttarakhand">Uttarakhand</option>
                    <option value="West Bengal">West Bengal</option>
                    <option value="Andaman and Nicobar Islands">Andaman and Nicobar Islands</option>
                    <option value="Chandigarh">Chandigarh</option>
                    <option value="Dadra and Nagar Haveli and Daman and Diu">Dadra and Nagar Haveli and Daman and Diu</option>
                    <option value="Delhi">Delhi</option>
                    <option value="Jammu and Kashmir">Jammu and Kashmir</option>
                    <option value="Ladakh">Ladakh</option>
                    <option value="Lakshadweep">Lakshadweep</option>
                    <option value="Puducherry">Puducherry</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-1">
                  <label htmlFor="checkout-city" className="text-[11px] font-semibold text-slate-300">
                    City / District *
                  </label>
                  <select
                    id="checkout-city"
                    required
                    defaultValue=""
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
                  >
                    <option value="">Select City / District</option>
                    <option value="__custom__">+ Other / Enter Custom City...</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="checkout-pincode" className="text-[11px] font-semibold text-slate-300">
                      PIN Code (6 digits) *
                    </label>
                    <span id="pincode-auto-hint" className="text-[10px] text-emerald-400 font-mono font-semibold">
                      Auto-generated from State &amp; City
                    </span>
                  </div>
                  <input
                    type="text"
                    id="checkout-pincode"
                    required
                    maxLength={6}
                    defaultValue=""
                    placeholder="Enter 6-digit PIN"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              {/* Billing Address Toggle & Details */}
              {showBillingToggle && (
              <div className="pt-3 border-t border-slate-800/80 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 font-medium select-none">
                  <input type="checkbox" id="checkout-same-billing" defaultChecked className="accent-emerald-500 rounded" />
                  <span>Billing address is same as shipping destination</span>
                </label>

                <div id="checkout-billing-fields" className="hidden space-y-3 pt-2 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 block">
                    Separate Billing Details
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1 sm:col-span-2">
                      <label htmlFor="billing-name" className="text-[11px] text-slate-400 font-medium">Billing Entity / Legal Name</label>
                      <input type="text" id="billing-name" placeholder="Legal Name or Company" className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500" />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <label htmlFor="billing-address" className="text-[11px] text-slate-400 font-medium">Billing Street Address</label>
                      <input type="text" id="billing-address" placeholder="Billing House/Building, Street" className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500" />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="billing-city" className="text-[11px] text-slate-400 font-medium">Billing City</label>
                      <input type="text" id="billing-city" placeholder="City" className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500" />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="billing-pincode" className="text-[11px] text-slate-400 font-medium">Billing PIN Code</label>
                      <input type="text" id="billing-pincode" placeholder="PIN Code" className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500 font-mono" />
                    </div>
                  </div>
                </div>
              </div>
              )}
            </div>

            {/* Step 2: Courier Logistics Selection */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 space-y-4 shadow-xl">
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center">
                  2
                </span>
                <h3 className="font-heading font-bold text-sm text-white uppercase tracking-wider">
                  Insured Delivery Courier
                </h3>
              </div>

              <div className="space-y-2.5">
                <label className="flex items-center justify-between p-3.5 rounded-xl border border-emerald-500/50 bg-emerald-950/20 cursor-pointer">
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="courierOption"
                      value="bluedart"
                      defaultChecked
                      className="accent-emerald-500"
                    />
                    <div>
                      <span className="font-semibold text-xs text-white block">BlueDart Air Priority</span>
                      <span className="text-[11px] text-slate-400">Insured express transit • 24–48 hours</span>
                    </div>
                  </div>
                  <span className="font-mono text-emerald-400 font-bold text-xs">Complimentary</span>
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-800 bg-slate-950/40 hover:border-slate-700 cursor-pointer">
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="courierOption"
                      value="delhivery"
                      className="accent-emerald-500"
                    />
                    <div>
                      <span className="font-semibold text-xs text-white block">Delhivery Special Fragile Cargo</span>
                      <span className="text-[11px] text-slate-400">Extra shockproof wooden crating</span>
                    </div>
                  </div>
                  <span className="font-mono text-slate-300 font-bold text-xs">+₹150</span>
                </label>
              </div>
            </div>

            {/* Step 3: SellerHub Payment Mechanism */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 space-y-4 shadow-xl">
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center">
                  3
                </span>
                <h3 className="font-heading font-bold text-sm text-white uppercase tracking-wider">
                  SellerHub Payment Method
                </h3>
              </div>

              {/* Payment Tabs */}
              <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
                <button
                  type="button"
                  data-pay-tab="upi"
                  className="pay-tab-btn active px-3 sm:px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 transition-all"
                >
                  ⚡ UPI Instant QR
                </button>
                <button
                  type="button"
                  data-pay-tab="card"
                  className="pay-tab-btn px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 transition-all"
                >
                  💳 Debit / Credit Card
                </button>
                <button
                  type="button"
                  data-pay-tab="cod"
                  className="pay-tab-btn px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 transition-all"
                >
                  📦 Cash on Delivery
                </button>
              </div>

              {/* UPI Tab View (Real Seller-Configured UPI VPA & Dynamic Amount) */}
              <div id="pay-view-upi" className="space-y-4 pt-2">
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                  <div className="w-16 h-16 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-2xl flex-shrink-0">
                    ⚡
                  </div>
                  <div className="space-y-1 flex-1 min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      Instant Zero-Fee Seller UPI Settlement
                    </span>
                    <p className="font-semibold text-xs text-white">
                      A live scannable UPI QR &amp; verification popup opens when you click Proceed to Payment.
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono break-all">
                      Merchant VPA: <span id="checkout-live-upi-vpa" className="text-emerald-400">Loading store gateway…</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Online Gateway / Card / NetBanking / Wallet Tab View (Real Seller Gateway Pipeline) */}
              <div id="pay-view-card" className="space-y-3 pt-2 hidden">
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">🔒 Real-Time Hosted Gateway Checkout</span>
                    <span id="checkout-live-gw-mode" className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">SELLER GATEWAY</span>
                  </div>
                  <p className="text-slate-400 text-[11px] leading-relaxed">
                    Cards, NetBanking, UPI &amp; Wallets are processed securely inside the seller&apos;s configured payment gateway popup (<span id="checkout-live-gw-name" className="text-emerald-400 font-semibold">loading…</span>). No card numbers are entered or stored on this page.
                  </p>
                </div>
              </div>

              {/* COD Tab View (Hidden by default) */}
              <div id="pay-view-cod" className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-2 hidden">
                <p className="font-semibold text-white">📦 Pay upon arrival via Cash or UPI QR</p>
                <p className="text-slate-400 text-[11px]">
                  Our delivery executive carries a secure POS scanner. An SMS OTP verification will be required upon courier handover.
                </p>
              </div>

              <button
                type="button"
                id="btn-place-order"
                className="w-full py-3.5 sm:py-4 px-4 sm:px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/25 transition-all cursor-pointer"
              >
                <span>Proceed to Secure Payment</span>
                <span>→</span>
              </button>
            </div>
          </div>
        </div>

        {/* Interactive OpenStreetMap Location Picker Modal */}
        <div id="checkout-map-modal" className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm hidden items-center justify-center p-2 sm:p-4 overflow-y-auto select-none">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-700/80 rounded-2xl p-3.5 sm:p-5 space-y-3 shadow-2xl max-h-[calc(100dvh-16px)] sm:max-h-[88dvh] overflow-hidden flex flex-col my-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-base">🗺️</span>
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Select Dispatch Location &amp; Map Pin</h4>
              </div>
              <button type="button" id="btn-close-map-modal" className="text-slate-400 hover:text-white text-xs cursor-pointer p-1">✕</button>
            </div>

            {/* Modal Navigation Mode Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl shrink-0">
              <button
                type="button"
                id="tab-btn-map-gps"
                className="map-tab-btn flex-1 py-1.5 px-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>📍 Live GPS</span>
              </button>
              <button
                type="button"
                id="tab-btn-map-hubs"
                className="map-tab-btn flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-white transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>🏠 Saved Hubs</span>
              </button>
              <button
                type="button"
                id="tab-btn-map-away"
                className="map-tab-btn flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-white transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>🌐 Away Location</span>
              </button>
            </div>

            {/* Scrollable Content Body */}
            <div className="map-modal-body space-y-3 overflow-y-auto overflow-x-hidden flex-1 min-h-0 pr-1">
              {/* Search & Location Filter Bar */}
              <div className="space-y-1.5">
                <div className="relative">
                  <input
                    type="text"
                    id="map-location-search"
                    data-no-product-search="true"
                    autoComplete="off"
                    placeholder="🔍 Search city, state, or 6-digit PIN..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 pr-24 text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-500"
                  />
                  <span id="map-search-indicator" className="hidden absolute right-3 top-2 text-[10px] text-emerald-400 font-mono">Found</span>
                </div>
                <div id="map-pin-lookup-result" className="hidden p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs flex items-center justify-between gap-2"></div>
              </div>

              {/* Dynamic Interactive OpenStreetMap View */}
              <div className="relative w-full h-32 sm:h-40 rounded-xl overflow-hidden border border-slate-800 bg-slate-950 shrink-0">
                <iframe
                  id="checkout-osm-iframe"
                  title="Dispatch Delivery Location Map"
                  src="https://www.openstreetmap.org/export/embed.html?bbox=75.7600%2C26.8900%2C75.8400%2C26.9400&amp;layer=mapnik&amp;marker=26.9124%2C75.7873"
                  className="w-full h-full border-0 pointer-events-none"
                  loading="lazy"
                />
                <div className="absolute top-2 left-2 z-10 px-2 py-1 rounded-md bg-slate-900/90 border border-slate-700/80 text-[10px] text-emerald-400 font-mono flex items-center gap-1 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                  <span id="map-latlon-display">26.9124° N, 75.7873° E (Jaipur)</span>
                </div>
                <button
                  type="button"
                  id="btn-detect-gps"
                  className="absolute bottom-2 right-2 z-10 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center gap-1.5 shadow-lg shadow-emerald-950/80 cursor-pointer transition-all"
                >
                  <span className="material-symbols-outlined text-sm">my_location</span>
                  <span id="btn-detect-gps-label">Detect My Live GPS</span>
                </button>
              </div>

              {/* GPS Detection Banner / Result */}
              <div id="map-gps-status" className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-300 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm">📍</span>
                  <span id="map-gps-status-text">Click &quot;Detect My Live GPS&quot; to fetch real-time coordinates</span>
                </div>
                <button
                  type="button"
                  id="btn-use-live-gps"
                  className="hidden px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-bold text-[11px] cursor-pointer hover:bg-emerald-400"
                >
                  Apply GPS
                </button>
              </div>

              {/* Tab Pane 1: Hubs & Presets Grid */}
              <div id="map-pane-hubs" className="space-y-2">
                <span className="text-[11px] font-semibold text-slate-300 block">
                  Select Registered Artisan Delivery Hub or Metropolitan Enclave:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <button type="button" className="btn-map-preset p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="Jaipur" data-state="Rajasthan" data-pincode="302006" data-addr="Hawa Mahal Road, Royal Quarter" data-lat="26.9124" data-lon="75.7873">
                    <span className="font-bold text-white block">📍 Jaipur Royal Quarter</span>
                    <span className="text-[10px] text-slate-400">PIN 302006 • Rajasthan</span>
                  </button>
                  <button type="button" className="btn-map-preset p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="Moradabad" data-state="Uttar Pradesh" data-pincode="244001" data-addr="Civil Lines, Brass Artisan Market" data-lat="28.8386" data-lon="78.7733">
                    <span className="font-bold text-white block">📍 Moradabad Brass Hub</span>
                    <span className="text-[10px] text-slate-400">PIN 244001 • Uttar Pradesh</span>
                  </button>
                  <button type="button" className="btn-map-preset p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="New Delhi" data-state="Delhi" data-pincode="110021" data-addr="Chanakyapuri Diplomatic Enclave" data-lat="28.5983" data-lon="77.1970">
                    <span className="font-bold text-white block">📍 Delhi Diplomatic Enclave</span>
                    <span className="text-[10px] text-slate-400">PIN 110021 • New Delhi</span>
                  </button>
                  <button type="button" className="btn-map-preset p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="Mumbai" data-state="Maharashtra" data-pincode="400001" data-addr="Colaba Heritage Pier, South Mumbai" data-lat="18.9067" data-lon="72.8147">
                    <span className="font-bold text-white block">📍 Mumbai Heritage Pier</span>
                    <span className="text-[10px] text-slate-400">PIN 400001 • South Mumbai</span>
                  </button>
                  <button type="button" className="btn-map-preset p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="Bengaluru" data-state="Karnataka" data-pincode="560001" data-addr="MG Road, Brigade Heritage Boulevard" data-lat="12.9716" data-lon="77.5946">
                    <span className="font-bold text-white block">📍 Bengaluru MG Boulevard</span>
                    <span className="text-[10px] text-slate-400">PIN 560001 • Karnataka</span>
                  </button>
                  <button type="button" className="btn-map-preset p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="Varanasi" data-state="Uttar Pradesh" data-pincode="221005" data-addr="Assi Ghat Heritage Promenade" data-lat="25.2974" data-lon="82.9995">
                    <span className="font-bold text-white block">📍 Varanasi Heritage Ghat</span>
                    <span className="text-[10px] text-slate-400">PIN 221005 • Uttar Pradesh</span>
                  </button>
                </div>
              </div>

              {/* Tab Pane 2: Away Location / Gift Delivery Selection Pane */}
              <div id="map-pane-away" className="space-y-3 hidden">
                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                  <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">
                    🌐 Away Location Selection / Gift Consignment
                  </span>
                  <p className="text-[11px] text-slate-300">
                    Ship to an office, hotel, gift recipient, or family member outside your home city. Choose a preset or specify a custom away location:
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-300 block">Popular Away Destinations:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <button type="button" className="btn-away-preset p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="Bengaluru" data-state="Karnataka" data-pincode="560066" data-addr="ITPB Tech Park, Whitefield" data-label="Bengaluru Tech Corridor" data-lat="12.9866" data-lon="77.7383">
                      <span className="font-bold text-white block">🏢 Bengaluru Tech Corridor</span>
                      <span className="text-[10px] text-slate-400">Whitefield • PIN 560066</span>
                    </button>
                    <button type="button" className="btn-away-preset p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="Mumbai" data-state="Maharashtra" data-pincode="400051" data-addr="Bandra Kurla Complex (BKC)" data-label="Mumbai BKC Financial Center" data-lat="19.0662" data-lon="72.8687">
                      <span className="font-bold text-white block">🏙️ Mumbai BKC Center</span>
                      <span className="text-[10px] text-slate-400">Bandra East • PIN 400051</span>
                    </button>
                    <button type="button" className="btn-away-preset p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="Pune" data-state="Maharashtra" data-pincode="411057" data-addr="Phase 1, Rajiv Gandhi Infotech Park" data-label="Pune Hinjawadi Tech Park" data-lat="18.5913" data-lon="73.7389">
                      <span className="font-bold text-white block">🌳 Pune Hinjawadi Park</span>
                      <span className="text-[10px] text-slate-400">Hinjawadi • PIN 411057</span>
                    </button>
                    <button type="button" className="btn-away-preset p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="Gurugram" data-state="Haryana" data-pincode="122002" data-addr="Building 10, DLF Cyber City" data-label="Gurgaon Cyber City Hub" data-lat="28.4908" data-lon="77.0898">
                      <span className="font-bold text-white block">🌐 Gurgaon Cyber City</span>
                      <span className="text-[10px] text-slate-400">DLF Phase 2 • PIN 122002</span>
                    </button>
                    <button type="button" className="btn-away-preset p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="Hyderabad" data-state="Telangana" data-pincode="500081" data-addr="HITEC City, Madhapur" data-label="Hyderabad Cyber Gateway" data-lat="17.4474" data-lon="78.3762">
                      <span className="font-bold text-white block">⚡ Hyderabad Cyber Gateway</span>
                      <span className="text-[10px] text-slate-400">Madhapur • PIN 500081</span>
                    </button>
                    <button type="button" className="btn-away-preset p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-left transition-all cursor-pointer" data-city="Kolkata" data-state="West Bengal" data-pincode="700156" data-addr="Action Area 1, New Town" data-label="Kolkata New Town Gateway" data-lat="22.5850" data-lon="88.4650">
                      <span className="font-bold text-white block">🏛️ Kolkata New Town</span>
                      <span className="text-[10px] text-slate-400">New Town • PIN 700156</span>
                    </button>
                  </div>
                </div>

                {/* Custom Away Recipient Form */}
                <div className="pt-2 border-t border-slate-800 space-y-2 text-xs">
                  <span className="text-[11px] font-semibold text-slate-300 block">Or Enter Custom Away Recipient Details:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input type="text" id="away-custom-name" placeholder="Away Recipient Name" className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500" />
                    <input type="text" id="away-custom-addr" placeholder="Away Street &amp; Locality" className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500" />
                    <input type="text" id="away-custom-city" placeholder="Away City" className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500" />
                    <input type="text" id="away-custom-pincode" placeholder="Away 6-digit PIN" maxLength={6} className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500 font-mono" />
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-400 select-none">
                    <input type="checkbox" id="away-save-checkbox" defaultChecked className="accent-emerald-500 rounded" />
                    <span>Save this away location to my address book</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Bottom Actions / Footer */}
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 flex flex-col sm:flex-row items-center justify-between gap-2 shrink-0">
              <span className="truncate max-w-xs text-center sm:text-left">
                Selected: <span id="map-picked-preview" className="text-emerald-400 font-semibold">None selected yet</span>
              </span>
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button type="button" id="btn-cancel-map-location" className="px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs cursor-pointer transition-colors">
                  Cancel
                </button>
                <button type="button" id="btn-apply-map-location" className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer shadow-md transition-all">
                  Apply to Address ✓
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Real-Time Payment Gateway Pipeline Popup Modal (always on top, stays on same page) */}
        <div
          id="checkout-payment-pipeline-modal"
          style={{ zIndex: 9999 }}
          className="fixed inset-0 z-[9999] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 hidden overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pay-pipe-title"
        >
          <div className="max-w-lg w-full max-w-[calc(100vw-24px)] mx-auto rounded-2xl border border-emerald-500/40 bg-slate-900 p-4 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-bold">
                  Sellerz Secure Payment Pipeline
                </div>
                <h3 id="pay-pipe-title" className="font-heading text-base sm:text-lg font-bold text-white">
                  Authorize Payment
                </h3>
              </div>
              <button type="button" id="pay-pipe-close" aria-label="Close payment window" className="w-8 h-8 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-sm cursor-pointer">✕</button>
            </div>

            {/* 3-Step Pipeline Tracker */}
            <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-mono">
              <div id="pay-pipe-step-1" className="p-2 rounded-lg border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 font-bold">
                1. Session
              </div>
              <div id="pay-pipe-step-2" className="p-2 rounded-lg border border-slate-700 bg-slate-950 text-slate-400 font-semibold">
                2. Authorize
              </div>
              <div id="pay-pipe-step-3" className="p-2 rounded-lg border border-slate-700 bg-slate-950 text-slate-400 font-semibold">
                3. Receipt
              </div>
            </div>

            {/* Dynamic Amount & Gateway Header */}
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
              <div className="min-w-0">
                <div id="pay-pipe-store-label" className="font-bold text-white truncate">Store</div>
                <div className="text-[11px] font-mono text-slate-400">
                  <span id="pay-pipe-gw-name">Gateway</span> · <span id="pay-pipe-gw-mode" className="text-amber-400 font-bold">SANDBOX</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] text-slate-400">Payable</div>
                <div id="pay-pipe-amount" className="text-lg font-mono font-black text-emerald-400">₹0.00</div>
              </div>
            </div>

            <div id="pay-pipe-error" className="hidden p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/50 text-rose-200 text-xs"></div>

            {/* Dynamic Gateway Action Body (filled by store.js) */}
            <div id="pay-pipe-body" className="space-y-3 text-xs text-slate-200"></div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <button type="button" id="pay-pipe-cancel" className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <span className="text-[10px] text-slate-400 font-mono">🔒 Direct Seller Settlement</span>
            </div>
          </div>
        </div>

        {/* Final Order Summary Receipt Modal (Dual-Line Brand: Sellerz + Store X) */}
        <div
          id="checkout-order-success"
          style={{ zIndex: 9998 }}
          className="fixed inset-0 z-[9998] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 hidden overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-lg w-full max-w-[calc(100vw-24px)] mx-auto rounded-2xl border border-emerald-500/40 bg-slate-900 p-4 sm:p-8 space-y-4 sm:space-y-5 shadow-2xl text-center my-auto">
            {/* Two-Line Branding: Sellerz & Store X */}
            <div className="pb-3 border-b border-slate-800 space-y-0.5">
              <div className="text-xs sm:text-sm font-black tracking-[0.22em] uppercase text-emerald-400">
                Sellerz
              </div>
              <div id="confirmed-store-name" className="font-heading text-xl sm:text-2xl font-extrabold text-white tracking-tight break-words">
                Store
              </div>
            </div>

            <div className="w-14 h-14 rounded-full bg-emerald-500/20 border-2 border-emerald-400 mx-auto flex items-center justify-center text-2xl">
              ✓
            </div>
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Final Order Summary • Confirmed
              </span>
              <h2 className="font-heading text-lg sm:text-xl font-bold text-white break-words">
                Thank You for Your Order!
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Your order and payment receipt have been saved in real time and synced with the seller.
              </p>
            </div>

            <div className="p-3.5 sm:p-4 rounded-xl bg-slate-950 border border-slate-800 text-left space-y-2 text-xs font-mono">
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="text-slate-400">Order Reference:</span>
                <span id="confirmed-order-id" className="text-emerald-400 font-bold">—</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="text-slate-400">Tracking AWB:</span>
                <span id="confirmed-tracking-awb" className="text-white">—</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="text-slate-400">Payment Gateway:</span>
                <span id="confirmed-gateway-name" className="text-white">—</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="text-slate-400">Transaction / UTR:</span>
                <span id="confirmed-txn-ref" className="text-white break-all">—</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="text-slate-400">Amount:</span>
                <span id="confirmed-order-total" className="text-emerald-400 font-bold">₹0.00</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="text-slate-400">Payment Status:</span>
                <span id="confirmed-payment-status" className="text-emerald-400 font-bold">VERIFIED</span>
              </div>
            </div>

            <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                id="btn-print-order-receipt"
                onClick={() => { if (typeof window !== 'undefined') window.print(); }}
                className="py-2.5 px-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 font-bold text-xs cursor-pointer"
              >
                Print Receipt
              </button>
              <a
                href="account.html"
                className="py-2.5 px-4 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 font-semibold text-xs text-center"
              >
                Track Order
              </a>
              <a
                href="shop.html"
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold text-xs uppercase tracking-wider text-center"
              >
                Return to Shop
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  },
  exportTemplate: (node) => {
    return `<div class="checkout-summary p-6 border rounded-xl"><h4 class="font-bold">Order Summary</h4></div>`;
  },
};

// ==============================================================================
// 21. POLICY BLOCK
// ==============================================================================
export const policyBlockDefinition: ComponentDefinition = {
  type: 'policy-block',
  label: 'Policy Block',
  category: 'commerce',
  defaultProps: {
    title: 'SellerHub Guarantee & Protection',
    policies: [
      { icon: 'verified_user', title: '100% Genuine Provenance', desc: 'Certified origin from generational master artisan guilds.' },
      { icon: 'local_shipping', title: 'Insured Transit Express', desc: 'Every parcel travels under full maritime/air courier insurance.' },
      { icon: 'published_with_changes', title: 'Hassle-Free Returns', desc: '7-day inspection guarantee with complimentary courier return pickup.' },
    ],
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '48px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'policies', label: 'Guarantee / Policy Cards', type: 'list', category: 'props' },
  ],
  dataBindingSlots: ['settings.shippingPolicy', 'settings.returnPolicy'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: ['rich-text'],
  renderer: ({ node }) => {
    const title = node.props.title || 'Guarantees';
    const policies = node.props.policies || [];
    const customStyles = stripOuterLayoutStyles(
      convertStylesToCss({
        borderRadius: node.styles.borderRadius || 'var(--radius-card, 12px)',
        boxShadow: node.styles.boxShadow || 'var(--shadow-card, 0 4px 6px rgba(0,0,0,0.4))',
        ...node.styles,
      })
    );

    return (
      <div
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full py-12 px-6"
      >
        <div className="max-w-6xl mx-auto space-y-6">
          <h3 className="font-heading text-xl font-bold text-white text-center">{title}</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {policies.map((p: any, idx: number) => (
              <div
                key={idx}
                className="p-5 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2 text-center"
              >
                {p.icon && (p.icon.length > 4 || p.icon.includes('_')) ? (
                  <span className="material-symbols-outlined text-2xl text-emerald-400 block mx-auto">{p.icon}</span>
                ) : (
                  <span className="text-2xl block">{p.icon}</span>
                )}
                <h4 className="font-bold text-sm text-slate-100">{p.title}</h4>
                <p className="text-xs text-slate-400 leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  },
  exportTemplate: (node) => {
    return `<div class="policy-block py-8"><h3 class="text-lg font-bold">${node.props.title || ''}</h3></div>`;
  },
};

// ==============================================================================
// 22. REFURBISHED GRADING CHECKLIST & QUALITY MATRIX
// (Inspired by Cashify, NewJaisa, EzyRefurb, Reboot, XtraCover)
// ==============================================================================
export const refurbishedGradingChecklistDefinition: ComponentDefinition = {
  type: 'refurbished-grading-checklist',
  label: 'Refurbished 32-Point Grading Checklist',
  category: 'commerce',
  defaultProps: {
    title: '32-Point Quality Diagnostic & Grading Assurance',
    subtitle: 'Every device undergoes comprehensive multi-tier hardware diagnostics, acoustic calibration, and battery health benchmarking.',
    badgeText: '🛡️ Certified Quality Matrix',
    activeGrade: 'A++',
    warrantyDuration: '12 Months Comprehensive Warranty',
    batteryHealth: '≥85% Original Health Guaranteed',
    replacementWindow: '7 Days Replacement Guarantee',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Section Subtitle', type: 'textarea', category: 'props' },
    { name: 'badgeText', label: 'Badge Label', type: 'text', category: 'props' },
    {
      name: 'activeGrade',
      label: 'Default Grade Highlight',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Grade A++ (Superb / Like New)', value: 'A++' },
        { label: 'Grade A (Very Good)', value: 'A' },
        { label: 'Grade B (Good Value)', value: 'B' },
      ],
    },
    { name: 'warrantyDuration', label: 'Warranty Text', type: 'text', category: 'props' },
    { name: 'batteryHealth', label: 'Battery Guarantee Text', type: 'text', category: 'props' },
    { name: 'replacementWindow', label: 'Replacement Policy Text', type: 'text', category: 'props' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
  ],
  dataBindingSlots: ['products.condition', 'store.policies'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node }) => {
    const title = node.props.title || '32-Point Quality Diagnostic & Grading Assurance';
    const subtitle = node.props.subtitle;
    const badgeText = node.props.badgeText || '🛡️ Certified Quality Matrix';
    const initialGrade = node.props.activeGrade || 'A++';
    const warrantyDuration = node.props.warrantyDuration || '12 Months Comprehensive Warranty';
    const batteryHealth = node.props.batteryHealth || '≥85% Original Health Guaranteed';
    const replacementWindow = node.props.replacementWindow || '7 Days Replacement Guarantee';

    const [selectedGrade, setSelectedGrade] = useSafeState<string>(initialGrade);

    const gradeInfo: Record<string, { label: string; tag: string; desc: string; cosmetics: string; discount: string }> = {
      'A++': {
        label: 'Superb (Grade A++)',
        tag: 'Like-New Condition',
        desc: 'Flawless aesthetic and internal condition. Absolutely zero visible scratches or dents at 20cm distance. Looks and functions identical to brand new factory sealed units.',
        cosmetics: 'Zero visible scratches or scuffs (Mint)',
        discount: 'Save 45% - 55% vs Brand New MRP',
      },
      'A': {
        label: 'Very Good (Grade A)',
        tag: 'Minimal Minor Wear',
        desc: 'Exceptional working order with negligible micro-scratches on chassis only visible under direct bright light. Screen is 100% pristine with zero display imperfections.',
        cosmetics: 'Micro-scratches on outer shell only',
        discount: 'Save 55% - 65% vs Brand New MRP',
      },
      'B': {
        label: 'Good Value (Grade B)',
        tag: 'Maximum Savings',
        desc: '100% fully functional hardware with light superficial cosmetic marks on outer casing. Thoroughly tested internals with full warranty coverage at the absolute best price.',
        cosmetics: 'Light scuffs / cosmetic wear on body',
        discount: 'Save 65% - 75% vs Brand New MRP',
      },
    };

    const currentGrade = gradeInfo[selectedGrade] || gradeInfo['A++'];

    const diagnosticPoints = [
      { name: 'Display & Touchscreen', desc: '0 Dead Pixels, 100% TrueColor Calibration, High-Refresh Rate Pass', icon: 'smartphone' },
      { name: 'Processor & Motherboard', desc: 'Full Stress Benchmark, Logic Board Integrity, Zero Thermal Throttling', icon: 'memory' },
      { name: 'Battery Health & Thermals', desc: '≥85% Original OEM Capacity Verified, Charging Circuit Safe Pass', icon: 'battery_charging_full' },
      { name: 'Wireless & I/O Ports', desc: 'WiFi 6, Bluetooth 5.2, USB-C Power Delivery, HDMI & Audio Tested', icon: 'wifi' },
      { name: 'Dual Mic & Acoustics', desc: 'Stereo Speakers, Noise-Cancelling Microphones & Camera Calibrated', icon: 'mic' },
      { name: 'Chassis & Structural', desc: 'Hinges, Buttons, Keys, and Casing Sanitized & Ultrasonic Cleaned', icon: 'verified_user' },
    ];

    const customStyles = convertStylesToCss(node.styles);

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full relative overflow-hidden py-14 px-4 sm:px-8 border-b border-slate-800/60"
      >
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto space-y-2">
            {badgeText && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold uppercase tracking-wider">
                {badgeText}
              </span>
            )}
            <h2 className="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight break-words">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words">
                {subtitle}
              </p>
            )}
          </div>

          {/* Interactive Grade Selection Tabs */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-2 sm:p-3 max-w-2xl mx-auto flex gap-2">
            {(['A++', 'A', 'B'] as const).map((grade) => {
              const active = selectedGrade === grade;
              return (
                <button
                  key={grade}
                  type="button"
                  onClick={() => setSelectedGrade(grade)}
                  className={`flex-1 py-2.5 px-3 rounded-xl text-center transition-all cursor-pointer font-bold text-xs sm:text-sm flex flex-col items-center gap-0.5 ${
                    active
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <span>{gradeInfo[grade].label}</span>
                  <span className={`text-[10px] font-normal ${active ? 'text-slate-900 font-semibold' : 'text-slate-500'}`}>
                    {gradeInfo[grade].tag}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Grade Highlights Callout */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-slate-900 to-teal-950/40 border border-emerald-500/30 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                <span className="font-bold text-emerald-400 text-xs sm:text-sm uppercase tracking-wider">
                  {currentGrade.label} Details
                </span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed max-w-2xl">
                {currentGrade.desc}
              </p>
            </div>
            <div className="shrink-0 flex flex-col sm:flex-row gap-2">
              <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-mono font-bold text-center">
                {currentGrade.discount}
              </span>
            </div>
          </div>

          {/* 32-Point Diagnostic Matrix Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {diagnosticPoints.map((pt, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 hover:border-emerald-500/40 transition-colors flex items-start gap-3.5"
              >
                <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-lg">{pt.icon}</span>
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-white break-words">{pt.name}</h4>
                    <span className="material-symbols-outlined text-emerald-400 text-sm">check_circle</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{pt.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Trust Guarantee Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-1">
              <span className="material-symbols-outlined text-2xl text-emerald-400">verified</span>
              <h5 className="text-xs font-bold text-white">{warrantyDuration}</h5>
              <p className="text-[10px] text-slate-400">Doorstep repair & free replacement parts</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-1">
              <span className="material-symbols-outlined text-2xl text-emerald-400">battery_std</span>
              <h5 className="text-xs font-bold text-white">{batteryHealth}</h5>
              <p className="text-[10px] text-slate-400">Continuous runtime stress certified</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-1">
              <span className="material-symbols-outlined text-2xl text-emerald-400">sync_alt</span>
              <h5 className="text-xs font-bold text-white">{replacementWindow}</h5>
              <p className="text-[10px] text-slate-400">100% money back or instant exchange</p>
            </div>
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || '32-Point Quality Diagnostic & Grading Assurance';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '🛡️ Certified Quality Matrix';
    const warrantyDuration = node.props.warrantyDuration || '12 Months Comprehensive Warranty';
    const batteryHealth = node.props.batteryHealth || '≥85% Original Health Guaranteed';
    const replacementWindow = node.props.replacementWindow || '7 Days Replacement Guarantee';

    return `
      <section class="refurbished-grading-section py-16 px-4 sm:px-8 border-b border-slate-800/60" style="background-color:${node.styles?.backgroundColor || '#0F172A'};" data-grading-checklist="true">
        <div class="max-w-6xl mx-auto space-y-8">
          <div class="text-center max-w-3xl mx-auto space-y-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold uppercase tracking-wider">${badgeText}</span>
            <h2 class="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight">${title}</h2>
            ${subtitle ? `<p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${subtitle}</p>` : ''}
          </div>

          <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-2 sm:p-3 max-w-2xl mx-auto flex gap-2">
            <button type="button" class="grade-tab-btn flex-1 py-2.5 px-3 rounded-xl text-center font-bold text-xs sm:text-sm bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-lg" data-grade="A++">
              <div>Superb (Grade A++)</div>
              <div class="text-[10px] font-semibold text-slate-900">Like-New Condition</div>
            </button>
            <button type="button" class="grade-tab-btn flex-1 py-2.5 px-3 rounded-xl text-center font-bold text-xs sm:text-sm text-slate-400 hover:text-white" data-grade="A">
              <div>Very Good (Grade A)</div>
              <div class="text-[10px] text-slate-500">Minimal Minor Wear</div>
            </button>
            <button type="button" class="grade-tab-btn flex-1 py-2.5 px-3 rounded-xl text-center font-bold text-xs sm:text-sm text-slate-400 hover:text-white" data-grade="B">
              <div>Good Value (Grade B)</div>
              <div class="text-[10px] text-slate-500">Maximum Savings</div>
            </button>
          </div>

          <div class="grade-details-box p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-slate-900 to-teal-950/40 border border-emerald-500/30 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div class="space-y-1">
              <div class="flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                <span class="font-bold text-emerald-400 text-xs sm:text-sm uppercase tracking-wider grade-title-text">Superb (Grade A++) Details</span>
              </div>
              <p class="text-xs text-slate-200 leading-relaxed grade-desc-text">
                Flawless aesthetic and internal condition. Zero visible blemishes at 20cm distance. Looks and functions identical to factory-sealed units.
              </p>
            </div>
            <div class="shrink-0">
              <span class="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-mono font-bold block text-center grade-savings-text">
                Save 45% - 55% vs Brand New MRP
              </span>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div class="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-start gap-3.5">
              <div class="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">📱</div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between"><h4 class="text-xs font-bold text-white">Display & Touchscreen</h4><span class="text-emerald-400 text-sm">✓</span></div>
                <p class="text-[11px] text-slate-400 mt-0.5">0 Dead Pixels, 100% TrueColor Calibration, High-Refresh Rate Pass</p>
              </div>
            </div>
            <div class="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-start gap-3.5">
              <div class="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">⚡</div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between"><h4 class="text-xs font-bold text-white">Processor & Motherboard</h4><span class="text-emerald-400 text-sm">✓</span></div>
                <p class="text-[11px] text-slate-400 mt-0.5">Full Stress Benchmark, Logic Board Integrity, Zero Thermal Throttling</p>
              </div>
            </div>
            <div class="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-start gap-3.5">
              <div class="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">🔋</div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between"><h4 class="text-xs font-bold text-white">Battery Health & Thermals</h4><span class="text-emerald-400 text-sm">✓</span></div>
                <p class="text-[11px] text-slate-400 mt-0.5">≥85% Original OEM Capacity Verified, Charging Circuit Safe Pass</p>
              </div>
            </div>
            <div class="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-start gap-3.5">
              <div class="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">📶</div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between"><h4 class="text-xs font-bold text-white">Wireless & I/O Ports</h4><span class="text-emerald-400 text-sm">✓</span></div>
                <p class="text-[11px] text-slate-400 mt-0.5">WiFi 6, Bluetooth 5.2, USB-C Power Delivery, HDMI & Audio Tested</p>
              </div>
            </div>
            <div class="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-start gap-3.5">
              <div class="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">🎙️</div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between"><h4 class="text-xs font-bold text-white">Dual Mic & Acoustics</h4><span class="text-emerald-400 text-sm">✓</span></div>
                <p class="text-[11px] text-slate-400 mt-0.5">Stereo Speakers, Noise-Cancelling Microphones & Camera Calibrated</p>
              </div>
            </div>
            <div class="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-start gap-3.5">
              <div class="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">🛡️</div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between"><h4 class="text-xs font-bold text-white">Chassis & Structural</h4><span class="text-emerald-400 text-sm">✓</span></div>
                <p class="text-[11px] text-slate-400 mt-0.5">Hinges, Buttons, Keys, and Casing Sanitized & Ultrasonic Cleaned</p>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div class="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-1">
              <div class="text-2xl">🛡️</div>
              <h5 class="text-xs font-bold text-white">${warrantyDuration}</h5>
              <p class="text-[10px] text-slate-400">Doorstep repair & free replacement parts</p>
            </div>
            <div class="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-1">
              <div class="text-2xl">🔋</div>
              <h5 class="text-xs font-bold text-white">${batteryHealth}</h5>
              <p class="text-[10px] text-slate-400">Continuous runtime stress certified</p>
            </div>
            <div class="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-1">
              <div class="text-2xl">🔄</div>
              <h5 class="text-xs font-bold text-white">${replacementWindow}</h5>
              <p class="text-[10px] text-slate-400">100% money back or instant exchange</p>
            </div>
          </div>
        </div>
      </section>
    `;
  },
};

// ==============================================================================
// 23. EXCHANGE VALUATION CALCULATOR (TRADE-IN)
// (Inspired by Cashify, Flipkart Exchange, XtraCover)
// ==============================================================================
export const exchangeValuationCalculatorDefinition: ComponentDefinition = {
  type: 'exchange-valuation-calculator',
  label: 'Instant Device Trade-in & Buyback Calculator',
  category: 'commerce',
  defaultProps: {
    title: 'Instant Device Trade-in & Buyback Calculator',
    subtitle: 'Calculate exact trade-in credit for your existing smartphone or laptop and apply directly against your new order.',
    badgeText: '⚡ Instant Buyback Bonus',
    baseBonus: 200000,
    ctaText: 'Claim Exchange Coupon',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Section Subtitle', type: 'textarea', category: 'props' },
    { name: 'badgeText', label: 'Badge Label', type: 'text', category: 'props' },
    { name: 'baseBonus', label: 'Exchange Bonus Amount (Paise)', type: 'number', category: 'props' },
    { name: 'ctaText', label: 'CTA Button Text', type: 'text', category: 'props' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
  ],
  dataBindingSlots: ['store.discounts'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext }) => {
    const title = node.props.title || 'Instant Device Trade-in & Buyback Calculator';
    const subtitle = node.props.subtitle;
    const badgeText = node.props.badgeText || '⚡ Instant Buyback Bonus';
    const baseBonus = Number(node.props.baseBonus) || 200000;
    const ctaText = node.props.ctaText || 'Claim Exchange Coupon';
    const currency = dataContext?.settings?.currency || 'INR';

    const [category, setCategory] = useSafeState<string>('smartphone');
    const [brand, setBrand] = useSafeState<string>('apple');
    const [condition, setCondition] = useSafeState<string>('flawless');
    const [applied, setApplied] = useSafeState<boolean>(false);

    const baseValues: Record<string, number> = {
      'smartphone-apple': 2400000,
      'smartphone-samsung': 1800000,
      'smartphone-oneplus': 1400000,
      'laptop-apple': 4800000,
      'laptop-dell': 3200000,
      'laptop-lenovo': 2900000,
      'laptop-hp': 2700000,
      'tablet-apple': 2200000,
      'tablet-samsung': 1300000,
    };

    const conditionMultiplier: Record<string, number> = {
      flawless: 1.0,
      good: 0.82,
      average: 0.65,
      damaged: 0.40,
    };

    const key = `${category}-${brand}`;
    const rawVal = baseValues[key] || 1600000;
    const mult = conditionMultiplier[condition] || 0.82;
    const estimatedTradeValue = Math.round(rawVal * mult);
    const totalBenefit = estimatedTradeValue + baseBonus;

    const customStyles = convertStylesToCss(node.styles);

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full relative overflow-hidden py-14 px-4 sm:px-8 border-b border-slate-800/60"
      >
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            {badgeText && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-bold uppercase tracking-wider">
                {badgeText}
              </span>
            )}
            <h2 className="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight break-words">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words">
                {subtitle}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
            {/* Step 1 & 2 Selectors */}
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">1. Select Device Category</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'smartphone', label: 'Smartphone', icon: 'smartphone' },
                    { id: 'laptop', label: 'Laptop', icon: 'laptop_mac' },
                    { id: 'tablet', label: 'Tablet', icon: 'tablet' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer ${
                        category === cat.id
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      <span className="material-symbols-outlined text-lg">{cat.icon}</span>
                      <span>{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">2. Select Manufacturer / Brand</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'apple', label: 'Apple' },
                    { id: 'samsung', label: 'Samsung' },
                    { id: 'dell', label: 'Dell' },
                    { id: 'lenovo', label: 'Lenovo' },
                  ].map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBrand(b.id)}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition text-center cursor-pointer ${
                        brand === b.id
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">3. Device Physical Condition</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'flawless', label: 'Flawless (No Scratches)', sub: '100% Value' },
                    { id: 'good', label: 'Good (Minor Scuffs)', sub: '82% Value' },
                    { id: 'average', label: 'Average (Visible Wear)', sub: '65% Value' },
                    { id: 'damaged', label: 'Dented / Cracked Glass', sub: '40% Value' },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCondition(c.id)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        condition === c.id
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-bold text-white">{c.label}</div>
                      <div className="text-[10px] text-slate-400">{c.sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Valuation Summary Card */}
            <div className="lg:col-span-5 bg-gradient-to-b from-slate-950 to-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Estimated Credit</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-bold">Instant Trade-in</span>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>Base Device Value:</span>
                    <span className="font-mono font-bold text-white">{formatPrice(estimatedTradeValue, currency)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-emerald-400">
                    <span className="flex items-center gap-1">
                      <span>✨ Extra Exchange Bonus:</span>
                    </span>
                    <span className="font-mono font-bold">+{formatPrice(baseBonus, currency)}</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-center space-y-0.5">
                  <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold block">Total Exchange Value</span>
                  <div className="font-heading text-2xl font-bold text-white font-mono">
                    {formatPrice(totalBenefit, currency)}
                  </div>
                  <span className="text-[10px] text-slate-400">Deducted directly from cart during checkout</span>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setApplied(true)}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition shadow-lg shadow-emerald-500/20 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-sm">redeem</span>
                  <span>{applied ? '✓ Exchange Voucher Applied' : ctaText}</span>
                </button>
                <p className="text-[10px] text-slate-500 text-center">Free courier doorstep pickup & on-spot diagnostic verification</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || 'Instant Device Trade-in & Buyback Calculator';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '⚡ Instant Buyback Bonus';
    const baseBonus = Number(node.props.baseBonus) || 200000;
    const ctaText = node.props.ctaText || 'Claim Exchange Coupon';

    return `
      <section class="exchange-valuation-section py-16 px-4 sm:px-8 border-b border-slate-800/60" style="background-color:${node.styles?.backgroundColor || '#0F172A'};" data-exchange-calculator="true" data-base-bonus="${baseBonus}">
        <div class="max-w-5xl mx-auto space-y-8">
          <div class="text-center max-w-2xl mx-auto space-y-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-bold uppercase tracking-wider">${badgeText}</span>
            <h2 class="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight">${title}</h2>
            ${subtitle ? `<p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${subtitle}</p>` : ''}
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
            <div class="lg:col-span-7 space-y-5">
              <div class="space-y-1.5">
                <label class="text-xs font-bold text-slate-300 uppercase tracking-wider block">1. Select Device Category</label>
                <div class="grid grid-cols-3 gap-2">
                  <button type="button" class="exchange-cat-btn p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 bg-emerald-500/20 border-emerald-500 text-emerald-400" data-category="smartphone">📱 Smartphone</button>
                  <button type="button" class="exchange-cat-btn p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 bg-slate-950/60 border-slate-800 text-slate-400" data-category="laptop">💻 Laptop</button>
                  <button type="button" class="exchange-cat-btn p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 bg-slate-950/60 border-slate-800 text-slate-400" data-category="tablet">📟 Tablet</button>
                </div>
              </div>

              <div class="space-y-1.5">
                <label class="text-xs font-bold text-slate-300 uppercase tracking-wider block">2. Select Manufacturer / Brand</label>
                <div class="grid grid-cols-4 gap-2">
                  <button type="button" class="exchange-brand-btn py-2 px-3 rounded-xl border text-xs font-bold text-center bg-emerald-500/20 border-emerald-500 text-emerald-400" data-brand="apple">Apple</button>
                  <button type="button" class="exchange-brand-btn py-2 px-3 rounded-xl border text-xs font-bold text-center bg-slate-950/60 border-slate-800 text-slate-400" data-brand="samsung">Samsung</button>
                  <button type="button" class="exchange-brand-btn py-2 px-3 rounded-xl border text-xs font-bold text-center bg-slate-950/60 border-slate-800 text-slate-400" data-brand="dell">Dell</button>
                  <button type="button" class="exchange-brand-btn py-2 px-3 rounded-xl border text-xs font-bold text-center bg-slate-950/60 border-slate-800 text-slate-400" data-brand="lenovo">Lenovo</button>
                </div>
              </div>

              <div class="space-y-1.5">
                <label class="text-xs font-bold text-slate-300 uppercase tracking-wider block">3. Device Physical Condition</label>
                <div class="grid grid-cols-2 gap-2">
                  <button type="button" class="exchange-cond-btn p-2.5 rounded-xl border text-left bg-emerald-500/20 border-emerald-500 text-emerald-400" data-condition="flawless">
                    <div class="text-xs font-bold text-white">Flawless (No Scratches)</div>
                    <div class="text-[10px] text-slate-400">100% Value</div>
                  </button>
                  <button type="button" class="exchange-cond-btn p-2.5 rounded-xl border text-left bg-slate-950/60 border-slate-800 text-slate-400" data-condition="good">
                    <div class="text-xs font-bold text-white">Good (Minor Scuffs)</div>
                    <div class="text-[10px] text-slate-400">82% Value</div>
                  </button>
                  <button type="button" class="exchange-cond-btn p-2.5 rounded-xl border text-left bg-slate-950/60 border-slate-800 text-slate-400" data-condition="average">
                    <div class="text-xs font-bold text-white">Average (Visible Wear)</div>
                    <div class="text-[10px] text-slate-400">65% Value</div>
                  </button>
                  <button type="button" class="exchange-cond-btn p-2.5 rounded-xl border text-left bg-slate-950/60 border-slate-800 text-slate-400" data-condition="damaged">
                    <div class="text-xs font-bold text-white">Dented / Cracked Glass</div>
                    <div class="text-[10px] text-slate-400">40% Value</div>
                  </button>
                </div>
              </div>
            </div>

            <div class="lg:col-span-5 bg-gradient-to-b from-slate-950 to-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div class="space-y-3">
                <div class="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Estimated Credit</span>
                  <span class="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-bold">Instant Trade-in</span>
                </div>
                <div class="space-y-2">
                  <div class="flex justify-between text-xs text-slate-300">
                    <span>Base Device Value:</span>
                    <span class="font-mono font-bold text-white base-val-display">₹24,000</span>
                  </div>
                  <div class="flex justify-between text-xs text-emerald-400">
                    <span>✨ Extra Exchange Bonus:</span>
                    <span class="font-mono font-bold">+₹2,000</span>
                  </div>
                </div>
                <div class="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-center space-y-0.5">
                  <span class="text-[10px] uppercase tracking-wider text-emerald-400 font-bold block">Total Exchange Value</span>
                  <div class="font-heading text-2xl font-bold text-white font-mono total-exchange-display">₹26,000</div>
                  <span class="text-[10px] text-slate-400">Deducted directly from cart during checkout</span>
                </div>
              </div>

              <div class="space-y-2">
                <button type="button" class="exchange-apply-btn w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition shadow-lg cursor-pointer">${ctaText}</button>
                <p class="text-[10px] text-slate-500 text-center">Free courier doorstep pickup & on-spot diagnostic verification</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  },
};

// ==============================================================================
// 24. BULK WHOLESALE TIERED PRICING
// (Inspired by DeoDap B2B Dropship / Multybyte Bulk Distributor)
// ==============================================================================
export const bulkWholesaleTieredPricingDefinition: ComponentDefinition = {
  type: 'bulk-wholesale-tiered-pricing',
  label: 'B2B Wholesale Tiered Pricing Table',
  category: 'commerce',
  defaultProps: {
    title: 'Wholesale & B2B Volume Pricing Tiers',
    subtitle: 'Unlock scalable factory pricing with volume discounts, GST tax invoices, and instant bulk savings.',
    badgeText: '📦 B2B Direct Sourcing',
    productName: 'Enterprise Certified Precision Device',
    baseRetailPrice: 149900,
    gstNotice: 'Input Tax Credit (ITC) Available • GST Invoicing on Checkout',
    ctaText: 'Add Volume Tier to Cart',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Section Subtitle', type: 'textarea', category: 'props' },
    { name: 'badgeText', label: 'Badge Label', type: 'text', category: 'props' },
    { name: 'productName', label: 'Product Name', type: 'text', category: 'props' },
    { name: 'baseRetailPrice', label: 'Base Retail Price (Paise)', type: 'number', category: 'props' },
    { name: 'gstNotice', label: 'GST Tax Notice', type: 'text', category: 'props' },
    { name: 'ctaText', label: 'Button CTA', type: 'text', category: 'props' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
  ],
  dataBindingSlots: ['products.pricingTiers'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext }) => {
    const title = node.props.title || 'Wholesale & B2B Volume Pricing Tiers';
    const subtitle = node.props.subtitle;
    const badgeText = node.props.badgeText || '📦 B2B Direct Sourcing';
    const productName = node.props.productName || 'Enterprise Certified Precision Device';
    const baseRetailPrice = Number(node.props.baseRetailPrice) || 149900;
    const gstNotice = node.props.gstNotice || 'Input Tax Credit (ITC) Available • GST Invoicing on Checkout';
    const ctaText = node.props.ctaText || 'Add Volume Tier to Cart';
    const currency = dataContext?.settings?.currency || 'INR';

    const [selectedTier, setSelectedTier] = useSafeState<number>(2);

    const tiers = [
      { id: 1, range: '1 - 9 Units', price: baseRetailPrice, discount: '0%', badge: 'Retail Sample', unitSavings: 0 },
      { id: 2, range: '10 - 49 Units', price: Math.round(baseRetailPrice * 0.80), discount: 'Save 20%', badge: 'Reseller Tier', unitSavings: Math.round(baseRetailPrice * 0.20) },
      { id: 3, range: '50 - 199 Units', price: Math.round(baseRetailPrice * 0.67), discount: 'Save 33%', badge: 'Wholesale Tier', unitSavings: Math.round(baseRetailPrice * 0.33) },
      { id: 4, range: '200+ Units', price: Math.round(baseRetailPrice * 0.53), discount: 'Save 47%', badge: 'Master Stockist', unitSavings: Math.round(baseRetailPrice * 0.47) },
    ];

    const customStyles = convertStylesToCss(node.styles);

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full relative overflow-hidden py-14 px-4 sm:px-8 border-b border-slate-800/60"
      >
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            {badgeText && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-bold uppercase tracking-wider">
                {badgeText}
              </span>
            )}
            <h2 className="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight break-words">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words">
                {subtitle}
              </p>
            )}
          </div>

          {/* Pricing Tiers 4-Column Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {tiers.map((t) => {
              const active = selectedTier === t.id;
              return (
                <div
                  key={t.id}
                  onClick={() => setSelectedTier(t.id)}
                  className={`p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between space-y-4 relative ${
                    active
                      ? 'bg-gradient-to-b from-blue-950/60 via-slate-900 to-slate-950 border-blue-500 shadow-xl shadow-blue-500/10 -translate-y-1'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {active && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-blue-500 text-slate-950 text-[10px] font-bold uppercase tracking-wider shadow">
                      Selected Tier
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase font-bold text-blue-400">{t.badge}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                        {t.discount}
                      </span>
                    </div>
                    <h3 className="font-heading text-base font-bold text-white">{t.range}</h3>
                    <div className="flex items-baseline gap-1">
                      <span className="font-heading text-2xl font-bold text-white font-mono">{formatPrice(t.price, currency)}</span>
                      <span className="text-[10px] text-slate-400">/ unit</span>
                    </div>
                    {t.unitSavings > 0 && (
                      <p className="text-[11px] text-emerald-400 font-medium">
                        Instant saving: {formatPrice(t.unitSavings, currency)} per piece
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    className={`w-full py-2 px-3 rounded-xl font-bold text-xs uppercase tracking-wider transition ${
                      active
                        ? 'bg-blue-500 text-slate-950 shadow'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    {active ? 'Selected' : 'Select Tier'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* B2B Margin & GST Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-2xl text-blue-400">receipt_long</span>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-white">{productName}</h4>
                <p className="text-[11px] text-slate-400">{gstNotice}</p>
              </div>
            </div>
            <button
              type="button"
              className="py-2.5 px-6 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-400 hover:to-indigo-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition shadow-lg shadow-blue-500/20 shrink-0 cursor-pointer"
            >
              {ctaText}
            </button>
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || 'Wholesale & B2B Volume Pricing Tiers';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '📦 B2B Direct Sourcing';
    const productName = node.props.productName || 'Enterprise Certified Precision Device';
    const baseRetailPrice = Number(node.props.baseRetailPrice) || 149900;
    const gstNotice = node.props.gstNotice || 'Input Tax Credit (ITC) Available • GST Invoicing on Checkout';
    const ctaText = node.props.ctaText || 'Add Volume Tier to Cart';

    const p1 = Math.round(baseRetailPrice / 100);
    const p2 = Math.round((baseRetailPrice * 0.8) / 100);
    const p3 = Math.round((baseRetailPrice * 0.67) / 100);
    const p4 = Math.round((baseRetailPrice * 0.53) / 100);

    return `
      <section class="wholesale-tiered-pricing-section py-16 px-4 sm:px-8 border-b border-slate-800/60" style="background-color:${node.styles?.backgroundColor || '#0F172A'};" data-tiered-pricing="true">
        <div class="max-w-6xl mx-auto space-y-8">
          <div class="text-center max-w-3xl mx-auto space-y-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-bold uppercase tracking-wider">${badgeText}</span>
            <h2 class="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight">${title}</h2>
            ${subtitle ? `<p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${subtitle}</p>` : ''}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="p-5 rounded-2xl border bg-slate-900/60 border-slate-800 flex flex-col justify-between space-y-4">
              <div class="space-y-2">
                <div class="flex items-center justify-between"><span class="text-[10px] font-mono uppercase font-bold text-blue-400">Retail Sample</span><span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400">0%</span></div>
                <h3 class="font-heading text-base font-bold text-white">1 - 9 Units</h3>
                <div class="flex items-baseline gap-1"><span class="font-heading text-2xl font-bold text-white font-mono">₹${p1.toLocaleString('en-IN')}</span><span class="text-[10px] text-slate-400">/ unit</span></div>
              </div>
              <button type="button" class="tier-select-btn w-full py-2 px-3 rounded-xl font-bold text-xs uppercase bg-slate-800 hover:bg-slate-700 text-slate-200" data-tier="1" data-price="${baseRetailPrice}">Select Tier</button>
            </div>
            <div class="p-5 rounded-2xl border bg-gradient-to-b from-blue-950/60 via-slate-900 to-slate-950 border-blue-500 flex flex-col justify-between space-y-4">
              <div class="space-y-2">
                <div class="flex items-center justify-between"><span class="text-[10px] font-mono uppercase font-bold text-blue-400">Reseller Tier</span><span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Save 20%</span></div>
                <h3 class="font-heading text-base font-bold text-white">10 - 49 Units</h3>
                <div class="flex items-baseline gap-1"><span class="font-heading text-2xl font-bold text-white font-mono">₹${p2.toLocaleString('en-IN')}</span><span class="text-[10px] text-slate-400">/ unit</span></div>
              </div>
              <button type="button" class="tier-select-btn w-full py-2 px-3 rounded-xl font-bold text-xs uppercase bg-blue-500 text-slate-950" data-tier="2" data-price="${Math.round(baseRetailPrice * 0.8)}">Selected</button>
            </div>
            <div class="p-5 rounded-2xl border bg-slate-900/60 border-slate-800 flex flex-col justify-between space-y-4">
              <div class="space-y-2">
                <div class="flex items-center justify-between"><span class="text-[10px] font-mono uppercase font-bold text-blue-400">Wholesale Tier</span><span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Save 33%</span></div>
                <h3 class="font-heading text-base font-bold text-white">50 - 199 Units</h3>
                <div class="flex items-baseline gap-1"><span class="font-heading text-2xl font-bold text-white font-mono">₹${p3.toLocaleString('en-IN')}</span><span class="text-[10px] text-slate-400">/ unit</span></div>
              </div>
              <button type="button" class="tier-select-btn w-full py-2 px-3 rounded-xl font-bold text-xs uppercase bg-slate-800 hover:bg-slate-700 text-slate-200" data-tier="3" data-price="${Math.round(baseRetailPrice * 0.67)}">Select Tier</button>
            </div>
            <div class="p-5 rounded-2xl border bg-slate-900/60 border-slate-800 flex flex-col justify-between space-y-4">
              <div class="space-y-2">
                <div class="flex items-center justify-between"><span class="text-[10px] font-mono uppercase font-bold text-blue-400">Master Stockist</span><span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Save 47%</span></div>
                <h3 class="font-heading text-base font-bold text-white">200+ Units</h3>
                <div class="flex items-baseline gap-1"><span class="font-heading text-2xl font-bold text-white font-mono">₹${p4.toLocaleString('en-IN')}</span><span class="text-[10px] text-slate-400">/ unit</span></div>
              </div>
              <button type="button" class="tier-select-btn w-full py-2 px-3 rounded-xl font-bold text-xs uppercase bg-slate-800 hover:bg-slate-700 text-slate-200" data-tier="4" data-price="${Math.round(baseRetailPrice * 0.53)}">Select Tier</button>
            </div>
          </div>

          <div class="p-4 sm:p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div class="flex items-center gap-3">
              <span class="text-2xl text-blue-400">🧾</span>
              <div>
                <h4 class="text-xs sm:text-sm font-bold text-white">${productName}</h4>
                <p class="text-[11px] text-slate-400">${gstNotice}</p>
              </div>
            </div>
            <button type="button" class="py-2.5 px-6 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-400 hover:to-indigo-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition shadow-lg shrink-0">${ctaText}</button>
          </div>
        </div>
      </section>
    `;
  },
};

// ==============================================================================
// 25. FLASH SALE COUNTDOWN BAR & URGENCY METER
// (Inspired by Flipkart Big Billion Days / DeoDap Flash Deals / Saudewala)
// ==============================================================================
export const flashSaleCountdownBarDefinition: ComponentDefinition = {
  type: 'flash-sale-countdown-bar',
  label: 'Lightning Flash Sale Countdown & Stock Meter',
  category: 'commerce',
  defaultProps: {
    title: '⚡ Lightning Flash Sale — Limited Warehouse Allocation',
    subtitle: 'Exclusive price reduction for next 12 hours or until allocation exhausts. Order now for immediate dispatch.',
    badgeText: '🔥 Deal of the Hour',
    claimedPercentage: 84,
    unitsRemaining: 7,
    dealPrice: 199900,
    originalPrice: 449900,
    ctaText: 'Claim Deal Now',
    ctaLink: 'shop.html',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '48px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Section Subtitle', type: 'textarea', category: 'props' },
    { name: 'badgeText', label: 'Badge Label', type: 'text', category: 'props' },
    { name: 'claimedPercentage', label: 'Claimed Percentage (%)', type: 'number', category: 'props' },
    { name: 'unitsRemaining', label: 'Units Remaining in Stock', type: 'number', category: 'props' },
    { name: 'dealPrice', label: 'Flash Deal Price (Paise)', type: 'number', category: 'props' },
    { name: 'originalPrice', label: 'Original Price (Paise)', type: 'number', category: 'props' },
    { name: 'ctaText', label: 'CTA Button Label', type: 'text', category: 'props' },
    { name: 'ctaLink', label: 'CTA Button Link', type: 'text', category: 'props' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
  ],
  dataBindingSlots: ['store.flashDeals'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext }) => {
    const title = node.props.title || '⚡ Lightning Flash Sale — Limited Warehouse Allocation';
    const subtitle = node.props.subtitle;
    const badgeText = node.props.badgeText || '🔥 Deal of the Hour';
    const claimed = Number(node.props.claimedPercentage) || 84;
    const remaining = Number(node.props.unitsRemaining) || 7;
    const dealPrice = Number(node.props.dealPrice) || 199900;
    const originalPrice = Number(node.props.originalPrice) || 449900;
    const ctaText = node.props.ctaText || 'Claim Deal Now';
    const ctaLink = node.props.ctaLink || 'shop.html';
    const currency = dataContext?.settings?.currency || 'INR';

    const discountPct = originalPrice > dealPrice ? Math.round(((originalPrice - dealPrice) / originalPrice) * 100) : 0;
    const customStyles = convertStylesToCss(node.styles);

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full relative overflow-hidden py-12 px-4 sm:px-8 border-b border-slate-800/60"
      >
        <div className="max-w-6xl mx-auto rounded-3xl bg-gradient-to-r from-rose-950/60 via-slate-900 to-amber-950/60 border border-rose-500/30 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          {/* Subtle Ambient Glow */}
          <div className="absolute top-0 right-0 w-72 h-72 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            {/* Left Content */}
            <div className="space-y-3 max-w-2xl">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-rose-500 text-white font-bold text-xs uppercase tracking-wider shadow">
                  {badgeText}
                </span>
                {discountPct > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-mono font-bold">
                    {discountPct}% OFF
                  </span>
                )}
              </div>
              <h2 className="font-heading text-xl sm:text-3xl font-bold text-white tracking-tight break-words">
                {title}
              </h2>
              {subtitle && (
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words">
                  {subtitle}
                </p>
              )}

              {/* Urgency Stock Meter */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-rose-400 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    <span>Hurry! Only {remaining} units remaining</span>
                  </span>
                  <span className="text-slate-400 font-mono">{claimed}% Claimed</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, Math.max(0, claimed))}%` }}
                    className="h-full bg-gradient-to-r from-amber-500 via-rose-500 to-rose-600 rounded-full transition-all duration-500 shadow-sm shadow-rose-500/50"
                  />
                </div>
              </div>
            </div>

            {/* Right: Interactive Timer & Price Action */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-5 space-y-4 shrink-0 sm:min-w-[280px] text-center">
              {/* Countdown Digits */}
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Sale Concludes In:</span>
                <div className="flex items-center justify-center gap-1.5 font-mono">
                  <div className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-bold text-lg">04</div>
                  <span className="text-slate-500 font-bold">:</span>
                  <div className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-bold text-lg">28</div>
                  <span className="text-slate-500 font-bold">:</span>
                  <div className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-rose-400 font-bold text-lg">45</div>
                </div>
                <div className="flex justify-between px-2 text-[9px] text-slate-500 uppercase font-mono">
                  <span>Hours</span>
                  <span>Mins</span>
                  <span>Secs</span>
                </div>
              </div>

              {/* Price Display */}
              <div className="pt-1 border-t border-slate-800/80">
                <div className="flex items-baseline justify-center gap-2">
                  <span className="font-heading text-2xl font-bold text-emerald-400 font-mono">
                    {formatPrice(dealPrice, currency)}
                  </span>
                  <span className="text-xs text-slate-400 line-through font-mono">
                    {formatPrice(originalPrice, currency)}
                  </span>
                </div>
              </div>

              <a
                href={ctaLink}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition shadow-lg shadow-rose-500/20 block cursor-pointer"
              >
                {ctaText} →
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || '⚡ Lightning Flash Sale — Limited Warehouse Allocation';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '🔥 Deal of the Hour';
    const claimed = Number(node.props.claimedPercentage) || 84;
    const remaining = Number(node.props.unitsRemaining) || 7;
    const dealPrice = Number(node.props.dealPrice) || 199900;
    const originalPrice = Number(node.props.originalPrice) || 449900;
    const ctaText = node.props.ctaText || 'Claim Deal Now';
    const ctaLink = node.props.ctaLink || 'shop.html';

    const pDeal = Math.round(dealPrice / 100);
    const pOrig = Math.round(originalPrice / 100);

    return `
      <section class="flash-sale-bar-section py-12 px-4 sm:px-8 border-b border-slate-800/60" style="background-color:${node.styles?.backgroundColor || '#0F172A'};" data-flash-sale="true">
        <div class="max-w-6xl mx-auto rounded-3xl bg-gradient-to-r from-rose-950/60 via-slate-900 to-amber-950/60 border border-rose-500/30 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          <div class="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div class="space-y-3 max-w-2xl">
              <div class="flex items-center gap-2">
                <span class="px-3 py-1 rounded-full bg-rose-500 text-white font-bold text-xs uppercase tracking-wider">${badgeText}</span>
                <span class="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-mono font-bold">LIMITED DROP</span>
              </div>
              <h2 class="font-heading text-xl sm:text-3xl font-bold text-white tracking-tight">${title}</h2>
              ${subtitle ? `<p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${subtitle}</p>` : ''}
              <div class="space-y-1.5 pt-1">
                <div class="flex items-center justify-between text-xs font-bold">
                  <span class="text-rose-400">Hurry! Only ${remaining} units remaining</span>
                  <span class="text-slate-400 font-mono">${claimed}% Claimed</span>
                </div>
                <div class="w-full h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                  <div style="width:${claimed}%;" class="h-full bg-gradient-to-r from-amber-500 via-rose-500 to-rose-600 rounded-full"></div>
                </div>
              </div>
            </div>

            <div class="bg-slate-950/80 border border-slate-800 rounded-2xl p-5 space-y-4 shrink-0 sm:min-w-[280px] text-center">
              <div class="space-y-1">
                <span class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Sale Concludes In:</span>
                <div class="flex items-center justify-center gap-1.5 font-mono flash-timer-display">
                  <div class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-bold text-lg timer-hours">04</div>
                  <span class="text-slate-500 font-bold">:</span>
                  <div class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-bold text-lg timer-mins">28</div>
                  <span class="text-slate-500 font-bold">:</span>
                  <div class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-rose-400 font-bold text-lg timer-secs">45</div>
                </div>
              </div>
              <div class="pt-1 border-t border-slate-800/80">
                <div class="flex items-baseline justify-center gap-2">
                  <span class="font-heading text-2xl font-bold text-emerald-400 font-mono">₹${pDeal.toLocaleString('en-IN')}</span>
                  <span class="text-xs text-slate-400 line-through font-mono">₹${pOrig.toLocaleString('en-IN')}</span>
                </div>
              </div>
              <a href="${ctaLink}" class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition block">${ctaText} →</a>
            </div>
          </div>
        </div>
      </section>
    `;
  },
};

// ==============================================================================
// 26. BANK OFFERS & NO-COST EMI CALCULATOR
// (Inspired by Flipkart Bank Offers / Cashify / Reboot EMI)
// ==============================================================================
export const bankOffersEmiCalculatorDefinition: ComponentDefinition = {
  type: 'bank-offers-emi-calculator',
  label: 'Bank Discounts & No-Cost EMI Calculator',
  category: 'commerce',
  defaultProps: {
    title: 'Instant Bank Discounts & No-Cost EMI Options',
    subtitle: 'Save up to ₹2,500 instantly on partner credit cards or split into zero-interest monthly instalments with zero down payment.',
    badgeText: '💳 Bank Partnerships',
    productPrice: 2999000,
    ctaText: 'Check Card Eligibility',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Section Subtitle', type: 'textarea', category: 'props' },
    { name: 'badgeText', label: 'Badge Label', type: 'text', category: 'props' },
    { name: 'productPrice', label: 'Sample Price (Paise)', type: 'number', category: 'props' },
    { name: 'ctaText', label: 'Button CTA', type: 'text', category: 'props' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
  ],
  dataBindingSlots: ['products.price'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext }) => {
    const title = node.props.title || 'Instant Bank Discounts & No-Cost EMI Options';
    const subtitle = node.props.subtitle;
    const badgeText = node.props.badgeText || '💳 Bank Partnerships';
    const price = Number(node.props.productPrice) || 2999000;
    const ctaText = node.props.ctaText || 'Check Card Eligibility';
    const currency = dataContext?.settings?.currency || 'INR';

    const [activeTab, setActiveTab] = useSafeState<'offers' | 'emi'>('offers');

    const bankOffers = [
      { bank: 'HDFC Bank', offer: '10% Instant Discount up to ₹2,500 on Credit Cards', code: 'HDFCINSTANT', tag: 'Most Popular' },
      { bank: 'ICICI Bank', offer: 'Flat ₹1,500 Instant Discount on NetBanking & EMI', code: 'ICICIFESTIVE', tag: 'Instant Code' },
      { bank: 'Axis Bank', offer: '5% Unlimited Cashback on Axis Bank Credit Cards', code: 'AXISCASHBACK', tag: 'Cashback' },
      { bank: 'SBI Card', offer: 'Flat ₹1,250 Off on SBI Credit Card EMI transactions', code: 'SBISPECIAL', tag: 'EMI Offer' },
    ];

    const emiTenures = [
      { months: 3, monthly: Math.round(price / 3), totalInterest: 0 },
      { months: 6, monthly: Math.round(price / 6), totalInterest: 0 },
      { months: 9, monthly: Math.round(price / 9), totalInterest: 0 },
      { months: 12, monthly: Math.round(price / 12), totalInterest: 0 },
    ];

    const customStyles = convertStylesToCss(node.styles);

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full relative overflow-hidden py-14 px-4 sm:px-8 border-b border-slate-800/60"
      >
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            {badgeText && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 text-violet-400 border border-violet-500/20 text-xs font-bold uppercase tracking-wider">
                {badgeText}
              </span>
            )}
            <h2 className="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight break-words">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words">
                {subtitle}
              </p>
            )}
          </div>

          {/* Toggle Switch */}
          <div className="flex justify-center">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-1.5 flex gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('offers')}
                className={`py-2 px-5 rounded-xl font-bold text-xs transition cursor-pointer ${
                  activeTab === 'offers'
                    ? 'bg-violet-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                🏷️ Bank Offers ({bankOffers.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('emi')}
                className={`py-2 px-5 rounded-xl font-bold text-xs transition cursor-pointer ${
                  activeTab === 'emi'
                    ? 'bg-violet-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                💳 No-Cost EMI Plans
              </button>
            </div>
          </div>

          {activeTab === 'offers' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {bankOffers.map((b, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800/90 hover:border-violet-500/40 transition-colors flex items-start gap-3.5"
                >
                  <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center justify-center font-bold text-sm shrink-0">
                    💳
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{b.bank}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 font-bold">
                        {b.tag}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{b.offer}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-slate-500 font-mono">Code: {b.code}</span>
                      <button
                        type="button"
                        onClick={() => alert(`Offer code ${b.code} applied to checkout!`)}
                        className="text-[10px] text-violet-400 hover:text-violet-300 font-bold cursor-pointer"
                      >
                        Apply Code →
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {emiTenures.map((emi) => (
                  <div
                    key={emi.months}
                    className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 text-center space-y-3"
                  >
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold uppercase tracking-wider">
                      Zero Interest
                    </span>
                    <h3 className="font-heading text-xl font-bold text-white font-mono">
                      {formatPrice(emi.monthly, currency)}
                      <span className="text-xs text-slate-400 font-normal"> /mo</span>
                    </h3>
                    <p className="text-xs text-slate-300 font-medium">{emi.months} Months Plan</p>
                    <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 space-y-0.5">
                      <div>Total: {formatPrice(price, currency)}</div>
                      <div className="text-emerald-400 font-bold">Effective Interest: ₹0</div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-center pt-2">
                <button
                  type="button"
                  className="py-2.5 px-6 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs uppercase tracking-wider transition shadow-lg cursor-pointer"
                >
                  {ctaText}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || 'Instant Bank Discounts & No-Cost EMI Options';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '💳 Bank Partnerships';
    const price = Number(node.props.productPrice) || 2999000;
    const ctaText = node.props.ctaText || 'Check Card Eligibility';

    const pTotal = Math.round(price / 100);
    const m3 = Math.round(pTotal / 3);
    const m6 = Math.round(pTotal / 6);
    const m12 = Math.round(pTotal / 12);

    return `
      <section class="bank-offers-section py-16 px-4 sm:px-8 border-b border-slate-800/60" style="background-color:${node.styles?.backgroundColor || '#0F172A'};" data-bank-offers="true">
        <div class="max-w-5xl mx-auto space-y-8">
          <div class="text-center max-w-3xl mx-auto space-y-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 text-violet-400 border border-violet-500/20 text-xs font-bold uppercase tracking-wider">${badgeText}</span>
            <h2 class="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight">${title}</h2>
            ${subtitle ? `<p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${subtitle}</p>` : ''}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="p-4 rounded-2xl bg-slate-900/80 border border-slate-800/90 flex items-start gap-3.5">
              <div class="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center justify-center font-bold text-sm shrink-0">💳</div>
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex items-center justify-between"><span class="text-xs font-bold text-white">HDFC Bank</span><span class="text-[10px] font-mono px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 font-bold">Most Popular</span></div>
                <p class="text-[11px] text-slate-300">10% Instant Discount up to ₹2,500 on Credit Cards</p>
                <div class="text-[10px] text-slate-500 font-mono">Code: HDFCINSTANT</div>
              </div>
            </div>
            <div class="p-4 rounded-2xl bg-slate-900/80 border border-slate-800/90 flex items-start gap-3.5">
              <div class="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center justify-center font-bold text-sm shrink-0">💳</div>
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex items-center justify-between"><span class="text-xs font-bold text-white">ICICI Bank</span><span class="text-[10px] font-mono px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 font-bold">Instant Code</span></div>
                <p class="text-[11px] text-slate-300">Flat ₹1,500 Instant Discount on NetBanking & EMI</p>
                <div class="text-[10px] text-slate-500 font-mono">Code: ICICIFESTIVE</div>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div class="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-1">
              <span class="text-[10px] uppercase font-bold text-emerald-400">3 Months No-Cost EMI</span>
              <div class="font-heading text-lg font-bold text-white font-mono">₹${m3.toLocaleString('en-IN')}/mo</div>
              <p class="text-[10px] text-slate-400">Total ₹${pTotal.toLocaleString('en-IN')} (Interest ₹0)</p>
            </div>
            <div class="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-1">
              <span class="text-[10px] uppercase font-bold text-emerald-400">6 Months No-Cost EMI</span>
              <div class="font-heading text-lg font-bold text-white font-mono">₹${m6.toLocaleString('en-IN')}/mo</div>
              <p class="text-[10px] text-slate-400">Total ₹${pTotal.toLocaleString('en-IN')} (Interest ₹0)</p>
            </div>
            <div class="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-1">
              <span class="text-[10px] uppercase font-bold text-emerald-400">12 Months No-Cost EMI</span>
              <div class="font-heading text-lg font-bold text-white font-mono">₹${m12.toLocaleString('en-IN')}/mo</div>
              <p class="text-[10px] text-slate-400">Total ₹${pTotal.toLocaleString('en-IN')} (Interest ₹0)</p>
            </div>
          </div>
        </div>
      </section>
    `;
  },
};

// ==============================================================================
// 27. VERIFIED PHOTO REVIEWS WALL
// (Inspired by Flipkart Customer Gallery / Saudewala Real Reviews)
// ==============================================================================
export const verifiedPhotoReviewsDefinition: ComponentDefinition = {
  type: 'verified-photo-reviews',
  label: 'Verified Buyer Photo Reviews Wall',
  category: 'commerce',
  defaultProps: {
    title: 'Real Verified Buyer Unboxings & Photo Reviews',
    subtitle: 'See authentic condition photos and unboxing feedback from over 12,000+ verified customers nationwide.',
    badgeText: '⭐ 4.9/5 Rating (1,420+ Reviews)',
    reviews: [
      {
        id: 'rev_1',
        author: 'Arjun Mehta',
        city: 'Bengaluru',
        rating: 5,
        device: 'ThinkPad X1 Carbon Gen 9 (Grade A++)',
        comment: 'Received in pristine condition! Battery health is 94% with zero scratches. Packing was top-notch with original charger.',
        photoUrl: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?q=80&w=400',
        verified: true,
        helpfulCount: 42,
      },
      {
        id: 'rev_2',
        author: 'Sneha Rao',
        city: 'Mumbai',
        rating: 5,
        device: 'MacBook Air M1 (Grade A)',
        comment: 'Super fast delivery. Screen is 100% spotless. Saved ₹35,000 compared to brand new retail!',
        photoUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=400',
        verified: true,
        helpfulCount: 38,
      },
      {
        id: 'rev_3',
        author: 'Vikram Singh',
        city: 'Delhi NCR',
        rating: 5,
        device: 'Dell Latitude 7420 (Grade A++)',
        comment: 'Corporate certified machine. Everything tested and working flawlessly. Will definitely buy again for my team.',
        photoUrl: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?q=80&w=400',
        verified: true,
        helpfulCount: 29,
      },
      {
        id: 'rev_4',
        author: 'Priya Sharma',
        city: 'Hyderabad',
        rating: 5,
        device: 'iPad Pro 11" M1 (Grade A++)',
        comment: 'Amazing experience. 1 year warranty card and diagnostic sheet included inside the box.',
        photoUrl: 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?q=80&w=400',
        verified: true,
        helpfulCount: 51,
      },
    ],
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Section Subtitle', type: 'textarea', category: 'props' },
    { name: 'badgeText', label: 'Badge Label', type: 'text', category: 'props' },
    { name: 'reviews', label: 'Customer Photo Reviews', type: 'list', category: 'props' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
  ],
  dataBindingSlots: ['store.reviews'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node }) => {
    const title = node.props.title || 'Real Verified Buyer Unboxings & Photo Reviews';
    const subtitle = node.props.subtitle;
    const badgeText = node.props.badgeText || '⭐ 4.9/5 Rating (1,420+ Reviews)';
    const reviews: Array<any> = Array.isArray(node.props.reviews) && node.props.reviews.length > 0
      ? node.props.reviews
      : [
          {
            id: 'rev_1',
            author: 'Arjun Mehta',
            city: 'Bengaluru',
            rating: 5,
            device: 'ThinkPad X1 Carbon Gen 9 (Grade A++)',
            comment: 'Received in pristine condition! Battery health is 94% with zero scratches.',
            photoUrl: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?q=80&w=400',
            verified: true,
            helpfulCount: 42,
          },
          {
            id: 'rev_2',
            author: 'Sneha Rao',
            city: 'Mumbai',
            rating: 5,
            device: 'MacBook Air M1 (Grade A)',
            comment: 'Super fast delivery. Screen is 100% spotless. Saved ₹35,000!',
            photoUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=400',
            verified: true,
            helpfulCount: 38,
          },
        ];

    const customStyles = convertStylesToCss(node.styles);

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full relative overflow-hidden py-14 px-4 sm:px-8 border-b border-slate-800/60"
      >
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            {badgeText && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-bold uppercase tracking-wider">
                {badgeText}
              </span>
            )}
            <h2 className="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight break-words">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words">
                {subtitle}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {reviews.map((rev, idx) => (
              <div
                key={rev.id || idx}
                className="bg-slate-900/80 border border-slate-800/90 rounded-2xl overflow-hidden shadow-xl flex flex-col justify-between hover:border-slate-700 transition"
              >
                {rev.photoUrl && (
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-950">
                    <img
                      src={rev.photoUrl}
                      alt={rev.author}
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                    <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-mono text-emerald-400 font-bold flex items-center gap-1">
                      <span>✓</span>
                      <span>Verified Buyer</span>
                    </div>
                  </div>
                )}

                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1 text-amber-400 text-xs">
                      {'★'.repeat(rev.rating || 5)}
                    </div>
                            <h4 className="text-xs font-bold text-white break-words">{rev.device}</h4>
                            <p className="text-[11px] text-slate-300 leading-relaxed break-words">
                      &quot;{rev.comment}&quot;
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="font-semibold text-slate-200">{rev.author} ({rev.city})</span>
                    <span className="flex items-center gap-0.5">👍 {rev.helpfulCount || 12}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || 'Real Verified Buyer Unboxings & Photo Reviews';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '⭐ 4.9/5 Rating (1,420+ Reviews)';
    const reviews = Array.isArray(node.props.reviews) && node.props.reviews.length > 0 ? node.props.reviews : [
      {
        id: 'rev_1',
        author: 'Arjun Mehta',
        city: 'Bengaluru',
        rating: 5,
        device: 'ThinkPad X1 Carbon Gen 9 (Grade A++)',
        comment: 'Received in pristine condition! Battery health is 94% with zero scratches.',
        photoUrl: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?q=80&w=400',
        helpfulCount: 42,
      },
      {
        id: 'rev_2',
        author: 'Sneha Rao',
        city: 'Mumbai',
        rating: 5,
        device: 'MacBook Air M1 (Grade A)',
        comment: 'Super fast delivery. Screen is 100% spotless. Saved ₹35,000!',
        photoUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=400',
        helpfulCount: 38,
      },
    ];

    const cardsHtml = reviews
      .map(
        (rev: any) => `
        <div class="bg-slate-900/80 border border-slate-800/90 rounded-2xl overflow-hidden shadow-xl flex flex-col justify-between">
          ${rev.photoUrl ? `<div class="relative aspect-[4/3] w-full overflow-hidden bg-slate-950"><img src="${rev.photoUrl}" alt="${rev.author}" class="w-full h-full object-cover" /><div class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-[10px] font-mono text-emerald-400 font-bold">✓ Verified Buyer</div></div>` : ''}
          <div class="p-4 space-y-3 flex-1 flex flex-col justify-between">
            <div class="space-y-1.5">
              <div class="text-amber-400 text-xs">★★★★★</div>
              <h4 class="text-xs font-bold text-white">${rev.device}</h4>
              <p class="text-[11px] text-slate-300 leading-relaxed">"${rev.comment}"</p>
            </div>
            <div class="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
              <span class="font-semibold text-slate-200">${rev.author} (${rev.city})</span>
              <span>👍 ${rev.helpfulCount || 12}</span>
            </div>
          </div>
        </div>
      `
      )
      .join('\n');

    return `
      <section class="photo-reviews-section py-16 px-4 sm:px-8 border-b border-slate-800/60" style="background-color:${node.styles?.backgroundColor || '#0F172A'};">
        <div class="max-w-6xl mx-auto space-y-8">
          <div class="text-center max-w-3xl mx-auto space-y-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-bold uppercase tracking-wider">${badgeText}</span>
            <h2 class="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight">${title}</h2>
            ${subtitle ? `<p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${subtitle}</p>` : ''}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            ${cardsHtml}
          </div>
        </div>
      </section>
    `;
  },
};

// ==============================================================================
// 28. HARDWARE SPEC COMPARISON MATRIX
// (Inspired by NewJaisa / Reboot / EzyRefurb Value Matrix)
// ==============================================================================
export const specComparisonMatrixDefinition: ComponentDefinition = {
  type: 'spec-comparison-matrix',
  label: 'Certified Refurbished vs. Retail Comparison Matrix',
  category: 'commerce',
  defaultProps: {
    title: 'Certified Refurbished vs. Brand New Retail',
    subtitle: 'Uncompromised performance, factory-certified reliability, and massive financial & ecological savings.',
    badgeText: '⚖️ Value Transparency',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Section Subtitle', type: 'textarea', category: 'props' },
    { name: 'badgeText', label: 'Badge Label', type: 'text', category: 'props' },
    { name: 'reviews', label: 'Customer Photo Reviews', type: 'list', category: 'props' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
  ],
  dataBindingSlots: ['products.specs'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node }) => {
    const title = node.props.title || 'Certified Refurbished vs. Brand New Retail';
    const subtitle = node.props.subtitle;
    const badgeText = node.props.badgeText || '⚖️ Value Transparency';

    const comparisons = [
      { feature: 'Price & Savings', certified: 'Save 50% - 70% vs MRP', brandNew: '100% Full Retail Price', winner: 'certified' },
      { feature: 'Quality Testing', certified: '32-Point Rigorous Benchmarking', brandNew: 'Standard Factory Batch Sample', winner: 'certified' },
      { feature: 'Comprehensive Warranty', certified: '12 Months Free Doorstep Support', brandNew: '12 Months Limited Warranty', winner: 'tie' },
      { feature: 'Battery Health', certified: '≥85% OEM Capacity Guaranteed', brandNew: '100% Brand New', winner: 'brandNew' },
      { feature: 'Replacement Guarantee', certified: '7-Day Instant Replacement', brandNew: 'Service Center Escalation', winner: 'certified' },
      { feature: 'Ecological Impact', certified: '190kg CO2 Saved • E-Waste Diverted', brandNew: 'Raw Material Mining Impact', winner: 'certified' },
      { feature: 'Pre-loaded Software', certified: 'Genuine OS + Essential Productivity', brandNew: 'Trialware & Bloatware', winner: 'certified' },
    ];

    const customStyles = convertStylesToCss(node.styles);

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full relative overflow-hidden py-14 px-4 sm:px-8 border-b border-slate-800/60"
      >
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            {badgeText && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold uppercase tracking-wider">
                {badgeText}
              </span>
            )}
            <h2 className="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight break-words">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words">
                {subtitle}
              </p>
            )}
          </div>

          {/* Side-by-Side Comparison Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 shadow-2xl">
            <div className="grid grid-cols-12 bg-slate-950 p-4 border-b border-slate-800 text-xs font-bold uppercase tracking-wider">
              <div className="col-span-4 text-slate-400">Feature Matrix</div>
              <div className="col-span-4 text-emerald-400 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-sm">verified</span>
                <span>SellerHub Certified</span>
              </div>
              <div className="col-span-4 text-slate-400">Brand New Retail</div>
            </div>

            <div className="divide-y divide-slate-800/80">
              {comparisons.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 p-4 text-xs items-center hover:bg-slate-800/30 transition">
                  <div className="col-span-4 font-bold text-white">{row.feature}</div>
                  <div className="col-span-4 text-emerald-300 font-semibold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-emerald-400 text-sm">check_circle</span>
                    <span>{row.certified}</span>
                  </div>
                  <div className="col-span-4 text-slate-400">{row.brandNew}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || 'Certified Refurbished vs. Brand New Retail';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '⚖️ Value Transparency';

    return `
      <section class="spec-comparison-section py-16 px-4 sm:px-8 border-b border-slate-800/60" style="background-color:${node.styles?.backgroundColor || '#0F172A'};">
        <div class="max-w-4xl mx-auto space-y-8">
          <div class="text-center max-w-2xl mx-auto space-y-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold uppercase tracking-wider">${badgeText}</span>
            <h2 class="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight">${title}</h2>
            ${subtitle ? `<p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${subtitle}</p>` : ''}
          </div>

          <div class="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 shadow-2xl">
            <div class="grid grid-cols-12 bg-slate-950 p-4 border-b border-slate-800 text-xs font-bold uppercase tracking-wider">
              <div class="col-span-4 text-slate-400">Feature Matrix</div>
              <div class="col-span-4 text-emerald-400">SellerHub Certified</div>
              <div class="col-span-4 text-slate-400">Brand New Retail</div>
            </div>
            <div class="divide-y divide-slate-800/80">
              <div class="grid grid-cols-12 p-4 text-xs items-center"><div class="col-span-4 font-bold text-white">Price & Savings</div><div class="col-span-4 text-emerald-300 font-semibold">✓ Save 50% - 70% vs MRP</div><div class="col-span-4 text-slate-400">100% Full Retail Price</div></div>
              <div class="grid grid-cols-12 p-4 text-xs items-center"><div class="col-span-4 font-bold text-white">Quality Testing</div><div class="col-span-4 text-emerald-300 font-semibold">✓ 32-Point Rigorous Diagnostic</div><div class="col-span-4 text-slate-400">Batch Sample Testing</div></div>
              <div class="grid grid-cols-12 p-4 text-xs items-center"><div class="col-span-4 font-bold text-white">Warranty</div><div class="col-span-4 text-emerald-300 font-semibold">✓ 12 Months Doorstep Warranty</div><div class="col-span-4 text-slate-400">12 Months Limited</div></div>
              <div class="grid grid-cols-12 p-4 text-xs items-center"><div class="col-span-4 font-bold text-white">Ecological Impact</div><div class="col-span-4 text-emerald-300 font-semibold">✓ 190kg CO2 Saved • Zero E-Waste</div><div class="col-span-4 text-slate-400">High Environmental Cost</div></div>
            </div>
          </div>
        </div>
      </section>
    `;
  },
};

// ==============================================================================
// 29. PINCODE DELIVERY & COD CHECKER
// (Inspired by Flipkart / Cashify / Saudewala Pincode Validator)
// ==============================================================================
export const pincodeCheckerDefinition: ComponentDefinition = {
  type: 'pincode-checker',
  label: 'Hyperlocal Pincode Delivery & COD Checker',
  category: 'commerce',
  defaultProps: {
    title: 'Check Express Delivery & COD at Your Pincode',
    subtitle: 'Enter your 6-digit postal code to check real-time courier dispatch speeds, cash on delivery eligibility, and local hub pickups.',
    badgeText: '📍 Hyperlocal Logistics',
    defaultPincode: '110001',
    courierPartners: 'BlueDart Air • Delhivery Express • DTDC Air',
    freeDeliveryThreshold: 'Orders above ₹499',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '48px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Section Subtitle', type: 'textarea', category: 'props' },
    { name: 'badgeText', label: 'Badge Label', type: 'text', category: 'props' },
    { name: 'defaultPincode', label: 'Default Test Pincode', type: 'text', category: 'props' },
    { name: 'courierPartners', label: 'Courier Partners List', type: 'text', category: 'props' },
    { name: 'freeDeliveryThreshold', label: 'Free Delivery Threshold', type: 'text', category: 'props' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
  ],
  dataBindingSlots: ['logistics.deliveryRules'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node }) => {
    const title = node.props.title || 'Check Express Delivery & COD at Your Pincode';
    const subtitle = node.props.subtitle;
    const badgeText = node.props.badgeText || '📍 Hyperlocal Logistics';
    const courierPartners = node.props.courierPartners || 'BlueDart Air • Delhivery Express • DTDC Air';
    const freeDeliveryThreshold = node.props.freeDeliveryThreshold || 'Orders above ₹499';

    const [pincode, setPincode] = useSafeState<string>(node.props.defaultPincode || '110001');
    const [result, setResult] = useSafeState<{ status: 'valid' | 'invalid' | 'idle'; msg: string; days: string }>({
      status: 'valid',
      msg: 'Express Air Dispatch Available • Cash on Delivery Active',
      days: 'Delivery in 2 - 3 Business Days',
    });

    const handleCheck = () => {
      const clean = pincode.trim();
      if (/^[1-9][0-9]{5}$/.test(clean)) {
        setResult({
          status: 'valid',
          msg: `Pincode ${clean} is fully serviceable via ${courierPartners}`,
          days: clean.startsWith('11') || clean.startsWith('40') || clean.startsWith('56')
            ? 'Next-Day Priority Delivery Available'
            : 'Delivery in 2 - 3 Business Days',
        });
      } else {
        setResult({
          status: 'invalid',
          msg: 'Please enter a valid 6-digit Indian Postal PIN code',
          days: '',
        });
      }
    };

    const customStyles = convertStylesToCss(node.styles);

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full relative overflow-hidden py-12 px-4 sm:px-8 border-b border-slate-800/60"
      >
        <div className="max-w-3xl mx-auto rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-1.5">
            {badgeText && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold uppercase tracking-wider">
                {badgeText}
              </span>
            )}
            <h3 className="font-heading text-xl sm:text-2xl font-bold text-white tracking-tight break-words">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-slate-300 leading-relaxed break-words">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto">
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">location_on</span>
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit PIN code..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white outline-none focus:border-emerald-500 font-mono"
              />
            </div>
            <button
              type="button"
              onClick={handleCheck}
              className="py-2.5 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition cursor-pointer shrink-0"
            >
              Verify Pincode
            </button>
          </div>

          {result.status === 'valid' && (
            <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-center space-y-1">
              <div className="text-xs font-bold text-emerald-400 flex items-center justify-center gap-1.5">
                <span className="material-symbols-outlined text-sm">check_circle</span>
                <span>{result.days}</span>
              </div>
              <p className="text-[11px] text-slate-300">{result.msg}</p>
              <div className="flex items-center justify-center gap-3 pt-1 text-[10px] text-slate-400">
                <span>✓ Free Delivery ({freeDeliveryThreshold})</span>
                <span>•</span>
                <span>✓ Cash on Delivery (COD) Available</span>
              </div>
            </div>
          )}

          {result.status === 'invalid' && (
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-center text-xs text-rose-300">
              {result.msg}
            </div>
          )}
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || 'Check Express Delivery & COD at Your Pincode';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '📍 Hyperlocal Logistics';
    const defaultPincode = node.props.defaultPincode || '110001';
    const freeDeliveryThreshold = node.props.freeDeliveryThreshold || 'Orders above ₹499';

    return `
      <section class="pincode-checker-section py-12 px-4 sm:px-8 border-b border-slate-800/60" style="background-color:${node.styles?.backgroundColor || '#0F172A'};" data-pincode-checker="true">
        <div class="max-w-3xl mx-auto rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6">
          <div class="text-center space-y-1.5">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold uppercase tracking-wider">${badgeText}</span>
            <h3 class="font-heading text-xl sm:text-2xl font-bold text-white tracking-tight">${title}</h3>
            ${subtitle ? `<p class="text-xs text-slate-300 leading-relaxed">${subtitle}</p>` : ''}
          </div>

          <div class="flex flex-col sm:flex-row gap-2 max-w-md mx-auto">
            <input type="text" maxlength="6" value="${defaultPincode}" placeholder="Enter 6-digit PIN code..." class="pincode-input w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white outline-none focus:border-emerald-500 font-mono" />
            <button type="button" class="pincode-check-btn py-2.5 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition shrink-0">Verify Pincode</button>
          </div>

          <div class="pincode-result-box p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-center space-y-1">
            <div class="text-xs font-bold text-emerald-400 pincode-status-title">✓ Delivery in 2 - 3 Business Days</div>
            <p class="text-[11px] text-slate-300 pincode-status-desc">Express Air Dispatch Active • Cash on Delivery Eligible</p>
            <div class="flex items-center justify-center gap-3 pt-1 text-[10px] text-slate-400">
              <span>✓ Free Delivery (${freeDeliveryThreshold})</span>
              <span>•</span>
              <span>✓ Doorstep Inspection</span>
            </div>
          </div>
        </div>
      </section>
    `;
  },
};

// ==============================================================================
// 30. QC DIGITAL CERTIFICATE BADGE
// (Inspired by XtraCover / Cashify / Reboot Quality Certificate)
// ==============================================================================
export const qcCertificateBadgeDefinition: ComponentDefinition = {
  type: 'qc-certificate-badge',
  label: 'Digital QC Certificate & Serial Verification',
  category: 'commerce',
  defaultProps: {
    title: 'Digital Certificate of Inspection & Authenticity',
    subtitle: 'Each sovereign refurbished unit is assigned an individual serialized quality ledger pass signed off by certified master engineers.',
    badgeText: '🏅 ISO 9001:2015 Quality Seal',
    certificateNumber: 'QC-2026-IND-94821',
    technicianName: 'Hardware Diagnostic Engineer #42',
    testedPoints: 32,
    securityHash: 'SHA256: 8f9c104e...3b219a',
  },
  defaultStyles: {
    backgroundColor: 'var(--color-surface, #0F172A)',
    padding: '64px 24px',
  },
  editableControls: [
    { name: 'title', label: 'Section Title', type: 'text', category: 'props' },
    { name: 'subtitle', label: 'Section Subtitle', type: 'textarea', category: 'props' },
    { name: 'badgeText', label: 'Badge Label', type: 'text', category: 'props' },
    { name: 'certificateNumber', label: 'Certificate Serial Number', type: 'text', category: 'props' },
    { name: 'technicianName', label: 'Inspected By / Technician', type: 'text', category: 'props' },
    { name: 'testedPoints', label: 'Total Diagnostic Checkpoints', type: 'number', category: 'props' },
    { name: 'securityHash', label: 'Verification Hash Stamp', type: 'text', category: 'props' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
  ],
  dataBindingSlots: ['products.qcSerial'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node }) => {
    const title = node.props.title || 'Digital Certificate of Inspection & Authenticity';
    const subtitle = node.props.subtitle;
    const badgeText = node.props.badgeText || '🏅 ISO 9001:2015 Quality Seal';
    const certNum = node.props.certificateNumber || 'QC-2026-IND-94821';
    const technician = node.props.technicianName || 'Senior Diagnostic Specialist';
    const points = Number(node.props.testedPoints) || 32;
    const hash = node.props.securityHash || 'SHA256: 8f9c104e...3b219a';

    const customStyles = convertStylesToCss(node.styles);

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={customStyles}
        className="w-full relative overflow-hidden py-14 px-4 sm:px-8 border-b border-slate-800/60"
      >
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            {badgeText && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-bold uppercase tracking-wider">
                {badgeText}
              </span>
            )}
            <h2 className="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight break-words">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words">
                {subtitle}
              </p>
            )}
          </div>

          {/* Holographic Border Certificate Plaque */}
          <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-2 border-amber-500/40 shadow-2xl relative overflow-hidden space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">🏅</span>
                  <span className="font-heading text-lg font-bold text-amber-400 uppercase tracking-widest">
                    Certificate of Quality
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono">Issued under SellerHub Refurbished Protocol</p>
              </div>
              <div className="text-left sm:text-right font-mono">
                <span className="text-[10px] text-slate-500 uppercase block">Serial Verification</span>
                <span className="text-xs font-bold text-emerald-400">{certNum}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Total Checkpoints</span>
                <div className="font-heading text-xl font-bold text-white font-mono">{points} / {points} Passed</div>
                <span className="text-[10px] text-emerald-400 font-semibold">100% Hardware Pass</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Lead Technician</span>
                <div className="font-heading text-sm font-bold text-white break-words">{technician}</div>
                <span className="text-[10px] text-emerald-400 font-semibold">Digitally Signed & Sealed</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Security Hash</span>
                <div className="text-[11px] font-mono text-slate-300 break-all">{hash}</div>
                <span className="text-[10px] text-slate-500">Tamper-Proof Verification</span>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-400 border-t border-slate-800">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>Valid for 365 Days Warranty Registration</span>
              </span>
              <button
                type="button"
                onClick={() => alert(`Certificate ${certNum} verified in SellerHub Hardware Registry!`)}
                className="text-amber-400 hover:text-amber-300 font-bold font-mono text-xs cursor-pointer"
              >
                Verify Digital Ledger →
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const title = node.props.title || 'Digital Certificate of Inspection & Authenticity';
    const subtitle = node.props.subtitle || '';
    const badgeText = node.props.badgeText || '🏅 ISO 9001:2015 Quality Seal';
    const certNum = node.props.certificateNumber || 'QC-2026-IND-94821';
    const technician = node.props.technicianName || 'Senior Diagnostic Specialist';
    const points = Number(node.props.testedPoints) || 32;
    const hash = node.props.securityHash || 'SHA256: 8f9c104e...3b219a';

    return `
      <section class="qc-certificate-section py-16 px-4 sm:px-8 border-b border-slate-800/60" style="background-color:${node.styles?.backgroundColor || '#0F172A'};">
        <div class="max-w-4xl mx-auto space-y-8">
          <div class="text-center max-w-2xl mx-auto space-y-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-bold uppercase tracking-wider">${badgeText}</span>
            <h2 class="font-heading text-2xl sm:text-4xl font-bold text-white tracking-tight">${title}</h2>
            ${subtitle ? `<p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${subtitle}</p>` : ''}
          </div>

          <div class="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-2 border-amber-500/40 shadow-2xl relative overflow-hidden space-y-6">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
              <div class="space-y-1">
                <div class="flex items-center gap-2"><span class="text-2xl">🏅</span><span class="font-heading text-lg font-bold text-amber-400 uppercase tracking-widest">Certificate of Quality</span></div>
                <p class="text-xs text-slate-400 font-mono">Issued under SellerHub Refurbished Protocol</p>
              </div>
              <div class="text-left sm:text-right font-mono">
                <span class="text-[10px] text-slate-500 uppercase block">Serial Verification</span>
                <span class="text-xs font-bold text-emerald-400">${certNum}</span>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                <span class="text-[10px] uppercase font-bold text-slate-400">Total Checkpoints</span>
                <div class="font-heading text-xl font-bold text-white font-mono">${points} / ${points} Passed</div>
                <span class="text-[10px] text-emerald-400 font-semibold">100% Hardware Pass</span>
              </div>
              <div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                <span class="text-[10px] uppercase font-bold text-slate-400">Lead Technician</span>
                <div class="font-heading text-sm font-bold text-white break-words">${technician}</div>
                <span class="text-[10px] text-emerald-400 font-semibold">Digitally Signed & Sealed</span>
              </div>
              <div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                <span class="text-[10px] uppercase font-bold text-slate-400">Security Hash</span>
                <div class="text-[11px] font-mono text-slate-300 break-all">${hash}</div>
                <span class="text-[10px] text-slate-500">Tamper-Proof Verification</span>
              </div>
            </div>

            <div class="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-400 border-t border-slate-800">
              <span class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-emerald-400"></span><span>Valid for 365 Days Warranty Registration</span></span>
              <span class="text-amber-400 font-bold font-mono text-xs">Digitally Sealed & Verified</span>
            </div>
          </div>
        </div>
      </section>
    `;
  },
};

// ==============================================================================
// 35. PRODUCT DETAIL SHOWCASE (CANONICAL PDP EXPERIENCE)
// ==============================================================================
export const productDetailDefinition: ComponentDefinition = {
  type: 'product-detail',
  label: 'Product Detail Showcase',
  category: 'commerce',
  defaultProps: {
    title: 'Dynamic Product Showcase',
    badgeText: 'GI Certified Creation',
    showTrustRibbon: true,
    showPincodeChecker: true,
    defaultActiveTab: 'specs',
    dynamicTabsOnly: true,
    compactSpecsLimit: 6,
    showSpecifications: true,
    specsTabLabel: 'Specifications',
    showManufacturingTab: true,
    manufacturingTabLabel: 'Manufacturing Info',
    showWarrantyTab: true,
    warrantyTabLabel: 'Warranty',
    showCallChatTab: true,
    callChatTabLabel: 'Call & Chat',
    showDescriptionTab: true,
    descriptionTabLabel: 'Description',
    showDocumentsTab: true,
    documentsTabLabel: 'Manuals & Compliance',
    showTabIcons: true,
    showTabCounts: true,
    showCareInstructions: true,
    showHsnGstInMfg: true,
    showCallOption: true,
    showChatOption: true,
    supportPhoneOverride: '',
    supportWhatsappOverride: '',
    supportEmailOverride: '',
    supportHoursOverride: '',
    showProvenance: true,
  },
  defaultStyles: {
    padding: '40px 16px',
    tabStyle: 'underline',
    tabAlignment: 'left',
    specsLayout: 'cards',
  },
  editableControls: [
    { name: 'badgeText', label: 'Badge Text', type: 'text', category: 'props' },
    { name: 'showTrustRibbon', label: 'Show Trust Ribbon', type: 'boolean', category: 'props' },
    { name: 'showPincodeChecker', label: 'Show Delivery Pincode Checker', type: 'boolean', category: 'props' },
    {
      name: 'defaultActiveTab',
      label: 'Default Active Tab',
      type: 'select',
      category: 'props',
      options: [
        { label: 'Specifications', value: 'specs' },
        { label: 'Manufacturing Info', value: 'manufacturing' },
        { label: 'Warranty', value: 'warranty' },
        { label: 'Call & Chat', value: 'contact' },
        { label: 'Description', value: 'desc' },
        { label: 'Manuals & Compliance', value: 'documents' },
      ],
    },
    { name: 'dynamicTabsOnly', label: 'Hide Empty Tabs Dynamically', type: 'boolean', category: 'props' },
    { name: 'showTabIcons', label: 'Show Icons in Tabs', type: 'boolean', category: 'props' },
    { name: 'showTabCounts', label: 'Show Item Count Badges in Tabs', type: 'boolean', category: 'props' },
    { name: 'compactSpecsLimit', label: 'Compact Specs Row Limit', type: 'number', category: 'props' },
    { name: 'showSpecifications', label: 'Show Specifications Tab', type: 'boolean', category: 'props' },
    { name: 'specsTabLabel', label: 'Specifications Tab Label', type: 'text', category: 'props' },
    { name: 'showManufacturingTab', label: 'Show Manufacturing Info Tab', type: 'boolean', category: 'props' },
    { name: 'manufacturingTabLabel', label: 'Manufacturing Tab Label', type: 'text', category: 'props' },
    { name: 'showCareInstructions', label: 'Show Care Instructions Card', type: 'boolean', category: 'props' },
    { name: 'showHsnGstInMfg', label: 'Show HSN & GST Compliance Badges', type: 'boolean', category: 'props' },
    { name: 'showWarrantyTab', label: 'Show Warranty Tab', type: 'boolean', category: 'props' },
    { name: 'warrantyTabLabel', label: 'Warranty Tab Label', type: 'text', category: 'props' },
    { name: 'showCallChatTab', label: 'Show Call & Chat Tab', type: 'boolean', category: 'props' },
    { name: 'callChatTabLabel', label: 'Call & Chat Tab Label', type: 'text', category: 'props' },
    { name: 'showDescriptionTab', label: 'Show Description Tab', type: 'boolean', category: 'props' },
    { name: 'descriptionTabLabel', label: 'Description Tab Label', type: 'text', category: 'props' },
    { name: 'showDocumentsTab', label: 'Show Manuals & Compliance Tab', type: 'boolean', category: 'props' },
    { name: 'documentsTabLabel', label: 'Manuals Tab Label', type: 'text', category: 'props' },
    { name: 'showCallOption', label: 'Enable Call / Phone Option', type: 'boolean', category: 'props' },
    { name: 'showChatOption', label: 'Enable WhatsApp & Live Chat', type: 'boolean', category: 'props' },
    { name: 'supportPhoneOverride', label: 'Support Phone (Override)', type: 'text', category: 'props' },
    { name: 'supportWhatsappOverride', label: 'Support WhatsApp (Override)', type: 'text', category: 'props' },
    { name: 'supportEmailOverride', label: 'Support Email (Override)', type: 'text', category: 'props' },
    { name: 'supportHoursOverride', label: 'Support Hours (Override)', type: 'text', category: 'props' },
    { name: 'showProvenance', label: 'Include Origin & Craft Provenance', type: 'boolean', category: 'props' },
    // Design Tab — Pro PDP Tabs & Cards Styles
    {
      name: 'tabStyle',
      label: 'Tab Bar Style',
      type: 'select',
      category: 'styles',
      defaultValue: 'underline',
      options: [
        { label: 'Classic Underline', value: 'underline' },
        { label: 'Modern Pills', value: 'pills' },
        { label: 'Segmented Bar', value: 'segmented' },
        { label: 'Elevated Cards', value: 'cards' },
      ],
    },
    {
      name: 'tabAlignment',
      label: 'Tab Bar Alignment',
      type: 'select',
      category: 'styles',
      defaultValue: 'left',
      options: [
        { label: 'Left (Scrollable)', value: 'left' },
        { label: 'Centered', value: 'center' },
        { label: 'Full-Width Stretch', value: 'stretch' },
      ],
    },
    {
      name: 'specsLayout',
      label: 'Specifications Layout',
      type: 'select',
      category: 'styles',
      defaultValue: 'cards',
      options: [
        { label: '2-Column Cards Grid', value: 'cards' },
        { label: 'Striped Comparison Table', value: 'striped-table' },
      ],
    },
    { name: 'tabBgColor', label: 'Tab Container Background', type: 'color', category: 'styles', defaultValue: '' },
    { name: 'tabActiveBgColor', label: 'Active Tab Fill Color', type: 'color', category: 'styles', defaultValue: '' },
    { name: 'tabActiveTextColor', label: 'Active Tab Text / Accent Color', type: 'color', category: 'styles', defaultValue: '#10B981' },
    { name: 'tabInactiveTextColor', label: 'Inactive Tab Text Color', type: 'color', category: 'styles', defaultValue: '' },
    { name: 'tabBorderColor', label: 'Tab Panel Border Color', type: 'color', category: 'styles', defaultValue: '' },
    { name: 'specCardBgColor', label: 'Spec Card Surface Color', type: 'color', category: 'styles', defaultValue: '' },
    { name: 'specCardBorderColor', label: 'Spec Card Border Color', type: 'color', category: 'styles', defaultValue: '' },
  ],
  dataBindingSlots: ['products', 'inventory', 'store'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext, interactive }) => {
    // Check if data is loading from DataContext
    const isLoading = Boolean(dataContext?.isLoading);

    // Resolve product from DataContext (builder/preview mode)
    const matchedProd = dataContext?.selectedProductId
      ? dataContext?.products?.find(
          (item: any) =>
            item.id === dataContext.selectedProductId ||
            item.slug === dataContext.selectedProductId
        )
      : null;
    let resolvedProd = matchedProd || dataContext?.products?.[0];

    // In static/published mode, also check for globally injected product data
    // (set by /api/product/[id] route SSR or product-data-fetcher.js)
    if (!resolvedProd && typeof window !== 'undefined') {
      const globalProd = (window as any).__SOVEREIGN_PRODUCT__;
      if (globalProd && globalProd.id) {
        resolvedProd = globalProd;
      }
    }
    
    // Show skeleton while loading
    if (isLoading) {
      return (
        <section
          data-component-id={node.id}
          data-component-type={node.type}
          data-sovereign-id={node.id}
          data-sovereign-type={node.type}
          id="sovereign-product-detail-container"
          style={convertStylesToCss(node.styles)}
          className="py-8 sm:py-12 px-3 sm:px-6 max-w-6xl mx-auto"
        >
          <SkeletonDetail data-testid="product-detail-skeleton" />
        </section>
      );
    }
    
    if (!interactive && !resolvedProd) {
      return (
        <section
          data-component-id={node.id}
          data-component-type={node.type}
          id="sovereign-product-detail-container"
          style={convertStylesToCss(node.styles)}
          className="py-12 px-4 sm:px-6 max-w-4xl mx-auto"
        >
          <div className="py-16 px-6 text-center rounded-2xl border border-slate-800 bg-slate-900/50 space-y-4">
            <h2 className="font-heading text-xl font-bold text-white">No Products Listed Yet</h2>
            <p className="text-xs text-slate-400">
              This store does not have any listed products available to view right now.
            </p>
            <a
              href="shop.html"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
            >
              Browse Store →
            </a>
          </div>
        </section>
      );
    }
    const p = resolvedProd || {
      id: 'prod_sample_brass_diya',
      title: 'Royal Mayura Brass Diya Oil Lamp',
      price: 2499,
      mrp: 3499,
      effectiveMrpRupees: 3499,
      category: 'Brassware',
      description: 'Handcrafted lost-wax casting in virgin brass with antique lacquer patina by generational Moradabad artisans.',
      images: ['assets/images/placeholder.svg'],
      rating: 4.9,
      reviewCount: 38,
      stockStatus: 'in_stock',
      stockQuantity: 14,
      dimensions: '22cm x 15cm x 15cm',
      weight: '1.45 kg',
      artisanOrigin: 'Moradabad, Uttar Pradesh',
      craftsmanship: 'Traditional Lost-Wax Brass Casting',
    };

    const price =
      typeof p.basePrice === 'number' && p.basePrice > 0
        ? p.basePrice
        : typeof p.priceInRupees === 'number' && p.priceInRupees > 0
        ? p.priceInRupees
        : typeof p.price === 'number' && p.price >= 100000 && p.price % 100 === 0
        ? p.price / 100
        : Number(p.price) || 2499;

    const mrp =
      typeof p.baseMrp === 'number' && p.baseMrp > 0
        ? p.baseMrp
        : typeof p.comparePriceInRupees === 'number' && p.comparePriceInRupees > 0
        ? p.comparePriceInRupees
        : typeof p.comparePrice === 'number' && p.comparePrice >= 100000 && p.comparePrice % 100 === 0
        ? p.comparePrice / 100
        : Number(p.effectiveMrpRupees || p.mrp || p.compareAtPrice) || Math.round(price * 1.35);
    const hasDiscount = mrp > price;
    const discountPct = hasDiscount ? Math.round(((mrp - price) / mrp) * 100) : 0;
    const savingsAmount = hasDiscount ? mrp - price : 0;
    const customStyles = convertStylesToCss(node.styles);

    const specProfile = normalizeProductSpecificationProfile(p);
    const storeContact = (dataContext?.settings || dataContext?.store || {}) as Record<string, any>;
    const compactLimit = Math.max(2, Math.min(20, Number(node.props.compactSpecsLimit) || 6));
    const dynamicTabsOnly = node.props.dynamicTabsOnly !== false;
    const showSpecsProp = node.props.showSpecifications !== false;
    const showMfgProp = node.props.showManufacturingTab !== false;
    const showWarrantyProp = node.props.showWarrantyTab !== false;
    const showCallChatProp = node.props.showCallChatTab !== false;
    const showDescProp = node.props.showDescriptionTab !== false;
    const showDocsProp = node.props.showDocumentsTab !== false;
    const showTabIcons = node.props.showTabIcons !== false;
    const showTabCounts = node.props.showTabCounts !== false;
    const showCareProp = node.props.showCareInstructions !== false;
    const showHsnGstProp = node.props.showHsnGstInMfg !== false;
    const showCallOption = node.props.showCallOption !== false;
    const showChatOption = node.props.showChatOption !== false;
    const tabStyleMode = String((node.styles as any)?.tabStyle || node.props.tabStyle || 'underline');
    const tabAlignMode = String((node.styles as any)?.tabAlignment || node.props.tabAlignment || 'left');
    const specsLayoutMode = String((node.styles as any)?.specsLayout || node.props.specsLayout || 'cards');
    const pdpStyleVars = buildPdpTabStyleVars(node.styles as Record<string, any>);
    const resolvedSupportPhone = String(node.props.supportPhoneOverride || p.supportPhone || specProfile.supportPhone || storeContact.phone || storeContact.supportPhone || '').trim();
    const resolvedSupportWhatsapp = String(node.props.supportWhatsappOverride || p.supportWhatsapp || specProfile.supportWhatsapp || resolvedSupportPhone || '').trim();
    const resolvedSupportEmail = String(node.props.supportEmailOverride || p.supportEmail || specProfile.supportEmail || storeContact.email || storeContact.supportEmail || '').trim();
    const resolvedSupportHours = String(node.props.supportHoursOverride || p.supportHours || specProfile.supportHours || 'Mon–Sat, 10:00 AM – 7:00 PM').trim();
    const initialTabPref = String(node.props.defaultActiveTab || 'specs');
    const [activeDetailTab, setActiveDetailTab] = useSafeState<string>(initialTabPref);
    const [showAllSpecs, setShowAllSpecs] = useSafeState<boolean>(false);
    const [copiedContactField, setCopiedContactField] = useSafeState<string>('');
    const [activeImgIdx, setActiveImgIdx] = useSafeState<number>(0);
    const [qty, setQty] = useSafeState<number>(1);
    const [pincodeInput, setPincodeInput] = useSafeState<string>('110001');
    const [pincodeResult, setPincodeResult] = useSafeState<string>(
      'Standard dispatch: Delivery in 2–4 business days via sovereign express air courier.'
    );
    const [wishlisted, setWishlisted] = useSafeState<boolean>(false);
    const pdpImages: string[] = Array.isArray(p.images) && p.images.length > 0
      ? p.images.map((u: any) => normalizeCommerceImg(u) || 'assets/images/placeholder.svg')
      : [normalizeCommerceImg(p.coverImageUrl) || 'assets/images/placeholder.svg'];
    const safeImgIdx = activeImgIdx >= 0 && activeImgIdx < pdpImages.length ? activeImgIdx : 0;
    const activeMainImage = pdpImages[safeImgIdx] || 'assets/images/placeholder.svg';
    useSafeEffect(() => {
      setActiveDetailTab(initialTabPref);
    }, [initialTabPref]);
    const pdpOuterStyles = stripOuterLayoutStyles(customStyles);

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        data-sovereign-id={node.id}
        data-sovereign-type={node.type}
        id="sovereign-product-detail-container"
        data-default-tab={initialTabPref}
        data-dynamic-tabs={String(dynamicTabsOnly)}
        data-compact-specs-limit={String(compactLimit)}
        data-show-specs={String(showSpecsProp)}
        data-specs-label={node.props.specsTabLabel || 'Specifications'}
        data-show-manufacturing={String(showMfgProp)}
        data-manufacturing-label={node.props.manufacturingTabLabel || 'Manufacturing Info'}
        data-show-warranty={String(showWarrantyProp)}
        data-warranty-label={node.props.warrantyTabLabel || 'Warranty'}
        data-show-call-chat={String(showCallChatProp)}
        data-call-chat-label={node.props.callChatTabLabel || 'Call & Chat'}
        data-show-desc={String(showDescProp)}
        data-desc-label={node.props.descriptionTabLabel || 'Description'}
        data-show-docs={String(showDocsProp)}
        data-docs-label={node.props.documentsTabLabel || 'Manuals & Compliance'}
        data-show-tab-icons={String(showTabIcons)}
        data-show-tab-counts={String(showTabCounts)}
        data-show-care={String(showCareProp)}
        data-show-hsn-gst={String(showHsnGstProp)}
        data-tab-style={tabStyleMode}
        data-tab-align={tabAlignMode}
        data-specs-layout={specsLayoutMode}
        data-show-call={String(showCallOption)}
        data-show-chat={String(showChatOption)}
        data-support-phone={resolvedSupportPhone}
        data-support-whatsapp={resolvedSupportWhatsapp}
        data-support-email={resolvedSupportEmail}
        data-support-hours={resolvedSupportHours}
        data-show-provenance={String(node.props.showProvenance !== false)}
        style={{ ...pdpOuterStyles, ...pdpStyleVars }}
        className="py-8 sm:py-12 px-3 sm:px-6 max-w-6xl mx-auto"
      >
        <div className="text-xs text-slate-400 mb-6 flex items-center gap-2">
          <span className="text-slate-400">Home</span>
          <span>/</span>
          <span className="text-slate-400">Shop</span>
          <span>/</span>
          <span className="text-slate-200 font-medium">{p.title}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 items-start">
          {/* Gallery Showcase Studio */}
          <div className="space-y-4">
            <div
              id="product-zoom-container"
              className="aspect-square w-full rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden relative group select-none shadow-xl"
            >
              <img
                id="product-detail-main-image"
                src={activeMainImage}
                alt={p.title}
                className="w-full h-full object-cover origin-center"
              />
              <span
                id="product-detail-badge"
                className="absolute top-4 left-4 px-3 py-1 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-md pointer-events-none z-10"
              >
                {node.props.badgeText || 'GI Certified Creation'}
              </span>

              <button
                type="button"
                id="product-image-prev"
                onClick={() =>
                  setActiveImgIdx((prev) => (prev - 1 + pdpImages.length) % Math.max(1, pdpImages.length))
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-slate-700/80 text-white flex items-center justify-center transition-colors opacity-80 hover:opacity-100 cursor-pointer z-10 shadow-lg"
                title="Previous Image"
              >
                <span className="material-symbols-outlined text-lg leading-none pointer-events-none">chevron_left</span>
              </button>
              <button
                type="button"
                id="product-image-next"
                onClick={() => setActiveImgIdx((prev) => (prev + 1) % Math.max(1, pdpImages.length))}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-slate-700/80 text-white flex items-center justify-center transition-colors opacity-80 hover:opacity-100 cursor-pointer z-10 shadow-lg"
                title="Next Image"
              >
                <span className="material-symbols-outlined text-lg leading-none pointer-events-none">chevron_right</span>
              </button>
            </div>

            {/* Thumbnail Row */}
            <div className="flex gap-2.5 overflow-x-auto py-1 px-0.5 no-scrollbar">
              {(pdpImages.length > 0 ? pdpImages : ['assets/images/placeholder.svg']).map((thumbSrc, idx) => (
                <button
                  type="button"
                  key={`${thumbSrc}-${idx}`}
                  onClick={() => setActiveImgIdx(idx)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all p-0 ${
                    idx === safeImgIdx ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-800 opacity-60 hover:opacity-100'
                  }`}
                >
                  <img
                    src={thumbSrc}
                    alt={`${p.title} thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Details & Actions Column */}
          <div className="space-y-6">
            <div className="space-y-2 border-b border-slate-800 pb-5">
              <div className="flex items-center justify-between gap-2">
                <span id="product-detail-category" className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold">
                  {p.category || 'Handcrafted Artifact'}
                </span>
                <span id="product-stock-badge" className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  {p.stockStatus === 'out_of_stock' ? 'Out of Stock' : 'In Stock & Ready to Dispatch'}
                </span>
              </div>
              <h1 id="product-detail-title" className="font-heading text-2xl sm:text-3xl font-bold text-white tracking-tight">
                {p.title}
              </h1>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-amber-400">★★★★★</span>
                <span className="text-slate-300 font-semibold">{p.rating || 4.9}</span>
                <span className="text-slate-500">({p.reviewCount || 38} reviews)</span>
              </div>
            </div>

            {/* Price & MRP Block */}
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
              <div className="flex items-baseline gap-3 flex-wrap">
                <span id="product-detail-price" className="text-2xl sm:text-3xl font-bold font-mono text-emerald-400">
                  ₹{price.toLocaleString('en-IN')}
                </span>
                <span id="product-detail-compare-price" className={`text-base sm:text-lg font-mono text-slate-400 line-through ${hasDiscount ? '' : 'hidden'}`}>
                  ₹{mrp.toLocaleString('en-IN')}
                </span>
                <span id="product-detail-discount-badge" className={`px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 ${hasDiscount ? '' : 'hidden'}`}>
                  {discountPct}% OFF
                </span>
              </div>
              <div id="product-detail-savings-amount" className={`text-xs text-emerald-400 font-semibold font-mono flex items-center gap-1.5 ${hasDiscount ? '' : 'hidden'}`}>
                <span className="material-symbols-outlined text-sm">savings</span>
                <span>You save ₹{savingsAmount.toLocaleString('en-IN')} on this handcrafted creation</span>
              </div>
              <p className="text-[11px] text-slate-400">Inclusive of all local artisan taxes & transit insurance</p>
            </div>

            {/* SellerHub Trust Ribbon */}
            {node.props.showTrustRibbon !== false && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 py-1" id="product-detail-trust-ribbon">
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col items-center text-center gap-1 shadow-xs">
                  <span className="material-symbols-outlined text-emerald-400 text-lg">verified</span>
                  <span id="product-trust-assured" className="text-[11px] font-bold text-slate-200">Guild Provenance</span>
                  <span className="text-[9px] text-slate-400">GI Tagged Origin</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col items-center text-center gap-1 shadow-xs">
                  <span className="material-symbols-outlined text-emerald-400 text-lg">local_shipping</span>
                  <span id="product-trust-dispatch" className="text-[11px] font-bold text-slate-200">Insured Transit</span>
                  <span className="text-[9px] text-slate-400">Air Express SLA</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col items-center text-center gap-1 shadow-xs">
                  <span className="material-symbols-outlined text-emerald-400 text-lg">published_with_changes</span>
                  <span id="product-trust-return" className="text-[11px] font-bold text-slate-200">7-Day Free Returns</span>
                  <span className="text-[9px] text-slate-400">Hassle-Free Return</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col items-center text-center gap-1 shadow-xs">
                  <span className="material-symbols-outlined text-emerald-400 text-lg">payments</span>
                  <span id="product-trust-cod" className="text-[11px] font-bold text-slate-200">COD Available</span>
                  <span id="product-trust-warranty" className="text-[9px] text-slate-400">1-Year Warranty</span>
                </div>
              </div>
            )}

            {/* Express Delivery Date Estimator Card */}
            <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-800/40 flex items-center justify-between text-xs" id="product-delivery-estimate-card">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-emerald-400 text-lg">local_shipping</span>
                <div>
                  <span className="text-slate-300 font-medium">Estimated Delivery: </span>
                  <span id="product-delivery-date" className="text-emerald-400 font-bold">Tuesday, 18 Nov</span>
                  <span id="product-dispatch-subtext" className="text-[11px] text-slate-400 block">Dispatches in 24–48 Business Hours via Insured Air Courier</span>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-emerald-500/30">Free Shipping</span>
            </div>

            {/* Delivery Pincode Estimator */}
            {node.props.showPincodeChecker !== false && (
              <div className="p-3.5 rounded-2xl bg-slate-900/40 border border-slate-800/80 space-y-2" id="product-detail-delivery-estimator">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-emerald-400">pin_drop</span>
                    <span>Estimate Delivery Time</span>
                  </span>
                  <span className="text-[10px] text-emerald-400 font-mono" id="product-dispatch-eta">Dispatches in 24h</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    id="pincode-check-input"
                    value={pincodeInput}
                    onChange={(e) => setPincodeInput(e.target.value)}
                    placeholder="Enter 6-digit Pincode"
                    className="flex-1 bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white outline-none font-mono"
                  />
                  <button
                    type="button"
                    id="btn-pincode-check"
                    onClick={() => {
                      const cleanPin = pincodeInput.trim();
                      if (/^\d{6}$/.test(cleanPin)) {
                        setPincodeResult(`✓ Express courier serviceable to ${cleanPin} — Estimated delivery in 2–4 business days.`);
                      } else {
                        setPincodeResult('Please enter a valid 6-digit postal PIN code.');
                      }
                    }}
                    className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition-colors cursor-pointer"
                  >
                    Check
                  </button>
                </div>
                <div id="pincode-check-result" className="text-[11px] text-slate-400 min-h-[16px]">
                  {pincodeResult}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3">
                <div className="flex items-center border border-slate-700 bg-slate-900 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    id="product-qty-minus"
                    onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                    className="px-3 py-2 text-slate-300 hover:text-white text-xs cursor-pointer"
                  >
                    -
                  </button>
                  <span id="product-qty-val" className="px-3 text-xs font-mono font-bold text-white">{qty}</span>
                  <button
                    type="button"
                    id="product-qty-plus"
                    onClick={() => setQty((prev) => Math.min(99, prev + 1))}
                    className="px-3 py-2 text-slate-300 hover:text-white text-xs cursor-pointer"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  id="product-add-to-cart-btn"
                  data-add-to-cart="true"
                  data-id={p.id}
                  data-name={p.title}
                  data-price={Math.round(price * 100)}
                  data-base-price={price}
                  data-quantity={qty}
                  data-image={activeMainImage}
                  className="btn-add-to-cart flex-1 py-3 px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">shopping_bag</span>
                  <span>Add to Shopping Bag</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  id="product-buy-now-btn"
                  data-instant-buy="true"
                  data-id={p.id}
                  data-name={p.title}
                  data-price={Math.round(price * 100)}
                  data-base-price={price}
                  data-quantity={qty}
                  data-image={activeMainImage}
                  onClick={() => {
                    if (interactive && dataContext?.onNavigatePreview) {
                      dataContext.onNavigatePreview('checkout.html');
                    }
                  }}
                  className="btn-instant-checkout flex-1 py-3 px-6 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 font-bold text-xs uppercase tracking-wider border border-emerald-500/30 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">bolt</span>
                  <span>Instant 1-Click Buy Now</span>
                </button>
                <button
                  type="button"
                  id="product-wishlist-btn"
                  data-wishlist-id={p.id}
                  data-wishlist-title={p.title}
                  data-wishlist-price={Math.round(price * 100)}
                  data-wishlist-base-price={price}
                  data-wishlist-image={activeMainImage}
                  data-wishlist-category={p.category || 'Masterpiece'}
                  onClick={() => setWishlisted((prev) => !prev)}
                  className={`btn-product-detail-wishlist px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    wishlisted
                      ? 'bg-rose-500/20 border-rose-500/60 text-rose-300'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300 hover:text-rose-400'
                  }`}
                >
                  <span className="material-symbols-outlined text-base text-rose-400">{wishlisted ? 'favorite' : 'favorite_border'}</span>
                  <span className="wishlist-btn-text">{wishlisted ? 'Saved' : 'Wishlist'}</span>
                </button>
              </div>
            </div>

            {/* Pro-Grade Dynamic Tabbed Product Details: Specifications, Manufacturing Info, Warranty, Call & Chat, Description, Manuals */}
            {(() => {
              const allSpecEntries = Object.entries(specProfile.specifications || {});
              const compactEntriesRaw = Object.entries(specProfile.compactSpecifications || specProfile.specifications || {});
              const extendedSpecPool = allSpecEntries.filter(
                ([k]) =>
                  !(
                    ['Manufacturer', 'Packer', 'Importer', 'Warranty Details', 'Warranty', 'Return Policy', 'Dispatch Timeline', 'Delivery Estimate', 'Cash on Delivery', 'Care Instructions', 'Craft Technique', 'GI Tag Registry', 'Artisan Guild', 'Certified Purity'].includes(
                      k
                    )
                  )
              );
              const compactEntries =
                compactLimit > compactEntriesRaw.length && extendedSpecPool.length > compactEntriesRaw.length
                  ? extendedSpecPool
                  : compactEntriesRaw;
              const visibleSpecEntries = showAllSpecs ? allSpecEntries : compactEntries.slice(0, compactLimit);
              const hiddenSpecCount = Math.max(0, allSpecEntries.length - Math.min(compactEntries.length, compactLimit));

              const mfgEntries = Object.entries(specProfile.manufacturingInfo || {}).filter(([k]) => {
                if (!showCareProp && k === 'Care Instructions') return false;
                if (!showHsnGstProp && (k === 'HSN Code' || k === 'GST Rate')) return false;
                return true;
              });
              const warrantyEntries = Object.entries(specProfile.warrantyInfo || {});
              const hasCallChannel = showCallOption && Boolean(resolvedSupportPhone);
              const hasChatChannel = showChatOption && (Boolean(resolvedSupportWhatsapp) || Boolean(resolvedSupportEmail));
              const hasAnyContact = hasCallChannel || hasChatChannel || Boolean(resolvedSupportEmail);
              const complianceEntries = Object.entries(specProfile.complianceInfo || {});
              const hasDocsContent = Boolean(specProfile.manualUrl) || complianceEntries.length > 0;

              const showProv = node.props.showProvenance !== false && (specProfile.isHeritage || Boolean(specProfile.origin || specProfile.manufacturer));
              const hasDesc = Boolean(String(p.description || '').trim());

              const tabDefs = [
                {
                  id: 'specs',
                  icon: 'list_alt',
                  label: node.props.specsTabLabel || 'Specifications',
                  count: allSpecEntries.length,
                  enabled: showSpecsProp,
                  hasData: allSpecEntries.length > 0,
                },
                {
                  id: 'manufacturing',
                  icon: 'factory',
                  label: node.props.manufacturingTabLabel || 'Manufacturing Info',
                  count: mfgEntries.length,
                  enabled: showMfgProp,
                  hasData: mfgEntries.length > 0 || showProv,
                },
                {
                  id: 'warranty',
                  icon: 'verified_user',
                  label: node.props.warrantyTabLabel || 'Warranty',
                  count: warrantyEntries.length,
                  enabled: showWarrantyProp,
                  hasData: warrantyEntries.length > 0,
                },
                {
                  id: 'contact',
                  icon: 'support_agent',
                  label: node.props.callChatTabLabel || 'Call & Chat',
                  count:
                    (showCallOption && resolvedSupportPhone ? 1 : 0) +
                    (showChatOption && resolvedSupportWhatsapp ? 1 : 0) +
                    (showChatOption ? 1 : 0) +
                    (resolvedSupportEmail ? 1 : 0),
                  enabled: showCallChatProp,
                  hasData: hasAnyContact || showChatOption,
                },
                {
                  id: 'desc',
                  icon: 'description',
                  label: node.props.descriptionTabLabel || 'Description',
                  count: 0,
                  enabled: showDescProp,
                  hasData: hasDesc,
                },
                {
                  id: 'documents',
                  icon: 'menu_book',
                  label: node.props.documentsTabLabel || 'Manuals & Compliance',
                  count: (specProfile.manualUrl ? 1 : 0) + complianceEntries.length,
                  enabled: showDocsProp,
                  hasData: hasDocsContent,
                },
              ];

              const availableTabs = tabDefs.filter((t) => t.enabled && (!dynamicTabsOnly || t.hasData || t.id === 'specs' || t.id === 'contact'));
              const activeTabResolved =
                availableTabs.some((t) => t.id === activeDetailTab)
                  ? activeDetailTab
                  : (availableTabs[0]?.id || 'specs');

              return (
                <div
                  className="product-tabs-shell border border-slate-800 rounded-2xl p-4 sm:p-5 bg-slate-900/50 space-y-4 shadow-sm"
                  data-tab-style={tabStyleMode}
                  data-tab-align={tabAlignMode}
                  data-specs-layout={specsLayoutMode}
                >
                  <div
                    role="tablist"
                    aria-label="Product details tabs"
                    className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-800 pb-px text-xs ${
                      tabAlignMode === 'center' ? 'justify-center' : tabAlignMode === 'stretch' ? 'justify-between' : ''
                    }`}
                    id="product-tabs-header"
                  >
                    {availableTabs.map((tab) => {
                      const isActive = tab.id === activeTabResolved;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          aria-controls={`product-tab-pane-${tab.id}`}
                          data-product-tab={tab.id}
                          onClick={() => setActiveDetailTab(tab.id)}
                          className={`product-tab-btn shrink-0 px-3 py-2 text-xs font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                            tabAlignMode === 'stretch' ? 'flex-1 justify-center' : ''
                          } ${
                            isActive
                              ? 'active text-emerald-400 border-emerald-500'
                              : 'text-slate-400 border-transparent hover:text-slate-200'
                          }`}
                        >
                          {showTabIcons && (
                            <span className="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">
                              {tab.icon}
                            </span>
                          )}
                          <span className="product-tab-label">{tab.label}</span>
                          {showTabCounts && tab.count > 0 && (
                            <span className="product-tab-count px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300">
                              {tab.count}
                            </span>
                          )}
                          {!tab.hasData && interactive ? ' •' : ''}
                        </button>
                      );
                    })}
                  </div>

                  {/* TAB 1: Compact Specifications */}
                  <div
                    id="product-tab-pane-specs"
                    role="tabpanel"
                    className={`product-tab-pane space-y-3 ${activeTabResolved === 'specs' ? '' : 'hidden'}`}
                  >
                    {specsLayoutMode === 'striped-table' ? (
                      <div id="product-detail-specs-wrap" className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40">
                        <table className="w-full text-xs text-left">
                          <tbody id="product-detail-specs-body" className="divide-y divide-slate-800">
                            {visibleSpecEntries.length > 0 ? (
                              visibleSpecEntries.map(([k, v], idx) => (
                                <tr key={k} className={idx % 2 === 0 ? 'bg-slate-900/50' : 'bg-slate-950/30'}>
                                  <th scope="row" className="px-3.5 py-2.5 text-[11px] uppercase tracking-wider text-slate-400 font-semibold w-2/5">
                                    {k}
                                  </th>
                                  <td className="px-3.5 py-2.5 text-white font-medium break-words">{v}</td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={2} className="p-3.5 text-slate-400 text-xs">
                                  Key specifications not yet added. Complete them in Seller Catalog / Inventory.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <>
                        <div id="product-specifications-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          {visibleSpecEntries.length > 0 ? (
                            visibleSpecEntries.map(([k, v]) => (
                              <div key={k} className="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-0.5">
                                <span className="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">{k}</span>
                                <span className="product-spec-val text-white font-medium break-words block">{v}</span>
                              </div>
                            ))
                          ) : (
                            <div className="col-span-full p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-xs">
                              Key specifications not yet added. Complete them in Seller Catalog / Inventory.
                            </div>
                          )}
                        </div>
                        <div id="product-detail-specs-wrap" className="hidden border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40">
                          <table className="w-full text-xs text-left">
                            <tbody id="product-detail-specs-body" className="divide-y divide-slate-800"></tbody>
                          </table>
                        </div>
                      </>
                    )}
                    {hiddenSpecCount > 0 && (
                      <div className="flex justify-center pt-1">
                        <button
                          type="button"
                          id="product-specs-toggle-btn"
                          data-expanded={String(showAllSpecs)}
                          onClick={() => setShowAllSpecs((prev) => !prev)}
                          className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-emerald-400 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <span className="material-symbols-outlined text-sm leading-none notranslate" translate="no">
                            {showAllSpecs ? 'unfold_less' : 'unfold_more'}
                          </span>
                          <span>{showAllSpecs ? 'Show Fewer Specifications ↑' : `Show All Specifications (+${hiddenSpecCount} more) ↓`}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* TAB 2: Manufacturing Information */}
                  <div
                    id="product-tab-pane-manufacturing"
                    role="tabpanel"
                    className={`product-tab-pane space-y-3 ${activeTabResolved === 'manufacturing' ? '' : 'hidden'}`}
                  >
                    <div id="product-manufacturing-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {mfgEntries.length > 0 ? (
                        mfgEntries.map(([k, v]) => (
                          <div key={k} className="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-0.5">
                            <span className="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">{k}</span>
                            <span className="product-spec-val text-white font-medium break-words block">{v}</span>
                          </div>
                        ))
                      ) : (
                        <div className="col-span-full p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-xs">
                          No manufacturing details provided yet.
                        </div>
                      )}
                    </div>
                    {showProv && (
                      <div id="product-provenance-container" className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs space-y-1.5">
                        <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
                          <span className="material-symbols-outlined text-sm notranslate" translate="no">verified_user</span>
                          <span id="provenance-gi-title">{specProfile.giTagStatus || 'Verified Brand & Origin Provenance'}</span>
                        </div>
                        <p className="text-slate-300 leading-relaxed" id="product-detail-provenance-text">
                          {specProfile.origin ? `Origin: ${specProfile.origin}. ` : ''}
                          {specProfile.manufacturer ? `Manufacturer: ${specProfile.manufacturer}. ` : ''}
                          {specProfile.artisanGuild ? `Guild: ${specProfile.artisanGuild}.` : ''}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* TAB 3: Warranty & Returns */}
                  <div
                    id="product-tab-pane-warranty"
                    role="tabpanel"
                    className={`product-tab-pane space-y-3 ${activeTabResolved === 'warranty' ? '' : 'hidden'}`}
                  >
                    <div id="product-warranty-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {warrantyEntries.length > 0 ? (
                        warrantyEntries.map(([k, v]) => (
                          <div key={k} className="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-0.5">
                            <span className="product-warranty-key text-[10px] uppercase tracking-wider text-amber-400 font-semibold block">{k}</span>
                            <span className="product-spec-val text-slate-200 font-medium break-words block">{v}</span>
                          </div>
                        ))
                      ) : (
                        <div className="col-span-full p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-xs">
                          Warranty coverage &amp; return policy details can be edited in Seller Inventory.
                        </div>
                      )}
                    </div>
                    {specProfile.warrantyClaimUrl && (
                      <div className="pt-1">
                        <a
                          id="product-warranty-claim-link"
                          href={specProfile.warrantyClaimUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-semibold hover:bg-amber-500/20 transition-colors"
                        >
                          <span className="material-symbols-outlined text-sm notranslate" translate="no">open_in_new</span>
                          <span>Open Official Warranty Claim Portal</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {/* TAB 4: Call & Chat Concierge */}
                  <div
                    id="product-tab-pane-contact"
                    role="tabpanel"
                    className={`product-tab-pane space-y-3 ${activeTabResolved === 'contact' ? '' : 'hidden'}`}
                  >
                    <div id="product-contact-panel" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {showCallOption && (
                        <a
                          id="product-contact-call-card"
                          href={resolvedSupportPhone ? `tel:${resolvedSupportPhone.replace(/[^+\d]/g, '')}` : '#'}
                          className={`product-contact-card p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-emerald-500/40 flex items-center gap-2.5 transition-colors ${resolvedSupportPhone ? '' : 'opacity-60 pointer-events-none'}`}
                        >
                          <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-base notranslate" translate="no">call</span>
                          </span>
                          <div className="min-w-0 flex-1">
                            <span className="product-contact-kicker text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Call Product Expert</span>
                            <span className="product-contact-val text-white font-semibold truncate block">{resolvedSupportPhone || 'Add phone in Inventory'}</span>
                          </div>
                        </a>
                      )}
                      {showChatOption && (
                        <a
                          id="product-contact-whatsapp-card"
                          href={resolvedSupportWhatsapp ? `https://wa.me/${resolvedSupportWhatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi, I have a question about ${p.title || 'this product'}`)}` : '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`product-contact-card p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-emerald-500/40 flex items-center gap-2.5 transition-colors ${resolvedSupportWhatsapp ? '' : 'hidden'}`}
                        >
                          <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-base notranslate" translate="no">chat</span>
                          </span>
                          <div className="min-w-0 flex-1">
                            <span className="product-contact-kicker text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">WhatsApp Chat</span>
                            <span className="product-contact-val text-white font-semibold truncate block">{resolvedSupportWhatsapp}</span>
                          </div>
                        </a>
                      )}
                      {showChatOption && (
                        <button
                          type="button"
                          id="product-contact-chat-btn"
                          onClick={() => {
                            if (typeof document !== 'undefined') {
                              const chatTrigger = document.getElementById('sovereign-ai-chat-btn');
                              if (chatTrigger) {
                                chatTrigger.click();
                              } else {
                                setCopiedContactField('Storefront live chat opens on the published storefront.');
                              }
                            }
                          }}
                          className="product-contact-card p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-sky-500/40 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-base notranslate" translate="no">support_agent</span>
                          </span>
                          <div className="min-w-0 flex-1">
                            <span className="product-contact-kicker text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Live Storefront Chat</span>
                            <span className="product-contact-chat-cta text-sky-300 font-semibold block">Start Instant Chat →</span>
                          </div>
                        </button>
                      )}
                      <a
                        id="product-contact-email-card"
                        href={resolvedSupportEmail ? `mailto:${resolvedSupportEmail}?subject=${encodeURIComponent(`Inquiry: ${p.title || 'Product'}`)}` : '#'}
                        className={`product-contact-card p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-purple-500/40 flex items-center gap-2.5 transition-colors ${resolvedSupportEmail ? '' : 'hidden'}`}
                      >
                        <span className="w-8 h-8 rounded-lg bg-purple-500/15 text-purple-400 flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-base notranslate" translate="no">mail</span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="product-contact-kicker text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Email Support</span>
                          <span className="product-contact-val text-white font-semibold truncate block">{resolvedSupportEmail}</span>
                        </div>
                      </a>
                    </div>
                    {copiedContactField && (
                      <div className="text-[11px] text-emerald-400 px-1">{copiedContactField}</div>
                    )}
                    <div id="product-contact-hours" className="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2 px-1">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-xs text-slate-400 notranslate" translate="no">schedule</span>
                        <span>Support Hours: {resolvedSupportHours}</span>
                      </span>
                      {resolvedSupportPhone && (
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof navigator !== 'undefined' && navigator.clipboard) {
                              navigator.clipboard.writeText(resolvedSupportPhone).catch(() => {});
                              setCopiedContactField(`Copied phone: ${resolvedSupportPhone}`);
                            }
                          }}
                          className="product-copy-contact-btn text-[11px] font-semibold text-emerald-400 hover:underline cursor-pointer"
                        >
                          Copy Phone
                        </button>
                      )}
                    </div>
                  </div>

                  {/* TAB 5: Product Overview / Description */}
                  <div
                    id="product-tab-pane-desc"
                    role="tabpanel"
                    className={`product-tab-pane pt-1 space-y-2.5 ${activeTabResolved === 'desc' ? '' : 'hidden'}`}
                  >
                    <div id="product-detail-description" className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans space-y-2">
                      {p.description || 'Detailed product story and highlights can be updated in Seller Catalog.'}
                    </div>
                  </div>

                  {/* TAB 6: Manuals & Compliance (Optional Dynamic Tab) */}
                  <div
                    id="product-tab-pane-documents"
                    role="tabpanel"
                    className={`product-tab-pane space-y-3 ${activeTabResolved === 'documents' ? '' : 'hidden'}`}
                  >
                    <div id="product-documents-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {specProfile.manualUrl && (
                        <a
                          id="product-manual-download-card"
                          href={specProfile.manualUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-emerald-500/40 flex items-center gap-2.5 transition-colors"
                        >
                          <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-base notranslate" translate="no">picture_as_pdf</span>
                          </span>
                          <div className="min-w-0">
                            <span className="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Product Manual / Spec Sheet</span>
                            <span className="product-spec-val text-emerald-400 font-semibold truncate block">Download / View Document →</span>
                          </div>
                        </a>
                      )}
                      {complianceEntries.map(([ck, cv]) => (
                        <div key={ck} className="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-0.5">
                          <span className="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">{ck}</span>
                          <span className="product-spec-val text-white font-medium break-words block">{cv}</span>
                        </div>
                      ))}
                      {!specProfile.manualUrl && complianceEntries.length === 0 && (
                        <div className="col-span-full p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-xs">
                          No user manuals or regulatory certificates attached yet.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Related & Suggested Creations from Atelier Section (populated dynamically via store.js) */}
        <div id="product-related-creations" className="hidden mt-14 pt-10 border-t border-slate-800/80 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-emerald-400">
                CURATED ARTISAN ACCOMPANIMENTS
              </span>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-white mt-0.5 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-lg text-emerald-400 notranslate" translate="no">auto_awesome</span>
                <span>Related Creations from the Atelier</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Companion hand-cast artifacts and textile treasures crafted with matching ancestral techniques
              </p>
            </div>
            <a href="shop.html" className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold underline underline-offset-4 flex items-center gap-1 shrink-0">
              <span>View Entire Catalog</span>
              <span>→</span>
            </a>
          </div>
          <div id="product-related-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" />
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const defaultTab = String(node.props.defaultActiveTab || 'specs');
    const dynamicTabsOnly = node.props.dynamicTabsOnly !== false;
    const compactLimit = Math.max(2, Math.min(20, Number(node.props.compactSpecsLimit) || 6));
    const specsLabel = node.props.specsTabLabel || 'Specifications';
    const mfgLabel = node.props.manufacturingTabLabel || 'Manufacturing Info';
    const warrantyLabel = node.props.warrantyTabLabel || 'Warranty';
    const callChatLabel = node.props.callChatTabLabel || 'Call & Chat';
    const descLabel = node.props.descriptionTabLabel || 'Description';
    const docsLabel = node.props.documentsTabLabel || 'Manuals & Compliance';
    const showTabIcons = node.props.showTabIcons !== false;
    const showTabCounts = node.props.showTabCounts !== false;
    const tabStyleMode = String((node.styles as any)?.tabStyle || node.props.tabStyle || 'underline');
    const tabAlignMode = String((node.styles as any)?.tabAlignment || node.props.tabAlignment || 'left');
    const specsLayoutMode = String((node.styles as any)?.specsLayout || node.props.specsLayout || 'cards');
    const pdpVarPairs: string[] = [];
    const st = (node.styles || {}) as Record<string, any>;
    if (st.tabBgColor) pdpVarPairs.push(`--pdp-tab-bg:${st.tabBgColor}`);
    if (st.tabActiveBgColor) pdpVarPairs.push(`--pdp-tab-active-bg:${st.tabActiveBgColor}`);
    if (st.tabActiveTextColor) pdpVarPairs.push(`--pdp-tab-active-color:${st.tabActiveTextColor}`);
    if (st.tabInactiveTextColor) pdpVarPairs.push(`--pdp-tab-inactive-color:${st.tabInactiveTextColor}`);
    if (st.tabBorderColor) pdpVarPairs.push(`--pdp-tab-border:${st.tabBorderColor}`);
    if (st.specCardBgColor) pdpVarPairs.push(`--pdp-spec-bg:${st.specCardBgColor}`);
    if (st.specCardBorderColor) pdpVarPairs.push(`--pdp-spec-border:${st.specCardBorderColor}`);
    const pdpInlineStyle = pdpVarPairs.length > 0 ? ` style="${pdpVarPairs.join(';')}"` : '';
    return `
      <section
        class="py-10 px-4 sm:py-16 sm:px-6 max-w-6xl mx-auto min-h-[75vh]"
        id="sovereign-product-detail-container"
        data-default-tab="${defaultTab}"
        data-dynamic-tabs="${dynamicTabsOnly}"
        data-compact-specs-limit="${compactLimit}"
        data-show-specs="${node.props.showSpecifications !== false}"
        data-specs-label="${specsLabel}"
        data-show-manufacturing="${node.props.showManufacturingTab !== false}"
        data-manufacturing-label="${mfgLabel}"
        data-show-warranty="${node.props.showWarrantyTab !== false}"
        data-warranty-label="${warrantyLabel}"
        data-show-call-chat="${node.props.showCallChatTab !== false}"
        data-call-chat-label="${callChatLabel}"
        data-show-desc="${node.props.showDescriptionTab !== false}"
        data-desc-label="${descLabel}"
        data-show-docs="${node.props.showDocumentsTab !== false}"
        data-docs-label="${docsLabel}"
        data-show-tab-icons="${showTabIcons}"
        data-show-tab-counts="${showTabCounts}"
        data-show-care="${node.props.showCareInstructions !== false}"
        data-show-hsn-gst="${node.props.showHsnGstInMfg !== false}"
        data-tab-style="${tabStyleMode}"
        data-tab-align="${tabAlignMode}"
        data-specs-layout="${specsLayoutMode}"
        data-show-call="${node.props.showCallOption !== false}"
        data-show-chat="${node.props.showChatOption !== false}"
        data-support-phone="${node.props.supportPhoneOverride || ''}"
        data-support-whatsapp="${node.props.supportWhatsappOverride || ''}"
        data-support-email="${node.props.supportEmailOverride || ''}"
        data-support-hours="${node.props.supportHoursOverride || ''}"
        data-show-provenance="${node.props.showProvenance !== false}"${pdpInlineStyle}
      >
        <div class="text-xs text-slate-400 mb-6 flex items-center gap-2">
          <a href="index.html" class="hover:text-emerald-400 transition-colors">Home</a>
          <span>/</span>
          <a href="shop.html" class="hover:text-emerald-400 transition-colors">Shop</a>
          <span>/</span>
          <span id="product-detail-breadcrumb" class="text-slate-200">Artifact Details</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 items-start">
          <div class="space-y-4">
            <div id="product-zoom-container" class="aspect-square w-full rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden relative group cursor-crosshair select-none">
              <img
                id="product-detail-main-image"
                src="assets/images/placeholder.svg"
                alt="Artisan Artifact"
                class="w-full h-full object-cover transition-transform duration-200 ease-out origin-center"
              />
              <span id="product-detail-badge" class="absolute top-4 left-4 px-3 py-1 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-md pointer-events-none z-10">
                ${node.props.badgeText || 'GI Certified Creation'}
              </span>
              <button
                type="button"
                id="product-zoom-trigger"
                class="absolute top-4 right-4 p-2 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-slate-700/80 text-white text-xs font-semibold backdrop-blur-md flex items-center gap-1.5 shadow-lg transition-colors hover:text-emerald-400 cursor-pointer z-10"
                title="Inspect Fullscreen (High-Resolution Lightbox)"
              >
                <span class="text-sm">🔍</span>
                <span class="hidden sm:inline">Zoom Photo</span>
              </button>
              <button
                type="button"
                id="product-image-prev"
                class="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-slate-700/80 text-white flex items-center justify-center transition-colors opacity-80 hover:opacity-100 cursor-pointer z-10 shadow-lg"
                aria-label="Previous Image"
                title="Previous Image"
              >
                <span class="material-symbols-outlined text-lg leading-none pointer-events-none">chevron_left</span>
              </button>
              <button
                type="button"
                id="product-image-next"
                class="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-slate-700/80 text-white flex items-center justify-center transition-colors opacity-80 hover:opacity-100 cursor-pointer z-10 shadow-lg"
                aria-label="Next Image"
                title="Next Image"
              >
                <span class="material-symbols-outlined text-lg leading-none pointer-events-none">chevron_right</span>
              </button>
              <div id="product-zoom-hint" class="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/75 border border-slate-700/70 text-slate-300 text-[10px] pointer-events-none transition-opacity duration-300 opacity-0 group-hover:opacity-100 flex items-center gap-1.5 shadow-md">
                <span>✨</span>
                <span>Hover over photo to magnify craftsmanship</span>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <span>📸</span>
                  <span>Artisan Gallery Angles</span>
                </span>
                <div class="flex items-center gap-1">
                  <button type="button" id="product-thumb-prev" class="p-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs transition-colors cursor-pointer" title="Scroll Previous Photos">‹</button>
                  <button type="button" id="product-thumb-next" class="p-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs transition-colors cursor-pointer" title="Scroll Next Photos">›</button>
                </div>
              </div>
              <div id="product-detail-thumbs" class="flex gap-2.5 overflow-x-auto scroll-smooth py-1 px-0.5 no-scrollbar"></div>
            </div>
          </div>

          <div class="space-y-6">
            <div class="space-y-2 border-b border-slate-800 pb-5">
              <div class="flex items-center justify-between gap-2">
                <span id="product-detail-category" class="text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold">
                  Handcrafted Creation
                </span>
                <span id="product-stock-badge" class="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  In Stock & Ready to Dispatch
                </span>
              </div>
              <h1 id="product-detail-title" class="font-heading text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Master Craft Creation
              </h1>
              <div class="flex items-center gap-2 text-xs">
                <span class="text-amber-400" id="product-detail-rating-stars">★★★★★</span>
                <span class="text-slate-300 font-semibold" id="product-detail-rating-num">4.9</span>
                <span class="text-slate-500">(<span id="product-detail-review-count">24</span> verified guild reviews)</span>
              </div>
            </div>

            <div class="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
              <div class="flex items-baseline gap-3 flex-wrap">
                <span id="product-detail-price" class="text-2xl sm:text-3xl font-bold font-mono text-emerald-400">
                  ₹0
                </span>
                <span id="product-detail-compare-price" class="text-base sm:text-lg font-mono text-slate-400 line-through"></span>
                <span id="product-detail-discount-badge" class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 hidden">
                  0% OFF
                </span>
              </div>
              <div id="product-detail-savings-amount" class="text-xs text-emerald-400 font-semibold font-mono hidden"></div>
              <p class="text-[11px] text-slate-400">Inclusive of all local artisan taxes & transit insurance</p>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 py-1" id="product-detail-trust-ribbon">
              <div class="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col items-center text-center gap-1 shadow-xs">
                <span class="material-symbols-outlined text-emerald-400 text-lg">verified</span>
                <span id="product-trust-assured" class="text-[11px] font-bold text-slate-200">Guild Provenance</span>
                <span class="text-[9px] text-slate-400">GI Tagged Origin</span>
              </div>
              <div class="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col items-center text-center gap-1 shadow-xs">
                <span class="material-symbols-outlined text-emerald-400 text-lg">local_shipping</span>
                <span id="product-trust-dispatch" class="text-[11px] font-bold text-slate-200">Insured Transit</span>
                <span class="text-[9px] text-slate-400">Air Express SLA</span>
              </div>
              <div class="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col items-center text-center gap-1 shadow-xs">
                <span class="material-symbols-outlined text-emerald-400 text-lg">published_with_changes</span>
                <span id="product-trust-return" class="text-[11px] font-bold text-slate-200">7-Day Free Returns</span>
                <span class="text-[9px] text-slate-400">Hassle-Free Return</span>
              </div>
              <div class="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col items-center text-center gap-1 shadow-xs">
                <span class="material-symbols-outlined text-emerald-400 text-lg">payments</span>
                <span id="product-trust-cod" class="text-[11px] font-bold text-slate-200">COD Available</span>
                <span id="product-trust-warranty" class="text-[9px] text-slate-400">1-Year Warranty</span>
              </div>
            </div>

            <div class="p-3 rounded-xl bg-emerald-950/20 border border-emerald-800/40 flex items-center justify-between text-xs" id="product-delivery-estimate-card">
              <div class="flex items-center gap-2.5">
                <span class="material-symbols-outlined text-emerald-400 text-lg">local_shipping</span>
                <div>
                  <span class="text-slate-300 font-medium">Estimated Delivery: </span>
                  <span id="product-delivery-date" class="text-emerald-400 font-bold">Tuesday, 18 Nov</span>
                  <span id="product-dispatch-subtext" class="text-[11px] text-slate-400 block">Dispatches in 24–48 Business Hours via Insured Air Courier</span>
                </div>
              </div>
              <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-emerald-500/30">Free Shipping</span>
            </div>

            <div class="p-3.5 rounded-2xl bg-slate-900/40 border border-slate-800/80 space-y-2" id="product-detail-delivery-estimator">
              <div class="flex items-center justify-between text-xs">
                <span class="font-semibold text-slate-300 flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-sm text-emerald-400">pin_drop</span>
                  <span>Estimate Delivery Time</span>
                </span>
                <span class="text-[10px] text-emerald-400 font-mono" id="product-dispatch-eta">Dispatches in 24h</span>
              </div>
              <div class="flex items-center gap-2">
                <input
                  type="text"
                  id="pincode-check-input"
                  maxlength="6"
                  placeholder="Enter 6-digit Pincode"
                  class="flex-1 bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500 font-mono"
                />
                <button
                  type="button"
                  id="btn-pincode-check"
                  class="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition-colors cursor-pointer"
                >
                  Check
                </button>
              </div>
              <div id="pincode-check-result" class="text-[11px] text-slate-400 min-h-[16px]">
                Standard dispatch: Delivery in 2–4 business days via sovereign express air courier.
              </div>
            </div>

            <div class="space-y-4">
              <div class="flex items-center gap-4">
                <span class="text-xs font-semibold text-slate-300">Quantity</span>
                <div class="flex items-center border border-slate-700 bg-slate-900 rounded-xl overflow-hidden shadow-inner">
                  <button type="button" id="product-qty-minus" class="px-3 py-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer">-</button>
                  <span id="product-qty-val" class="px-3 py-1.5 text-xs font-mono font-bold text-white select-none">1</span>
                  <button type="button" id="product-qty-plus" class="px-3 py-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer">+</button>
                </div>
              </div>

              <div class="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  id="product-add-to-cart-btn"
                  data-add-to-cart="true"
                  class="btn-add-to-cart flex-1 py-3 px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <span class="material-symbols-outlined text-base">shopping_bag</span>
                  <span>Add to Shopping Bag</span>
                </button>
                <button
                  type="button"
                  id="product-buy-now-btn"
                  class="btn-instant-checkout flex-1 py-3 px-6 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 font-bold text-xs uppercase tracking-wider border border-emerald-500/30 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <span class="material-symbols-outlined text-base">bolt</span>
                  <span>Instant 1-Click Buy</span>
                </button>
              </div>

              <button
                type="button"
                id="product-wishlist-btn"
                class="btn-product-detail-wishlist w-full py-2.5 px-4 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 hover:text-rose-400 font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
              >
                <span class="material-symbols-outlined text-base text-rose-400">favorite_border</span>
                <span class="wishlist-btn-text">Add to Wishlist</span>
              </button>
            </div>

            <div class="product-tabs-shell border border-slate-800 rounded-2xl p-4 sm:p-5 bg-slate-900/50 space-y-4 shadow-sm" data-tab-style="${tabStyleMode}" data-tab-align="${tabAlignMode}" data-specs-layout="${specsLayoutMode}">
              <div role="tablist" aria-label="Product details tabs" class="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-800 pb-px text-xs" id="product-tabs-header">
                <button type="button" role="tab" aria-selected="true" aria-controls="product-tab-pane-specs" class="product-tab-btn active shrink-0 px-3 py-2 font-semibold text-emerald-400 border-b-2 border-emerald-500 cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5" data-product-tab="specs">${showTabIcons ? '<span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">list_alt</span>' : ''}<span class="product-tab-label">${specsLabel}</span><span class="product-tab-count hidden px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300"></span></button>
                <button type="button" role="tab" aria-selected="false" aria-controls="product-tab-pane-manufacturing" class="product-tab-btn shrink-0 px-3 py-2 font-semibold text-slate-400 border-b-2 border-transparent hover:text-slate-200 cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5" data-product-tab="manufacturing">${showTabIcons ? '<span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">factory</span>' : ''}<span class="product-tab-label">${mfgLabel}</span><span class="product-tab-count hidden px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300"></span></button>
                <button type="button" role="tab" aria-selected="false" aria-controls="product-tab-pane-warranty" class="product-tab-btn shrink-0 px-3 py-2 font-semibold text-slate-400 border-b-2 border-transparent hover:text-slate-200 cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5" data-product-tab="warranty">${showTabIcons ? '<span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">verified_user</span>' : ''}<span class="product-tab-label">${warrantyLabel}</span><span class="product-tab-count hidden px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300"></span></button>
                <button type="button" role="tab" aria-selected="false" aria-controls="product-tab-pane-contact" class="product-tab-btn shrink-0 px-3 py-2 font-semibold text-slate-400 border-b-2 border-transparent hover:text-slate-200 cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5" data-product-tab="contact">${showTabIcons ? '<span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">support_agent</span>' : ''}<span class="product-tab-label">${callChatLabel}</span><span class="product-tab-count hidden px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300"></span></button>
                <button type="button" role="tab" aria-selected="false" aria-controls="product-tab-pane-desc" class="product-tab-btn shrink-0 px-3 py-2 font-semibold text-slate-400 border-b-2 border-transparent hover:text-slate-200 cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5" data-product-tab="desc">${showTabIcons ? '<span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">description</span>' : ''}<span class="product-tab-label">${descLabel}</span></button>
                <button type="button" role="tab" aria-selected="false" aria-controls="product-tab-pane-documents" class="product-tab-btn hidden shrink-0 px-3 py-2 font-semibold text-slate-400 border-b-2 border-transparent hover:text-slate-200 cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5" data-product-tab="documents">${showTabIcons ? '<span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">menu_book</span>' : ''}<span class="product-tab-label">${docsLabel}</span><span class="product-tab-count hidden px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300"></span></button>
              </div>

              <div id="product-tab-pane-specs" role="tabpanel" class="product-tab-pane space-y-3">
                <div id="product-specifications-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                    <span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">SKU Code</span>
                    <span id="product-spec-sku" class="product-spec-val font-mono text-emerald-400 font-bold">SKU-CRFT-01</span>
                  </div>
                  <div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                    <span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Primary Material</span>
                    <span id="product-spec-material" class="product-spec-val text-white font-medium">Pure Virgin Cast Brass</span>
                  </div>
                  <div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                    <span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Dimensions</span>
                    <span id="product-spec-dimensions" class="product-spec-val text-white font-medium">28 cm x 18 cm x 18 cm</span>
                  </div>
                  <div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                    <span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Weight (Approx.)</span>
                    <span id="product-spec-weight" class="product-spec-val text-white font-medium">1,450 grams</span>
                  </div>
                </div>
                <div id="product-specs-toggle-wrap" class="hidden flex justify-center pt-1">
                  <button type="button" id="product-specs-toggle-btn" class="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-emerald-400 transition-colors cursor-pointer inline-flex items-center gap-1.5"></button>
                </div>
                <div id="product-detail-specs-wrap" class="hidden border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40 mt-2">
                  <table class="w-full text-xs text-left">
                    <tbody id="product-detail-specs-body" class="divide-y divide-slate-800"></tbody>
                  </table>
                </div>
              </div>

              <div id="product-tab-pane-manufacturing" role="tabpanel" class="product-tab-pane hidden space-y-3">
                <div id="product-manufacturing-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"></div>
                <div id="product-provenance-container" class="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs space-y-2">
                  <div class="flex items-center gap-2 text-emerald-400 font-bold">
                    <span class="material-symbols-outlined text-sm notranslate" translate="no">verified_user</span>
                    <span id="provenance-gi-title">Verified Origin &amp; Manufacturing Protocol</span>
                  </div>
                  <p class="text-slate-300 leading-relaxed" id="product-detail-provenance-text">
                    Authenticated maker and origin details for this product.
                  </p>
                </div>
              </div>

              <div id="product-tab-pane-warranty" role="tabpanel" class="product-tab-pane hidden space-y-3">
                <div id="product-warranty-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"></div>
                <div id="product-warranty-claim-wrap" class="hidden pt-1"></div>
              </div>

              <div id="product-tab-pane-contact" role="tabpanel" class="product-tab-pane hidden space-y-3">
                <div id="product-contact-panel" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"></div>
                <div id="product-contact-hours" class="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2 px-1"></div>
              </div>

              <div id="product-tab-pane-desc" role="tabpanel" class="product-tab-pane hidden">
                <div id="product-detail-description" class="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans space-y-2"></div>
              </div>

              <div id="product-tab-pane-documents" role="tabpanel" class="product-tab-pane hidden space-y-3">
                <div id="product-documents-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Related & Suggested Creations from Atelier Section (populated dynamically via store.js) -->
        <div id="product-related-creations" class="hidden mt-14 pt-10 border-t border-slate-800/80 space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span class="text-[11px] font-mono font-semibold uppercase tracking-wider text-emerald-400">
                CURATED ARTISAN ACCOMPANIMENTS
              </span>
              <h2 class="font-heading text-xl sm:text-2xl font-bold text-white mt-0.5 flex items-center gap-1.5">
                <span class="material-symbols-outlined text-lg text-emerald-400 notranslate" translate="no">auto_awesome</span>
                <span>Related Creations from the Atelier</span>
              </h2>
              <p class="text-xs text-slate-400 mt-0.5">
                Companion hand-cast artifacts and textile treasures crafted with matching ancestral techniques
              </p>
            </div>
            <a href="shop.html" class="text-xs text-emerald-400 hover:text-emerald-300 font-semibold underline underline-offset-4 flex items-center gap-1 shrink-0">
              <span>View Entire Catalog</span>
              <span>→</span>
            </a>
          </div>
          <div id="product-related-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"></div>
        </div>
      </section>
    `;
  },
};

// ==============================================================================
// 36. USER ACCOUNT PORTAL (CANONICAL ACCOUNT EXPERIENCE)
// ==============================================================================
export const userAccountDefinition: ComponentDefinition = {
  type: 'user-account',
  label: 'User Account & Orders Portal',
  category: 'commerce',
  defaultProps: {
    title: 'Customer Account Portal',
    allowAvatarUpload: true,
    showWallet: true,
    showAddresses: true,
    showOrders: true,
  },
  defaultStyles: {
    padding: '40px 16px',
  },
  editableControls: [
    { name: 'showWallet', label: 'Show Wallet & Cashback', type: 'boolean', category: 'props' },
    { name: 'showAddresses', label: 'Show Address Book', type: 'boolean', category: 'props' },
    { name: 'showOrders', label: 'Show Order History', type: 'boolean', category: 'props' },
  ],
  dataBindingSlots: ['orders', 'store'],
  allowedParents: ['page', 'section-container'],
  allowedChildren: [],
  renderer: ({ node, dataContext, interactive }) => {
  const [hasMounted, setHasMounted] = useSafeState(false);
  useSafeEffect(() => {
    setHasMounted(true);
  }, []);
  const initialAuthMode = node.props?.initialAuthMode;
  const initialTab = node.props?.initialTab;
  let builderBlueprint: any = null;
  let builderCurrentPageId: string | null = null;
  if (hasMounted) {
    try {
      const bState = useBuilderStore.getState();
      builderBlueprint = bState?.blueprint || null;
      builderCurrentPageId = bState?.currentPageId || null;
    } catch {}
  }
  const resolvedBrand = resolveStoreAuthBrand({
    blueprint: builderBlueprint,
    currentPageId: builderCurrentPageId,
    previewData: dataContext as any,
    explicitStoreId: dataContext?.activeStoreId,
    explicitStoreName: dataContext?.store?.name || dataContext?.settings?.storeName,
    explicitLogoUrl: dataContext?.store?.logoUrl || dataContext?.settings?.logoUrl,
  });
    if (!interactive && hasMounted && typeof window !== 'undefined' && typeof LiveUserAccountPortal === 'function') {
      return (
        <LiveUserAccountPortal
          nodeId={node.id}
          storeId={resolvedBrand.storeSlug || dataContext?.activeStoreId || 'artisancrafts'}
          storeName={resolvedBrand.storeName}
          logoUrl={resolvedBrand.logoUrl}
          showWallet={node.props.showWallet !== false}
          showAddresses={node.props.showAddresses !== false}
          showOrders={node.props.showOrders !== false}
          initialAuthMode={initialAuthMode}
          initialTab={initialTab}
          onNavigate={dataContext?.onNavigatePreview}
        />
      );
    }
    const isWishlistMode = initialTab === 'wishlist';
    const isRegisterMode = initialAuthMode === 'register';
    const isSignInMode = initialAuthMode === 'signin';
    const activeBrandLogoSrc = resolvedBrand.logoUrl || resolvedBrand.monogramSvgUri;
    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        id="sovereign-account-portal"
        className="py-8 sm:py-12 px-3 sm:px-6 max-w-5xl mx-auto min-h-[75vh]"
      >
        <div
          className="border rounded-3xl p-5 sm:p-7 mb-6 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl backdrop-blur-md"
          style={{
            backgroundColor: 'var(--color-surface, #0F172A)',
            borderColor: 'var(--color-border, #1E293B)',
            color: 'var(--color-text, #F8FAFC)',
            borderRadius: 'var(--radius-card, 20px)',
          }}
        >
          <div className="flex items-center gap-4 text-center sm:text-left flex-col sm:flex-row">
            {resolvedBrand.logoUrl ? (
              <div
                data-testid="account-portal-store-logo"
                className="px-3.5 py-2 rounded-2xl bg-white/95 shadow-lg ring-1 ring-white/20 inline-flex items-center justify-center max-w-[180px] min-h-[56px] shrink-0"
              >
                <img
                  src={activeBrandLogoSrc}
                  alt={`${resolvedBrand.storeName} Logo`}
                  className="h-10 w-auto max-w-[150px] object-contain"
                />
              </div>
            ) : (
              <div
                data-testid="account-portal-store-logo"
                className="account-avatar-circle w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border overflow-hidden flex items-center justify-center shadow-lg shrink-0"
                style={{
                  borderColor: 'var(--color-primary, #10B981)',
                  backgroundColor: 'rgba(var(--color-primary-rgb, 16, 185, 129), 0.12)',
                }}
              >
                <img
                  src={resolvedBrand.monogramSvgUri}
                  alt={`${resolvedBrand.storeName} Logo`}
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-0.5" style={{ color: 'var(--color-primary, #10B981)' }}>
                {resolvedBrand.storeName}
              </p>
              <div className="flex items-center gap-2 justify-center sm:justify-start">
                <h2 className="text-lg sm:text-xl font-heading font-bold" style={{ color: 'var(--heading-color, var(--color-text, #FFFFFF))' }}>
                  {node.props?.title || (isWishlistMode ? 'Saved Wishlist' : isRegisterMode ? 'Create Customer Account' : isSignInMode ? 'Customer Sign In' : 'Customer Portal')}
                </h2>
                <span
                  className="verified-user-badge px-2 py-0.5 rounded-full border text-[10px] font-bold tracking-wider uppercase flex items-center gap-1"
                  style={{
                    borderColor: 'var(--color-primary, #10B981)',
                    color: 'var(--color-primary, #10B981)',
                    backgroundColor: 'rgba(var(--color-primary-rgb, 16, 185, 129), 0.12)',
                  }}
                >
                  <span className="material-symbols-outlined text-xs">verified</span>
                  <span>{isWishlistMode ? 'Wishlist' : isRegisterMode ? 'Register' : isSignInMode ? 'Sign In' : 'Verified Portal'}</span>
                </span>
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-muted, #94A3B8)' }}>
                {isWishlistMode
                  ? 'Saved favorites & instant Add-to-Cart synced across sessions'
                  : isRegisterMode
                    ? 'Register a new shopper account with saved addresses & wallet'
                    : isSignInMode
                      ? 'Sign in with your email and password to manage orders & wishlist'
                      : 'customer@store.in'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="text-xs font-mono px-3 py-1.5 rounded-xl border font-bold"
              style={{
                borderColor: 'var(--color-primary, #10B981)',
                color: 'var(--color-primary, #10B981)',
                backgroundColor: 'rgba(var(--color-primary-rgb, 16, 185, 129), 0.12)',
              }}
            >
              {isWishlistMode ? 'Saved Favorites Sync' : 'Wallet Ready'}
            </span>
          </div>
        </div>

        {/* Account Nav Tabs */}
        <div className="flex items-center gap-2 border-b pb-3 mb-6 text-xs font-semibold flex-wrap" style={{ borderColor: 'var(--color-border, #1E293B)' }}>
          {node.props.showOrders !== false && (
            <button
              type="button"
              className="px-4 py-2 rounded-xl border"
              style={{
                backgroundColor: 'var(--color-surface, #0F172A)',
                borderColor: isWishlistMode ? 'var(--color-border, #1E293B)' : 'var(--color-primary, #10B981)',
                color: isWishlistMode ? 'var(--color-muted, #94A3B8)' : 'var(--color-primary, #10B981)',
              }}
            >
              📦 Orders & Tracking
            </button>
          )}
          <button
            type="button"
            className="px-4 py-2 rounded-xl border"
            style={{
              backgroundColor: 'var(--color-surface, #0F172A)',
              borderColor: isWishlistMode ? 'var(--color-primary, #10B981)' : 'var(--color-border, #1E293B)',
              color: isWishlistMode ? 'var(--color-primary, #10B981)' : 'var(--color-muted, #94A3B8)',
            }}
          >
            ❤️ Saved Wishlist
          </button>
          {node.props.showWallet !== false && (
            <button type="button" className="px-4 py-2 rounded-xl border" style={{ backgroundColor: 'var(--color-surface, #0F172A)', borderColor: 'var(--color-border, #1E293B)', color: 'var(--color-muted, #94A3B8)' }}>
              💰 Store Wallet
            </button>
          )}
          {node.props.showAddresses !== false && (
            <button type="button" className="px-4 py-2 rounded-xl border" style={{ backgroundColor: 'var(--color-surface, #0F172A)', borderColor: 'var(--color-border, #1E293B)', color: 'var(--color-muted, #94A3B8)' }}>
              📍 Address Book
            </button>
          )}
        </div>

        <div
          className="p-6 rounded-2xl border text-xs"
          style={{
            backgroundColor: 'var(--color-surface, #0F172A)',
            borderColor: 'var(--color-border, #1E293B)',
            color: 'var(--color-text, #F8FAFC)',
            borderRadius: 'var(--radius-card, 16px)',
          }}
        >
          <h3 className="font-heading font-bold text-sm mb-2" style={{ color: 'var(--heading-color, var(--color-text, #FFFFFF))' }}>
            {isWishlistMode ? 'Live Wishlist Grid' : isRegisterMode ? 'Customer Registration Portal' : isSignInMode ? 'Customer Sign In Portal' : 'Live Customer Portal'}
          </h3>
          <p className="leading-relaxed" style={{ color: 'var(--color-muted, #94A3B8)' }}>
            {isWishlistMode
              ? 'Shoppers can save favorite creations from product cards, review their curated wishlist here, and move items straight to checkout.'
              : 'In the live storefront, authenticated shoppers can sign in, register, track orders, save delivery addresses, and manage their saved wishlist.'}
          </p>
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    return `<div id="sovereign-account-portal" class="py-8 sm:py-12 px-3 sm:px-6 max-w-5xl mx-auto min-h-[75vh]">
      <!-- Account Dashboard dynamically rendered by store.js -->
    </div>`;
  },
};
