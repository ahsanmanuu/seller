'use client';

import React, { useMemo, useState } from 'react';
import {
  buildBuilderThemesGalleryCatalog,
  buildGalleryThemePreviewBlueprint,
  GalleryThemeShowcaseEntry,
} from '@/lib/theme/themes-gallery';
import { findProStudioTheme } from '@/lib/theme/studio-themes';
import { normalizeStoreBlueprint } from '@/lib/schemas/blueprint-normalizer';
import { useBuilderStore } from '@/stores/builder-store';
import { useEditorStore } from '@/stores/editor-store';

export const ThemeStudioModal: React.FC = () => {
  const isOpen = useEditorStore((s) => s.isThemeStudioModalOpen);
  const closeModal = useEditorStore((s) => s.closeThemeStudioModal);
  const activePreset = useBuilderStore((s) => s.blueprint?.theme?.preset);
  const applyStudioTheme = useBuilderStore((s) => s.applyStudioTheme);

  const [applyMode, setApplyMode] = useState<'full' | 'style'>('full');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [tierFilter, setTierFilter] = useState<'all' | 'pro' | 'studio'>('all');
  const [filterMode, setFilterMode] = useState<'all' | 'light' | 'dark'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const allThemes = useMemo(() => buildBuilderThemesGalleryCatalog(), []);
  const proCount = useMemo(() => allThemes.filter((t) => t.tier === 'pro').length, [allThemes]);

  if (!isOpen) return null;

  const q = searchQuery.trim().toLowerCase();
  const filteredThemes = allThemes.filter((t) => {
    if (tierFilter !== 'all' && t.tier !== tierFilter) return false;
    if (filterMode !== 'all' && t.mode !== filterMode) return false;
    if (q) {
      const hay = `${t.shortName} ${t.name} ${t.sampleStore.name} ${t.sampleStore.vertical} ${t.sampleStore.city}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleApply = async (entry: GalleryThemeShowcaseEntry, modeOverride?: 'full' | 'style') => {
    const chosenMode = modeOverride || applyMode;
    setApplyingId(entry.id);
    try {
      const proMatch = findProStudioTheme(entry.id);
      if (proMatch) {
        await applyStudioTheme(entry.id, chosenMode);
      } else {
        const state = useBuilderStore.getState();
        const curBp = state.blueprint;
        const rebuilt = buildGalleryThemePreviewBlueprint(entry.id, curBp?.store?.name);
        if (chosenMode === 'full') {
          rebuilt.store = {
            ...rebuilt.store,
            ...curBp.store,
          };
          const storeName = rebuilt.store.name;
          const logoUrl = rebuilt.store.logoUrl || '';
          if (Array.isArray(rebuilt.pages)) {
            rebuilt.pages.forEach((p: any) => {
              (p?.sections || []).forEach((s: any) => {
                if (s.type === 'header' && s.props) {
                  s.props.logoText = storeName;
                  if (logoUrl) s.props.logoUrl = logoUrl;
                }
                if (s.type === 'footer' && s.props) {
                  s.props.brandName = storeName;
                  if (logoUrl) s.props.logoUrl = logoUrl;
                  if (rebuilt.store.contactEmail) s.props.contactEmail = rebuilt.store.contactEmail;
                  if (rebuilt.store.contactPhone) s.props.contactPhone = rebuilt.store.contactPhone;
                }
              });
            });
          }
          const normalizedGallery = normalizeStoreBlueprint(rebuilt);
          state.resetBlueprint(normalizedGallery);
        } else {
          state.updateTheme({
            preset: entry.id,
            mode: entry.mode,
            colors: rebuilt.theme.colors as any,
            typography: rebuilt.theme.typography,
            layout: rebuilt.theme.layout,
            anatomyDefaults: rebuilt.theme.anatomyDefaults,
            effects: rebuilt.theme.effects,
          });
        }
        try {
          const savedRaw = localStorage.getItem('sellerhub_current_store');
          if (savedRaw) {
            const parsed = JSON.parse(savedRaw);
            parsed.themeId = entry.id;
            parsed.primaryColor = entry.colors.primary;
            localStorage.setItem('sellerhub_current_store', JSON.stringify(parsed));
          }
        } catch {}
        await state.saveBlueprint();
      }
      closeModal();
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10000] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="5 Pro Storefront Themes Studio"
      onClick={closeModal}
    >
      <div
        className="w-full max-w-[calc(100vw-1rem)] sm:max-w-3xl lg:max-w-6xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        style={{ maxHeight: 'calc(100dvh - 1rem)', height: 'min(88vh, calc(100dvh - 1rem))' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header (compact across mobile/tablet/laptop so scroll stage gets maximum room) */}
        <div className="shrink-0 px-3.5 py-2.5 sm:px-5 sm:py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-2 bg-slate-50/90 dark:bg-slate-900/70">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="material-symbols-outlined text-emerald-500 text-lg sm:text-xl notranslate" translate="no">auto_awesome</span>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  Builder Themes Studio ({allThemes.length} Themes)
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shrink-0">
                  {proCount} Pro + {allThemes.length - proCount} Gallery
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                Select any of {allThemes.length} designed themes to style your Builder Canvas &amp; Published Storefront cleanly.
              </p>
            </div>
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close Themes Studio"
              className="w-8 h-8 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:bg-rose-500/20 hover:text-rose-500 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-base notranslate" translate="no">close</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap shrink-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Search filter */}
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search theme or niche..."
                className="w-36 sm:w-44 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-[11px] text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />
              {/* Tier filter */}
              <div className="flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-[11px] font-semibold">
                {([
                  { id: 'all', label: `All (${allThemes.length})` },
                  { id: 'pro', label: `Pro (${proCount})` },
                  { id: 'studio', label: `Gallery (${allThemes.length - proCount})` },
                ] as const).map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setTierFilter(tier.id)}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      tierFilter === tier.id
                        ? 'bg-white dark:bg-slate-950 text-indigo-600 dark:text-indigo-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
              {/* Light/Dark filter */}
              <div className="flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-[11px] font-semibold">
                {(['all', 'light', 'dark'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setFilterMode(m)}
                    className={`px-2 py-1 rounded-md capitalize cursor-pointer transition-colors ${
                      filterMode === m
                        ? 'bg-white dark:bg-slate-950 text-emerald-600 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Apply Mode Selector */}
            <div className="flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setApplyMode('full')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  applyMode === 'full'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
                title="Rebuilds all 12 connected pages cleanly with announcement, hero, slider, subsections, badges, cards & wishlist"
              >
                Full Theme + Pages
              </button>
              <button
                type="button"
                onClick={() => setApplyMode('style')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  applyMode === 'style'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
                title="Updates colors, fonts, animations & effects while keeping your existing layout"
              >
                Styles &amp; Effects Only
              </button>
            </div>
          </div>
        </div>

        {/* Separate Scroll Container wrapping CSS Grid so implicit rows never collapse/merge */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {filteredThemes.length === 0 ? (
            <div className="col-span-full py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No themes match your current filter. Try clearing search or mode filters.
            </div>
          ) : filteredThemes.map((t) => {
            const isActive = activePreset === t.id;
            const isApplying = applyingId === t.id;
            const s = t.sampleStore;
            return (
              <div
                key={t.id}
                data-theme-card-id={t.id}
                className={`group rounded-2xl border overflow-hidden flex flex-col transition-all duration-300 ${
                  isActive
                    ? 'border-emerald-500 ring-2 ring-emerald-500/30 shadow-lg'
                    : 'border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 hover:shadow-xl'
                } bg-white dark:bg-slate-900/80`}
              >
                {/* Live Miniature Animated Storefront Wireframe Preview */}
                <div
                  className="relative p-3 border-b overflow-hidden select-none"
                  style={{
                    backgroundColor: t.colors.background,
                    borderColor: t.colors.border,
                    color: t.colors.text,
                  }}
                >
                  {/* Simulated Announcement Bar */}
                  <div
                    className="rounded px-2 py-1 text-[9px] font-bold flex items-center justify-between mb-2"
                    style={{
                      backgroundColor: t.colors.primary,
                      color: t.mode === 'dark' ? '#090D16' : '#FFFFFF',
                    }}
                  >
                    <span className="truncate">✦ {s.badgeTag} · {s.promoCode}</span>
                    <span className="uppercase tracking-wider opacity-85">{t.mode}</span>
                  </div>

                  {/* Simulated Sticky Header */}
                  <div
                    className="rounded-lg px-2.5 py-1.5 border flex items-center justify-between mb-2.5"
                    style={{
                      backgroundColor: t.colors.surface,
                      borderColor: t.colors.border,
                    }}
                  >
                    <span
                      className="text-[11px] font-bold truncate"
                      style={{ fontFamily: t.typography.fontHeading, color: t.colors.headingColor }}
                    >
                      {s.name}
                    </span>
                    <div className="flex items-center gap-1.5 text-[9px] opacity-80">
                      <span>Shop</span>
                      <span>Wishlist</span>
                      <span>Login</span>
                    </div>
                  </div>

                  {/* Simulated Hero + Slider Strip */}
                  <div className="relative h-28 rounded-xl overflow-hidden border mb-2.5" style={{ borderColor: t.colors.border }}>
                    <img
                      src={s.heroImage}
                      alt={t.shortName}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-2.5 flex flex-col justify-end">
                      <span
                        className="inline-block w-fit px-1.5 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-wider mb-1"
                        style={{ backgroundColor: t.colors.primary, color: t.mode === 'dark' ? '#090D16' : '#FFFFFF' }}
                      >
                        {s.tagLabels[0]}
                      </span>
                      <div
                        className="text-xs font-bold text-white leading-tight truncate"
                        style={{ fontFamily: t.typography.fontHeading }}
                      >
                        {s.vertical}
                      </div>
                    </div>
                  </div>

                  {/* Simulated Bento Subsections + Product Cards */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {s.tagLabels.map((lbl, i) => (
                      <div
                        key={lbl}
                        className="rounded-lg p-1.5 border transition-transform duration-300 group-hover:-translate-y-0.5"
                        style={{
                          backgroundColor: t.colors.surface,
                          borderColor: t.colors.border,
                          borderRadius: '10px',
                        }}
                      >
                        <div
                          className="h-1.5 w-8 rounded-full mb-1"
                          style={{ backgroundColor: i === 0 ? t.colors.primary : i === 1 ? t.colors.secondary : t.colors.accent }}
                        />
                        <div className="text-[8px] font-semibold truncate" style={{ color: t.colors.headingColor }}>
                          {lbl}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Details & Actions */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {t.shortName}
                      </h3>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase ${t.tier === 'pro' ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                          {t.tier === 'pro' ? 'Pro' : 'Studio'}
                        </span>
                        {isActive && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                            Active
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                      {s.tagline}
                    </p>

                    {/* Color Swatches & Effect Badges */}
                    <div className="flex items-center justify-between pt-1 gap-2">
                      <div className="flex items-center gap-1" title="Theme Color Tokens">
                        {[t.colors.background, t.colors.surface, t.colors.primary, t.colors.secondary, t.colors.accent].map((c, idx) => (
                          <span
                            key={idx}
                            className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 truncate">
                        {s.effectsLabel}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isApplying}
                      onClick={() => handleApply(t)}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {isApplying ? 'Applying...' : applyMode === 'full' ? 'Use Full Theme' : 'Apply Style'}
                    </button>
                    <button
                      type="button"
                      disabled={isApplying}
                      onClick={() => handleApply(t, applyMode === 'full' ? 'style' : 'full')}
                      className="py-2 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-slate-700 dark:text-slate-300 text-[11px] font-semibold cursor-pointer transition-colors"
                      title={applyMode === 'full' ? 'Apply only colors, fonts & effects' : 'Rebuild all 12 connected pages with this theme'}
                    >
                      {applyMode === 'full' ? 'Style Only' : 'Full'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
};
