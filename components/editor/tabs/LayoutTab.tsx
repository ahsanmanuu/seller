'use client';

import React from 'react';
import { ComponentNode, StyleOverride } from '@/lib/schemas/blueprint';
import { useBuilderStore } from '@/stores/builder-store';
import { canAcceptChildren } from '@/lib/schemas/nesting-rules';
import { generateUniqueId } from '@/lib/schemas/id-generator';
import { AccordionGroup, useExclusiveAccordion } from '../AccordionGroup';

interface LayoutTabProps {
  node: ComponentNode;
  onUpdateStyles: (styles: Partial<StyleOverride>) => void;
  onUpdateProps?: (props: Record<string, any>) => void;
  onUpdateResponsiveStyles?: (responsiveStyles: Record<string, any>) => void;
}

export const LayoutTab: React.FC<LayoutTabProps> = ({
  node,
  onUpdateStyles,
  onUpdateProps,
  onUpdateResponsiveStyles,
}) => {
  const styles = node.styles || {};
  const props = node.props || {};
  const [activeViewportKey, setActiveViewportKey] = React.useState<'desktop' | 'tablet' | 'mobile'>('mobile');
  React.useEffect(() => {
    setActiveViewportKey('mobile');
  }, [node.id]);

  const handleStyleChange = (key: keyof StyleOverride, value: any) => {
    onUpdateStyles({
      ...styles,
      [key]: value,
    });
  };

  const isFlexOrGrid = styles.display === 'flex' || styles.display === 'grid';
  const isGrid = styles.display === 'grid';
  const supportsLayoutFlexGrid = new Set([
    'section-container',
    'grid-container',
    'column-container',
    'product-grid',
    'collection-list',
    'video-cards',
    'testimonials',
    'header',
    'footer',
    'hero',
    'image-with-text',
    'trust-badges',
    'stats-counter',
  ]).has(node.type);
  const supportsGridCols = new Set([
    'grid-container',
    'section-container',
    'product-grid',
    'collection-list',
    'video-cards',
    'testimonials',
    'footer',
  ]).has(node.type);

  const layoutAccordion = useExclusiveAccordion('layout_sizing');

  return (
    <div className="space-y-2.5 text-xs">
      {/* 1. Sizing Section (Width, Height, Min/Max, Aspect Ratio & Quick Resize Controls) */}
      <AccordionGroup
        id="layout_sizing"
        title="Section & Subsection Resizing"
        icon="aspect_ratio"
        openKey={layoutAccordion.openKey}
        onToggle={layoutAccordion.toggle}
      >
        <div className="flex items-center justify-end">
          {(styles.width || styles.height || styles.minHeight) && (
            <button
              type="button"
              onClick={() =>
                onUpdateStyles({
                  ...styles,
                  width: '',
                  height: '',
                  minHeight: '',
                  maxHeight: '',
                  minWidth: '',
                })
              }
              className="text-[10px] text-slate-400 hover:text-rose-400 cursor-pointer"
            >
              Reset Size
            </button>
          )}
        </div>

        {/* Quick Width Resize Chips */}
        <div className="space-y-1">
          <label className="text-[10px] text-slate-500 font-semibold block">Width Quick Resize</label>
          <div className="flex flex-wrap gap-1">
            {['25%', '33.33%', '50%', '66.66%', '75%', '85%', '100%', 'auto'].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => handleStyleChange('width', w)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                  styles.width === w
                    ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-bold'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {w === '33.33%' ? '1/3' : w === '66.66%' ? '2/3' : w}
              </button>
            ))}
          </div>
          <input
            type="range"
            min={20}
            max={100}
            step={5}
            value={String(styles.width || '').endsWith('%') ? parseInt(String(styles.width), 10) || 100 : 100}
            onChange={(e) => handleStyleChange('width', `${e.target.value}%`)}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>

        {/* Quick Height Resize Chips */}
        <div className="space-y-1">
          <label className="text-[10px] text-slate-500 font-semibold block">Height / Min-Height Quick Presets</label>
          <div className="flex flex-wrap gap-1">
            {['auto', '80px', '160px', '280px', '420px', '60vh', '100vh'].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => handleStyleChange('minHeight', h === 'auto' ? '' : h)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                  (styles.minHeight || 'auto') === h
                    ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-bold'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {h}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Width</label>
            <input
              type="text"
              value={styles.width || ''}
              onChange={(e) => handleStyleChange('width', e.target.value)}
              placeholder="e.g. 100%, auto, 400px"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Height</label>
            <input
              type="text"
              value={styles.height || ''}
              onChange={(e) => handleStyleChange('height', e.target.value)}
              placeholder="e.g. auto, 100%, 300px"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Min Width / Max Height</label>
            <div className="grid grid-cols-2 gap-1">
              <input
                type="text"
                value={styles.minWidth || ''}
                onChange={(e) => handleStyleChange('minWidth', e.target.value)}
                placeholder="min-W"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px]"
              />
              <input
                type="text"
                value={(styles as any).maxHeight || ''}
                onChange={(e) => handleStyleChange('maxHeight' as any, e.target.value)}
                placeholder="max-H"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Min Height</label>
            <input
              type="text"
              value={styles.minHeight || ''}
              onChange={(e) => handleStyleChange('minHeight', e.target.value)}
              placeholder="e.g. 300px, 100vh"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Max Width</label>
            <select
              value={styles.maxWidth || ''}
              onChange={(e) => handleStyleChange('maxWidth', e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="">None / Full Width</option>
              <option value="1280px">1280px (Standard Container)</option>
              <option value="1024px">1024px (Narrow Content)</option>
              <option value="768px">768px (Reading Width)</option>
              <option value="480px">480px (Compact Width)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Aspect Ratio</label>
            <select
              value={(styles as any).aspectRatio || ''}
              onChange={(e) => handleStyleChange('aspectRatio' as any, e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="">Auto</option>
              <option value="16/9">16:9 Widescreen</option>
              <option value="21/9">21:9 Ultra-Wide</option>
              <option value="4/3">4:3 Standard</option>
              <option value="1/1">1:1 Square</option>
              <option value="3/4">3:4 Portrait</option>
            </select>
          </div>
        </div>
      </AccordionGroup>

      {/* 1b. Subsections & Nested Blocks Manager */}
      {canAcceptChildren(node.type) && (() => {
        const currentPageId = useBuilderStore.getState().currentPageId;
        const addBlock = useBuilderStore.getState().addBlock;
        const selectComponent = useBuilderStore.getState().selectComponent;
        const updateComponentStyles = useBuilderStore.getState().updateComponentStyles;
        const removeComponent = useBuilderStore.getState().removeComponent;
        const moveComponentUp = useBuilderStore.getState().moveComponentUp;
        const moveComponentDown = useBuilderStore.getState().moveComponentDown;
        const duplicateComponent = useBuilderStore.getState().duplicateComponent;
        const children = [
          ...(Array.isArray(node.children) ? node.children : []),
          ...(Array.isArray(node.subsections) ? node.subsections : []),
        ];

        const quickAddSubsection = (type: 'column-container' | 'grid-container' | 'rich-text' | 'custom-html' | 'icon-box') => {
          const tplMap: Record<string, { name: string; props: Record<string, any>; styles: Record<string, any> }> = {
            'column-container': {
              name: 'Subsection Column',
              props: { title: 'Subsection Title', headingTag: 'h3', direction: 'column', gap: '12px' },
              styles: { padding: '16px', borderRadius: '12px', backgroundColor: 'rgba(15,23,42,0.4)' },
            },
            'grid-container': {
              name: 'Subsection Grid',
              props: { title: 'Subsection Grid', headingTag: 'h3', columns: 2, gap: '16px' },
              styles: { padding: '16px' },
            },
            'rich-text': {
              name: 'Heading & Text Subsection',
              props: { content: '<h3>Subsection Heading</h3><p>Customize text, sizing, and colors cleanly.</p>' },
              styles: { padding: '12px' },
            },
            'custom-html': {
              name: 'HTML Subsection',
              props: { rawHtml: '<div class="p-3 rounded border"><h4>HTML Subsection</h4><p class="small mb-0">Custom markup</p></div>' },
              styles: { padding: '8px' },
            },
            'icon-box': {
              name: 'Icon Subsection',
              props: { icon: 'verified', title: 'Feature Highlight', subtitle: 'Supporting details' },
              styles: { padding: '12px' },
            },
          };
          const cfg = tplMap[type];
          const childNode: ComponentNode = {
            id: generateUniqueId(type),
            type,
            name: cfg.name,
            props: cfg.props,
            styles: cfg.styles,
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
            locked: false,
          };
          const inserted = addBlock(currentPageId, node.id, childNode);
          if (inserted) selectComponent(inserted.id);
        };

        return (
          <AccordionGroup
            id="layout_subsections"
            title="Subsections & Child Blocks"
            badge={children.length}
            icon="account_tree"
            openKey={layoutAccordion.openKey}
            onToggle={layoutAccordion.toggle}
          >
            <div className="flex flex-wrap gap-1">
              {[
                { type: 'column-container', label: '+ Column' },
                { type: 'grid-container', label: '+ Grid' },
                { type: 'rich-text', label: '+ H1-H6 Text' },
                { type: 'custom-html', label: '+ HTML' },
                { type: 'icon-box', label: '+ Icon' },
              ].map((b) => (
                <button
                  key={b.type}
                  type="button"
                  onClick={() => quickAddSubsection(b.type as any)}
                  className="px-2 py-0.5 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-[10px] font-bold cursor-pointer"
                >
                  {b.label}
                </button>
              ))}
            </div>
            {children.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                {children.map((ch) => (
                  <div
                    key={ch.id}
                    className="p-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => selectComponent(ch.id)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <span className="text-[10px] font-bold text-slate-800 dark:text-slate-200 block truncate">
                        {ch.props?.title || ch.name}
                      </span>
                      <span className="text-[9px] font-mono text-slate-400">
                        {ch.type} · {ch.styles?.width || '100%'}
                      </span>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveComponentUp(currentPageId, ch.id)}
                        className="p-0.5 text-slate-500 hover:text-slate-900 dark:hover:text-white text-[11px] cursor-pointer"
                        title="Move Subsection Up"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveComponentDown(currentPageId, ch.id)}
                        className="p-0.5 text-slate-500 hover:text-slate-900 dark:hover:text-white text-[11px] cursor-pointer"
                        title="Move Subsection Down"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateComponent(currentPageId, ch.id)}
                        className="p-0.5 text-slate-500 hover:text-emerald-500 text-[11px] cursor-pointer"
                        title="Duplicate Subsection"
                      >
                        ⧉
                      </button>
                      <button
                        type="button"
                        onClick={() => updateComponentStyles(currentPageId, ch.id, { width: ch.styles?.width === '50%' ? '100%' : '50%' })}
                        className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[9px] font-mono cursor-pointer"
                        title="Toggle subsection width 50% / 100%"
                      >
                        {ch.styles?.width === '50%' ? '100%' : '50%'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeComponent(currentPageId, ch.id)}
                        className="p-0.5 text-rose-500 hover:text-rose-400 text-[11px] cursor-pointer"
                        title="Remove Subsection"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </AccordionGroup>
        );
      })()}

      {/* 2. Spacing (Padding, Margin, Gap) */}
      <AccordionGroup
        id="layout_spacing"
        title="Padding & Margins"
        icon="padding"
        openKey={layoutAccordion.openKey}
        onToggle={layoutAccordion.toggle}
      >

        <div className="space-y-1">
          <label className="text-slate-700 dark:text-slate-300">Padding (All Sides)</label>
          <input
            type="text"
            value={styles.padding || ''}
            onChange={(e) => handleStyleChange('padding', e.target.value)}
            placeholder="e.g. 48px 24px, 16px, or 8px 16px"
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
          />
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {(['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const).map((side) => (
            <div key={side} className="space-y-0.5">
              <label className="text-[10px] text-slate-500 capitalize">{side.replace('padding', 'P-')}</label>
              <input
                type="text"
                value={(styles as any)[side] || ''}
                onChange={(e) => handleStyleChange(side as any, e.target.value)}
                placeholder="0px"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
              />
            </div>
          ))}
        </div>

        <div className="space-y-1">
          <label className="text-slate-700 dark:text-slate-300">Margin (All Sides)</label>
          <input
            type="text"
            value={styles.margin || ''}
            onChange={(e) => handleStyleChange('margin', e.target.value)}
            placeholder="e.g. 0 auto, 24px 0, or 12px"
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
          />
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {(['marginTop', 'marginRight', 'marginBottom', 'marginLeft'] as const).map((side) => (
            <div key={side} className="space-y-0.5">
              <label className="text-[10px] text-slate-500 capitalize">{side.replace('margin', 'M-')}</label>
              <input
                type="text"
                value={(styles as any)[side] || ''}
                onChange={(e) => handleStyleChange(side as any, e.target.value)}
                placeholder="0px"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
              />
            </div>
          ))}
        </div>

        <div className="space-y-1">
          <label className="text-slate-700 dark:text-slate-300">Gap Between Elements</label>
          <select
            value={styles.gap || ''}
            onChange={(e) => handleStyleChange('gap', e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            <option value="">Default (None)</option>
            <option value="8px">8px (Compact)</option>
            <option value="16px">16px (Normal)</option>
            <option value="24px">24px (Comfortable)</option>
            <option value="32px">32px (Spacious)</option>
            <option value="48px">48px (Generous)</option>
          </select>
        </div>
      </AccordionGroup>

      {/* 3. Display & Flow (Display, Flex, Grid, Alignment) */}
      <AccordionGroup
        id="layout_flow"
        title="Flow & Display Mode"
        icon="view_quilt"
        openKey={layoutAccordion.openKey}
        onToggle={layoutAccordion.toggle}
      >

        <div className="space-y-1">
          <label className="text-slate-700 dark:text-slate-300">Display</label>
          <select
            value={styles.display || ''}
            onChange={(e) => handleStyleChange('display', e.target.value as any)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            <option value="">Default</option>
            <option value="block">Block</option>
            <option value="flex">Flexbox</option>
            <option value="grid">CSS Grid</option>
            <option value="inline-block">Inline Block</option>
            <option value="none">None (Hidden)</option>
          </select>
        </div>

        {/* Flexbox / Grid Controls */}
        {(isFlexOrGrid || supportsLayoutFlexGrid) && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {!isGrid && (
                <>
                  <div className="space-y-1">
                    <label className="text-slate-700 dark:text-slate-300">Flex Direction</label>
                    <select
                      value={styles.flexDirection || ''}
                      onChange={(e) => handleStyleChange('flexDirection', e.target.value as any)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                    >
                      <option value="">Default (Row)</option>
                      <option value="row">Row (Horizontal)</option>
                      <option value="column">Column (Vertical)</option>
                      <option value="row-reverse">Row Reverse</option>
                      <option value="column-reverse">Column Reverse</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-700 dark:text-slate-300">Flex Wrap</label>
                    <select
                      value={styles.flexWrap || ''}
                      onChange={(e) => handleStyleChange('flexWrap', e.target.value as any)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                    >
                      <option value="">Default</option>
                      <option value="wrap">Wrap</option>
                      <option value="nowrap">No Wrap</option>
                      <option value="wrap-reverse">Wrap Reverse</option>
                    </select>
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300">Justify Content</label>
                <select
                  value={styles.justifyContent || ''}
                  onChange={(e) => handleStyleChange('justifyContent', e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="">Default</option>
                  <option value="flex-start">Start</option>
                  <option value="center">Center</option>
                  <option value="flex-end">End</option>
                  <option value="space-between">Space Between</option>
                  <option value="space-around">Space Around</option>
                  <option value="space-evenly">Space Evenly</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300">Align Items</label>
                <select
                  value={styles.alignItems || ''}
                  onChange={(e) => handleStyleChange('alignItems', e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="">Default</option>
                  <option value="flex-start">Start</option>
                  <option value="center">Center</option>
                  <option value="flex-end">End</option>
                  <option value="stretch">Stretch</option>
                  <option value="baseline">Baseline</option>
                </select>
              </div>

              {(isGrid || supportsGridCols) && (
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Grid Columns</label>
                  <select
                    value={String(styles.gridColumns || '')}
                    onChange={(e) => handleStyleChange('gridColumns', e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="">Default</option>
                    <option value="1">1 Column</option>
                    <option value="2">2 Columns</option>
                    <option value="3">3 Columns</option>
                    <option value="4">4 Columns</option>
                    <option value="6">6 Columns</option>
                    <option value="12">12 Columns</option>
                  </select>
                </div>
              )}
            </div>
          </>
        )}
      </AccordionGroup>

      {/* 4. Position & Stacking (Position, Z-Index, Offsets, Self Align, Order, Overflow) */}
      <AccordionGroup
        id="layout_position"
        title="Position, Offsets & Stacking"
        icon="layers"
        openKey={layoutAccordion.openKey}
        onToggle={layoutAccordion.toggle}
      >

        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Position</label>
            <select
              value={styles.position || 'static'}
              onChange={(e) => handleStyleChange('position', e.target.value === 'static' ? undefined : (e.target.value as any))}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="static">Static</option>
              <option value="relative">Relative</option>
              <option value="absolute">Absolute</option>
              <option value="sticky">Sticky</option>
              <option value="fixed">Fixed</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Z-Index</label>
            <input
              type="number"
              value={styles.zIndex !== undefined ? styles.zIndex : ''}
              onChange={(e) => handleStyleChange('zIndex', e.target.value !== '' ? parseInt(e.target.value) : undefined)}
              placeholder="auto"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Order</label>
            <input
              type="number"
              value={styles.order !== undefined ? styles.order : ''}
              onChange={(e) => handleStyleChange('order', e.target.value !== '' ? parseInt(e.target.value) : undefined)}
              placeholder="0"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 outline-none"
            />
          </div>
        </div>

        {/* Positional Inset Offsets (Top / Right / Bottom / Left) */}
        <div className="grid grid-cols-4 gap-1.5">
          {(['top', 'right', 'bottom', 'left'] as const).map((edge) => (
            <div key={edge} className="space-y-0.5">
              <label className="text-[10px] text-slate-500 capitalize">{edge}</label>
              <input
                type="text"
                value={(styles as any)[edge] || ''}
                onChange={(e) => handleStyleChange(edge as any, e.target.value)}
                placeholder="auto"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
              />
            </div>
          ))}
        </div>

        {/* Self Alignment & Overflow */}
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Align Self</label>
            <select
              value={(styles as any).alignSelf || ''}
              onChange={(e) => handleStyleChange('alignSelf' as any, e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="">Auto</option>
              <option value="flex-start">Start</option>
              <option value="center">Center</option>
              <option value="flex-end">End</option>
              <option value="stretch">Stretch</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Justify Self</label>
            <select
              value={(styles as any).justifySelf || ''}
              onChange={(e) => handleStyleChange('justifySelf' as any, e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="">Auto</option>
              <option value="start">Start</option>
              <option value="center">Center</option>
              <option value="end">End</option>
              <option value="stretch">Stretch</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-slate-700 dark:text-slate-300">Overflow</label>
            <select
              value={styles.overflow || 'visible'}
              onChange={(e) => handleStyleChange('overflow', e.target.value as any)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="visible">Visible</option>
              <option value="hidden">Hidden</option>
              <option value="scroll">Scroll</option>
              <option value="auto">Auto</option>
            </select>
          </div>
        </div>
      </AccordionGroup>

      {/* 5. Component, Image, HTML & Card Placement (Works in Static & Positioned Modes) */}
      {onUpdateProps && (
        <AccordionGroup
          id="layout_placement"
          title="Component, Image & Static Placement"
          icon="align_horizontal_center"
          openKey={layoutAccordion.openKey}
          onToggle={layoutAccordion.toggle}
        >
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300">Section Alignment</label>
              <select
                value={props.sectionAlign || styles.textAlign || 'left'}
                onChange={(e) => {
                  onUpdateProps({ sectionAlign: e.target.value });
                  handleStyleChange('textAlign', e.target.value as any);
                }}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </div>
            {(node.type === 'image' || node.type === 'hero' || node.type === 'image-with-text' || node.type === 'carousel' || node.type === 'announcement-bar' || props.imageUrl !== undefined) && (
              <>
                {(node.type === 'image' || node.type === 'announcement-bar' || props.imageUrl !== undefined) && (
                  <div className="space-y-1">
                    <label className="text-slate-700 dark:text-slate-300">Image Static Flow</label>
                    <select
                      value={props.imageAlign || props.imagePosition || 'full'}
                      onChange={(e) => onUpdateProps({ imageAlign: e.target.value, imagePosition: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                    >
                      <option value="full">Full Width</option>
                      <option value="left">Left (Static)</option>
                      <option value="center">Center (Static)</option>
                      <option value="right">Right (Static)</option>
                    </select>
                  </div>
                )}
                {(node.type === 'image' || node.type === 'announcement-bar') && (
                  <div className="space-y-1">
                    <label className="text-slate-700 dark:text-slate-300">Image Width Scale</label>
                    <select
                      value={props.imageWidth || (node.type === 'announcement-bar' ? '28px' : '100%')}
                      onChange={(e) => onUpdateProps({ imageWidth: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                    >
                      {node.type === 'announcement-bar' ? (
                        <>
                          <option value="20px">20px (Mini)</option>
                          <option value="28px">28px (Standard)</option>
                          <option value="36px">36px (Medium)</option>
                          <option value="48px">48px (Large)</option>
                        </>
                      ) : (
                        <>
                          <option value="100%">100% Width</option>
                          <option value="85%">85% Wide</option>
                          <option value="75%">75% Medium</option>
                          <option value="50%">50% Half</option>
                          <option value="33%">33% Compact</option>
                          <option value="auto">Auto</option>
                        </>
                      )}
                    </select>
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Image Focal Point</label>
                  <select
                    value={(styles as any).objectPosition || props.objectPosition || props.imageFocalPosition || 'center'}
                    onChange={(e) => {
                      handleStyleChange('objectPosition' as any, e.target.value);
                      onUpdateProps({ objectPosition: e.target.value, imageFocalPosition: e.target.value });
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="center">Center</option>
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                    <option value="top left">Top Left</option>
                    <option value="top right">Top Right</option>
                    <option value="bottom left">Bottom Left</option>
                    <option value="bottom right">Bottom Right</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Image Fit Mode</label>
                  <select
                    value={styles.objectFit || props.objectFit || props.imageFit || 'cover'}
                    onChange={(e) => {
                      handleStyleChange('objectFit', e.target.value as any);
                      onUpdateProps({ objectFit: e.target.value, imageFit: e.target.value });
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="cover">Cover</option>
                    <option value="contain">Contain</option>
                    <option value="fill">Fill</option>
                    <option value="scale-down">Scale Down</option>
                    <option value="none">None (Natural)</option>
                  </select>
                </div>
              </>
            )}
            {node.type === 'announcement-bar' && (
              <>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Static Content Align</label>
                  <select
                    value={props.contentAlignment || 'center'}
                    onChange={(e) => onUpdateProps({ contentAlignment: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="center">Centered</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                    <option value="between">Spread Apart</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Bar Position Mode</label>
                  <select
                    value={props.barPlacement || 'static'}
                    onChange={(e) => onUpdateProps({ barPlacement: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="static">Static (Normal Flow)</option>
                    <option value="sticky-top">Sticky Top</option>
                    <option value="fixed-top">Fixed Top</option>
                    <option value="fixed-bottom">Fixed Bottom</option>
                  </select>
                </div>
              </>
            )}
            {(node.type === 'custom-html' || node.type === 'bootstrap-element') && (
              <div className="space-y-1">
                <label className="text-slate-700 dark:text-slate-300">HTML Block Placement</label>
                <select
                  value={props.blockAlign || 'full'}
                  onChange={(e) => onUpdateProps({ blockAlign: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                >
                  <option value="full">Full Width</option>
                  <option value="left">Left Aligned</option>
                  <option value="center">Centered</option>
                  <option value="right">Right Aligned</option>
                </select>
              </div>
            )}
            {(node.type === 'collection-list' || node.type === 'product-grid' || node.type === 'product-card' || node.type === 'category-tile') && (
              <>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Card Placing</label>
                  <select
                    value={props.cardPosition || props.cardAlignment || 'left'}
                    onChange={(e) => onUpdateProps({ cardPosition: e.target.value, cardAlignment: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Card Text Align</label>
                  <select
                    value={props.cardTextAlign || 'left'}
                    onChange={(e) => onUpdateProps({ cardTextAlign: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
                {node.type === 'collection-list' && (
                  <>
                    <div className="space-y-1">
                      <label className="text-slate-700 dark:text-slate-300">Text Placement</label>
                      <select
                        value={props.textPlacement || 'overlay-bottom'}
                        onChange={(e) => onUpdateProps({ textPlacement: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                      >
                        <option value="overlay-bottom">Overlay Bottom</option>
                        <option value="overlay-center">Overlay Center</option>
                        <option value="overlay-top">Overlay Top</option>
                        <option value="below-image">Below Image</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-700 dark:text-slate-300">Grid Columns</label>
                      <select
                        value={String(props.columns || 3)}
                        onChange={(e) => onUpdateProps({ columns: Number(e.target.value) })}
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                      >
                        <option value="1">1 Column</option>
                        <option value="2">2 Columns</option>
                        <option value="3">3 Columns</option>
                        <option value="4">4 Columns</option>
                        <option value="5">5 Columns</option>
                        <option value="6">6 Columns</option>
                      </select>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </AccordionGroup>
      )}

      {/* 6. Breakpoint Layout Overrides */}
      {onUpdateResponsiveStyles && (
        <AccordionGroup
          id="layout_responsive"
          title="Responsive Layout"
          badge={activeViewportKey}
          icon="devices"
          openKey={layoutAccordion.openKey}
          onToggle={layoutAccordion.toggle}
        >
          <div className="flex items-center justify-end">
            <div className="flex gap-1">
              {(['desktop', 'tablet', 'mobile'] as const).map((bp) => (
                <button
                  key={bp}
                  type="button"
                  onClick={() => setActiveViewportKey(bp)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold capitalize cursor-pointer border ${activeViewportKey === bp
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-500'
                    : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
                    }`}
                >
                  {bp}
                </button>
              ))}
            </div>
          </div>
          {(() => {
            const bpStyles = (node.responsiveStyles?.[activeViewportKey] || {}) as Record<string, any>;
            const updateBpStyle = (key: string, value: string) => {
              const nextBp = { ...bpStyles };
              if (!value) {
                delete nextBp[key];
              } else {
                nextBp[key] = value;
              }
              onUpdateResponsiveStyles({
                ...(node.responsiveStyles || {}),
                [activeViewportKey]: nextBp,
              });
            };
            return (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Width ({activeViewportKey})</label>
                  <input
                    type="text"
                    value={bpStyles.width || ''}
                    onChange={(e) => updateBpStyle('width', e.target.value)}
                    placeholder="e.g. 100%, auto"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Gap ({activeViewportKey})</label>
                  <input
                    type="text"
                    value={bpStyles.gap || ''}
                    onChange={(e) => updateBpStyle('gap', e.target.value)}
                    placeholder="e.g. 12px"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 font-mono text-[10px] text-slate-800 dark:text-slate-200 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Columns ({activeViewportKey})</label>
                  <select
                    value={String(bpStyles.gridColumns || '')}
                    onChange={(e) => updateBpStyle('gridColumns', e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="">Inherit</option>
                    <option value="1">1 Col</option>
                    <option value="2">2 Cols</option>
                    <option value="3">3 Cols</option>
                    <option value="4">4 Cols</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-700 dark:text-slate-300">Display ({activeViewportKey})</label>
                  <select
                    value={bpStyles.display || ''}
                    onChange={(e) => updateBpStyle('display', e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="">Inherit</option>
                    <option value="flex">Flex</option>
                    <option value="grid">Grid</option>
                    <option value="block">Block</option>
                    <option value="none">None (Hide)</option>
                  </select>
                </div>
              </div>
            );
          })()}
        </AccordionGroup>
      )}
    </div>
  );
};
