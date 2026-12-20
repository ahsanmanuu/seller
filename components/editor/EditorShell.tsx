'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { TopToolbar } from './TopToolbar';
import { LeftSidebar } from './LeftSidebar';
import { CanvasStage } from './CanvasStage';
import { RightSidePanel } from './RightSidePanel';
import { AddSectionModal } from './AddSectionModal';
import { AddPageModal } from './AddPageModal';
import { IconGalleryModal } from './IconGalleryModal';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal';
import { ThemeStudioModal } from './ThemeStudioModal';
import { BuyerAuthModal } from './BuyerAuthModal';
import { EditorToast, ToastMessage } from './EditorToast';
import { DataContextProvider } from '@/components/preview/DataContext';
import { useBuilderStore } from '@/stores/builder-store';
import { useEditorStore } from '@/stores/editor-store';
import { usePlatformTheme } from '@/components/theme/PlatformThemeProvider';
import { isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { normalizePublishedStoreHref } from '@/lib/branding/store-url';
import { useSupabaseRealtimeSync } from '@/hooks/useSupabaseRealtimeSync';
import { THEME_PRESETS_CATALOG, buildModeSwitchedColors } from '@/lib/theme/presets';
import { findProStudioTheme } from '@/lib/theme/studio-themes';
import { buildGalleryThemePreviewBlueprint, getGalleryThemeEntry } from '@/lib/theme/themes-gallery';
import { normalizeStoreBlueprint } from '@/lib/schemas/blueprint-normalizer';
import {
  buildBrandMonogramSvg,
  formatBrowserTabTitle,
  isGenericFaviconPlaceholder,
  isSampleArtisanLogoPlaceholder,
  resolveStoreFaviconMimeType,
} from '@/lib/branding/store-branding';

export const EditorShell: React.FC = () => {
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isStoreReady, setIsStoreReady] = useState(false);
  const { themeMode } = usePlatformTheme();
  const activeStoreSlug = useBuilderStore((s) => s.blueprint?.store?.slug || s.activeTenantSlug || 'artisancrafts');
  const mobileActivePane = useEditorStore((s) => s.mobileActivePane);
  const setMobileActivePane = useEditorStore((s) => s.setMobileActivePane);
  const selectedComponentId = useEditorStore((s) => s.selectedComponentId);

  useSupabaseRealtimeSync({
    storeId: activeStoreSlug,
    enabled: isStoreReady,
    onBlueprintChange: () => {
      const state = useBuilderStore.getState();
      if (!state.hydrating && !state.dirty && state.saveState !== 'saving') {
        state.loadSavedBlueprint(activeStoreSlug);
      }
    },
  });

  // Synchronize store context & dashboard theme settings on mount
  useEffect(() => {
    let cancelled = false;
    const initStoreAndTheme = async () => {
      useBuilderStore.getState().setHydrating(true);
      let resolvedSlugForFinish = 'artisancrafts';
      try {
        let targetStoreId = '';
        const urlStoreParam =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('store') ||
              new URLSearchParams(window.location.search).get('storeId')
            : null;
        const explicitParam = urlStoreParam?.trim() || '';

        let storeObj: any = null;
        if (explicitParam) {
          targetStoreId = explicitParam;
        }

        // Always consult server context FIRST for canonical slug & authenticated seller cookie
        // so stale localStorage from another store session can never hijack an unqualified /builder launch.
        try {
          const ctxEndpoint = targetStoreId && targetStoreId !== 'store_artisan_01'
            ? `/api/seller/${encodeURIComponent(targetStoreId)}/context`
            : '/api/seller/context';
          const ctxRes = await fetch(ctxEndpoint, { cache: 'no-store' });
          if (ctxRes.ok) {
            const ctxJson = await ctxRes.json();
            if (ctxJson?.store) {
              const ctxStore = ctxJson.store;
              const isExplicitMatch =
                explicitParam &&
                (isTenantMatch(ctxStore.slug || ctxStore.id, explicitParam) || ctxStore.id === explicitParam);
              if (isExplicitMatch || (!explicitParam && ctxJson.authenticated)) {
                storeObj = ctxStore;
                targetStoreId = ctxStore.slug || ctxStore.id || targetStoreId;
              }
            }
          }
        } catch {}

        // Only consult localStorage fallback if neither URL ?store= nor signed seller session cookie resolved a store
        if (!targetStoreId) {
          try {
            const stored = localStorage.getItem('sellerhub_current_store');
            if (stored) {
              const parsedStored = JSON.parse(stored);
              if (parsedStored?.slug || parsedStored?.id) {
                storeObj = parsedStored;
                targetStoreId = parsedStored.slug || parsedStored.id;
                try {
                  const res = await fetch(`/api/seller/${encodeURIComponent(targetStoreId)}/context`, { cache: 'no-store' });
                  if (res.ok) {
                    const ctxJson = await res.json();
                    if (ctxJson?.store) {
                      storeObj = { ...parsedStored, ...ctxJson.store };
                      targetStoreId = ctxJson.store.slug || ctxJson.store.id || targetStoreId;
                    }
                  }
                } catch {}
              }
            }
          } catch {}
        }

        if (!targetStoreId) {
          targetStoreId = 'artisancrafts';
        }

        const normalizedTarget = normalizeTenantStoreId(targetStoreId, 'artisancrafts');
        resolvedSlugForFinish = normalizedTarget;
        if (cancelled) return;

        useBuilderStore.getState().setHydrating(true, normalizedTarget);
        const loadedOk = await useBuilderStore.getState().loadSavedBlueprint(normalizedTarget);
        if (cancelled) return;

        let curState = useBuilderStore.getState();

        // Ensure a newly registered seller without a saved blueprint yet gets an isolated blueprint
        // bound to their exact store slug & metadata instead of inheriting 'artisancrafts'
        const loadedSlugMatchesTarget =
          isTenantMatch(curState.blueprint?.store?.slug, normalizedTarget) ||
          (storeObj?.id && isTenantMatch(storeObj.id, normalizedTarget) && isTenantMatch(curState.blueprint?.store?.slug, storeObj.slug));

        if (!loadedOk || !loadedSlugMatchesTarget) {
          const seededBp = JSON.parse(JSON.stringify(curState.blueprint));
          const canonicalName =
            storeObj?.name || (normalizedTarget !== 'artisancrafts' ? normalizedTarget : seededBp.store.name);
          const canonicalSlug = storeObj?.slug ? normalizeTenantStoreId(storeObj.slug, normalizedTarget) : normalizedTarget;
          const cleanSeedLogo =
            storeObj?.logoUrl && !isSampleArtisanLogoPlaceholder(storeObj.logoUrl, canonicalSlug)
              ? storeObj.logoUrl
              : canonicalSlug !== 'artisancrafts'
                ? ''
                : seededBp.store.logoUrl;
          const cleanSeedFav =
            storeObj?.faviconUrl && !isGenericFaviconPlaceholder(storeObj.faviconUrl)
              ? storeObj.faviconUrl
              : cleanSeedLogo || (canonicalSlug !== 'artisancrafts' ? '' : seededBp.store.faviconUrl);

          seededBp.store = {
            ...seededBp.store,
            id: storeObj?.id || canonicalSlug,
            slug: canonicalSlug,
            name: canonicalName,
            category: storeObj?.category || seededBp.store.category,
            contactEmail: storeObj?.email || seededBp.store.contactEmail,
            contactPhone: storeObj?.phone || seededBp.store.contactPhone,
            logoUrl: cleanSeedLogo,
            faviconUrl: cleanSeedFav,
          };
          if (canonicalSlug !== 'artisancrafts' && Array.isArray(seededBp.pages)) {
            seededBp.pages.forEach((p: any) => {
              p.title = formatBrowserTabTitle({
                pageTitle: p.title,
                seoTitle: p.seo?.title,
                storeName: canonicalName,
                storeSlug: canonicalSlug,
                pageName: p.name,
                pagePath: p.path,
                category: seededBp.store.category,
              });
              if (p.seo) {
                p.seo.title = p.title;
              }
              if (!Array.isArray(p?.sections)) return;
              p.sections.forEach((s: any) => {
                if (s.type === 'header' && s.props) {
                  if (!s.props.logoText || /ArtisanCrafts/i.test(String(s.props.logoText))) {
                    s.props.logoText = canonicalName;
                  }
                  if (cleanSeedLogo && !s.props.logoUrl) {
                    s.props.logoUrl = cleanSeedLogo;
                  } else if (!cleanSeedLogo && /\/assets\/logo\.svg/i.test(String(s.props.logoUrl || ''))) {
                    s.props.logoUrl = '';
                  }
                }
                if (s.type === 'footer' && s.props) {
                  if (!s.props.brandName || /ArtisanCrafts/i.test(String(s.props.brandName))) {
                    s.props.brandName = canonicalName;
                  }
                  if (cleanSeedLogo && !s.props.logoUrl) {
                    s.props.logoUrl = cleanSeedLogo;
                  }
                }
              });
            });
          }
          useBuilderStore.getState().resetBlueprint(seededBp);
          curState = useBuilderStore.getState();
        }

        const finalCanonicalSlug = normalizeTenantStoreId(
          storeObj?.slug || curState.blueprint?.store?.slug || normalizedTarget,
          'artisancrafts'
        );
        resolvedSlugForFinish = finalCanonicalSlug;

        // Hydrate store logoUrl / faviconUrl from /api/seller/context if blueprint lacks them
        const resolvedServerLogo =
          storeObj?.logoUrl && !isSampleArtisanLogoPlaceholder(storeObj.logoUrl, finalCanonicalSlug)
            ? storeObj.logoUrl
            : '';
        const resolvedServerFav =
          storeObj?.faviconUrl && !isGenericFaviconPlaceholder(storeObj.faviconUrl)
            ? storeObj.faviconUrl
            : resolvedServerLogo;

        // Guarantee loaded blueprint store.slug + activeTenantSlug + brand assets stay aligned
        const bpLogoMissing = !curState.blueprint?.store?.logoUrl || isSampleArtisanLogoPlaceholder(curState.blueprint.store.logoUrl, finalCanonicalSlug);
        const bpFavMissing = isGenericFaviconPlaceholder(curState.blueprint?.store?.faviconUrl);
        if (
          curState.blueprint?.store?.slug !== finalCanonicalSlug ||
          (resolvedServerLogo && bpLogoMissing) ||
          (resolvedServerFav && bpFavMissing)
        ) {
          const patchedBp = {
            ...curState.blueprint,
            store: {
              ...curState.blueprint.store,
              id: storeObj?.id || (curState.blueprint.store as any).id || finalCanonicalSlug,
              slug: finalCanonicalSlug,
              name: curState.blueprint.store?.name && curState.blueprint.store.name !== 'artisancrafts'
                ? curState.blueprint.store.name
                : (storeObj?.name || finalCanonicalSlug),
              ...(resolvedServerLogo && bpLogoMissing ? { logoUrl: resolvedServerLogo } : {}),
              ...(resolvedServerFav && bpFavMissing ? { faviconUrl: resolvedServerFav } : {}),
            },
          };
          useBuilderStore.setState({
            blueprint: patchedBp as any,
            activeTenantSlug: finalCanonicalSlug,
          });
          curState = useBuilderStore.getState();
        }

        // Keep URL ?store= pinned cleanly so refreshes & sharing preserve exact tenant identity
        try {
          if (typeof window !== 'undefined') {
            const curParams = new URLSearchParams(window.location.search);
            const curStoreQ = curParams.get('store') || curParams.get('storeId');
            if (curStoreQ !== finalCanonicalSlug) {
              curParams.delete('storeId');
              curParams.set('store', finalCanonicalSlug);
              const nextUrl = `${window.location.pathname}?${curParams.toString()}${window.location.hash || ''}`;
              window.history.replaceState({}, '', nextUrl);
            }
          }
        } catch {}

        // Keep sellerhub_current_store synced cleanly to THIS active tenant
        try {
          const nextStoreObj = {
            ...(storeObj || {}),
            id: storeObj?.id || (curState.blueprint.store as any).id || finalCanonicalSlug,
            slug: finalCanonicalSlug,
            name: curState.blueprint.store.name || storeObj?.name || finalCanonicalSlug,
            themeId: curState.blueprint.theme?.preset || storeObj?.themeId,
            primaryColor: curState.blueprint.theme?.colors?.primary || storeObj?.primaryColor,
            localStoreUrl: storeObj?.localStoreUrl || `/published/${finalCanonicalSlug}/index.html`,
            publishedUrl: normalizePublishedStoreHref(storeObj?.publishedUrl, finalCanonicalSlug),
          };
          localStorage.setItem('sellerhub_active_store_id', nextStoreObj.id);
          localStorage.setItem('sellerhub_current_store', JSON.stringify(nextStoreObj));
        } catch {}

        // Only apply dashboard onboarding theme defaults if blueprint has no saved custom version yet
        if (loadedOk && curState.blueprint?.theme) {
          // Already synced above
        } else if ((storeObj?.themeId || storeObj?.primaryColor) && curState.savedVersion <= 1) {
          const themeId = storeObj.themeId;
          const primaryColor = storeObj.primaryColor;

          const matchedPreset = THEME_PRESETS_CATALOG.find((p: any) => p.id === themeId);

          if (matchedPreset) {
            useBuilderStore.getState().updateTheme({
              preset: matchedPreset.id,
              mode: matchedPreset.mode,
              colors: {
                ...matchedPreset.colors,
                ...(primaryColor ? { primary: primaryColor } : {}),
              },
              typography: matchedPreset.typography,
            });
          } else if (primaryColor) {
            useBuilderStore.getState().updateTheme({
              colors: {
                ...useBuilderStore.getState().blueprint.theme.colors,
                primary: primaryColor,
              },
            });
          }
        }

        // One-click theme transfer from /themes gallery (?applyTheme=...)
        const applyThemeParam =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('applyTheme')?.trim()
            : null;
        if (applyThemeParam && !cancelled) {
          const alreadyMatchingPreset =
            loadedOk &&
            isTenantMatch(useBuilderStore.getState().blueprint?.theme?.preset, applyThemeParam) &&
            (useBuilderStore.getState().blueprint?.pages?.length || 0) > 0;
          const proTheme = findProStudioTheme(applyThemeParam);
          const galleryTheme = !proTheme ? getGalleryThemeEntry(applyThemeParam) : undefined;
          if (!alreadyMatchingPreset) {
            if (proTheme) {
              await useBuilderStore.getState().applyStudioTheme(proTheme.id, 'full');
            } else if (galleryTheme) {
              const curBp = useBuilderStore.getState().blueprint;
              const rebuilt = buildGalleryThemePreviewBlueprint(galleryTheme.id, curBp?.store?.name);
              rebuilt.store = { ...rebuilt.store, ...curBp.store };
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
              useBuilderStore.getState().resetBlueprint(normalizedGallery);
              await useBuilderStore.getState().saveBlueprint();
            } else {
              const preset = THEME_PRESETS_CATALOG.find((p) => p.id === applyThemeParam);
              if (preset) {
                const curColors = useBuilderStore.getState().blueprint.theme.colors;
                const curTypo = useBuilderStore.getState().blueprint.theme.typography;
                const modeNorm = buildModeSwitchedColors(curColors as any, preset.mode);
                useBuilderStore.getState().updateTheme({
                  preset: preset.id,
                  mode: preset.mode,
                  colors: { ...modeNorm, ...preset.colors } as any,
                  typography: { ...curTypo, ...preset.typography },
                });
                await useBuilderStore.getState().saveBlueprint();
              }
            }
          }
          try {
            const savedRaw = localStorage.getItem('sellerhub_current_store');
            if (savedRaw) {
              const parsed = JSON.parse(savedRaw);
              parsed.themeId = applyThemeParam;
              localStorage.setItem('sellerhub_current_store', JSON.stringify(parsed));
            }
            localStorage.removeItem('sellerhub_selected_theme_intent');
            const cleanParams = new URLSearchParams(window.location.search);
            cleanParams.delete('applyTheme');
            const nextUrl = `${window.location.pathname}${cleanParams.toString() ? `?${cleanParams.toString()}` : ''}${window.location.hash || ''}`;
            window.history.replaceState({}, '', nextUrl);
          } catch {}
        }
      } catch (e) {
        console.warn('[EditorShell] Theme/Store sync notice:', e);
      } finally {
        if (!cancelled) {
          useBuilderStore.getState().setHydrating(false, resolvedSlugForFinish);
          setIsStoreReady(true);
        }
      }
    };

    initStoreAndTheme();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync Builder browser tab title and icon dynamically to the active store being edited
  const builderStoreName = useBuilderStore((s) => s.blueprint?.store?.name);
  const builderStoreLogo = useBuilderStore((s) => s.blueprint?.store?.logoUrl);
  const builderStoreFavicon = useBuilderStore((s) => s.blueprint?.store?.faviconUrl);
  const builderThemePrimary = useBuilderStore((s) => s.blueprint?.theme?.colors?.primary);
  const builderThemeBg = useBuilderStore((s) => s.blueprint?.theme?.colors?.background);

  useEffect(() => {
    if (!isStoreReady || typeof document === 'undefined') return;
    const displayName = String(builderStoreName || activeStoreSlug || 'Builder').trim();
    document.title = `${displayName} — Store Builder`;

    const explicitIcon = !isGenericFaviconPlaceholder(builderStoreFavicon)
      ? String(builderStoreFavicon)
      : builderStoreLogo && !isSampleArtisanLogoPlaceholder(builderStoreLogo, activeStoreSlug)
        ? String(builderStoreLogo)
        : '';

    const href = explicitIcon
      ? explicitIcon
      : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
          buildBrandMonogramSvg({
            storeName: displayName,
            storeSlug: activeStoreSlug,
            primaryColor: builderThemePrimary,
            backgroundColor: builderThemeBg,
          })
        )}`;
    const mime = explicitIcon ? resolveStoreFaviconMimeType(explicitIcon) : 'image/svg+xml';

    document.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]').forEach((el) => el.remove());
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = mime;
    link.href = href;
    document.head.appendChild(link);
  }, [isStoreReady, builderStoreName, builderStoreLogo, builderStoreFavicon, builderThemePrimary, builderThemeBg, activeStoreSlug]);

  const addToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          (activeEl as HTMLElement).isContentEditable);

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;

      // Save Draft: Ctrl+S / Cmd+S
      if (cmdOrCtrl && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const res = await useBuilderStore.getState().saveBlueprint();
        if (res.success) {
          addToast('success', `Draft saved (v${res.version || 1})`);
        } else {
          addToast('error', res.error || 'Failed to save blueprint');
        }
        return;
      }

      // Escape: Deselect component or close shortcuts modal
      if (e.key === 'Escape') {
        if (isShortcutsOpen) {
          setIsShortcutsOpen(false);
          return;
        }
        useBuilderStore.getState().selectComponent(null);
        return;
      }

      // Non-input hotkeys below (never hijack typing inside form inputs/textareas)
      if (isInput) return;

      // Undo: Ctrl+Z / Cmd+Z (without shift)
      if (cmdOrCtrl && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        const { undoHistory } = useEditorStore.getState();
        if ((undoHistory || []).length > 0) {
          useBuilderStore.getState().undo();
          addToast('info', 'Undo applied');
        }
        return;
      }

      // Redo: Ctrl+Y / Ctrl+Shift+Z / Cmd+Shift+Z
      if (
        (cmdOrCtrl && e.key.toLowerCase() === 'y') ||
        (cmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        const { redoHistory } = useEditorStore.getState();
        if ((redoHistory || []).length > 0) {
          useBuilderStore.getState().redo();
          addToast('info', 'Redo applied');
        }
        return;
      }

      // Toggle shortcuts guide with '?'
      if (e.key === '?') {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
        return;
      }

      // Delete / Backspace: Delete selected component
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const selectedId = useEditorStore.getState().selectedComponentId;
        const currentPageId = useBuilderStore.getState().currentPageId;
        if (selectedId) {
          const comp = useBuilderStore.getState().findComponent(selectedId, currentPageId);
          if (comp?.locked) {
            addToast('error', `Cannot delete locked component: ${comp.name || comp.type}`);
            return;
          }
          useBuilderStore.getState().removeComponent(currentPageId, selectedId);
          useEditorStore.getState().setSelectedComponentId(null);
          addToast('info', 'Component deleted');
          e.preventDefault();
        }
        return;
      }

      // Switch Responsive Viewports: '1' -> Desktop, '2' -> Tablet, '3' -> Mobile
      if (e.key === '1') {
        useEditorStore.getState().setResponsiveMode('desktop');
        addToast('info', 'Viewport: Desktop (1280px)');
      } else if (e.key === '2') {
        useEditorStore.getState().setResponsiveMode('tablet');
        addToast('info', 'Viewport: Tablet (768px)');
      } else if (e.key === '3') {
        useEditorStore.getState().setResponsiveMode('mobile');
        addToast('info', 'Viewport: Mobile (390px)');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [addToast, isShortcutsOpen]);

  // Read product ID from URL for builder canvas product-detail rendering
  const urlProductId =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('productId') ||
        new URLSearchParams(window.location.search).get('id') ||
        null
      : null;

  return (
    <DataContextProvider initialStoreProductId={urlProductId}>
      <div className="flex flex-col h-[100dvh] w-full max-w-full overflow-hidden bg-slate-100 dark:bg-[#111827] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-150">
        {/* Top Toolbar */}
        <TopToolbar onOpenShortcuts={() => setIsShortcutsOpen(true)} />

        {/* Mobile Workspace Switcher (< lg viewports) */}
        <div
          className="lg:hidden shrink-0 flex items-center gap-1 px-2 py-1.5 bg-slate-100 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800"
          role="tablist"
          aria-label="Mobile Builder Workspace Panes"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileActivePane === 'tree'}
            onClick={() => {
              useEditorStore.getState().setLeftSidebarCollapsed(false);
              setMobileActivePane('tree');
            }}
            className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mobileActivePane === 'tree'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs border border-slate-200 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">account_tree</span>
            <span>Structure</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileActivePane === 'canvas'}
            onClick={() => setMobileActivePane('canvas')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mobileActivePane === 'canvas'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs border border-slate-200 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">web</span>
            <span>Canvas</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileActivePane === 'inspector'}
            onClick={() => {
              useEditorStore.getState().setRightSidePanelCollapsed(false);
              setMobileActivePane('inspector');
            }}
            className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mobileActivePane === 'inspector'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs border border-slate-200 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">tune</span>
            <span>Inspector</span>
            {selectedComponentId && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
            )}
          </button>
        </div>

        {/* Tri-Panel Workspace Area */}
        <div className="flex-1 flex overflow-hidden min-h-0">
          {/* Left Sidebar (Tree / Add Section / Shortcuts) */}
          <div className={`${mobileActivePane === 'tree' ? 'flex w-full' : 'hidden'} lg:flex lg:w-auto h-full shrink-0 min-h-0 [&>aside]:max-lg:!w-full [&>aside]:max-lg:!max-w-full [&>aside]:max-lg:!relative [&>aside]:max-lg:!top-0`}>
            <LeftSidebar />
          </div>

          {/* Center Canvas (Live Interactive Stage) */}
          <div className={`${mobileActivePane === 'canvas' ? 'flex w-full flex-1' : 'hidden'} lg:flex lg:flex-1 h-full min-w-0 min-h-0`}>
            <CanvasStage />
          </div>

          {/* Right Side Panel (5-Tab Dynamic Inspector) */}
          <div className={`${mobileActivePane === 'inspector' ? 'flex w-full' : 'hidden'} lg:flex lg:w-auto h-full shrink-0 min-h-0 [&>aside]:max-lg:!w-full [&>aside]:max-lg:!max-w-full [&>aside]:max-lg:!relative [&>aside]:max-lg:!top-0`}>
            <RightSidePanel />
          </div>
        </div>

        {/* Modals & Overlays */}
        <AddSectionModal />
        <AddPageModal />
        <ThemeStudioModal />
        <IconGalleryModal />
        <BuyerAuthModal />
        <KeyboardShortcutsModal
          isOpen={isShortcutsOpen}
          onClose={() => setIsShortcutsOpen(false)}
        />
        <EditorToast toasts={toasts} onDismiss={dismissToast} />
      </div>
    </DataContextProvider>
  );
};
