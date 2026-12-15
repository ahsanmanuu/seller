'use client';

import React, { useMemo } from 'react';
import { ComponentNode, DataBinding, DataBindingSource } from '@/lib/schemas/blueprint';
import { getComponentDefinition } from '@/components/registry';
import { usePreviewData } from '@/components/preview/DataContext';
import { formatPrice } from '@/components/registry/helpers';
import { AccordionGroup, useExclusiveAccordion } from '../AccordionGroup';

interface DataTabProps {
  node: ComponentNode;
  onUpdateDataBinding: (dataBinding?: DataBinding) => void;
}

const SORT_OPTIONS = [
  { label: 'Featured First (Default)', value: 'featured' },
  { label: 'Newest Arrivals / Recently Added', value: 'newest' },
  { label: 'Price: Low to High', value: 'price_asc' },
  { label: 'Price: High to Low', value: 'price_desc' },
  { label: 'Product Name (A-Z)', value: 'name_asc' },
];

const FALLBACK_OPTIONS = [
  { label: 'Show "No products found" empty state', value: 'show_empty_state' },
  { label: 'Hide entire component automatically', value: 'hide_component' },
  { label: 'Show curated sample mock fallback', value: 'show_sample_mock' },
];

export const DataTab: React.FC<DataTabProps> = ({
  node,
  onUpdateDataBinding,
}) => {
  const definition = getComponentDefinition(node.type);
  const allowedSlots = definition?.dataBindingSlots || [];
  const currentBinding = node.dataBinding;
  const { mode, setMode, refetch, products, collections, orders, logistics, settings, store, isLoading } = usePreviewData();

  // Extract dynamic categories from real live products catalog
  const dynamicCategories = useMemo(() => {
    const cats = Array.from(new Set(products.map((p: any) => p.category).filter(Boolean)));
    return [
      { label: 'All Categories', value: '' },
      ...cats.map((c) => ({ label: String(c), value: String(c) })),
    ];
  }, [products]);

  const handleSourceChange = (source: string) => {
    if (source === 'none' || !source) {
      onUpdateDataBinding(undefined);
    } else {
      if (mode !== 'live') {
        setMode('live');
      }
      refetch();
      const isRecentImports = source === 'recent_imports';
      const isInventory = source === 'inventory';
      const newFilter = { ...(currentBinding?.filter || {}) };
      if (isRecentImports) {
        newFilter.importedOnly = true;
        delete newFilter.featured;
      } else {
        delete newFilter.importedOnly;
      }
      if (isInventory) {
        newFilter.inStockOnly = true;
      } else {
        delete newFilter.inStockOnly;
      }
      onUpdateDataBinding({
        source: source as DataBindingSource,
        limit: currentBinding?.limit || 8,
        sort: isRecentImports ? 'newest' : currentBinding?.sort || 'featured',
        fallback: currentBinding?.fallback || 'show_empty_state',
        filter: newFilter,
      });
    }
  };

  const handleLimitChange = (limit: number) => {
    if (!currentBinding) return;
    onUpdateDataBinding({
      ...currentBinding,
      limit: limit > 0 ? limit : undefined,
    });
  };

  const handleSortChange = (sort: string) => {
    if (!currentBinding) return;
    onUpdateDataBinding({
      ...currentBinding,
      sort,
    });
  };

  const handleFallbackChange = (fallback: string) => {
    if (!currentBinding) return;
    onUpdateDataBinding({
      ...currentBinding,
      fallback,
    });
  };

  const handleFilterCategoryChange = (category: string) => {
    if (!currentBinding) return;
    const filter = { ...currentBinding.filter };
    if (category) {
      filter.category = category;
    } else {
      delete filter.category;
    }
    onUpdateDataBinding({
      ...currentBinding,
      filter,
    });
  };

  const handleFilterFeaturedToggle = () => {
    if (!currentBinding) return;
    const filter = { ...currentBinding.filter };
    if (filter.featured) {
      delete filter.featured;
    } else {
      filter.featured = true;
    }
    onUpdateDataBinding({
      ...currentBinding,
      filter,
    });
  };

  const handleFilterImportedToggle = () => {
    if (!currentBinding) return;
    const filter = { ...currentBinding.filter };
    if (filter.importedOnly) {
      delete filter.importedOnly;
    } else {
      filter.importedOnly = true;
    }
    onUpdateDataBinding({
      ...currentBinding,
      filter,
    });
  };

  const handleFilterInStockToggle = () => {
    if (!currentBinding) return;
    const filter = { ...currentBinding.filter };
    if (filter.inStockOnly) {
      delete filter.inStockOnly;
    } else {
      filter.inStockOnly = true;
    }
    onUpdateDataBinding({
      ...currentBinding,
      filter,
    });
  };

  // Preview the first 4 products that will be mapped into this component
  const mappedPreview = useMemo(() => {
    if (!currentBinding || !products || products.length === 0) return [];
    let items = [...products];
    if (currentBinding.source === 'recent_imports' || currentBinding.filter?.importedOnly) {
      items = items.filter((p: any) => p.importedFrom === 'URL_IMPORT' || p.id?.startsWith('prod_imp_'));
    }
    if (currentBinding.source === 'inventory' || currentBinding.filter?.inStockOnly) {
      items = items.filter((p: any) => p.stockStatus !== 'out_of_stock' && (p.stockQuantity ?? 1) > 0);
    }
    if (currentBinding.filter?.category) {
      items = items.filter((p: any) => p.category?.toLowerCase() === currentBinding.filter?.category?.toLowerCase());
    }
    if (currentBinding.filter?.featured) {
      items = items.filter((p: any) => Boolean(p.featured));
    }
    return items.slice(0, 3);
  }, [currentBinding, products]);

  const isCommerceSource =
    currentBinding?.source === 'products' ||
    currentBinding?.source === 'inventory' ||
    currentBinding?.source === 'recent_imports';
  const isCollectionsSource = currentBinding?.source === 'collections';
  const safeCollections = Array.isArray(collections) ? collections : [];
  const safeOrders = Array.isArray(orders) ? orders : [];
  const safeLogistics = Array.isArray(logistics) ? logistics : [];

  const liveRecordCountLabel = isCollectionsSource
    ? `${safeCollections.length} Collections`
    : currentBinding?.source === 'orders'
    ? `${safeOrders.length} Orders`
    : currentBinding?.source === 'logistics'
    ? `${safeLogistics.length} Logistics Methods`
    : currentBinding?.source === 'settings' || currentBinding?.source === 'store'
    ? `${store?.name || settings?.storeName || 'Store'} Connected`
    : `${products.length} Products`;

  const dataAccordion = useExclusiveAccordion('data_source');

  return (
    <div className="space-y-2.5 text-xs">
      {/* 1. Data Source Selection */}
      <AccordionGroup
        id="data_source"
        title="Store Data Resource Connection"
        badge={currentBinding?.source || 'none'}
        icon="database"
        openKey={dataAccordion.openKey}
        onToggle={dataAccordion.toggle}
      >
        <select
          value={currentBinding?.source || 'none'}
          onChange={(e) => handleSourceChange(e.target.value)}
          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500 cursor-pointer"
        >
          <option value="none">None (Static Props)</option>
          <option value="products">Products Catalog (All Products)</option>
          <option value="recent_imports">Recently Added / URL Imports</option>
          <option value="inventory">Inventory &amp; Stock (In-Stock Showcase)</option>
          <option value="collections">Collections &amp; Categories</option>
          <option value="orders">Customer Orders</option>
          <option value="logistics">Logistics &amp; Delivery Rules</option>
          <option value="settings">Store Settings &amp; Contact</option>
          <option value="store">Store Profile &amp; Branding</option>
          <option value="reviews">Customer Reviews</option>
          <option value="faqs">Store FAQs</option>
        </select>
        <p className="text-[11px] text-slate-500">
          Connects live store products, collections, inventory, settings, orders, or logistics directly to this component.
        </p>
      </AccordionGroup>

      {/* Live Sync Status Pill */}
      {currentBinding && (
        <div className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-800/40 text-emerald-300 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="font-medium">
              Live Sync Active · {liveRecordCountLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isLoading}
            className="px-2 py-0.5 rounded bg-emerald-800/50 hover:bg-emerald-700/60 text-emerald-200 text-[10px] font-semibold transition cursor-pointer"
          >
            {isLoading ? 'Syncing...' : '↻ Refresh'}
          </button>
        </div>
      )}

      {/* 2. Recommended Data Slots */}
      {allowedSlots.length > 0 && (
        <AccordionGroup
          id="data_slots"
          title="Recommended Data Slots"
          badge={allowedSlots.length}
          icon="data_object"
          openKey={dataAccordion.openKey}
          onToggle={dataAccordion.toggle}
        >
          <div className="flex flex-wrap gap-1.5">
            {allowedSlots.map((slot) => (
              <span
                key={slot}
                className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 font-mono text-[10px]"
              >
                {slot}
              </span>
            ))}
          </div>
        </AccordionGroup>
      )}

      {/* 3. Query, Filter, Limit & Sorting Controls */}
      {currentBinding && (
        <div className="space-y-2.5">
          <AccordionGroup
            id="data_query"
            title="Query & Filter Settings"
            icon="filter_alt"
            openKey={dataAccordion.openKey}
            onToggle={dataAccordion.toggle}
          >

          {/* Item Limit Slider / Number */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="font-semibold text-slate-700 dark:text-slate-300">Item Fetch Limit</label>
              <span className="font-mono text-emerald-400 font-bold">{currentBinding.limit || 8} items</span>
            </div>
            <input
              type="range"
              min="1"
              max="24"
              value={currentBinding.limit || 8}
              onChange={(e) => handleLimitChange(parseInt(e.target.value) || 8)}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>

          {/* Category Filter for Product Source */}
          {isCommerceSource && (
            <div className="space-y-1.5">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">Category Filter</label>
              <select
                value={currentBinding.filter?.category || ''}
                onChange={(e) => handleFilterCategoryChange(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                {dynamicCategories.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Commerce Specific Filters */}
          {isCommerceSource && (
            <div className="space-y-2">
              {/* URL Imports Only Toggle */}
              <label className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
                <div>
                  <span className="text-slate-800 dark:text-slate-200 font-medium block">URL Imports Only</span>
                  <span className="text-[10px] text-slate-400">Filter to scraped & imported web products</span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(currentBinding.filter?.importedOnly || currentBinding.source === 'recent_imports')}
                  onChange={handleFilterImportedToggle}
                  className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
                />
              </label>

              {/* In-Stock Only Toggle */}
              <label className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
                <div>
                  <span className="text-slate-800 dark:text-slate-200 font-medium block">In-Stock Only</span>
                  <span className="text-[10px] text-slate-400">Hide out of stock items automatically</span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(currentBinding.filter?.inStockOnly || currentBinding.source === 'inventory')}
                  onChange={handleFilterInStockToggle}
                  className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
                />
              </label>

              {/* Featured-Only Filter Toggle */}
              <label className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
                <span className="text-slate-800 dark:text-slate-200 font-medium">Featured Products Only</span>
                <input
                  type="checkbox"
                  checked={Boolean(currentBinding.filter?.featured)}
                  onChange={handleFilterFeaturedToggle}
                  className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
                />
              </label>
            </div>
          )}

          {/* Sort Order */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-700 dark:text-slate-300 block">Sort Order</label>
            <select
              value={currentBinding.sort || 'featured'}
              onChange={(e) => handleSortChange(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              {SORT_OPTIONS.map((sort) => (
                <option key={sort.value} value={sort.value}>
                  {sort.label}
                </option>
              ))}
            </select>
          </div>

          {/* Fallback Behavior */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-700 dark:text-slate-300 block">Fallback Behavior</label>
            <select
              value={currentBinding.fallback || 'show_empty_state'}
              onChange={(e) => handleFallbackChange(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              {FALLBACK_OPTIONS.map((fb) => (
                <option key={fb.value} value={fb.value}>
                  {fb.label}
                </option>
              ))}
            </select>
          </div>
          </AccordionGroup>

          {/* Mini Product Mapping Live Preview */}
          {mappedPreview.length > 0 && (
            <AccordionGroup
              id="data_preview"
              title="Mapped Live Preview"
              badge={mappedPreview.length}
              icon="preview"
              openKey={dataAccordion.openKey}
              onToggle={dataAccordion.toggle}
            >
              <div className="space-y-1.5">
                {mappedPreview.map((prod: any) => {
                  const title = prod.title || prod.name;
                  const price =
                    typeof prod.basePrice === 'number' && prod.basePrice > 0
                      ? prod.basePrice
                      : prod.price > 999 && prod.price % 100 === 0
                      ? prod.price / 100
                      : prod.price || 0;
                  const img = Array.isArray(prod.images) ? prod.images[0] : prod.images;
                  const isImport = prod.importedFrom === 'URL_IMPORT' || prod.id?.startsWith('prod_imp_');

                  return (
                    <div
                      key={prod.id}
                      className="flex items-center gap-2 p-2 rounded-lg bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-xs"
                    >
                      <div className="w-8 h-8 rounded bg-slate-200 dark:bg-slate-950 overflow-hidden shrink-0 border border-slate-300 dark:border-slate-800">
                        {img ? (
                          <img src={img} alt={title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-500">📦</div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="truncate font-semibold text-slate-900 dark:text-slate-100">{title}</div>
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="text-emerald-700 dark:text-emerald-400 font-mono font-semibold">₹{price.toLocaleString('en-IN')}</span>
                          {isImport && (
                            <span className="px-1 py-0.2 rounded bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-500/30 font-semibold text-[10px]">
                              ★ URL Import
                            </span>
                          )}
                          <span className="text-slate-600 dark:text-slate-400 truncate">{prod.category}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </AccordionGroup>
          )}

          {/* Dynamic Template Token Helper */}
          <AccordionGroup
            id="data_tokens"
            title="Live Data Template Variables"
            icon="code"
            openKey={dataAccordion.openKey}
            onToggle={dataAccordion.toggle}
          >
            <div className="flex flex-wrap gap-1">
              {[
                '{{store.name}}',
                '{{store.email}}',
                '{{products.count}}',
                '{{collections.count}}',
                '{{product.0.title}}',
                '{{product.0.price}}',
                '{{collection.0.title}}',
              ].map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(tok)}
                  title="Click to copy token"
                  className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 hover:bg-emerald-500/20 text-slate-700 dark:text-emerald-300 font-mono text-[10px] border border-slate-300/60 dark:border-slate-700 cursor-pointer"
                >
                  {tok}
                </button>
              ))}
            </div>
          </AccordionGroup>

          {/* Collection Preview when bound to collections */}
          {isCollectionsSource && safeCollections.length > 0 && (
            <AccordionGroup
              id="data_collections"
              title="Bound Collections Preview"
              badge={Math.min(3, safeCollections.length)}
              icon="collections_bookmark"
              openKey={dataAccordion.openKey}
              onToggle={dataAccordion.toggle}
            >
              {safeCollections.slice(0, 3).map((col: any, idx: number) => (
                <div key={col.id || idx} className="flex items-center gap-2 p-2 rounded-lg bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 truncate flex-1">{col.title}</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-mono text-[11px]">{col.productsCount ?? col.count ?? 0} items</span>
                </div>
              ))}
            </AccordionGroup>
          )}

          <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
            <span>✓</span>
            <span>Live binding connected. Real-time updates reflect instantly.</span>
          </div>
        </div>
      )}
    </div>
  );
};

