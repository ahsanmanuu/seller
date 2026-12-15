import React from 'react';
import { ComponentDefinition } from '../types';
import { convertStylesToCss, stripOuterLayoutStyles } from '../helpers';

const VALID_HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

function renderSectionHeader(node: any, defaultTag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' = 'h2') {
  const title = node.props?.title;
  const subtitle = node.props?.subtitle;
  if (!title && !subtitle) return null;
  const rawTag = String(node.props?.headingTag || defaultTag).toLowerCase();
  const HeadingTag = (VALID_HEADING_TAGS.has(rawTag) ? rawTag : defaultTag) as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  const st = (node.styles || {}) as Record<string, any>;
  const tagColor = st[`${HeadingTag}Color`] || st.headingColor || undefined;
  const tagSize = st[`${HeadingTag}Size`] || undefined;
  const align = node.props?.sectionAlign || st.textAlign || 'left';
  return (
    <div className="mb-4 space-y-1" style={{ textAlign: align as any }}>
      {title && (
        <HeadingTag
          className="font-heading font-bold tracking-tight leading-tight break-words"
          style={{
            ...(tagColor ? { color: tagColor } : {}),
            ...(tagSize ? { fontSize: /^\d+(\.\d+)?$/.test(String(tagSize)) ? `${tagSize}px` : tagSize } : {}),
            ...(st.fontFamily ? { fontFamily: st.fontFamily } : {}),
            ...(st.headingFontWeight ? { fontWeight: st.headingFontWeight } : {}),
          }}
        >
          {title}
        </HeadingTag>
      )}
      {subtitle && (
        <p
          className="text-sm leading-relaxed break-words opacity-85"
          style={{ color: st.mutedColor || st.textColor || undefined }}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

// ==============================================================================
// 23. SECTION CONTAINER
// ==============================================================================
export const sectionContainerDefinition: ComponentDefinition = {
  type: 'section-container',
  label: 'Section Container',
  category: 'layout',
  defaultProps: {
    maxWidth: '',
    title: '',
    subtitle: '',
    headingTag: 'h2',
  },
  defaultStyles: {
    padding: '48px 24px',
    display: 'block',
  },
  editableControls: [
    { name: 'title', label: 'Section Heading (Optional)', type: 'text', category: 'props' },
    {
      name: 'headingTag',
      label: 'Heading Level (H1–H6)',
      type: 'select',
      options: [
        { label: 'H1 (Main Title)', value: 'h1' },
        { label: 'H2 (Section Heading)', value: 'h2' },
        { label: 'H3 (Subsection Heading)', value: 'h3' },
        { label: 'H4 (Card / Group Heading)', value: 'h4' },
        { label: 'H5 (Small Heading)', value: 'h5' },
        { label: 'H6 (Eyebrow / Micro Heading)', value: 'h6' },
      ],
      category: 'props',
    },
    { name: 'subtitle', label: 'Section Subheading (Optional)', type: 'text', category: 'props' },
    { name: 'maxWidth', label: 'Max Width', type: 'text', category: 'props' },
    { name: 'backgroundColor', label: 'Background Color', type: 'color', category: 'styles' },
    { name: 'padding', label: 'Padding', type: 'text', category: 'styles' },
  ],
  dataBindingSlots: [],
  allowedParents: ['page'],
  allowedChildren: ['*'],
  renderer: ({ node, renderChild, interactive }) => {
    const children = [...(node.children || []), ...(node.subsections || [])];
    const customStyles = convertStylesToCss(node.styles);
    const {
      display,
      flexDirection,
      justifyContent,
      alignItems,
      flexWrap,
      gap,
      gridTemplateColumns,
      maxWidth: styleMaxWidth,
      ...rawOuterStyles
    } = customStyles;
    const isHiddenDisplay = display === 'none';
    const outerStyles: React.CSSProperties = {
      ...stripOuterLayoutStyles(rawOuterStyles),
      ...(isHiddenDisplay ? { display: 'none' } : {}),
    };

    const innerLayoutStyles: React.CSSProperties = {
      maxWidth: styleMaxWidth || node.props.maxWidth || 'var(--max-width, 1280px)',
      ...(display && !isHiddenDisplay ? { display } : {}),
      ...(flexDirection ? { flexDirection } : {}),
      ...(justifyContent ? { justifyContent } : {}),
      ...(alignItems ? { alignItems } : {}),
      ...(flexWrap ? { flexWrap } : {}),
      ...(gap ? { gap } : {}),
      ...(gridTemplateColumns ? { gridTemplateColumns } : {}),
    };

    return (
      <section
        data-component-id={node.id}
        data-component-type={node.type}
        style={outerStyles}
        className="w-full relative"
      >
        <div
          className="mx-auto w-full"
          style={innerLayoutStyles}
        >
          {renderSectionHeader(node, 'h2')}
          {children.length === 0 ? (
            <div className="py-8 px-4 text-center border border-dashed border-slate-800 rounded-xl text-slate-400 text-xs">
              <span className="block font-semibold text-slate-300">Empty Section Container</span>
              {interactive && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    try {
                      const { useEditorStore } = require('@/stores/editor-store');
                      useEditorStore.getState().openAddSectionModal({ parentId: node.id });
                    } catch { }
                  }}
                  className="mt-2 px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-400 text-[11px] font-semibold border border-emerald-500/30 inline-flex items-center gap-1 transition-colors"
                >
                  ➕ Add Child Block
                </button>
              )}
            </div>
          ) : (
            children.map((child) => (renderChild ? renderChild(child) : null))
          )}
        </div>
      </section>
    );
  },
  exportTemplate: (node) => {
    const cssObj = convertStylesToCss(node.styles);
    const {
      display,
      flexDirection,
      justifyContent,
      alignItems,
      flexWrap,
      gap,
      gridTemplateColumns,
      maxWidth: styleMaxWidth,
      ...outerCss
    } = cssObj;
    const toCssString = (obj: Record<string, any>) =>
      Object.entries(obj)
        .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
        .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/([A-Z])/g, '-$1').toLowerCase()}:${v}`)
        .join(';');
    const maxW = styleMaxWidth || node.props.maxWidth || 'var(--max-width, 1280px)';
    const outerStyleStr = toCssString(outerCss);
    const innerStyleStr = toCssString({
      maxWidth: maxW,
      display,
      flexDirection,
      justifyContent,
      alignItems,
      flexWrap,
      gap,
      gridTemplateColumns,
    });
    return `<section class="section-container w-full relative" style="${outerStyleStr}"><div class="mx-auto w-full" style="${innerStyleStr}"><!-- Children --></div></section>`;
  },
};

// ==============================================================================
// 24. GRID CONTAINER
// ==============================================================================
export const gridContainerDefinition: ComponentDefinition = {
  type: 'grid-container',
  label: 'Grid Container',
  category: 'layout',
  defaultProps: {
    columns: 2,
    gap: '24px',
    title: '',
    subtitle: '',
    headingTag: 'h3',
  },
  defaultStyles: {
    display: 'grid',
    gap: '24px',
  },
  editableControls: [
    { name: 'title', label: 'Subsection Heading (Optional)', type: 'text', category: 'props' },
    {
      name: 'headingTag',
      label: 'Heading Level (H1–H6)',
      type: 'select',
      options: [
        { label: 'H1', value: 'h1' },
        { label: 'H2', value: 'h2' },
        { label: 'H3', value: 'h3' },
        { label: 'H4', value: 'h4' },
        { label: 'H5', value: 'h5' },
        { label: 'H6', value: 'h6' },
      ],
      category: 'props',
    },
    { name: 'subtitle', label: 'Subsection Subheading (Optional)', type: 'text', category: 'props' },
    {
      name: 'columns',
      label: 'Columns',
      type: 'select',
      options: [
        { label: '1 Column (Full)', value: 1 },
        { label: '2 Columns', value: 2 },
        { label: '3 Columns', value: 3 },
        { label: '4 Columns', value: 4 },
        { label: '6 Columns', value: 6 },
      ],
      category: 'props',
    },
    { name: 'gap', label: 'Gap Size (e.g. 16px, 24px)', type: 'text', category: 'props' },
  ],
  dataBindingSlots: [],
  allowedParents: ['section-container', 'page', 'column-container'],
  allowedChildren: ['*'],
  renderer: ({ node, renderChild, interactive, activeViewport }) => {
    const columns = Number(node.props.columns) || 2;
    const customStyles = convertStylesToCss(node.styles);
    const gap =
      node.styles?.gap && node.styles.gap !== '24px'
        ? node.styles.gap
        : node.props.gap || customStyles.gap || 'var(--spacing-gap, 24px)';
    const children = [...(node.children || []), ...(node.subsections || [])];

    const isMobile = activeViewport === 'mobile';
    const isTablet = activeViewport === 'tablet';
    const hasResponsiveViewportCols = Boolean(
      (isMobile && (node.responsiveStyles?.mobile?.gridColumns || (node.responsiveStyles?.mobile as any)?.gridTemplateColumns)) ||
      (isTablet && (node.responsiveStyles?.tablet?.gridColumns || (node.responsiveStyles?.tablet as any)?.gridTemplateColumns))
    );
    const resolvedGridTemplate =
      customStyles.gridTemplateColumns && (hasResponsiveViewportCols || (!isMobile && !isTablet))
        ? customStyles.gridTemplateColumns
        : undefined;

    const colsClass = isMobile
      ? 'grid-cols-1'
      : isTablet
        ? columns <= 1
          ? 'grid-cols-1'
          : 'grid-cols-2'
        : columns === 1
          ? 'grid-cols-1'
          : columns === 2
            ? 'grid-cols-1 sm:grid-cols-2'
            : columns === 3
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : columns >= 6
                ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

    return (
      <div
        data-component-id={node.id}
        data-component-type={node.type}
        style={{
          ...stripOuterLayoutStyles(customStyles),
          display: 'grid',
          ...(resolvedGridTemplate ? { gridTemplateColumns: resolvedGridTemplate } : {}),
          gap,
        }}
        className={`grid ${resolvedGridTemplate ? '' : colsClass} w-full`}
      >
        {renderSectionHeader(node, 'h3') && (
          <div className="col-span-full">{renderSectionHeader(node, 'h3')}</div>
        )}
        {children.length === 0 ? (
          <div className="col-span-full py-8 text-center border border-dashed border-slate-800 rounded-xl text-slate-400 text-xs">
            <span className="block font-semibold text-slate-300">Empty Grid Container</span>
            {interactive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  try {
                    const { useEditorStore } = require('@/stores/editor-store');
                    useEditorStore.getState().openAddSectionModal({ parentId: node.id });
                  } catch { }
                }}
                className="mt-2 px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-400 text-[11px] font-semibold border border-emerald-500/30 inline-flex items-center gap-1 transition-colors"
              >
                ➕ Add Child Block
              </button>
            )}
          </div>
        ) : (
          children.map((child) => (renderChild ? renderChild(child) : null))
        )}
      </div>
    );
  },
  exportTemplate: (node) => {
    const columns = Number(node.props.columns) || 2;
    const cssObj = convertStylesToCss(node.styles);
    const gap = cssObj.gap || node.props.gap || 'var(--spacing-gap, 24px)';
    const colsClass =
      columns === 1
        ? 'grid-cols-1'
        : columns === 2
          ? 'grid-cols-1 sm:grid-cols-2'
          : columns === 3
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            : columns >= 6
              ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
    const styleStr = Object.entries({ ...cssObj, display: 'grid', gap })
      .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
      .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/([A-Z])/g, '-$1').toLowerCase()}:${v}`)
      .join(';');
    return `<div class="grid-container grid ${colsClass} w-full" style="${styleStr}"><!-- Children --></div>`;
  },
};

// ==============================================================================
// 25. COLUMN CONTAINER
// ==============================================================================
export const columnContainerDefinition: ComponentDefinition = {
  type: 'column-container',
  label: 'Column Container (Stack)',
  category: 'layout',
  defaultProps: {
    direction: 'column',
    align: 'stretch',
    gap: '16px',
    title: '',
    subtitle: '',
    headingTag: 'h3',
  },
  defaultStyles: {
    display: 'flex',
    gap: '16px',
  },
  editableControls: [
    { name: 'title', label: 'Subsection Heading (Optional)', type: 'text', category: 'props' },
    {
      name: 'headingTag',
      label: 'Heading Level (H1–H6)',
      type: 'select',
      options: [
        { label: 'H1', value: 'h1' },
        { label: 'H2', value: 'h2' },
        { label: 'H3', value: 'h3' },
        { label: 'H4', value: 'h4' },
        { label: 'H5', value: 'h5' },
        { label: 'H6', value: 'h6' },
      ],
      category: 'props',
    },
    { name: 'subtitle', label: 'Subsection Subheading (Optional)', type: 'text', category: 'props' },
    {
      name: 'direction',
      label: 'Direction',
      type: 'select',
      options: [
        { label: 'Column (Vertical)', value: 'column' },
        { label: 'Row (Horizontal)', value: 'row' },
      ],
      category: 'props',
    },
    {
      name: 'align',
      label: 'Cross-Axis Alignment',
      type: 'select',
      options: [
        { label: 'Stretch', value: 'stretch' },
        { label: 'Start', value: 'flex-start' },
        { label: 'Center', value: 'center' },
        { label: 'End', value: 'flex-end' },
      ],
      category: 'props',
    },
    { name: 'gap', label: 'Gap', type: 'text', category: 'props' },
  ],
  dataBindingSlots: [],
  allowedParents: ['grid-container', 'section-container', 'column-container', 'page'],
  allowedChildren: ['*'],
  renderer: ({ node, renderChild, interactive, activeViewport }) => {
    const customStyles = convertStylesToCss(node.styles);
    const gap =
      node.styles?.gap && node.styles.gap !== '16px'
        ? node.styles.gap
        : node.props.gap || customStyles.gap || '16px';
    const children = [...(node.children || []), ...(node.subsections || [])];
    const resolvedDirection =
      (customStyles.flexDirection as any) ||
      (node.props.direction === 'row' || node.props.direction === 'column' ? node.props.direction : 'column');
    const resolvedAlignItems = customStyles.alignItems || node.props.align || 'stretch';
    const isRow = resolvedDirection === 'row' || resolvedDirection === 'row-reverse';

    return (
      <div
        data-component-id={node.id}
        data-component-type={node.type}
        style={{
          ...stripOuterLayoutStyles(customStyles),
          display: (customStyles.display as any) || 'flex',
          ...(activeViewport === 'mobile' ? {} : { flexDirection: resolvedDirection }),
          alignItems: resolvedAlignItems as any,
          gap,
        }}
        className={`flex ${isRow ? 'flex-col sm:flex-row flex-wrap' : 'flex-col'} w-full`}
      >
        {(node.props?.title || node.props?.subtitle) && (
          <div className="w-full shrink-0">{renderSectionHeader(node, 'h3')}</div>
        )}
        {children.length === 0 ? (
          <div className="w-full py-6 text-center border border-dashed border-slate-800 rounded-xl text-slate-400 text-xs">
            <span className="block font-semibold text-slate-300">Empty Column Stack</span>
            {interactive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  try {
                    const { useEditorStore } = require('@/stores/editor-store');
                    useEditorStore.getState().openAddSectionModal({ parentId: node.id });
                  } catch { }
                }}
                className="mt-2 px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-400 text-[11px] font-semibold border border-emerald-500/30 inline-flex items-center gap-1 transition-colors"
              >
                ➕ Add Child Block
              </button>
            )}
          </div>
        ) : (
          children.map((child) => (renderChild ? renderChild(child) : null))
        )}
      </div>
    );
  },
  exportTemplate: (node) => {
    const cssObj = convertStylesToCss(node.styles);
    const resolvedDirection = cssObj.flexDirection || node.props.direction || 'column';
    const gap = cssObj.gap || node.props.gap || '16px';
    const styleStr = Object.entries({ ...cssObj, display: cssObj.display || 'flex', flexDirection: resolvedDirection, gap })
      .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
      .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/([A-Z])/g, '-$1').toLowerCase()}:${v}`)
      .join(';');
    return `<div class="column-container flex w-full" style="${styleStr}"><!-- Children --></div>`;
  },
};

