'use client';

import React from 'react';
import { ComponentNode } from '@/lib/schemas/blueprint';
import { useBuilderStore, findNodeParentAndIndex } from '@/stores/builder-store';
import { useEditorStore, SidePanelTab } from '@/stores/editor-store';
import { getComponentInspectorCapabilities } from '@/lib/editor/inspector-capabilities';

export interface CanvasComponentToolbarProps {
  node: ComponentNode;
  label: string;
}

export const CanvasComponentToolbar: React.FC<CanvasComponentToolbarProps> = ({
  node: initialNode,
  label,
}) => {
  const builderState = useBuilderStore();
  const editorState = useEditorStore();

  const currentPageId = builderState.currentPageId;
  const liveNode = builderState.findComponent(initialNode.id, currentPageId) || initialNode;
  const caps = getComponentInspectorCapabilities(liveNode);

  const updateComponentStyles = builderState.updateComponentStyles;
  const updateComponentProps = builderState.updateComponentProps;
  const duplicateComponent = builderState.duplicateComponent;
  const removeComponent = builderState.removeComponent;
  const moveComponentUp = builderState.moveComponentUp;
  const moveComponentDown = builderState.moveComponentDown;

  const setSidePanelTab = editorState.setSidePanelTab;
  const setRightSidePanelCollapsed = editorState.setRightSidePanelCollapsed;
  const activeSideTab = editorState.sidePanelTab;

  const [isCollapsed, setIsCollapsed] = React.useState(false);
  const [isTextFlyoutOpen, setIsTextFlyoutOpen] = React.useState(false);
  const [isCardMoreOpen, setIsCardMoreOpen] = React.useState(false);
  const [activeToolbarSlideIdx, setActiveToolbarSlideIdx] = React.useState(0);
  const [flipBelow, setFlipBelow] = React.useState(false);
  const toolbarRef = React.useRef<HTMLDivElement | null>(null);

  const isCardLike =
    liveNode.type === 'product-card' ||
    liveNode.type === 'product-grid' ||
    liveNode.type === 'collection-list' ||
    liveNode.type === 'category-tile' ||
    liveNode.type === 'video-cards' ||
    liveNode.type.includes('card');

  const isCompactCardNode =
    liveNode.type === 'product-card' ||
    liveNode.type === 'category-tile' ||
    liveNode.type === 'video-cards' ||
    liveNode.type === 'badge' ||
    liveNode.type.includes('card');

  // Close flyouts when switching selected component
  React.useEffect(() => {
    setIsTextFlyoutOpen(false);
    setIsCardMoreOpen(false);
    setIsCollapsed(false);
  }, [liveNode.id]);

  // Smart flip: if compact node is too close to viewport top, dock toolbar cleanly below it
  React.useEffect(() => {
    if (!isCompactCardNode || typeof window === 'undefined') {
      setFlipBelow(false);
      return;
    }
    const parent = toolbarRef.current?.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    setFlipBelow(rect.top < 110);
  }, [isCompactCardNode, liveNode.id]);

  const openInspectorTab = (tab: SidePanelTab) => {
    setRightSidePanelCollapsed(false);
    setSidePanelTab(tab);
  };

  const handleFontSizeStep = (delta: -1 | 1) => {
    if (!caps.hasTypography) return;
    const isAnn = liveNode.type === 'announcement-bar';
    const currentVal = String(
      (isAnn ? liveNode.props?.textSize : undefined) ||
        (isCardLike ? liveNode.styles?.h3Size : undefined) ||
        liveNode.styles?.fontSize ||
        (isAnn ? '13px' : '16px')
    );
    let nextVal = currentVal;
    if (currentVal.endsWith('rem')) {
      const num = parseFloat(currentVal) || 1;
      const nextNum = Math.max(0.625, Math.min(4, num + delta * 0.125));
      nextVal = `${Number(nextNum.toFixed(3))}rem`;
    } else {
      const num = parseInt(currentVal, 10) || 16;
      const nextNum = Math.max(10, Math.min(72, num + delta * 2));
      nextVal = `${nextNum}px`;
    }
    if (isAnn) {
      updateComponentProps(currentPageId, liveNode.id, { textSize: nextVal });
      updateComponentStyles(currentPageId, liveNode.id, { fontSize: nextVal });
    } else {
      updateComponentStyles(
        currentPageId,
        liveNode.id,
        isCardLike ? { fontSize: nextVal, h3Size: nextVal } : { fontSize: nextVal }
      );
    }
  };

  const disabledCls = 'opacity-30 cursor-not-allowed pointer-events-auto';
  const activeRadius = liveNode.styles?.cardRadius || liveNode.styles?.borderRadius || '';
  const activePadding = (isCardLike ? liveNode.styles?.cardPadding : undefined) || liveNode.styles?.padding || '';
  const activeAlign = (isCardLike ? liveNode.props?.cardTextAlign : undefined) || liveNode.styles?.textAlign || '';
  const displayedFontSize = String(
    (liveNode.type === 'announcement-bar' ? liveNode.props?.textSize : undefined) ||
      (isCardLike ? liveNode.styles?.h3Size : undefined) ||
      liveNode.styles?.fontSize ||
      (liveNode.type === 'announcement-bar' ? '13px' : '16px')
  );

  // Collapsed slim pill so toolbar NEVER hides small windows, panels, or cards
  if (isCollapsed) {
    return (
      <div
        ref={toolbarRef}
        id="sovereign-canvas-toolbar"
        data-surface-tone="dark"
        data-sovereign-editor-ui="true"
        data-collapsed="true"
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{ backgroundColor: '#020617', color: '#F8FAFC', borderColor: 'rgba(52, 211, 153, 0.9)' }}
        className={`sovereign-canvas-toolbar z-[9960] border rounded-full shadow-lg flex items-center gap-1.5 px-2.5 py-1 text-[11px] select-none w-fit ${
          isCompactCardNode
            ? flipBelow
              ? 'absolute top-[calc(100%+4px)] left-0'
              : 'absolute bottom-[calc(100%+4px)] left-0'
            : 'relative mb-1.5 mx-1'
        }`}
        role="toolbar"
        aria-label="Collapsed component toolbar"
      >
        <span className="font-bold text-emerald-300 uppercase tracking-wider text-[10px]">{label}</span>
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 font-semibold text-[10px] cursor-pointer"
          title="Expand Section Toolbar"
        >
          Tools ▾
        </button>
      </div>
    );
  }

  return (
    <div
      ref={toolbarRef}
      id="sovereign-canvas-toolbar"
      data-surface-tone="dark"
      data-sovereign-editor-ui="true"
      data-compact-card={isCompactCardNode ? 'true' : 'false'}
      draggable={false}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        backgroundColor: '#020617',
        color: '#F8FAFC',
        borderColor: 'rgba(52, 211, 153, 0.85)',
        isolation: 'isolate',
      }}
      className={`sovereign-canvas-toolbar z-[9960] bg-slate-950 text-white border border-emerald-400/85 rounded-xl shadow-[0_10px_28px_rgba(0,0,0,0.65)] ring-1 ring-white/15 select-none text-xs ${
        isCompactCardNode
          ? `${flipBelow ? 'absolute top-[calc(100%+6px)]' : 'absolute bottom-[calc(100%+6px)]'} left-0 max-w-[min(calc(100vw-32px),560px)] overflow-x-auto flex flex-nowrap items-center gap-1 px-2 py-1 whitespace-nowrap`
          : 'relative mx-1 mb-1.5 max-w-[calc(100%-8px)] overflow-x-auto flex flex-nowrap sm:flex-wrap items-center gap-1 px-2 py-1.5'
      }`}
      role="toolbar"
      aria-label="Component canvas action toolbar"
    >
      {/* Drag Handle */}
      {!liveNode.locked && (
        <span
          data-sovereign-drag-handle="true"
          draggable
          onDragStart={(e) => {
            e.stopPropagation();
            e.dataTransfer.setData('application/sovereign-canvas-node', JSON.stringify({ id: liveNode.id, type: liveNode.type }));
            e.dataTransfer.effectAllowed = 'move';
          }}
          style={{ backgroundColor: '#1E293B', color: '#E2E8F0' }}
          className="p-1 rounded-lg hover:bg-slate-700 cursor-grab active:cursor-grabbing flex items-center shrink-0"
          title="Drag to reorder"
        >
          <span className="material-symbols-outlined text-[15px] notranslate" translate="no">drag_indicator</span>
        </span>
      )}

      {/* Component Label */}
      <span
        style={{ backgroundColor: '#064E3B', color: '#A7F3D0', borderColor: 'rgba(52, 211, 153, 0.5)' }}
        className="font-bold text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-lg border shrink-0"
      >
        {label}
      </span>

      {/* Right-Panel Synced Tab Buttons (only applicable tabs enabled; others visibly deactivated) */}
      <div className="flex items-center gap-0.5 bg-slate-900/90 p-0.5 rounded-lg border border-slate-700/80 shrink-0">
        {([
          { id: 'content', icon: 'edit', label: 'Edit', enabled: !caps.isStructuralSpacer, reason: `Content not applicable to ${liveNode.type}` },
          { id: 'design', icon: 'palette', label: 'Style', enabled: true, reason: '' },
          { id: 'layout', icon: 'space_dashboard', label: 'Layout', enabled: true, reason: '' },
          { id: 'data', icon: 'database', label: 'Data', enabled: caps.canEditDataBinding, reason: `Data binding not applicable to ${liveNode.type}` },
          { id: 'code', icon: 'code', label: 'HTML', enabled: caps.hasHtmlStudioSupport, reason: '' },
          { id: 'advanced', icon: 'tune', label: 'Adv', enabled: true, reason: '' },
        ] as Array<{ id: SidePanelTab; icon: string; label: string; enabled: boolean; reason: string }>).map((t) => {
          const isCurrent = activeSideTab === t.id && !editorState.isRightSidePanelCollapsed;
          return (
            <button
              key={t.id}
              type="button"
              disabled={!t.enabled}
              onClick={() => openInspectorTab(t.id)}
              title={t.enabled ? `Open ${t.label} panel in right inspector` : t.reason}
              className={`px-1.5 py-1 rounded text-[10px] font-semibold flex items-center gap-0.5 transition-colors ${
                !t.enabled
                  ? disabledCls
                  : isCurrent
                    ? 'bg-emerald-500 text-slate-950 font-bold cursor-pointer'
                    : 'text-slate-200 hover:bg-slate-700 cursor-pointer'
              }`}
            >
              <span className="material-symbols-outlined text-[13px] notranslate" translate="no">{t.icon}</span>
              {!isCompactCardNode && <span className="hidden lg:inline">{t.label}</span>}
            </button>
          );
        })}
      </div>

      {/* Typography Step & Color Controls — gated by capabilities */}
      <div className="flex items-center gap-0.5 bg-slate-900/90 px-1 py-0.5 rounded-lg border border-slate-700/80 shrink-0">
        <button
          type="button"
          disabled={!caps.hasTypography}
          onClick={() => handleFontSizeStep(-1)}
          className={`px-1 py-0.5 rounded text-[10px] font-bold ${caps.hasTypography ? 'bg-slate-800 hover:bg-slate-700 text-white cursor-pointer' : disabledCls}`}
          title={caps.hasTypography ? 'Decrease Text Size' : `Typography not applicable to ${liveNode.type}`}
        >
          A-
        </button>
        <span className="text-[10px] font-mono text-slate-300 px-0.5">{displayedFontSize}</span>
        <button
          type="button"
          disabled={!caps.hasTypography}
          onClick={() => handleFontSizeStep(1)}
          className={`px-1 py-0.5 rounded text-[10px] font-bold ${caps.hasTypography ? 'bg-slate-800 hover:bg-slate-700 text-white cursor-pointer' : disabledCls}`}
          title={caps.hasTypography ? 'Increase Text Size' : `Typography not applicable to ${liveNode.type}`}
        >
          A+
        </button>

        {/* Quick Text Color */}
        <label
          className={`inline-flex items-center px-0.5 ${caps.hasTypography ? 'cursor-pointer' : disabledCls}`}
          title={caps.hasTypography ? 'Quick Text Color' : `Text color not applicable to ${liveNode.type}`}
        >
          <span className="text-[10px] font-bold text-amber-300 mr-0.5">T</span>
          <input
            type="color"
            disabled={!caps.hasTypography}
            value={String(liveNode.styles?.textColor || liveNode.styles?.color || '#F8FAFC').startsWith('#') ? String(liveNode.styles?.textColor || liveNode.styles?.color) : '#F8FAFC'}
            onChange={(e) =>
              updateComponentStyles(
                currentPageId,
                liveNode.id,
                isCardLike
                  ? { textColor: e.target.value, color: e.target.value, headingColor: e.target.value }
                  : { textColor: e.target.value, color: e.target.value }
              )
            }
            className="w-4 h-4 rounded border border-slate-600 bg-transparent p-0"
          />
        </label>

        {/* Quick Link Color */}
        <label
          className={`inline-flex items-center px-0.5 ${caps.canEditLinks ? 'cursor-pointer' : disabledCls}`}
          title={caps.canEditLinks ? 'Quick Link Color' : `Links not applicable to ${liveNode.type}`}
        >
          <span className="text-[10px] font-bold text-emerald-300 mr-0.5">L</span>
          <input
            type="color"
            disabled={!caps.canEditLinks}
            value={String((liveNode.styles as any)?.linkColor || '#10B981').startsWith('#') ? String((liveNode.styles as any)?.linkColor) : '#10B981'}
            onChange={(e) => updateComponentStyles(currentPageId, liveNode.id, { linkColor: e.target.value } as any)}
            className="w-4 h-4 rounded border border-slate-600 bg-transparent p-0"
          />
        </label>

        {/* Quick Button BG */}
        <label
          className={`inline-flex items-center px-0.5 ${caps.canEditButtons ? 'cursor-pointer' : disabledCls}`}
          title={caps.canEditButtons ? 'Quick Button Color' : `Buttons not applicable to ${liveNode.type}`}
        >
          <span className="text-[10px] font-bold text-sky-300 mr-0.5">Btn</span>
          <input
            type="color"
            disabled={!caps.canEditButtons}
            value={String((liveNode.styles as any)?.ctaBgColor || '#10B981').startsWith('#') ? String((liveNode.styles as any)?.ctaBgColor) : '#10B981'}
            onChange={(e) => updateComponentStyles(currentPageId, liveNode.id, { ctaBgColor: e.target.value } as any)}
            className="w-4 h-4 rounded border border-slate-600 bg-transparent p-0"
          />
        </label>

        {/* Quick BG Fill */}
        <label
          className={`inline-flex items-center px-0.5 ${caps.canEditColors ? 'cursor-pointer' : disabledCls}`}
          title={caps.canEditColors ? 'Background / Fill Color' : `Fill not applicable to ${liveNode.type}`}
        >
          <span className="material-symbols-outlined text-[13px] text-emerald-400 notranslate" translate="no">format_color_fill</span>
          <input
            type="color"
            disabled={!caps.canEditColors}
            value={String(liveNode.styles?.cardBgColor || liveNode.styles?.backgroundColor || '#0F172A').startsWith('#') ? String(liveNode.styles?.cardBgColor || liveNode.styles?.backgroundColor) : '#0F172A'}
            onChange={(e) =>
              updateComponentStyles(
                currentPageId,
                liveNode.id,
                isCardLike
                  ? { backgroundColor: e.target.value, cardBgColor: e.target.value }
                  : { backgroundColor: e.target.value }
              )
            }
            className="w-4 h-4 rounded border border-slate-600 bg-transparent p-0"
          />
        </label>
      </div>

      {/* Text & Headings Quick Popover */}
      <div className="relative shrink-0">
        <button
          type="button"
          disabled={!caps.canEditHeading && !caps.canEditParagraph && !caps.canEditSlides}
          onClick={() => setIsTextFlyoutOpen((v) => !v)}
          className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 border transition-colors ${
            !caps.canEditHeading && !caps.canEditParagraph && !caps.canEditSlides
              ? `bg-slate-900 border-slate-800 text-slate-500 ${disabledCls}`
              : isTextFlyoutOpen
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold cursor-pointer'
                : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border-slate-700 cursor-pointer'
          }`}
          title={
            caps.canEditHeading || caps.canEditParagraph || caps.canEditSlides
              ? 'Quick Edit Heading, Paragraph & Slides'
              : `Text editing not applicable to ${liveNode.type}`
          }
        >
          <span className="material-symbols-outlined text-[14px] notranslate" translate="no">title</span>
          {!isCompactCardNode && <span className="hidden sm:inline">Text</span>}
        </button>

        {isTextFlyoutOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="fixed sm:absolute top-auto sm:top-full left-4 right-4 sm:left-0 sm:right-auto mt-2 w-auto sm:w-80 max-h-[65vh] overflow-y-auto bg-slate-950/95 backdrop-blur-xl border border-emerald-500/40 rounded-2xl p-3.5 shadow-2xl z-[9998] text-xs space-y-2.5 select-text"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-white text-xs">Quick Text &amp; Typography</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openInspectorTab('design')}
                  className="text-[10px] text-emerald-300 hover:underline cursor-pointer"
                >
                  Open Design →
                </button>
                <button
                  type="button"
                  onClick={() => setIsTextFlyoutOpen(false)}
                  className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm notranslate" translate="no">close</span>
                </button>
              </div>
            </div>

            {caps.canEditSlides && Array.isArray(liveNode.props?.slides) && liveNode.props.slides.length > 0 && (() => {
              const slidesArr = liveNode.props.slides as Array<Record<string, any>>;
              const safeIdx = activeToolbarSlideIdx % slidesArr.length;
              const curSlide = slidesArr[safeIdx] || {};
              const patchSlide = (patch: Record<string, any>) => {
                const nextSlides = slidesArr.map((s, idx) => (idx === safeIdx ? { ...s, ...patch } : s));
                updateComponentProps(currentPageId, liveNode.id, { slides: nextSlides });
              };
              return (
                <div className="space-y-1.5 p-2 rounded-xl bg-slate-900 border border-emerald-500/30">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-emerald-300">Slide {safeIdx + 1}</span>
                    <div className="flex gap-1">
                      {slidesArr.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveToolbarSlideIdx(idx)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                            safeIdx === idx ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={curSlide.title || ''}
                    onChange={(e) => patchSlide({ title: e.target.value })}
                    placeholder="Slide heading..."
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    value={curSlide.subtitle || ''}
                    onChange={(e) => patchSlide({ subtitle: e.target.value })}
                    placeholder="Slide paragraph..."
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white resize-none"
                  />
                </div>
              );
            })()}

            {caps.canEditHeading && (
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold text-slate-400 block">Heading / Title</label>
                <input
                  type="text"
                  value={liveNode.props?.title ?? liveNode.props?.headline ?? liveNode.props?.heading ?? liveNode.props?.logoText ?? liveNode.props?.brandName ?? liveNode.props?.message ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const patch: Record<string, any> = {};
                    if (liveNode.props?.headline !== undefined || liveNode.type === 'hero') patch.headline = val;
                    if (liveNode.props?.title !== undefined || liveNode.type === 'hero') patch.title = val;
                    if (liveNode.props?.heading !== undefined) patch.heading = val;
                    if (liveNode.props?.logoText !== undefined) patch.logoText = val;
                    if (liveNode.props?.brandName !== undefined) patch.brandName = val;
                    if (liveNode.props?.message !== undefined && liveNode.type === 'announcement-bar') patch.message = val;
                    if (Object.keys(patch).length === 0) patch.title = val;
                    updateComponentProps(currentPageId, liveNode.id, patch);
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
                />
              </div>
            )}

            {caps.canEditParagraph && (
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold text-slate-400 block">Paragraph / Subheading</label>
                <textarea
                  rows={2}
                  value={liveNode.props?.subtitle ?? liveNode.props?.subheadline ?? liveNode.props?.description ?? liveNode.props?.tagline ?? liveNode.props?.col1Subheading ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const patch: Record<string, any> = {};
                    if (liveNode.props?.subheadline !== undefined || liveNode.type === 'hero') patch.subheadline = val;
                    if (liveNode.props?.subtitle !== undefined || liveNode.type === 'hero') patch.subtitle = val;
                    if (liveNode.props?.description !== undefined) patch.description = val;
                    if (liveNode.props?.tagline !== undefined || liveNode.type === 'footer') patch.tagline = val;
                    if (liveNode.props?.col1Subheading !== undefined || liveNode.type === 'footer') patch.col1Subheading = val;
                    if (Object.keys(patch).length === 0) patch.subtitle = val;
                    updateComponentProps(currentPageId, liveNode.id, patch);
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white resize-none"
                />
              </div>
            )}

            {/* Quick Individual P & Heading Size Controls */}
            {caps.canEditParagraph && (
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">P Size</span>
                  <input
                    type="text"
                    value={String((liveNode.styles as any)?.pSize || '')}
                    onChange={(e) => updateComponentStyles(currentPageId, liveNode.id, { pSize: e.target.value } as any)}
                    placeholder="14px"
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-white"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">P Color</span>
                  <input
                    type="color"
                    value={String((liveNode.styles as any)?.pColor || '#94A3B8').startsWith('#') ? String((liveNode.styles as any)?.pColor) : '#94A3B8'}
                    onChange={(e) => updateComponentStyles(currentPageId, liveNode.id, { pColor: e.target.value } as any)}
                    className="w-full h-7 rounded border border-slate-700 bg-transparent cursor-pointer p-0"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Location Quick Shortcut (ONLY enabled for contact-form / map / store-locator) */}
      {caps.canEditLocation && (
        <button
          type="button"
          onClick={() => openInspectorTab('content')}
          className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/50 text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
          title="Open Seller Location, Auto GPS & Reverse Geocode Studio"
        >
          <span className="material-symbols-outlined text-[13px] notranslate" translate="no">my_location</span>
          <span className="hidden sm:inline">Location / GPS</span>
        </button>
      )}

      {/* Icon Gallery Quick Picker — gated by capability */}
      {!isCompactCardNode && (
        <button
          type="button"
          disabled={!caps.hasIconSupport}
          onClick={() => {
            editorState.openIconGalleryModal((pickedIcon) => {
              updateComponentProps(currentPageId, liveNode.id, { icon: pickedIcon });
            });
          }}
          className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 border shrink-0 ${
            caps.hasIconSupport
              ? 'bg-slate-800 hover:bg-slate-700 text-amber-200 border-slate-700 cursor-pointer'
              : `bg-slate-900 border-slate-800 text-slate-500 ${disabledCls}`
          }`}
          title={caps.hasIconSupport ? 'Open Icon Gallery' : `Icons not applicable to ${liveNode.type}`}
        >
          <span className="material-symbols-outlined text-[14px] notranslate" translate="no">category</span>
          <span className="hidden xl:inline">Icons</span>
        </button>
      )}

      {/* Shape & Alignment Popover (or inline buttons) */}
      <div className="relative shrink-0">
        <button
          type="button"
          disabled={!caps.canEditShape && !caps.canEditAlignment && !caps.canEditPadding}
          onClick={() => setIsCardMoreOpen((v) => !v)}
          className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 border transition-colors ${
            !caps.canEditShape && !caps.canEditAlignment && !caps.canEditPadding
              ? `bg-slate-900 border-slate-800 text-slate-500 ${disabledCls}`
              : isCardMoreOpen
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 cursor-pointer'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700 cursor-pointer'
          }`}
          title="Shape, Alignment & Padding"
        >
          <span className="material-symbols-outlined text-[14px] notranslate" translate="no">rounded_corner</span>
          <span className="hidden xl:inline">More</span>
        </button>

        {isCardMoreOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-full right-0 mt-1.5 w-60 bg-slate-950 border border-emerald-400/60 rounded-xl p-2.5 shadow-2xl z-[9998] space-y-2 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-1">
              <span className="font-bold text-emerald-300 text-[10px] uppercase">Quick Layout</span>
              <button type="button" onClick={() => setIsCardMoreOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <span className="material-symbols-outlined text-sm notranslate" translate="no">close</span>
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[
                { radius: '9999px', label: 'Pill' },
                { radius: '12px', label: 'Round' },
                { radius: '0px', label: 'Square' },
                { radius: '50%', label: 'Circle' },
              ].map((shape) => (
                <button
                  key={shape.label}
                  type="button"
                  disabled={!caps.canEditShape}
                  onClick={() =>
                    updateComponentStyles(currentPageId, liveNode.id, {
                      borderRadius: shape.radius,
                      ...(isCardLike ? { cardRadius: shape.radius } : {}),
                    })
                  }
                  className={`px-1 py-1 rounded text-[10px] border ${
                    !caps.canEditShape
                      ? disabledCls
                      : activeRadius === shape.radius
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 cursor-pointer'
                        : 'bg-slate-900 border-slate-700 text-slate-200 cursor-pointer'
                  }`}
                >
                  {shape.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(['left', 'center', 'right'] as const).map((al) => (
                <button
                  key={al}
                  type="button"
                  disabled={!caps.canEditAlignment}
                  onClick={() => {
                    updateComponentStyles(currentPageId, liveNode.id, { textAlign: al });
                    if (isCardLike) updateComponentProps(currentPageId, liveNode.id, { cardTextAlign: al });
                  }}
                  className={`px-1 py-1 rounded text-[10px] capitalize border ${
                    !caps.canEditAlignment
                      ? disabledCls
                      : activeAlign === al
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 cursor-pointer'
                        : 'bg-slate-900 border-slate-700 text-slate-200 cursor-pointer'
                  }`}
                >
                  {al}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[
                { label: 'S', val: '8px 12px' },
                { label: 'M', val: '16px 20px' },
                { label: 'L', val: '24px 32px' },
                { label: 'XL', val: '40px 48px' },
              ].map((pad) => (
                <button
                  key={pad.label}
                  type="button"
                  disabled={!caps.canEditPadding}
                  onClick={() =>
                    updateComponentStyles(
                      currentPageId,
                      liveNode.id,
                      isCardLike ? { padding: pad.val, cardPadding: pad.val } : { padding: pad.val }
                    )
                  }
                  className={`px-1 py-1 rounded text-[10px] font-mono border ${
                    !caps.canEditPadding
                      ? disabledCls
                      : activePadding === pad.val
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 cursor-pointer'
                        : 'bg-slate-900 border-slate-700 text-slate-200 cursor-pointer'
                  }`}
                >
                  {pad.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Placement: Insert Before / After, Move Up / Down, Duplicate, Delete, Collapse */}
      <div className="flex items-center gap-0.5 shrink-0 ml-auto">
        {!isCompactCardNode && (
          <button
            type="button"
            onClick={() => {
              const curPage = builderState.blueprint.pages.find((p) => p.id === currentPageId) || builderState.blueprint.pages[0];
              const placement = findNodeParentAndIndex(curPage?.sections || [], liveNode.id);
              editorState.openAddSectionModal({
                parentId: placement?.parentId ?? null,
                targetIndex: placement ? placement.index + 1 : undefined,
              });
            }}
            className="px-1.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-emerald-300 border border-slate-700 cursor-pointer"
            title="Insert Section Below"
          >
            + After
          </button>
        )}
        <button
          type="button"
          disabled={!caps.canReorder}
          onClick={() => moveComponentUp(currentPageId, liveNode.id)}
          className={`p-1 rounded-lg bg-slate-800 border border-slate-700 ${caps.canReorder ? 'hover:bg-slate-700 text-white cursor-pointer' : disabledCls}`}
          title="Move Up"
        >
          <span className="material-symbols-outlined text-[15px] notranslate" translate="no">arrow_upward</span>
        </button>
        <button
          type="button"
          disabled={!caps.canReorder}
          onClick={() => moveComponentDown(currentPageId, liveNode.id)}
          className={`p-1 rounded-lg bg-slate-800 border border-slate-700 ${caps.canReorder ? 'hover:bg-slate-700 text-white cursor-pointer' : disabledCls}`}
          title="Move Down"
        >
          <span className="material-symbols-outlined text-[15px] notranslate" translate="no">arrow_downward</span>
        </button>
        <button
          type="button"
          onClick={() => duplicateComponent(currentPageId, liveNode.id)}
          className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 cursor-pointer"
          title="Duplicate"
        >
          <span className="material-symbols-outlined text-[15px] notranslate" translate="no">content_copy</span>
        </button>
        <button
          type="button"
          disabled={!caps.canReorder}
          onClick={() => removeComponent(currentPageId, liveNode.id)}
          className={`p-1 rounded-lg bg-rose-950 border border-rose-500/40 ${caps.canReorder ? 'hover:bg-rose-800 text-rose-200 cursor-pointer' : disabledCls}`}
          title="Delete"
        >
          <span className="material-symbols-outlined text-[15px] notranslate" translate="no">delete</span>
        </button>
        <button
          type="button"
          onClick={() => setIsCollapsed(true)}
          className="p-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer"
          title="Collapse Toolbar (Unobstructed View)"
        >
          <span className="material-symbols-outlined text-[15px] notranslate" translate="no">unfold_less</span>
        </button>
      </div>
    </div>
  );
};
