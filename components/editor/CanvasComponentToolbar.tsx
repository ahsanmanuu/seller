'use client';

import React from 'react';
import { ComponentNode } from '@/lib/schemas/blueprint';
import { useBuilderStore, findNodeParentAndIndex } from '@/stores/builder-store';
import { useEditorStore } from '@/stores/editor-store';

export interface CanvasComponentToolbarProps {
  node: ComponentNode;
  label: string;
}

export const CanvasComponentToolbar: React.FC<CanvasComponentToolbarProps> = ({
  node: initialNode,
  label,
}) => {
  const isSSR = typeof window === 'undefined';
  const builderState = isSSR ? useBuilderStore.getState() : useBuilderStore();
  const editorState = isSSR ? useEditorStore.getState() : useEditorStore();

  const currentPageId = builderState.currentPageId;
  const node = builderState.findComponent(initialNode.id, currentPageId) || initialNode;
  const liveNode = node;
  const updateComponentStyles = builderState.updateComponentStyles;
  const duplicateComponent = builderState.duplicateComponent;
  const removeComponent = builderState.removeComponent;
  const moveComponentUp = builderState.moveComponentUp;
  const moveComponentDown = builderState.moveComponentDown;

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

  const setSidePanelTab = editorState.setSidePanelTab;
  const setRightSidePanelCollapsed = editorState.setRightSidePanelCollapsed;
  const [isTextFlyoutOpen, setIsTextFlyoutOpen] = React.useState(false);
  const [isCardMoreOpen, setIsCardMoreOpen] = React.useState(false);
  const [activeToolbarSlideIdx, setActiveToolbarSlideIdx] = React.useState(0);

  // Handle font size step adjustments (A- / A+)
  const handleFontSizeStep = (delta: -1 | 1) => {
    const currentVal = String((isCardLike ? liveNode.styles?.h3Size : undefined) || liveNode.styles?.fontSize || '16px');
    let nextVal = currentVal;

    if (currentVal.endsWith('rem')) {
      const num = parseFloat(currentVal);
      const step = delta * 0.125;
      const nextNum = Math.max(0.625, Math.min(4, num + step));
      nextVal = `${Number(nextNum.toFixed(3))}rem`;
    } else {
      const num = parseInt(currentVal, 10) || 16;
      const step = delta * 2;
      const nextNum = Math.max(10, Math.min(72, num + step));
      nextVal = `${nextNum}px`;
    }

    updateComponentStyles(
      currentPageId,
      liveNode.id,
      isCardLike ? { fontSize: nextVal, h3Size: nextVal } : { fontSize: nextVal }
    );
  };

  // Open right side panel in specific tab
  const openInspectorTab = (tab: 'content' | 'design') => {
    setRightSidePanelCollapsed(false);
    setSidePanelTab(tab);
  };

  const activeRadius = liveNode.styles?.cardRadius || liveNode.styles?.borderRadius || '';
  const activePadding = (isCardLike ? liveNode.styles?.cardPadding : undefined) || liveNode.styles?.padding || '';
  const activeAlign = (isCardLike ? liveNode.props?.cardTextAlign : undefined) || liveNode.styles?.textAlign || '';

  return (
    <div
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
        borderColor: 'rgba(52, 211, 153, 0.9)',
        isolation: 'isolate',
      }}
      className={`sovereign-canvas-toolbar z-[9995] bg-slate-950 text-white border-2 border-emerald-400/90 rounded-xl shadow-[0_14px_40px_rgba(0,0,0,0.78)] ring-1 ring-white/20 select-none text-xs ${
        isCompactCardNode
          ? 'absolute bottom-[calc(100%+6px)] left-0 w-max max-w-[min(92vw,720px)] flex flex-nowrap items-center gap-1 px-2 py-1.5 whitespace-nowrap'
          : 'sticky top-2 left-2 mx-2 mb-2 w-fit max-w-[calc(100%-16px)] flex flex-wrap items-center gap-1.5 sm:gap-2 px-3 py-2'
      }`}
      role="toolbar"
      aria-label="Component canvas action toolbar"
    >
      {/* Drag Handle for Canvas Reordering */}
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
          className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 hover:text-emerald-300 cursor-grab active:cursor-grabbing flex items-center shrink-0"
          title="Drag to reorder or drop into a container"
        >
          <span className="material-symbols-outlined text-base notranslate" translate="no">drag_indicator</span>
        </span>
      )}

      {/* Component Type & Label Badge */}
      <span
        style={{ backgroundColor: '#064E3B', color: '#A7F3D0', borderColor: 'rgba(52, 211, 153, 0.6)' }}
        className="font-bold text-xs text-emerald-200 uppercase tracking-wider px-2.5 py-1 rounded-lg bg-emerald-950 border border-emerald-400/60 shrink-0"
      >
        {label}
      </span>

      {/* Edit Properties Trigger */}
      <button
        type="button"
        onClick={() => openInspectorTab('content')}
        style={{ backgroundColor: '#1E293B', color: '#F8FAFC', borderColor: '#334155' }}
        className="px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 text-white transition-colors cursor-pointer border border-slate-700"
        title="Edit Content & Properties"
      >
        <span className="material-symbols-outlined text-[15px] notranslate" translate="no">edit</span>
        <span className="hidden sm:inline">Edit</span>
      </button>

      {/* Style & Design Trigger */}
      <button
        type="button"
        onClick={() => openInspectorTab('design')}
        style={{ backgroundColor: '#1E293B', color: '#F8FAFC', borderColor: '#334155' }}
        className="px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 text-white transition-colors cursor-pointer border border-slate-700"
        title="Custom Styling & Design"
      >
        <span className="material-symbols-outlined text-[15px] notranslate" translate="no">palette</span>
        <span className="hidden sm:inline">Style</span>
      </button>

      {/* Quick Font Resize (A- / A+) & Inline Color Controls */}
      <div
        style={{ backgroundColor: '#0F172A', borderColor: '#334155' }}
        className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg border border-slate-700"
      >
        <button
          type="button"
          onClick={() => handleFontSizeStep(-1)}
          style={{ backgroundColor: '#1E293B', color: '#F8FAFC' }}
          className="px-1.5 py-1 rounded text-[11px] font-bold hover:bg-slate-700 cursor-pointer"
          title="Decrease Text Size"
        >
          A-
        </button>
        <span style={{ color: '#94A3B8' }} className="text-[10px] font-mono px-0.5">
          {String(liveNode.styles?.fontSize || '16px')}
        </span>
        <button
          type="button"
          onClick={() => handleFontSizeStep(1)}
          style={{ backgroundColor: '#1E293B', color: '#F8FAFC' }}
          className="px-1.5 py-1 rounded text-[11px] font-bold hover:bg-slate-700 cursor-pointer"
          title="Increase Text Size"
        >
          A+
        </button>
        <label className="inline-flex items-center cursor-pointer ml-0.5" title="Quick Text Color">
          <span style={{ color: '#CBD5E1' }} className="text-[10px] font-bold mr-1">T</span>
          <input
            type="color"
            value={String(liveNode.styles?.textColor || liveNode.styles?.color || '#F8FAFC').startsWith('#') ? String(liveNode.styles?.textColor || liveNode.styles?.color) : '#F8FAFC'}
            onChange={(e) => updateComponentStyles(currentPageId, liveNode.id, { textColor: e.target.value, color: e.target.value })}
            className="w-5 h-5 rounded border border-slate-600 bg-transparent cursor-pointer p-0"
          />
        </label>
        <label className="inline-flex items-center cursor-pointer ml-0.5" title="Quick Link Color">
          <span style={{ color: '#34D399' }} className="text-[10px] font-bold mr-1">L</span>
          <input
            type="color"
            value={String((liveNode.styles as any)?.linkColor || '#10B981').startsWith('#') ? String((liveNode.styles as any)?.linkColor) : '#10B981'}
            onChange={(e) => updateComponentStyles(currentPageId, liveNode.id, { linkColor: e.target.value } as any)}
            className="w-5 h-5 rounded border border-slate-600 bg-transparent cursor-pointer p-0"
          />
        </label>
        <label className="inline-flex items-center cursor-pointer ml-0.5" title="Quick Button Background Color">
          <span style={{ color: '#FBBF24' }} className="text-[10px] font-bold mr-1">Btn</span>
          <input
            type="color"
            value={String((liveNode.styles as any)?.ctaBgColor || '#10B981').startsWith('#') ? String((liveNode.styles as any)?.ctaBgColor) : '#10B981'}
            onChange={(e) => updateComponentStyles(currentPageId, liveNode.id, { ctaBgColor: e.target.value } as any)}
            className="w-5 h-5 rounded border border-slate-600 bg-transparent cursor-pointer p-0"
          />
        </label>
      </div>

      {/* Quick Text & Headings Editor Trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsTextFlyoutOpen(!isTextFlyoutOpen)}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border ${isTextFlyoutOpen ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold' : 'bg-slate-800/90 hover:bg-slate-700 text-emerald-300 border-slate-700'
            }`}
          title="Quick Edit Headings, Subheadings & Texts on Canvas"
        >
          <span className="material-symbols-outlined text-[15px] notranslate" translate="no">title</span>
          {!isCompactCardNode && <span className="hidden sm:inline">Text &amp; Headings</span>}
        </button>

        {/* Floating Quick Text Editor Popover */}
        {isTextFlyoutOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-full left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 mt-2 w-72 sm:w-80 max-w-[calc(100vw-32px)] max-h-[70vh] overflow-y-auto bg-slate-950/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl p-3.5 shadow-2xl z-[9999] text-xs space-y-2.5 animate-in fade-in zoom-in-95 select-text"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                <span className="material-symbols-outlined text-sm text-emerald-400 notranslate" translate="no">edit_note</span>
                <span>Canvas Text &amp; Headings</span>
              </div>
              <button
                type="button"
                onClick={() => setIsTextFlyoutOpen(false)}
                className="text-slate-400 hover:text-white text-xs p-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm notranslate" translate="no">close</span>
              </button>
            </div>

            {/* Carousel Active Slide Quick Editor */}
            {liveNode.type === 'carousel' && Array.isArray(liveNode.props?.slides) && liveNode.props.slides.length > 0 && (() => {
              const slidesArr = liveNode.props.slides as Array<Record<string, any>>;
              const safeIdx = activeToolbarSlideIdx % slidesArr.length;
              const curSlide = slidesArr[safeIdx] || {};
              const patchSlide = (patch: Record<string, any>) => {
                const nextSlides = slidesArr.map((s, idx) => (idx === safeIdx ? { ...s, ...patch } : s));
                builderState.updateComponentProps(currentPageId, liveNode.id, { slides: nextSlides });
              };
              return (
                <div className="space-y-2 p-2.5 rounded-xl bg-slate-900/90 border border-emerald-500/40">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] uppercase font-bold text-emerald-300 tracking-wider">
                      Edit Slide {safeIdx + 1}
                    </span>
                    <div className="flex items-center gap-1 flex-wrap">
                      {slidesArr.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveToolbarSlideIdx(idx)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer border ${
                            safeIdx === idx
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-400 block">Slide Title</label>
                    <input
                      type="text"
                      value={curSlide.title || ''}
                      onChange={(e) => patchSlide({ title: e.target.value })}
                      placeholder="Slide heading..."
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-400 block">Slide Subtitle</label>
                    <textarea
                      rows={2}
                      value={curSlide.subtitle || ''}
                      onChange={(e) => patchSlide({ subtitle: e.target.value })}
                      placeholder="Slide description..."
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white outline-none focus:border-emerald-500 resize-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-400 block">Badge (Optional)</label>
                      <input
                        type="text"
                        value={curSlide.badgeText || ''}
                        onChange={(e) => patchSlide({ badgeText: e.target.value })}
                        placeholder="e.g. Featured"
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-400 block">Button Text</label>
                      <input
                        type="text"
                        value={curSlide.ctaText || ''}
                        onChange={(e) => patchSlide({ ctaText: e.target.value })}
                        placeholder="Explore..."
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Heading / Title */}
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                Heading / Title
              </label>
              <input
                type="text"
                value={node.props?.title ?? node.props?.headline ?? node.props?.heading ?? node.props?.name ?? node.props?.logoText ?? node.props?.brandName ?? node.props?.message ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const patch: Record<string, any> = {};
                  if (node.props?.headline !== undefined || node.type === 'hero' || node.type === 'image-with-text') patch.headline = val;
                  if (node.props?.title !== undefined || node.type === 'hero' || node.type === 'image-with-text') patch.title = val;
                  if (node.props?.name !== undefined || node.type === 'product-card') patch.name = val;
                  if (node.props?.heading !== undefined) patch.heading = val;
                  if (node.props?.logoText !== undefined) patch.logoText = val;
                  if (node.props?.brandName !== undefined) patch.brandName = val;
                  if (node.props?.message !== undefined && node.type === 'announcement-bar') patch.message = val;
                  if (Object.keys(patch).length === 0) patch.title = val;
                  builderState.updateComponentProps(currentPageId, node.id, patch);
                }}
                placeholder="Enter heading..."
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>

            {/* Subheading / Subtitle */}
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                Subheading / Subtitle
              </label>
              <textarea
                rows={2}
                value={node.props?.subtitle ?? node.props?.subheadline ?? node.props?.description ?? node.props?.subheading ?? node.props?.brandTagline ?? node.props?.tagline ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const patch: Record<string, any> = {};
                  if (node.props?.subheadline !== undefined || node.type === 'hero') patch.subheadline = val;
                  if (node.props?.subtitle !== undefined || node.type === 'hero') patch.subtitle = val;
                  if (node.props?.description !== undefined || node.type === 'image-with-text') patch.description = val;
                  if (node.props?.subheading !== undefined) patch.subheading = val;
                  if (node.props?.brandTagline !== undefined) patch.brandTagline = val;
                  if (node.props?.tagline !== undefined) patch.tagline = val;
                  if (Object.keys(patch).length === 0) patch.subtitle = val;
                  builderState.updateComponentProps(currentPageId, node.id, patch);
                }}
                placeholder="Enter subheading..."
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500 resize-none"
              />
            </div>

            {/* Announcement / Message (if present or applicable) */}
            {(node.props?.message !== undefined || node.type === 'announcement-bar') && (
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold text-amber-400 tracking-wider block">
                  Announcement Ticker Text
                </label>
                <input
                  type="text"
                  value={node.props?.message || ''}
                  onChange={(e) => builderState.updateComponentProps(currentPageId, node.id, { message: e.target.value })}
                  placeholder="Enter announcement text..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
                />
              </div>
            )}

            {/* Rich Text / Body Content (if present or rich-text) */}
            {(node.props?.content !== undefined || node.props?.body !== undefined || node.type === 'rich-text') && (
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold text-sky-400 tracking-wider block">
                  Body / Rich Content
                </label>
                <textarea
                  rows={2}
                  value={node.props?.content ?? node.props?.body ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const patch: Record<string, any> = { content: val };
                    if (node.props?.body !== undefined) patch.body = val;
                    builderState.updateComponentProps(currentPageId, node.id, patch);
                  }}
                  placeholder="Enter body content..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500 resize-none"
                />
              </div>
            )}

            {/* Banner / Hero Image URL Quick Editor */}
            {(node.type === 'hero' || node.type === 'image-with-text' || node.props?.imageUrl !== undefined || node.props?.backgroundUrl !== undefined) && (
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider block">
                  Banner / Image URL
                </label>
                <input
                  type="text"
                  value={node.props?.imageUrl || node.props?.backgroundUrl || node.props?.bannerUrl || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    builderState.updateComponentProps(currentPageId, node.id, {
                      imageUrl: val,
                      backgroundUrl: val,
                      bannerUrl: val,
                    });
                  }}
                  placeholder="https://... or /uploads/..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-white outline-none focus:border-emerald-500"
                />
              </div>
            )}

            {/* Badge / Pill Text */}
            {(node.props?.badgeText !== undefined || node.props?.badge !== undefined) && (
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold text-purple-400 tracking-wider block">
                  Badge / Tag Text
                </label>
                <input
                  type="text"
                  value={node.props?.badgeText ?? node.props?.badge ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    builderState.updateComponentProps(currentPageId, node.id, {
                      badgeText: val,
                      badge: val,
                    });
                  }}
                  placeholder="e.g. 50% Off / Handcrafted"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
                />
              </div>
            )}

            {/* CTA Button Text */}
            {(node.props?.primaryCtaText !== undefined || node.props?.ctaText !== undefined || node.props?.buttonText !== undefined || node.props?.label !== undefined || node.type === 'button') && (
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider block">
                  Button Action Label
                </label>
                <input
                  type="text"
                  value={node.props?.ctaText ?? node.props?.primaryCtaText ?? node.props?.buttonText ?? node.props?.label ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const patch: Record<string, any> = {};
                    if (node.props?.primaryCtaText !== undefined || node.type === 'hero') patch.primaryCtaText = val;
                    if (node.props?.ctaText !== undefined || node.type === 'hero') patch.ctaText = val;
                    if (node.props?.buttonText !== undefined || node.type === 'button') patch.buttonText = val;
                    if (node.props?.label !== undefined || node.type === 'button') patch.label = val;
                    if (Object.keys(patch).length === 0) patch.ctaText = val;
                    builderState.updateComponentProps(currentPageId, node.id, patch);
                  }}
                  placeholder="e.g. Shop Collection →"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
                />
              </div>
            )}

            {/* Quick Heading Level (H1-H6), Text Decoration & Width/Height Resize */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase font-bold text-slate-400">Text Style</span>
                <div className="flex gap-1">
                  {[
                    { key: 'underline', label: 'U', cls: 'underline', title: 'Underline' },
                    { key: 'line-through', label: 'S', cls: 'line-through', title: 'Strikethrough' },
                    { key: 'overline', label: 'O', cls: 'overline', title: 'Overline' },
                  ].map((dec) => {
                    const active = (liveNode.styles as any)?.textDecoration === dec.key;
                    return (
                      <button
                        key={dec.key}
                        type="button"
                        title={dec.title}
                        onClick={() =>
                          updateComponentStyles(currentPageId, liveNode.id, {
                            textDecoration: active ? 'none' : dec.key,
                          } as any)
                        }
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${dec.cls} ${
                          active
                            ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                            : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-emerald-500'
                        }`}
                      >
                        {dec.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    title="Toggle Italic"
                    onClick={() =>
                      updateComponentStyles(currentPageId, liveNode.id, {
                        fontStyle: liveNode.styles?.fontStyle === 'italic' ? 'normal' : 'italic',
                      })
                    }
                    className={`px-2 py-0.5 rounded text-[10px] font-bold italic border cursor-pointer ${
                      liveNode.styles?.fontStyle === 'italic'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-emerald-500'
                    }`}
                  >
                    I
                  </button>
                  <button
                    type="button"
                    title="Toggle UPPERCASE"
                    onClick={() =>
                      updateComponentStyles(currentPageId, liveNode.id, {
                        textTransform: liveNode.styles?.textTransform === 'uppercase' ? 'none' : 'uppercase',
                      })
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                      liveNode.styles?.textTransform === 'uppercase'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-emerald-500'
                    }`}
                  >
                    TT
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase font-bold text-slate-400">Heading Level</span>
                <div className="flex gap-1">
                  {(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => builderState.updateComponentProps(currentPageId, liveNode.id, { headingTag: t })}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border cursor-pointer ${
                        liveNode.props?.headingTag === t
                          ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase font-bold text-slate-400">Quick Resize</span>
                <div className="flex gap-1">
                  {['50%', '75%', '100%'].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => updateComponentStyles(currentPageId, node.id, { width: w })}
                      className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[9px] font-mono text-slate-200 hover:border-emerald-500 cursor-pointer"
                    >
                      {w}
                    </button>
                  ))}
                  {['auto', '320px'].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => updateComponentStyles(currentPageId, node.id, { minHeight: h === 'auto' ? '' : h })}
                      className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[9px] font-mono text-emerald-300 hover:border-emerald-500 cursor-pointer"
                    >
                      H:{h}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Header Menu Animation Quick Switcher */}
      {node.type === 'header' && (
        <div className="flex items-center gap-1 bg-slate-950/70 p-0.5 rounded-lg border border-slate-800 text-[10px]">
          <span className="text-slate-400 font-semibold px-1">Menu Anim:</span>
          <select
            value={node.props?.menuAnimation || 'hover-lift'}
            onChange={(e) => builderState.updateComponentProps(currentPageId, node.id, { menuAnimation: e.target.value })}
            className="bg-slate-900 text-emerald-400 font-semibold rounded px-1.5 py-0.5 outline-none cursor-pointer border border-slate-700"
          >
            <option value="none">None</option>
            <option value="hover-lift">Hover Lift</option>
            <option value="hover-glow">Pulse Glow</option>
            <option value="underline-slide">Underline</option>
            <option value="pulse">Pulse</option>
            <option value="bounce-sm">Bounce</option>
            <option value="magnetic-scale">Magnetic</option>
          </select>
        </div>
      )}

      {/* HTML / Code Editor Trigger for Bootstrap / Custom Elements */}
      {(node.type === 'bootstrap-element' || node.type === 'custom-html' || node.props?.hasHtmlOverride) && (
        <button
          type="button"
          onClick={() => {
            setRightSidePanelCollapsed(false);
            setSidePanelTab('code');
          }}
          className="px-2.5 py-1.5 rounded-lg bg-amber-500/25 hover:bg-amber-500/35 text-amber-200 text-xs font-mono font-bold flex items-center gap-1.5 border border-amber-400/60 transition-colors cursor-pointer"
          title="Edit HTML / CSS / JS Code"
        >
          <span>&lt;/&gt;</span>
          <span>HTML Code</span>
        </button>
      )}

      {/* Icon Gallery Quick Picker */}
      {!isCompactCardNode && (
      <button
        type="button"
        onClick={() => {
          editorState.openIconGalleryModal((pickedIcon) => {
            if (liveNode.props?.icon !== undefined) {
              builderState.updateComponentProps(currentPageId, liveNode.id, { icon: pickedIcon });
            } else if (liveNode.props?.badgeText !== undefined) {
              const cleaned = liveNode.props.badgeText.replace(/^[\p{Emoji}\s]+/u, '');
              builderState.updateComponentProps(currentPageId, liveNode.id, { badgeText: `${pickedIcon} ${cleaned}`.trim() });
            } else if (liveNode.props?.label !== undefined) {
              const cleaned = liveNode.props.label.replace(/^[\p{Emoji}\s]+/u, '');
              builderState.updateComponentProps(currentPageId, liveNode.id, { label: `${pickedIcon} ${cleaned}`.trim() });
            } else if (liveNode.props?.title !== undefined) {
              const cleaned = liveNode.props.title.replace(/^[\p{Emoji}\s]+/u, '');
              builderState.updateComponentProps(currentPageId, liveNode.id, { title: `${pickedIcon} ${cleaned}`.trim() });
            } else {
              builderState.updateComponentProps(currentPageId, liveNode.id, { icon: pickedIcon });
            }
          });
        }}
        className="px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 text-amber-200 transition-colors cursor-pointer border border-slate-700"
        title="Open Icon & Badge Gallery"
      >
        <span className="material-symbols-outlined text-[15px] notranslate" translate="no">category</span>
        <span className="hidden sm:inline">Icons</span>
      </button>
      )}

      {/* Header Actions Quick Customizer (Search Box, Cart, Sign In, Wishlist) */}
      {node.type === 'header' && (
        <>
          <div className="w-px h-4 bg-slate-700/80 mx-0.5" />
          <div className="flex items-center gap-0.5 bg-slate-950/70 p-0.5 rounded-lg border border-slate-800">
            {/* Search Box Trigger */}
            <button
              type="button"
              onClick={() => {
                editorState.openIconGalleryModal((picked) => {
                  builderState.updateComponentProps(currentPageId, node.id, { searchIcon: picked });
                }, node.props?.searchIcon || 'search');
              }}
              className="px-1.5 py-0.5 rounded hover:bg-slate-800 text-[10px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
              title="Change Search Icon from Gallery (Click to pick icon)"
            >
              {/^[a-z0-9_]+$/i.test((node.props?.searchIcon || 'search').trim()) ? (
                <span className="material-symbols-outlined text-xs notranslate" translate="no">{node.props?.searchIcon || 'search'}</span>
              ) : (
                <span>{node.props?.searchIcon || '🔍'}</span>
              )}
              <span className="hidden md:inline">Search</span>
            </button>

            {/* Transparent Search Box Toggle */}
            <button
              type="button"
              onClick={() => {
                const current = node.props?.searchTransparent !== false;
                builderState.updateComponentProps(currentPageId, node.id, { searchTransparent: !current });
              }}
              className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer transition-colors flex items-center gap-1 ${node.props?.searchTransparent !== false
                  ? 'bg-emerald-500/20 text-emerald-400 font-bold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              title="Toggle Search Box Transparency (No Fill vs Solid Box)"
            >
              <span className="material-symbols-outlined text-xs notranslate" translate="no">
                {node.props?.searchTransparent !== false ? 'check_box_outline_blank' : 'check_box'}
              </span>
              <span>{node.props?.searchTransparent !== false ? 'Clear' : 'Box'}</span>
            </button>

            {/* Sign In Button Trigger */}
            <button
              type="button"
              onClick={() => {
                editorState.openIconGalleryModal((picked) => {
                  builderState.updateComponentProps(currentPageId, node.id, { signInIcon: picked });
                }, node.props?.signInIcon || 'person');
              }}
              className="px-1.5 py-0.5 rounded hover:bg-slate-800 text-[10px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
              title="Change Sign In Icon from Gallery (Click to pick icon)"
            >
              {/^[a-z0-9_]+$/i.test((node.props?.signInIcon || 'person').trim()) ? (
                <span className="material-symbols-outlined text-xs notranslate" translate="no">{node.props?.signInIcon || 'person'}</span>
              ) : (
                <span>{node.props?.signInIcon || '👤'}</span>
              )}
              <span className="hidden md:inline">Sign In</span>
            </button>

            {/* Cart Button Trigger */}
            <button
              type="button"
              onClick={() => {
                editorState.openIconGalleryModal((picked) => {
                  builderState.updateComponentProps(currentPageId, node.id, { cartIcon: picked });
                }, node.props?.cartIcon || 'shopping_cart');
              }}
              className="px-1.5 py-0.5 rounded hover:bg-slate-800 text-[10px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
              title="Change Cart Icon from Gallery (Click to pick icon)"
            >
              {/^[a-z0-9_]+$/i.test((node.props?.cartIcon || 'shopping_cart').trim()) ? (
                <span className="material-symbols-outlined text-xs notranslate" translate="no">{node.props?.cartIcon || 'shopping_cart'}</span>
              ) : (
                <span>{node.props?.cartIcon || '🛒'}</span>
              )}
              <span className="hidden md:inline">Cart</span>
            </button>

            {/* Wishlist Button Trigger */}
            <button
              type="button"
              onClick={() => {
                editorState.openIconGalleryModal((picked) => {
                  builderState.updateComponentProps(currentPageId, node.id, { wishlistIcon: picked });
                }, node.props?.wishlistIcon || 'favorite');
              }}
              className="px-1.5 py-0.5 rounded hover:bg-slate-800 text-[10px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
              title="Change Wishlist Icon from Gallery (Click to pick icon)"
            >
              {/^[a-z0-9_]+$/i.test((node.props?.wishlistIcon || 'favorite').trim()) ? (
                <span className="material-symbols-outlined text-xs notranslate" translate="no">{node.props?.wishlistIcon || 'favorite'}</span>
              ) : (
                <span>{node.props?.wishlistIcon || '🤍'}</span>
              )}
              <span className="hidden md:inline">Wishlist</span>
            </button>
          </div>
        </>
      )}

      {/* Vertical Divider */}
      <div className="w-px h-4 bg-slate-700/80 mx-0.5" />

      {/* Quick Color Controls: Text Color & Background / Card Color */}
      <div className="flex items-center gap-1 bg-slate-900/90 p-0.5 rounded-lg border border-slate-700/80 shrink-0">
        {/* Text Color Quick Picker */}
        <label
          className="flex items-center gap-0.5 px-1 py-0.5 rounded hover:bg-slate-800 cursor-pointer text-[10px]"
          title="Change Text Color"
        >
          <span className="font-bold text-[11px] text-amber-400 font-mono">A</span>
          <input
            type="color"
            value={
              liveNode.styles?.cardColor?.startsWith('#')
                ? liveNode.styles.cardColor
                : liveNode.styles?.textColor?.startsWith('#')
                ? liveNode.styles.textColor
                : liveNode.styles?.color?.startsWith('#')
                ? liveNode.styles.color
                : '#FFFFFF'
            }
            onChange={(e) =>
              updateComponentStyles(
                currentPageId,
                liveNode.id,
                isCardLike
                  ? {
                      color: e.target.value,
                      textColor: e.target.value,
                      headingColor: e.target.value,
                      cardColor: e.target.value,
                    }
                  : { color: e.target.value, textColor: e.target.value }
              )
            }
            className="w-4 h-4 rounded border-0 bg-transparent cursor-pointer p-0"
          />
        </label>

        {/* Card / Surface Background Quick Picker */}
        <label
          className="flex items-center gap-0.5 px-1 py-0.5 rounded hover:bg-slate-800 cursor-pointer text-[10px]"
          title="Change Card / Background Fill"
        >
          <span className="material-symbols-outlined text-xs text-emerald-400 notranslate" translate="no">format_color_fill</span>
          <input
            type="color"
            value={liveNode.styles?.cardBgColor?.startsWith('#') ? liveNode.styles.cardBgColor : liveNode.styles?.backgroundColor?.startsWith('#') ? liveNode.styles.backgroundColor : '#0F172A'}
            onChange={(e) =>
              updateComponentStyles(
                currentPageId,
                liveNode.id,
                isCardLike
                  ? { backgroundColor: e.target.value, cardBgColor: e.target.value }
                  : { backgroundColor: e.target.value }
              )
            }
            className="w-4 h-4 rounded border-0 bg-transparent cursor-pointer p-0"
          />
        </label>

        {/* Card Border Color Quick Picker */}
        <label
          className="flex items-center gap-0.5 px-1 py-0.5 rounded hover:bg-slate-800 cursor-pointer text-[10px]"
          title="Change Border Color"
        >
          <span className="material-symbols-outlined text-xs text-sky-400 notranslate" translate="no">border_color</span>
          <input
            type="color"
            value={liveNode.styles?.cardBorderColor?.startsWith('#') ? liveNode.styles.cardBorderColor : liveNode.styles?.borderColor?.startsWith('#') ? liveNode.styles.borderColor : '#1E293B'}
            onChange={(e) =>
              updateComponentStyles(
                currentPageId,
                liveNode.id,
                isCardLike
                  ? { borderColor: e.target.value, cardBorderColor: e.target.value }
                  : { borderColor: e.target.value }
              )
            }
            className="w-4 h-4 rounded border-0 bg-transparent cursor-pointer p-0"
          />
        </label>

        {/* Transparent / No Fill Toggle */}
        <button
          type="button"
          onClick={() => {
            const isTransparent = liveNode.styles?.backgroundColor === 'transparent' || liveNode.styles?.cardBgColor === 'transparent';
            updateComponentStyles(
              currentPageId,
              liveNode.id,
              isCardLike
                ? { backgroundColor: isTransparent ? '' : 'transparent', cardBgColor: isTransparent ? '' : 'transparent' }
                : { backgroundColor: isTransparent ? '' : 'transparent' }
            );
          }}
          className={`px-1 py-0.5 rounded text-[10px] cursor-pointer transition-colors flex items-center justify-center ${
            liveNode.styles?.backgroundColor === 'transparent' || liveNode.styles?.cardBgColor === 'transparent'
              ? 'bg-rose-500/20 text-rose-400 font-bold'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
          title="Toggle No Fill (Transparent)"
        >
          <span className="material-symbols-outlined text-xs notranslate" translate="no">block</span>
        </button>
      </div>

      {/* Vertical Divider */}
      <div className="w-px h-4 bg-slate-700/80 mx-0.5 shrink-0" />

      {/* Shape / Border Radius Quick Controls (Inline on wide components, in More popover on compact cards) */}
      {!isCompactCardNode && (
      <div className="flex items-center gap-0.5 bg-slate-900/90 p-0.5 rounded-lg border border-slate-700/80 shrink-0">
        {[
          { radius: '9999px', iconShape: 'pill', icon: 'pill', title: 'Pill / Capsule Shape (Rounded Full)' },
          { radius: '12px', iconShape: 'rounded', icon: 'crop_square', title: 'Rounded Corners (12px)' },
          { radius: '0px', iconShape: 'square', icon: 'square', title: 'Sharp Square (0px)' },
          { radius: '50%', iconShape: 'circle', icon: 'circle', title: 'Circular Shape (50%)' },
        ].map((shape) => {
          const isActive = liveNode.props?.iconShape === shape.iconShape || activeRadius === shape.radius;
          return (
            <button
              key={shape.iconShape}
              type="button"
              onClick={() => {
                updateComponentStyles(currentPageId, liveNode.id, {
                  borderRadius: shape.radius,
                  ...(isCardLike ? { cardRadius: shape.radius } : {}),
                });
                if (liveNode.type === 'header') {
                  builderState.updateComponentProps(currentPageId, liveNode.id, { iconShape: shape.iconShape });
                }
              }}
              className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer transition-colors flex items-center justify-center ${
                isActive ? 'bg-emerald-500/20 text-emerald-400 font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
              title={shape.title}
            >
              <span className="material-symbols-outlined text-xs notranslate" translate="no">{shape.icon}</span>
            </button>
          );
        })}
      </div>
      )}

      {/* Vertical Divider */}
      {!isCompactCardNode && <div className="w-px h-4 bg-slate-700/80 mx-0.5 shrink-0" />}

      {/* Font Size Adjusters */}
      <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-700 shrink-0">
        <button
          type="button"
          onClick={() => handleFontSizeStep(-1)}
          className="px-2 py-0.5 rounded hover:bg-slate-700 font-mono font-bold text-xs text-slate-100 transition-colors cursor-pointer"
          title="Decrease Text Size (A-)"
        >
          A-
        </button>
        <span className="text-[11px] text-slate-300 font-mono px-1">
          {(isCardLike ? liveNode.styles?.h3Size : undefined) || liveNode.styles?.fontSize || '16px'}
        </span>
        <button
          type="button"
          onClick={() => handleFontSizeStep(1)}
          className="px-2 py-0.5 rounded hover:bg-slate-700 font-mono font-bold text-xs text-slate-100 transition-colors cursor-pointer"
          title="Increase Text Size (A+)"
        >
          A+
        </button>
      </div>

      {/* Text Alignment Presets */}
      {!isCompactCardNode && (
      <div className="flex items-center gap-0.5 bg-slate-900/90 p-0.5 rounded-lg border border-slate-700/80 shrink-0">
        {[
          { align: 'left', icon: 'format_align_left', title: 'Align Left' },
          { align: 'center', icon: 'format_align_center', title: 'Align Center' },
          { align: 'right', icon: 'format_align_right', title: 'Align Right' },
        ].map((item) => (
          <button
            key={item.align}
            type="button"
            onClick={() => {
              updateComponentStyles(currentPageId, liveNode.id, { textAlign: item.align as any });
              if (isCardLike) {
                builderState.updateComponentProps(currentPageId, liveNode.id, { cardTextAlign: item.align });
              }
            }}
            className={`px-1 py-0.5 rounded flex items-center justify-center cursor-pointer transition-colors ${
              activeAlign === item.align
                ? 'bg-emerald-500/20 text-emerald-400 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
            title={item.title}
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">{item.icon}</span>
          </button>
        ))}
      </div>
      )}

      {/* Padding Presets */}
      {!isCompactCardNode && (
      <div className="hidden md:flex items-center gap-0.5 bg-slate-900/90 p-0.5 rounded-lg border border-slate-700/80 shrink-0">
        {[
          { label: 'S', val: '8px 12px', title: 'Small Padding (8px 12px)' },
          { label: 'M', val: '16px 20px', title: 'Medium Padding (16px 20px)' },
          { label: 'L', val: '24px 32px', title: 'Large Padding (24px 32px)' },
          { label: 'XL', val: '40px 48px', title: 'Extra Large Padding (40px 48px)' },
        ].map((pad) => (
          <button
            key={pad.label}
            type="button"
            onClick={() =>
              updateComponentStyles(
                currentPageId,
                liveNode.id,
                isCardLike ? { padding: pad.val, cardPadding: pad.val } : { padding: pad.val }
              )
            }
            className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold cursor-pointer transition-colors ${
              activePadding === pad.val
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
            title={pad.title}
          >
            {pad.label}
          </button>
        ))}
      </div>
      )}

      {/* Compact Card "More Tools" Popover (Shape, Align, Padding, Move) */}
      {isCompactCardNode && (
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setIsCardMoreOpen((prev) => !prev)}
            style={{
              backgroundColor: isCardMoreOpen ? '#10B981' : '#1E293B',
              color: isCardMoreOpen ? '#020617' : '#F8FAFC',
              borderColor: isCardMoreOpen ? '#34D399' : '#334155',
            }}
            className="px-2 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 border cursor-pointer transition-colors"
            title="Shape, Align, Padding & Placement"
          >
            <span className="material-symbols-outlined text-[15px] notranslate" translate="no">tune</span>
            <span>More</span>
          </button>

          {isCardMoreOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              style={{ backgroundColor: '#020617', color: '#F8FAFC', borderColor: 'rgba(52, 211, 153, 0.7)' }}
              className="absolute top-full left-0 mt-1.5 w-64 bg-slate-950 border-2 border-emerald-400/70 rounded-xl p-2.5 shadow-2xl z-[9999] space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                <span className="font-bold text-emerald-300 text-[11px] uppercase tracking-wider">Card Tools</span>
                <button
                  type="button"
                  onClick={() => setIsCardMoreOpen(false)}
                  className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm notranslate" translate="no">close</span>
                </button>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Corner Shape</span>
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
                      onClick={() =>
                        updateComponentStyles(currentPageId, liveNode.id, {
                          borderRadius: shape.radius,
                          ...(isCardLike ? { cardRadius: shape.radius } : {}),
                        })
                      }
                      className={`px-1.5 py-1 rounded text-[10px] font-semibold border cursor-pointer ${
                        activeRadius === shape.radius
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {shape.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Text Alignment</span>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { align: 'left', label: 'Left' },
                    { align: 'center', label: 'Center' },
                    { align: 'right', label: 'Right' },
                  ].map((item) => (
                    <button
                      key={item.align}
                      type="button"
                      onClick={() => {
                        updateComponentStyles(currentPageId, liveNode.id, { textAlign: item.align as any });
                        if (isCardLike) {
                          builderState.updateComponentProps(currentPageId, liveNode.id, { cardTextAlign: item.align });
                        }
                      }}
                      className={`px-1.5 py-1 rounded text-[10px] font-semibold border cursor-pointer ${
                        activeAlign === item.align
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Card Padding</span>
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
                      onClick={() =>
                        updateComponentStyles(
                          currentPageId,
                          liveNode.id,
                          isCardLike ? { padding: pad.val, cardPadding: pad.val } : { padding: pad.val }
                        )
                      }
                      className={`px-1.5 py-1 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                        activePadding === pad.val
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {pad.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-800">
                <button
                  type="button"
                  disabled={Boolean(liveNode.locked)}
                  onClick={() => moveComponentUp(currentPageId, liveNode.id)}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 text-[10px] font-semibold cursor-pointer disabled:opacity-40"
                >
                  Move Up
                </button>
                <button
                  type="button"
                  disabled={Boolean(liveNode.locked)}
                  onClick={() => moveComponentDown(currentPageId, liveNode.id)}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 text-[10px] font-semibold cursor-pointer disabled:opacity-40"
                >
                  Move Down
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Vertical Divider */}
      <div className="w-px h-4 bg-slate-700/80 mx-0.5" />

      {/* Quick Insert Placement Actions */}
      {!isCompactCardNode && (
      <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-700">
        <button
          type="button"
          onClick={() => {
            const curPage = builderState.blueprint.pages.find((p) => p.id === currentPageId) || builderState.blueprint.pages[0];
            const placement = findNodeParentAndIndex(curPage?.sections || [], liveNode.id);
            editorState.openAddSectionModal({
              parentId: placement?.parentId ?? null,
              targetIndex: placement ? placement.index : undefined,
            });
          }}
          className="px-2 py-1 rounded hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1 cursor-pointer transition-colors"
          title="Insert component/section before this"
        >
          <span className="material-symbols-outlined text-[15px] notranslate" translate="no">vertical_align_top</span>
          <span className="hidden lg:inline">+ Before</span>
        </button>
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
          className="px-2 py-1 rounded hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1 cursor-pointer transition-colors"
          title="Insert component/section after this"
        >
          <span className="material-symbols-outlined text-[15px] notranslate" translate="no">vertical_align_bottom</span>
          <span className="hidden lg:inline">+ After</span>
        </button>
      </div>
      )}

      {/* Move Up */}
      {!isCompactCardNode && (
      <button
        type="button"
        disabled={Boolean(liveNode.locked)}
        onClick={() => moveComponentUp(currentPageId, liveNode.id)}
        className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-white border border-slate-700 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center"
        title={liveNode.locked ? 'Component is locked' : 'Move Component Up'}
        aria-label="Move Up"
      >
        <span className="material-symbols-outlined text-base notranslate" translate="no">arrow_upward</span>
      </button>
      )}

      {/* Move Down */}
      {!isCompactCardNode && (
      <button
        type="button"
        disabled={Boolean(liveNode.locked)}
        onClick={() => moveComponentDown(currentPageId, liveNode.id)}
        className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-white border border-slate-700 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center"
        title={liveNode.locked ? 'Component is locked' : 'Move Component Down'}
        aria-label="Move Down"
      >
        <span className="material-symbols-outlined text-base notranslate" translate="no">arrow_downward</span>
      </button>
      )}

      {/* Duplicate Component */}
      <button
        type="button"
        onClick={() => duplicateComponent(currentPageId, liveNode.id)}
        className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-white border border-slate-700 transition-colors cursor-pointer flex items-center justify-center"
        title="Duplicate Component (Ctrl+D)"
        aria-label="Duplicate"
      >
        <span className="material-symbols-outlined text-base notranslate" translate="no">content_copy</span>
      </button>

      {/* Delete Component */}
      <button
        type="button"
        disabled={Boolean(liveNode.locked)}
        onClick={() => removeComponent(currentPageId, liveNode.id)}
        className="p-1.5 rounded-lg bg-rose-950/90 hover:bg-rose-800 text-rose-200 border border-rose-500/50 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center"
        title={liveNode.locked ? 'Unlock component before deleting' : 'Delete Component'}
        aria-label="Delete"
      >
        <span className="material-symbols-outlined text-base notranslate" translate="no">delete</span>
      </button>

    </div>
  );
};

