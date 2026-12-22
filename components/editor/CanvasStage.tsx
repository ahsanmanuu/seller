'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useBuilderStore } from '@/stores/builder-store';
import { useEditorStore, ResponsiveMode } from '@/stores/editor-store';
import { PageRenderer } from '@/components/preview/PageRenderer';
import { usePreviewData } from '@/components/preview/DataContext';
import { generateUniqueId } from '@/lib/schemas/id-generator';
import { isContainerComponent } from '@/lib/schemas/nesting-rules';
import { createComponentFromTemplate } from '@/lib/editor/section-templates';
import { hasCanvasDragPayload, handleCanvasDropEvent } from '@/lib/editor/canvas-dnd';

interface ViewportPreset {
  id: string;
  label: string;
  width: number;
  mode: ResponsiveMode;
  icon: string;
}

const VIEWPORT_PRESETS: ViewportPreset[] = [
  { id: 'mobile', label: 'Mobile', width: 390, mode: 'mobile', icon: 'smartphone' },
  { id: 'tablet', label: 'Tablet', width: 768, mode: 'tablet', icon: 'tablet_mac' },
  { id: 'laptop', label: 'Laptop', width: 1024, mode: 'laptop', icon: 'laptop_mac' },
  { id: 'desktop', label: 'Desktop', width: 1280, mode: 'desktop', icon: 'desktop_windows' },
  { id: 'ultrawide', label: 'Wide', width: 1440, mode: 'desktop', icon: 'tv' },
];

const RULER_MARKERS = [
  { px: 0, label: '0px' },
  { px: 200, label: '200' },
  { px: 390, label: '390 (Mobile)' },
  { px: 600, label: '600' },
  { px: 768, label: '768 (Tablet)' },
  { px: 1024, label: '1024 (Laptop)' },
  { px: 1280, label: '1280 (Desktop)' },
  { px: 1440, label: '1440 (Wide)' },
];

export const CanvasStage: React.FC = () => {
  const storeBuilder = useBuilderStore();
  const editorStore = useEditorStore();
  const isSSR = typeof window === 'undefined';
  const builderState = isSSR ? useBuilderStore.getState() : storeBuilder;
  const responsiveMode = isSSR ? useEditorStore.getState().responsiveMode : editorStore.responsiveMode;
  const setResponsiveMode = editorStore.setResponsiveMode;

  const {
    blueprint,
    currentPageId,
    selectedComponentId,
    selectComponent,
    findComponent,
    addSection,
    addBlock,
  } = builderState;
  const { openAddSectionModal, setSidePanelTab, setRightSidePanelCollapsed } = useEditorStore();
  const [isCanvasDropActive, setIsCanvasDropActive] = useState(false);
  const previewData = usePreviewData();

  const stageContainerRef = useRef<HTMLDivElement>(null);
  const canvasScrollRef = useRef<HTMLElement>(null);

  // Pixel Setting Scale State
  const [canvasWidth, setCanvasWidth] = useState<number>(() => {
    if (responsiveMode === 'mobile') return 390;
    if (responsiveMode === 'tablet') return 768;
    if (responsiveMode === 'laptop') return 1024;
    return 1280;
  });
  const [pixelInput, setPixelInput] = useState<string>(() => String(canvasWidth));
  const [zoomLevel, setZoomLevel] = useState<number>(1.0); // 100%

  // Auto-fit zoom when stage container is narrower than selected laptop/desktop canvasWidth
  const computeAutoZoom = (targetWidth: number) => {
    if (!stageContainerRef.current) return 1.0;
    const availableWidth = stageContainerRef.current.clientWidth - 48;
    if (availableWidth > 0 && targetWidth > availableWidth) {
      return Math.min(1.0, Math.max(0.2, Number((availableWidth / targetWidth).toFixed(2))));
    }
    return 1.0;
  };

  // Sync when external responsiveMode button in header is clicked
  useEffect(() => {
    let nextWidth = canvasWidth;
    if (responsiveMode === 'mobile' && canvasWidth > 480) {
      nextWidth = 390;
    } else if (responsiveMode === 'tablet' && (canvasWidth < 481 || canvasWidth > 900)) {
      nextWidth = 768;
    } else if (responsiveMode === 'laptop' && (canvasWidth < 901 || canvasWidth > 1150)) {
      nextWidth = 1024;
    } else if (responsiveMode === 'desktop' && canvasWidth < 1151) {
      nextWidth = 1280;
    }
    if (nextWidth !== canvasWidth) {
      setCanvasWidth(nextWidth);
      setPixelInput(String(nextWidth));
    }
    setZoomLevel(computeAutoZoom(nextWidth));
  }, [responsiveMode]);

  useEffect(() => {
    setZoomLevel(computeAutoZoom(canvasWidth));
  }, []);

  // Re-fit when the window/stage is resized (rotate, split-screen, devtools dock)
  useEffect(() => {
    let raf = 0;
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setZoomLevel(computeAutoZoom(canvasWidth)));
    };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); cancelAnimationFrame(raf); };
  }, [canvasWidth]);

  // Auto-scroll canvas to the selected section or HTML element when selected from panels/sidebar
  useEffect(() => {
    const scrollHost = canvasScrollRef.current || stageContainerRef.current;
    if (!selectedComponentId || !scrollHost) return;
    const timer = setTimeout(() => {
      const container = canvasScrollRef.current || stageContainerRef.current;
      if (!container) return;
      const targetEl = container.querySelector(
        `[data-component-id="${selectedComponentId}"]`
      ) as HTMLElement | null;
      if (!targetEl) return;

      const containerRect = container.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      const isVisible =
        targetRect.top >= containerRect.top + 20 &&
        targetRect.bottom <= containerRect.bottom - 20;

      if (!isVisible) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [selectedComponentId]);

  const handleApplyPreset = (preset: ViewportPreset) => {
    setCanvasWidth(preset.width);
    setPixelInput(String(preset.width));
    setResponsiveMode(preset.mode);
    setZoomLevel(computeAutoZoom(preset.width));
  };

  const handleCustomWidthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(pixelInput, 10);
    if (!isNaN(parsed) && parsed >= 320 && parsed <= 2560) {
      setCanvasWidth(parsed);
      if (parsed <= 480) setResponsiveMode('mobile');
      else if (parsed <= 900) setResponsiveMode('tablet');
      else if (parsed <= 1150) setResponsiveMode('laptop');
      else setResponsiveMode('desktop');
      setZoomLevel(computeAutoZoom(parsed));
    } else {
      setPixelInput(String(canvasWidth));
    }
  };

  const handleFitToScreen = () => {
    if (!stageContainerRef.current) return;
    const availableWidth = stageContainerRef.current.clientWidth - 48; // padding
    if (availableWidth > 0 && canvasWidth > 0) {
      const calculatedZoom = Math.min(1.0, Math.max(0.4, Number((availableWidth / canvasWidth).toFixed(2))));
      setZoomLevel(calculatedZoom);
    }
  };

  const currentPage =
    blueprint.pages.find((p) => p.id === currentPageId) || blueprint.pages[0];

  const currentViewport: ResponsiveMode =
    canvasWidth <= 640 ? 'mobile' : canvasWidth < 960 ? 'tablet' : canvasWidth <= 1150 ? 'laptop' : 'desktop';

  const isDeviceFramed = canvasWidth <= 480 || (canvasWidth > 480 && canvasWidth <= 820);

  return (
    <div
      ref={stageContainerRef}
      className="flex-1 flex flex-col h-full overflow-hidden bg-slate-200/90 dark:bg-[#111827] relative select-none"
    >
      {/* =========================================================================
          1. PIXEL SETTING SCALE CONTROL BAR
          ========================================================================= */}
      <div className="bg-white/95 dark:bg-[#182235]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-700/80 px-3 sm:px-4 py-2 z-20 shrink-0 flex flex-wrap items-center justify-between gap-2 text-xs shadow-xs">
        {/* Left: Viewport Presets & Pixel Setting Dimensions */}
        <div className="flex items-center gap-2">
          {/* Preset Buttons */}
          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            {VIEWPORT_PRESETS.map((p) => {
              const isSelected = canvasWidth === p.width;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleApplyPreset(p)}
                  title={`${p.label} (${p.width}px)`}
                  aria-label={`Switch viewport to ${p.label} (${p.width}px)`}
                  aria-pressed={isSelected}
                  className={`px-2 py-1 rounded-md flex items-center gap-1 transition-all cursor-pointer font-semibold ${
                    isSelected
                      ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-xs leading-none notranslate" translate="no">{p.icon}</span>
                  <span className="text-[11px] hidden sm:inline">{p.label}</span>
                </button>
              );
            })}
          </div>

          {/* Direct Numeric Pixel Width Input */}
          <form onSubmit={handleCustomWidthSubmit} className="flex items-center gap-1">
            <div className="flex items-center bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-0.5">
              <span className="text-[10px] text-slate-400 font-semibold mr-1">W:</span>
              <input
                type="number"
                min="320"
                max="2560"
                value={pixelInput}
                onChange={(e) => setPixelInput(e.target.value)}
                onBlur={handleCustomWidthSubmit}
                className="w-14 bg-transparent text-center font-mono font-bold text-xs text-slate-800 dark:text-slate-200 outline-none"
              />
              <span className="text-[10px] text-slate-500 font-mono">px</span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">× Auto</span>
          </form>
        </div>

        {/* Right: Zoom Scale Controls */}
        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(0.2, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
              title="Zoom Out (-)"
              aria-label="Zoom Out"
            >
              <span className="material-symbols-outlined text-xs notranslate" translate="no">remove</span>
            </button>

            <span className="px-2 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 min-w-12 text-center">
              {Math.round(zoomLevel * 100)}%
            </span>

            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
              title="Zoom In (+)"
              aria-label="Zoom In"
            >
              <span className="material-symbols-outlined text-xs notranslate" translate="no">add</span>
            </button>
          </div>

          {/* Quick Zoom Presets */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setZoomLevel(1.0)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                zoomLevel === 1.0
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              100%
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel(0.85)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                zoomLevel === 0.85
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              85%
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel(0.75)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                zoomLevel === 0.75
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              75%
            </button>
            <button
              type="button"
              onClick={handleFitToScreen}
              className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 text-[10px] font-semibold transition-colors cursor-pointer flex items-center gap-1"
              title="Fit canvas width to available viewport"
            >
              <span className="material-symbols-outlined text-[11px] notranslate" translate="no">fit_screen</span>
              <span>Fit</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. VISUAL PIXEL SCALE RULER
          ========================================================================= */}
      <div className="h-6 bg-slate-100 dark:bg-[#0a0f19] border-b border-slate-300/80 dark:border-slate-800 px-4 overflow-x-hidden relative flex items-center select-none shrink-0 text-[9px] font-mono text-slate-400">
        <div className="flex items-center w-full justify-between max-w-[1440px] mx-auto relative px-2">
          {RULER_MARKERS.map((m) => {
            const isActive = Math.abs(canvasWidth - m.px) < 30;
            return (
              <button
                key={m.px}
                type="button"
                onClick={() => {
                  const nextW = m.px === 0 ? 390 : m.px;
                  setCanvasWidth(nextW);
                  setPixelInput(String(nextW));
                  if (nextW <= 480) setResponsiveMode('mobile');
                  else if (nextW <= 900) setResponsiveMode('tablet');
                  else if (nextW <= 1150) setResponsiveMode('laptop');
                  else setResponsiveMode('desktop');
                  setZoomLevel(computeAutoZoom(nextW));
                }}
                className={`flex flex-col items-center hover:text-emerald-500 transition-colors cursor-pointer ${
                  isActive ? 'text-emerald-500 font-bold' : ''
                }`}
              >
                <span className="h-2 w-px bg-slate-400/60 dark:bg-slate-700 block mb-0.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =========================================================================
          3. SCROLLABLE CANVAS STAGE VIEWPORT (ANTI-COMPRESSION & NO CLIPPING)
          ========================================================================= */}
      <main
        ref={canvasScrollRef}
        onClick={() => selectComponent(null)}
        onDragOver={(e) => {
          if (hasCanvasDragPayload(e.dataTransfer.types)) {
            e.preventDefault();
            e.dataTransfer.dropEffect = e.dataTransfer.types.includes('application/sovereign-canvas-node')
              ? 'move'
              : 'copy';
            if (!isCanvasDropActive) setIsCanvasDropActive(true);
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setIsCanvasDropActive(false);
          }
        }}
        onDrop={(e) => {
          setIsCanvasDropActive(false);
          handleCanvasDropEvent(e);
        }}
        className={`flex-1 overflow-x-auto overflow-y-auto p-4 sm:p-6 relative transition-colors ${
          isCanvasDropActive ? 'ring-2 ring-inset ring-emerald-500/70 bg-emerald-500/5' : ''
        }`}
      >
        {isCanvasDropActive && (
          <div className="sticky top-2 z-30 mx-auto max-w-md mb-2 px-4 py-1.5 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs text-center shadow-lg pointer-events-none">
            Drop component onto canvas to insert &amp; customize
          </div>
        )}
        <div className="min-w-full w-fit mx-auto flex flex-col items-center">
        <div
          onClick={(e) => e.stopPropagation()}
          data-viewport={currentViewport}
          style={{
            width: `${canvasWidth}px`,
            minWidth: `${canvasWidth}px`,
            maxWidth: `${canvasWidth}px`,
            zoom: zoomLevel !== 1 ? zoomLevel : undefined,
            transition: 'width 0.2s ease',
          }}
          className={`flex flex-col relative transition-all duration-200 ${
            canvasWidth <= 480
              ? 'min-h-[844px] my-6 rounded-[36px] border-[8px] border-slate-700 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-950 overflow-x-clip'
              : canvasWidth <= 820
              ? 'min-h-[1024px] my-6 rounded-2xl border-[4px] border-slate-700 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-950 overflow-x-clip'
              : canvasWidth <= 1150
              ? 'min-h-[768px] my-4 rounded-xl border-[3px] border-slate-700 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-950 overflow-x-clip'
              : 'min-h-screen my-2 shadow-2xl border-x border-slate-300 dark:border-slate-900 bg-white dark:bg-slate-950 overflow-x-clip'
          }`}
        >
          {/* Mobile phone notch mockup if mobile width */}
          {canvasWidth <= 480 && (
            <div className="h-6 bg-slate-900 rounded-t-[28px] flex items-center justify-center shrink-0">
              <div className="w-24 h-3.5 bg-black rounded-full" />
            </div>
          )}

          {/* Laptop top bezel bar if laptop width */}
          {canvasWidth > 820 && canvasWidth <= 1150 && (
            <div className="h-6 bg-slate-900 rounded-t-[9px] border-b border-slate-800 px-3 flex items-center justify-between shrink-0 text-[10px] font-mono text-slate-400">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500/70" />
                <span className="w-2 h-2 rounded-full bg-amber-500/70" />
                <span className="w-2 h-2 rounded-full bg-emerald-500/70" />
              </div>
              <span>Laptop Viewport ({canvasWidth}px)</span>
              <span className="w-2 h-2 rounded-full bg-slate-700" />
            </div>
          )}

          {currentPage ? (
            <>
              <PageRenderer
                page={currentPage}
                theme={blueprint.theme}
                dataContext={previewData}
                interactive={true}
                selectedComponentId={selectedComponentId}
                onSelectComponent={(id) => {
                  selectComponent(id);
                  const clickedNode = findComponent(id, currentPageId);
                  if (clickedNode && (clickedNode.type === 'bootstrap-element' || clickedNode.type === 'custom-html')) {
                    setSidePanelTab('code');
                    setRightSidePanelCollapsed(false);
                  }
                }}
                activeViewport={currentViewport}
              />

              {/* Quick Canvas Add Section Button */}
              <div className="py-8 px-4 flex justify-center bg-slate-100/90 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800/60 transition-colors">
                <button
                  type="button"
                  onClick={() => openAddSectionModal({ parentId: null })}
                  className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 text-xs font-semibold flex items-center gap-2 transition-all shadow-xs cursor-pointer"
                >
                  <span className="material-symbols-outlined text-xs notranslate" translate="no">add_circle</span>
                  <span>Add Section to {currentPage.name}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="p-12 text-center text-slate-400">Page not found.</div>
          )}
        </div>
        </div>
      </main>
    </div>
  );
};
