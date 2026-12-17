'use client';

import React from 'react';
import Link from 'next/link';
import { Keyboard, MoreHorizontal, ChevronDown } from 'lucide-react';
import { useBuilderStore } from '@/stores/builder-store';
import { useEditorStore } from '@/stores/editor-store';
import { usePlatformTheme } from '@/components/theme/PlatformThemeProvider';
import { isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { normalizePublishedStoreHref, resolvePublishedStoreUrl } from '@/lib/branding/store-url';
import { THEME_PRESETS_CATALOG, buildModeSwitchedColors } from '@/lib/theme/presets';

interface TopToolbarProps {
  onOpenShortcuts?: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({ onOpenShortcuts }) => {
  const storeBuilder = useBuilderStore();
  const storeEditor = useEditorStore();
  const isSSR = typeof window === 'undefined';
  const builderState = isSSR ? useBuilderStore.getState() : storeBuilder;
  const editorState = isSSR ? useEditorStore.getState() : storeEditor;
  const { themeMode, toggleTheme } = usePlatformTheme();

  const [isPublishing, setIsPublishing] = React.useState(false);
  const [publishedUrl, setPublishedUrl] = React.useState<string | null>(null);
  const [publishedStoreMeta, setPublishedStoreMeta] = React.useState<{ slug: string; name: string; localStoreUrl: string } | null>(null);
  const [isPublishModalOpen, setIsPublishModalOpen] = React.useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = React.useState(false);
  const [isPanelsMenuOpen, setIsPanelsMenuOpen] = React.useState(false);
  const [hasSaved, setHasSaved] = React.useState(false);
  const moreMenuRef = React.useRef<HTMLDivElement>(null);
  const panelsMenuRef = React.useRef<HTMLDivElement>(null);

  const {
    blueprint,
    currentPageId,
    setCurrentPageId,
    dirty,
    saveState,
    undo,
    redo,
  } = builderState;

  const {
    undoHistory,
    redoHistory,
    isLeftSidebarCollapsed,
    toggleLeftSidebar,
    isRightSidePanelCollapsed,
    toggleRightSidePanel,
    isOverlayMode,
    toggleOverlayMode,
  } = editorState;
  const canUndo = (undoHistory || []).length > 0;
  const canRedo = (redoHistory || []).length > 0;

  const hydrating = (builderState as any).hydrating as boolean | undefined;
  const activeTenantSlug = (builderState as any).activeTenantSlug as string | null | undefined;
  const [hasMounted, setHasMounted] = React.useState(false);

  React.useEffect(() => {
    setHasMounted(true);
  }, []);

  const [activePreviewSlug, setActivePreviewSlug] = React.useState<string>(() =>
    normalizeTenantStoreId(activeTenantSlug || blueprint?.store?.slug, 'artisancrafts')
  );

  React.useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const param = q.get('store') || q.get('storeId');
    const bpSlug = blueprint?.store?.slug;

    if (param && param.trim()) {
      const paramSlug = normalizeTenantStoreId(param);
      if (activeTenantSlug && isTenantMatch(activeTenantSlug, paramSlug)) {
        setActivePreviewSlug(normalizeTenantStoreId(activeTenantSlug));
      } else if (!hydrating && bpSlug && isTenantMatch(bpSlug, paramSlug)) {
        setActivePreviewSlug(normalizeTenantStoreId(bpSlug));
      } else {
        setActivePreviewSlug(paramSlug);
      }
      return;
    }
    if (activeTenantSlug) {
      setActivePreviewSlug(normalizeTenantStoreId(activeTenantSlug));
      return;
    }
    if (!hydrating && bpSlug) {
      setActivePreviewSlug(normalizeTenantStoreId(bpSlug));
      return;
    }
    try {
      const raw = localStorage.getItem('sellerhub_current_store');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.slug || parsed?.id) {
          setActivePreviewSlug(normalizeTenantStoreId(parsed.slug || parsed.id));
          return;
        }
      }
    } catch {}
    setActivePreviewSlug(normalizeTenantStoreId(bpSlug, 'artisancrafts'));
  }, [blueprint?.store?.slug, activeTenantSlug, hydrating]);

  const canonicalSlug = React.useMemo(() => {
    // Keep SSR and initial client hydration deterministic; resolve window.location.search strictly after mount
    // so React never retains a stale SSR `href="/preview/draft?store=artisancrafts"` on hydration mismatch.
    if (hasMounted && typeof window !== 'undefined') {
      const urlParam =
        new URLSearchParams(window.location.search).get('store') ||
        new URLSearchParams(window.location.search).get('storeId');
      if (urlParam && urlParam.trim()) {
        const normParam = normalizeTenantStoreId(urlParam);
        if (activeTenantSlug && isTenantMatch(activeTenantSlug, normParam)) {
          return normalizeTenantStoreId(activeTenantSlug);
        }
        if (!hydrating && blueprint?.store?.slug && isTenantMatch(blueprint.store.slug, normParam)) {
          return normalizeTenantStoreId(blueprint.store.slug);
        }
        return normParam;
      }
    }
    return normalizeTenantStoreId(
      hydrating ? (activeTenantSlug || activePreviewSlug) : (activeTenantSlug || blueprint?.store?.slug || activePreviewSlug),
      'artisancrafts'
    );
  }, [hasMounted, hydrating, activeTenantSlug, activePreviewSlug, blueprint?.store?.slug]);

  // Clear any previously published store URL immediately when switching active stores
  React.useEffect(() => {
    setPublishedUrl(null);
    setPublishedStoreMeta(null);
    setHasSaved(false);
    setIsPublishModalOpen(false);
  }, [canonicalSlug]);

  const previewHref = hasMounted
    ? `/preview/draft?store=${encodeURIComponent(canonicalSlug)}`
    : '/preview/draft';

  const syncWorkingDraftForPreview = React.useCallback((ev?: React.MouseEvent<HTMLAnchorElement>) => {
    if (typeof window === 'undefined') return;
    const latestState = useBuilderStore.getState();
    const q = new URLSearchParams(window.location.search);
    const urlParam = q.get('store') || q.get('storeId');
    const urlSlug = urlParam && urlParam.trim() ? normalizeTenantStoreId(urlParam) : '';
    const stateSlug = latestState.activeTenantSlug
      ? normalizeTenantStoreId(latestState.activeTenantSlug)
      : latestState.blueprint?.store?.slug
        ? normalizeTenantStoreId(latestState.blueprint.store.slug)
        : '';
    const slug =
      urlSlug && (!stateSlug || isTenantMatch(stateSlug, urlSlug) || urlSlug !== 'artisancrafts')
        ? (stateSlug && isTenantMatch(stateSlug, urlSlug) ? stateSlug : urlSlug)
        : normalizeTenantStoreId(stateSlug || canonicalSlug, 'artisancrafts');

    if (ev?.currentTarget) {
      ev.currentTarget.href = `/preview/draft?store=${encodeURIComponent(slug)}`;
    }

    const rawBp = latestState.blueprint || blueprint;
    const activeBp =
      rawBp?.store?.slug !== slug
        ? { ...rawBp, store: { ...rawBp.store, id: rawBp.store?.id || slug, slug } }
        : rawBp;
    const activePageId = latestState.currentPageId || currentPageId;
    const workingPayload = JSON.stringify({
      storeId: slug,
      blueprint: activeBp,
      currentPageId: activePageId,
      version: latestState.savedVersion,
      timestamp: Date.now(),
    });
    const savedPayload = JSON.stringify({
      storeId: slug,
      blueprint: activeBp,
      selectedPageId: activePageId,
      version: latestState.savedVersion,
      lastEditedAt: new Date().toISOString(),
      dataSourceMode: latestState.dataSourceMode,
    });
    try {
      localStorage.setItem(`sovereign_draft_working_blueprint_${slug}`, workingPayload);
    } catch {}
    try {
      localStorage.setItem(`sovereign_store_blueprint_${slug}`, savedPayload);
    } catch {}
    try {
      if ('BroadcastChannel' in window) {
        const ch = new BroadcastChannel('sovereign_builder_sync');
        ch.postMessage({ type: 'DRAFT_UPDATED', storeId: slug, blueprint: activeBp, currentPageId: activePageId, version: latestState.savedVersion });
        ch.close();
      }
    } catch {}
    if (!latestState.hydrating && latestState.dirty) {
      latestState.saveBlueprint().catch(() => {});
    }
  }, [blueprint, currentPageId, canonicalSlug]);

  const [inquiryCount, setInquiryCount] = React.useState(0);
  React.useEffect(() => {
    const fetchInquiries = async () => {
      try {
        const res = await fetch('/api/contact');
        if (res.ok) {
          const json = await res.json();
          if (json.success && typeof json.count === 'number') {
            setInquiryCount(json.count);
          }
        }
      } catch {}
    };
    fetchInquiries();
    const interval = setInterval(fetchInquiries, 8000);
    return () => clearInterval(interval);
  }, []);

  // Close more menu and panels menu when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
      if (panelsMenuRef.current && !panelsMenuRef.current.contains(e.target as Node)) {
        setIsPanelsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSave = async () => {
    const res = await builderState.saveBlueprint();
    if (res.success) {
      setHasSaved(true);
    } else {
      alert(`Save warning: ${res.error || 'Blueprint has validation errors.'}`);
    }
  };

  const handlePublish = async () => {
    const latestBeforePublish = useBuilderStore.getState();
    if (latestBeforePublish.hydrating) {
      alert('Still loading your store workspace. Please wait a second and try publishing again.');
      return;
    }
    setIsPublishing(true);
    try {
      // Lock target store identity BEFORE saving so saveBlueprint never persists under a stale slug
      const urlParamRaw =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('store') ||
            new URLSearchParams(window.location.search).get('storeId')
          : null;
      const lockedStoreId = normalizeTenantStoreId(
        urlParamRaw && urlParamRaw.trim()
          ? (latestBeforePublish.activeTenantSlug && isTenantMatch(latestBeforePublish.activeTenantSlug, urlParamRaw)
              ? latestBeforePublish.activeTenantSlug
              : urlParamRaw)
          : latestBeforePublish.activeTenantSlug || latestBeforePublish.blueprint?.store?.slug || canonicalSlug,
        'artisancrafts'
      );

      if (latestBeforePublish.blueprint?.store?.slug !== lockedStoreId) {
        useBuilderStore.setState({
          activeTenantSlug: lockedStoreId,
          blueprint: {
            ...latestBeforePublish.blueprint,
            store: {
              ...latestBeforePublish.blueprint.store,
              slug: lockedStoreId,
            },
          },
        });
      }

      // Persist latest draft to DB/Supabase before generating static files so future loads/re-publishes stay in sync
      const saveResult = await useBuilderStore.getState().saveBlueprint().catch((e: any) => ({
        success: false,
        error: e?.message || 'Failed to save draft before publishing',
      }));
      if (!saveResult.success) {
        alert(`Publish halted — could not save latest edits: ${saveResult.error || 'Validation error'}`);
        return;
      }

      const freshState = useBuilderStore.getState();
      const targetStoreId = normalizeTenantStoreId(
        lockedStoreId || freshState.activeTenantSlug || canonicalSlug,
        'artisancrafts'
      );
      const rawBp = freshState.blueprint || blueprint;
      const activeBp = {
        ...rawBp,
        store: {
          ...rawBp.store,
          slug: targetStoreId,
        },
      };

      const res = await fetch(`/api/store/publish?storeId=${encodeURIComponent(targetStoreId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blueprint: activeBp,
          storeId: targetStoreId,
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        const resolvedSlug = normalizeTenantStoreId(json.data.storeSlug || json.data.storeId || targetStoreId, targetStoreId);
        const liveUrl = normalizePublishedStoreHref(json.data.url || resolvePublishedStoreUrl(resolvedSlug), resolvedSlug);
        const localUrl = json.data.localStoreUrl || `/published/${resolvedSlug}/index.html`;
        setHasSaved(true);
        setPublishedUrl(liveUrl);
        setPublishedStoreMeta({
          slug: resolvedSlug,
          name: json.data.storeName || activeBp.store?.name || resolvedSlug,
          localStoreUrl: localUrl,
        });
        setIsPublishModalOpen(true);
        try {
          useBuilderStore.setState({
            publishState: 'published',
            activeTenantSlug: resolvedSlug,
            blueprint: {
              ...activeBp,
              store: {
                ...activeBp.store,
                slug: resolvedSlug,
              },
            },
          });
        } catch {}
        try {
          const prevRaw = localStorage.getItem('sellerhub_current_store');
          const prevObj = prevRaw ? JSON.parse(prevRaw) : {};
          const nextObj = {
            ...prevObj,
            slug: resolvedSlug,
            name: json.data.storeName || prevObj.name || activeBp.store?.name,
            publishedUrl: liveUrl,
            localStoreUrl: localUrl,
            isPublished: true,
            publishedAt: json.data.publishedAt || new Date().toISOString(),
          };
          localStorage.setItem('sellerhub_current_store', JSON.stringify(nextObj));
          localStorage.setItem('sellerhub_active_store_id', prevObj.id && isTenantMatch(prevObj.id, resolvedSlug) ? prevObj.id : resolvedSlug);
          localStorage.setItem('sovereign_store_publish_ts', String(Date.now()));
          if ('BroadcastChannel' in window) {
            const ch = new BroadcastChannel('sovereign_builder_sync');
            ch.postMessage({
              type: 'STORE_PUBLISHED',
              storeId: resolvedSlug,
              storeSlug: resolvedSlug,
              storeName: nextObj.name,
              logoUrl: activeBp.store?.logoUrl || '',
              faviconUrl: activeBp.store?.faviconUrl || activeBp.store?.logoUrl || '',
              url: liveUrl,
              localStoreUrl: localUrl,
              publishedAt: nextObj.publishedAt,
            });
            ch.close();
          }
        } catch {}
      } else {
        alert(`Publish failed: ${json.error || 'Validation error'}`);
      }
    } catch (err: any) {
      alert(`Publish error: ${err.message}`);
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <header className="min-h-12 sm:h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-2 sm:px-3 flex flex-wrap sm:flex-nowrap items-center justify-between text-xs z-50 shrink-0 select-none transition-colors gap-x-1 sm:gap-x-2 gap-y-1.5 py-1.5 sm:py-0 relative overflow-visible">
      {/* Left: Brand & Page Switcher */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 overflow-visible">
        <Link
          href={`/seller?storeId=${encodeURIComponent(canonicalSlug)}`}
          className="text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white font-medium flex items-center gap-1 transition-colors shrink-0 px-1 py-1"
          title="Return to Seller Dashboard"
        >
          <span className="material-symbols-outlined text-base notranslate" translate="no">arrow_back</span>
          <span className="hidden sm:inline">Dashboard</span>
        </Link>
        <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>

        {/* Page Switcher Dropdown */}
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-slate-500 dark:text-slate-400 font-semibold text-[10px] uppercase tracking-wider hidden md:inline">
            Page:
          </span>
          <select
            value={currentPageId}
            onChange={(e) => setCurrentPageId(e.target.value)}
            className="max-w-[95px] sm:max-w-[130px] md:max-w-[160px] bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-1.5 py-1 text-slate-800 dark:text-slate-100 font-medium outline-none focus:border-emerald-500 cursor-pointer truncate text-xs"
            title="Switch Active Storefront Page"
          >
            {blueprint.pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.path})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => editorState.openAddPageModal()}
            className="px-1.5 sm:px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-0.5 transition-all cursor-pointer shadow-xs shrink-0"
            title="Create a new storefront page (e.g. Privacy Policy, Transit Insurance, Terms of Service)"
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">add</span>
            <span className="hidden sm:inline">Page</span>
          </button>
        </div>

        {/* Workspace Panels Dropdown: Tree, Inspector & Float */}
        <div className="relative overflow-visible" ref={panelsMenuRef}>
          <button
            type="button"
            onClick={() => setIsPanelsMenuOpen(!isPanelsMenuOpen)}
            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 font-semibold flex items-center gap-1 transition-colors cursor-pointer text-xs shadow-xs"
            title="Workspace Panels: Toggle Tree, Inspector & Float"
            aria-expanded={isPanelsMenuOpen}
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">view_quilt</span>
            <span className="hidden sm:inline">Panels</span>
            <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isPanelsMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isPanelsMenuOpen && (
            <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 rounded-2xl bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-2.5 z-[9999] flex flex-col gap-1.5 text-xs select-none max-sm:fixed max-sm:left-2 max-sm:right-2 max-sm:top-auto max-sm:bottom-2 max-sm:w-auto max-sm:max-h-[70dvh] max-sm:overflow-y-auto">
              <div className="px-2 py-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center justify-between">
                <span>Workspace Layout Panels</span>
                <span className="text-[9px] text-emerald-500 font-mono font-bold">Studio</span>
              </div>

              {/* Toggle Left Tree Sidebar */}
              <button
                type="button"
                onClick={() => {
                  toggleLeftSidebar();
                  setIsPanelsMenuOpen(false);
                }}
                className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 transition-colors text-left cursor-pointer group border border-transparent hover:border-slate-200 dark:hover:border-slate-700/60"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <span className="material-symbols-outlined text-base notranslate" translate="no">account_tree</span>
                  </span>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-500 transition-colors">
                      Tree (Structure)
                    </div>
                    <div className="text-[10px] text-slate-400">Component hierarchy</div>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  !isLeftSidebarCollapsed
                    ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                }`}>
                  {!isLeftSidebarCollapsed ? 'Visible' : 'Hidden'}
                </span>
              </button>

              {/* Toggle Right Inspector */}
              <button
                type="button"
                onClick={() => {
                  toggleRightSidePanel();
                  setIsPanelsMenuOpen(false);
                }}
                className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 transition-colors text-left cursor-pointer group border border-transparent hover:border-slate-200 dark:hover:border-slate-700/60"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <span className="material-symbols-outlined text-base notranslate" translate="no">tune</span>
                  </span>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-500 transition-colors">
                      Inspector (Styles)
                    </div>
                    <div className="text-[10px] text-slate-400">Design &amp; property controls</div>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  !isRightSidePanelCollapsed
                    ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                }`}>
                  {!isRightSidePanelCollapsed ? 'Visible' : 'Hidden'}
                </span>
              </button>

              {/* Toggle Float Mode */}
              <button
                type="button"
                onClick={() => {
                  toggleOverlayMode();
                  setIsPanelsMenuOpen(false);
                }}
                className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 transition-colors text-left cursor-pointer group border border-transparent hover:border-slate-200 dark:hover:border-slate-700/60"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <span className="material-symbols-outlined text-base notranslate" translate="no">layers</span>
                  </span>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-500 transition-colors">
                      Float Mode
                    </div>
                    <div className="text-[10px] text-slate-400">Overlay panels above canvas</div>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  isOverlayMode
                    ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                }`}>
                  {isOverlayMode ? 'ACTIVE' : 'DOCKED'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>


      {/* Center: Responsive Preview Modes & Undo/Redo */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 overflow-visible">
        {/* Undo / Redo Buttons */}
        <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-0.5 shrink-0">
          <button
            onClick={() => undo()}
            disabled={!canUndo}
            title="Undo last change (Ctrl+Z)"
            className="px-1.5 py-1 rounded text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white disabled:opacity-30 disabled:hover:text-slate-400 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">undo</span>
            <span className="hidden xl:inline">Undo</span>
          </button>
          <button
            onClick={() => redo()}
            disabled={!canRedo}
            title="Redo change (Ctrl+Y)"
            className="px-1.5 py-1 rounded text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white disabled:opacity-30 disabled:hover:text-slate-400 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm notranslate" translate="no">redo</span>
            <span className="hidden xl:inline">Redo</span>
          </button>
        </div>

        {/* Responsive viewport sizes */}
        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono sm:inline ml-1">
          1280px
        </span>
        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono sm:inline ml-1">
          768px
        </span>
        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono sm:inline ml-1">
          390px
        </span>
      </div>

      {/* Right: Store Preview, Concierge & Enquiries Dropdown Menu, Theme Toggle, Save & Publish */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 overflow-visible w-full sm:w-auto justify-end sm:justify-start">
        {/* Store Preview Button (Live Draft + Real-time Sync) */}
        <a
          href={previewHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={syncWorkingDraftForPreview}
          className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-semibold transition-colors cursor-pointer shrink-0 text-xs shadow-xs"
          title="Open Live Store Preview"
        >
          <span className="material-symbols-outlined text-sm notranslate" translate="no">open_in_new</span>
          <span className="inline sm:inline">Open Preview</span>
        </a>

        {/* Quick Icon & Badge Gallery Trigger */}
        <button
          type="button"
          onClick={() => {
            editorState.openIconGalleryModal((pickedIcon) => {
              if (typeof navigator !== 'undefined' && navigator.clipboard) {
                navigator.clipboard.writeText(pickedIcon);
              }
            });
          }}
          className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold transition-colors cursor-pointer shrink-0 text-xs shadow-xs"
          title="Open Icon & Badge Gallery"
        >
          <span className="material-symbols-outlined text-sm notranslate" translate="no">category</span>
          <span>Icons</span>
        </button>

        {/* AI Chat Button */}
        <button
          type="button"
          onClick={() => {
            editorState.openIconGalleryModal((pickedIcon) => {
              if (typeof navigator !== 'undefined' && navigator.clipboard) {
                navigator.clipboard.writeText(pickedIcon);
              }
            });
          }}
          className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-semibold transition-colors cursor-pointer shrink-0 text-xs shadow-xs"
          title="Open AI Chat"
        >
          <span className="material-symbols-outlined text-sm notranslate" translate="no">smart_toy</span>
          <span>AI Chat</span>
        </button>

        {/* Concierge, Enquiries & Tools Dropdown Menu */}
        <div className="relative overflow-visible" ref={moreMenuRef}>
          <button
            type="button"
            onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
            className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/90 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold flex items-center gap-1.5 transition-all cursor-pointer text-xs shrink-0 shadow-xs hover:border-emerald-500/40"
            title="Customer Enquiries, AI Concierge & Storefront Tools"
            aria-expanded={isMoreMenuOpen}
          >
            <span className="material-symbols-outlined text-base text-emerald-500 shrink-0 notranslate" translate="no">support_agent</span>
            <span className="font-semibold text-xs whitespace-nowrap hidden sm:inline">Concierge &amp; Enquiries</span>
            {inquiryCount > 0 ? (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold animate-pulse shrink-0">
                {inquiryCount}
              </span>
            ) : null}
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform shrink-0 ${isMoreMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Wide, Well-Formatted, Structured Concierge & Tools Popup Menu */}
          <div
            className={`absolute right-0 top-full mt-2 w-[340px] sm:w-[440px] md:w-[470px] max-w-[calc(100vw-1rem)] rounded-2xl bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-3 z-[9999] flex flex-col gap-2.5 text-xs max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain max-sm:fixed max-sm:left-2 max-sm:right-2 max-sm:top-auto max-sm:bottom-2 max-sm:w-auto max-sm:max-h-[70dvh] ${
              isMoreMenuOpen ? 'block' : 'hidden'
            }`}
          >
            {/* Header: Concierge Hub Identity Banner */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-indigo-500/10 border border-emerald-500/20">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-lg notranslate" translate="no">support_agent</span>
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-white text-xs">
                    Concierge &amp; Storefront Hub
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Customer inquiries, AI assistants &amp; live preview tools
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Live Hub</span>
              </div>
            </div>

            {/* Section 1: Customer & AI Concierge Communications */}
            <div className="space-y-1.5">
              <div className="px-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center justify-between">
                <span>Customer &amp; AI Concierge</span>
                <span className="text-[9px] font-mono text-emerald-500">3 Channels</span>
              </div>

              <Link
                href="/admin/inquiries"
                target="_blank"
                onClick={() => setIsMoreMenuOpen(false)}
                className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800/80 hover:border-amber-500/50 bg-slate-50/70 hover:bg-amber-500/5 dark:bg-slate-900/60 dark:hover:bg-slate-800/90 text-slate-700 dark:text-slate-200 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <span className="material-symbols-outlined text-lg notranslate" translate="no">mark_email_unread</span>
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-slate-100 group-hover:text-amber-500 transition-colors text-xs flex items-center gap-1.5">
                      <span>Customer Enquiries Inbox</span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Review contact submissions, customer inquiries &amp; phone leads
                    </div>
                  </div>
                </div>
                {inquiryCount > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold animate-pulse shrink-0">
                    {inquiryCount} new
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded-full font-mono shrink-0">0 new</span>
                )}
              </Link>

              <Link
                href="/admin/ai-chat"
                target="_blank"
                onClick={() => setIsMoreMenuOpen(false)}
                className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800/80 hover:border-emerald-500/50 bg-slate-50/70 hover:bg-emerald-500/5 dark:bg-slate-900/60 dark:hover:bg-slate-800/90 text-slate-700 dark:text-slate-200 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <span className="material-symbols-outlined text-lg notranslate" translate="no">smart_toy</span>
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-500 transition-colors text-xs flex items-center gap-1.5">
                      <span>AI Concierge Studio</span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Fine-tune persona, custom prompts &amp; catalog knowledge
                    </div>
                  </div>
                </div>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg shrink-0 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-colors">
                  Configure ↗
                </span>
              </Link>

              <Link
                href="/builder/chat"
                target="_blank"
                onClick={() => setIsMoreMenuOpen(false)}
                className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800/80 hover:border-indigo-500/50 bg-slate-50/70 hover:bg-indigo-500/5 dark:bg-slate-900/60 dark:hover:bg-slate-800/90 text-slate-700 dark:text-slate-200 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <span className="material-symbols-outlined text-lg notranslate" translate="no">auto_awesome</span>
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-400 transition-colors text-xs flex items-center gap-1.5">
                      <span>Artisan AI Copilot</span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      AI pair-builder for copy, promotions &amp; layout suggestions
                    </div>
                  </div>
                </div>
                <span className="text-[10px] text-indigo-400 font-bold bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-lg shrink-0 group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                  Copilot ↗
                </span>
              </Link>
            </div>

            {/* Section 2: Storefront Previews & Live Environments */}
            <div className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-slate-800/80">
              <div className="px-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center justify-between">
                <span>Dual Storefront Previews</span>
                <span className="text-[9px] font-mono text-cyan-500">Live &amp; Draft</span>
              </div>

              <Link
                href={previewHref}
                target="_blank"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  syncWorkingDraftForPreview();
                }}
                className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800/80 hover:border-cyan-500/50 bg-slate-50/70 hover:bg-cyan-500/5 dark:bg-slate-900/60 dark:hover:bg-slate-800/90 text-slate-700 dark:text-slate-200 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <span className="material-symbols-outlined text-lg notranslate" translate="no">visibility</span>
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-slate-100 group-hover:text-cyan-400 transition-colors text-xs flex items-center gap-1.5">
                      <span>Interactive Draft Preview</span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Live synced canvas render with active edits in new browser tab
                    </div>
                  </div>
                </div>
                <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-bold bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1 rounded-lg shrink-0 group-hover:bg-cyan-500 group-hover:text-slate-950 transition-colors">
                  Preview ↗
                </span>
              </Link>

              <a
                href={normalizePublishedStoreHref(publishedUrl, canonicalSlug)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMoreMenuOpen(false)}
                className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800/80 hover:border-emerald-500/50 bg-slate-50/70 hover:bg-emerald-500/5 dark:bg-slate-900/60 dark:hover:bg-slate-800/90 text-slate-700 dark:text-slate-200 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <span className="material-symbols-outlined text-lg notranslate" translate="no">public</span>
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-400 transition-colors text-xs flex items-center gap-1.5">
                      <span>Live Published Storefront</span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {typeof window !== 'undefined' && !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
                        ? 'Production static storefront hosted on current domain'
                        : 'Production static build serving customers on Port 4100'}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg shrink-0 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-colors">
                  {typeof window !== 'undefined' && !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
                    ? 'Live ⚡'
                    : 'Port 4100 ⚡'}
                </span>
              </a>
            </div>

            {/* Section 3: Workspace Quick Controls & Shortcuts */}
            <div className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-slate-800/80">
              <div className="px-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <span>Workspace Controls &amp; Tools</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {/* Component Tree Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    toggleLeftSidebar();
                    setIsMoreMenuOpen(false);
                  }}
                  className="flex items-center justify-between p-2 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-all cursor-pointer text-left group"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-sm notranslate" translate="no">account_tree</span>
                    </span>
                    <span className="font-semibold text-xs text-slate-900 dark:text-slate-200">Left Tree</span>
                  </div>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold font-mono ${
                    !isLeftSidebarCollapsed
                      ? 'bg-emerald-500/10 text-emerald-500'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                  }`}>
                    {!isLeftSidebarCollapsed ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Inspector Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    toggleRightSidePanel();
                    setIsMoreMenuOpen(false);
                  }}
                  className="flex items-center justify-between p-2 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-all cursor-pointer text-left group"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-sm notranslate" translate="no">tune</span>
                    </span>
                    <span className="font-semibold text-xs text-slate-900 dark:text-slate-200">Inspector</span>
                  </div>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold font-mono ${
                    !isRightSidePanelCollapsed
                      ? 'bg-emerald-500/10 text-emerald-500'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                  }`}>
                    {!isRightSidePanelCollapsed ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Float Overlay Mode Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    toggleOverlayMode();
                    setIsMoreMenuOpen(false);
                  }}
                  className="flex items-center justify-between p-2 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-all cursor-pointer text-left group"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-sm notranslate" translate="no">layers</span>
                    </span>
                    <span className="font-semibold text-xs text-slate-900 dark:text-slate-200">Float Mode</span>
                  </div>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold font-mono ${
                    isOverlayMode
                      ? 'bg-amber-500/10 text-amber-500'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                  }`}>
                    {isOverlayMode ? 'FLOAT' : 'DOCK'}
                  </span>
                </button>

                {/* Icon Studio Trigger */}
                <button
                  type="button"
                  onClick={() => {
                    editorState.openIconGalleryModal((pickedIcon) => {
                      if (typeof navigator !== 'undefined' && navigator.clipboard) {
                        navigator.clipboard.writeText(pickedIcon);
                      }
                    });
                    setIsMoreMenuOpen(false);
                  }}
                  className="flex items-center justify-between p-2 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-all cursor-pointer text-left group"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-teal-500/10 text-teal-400 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-sm notranslate" translate="no">category</span>
                    </span>
                    <span className="font-semibold text-xs text-slate-900 dark:text-slate-200">Icon Studio</span>
                  </div>
                  <span className="text-[10px] text-teal-600 dark:text-teal-400 font-bold font-mono bg-teal-500/10 px-1.5 py-0.5 rounded">200+</span>
                </button>
              </div>

              {/* Keyboard Shortcuts Bottom Row */}
              <button
                type="button"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  if (onOpenShortcuts) {
                    onOpenShortcuts();
                  } else if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('open-builder-shortcuts'));
                  }
                }}
                className="w-full flex items-center justify-between p-2 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-all cursor-pointer text-left group"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center shrink-0">
                    <Keyboard className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="font-semibold text-xs text-slate-900 dark:text-slate-200">Keyboard Shortcuts Guide</div>
                    <div className="text-[10px] text-slate-400">View quick hotkeys for visual building</div>
                  </div>
                </div>
                <kbd className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-mono font-bold border border-slate-300 dark:border-slate-700">
                  ?
                </kbd>
              </button>
            </div>
          </div>
        </div>


        {/* Builder Themes Studio Launcher */}
        <button
          type="button"
          id="toolbar-pro-themes-btn"
          onClick={() => useEditorStore.getState().openThemeStudioModal()}
          title={`Choose from ${THEME_PRESETS_CATALOG.length} Animated & Gallery Storefront Themes`}
          className="flex items-center gap-1 px-2 py-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer shrink-0 font-semibold text-xs shadow-xs"
        >
          <span className="material-symbols-outlined text-sm notranslate" translate="no">auto_awesome</span>
          <span className="hidden lg:inline">Themes ({THEME_PRESETS_CATALOG.length})</span>
        </button>

        {/* Dark & Light Theme Mode Switcher */}
        <button
          type="button"
          onClick={() => {
            const curStoreMode = blueprint?.theme?.mode === 'dark' ? 'dark' : 'light';
            const nextMode = curStoreMode === 'light' ? 'dark' : 'light';
            if (themeMode !== nextMode) toggleTheme();
            builderState.updateTheme({
              mode: nextMode,
              colors: buildModeSwitchedColors(blueprint.theme.colors as any, nextMode) as any,
            });
          }}
          id="toolbar-theme-toggle"
          aria-label="Toggle Light and Dark Mode"
          title={(blueprint?.theme?.mode || themeMode) === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
          className="flex items-center gap-1 px-1.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0 font-medium text-xs shadow-xs"
        >
          <span className="material-symbols-outlined text-sm notranslate" translate="no">
            {(blueprint?.theme?.mode || themeMode) === 'light' ? 'dark_mode' : 'light_mode'}
          </span>
        </button>

        {/* Dynamic Save Button (Saved ✓ / Save Draft ✕ / Saving... / Error ✕) */}
        {(() => {
          const isSaving = saveState === 'saving';
          const isError = saveState === 'error';
          const isSaved = (hasSaved || saveState === 'saved') && !dirty;
          const isUnsaved = dirty;

          return (
            <button
              onClick={handleSave}
              disabled={isSaving}
              title={
                isSaved
                  ? `Saved Draft v${builderState.savedVersion || 1} (Click to save again)`
                  : isUnsaved
                  ? 'Unsaved changes (Click to Save Draft)'
                  : 'Save Draft'
              }
              aria-label={isSaved ? 'Saved Draft' : 'Save Draft'}
              className={`px-2 sm:px-2.5 py-1 rounded-lg font-medium border transition-all disabled:opacity-50 shrink-0 cursor-pointer flex items-center gap-1 text-xs shadow-xs ${
                isSaved
                  ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                  : isUnsaved
                  ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40'
                  : isError
                  ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700'
              }`}
            >
              {isSaving ? (
                <>
                  <span className="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span>
                  <span className="hidden sm:inline">Saving...</span>
                </>
              ) : isError ? (
                <>
                  <span className="material-symbols-outlined text-sm text-rose-500 notranslate" translate="no">error</span>
                  <span>Save Failed</span>
                  <span className="w-4 h-4 rounded-full bg-rose-500/20 text-rose-500 font-bold text-[10px] flex items-center justify-center leading-none">✕</span>
                </>
              ) : isSaved ? (
                <>
                  <span className="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">check_circle</span>
                  <span className="hidden sm:inline">Saved v{builderState.savedVersion || 1}</span>
                  <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold text-[10px] flex items-center justify-center leading-none" title="Saved">✓</span>
                  <span className="sr-only">Save Draft</span>
                </>
              ) : isUnsaved ? (
                <>
                  <span className="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no">save</span>
                  <span className="hidden sm:inline">Save Draft</span>
                  <span className="w-4 h-4 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold text-[10px] flex items-center justify-center leading-none" title="Unsaved changes">✕</span>
                  <span className="sr-only">Unsaved</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-sm notranslate" translate="no">save</span>
                  <span className="hidden sm:inline">Save Draft</span>
                </>
              )}
            </button>
          );
        })()}

        {/* Primary Publish Button */}
        <button
          onClick={handlePublish}
          disabled={isPublishing}
          className="px-2.5 sm:px-3 py-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold shadow-sm shadow-emerald-500/20 transition-all disabled:opacity-50 shrink-0 cursor-pointer flex items-center gap-1 text-xs"
        >
          <span className="material-symbols-outlined text-sm notranslate" translate="no">rocket_launch</span>
          <span>{isPublishing ? 'Publishing...' : 'Publish'}</span>
        </button>
      </div>

      {/* Publish Success Modal */}
      {isPublishModalOpen && publishedUrl && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2.5rem)] overflow-y-auto overscroll-contain my-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 text-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between">
              <span className="material-symbols-outlined text-3xl text-emerald-500 notranslate" translate="no">celebration</span>
              <button
                onClick={() => setIsPublishModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg text-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-base notranslate" translate="no">close</span>
              </button>
            </div>


            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Storefront Published Successfully!</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Compiled <strong className="text-slate-800 dark:text-slate-200">{publishedStoreMeta?.name || blueprint?.store?.name || canonicalSlug}</strong> (<code className="font-mono text-emerald-500">@{publishedStoreMeta?.slug || canonicalSlug}</code>) to standalone static HTML/CSS/JS.
              </p>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Local Live URL</span>
              <p className="font-mono text-xs text-emerald-600 dark:text-emerald-400 break-all select-all font-semibold">
                {publishedUrl}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => {
                  window.open(publishedUrl, '_blank');
                  setIsPublishModalOpen(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-emerald-500/20 cursor-pointer"
              >
                Open in New Tab ↗
              </button>

              <button
                onClick={() => {
                  navigator.clipboard?.writeText(publishedUrl);
                  alert('URL copied to clipboard!');
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition cursor-pointer"
              >
                Copy Link
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
