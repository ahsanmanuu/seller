'use client';

import React from 'react';
import { Theme, ThemeColors, ThemeTypography, ThemeLayout } from '@/lib/schemas/blueprint';
import { useBuilderStore } from '@/stores/builder-store';
import { MediaUploadZone } from '../MediaUploadZone';
import { isGenericFaviconPlaceholder, isSampleArtisanLogoPlaceholder } from '@/lib/branding/store-branding';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import { THEME_PRESETS_CATALOG, buildModeSwitchedColors } from '@/lib/theme/presets';
import { PRO_STUDIO_THEMES } from '@/lib/theme/studio-themes';
import { AccordionGroup, useExclusiveAccordion } from '../AccordionGroup';
import { MotionStudioPanel } from './MotionStudioPanel';

interface ThemeSettingsTabProps {
  theme: Theme;
  onUpdateTheme: (theme: Partial<Theme>) => void;
}

const FONT_PRESETS = [
  { label: "'Cinzel', serif (Heritage Luxury)", value: "'Cinzel', serif" },
  { label: "'Playfair Display', serif (Editorial)", value: "'Playfair Display', serif" },
  { label: "'Cormorant Garamond', serif (Royal Classic)", value: "'Cormorant Garamond', serif" },
  { label: "'Plus Jakarta Sans', sans-serif (Modern Indian)", value: "'Plus Jakarta Sans', sans-serif" },
  { label: "'Inter', sans-serif (Clean Tech)", value: "'Inter', sans-serif" },
  { label: "'Montserrat', sans-serif (Bold Minimal)", value: "'Montserrat', sans-serif" },
  { label: "'Outfit', sans-serif (Warm Contemporary)", value: "'Outfit', sans-serif" },
];

const FONT_SCALE_OPTIONS = [
  { label: '1.200 - Minor Third (Subtle)', value: '1.2' },
  { label: '1.250 - Major Third (Balanced)', value: '1.25' },
  { label: '1.333 - Perfect Fourth (Expressive)', value: '1.333' },
  { label: '1.414 - Augmented Fourth (Bold)', value: '1.414' },
  { label: '1.500 - Perfect Fifth (Dramatic)', value: '1.5' },
];

export const ThemeSettingsTab: React.FC<ThemeSettingsTabProps> = ({
  theme,
  onUpdateTheme,
}) => {
  const colors = theme.colors;
  const typography = theme.typography;
  const layout = theme.layout || {};
  const storeMeta = useBuilderStore((s) => s.blueprint?.store);
  const updateStoreProfile = useBuilderStore((s) => s.updateStoreProfile);
  const applyStudioTheme = useBuilderStore((s) => s.applyStudioTheme);
  const storeSlug = normalizeTenantStoreId(storeMeta?.slug || (storeMeta as any)?.id, 'artisancrafts');
  const activeLogoUrl =
    storeMeta?.logoUrl && !isSampleArtisanLogoPlaceholder(storeMeta.logoUrl, storeSlug)
      ? storeMeta.logoUrl
      : '';
  const activeFaviconUrl = !isGenericFaviconPlaceholder(storeMeta?.faviconUrl)
    ? String(storeMeta?.faviconUrl || '')
    : '';

  const handleColorChange = (key: keyof ThemeColors, value: string) => {
    onUpdateTheme({
      colors: {
        ...colors,
        [key]: value,
      },
    });
  };

  const handleTypographyChange = (key: keyof ThemeTypography, value: any) => {
    onUpdateTheme({
      typography: {
        ...typography,
        [key]: value,
      },
    });
  };

  const handleLayoutChange = (key: keyof ThemeLayout, value: any) => {
    onUpdateTheme({
      layout: {
        ...layout,
        [key]: value,
      },
    });
  };

  const THEME_PRESETS_LIST = THEME_PRESETS_CATALOG;

  const handleApplyPreset = (presetId: string) => {
    const found = THEME_PRESETS_LIST.find((p) => p.id === presetId);
    if (!found) return;
    const modeNormalized = buildModeSwitchedColors(colors as any, found.mode);
    onUpdateTheme({
      preset: found.id,
      mode: found.mode,
      colors: { ...modeNormalized, ...found.colors } as any,
      typography: { ...typography, ...found.typography },
    });
    try {
      const stored = localStorage.getItem('sellerhub_current_store');
      if (stored) {
        const parsed = JSON.parse(stored);
        parsed.themeId = found.id;
        parsed.primaryColor = found.colors.primary;
        localStorage.setItem('sellerhub_current_store', JSON.stringify(parsed));
      }
    } catch {}
  };

  const themeAccordion = useExclusiveAccordion('theme_palette');

  return (
    <div className="space-y-2.5 text-xs text-slate-800 dark:text-slate-200">
      {/* 00. Store Brand Name, Logo & Tab Favicon */}
      <AccordionGroup
        id="theme_brand"
        title="Store Name, Logo & Browser Tab Icon"
        icon="storefront"
        openKey={themeAccordion.openKey}
        onToggle={themeAccordion.toggle}
      >
        <input
          type="text"
          value={storeMeta?.name || ''}
          onChange={(e) => updateStoreProfile({ name: e.target.value })}
          placeholder="Store Name"
          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
        />
        <MediaUploadZone
          label="Store Logo"
          value={activeLogoUrl}
          onChange={(url) => updateStoreProfile({ logoUrl: url })}
          assetType="logos"
          storeId={storeSlug}
          accept="image/*"
        />
        <MediaUploadZone
          label="Browser Tab Favicon (Optional Override)"
          value={activeFaviconUrl}
          onChange={(url) => updateStoreProfile({ faviconUrl: url })}
          assetType="icons"
          storeId={storeSlug}
          accept="image/*"
        />
      </AccordionGroup>

      {/* 0A. Storefront Light / Dark Mode Switcher */}
      <AccordionGroup
        id="theme_mode"
        title="Storefront Theme Mode"
        badge={theme.mode === 'light' ? 'Light' : 'Dark'}
        icon="contrast"
        openKey={themeAccordion.openKey}
        onToggle={themeAccordion.toggle}
      >
        <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-center font-semibold text-[11px] gap-1">
          <button
            type="button"
            onClick={() => {
              onUpdateTheme({
                mode: 'light',
                colors: buildModeSwitchedColors(colors as any, 'light') as any,
              });
            }}
            className={`py-1.5 rounded flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              theme.mode === 'light'
                ? 'bg-white text-emerald-600 font-bold shadow-xs border border-slate-200'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">light_mode</span>
            <span>Light Theme</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdateTheme({
                mode: 'dark',
                colors: buildModeSwitchedColors(colors as any, 'dark') as any,
              });
            }}
            className={`py-1.5 rounded flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              theme.mode !== 'light'
                ? 'bg-slate-800 text-emerald-400 font-bold shadow-xs border border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">dark_mode</span>
            <span>Dark Theme</span>
          </button>
        </div>
      </AccordionGroup>

      {/* 0B. Dashboard Theme Preset Quick Switcher */}
      <AccordionGroup
        id="theme_preset"
        title="5 Pro Themes & Active Store Theme"
        badge={theme.preset || 'royal-jaipur'}
        icon="style"
        openKey={themeAccordion.openKey}
        onToggle={themeAccordion.toggle}
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              Pro Animated Storefront Themes
            </span>
            <button
              type="button"
              onClick={() => {
                const { useEditorStore } = require('@/stores/editor-store');
                useEditorStore.getState().openThemeStudioModal();
              }}
              className="text-[10px] font-bold px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 cursor-pointer"
            >
              Open Full 5-Theme Studio ↗
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {PRO_STUDIO_THEMES.map((pt) => {
              const isSelected = theme.preset === pt.id;
              return (
                <div
                  key={pt.id}
                  className={`p-2 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-emerald-500/40'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex -space-x-1 shrink-0">
                      <span className="w-3.5 h-3.5 rounded-full border border-white/40" style={{ backgroundColor: pt.colors.background }} />
                      <span className="w-3.5 h-3.5 rounded-full border border-white/40" style={{ backgroundColor: pt.colors.primary }} />
                      <span className="w-3.5 h-3.5 rounded-full border border-white/40" style={{ backgroundColor: pt.colors.secondary }} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-slate-900 dark:text-slate-100 truncate">
                        {pt.shortName}
                      </div>
                      <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                        {pt.badgeTag} · {pt.mode.toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => applyStudioTheme(pt.id, 'style')}
                      className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 text-[10px] font-semibold cursor-pointer"
                      title="Apply Theme Colors, Fonts & Effects"
                    >
                      Style
                    </button>
                    <button
                      type="button"
                      onClick={() => applyStudioTheme(pt.id, 'full')}
                      className="px-1.5 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-bold cursor-pointer"
                      title="Apply Full Connected Theme + Pages"
                    >
                      Full
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pt-1 border-t border-slate-200 dark:border-slate-800">
            <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
              All Theme Presets
            </label>
            <select
              value={theme.preset || 'royal-jaipur'}
              onChange={(e) => handleApplyPreset(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
            >
              <optgroup label="Light Themes">
                {THEME_PRESETS_LIST.filter((p) => p.mode === 'light').map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Dark Themes">
                {THEME_PRESETS_LIST.filter((p) => p.mode !== 'light').map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        </div>
      </AccordionGroup>

      {/* 0C. Theme Effects, Animations & Motion Studio */}
      <AccordionGroup
        id="theme_effects"
        title="Theme Animations & Effects"
        badge={theme.effects?.themeEffectPreset || 'custom'}
        icon="animation"
        openKey={themeAccordion.openKey}
        onToggle={themeAccordion.toggle}
      >
        <div className="space-y-2.5">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300 font-medium">Canvas &amp; Store Effect Preset</label>
            <select
              value={theme.effects?.themeEffectPreset || ''}
              onChange={(e) =>
                onUpdateTheme({
                  effects: { ...theme.effects, themeEffectPreset: e.target.value },
                })
              }
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="">Standard (Clean)</option>
              <option value="luxe-shimmer">Luxe Glass &amp; Gold Shimmer</option>
              <option value="editorial-silk">Editorial Silk Reveal</option>
              <option value="kinetic-pulse">Kinetic Neon Pulse</option>
              <option value="organic-float">Organic Botanical Float</option>
              <option value="bento-spring">Bento Spring Elevation</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Card Hover Effect</label>
              <select
                value={theme.effects?.cardHoverEffect || 'lift'}
                onChange={(e) =>
                  onUpdateTheme({
                    effects: { ...theme.effects, cardHoverEffect: e.target.value },
                  })
                }
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-1.5 text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="lift">Elevation Lift</option>
                <option value="glow">Ambient Glow</option>
                <option value="scale">Kinetic Scale</option>
                <option value="tilt">3D Bento Tilt</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Badge Effect</label>
              <select
                value={theme.effects?.badgeEffect || 'crisp'}
                onChange={(e) =>
                  onUpdateTheme({
                    effects: { ...theme.effects, badgeEffect: e.target.value },
                  })
                }
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-1.5 text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="crisp">Crisp Solid</option>
                <option value="shimmer">Gold Shimmer</option>
                <option value="pulse">Neon Pulse</option>
                <option value="float">Organic Float</option>
                <option value="glow">Soft Glow</option>
              </select>
            </div>
          </div>
          <label className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="text-slate-800 dark:text-slate-200 font-medium">Frosted Header Glassmorphism</span>
            <input
              type="checkbox"
              checked={Boolean(theme.effects?.glassmorphism)}
              onChange={(e) =>
                onUpdateTheme({
                  effects: { ...theme.effects, glassmorphism: e.target.checked },
                })
              }
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>
        </div>
      </AccordionGroup>

      {/* 1. Global Color Palette */}
      <AccordionGroup
        id="theme_palette"
        title="Global Brand Palette"
        icon="palette"
        openKey={themeAccordion.openKey}
        onToggle={themeAccordion.toggle}
      >

        {[
          { key: 'primary', label: 'Primary Brand Color', fallback: '#10B981', isBg: false },
          { key: 'secondary', label: 'Secondary Brand Color', fallback: '#F59E0B', isBg: false },
          { key: 'accent', label: 'Accent Color', fallback: '#8B5CF6', isBg: false },
          { key: 'background', label: 'Global Background Color', fallback: '#090D16', isBg: true },
          { key: 'surface', label: 'Card Surface Color', fallback: theme.mode === 'light' ? '#FFFFFF' : '#0F172A', isBg: true },
          { key: 'headingColor', label: 'Primary Heading Color', fallback: theme.mode === 'light' ? '#0F172A' : '#FFFFFF', isBg: false },
          { key: 'text', label: 'Primary Text Color', fallback: theme.mode === 'light' ? '#0F172A' : '#F8FAFC', isBg: false },
          { key: 'muted', label: 'Muted Secondary Text', fallback: theme.mode === 'light' ? '#64748B' : '#94A3B8', isBg: false },
          { key: 'border', label: 'Subtle Border Color', fallback: '#1E293B', isBg: false },
          { key: 'success', label: 'Success Color', fallback: '#10B981', isBg: false },
          { key: 'warning', label: 'Warning Color', fallback: '#F59E0B', isBg: false },
          { key: 'danger', label: 'Danger Color', fallback: '#EF4444', isBg: false },
        ].map(({ key, label, fallback, isBg }) => {
          const colorVal = (colors as any)[key] || fallback;
          const isTransparent = colorVal === 'transparent';
          return (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-slate-700 dark:text-slate-300 font-medium">{label}</label>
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
                    value={colorVal.startsWith('#') ? colorVal : fallback}
                    onChange={(e) => handleColorChange(key as any, e.target.value)}
                    className="w-8 h-8 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer p-0.5"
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
                  value={colorVal}
                  onChange={(e) => handleColorChange(key as any, e.target.value)}
                  placeholder={`${fallback} or transparent`}
                  className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none focus:border-emerald-500"
                />
              </div>
              {isBg && (
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleColorChange(key as any, isTransparent ? fallback : 'transparent')
                    }
                    className={`px-2.5 py-1 rounded-md text-[10px] font-semibold border transition-all flex items-center gap-1 cursor-pointer ${
                      isTransparent
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                    title={`Set ${label} to transparent / no fill`}
                  >
                    <span className="material-symbols-outlined text-xs">block</span>
                    <span>No Color Fill (Transparent)</span>
                    {isTransparent && <span className="material-symbols-outlined text-xs">check</span>}
                  </button>
                  {isTransparent && (
                    <button
                      type="button"
                      onClick={() => handleColorChange(key as any, fallback)}
                      className="text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Restore {fallback}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </AccordionGroup>

      {/* 2. Global Typography */}
      <AccordionGroup
        id="theme_typography"
        title="Global Typography"
        icon="text_fields"
        openKey={themeAccordion.openKey}
        onToggle={themeAccordion.toggle}
      >

        {/* Heading Font */}
        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Heading Font</label>
          <select
            value={typography.fontHeading}
            onChange={(e) => handleTypographyChange('fontHeading', e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
          >
            {FONT_PRESETS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        {/* Body Font */}
        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">Body Font</label>
          <select
            value={typography.fontBody}
            onChange={(e) => handleTypographyChange('fontBody', e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
          >
            {FONT_PRESETS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        {/* Base Font Size & Font Scale */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Base Font Size</label>
            <select
              value={typography.fontSizeBase || '16px'}
              onChange={(e) => handleTypographyChange('fontSizeBase', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
            >
              <option value="14px">14px (Compact)</option>
              <option value="15px">15px (Normal)</option>
              <option value="16px">16px (Standard)</option>
              <option value="18px">18px (Spacious)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Typographic Scale</label>
            <select
              value={typography.fontScale || '1.25'}
              onChange={(e) => handleTypographyChange('fontScale', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
            >
              {FONT_SCALE_OPTIONS.map((scale) => (
                <option key={scale.value} value={scale.value}>
                  {scale.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Global Heading Hierarchy H1 – H6 Sizes & Custom Colors */}
        <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
            Global Heading Sizes &amp; Colors (H1 – H6)
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).map((tag) => {
              const sizeKey = `${tag}Size` as keyof ThemeTypography;
              const colorKey = `${tag}Color` as keyof ThemeColors;
              return (
                <div key={tag} className="p-1.5 rounded bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-slate-700 dark:text-slate-200">{tag}</span>
                    <div className="flex items-center gap-1">
                      {(colors as any)[colorKey] && (
                        <button
                          type="button"
                          onClick={() => handleColorChange(colorKey, '')}
                          className="text-[10px] text-slate-400 hover:text-rose-400 cursor-pointer"
                          title={`Reset ${tag.toUpperCase()} color to theme default`}
                        >
                          ✕
                        </button>
                      )}
                      <input
                        type="color"
                        value={String((colors as any)[colorKey] || colors.headingColor || colors.text || (theme.mode === 'light' ? '#0F172A' : '#F8FAFC')).startsWith('#') ? String((colors as any)[colorKey] || colors.headingColor || colors.text || (theme.mode === 'light' ? '#0F172A' : '#F8FAFC')) : (theme.mode === 'light' ? '#0F172A' : '#F8FAFC')}
                        onChange={(e) => handleColorChange(colorKey, e.target.value)}
                        className="w-5 h-5 rounded border border-slate-700 bg-transparent cursor-pointer"
                        title={`Global ${tag.toUpperCase()} color`}
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={String((typography as any)[sizeKey] || '')}
                    onChange={(e) => handleTypographyChange(sizeKey, e.target.value)}
                    placeholder="Size (e.g. 32px)"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-0.5 font-mono text-[10px]"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </AccordionGroup>

      {/* 3. Global Spacing & Layout */}
      <AccordionGroup
        id="theme_spacing"
        title="Global Layout & Spacing"
        icon="space_bar"
        openKey={themeAccordion.openKey}
        onToggle={themeAccordion.toggle}
      >

        <div className="space-y-1">
          <label className="text-slate-700 dark:text-slate-300">Section Padding</label>
          <select
            value={layout.sectionPadding || '64px 24px'}
            onChange={(e) => handleLayoutChange('sectionPadding', e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
          >
            <option value="40px 16px">40px 16px (Compact)</option>
            <option value="64px 24px">64px 24px (Standard)</option>
            <option value="80px 32px">80px 32px (Spacious)</option>
            <option value="96px 32px">96px 32px (Heroic / Grand)</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Container Padding</label>
            <select
              value={layout.containerPadding || '24px'}
              onChange={(e) => handleLayoutChange('containerPadding', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
            >
              <option value="16px">16px</option>
              <option value="24px">24px</option>
              <option value="32px">32px</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Grid Gap</label>
            <select
              value={layout.gridGap || '24px'}
              onChange={(e) => handleLayoutChange('gridGap', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
            >
              <option value="16px">16px (Tight)</option>
              <option value="24px">24px (Balanced)</option>
              <option value="32px">32px (Loose)</option>
            </select>
          </div>
        </div>
      </AccordionGroup>

      {/* 4. Global Radii (Button, Card, Badge, Image) */}
      <AccordionGroup
        id="theme_radii"
        title="Global Radii (Curvature)"
        icon="rounded_corner"
        openKey={themeAccordion.openKey}
        onToggle={themeAccordion.toggle}
      >

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Button Radius</label>
            <select
              value={layout.buttonRadius || '8px'}
              onChange={(e) => handleLayoutChange('buttonRadius', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
            >
              <option value="0px">Square (0px)</option>
              <option value="4px">Subtle (4px)</option>
              <option value="8px">Rounded (8px)</option>
              <option value="12px">Curved (12px)</option>
              <option value="9999px">Pill / Oval</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Card Radius</label>
            <select
              value={layout.cardRadius || '12px'}
              onChange={(e) => handleLayoutChange('cardRadius', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
            >
              <option value="0px">Square (0px)</option>
              <option value="8px">Subtle (8px)</option>
              <option value="12px">Standard (12px)</option>
              <option value="16px">Large (16px)</option>
              <option value="24px">Extra Large (24px)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Badge Radius</label>
            <select
              value={layout.badgeRadius || '9999px'}
              onChange={(e) => handleLayoutChange('badgeRadius', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
            >
              <option value="0px">Square (0px)</option>
              <option value="4px">Subtle (4px)</option>
              <option value="8px">Rounded (8px)</option>
              <option value="9999px">Pill / Circle</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Image Radius</label>
            <select
              value={layout.imageRadius || '8px'}
              onChange={(e) => handleLayoutChange('imageRadius', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
            >
              <option value="0px">Square (0px)</option>
              <option value="8px">Subtle (8px)</option>
              <option value="16px">Rounded (16px)</option>
              <option value="24px">Curved (24px)</option>
            </select>
          </div>
        </div>
      </AccordionGroup>

      {/* 5. Global Shadows (Card & Button) */}
      <AccordionGroup
        id="theme_shadows"
        title="Global Elevation & Shadows"
        icon="layers"
        openKey={themeAccordion.openKey}
        onToggle={themeAccordion.toggle}
      >

        <div className="space-y-1">
          <label className="text-slate-700 dark:text-slate-300">Card Shadow</label>
          <select
            value={layout.cardShadow || '0 4px 6px rgba(0,0,0,0.4)'}
            onChange={(e) => handleLayoutChange('cardShadow', e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
          >
            <option value="none">None (Flat)</option>
            <option value="0 1px 3px rgba(0,0,0,0.3)">Small (sm)</option>
            <option value="0 4px 6px rgba(0,0,0,0.4)">Medium (md)</option>
            <option value="0 10px 15px rgba(0,0,0,0.5)">Large (lg)</option>
            <option value="0 20px 25px rgba(0,0,0,0.6)">Extra Large (xl)</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-slate-700 dark:text-slate-300">Button Shadow</label>
          <select
            value={layout.buttonShadow || '0 10px 15px rgba(16,185,129,0.3)'}
            onChange={(e) => handleLayoutChange('buttonShadow', e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
          >
            <option value="none">None (Flat)</option>
            <option value="0 2px 4px rgba(0,0,0,0.2)">Subtle (sm)</option>
            <option value="0 4px 6px rgba(0,0,0,0.4)">Standard (md)</option>
            <option value="0 10px 15px rgba(16,185,129,0.3)">Emerald Glow</option>
            <option value="0 10px 15px rgba(139,92,246,0.3)">Royal Violet Glow</option>
          </select>
        </div>
      </AccordionGroup>

      {/* 6. Product Gallery & Zoom Studio */}
      <AccordionGroup
        id="theme_gallery"
        title="Product Gallery & Zoom Studio"
        icon="zoom_in"
        openKey={themeAccordion.openKey}
        onToggle={themeAccordion.toggle}
      >
        <div className="flex items-center justify-end">
          <label className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 cursor-pointer">
            <input
              type="checkbox"
              checked={layout.galleryZoomEnabled ?? true}
              onChange={(e) => handleLayoutChange('galleryZoomEnabled', e.target.checked)}
              className="accent-emerald-500 rounded"
            />
            <span>Enable Zoom</span>
          </label>
        </div>

        <div className="space-y-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Magnification Lens Mode</label>
            <select
              value={layout.galleryZoomMode || 'hover-magnifier'}
              onChange={(e) => handleLayoutChange('galleryZoomMode', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
            >
              <option value="hover-magnifier">Hover Magnifier (2.2x Lens + Cursor Crosshair)</option>
              <option value="inner-zoom">Inner Smooth Transform Zoom (Scale on Hover)</option>
              <option value="modal-lightbox">High-Res Lightbox Modal (Click to Expand)</option>
              <option value="dual-mode">Dual Mode (Hover Magnifier + Lightbox Modal)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Zoom Ratio</label>
              <select
                value={layout.galleryZoomRatio || '2.2x'}
                onChange={(e) => handleLayoutChange('galleryZoomRatio', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
              >
                <option value="1.5x">1.5x (Subtle)</option>
                <option value="2.0x">2.0x (Standard)</option>
                <option value="2.2x">2.2x (Recommended)</option>
                <option value="2.8x">2.8x (Macro Craft Metallurgy)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Thumbnail Strip</label>
              <select
                value={layout.galleryLayout || 'bottom-carousel'}
                onChange={(e) => handleLayoutChange('galleryLayout', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none cursor-pointer focus:border-emerald-500"
              >
                <option value="bottom-carousel">Bottom Carousel with &larr; &rarr; Arrows</option>
                <option value="left-strip">Vertical Left Thumbnail Strip</option>
                <option value="grid">Multi-Photo Grid Gallery</option>
              </select>
            </div>
          </div>
        </div>
      </AccordionGroup>

      <AccordionGroup
        id="theme_motion_studio"
        title="Motion & Micro-Interactions"
        subtitle="10 tactile effects synced to published & future stores"
        icon="animation"
        openKey={themeAccordion.openKey}
        onToggle={themeAccordion.toggle}
      >
        <MotionStudioPanel storeId={storeSlug} />
      </AccordionGroup>
    </div>
  );
};
