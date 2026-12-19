/* eslint-disable @next/next/no-img-element */
'use client';

import React from 'react';
import { PageModel } from '@/lib/schemas/blueprint';
import { useBuilderStore } from '@/stores/builder-store';
import { MediaUploadZone } from '../MediaUploadZone';
import {
  buildBrandMonogramSvg,
  formatBrowserTabTitle,
  isGenericFaviconPlaceholder,
  isSampleArtisanLogoPlaceholder,
} from '@/lib/branding/store-branding';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import { AccordionGroup, useExclusiveAccordion } from '../AccordionGroup';

interface PageSettingsTabProps {
  page: PageModel;
  onUpdatePage: (settings: Partial<Omit<PageModel, 'id' | 'sections'>>) => void;
  onMoveSection?: (sectionId: string, direction: 'up' | 'down') => void;
}

const LAYOUT_TYPES = [
  { label: 'Default (Header + Body + Footer)', value: 'default' },
  { label: 'Contained (Boxed Center)', value: 'contained' },
  { label: 'Blank / Minimal (Landing Page)', value: 'blank' },
  { label: 'Sidebar Layout', value: 'sidebar' },
];

const CONTAINER_WIDTH_OPTIONS = [
  { label: '1280px (Standard Page)', value: '1280px' },
  { label: '1024px (Narrow Content)', value: '1024px' },
  { label: '768px (Reading Focus)', value: '768px' },
  { label: '100% (Full Bleed Fluid)', value: '100%' },
];

export const PageSettingsTab: React.FC<PageSettingsTabProps> = ({
  page,
  onUpdatePage,
  onMoveSection,
}) => {
  const seo = page.seo || {};
  const anatomy = page.defaultComponentAnatomy || {};
  const responsive = page.responsiveOverrides || {};
  const storeMeta = useBuilderStore((s) => s.blueprint?.store);
  const themeMeta = useBuilderStore((s) => s.blueprint?.theme);
  const updateStoreProfile = useBuilderStore((s) => s.updateStoreProfile);
  const storeSlug = normalizeTenantStoreId(storeMeta?.slug || (storeMeta as any)?.id, 'artisancrafts');
  const storeName = storeMeta?.name || storeSlug;
  const activeLogoUrl =
    storeMeta?.logoUrl && !isSampleArtisanLogoPlaceholder(storeMeta.logoUrl, storeSlug)
      ? storeMeta.logoUrl
      : '';
  const activeFaviconUrl = !isGenericFaviconPlaceholder(storeMeta?.faviconUrl)
    ? String(storeMeta?.faviconUrl || '')
    : '';
  const previewTabIcon = activeFaviconUrl || activeLogoUrl || `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    buildBrandMonogramSvg({
      storeName,
      storeSlug,
      primaryColor: themeMeta?.colors?.primary,
      backgroundColor: themeMeta?.colors?.background,
    })
  )}`;
  const previewTabTitle = formatBrowserTabTitle({
    pageTitle: page.title,
    seoTitle: seo.title,
    storeName,
    storeSlug,
    pageName: page.name,
    pagePath: page.path,
    category: storeMeta?.category,
  });

  const handleAnatomyChange = (key: string, value: any) => {
    onUpdatePage({
      defaultComponentAnatomy: {
        ...anatomy,
        [key]: value,
      },
    });
  };

  const handleResponsiveChange = (device: 'mobile' | 'tablet' | 'desktop', key: string, value: any) => {
    onUpdatePage({
      responsiveOverrides: {
        ...responsive,
        [device]: {
          ...responsive[device],
          [key]: value,
        },
      },
    });
  };

  const pageAccordion = useExclusiveAccordion('page_general');

  return (
    <div className="space-y-2.5 text-xs">
      {/* 0. Store Identity, Logo & Browser Tab Favicon */}
      <AccordionGroup
        id="page_identity_tab"
        title="Browser Tab & Store Identity"
        badge={`@${storeSlug}`}
        icon="tab"
        openKey={pageAccordion.openKey}
        onToggle={pageAccordion.toggle}
      >

        {/* Live Browser Tab Preview Pill */}
        <div className="rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 p-2 space-y-1">
          <div className="text-[9px] uppercase tracking-wider font-mono text-slate-500 dark:text-slate-400">
            Live Browser Tab Preview
          </div>
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <img
              src={previewTabIcon}
              alt={storeName}
              className="w-4 h-4 rounded-sm object-contain shrink-0"
            />
            <span className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 truncate">
              {previewTabTitle}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Store Display Name</label>
          <input
            type="text"
            value={storeName}
            onChange={(e) => updateStoreProfile({ name: e.target.value })}
            placeholder="Your Store Name"
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
          />
        </div>

        <MediaUploadZone
          label="Store Logo (Header, Footer & Tab Default)"
          value={activeLogoUrl}
          onChange={(url) => updateStoreProfile({ logoUrl: url })}
          assetType="logos"
          storeId={storeSlug}
          accept="image/*"
          helperText="Shown in Header & used as browser tab icon if no separate favicon is uploaded."
        />

        <MediaUploadZone
          label="Custom Browser Tab Favicon (Optional)"
          value={activeFaviconUrl}
          onChange={(url) => updateStoreProfile({ faviconUrl: url })}
          assetType="icons"
          storeId={storeSlug}
          accept="image/*"
          helperText="Square PNG/SVG/ICO for the browser tab. Defaults to Store Logo or brand monogram."
        />
      </AccordionGroup>

      {/* 1. General Page Identification */}
      <AccordionGroup
        id="page_general"
        title="Page Identity"
        icon="badge"
        openKey={pageAccordion.openKey}
        onToggle={pageAccordion.toggle}
      >

        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Page Display Name</label>
          <input
            type="text"
            value={page.name}
            onChange={(e) => onUpdatePage({ name: e.target.value })}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Route URL Path</label>
          <input
            type="text"
            value={page.path}
            onChange={(e) => onUpdatePage({ path: e.target.value })}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 font-mono text-[11px] text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Browser Tab Title</label>
          <input
            type="text"
            value={page.title}
            onChange={(e) => onUpdatePage({ title: e.target.value })}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
          />
        </div>
      </AccordionGroup>

      {/* 2. Layout & Page Surface Anatomy */}
      <AccordionGroup
        id="page_layout_surface"
        title="Layout & Surface Anatomy"
        icon="view_compact"
        openKey={pageAccordion.openKey}
        onToggle={pageAccordion.toggle}
      >

        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Layout Type</label>
          <select
            value={page.layout || 'default'}
            onChange={(e) => onUpdatePage({ layout: e.target.value })}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
          >
            {LAYOUT_TYPES.map((lt) => (
              <option key={lt.value} value={lt.value}>
                {lt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Container Max Width</label>
          <select
            value={page.containerWidth || '1280px'}
            onChange={(e) => onUpdatePage({ containerWidth: e.target.value })}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
          >
            {CONTAINER_WIDTH_OPTIONS.map((cw) => (
              <option key={cw.value} value={cw.value}>
                {cw.label}
              </option>
            ))}
          </select>
        </div>

        {/* Page Background Color */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="font-semibold text-slate-700 dark:text-slate-300 block">Page Background Color</label>
            {page.backgroundColor === 'transparent' && (
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                Transparent (No Fill)
              </span>
            )}
          </div>
          <div className="flex gap-2 items-center">
            <div className="relative shrink-0">
              <input
                type="color"
                value={page.backgroundColor?.startsWith('#') ? page.backgroundColor : '#090D16'}
                onChange={(e) => onUpdatePage({ backgroundColor: e.target.value })}
                className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer p-0.5"
              />
              {page.backgroundColor === 'transparent' && (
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
              value={page.backgroundColor || ''}
              onChange={(e) => onUpdatePage({ backgroundColor: e.target.value })}
              placeholder="#090D16, transparent, or leave blank for global"
              className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() =>
                onUpdatePage({
                  backgroundColor: page.backgroundColor === 'transparent' ? '' : 'transparent',
                })
              }
              className={`px-2.5 py-1 rounded-md text-[10px] font-semibold border transition-all flex items-center gap-1 cursor-pointer ${
                page.backgroundColor === 'transparent'
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
              title="Remove page background color (Set transparent)"
            >
              <span className="material-symbols-outlined text-xs">block</span>
              <span>No Color Fill (Transparent)</span>
              {page.backgroundColor === 'transparent' && <span className="material-symbols-outlined text-xs">check</span>}
            </button>
            {page.backgroundColor && (
              <button
                type="button"
                onClick={() => onUpdatePage({ backgroundColor: '' })}
                className="px-2 py-1 rounded-md text-[10px] font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                title="Inherit Global Theme Background"
              >
                Inherit Global
              </button>
            )}
          </div>
        </div>

        {/* Page Background Image */}
        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Page Background Image URL (Optional)</label>
          <input
            type="text"
            value={page.backgroundImage || ''}
            onChange={(e) => onUpdatePage({ backgroundImage: e.target.value })}
            placeholder="https://images.unsplash.com/..."
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
          />
        </div>
      </AccordionGroup>

      {/* 3. Section Order Management */}
      {page.sections && page.sections.length > 0 && (
        <AccordionGroup
          id="page_section_order"
          title="Section Order"
          badge={page.sections.length}
          icon="reorder"
          openKey={pageAccordion.openKey}
          onToggle={pageAccordion.toggle}
        >
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {page.sections.map((section, idx) => (
              <div
                key={section.id}
                onClick={() => useBuilderStore.getState().selectComponent(section.id)}
                className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 text-[11px] cursor-pointer transition-colors"
                title="Click to jump to and edit this section on canvas"
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="font-mono text-slate-500">{idx + 1}.</span>
                  <span className="text-slate-800 dark:text-slate-200 truncate">{section.name || section.type}</span>
                </div>
                {onMoveSection && (
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveSection(section.id, 'up');
                      }}
                      className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={idx === page.sections.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveSection(section.id, 'down');
                      }}
                      className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      ↓
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </AccordionGroup>
      )}

      {/* 4. Page-Level Default Component Anatomy */}
      <AccordionGroup
        id="page_anatomy"
        title="Page Component Anatomy Overrides"
        icon="tune"
        openKey={pageAccordion.openKey}
        onToggle={pageAccordion.toggle}
      >
        <p className="text-[10px] text-slate-500">
          Applies default shapes to components on this page unless overridden on the component.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Page Card Radius</label>
            <select
              value={anatomy['product-card']?.borderRadius || ''}
              onChange={(e) =>
                handleAnatomyChange('product-card', {
                  ...anatomy['product-card'],
                  borderRadius: e.target.value,
                })
              }
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none"
            >
              <option value="">Inherit Global</option>
              <option value="0px">Square (0px)</option>
              <option value="8px">Subtle (8px)</option>
              <option value="16px">Rounded (16px)</option>
              <option value="24px">Curved (24px)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Page Button Radius</label>
            <select
              value={anatomy['button']?.borderRadius || ''}
              onChange={(e) =>
                handleAnatomyChange('button', {
                  ...anatomy['button'],
                  borderRadius: e.target.value,
                })
              }
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none"
            >
              <option value="">Inherit Global</option>
              <option value="0px">Square (0px)</option>
              <option value="8px">Rounded (8px)</option>
              <option value="9999px">Pill / Oval</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Page Section Spacing</label>
            <select
              value={anatomy['section-container']?.padding || ''}
              onChange={(e) =>
                handleAnatomyChange('section-container', {
                  ...anatomy['section-container'],
                  padding: e.target.value,
                })
              }
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none"
            >
              <option value="">Inherit Global</option>
              <option value="32px 16px">Compact (32px)</option>
              <option value="64px 24px">Balanced (64px)</option>
              <option value="96px 32px">Spacious (96px)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Page Header Sticky</label>
            <select
              value={
                anatomy['header']?.sticky === true
                  ? 'true'
                  : anatomy['header']?.sticky === false
                    ? 'false'
                    : ''
              }
              onChange={(e) =>
                handleAnatomyChange('header', {
                  ...anatomy['header'],
                  sticky: e.target.value === '' ? undefined : e.target.value === 'true',
                })
              }
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none"
            >
              <option value="">Inherit Global</option>
              <option value="true">Force Sticky Header</option>
              <option value="false">Force Static Header</option>
            </select>
          </div>
        </div>
      </AccordionGroup>

      {/* 5. Responsive Overrides */}
      <AccordionGroup
        id="page_responsive"
        title="Responsive Container Padding"
        icon="devices"
        openKey={pageAccordion.openKey}
        onToggle={pageAccordion.toggle}
      >

        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300 text-[10px]">Mobile</label>
            <input
              type="text"
              value={responsive.mobile?.containerPadding || ''}
              onChange={(e) => handleResponsiveChange('mobile', 'containerPadding', e.target.value)}
              placeholder="e.g. 16px"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1.5 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300 text-[10px]">Tablet</label>
            <input
              type="text"
              value={responsive.tablet?.containerPadding || ''}
              onChange={(e) => handleResponsiveChange('tablet', 'containerPadding', e.target.value)}
              placeholder="e.g. 20px"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1.5 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300 text-[10px]">Desktop</label>
            <input
              type="text"
              value={responsive.desktop?.containerPadding || ''}
              onChange={(e) => handleResponsiveChange('desktop', 'containerPadding', e.target.value)}
              placeholder="e.g. 24px"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1.5 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
            />
          </div>
        </div>
      </AccordionGroup>

      {/* 6. Search Engine Optimization (SEO) */}
      <AccordionGroup
        id="page_seo"
        title="Search Engine Optimization (SEO)"
        icon="travel_explore"
        openKey={pageAccordion.openKey}
        onToggle={pageAccordion.toggle}
      >

        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">SEO Meta Title</label>
          <input
            type="text"
            value={seo.title || ''}
            onChange={(e) => onUpdatePage({ seo: { ...seo, title: e.target.value } })}
            placeholder="Title displayed in Google search results"
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Meta Description</label>
          <textarea
            rows={3}
            value={seo.description || ''}
            onChange={(e) => onUpdatePage({ seo: { ...seo, description: e.target.value } })}
            placeholder="Brief snippet describing this page for search engines"
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500 resize-none"
          />
        </div>

        {/* SEO Image (ogImage) */}
        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">SEO Share Image (og:image)</label>
          <input
            type="text"
            value={seo.ogImage || ''}
            onChange={(e) => onUpdatePage({ seo: { ...seo, ogImage: e.target.value } })}
            placeholder="https://... image displayed when shared on WhatsApp/Twitter"
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 font-mono text-[11px] text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
          />
          {seo.ogImage && (
            <div className="mt-2 w-full h-20 rounded border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950">
              <img src={seo.ogImage} alt="SEO Preview" className="w-full h-full object-cover" />
            </div>
          )}
        </div>
      </AccordionGroup>
    </div>
  );
};
