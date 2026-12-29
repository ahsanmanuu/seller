import React from 'react';
import { ComponentNode, PageModel, Theme } from '@/lib/schemas/blueprint';
import { getComponentDefinition } from '../registry';
import { CanvasComponentToolbar } from '../editor/CanvasComponentToolbar';
import { sanitizeCustomHtml } from '@/lib/security/sanitize';
import { convertStylesToCss, parseInlineCss, getSafeCustomAttributes, detectSurfaceTone } from '../registry/helpers';
import { resolveEffectiveNode } from '@/lib/theme/inheritance';
import { resolveDataBoundNode } from '@/lib/editor/data-binding';
import { buildScopedTypographyCss } from '@/lib/editor/scoped-typography-css';
import { hasCanvasDragPayload, handleCanvasDropEvent } from '@/lib/editor/canvas-dnd';

export interface ComponentRendererProps {
  node: ComponentNode;
  page?: PageModel;
  theme?: Theme;
  dataContext?: {
    products?: any[];
    inventory?: any[];
    orders?: any[];
    logistics?: any[];
    settings?: any;
    store?: any;
    [key: string]: any;
  };
  interactive?: boolean;
  selectedComponentId?: string | null;
  onSelectComponent?: (id: string) => void;
  activeViewport?: 'desktop' | 'laptop' | 'tablet' | 'mobile';
}

export const ComponentRenderer: React.FC<ComponentRendererProps> = ({
  node,
  page,
  theme,
  dataContext,
  interactive = false,
  selectedComponentId,
  onSelectComponent,
  activeViewport,
}) => {
  const [isDropOver, setIsDropOver] = React.useState(false);
  const definition = getComponentDefinition(node.type);
  const effectiveBp: 'desktop' | 'tablet' | 'mobile' =
    activeViewport === 'mobile'
      ? 'mobile'
      : activeViewport === 'tablet'
        ? 'tablet'
        : 'desktop';
  const effectiveResolved = page || theme || node.responsiveStyles
    ? resolveEffectiveNode(node, page, theme, activeViewport ? effectiveBp : undefined)
    : node;
  const { node: resolvedNode, hiddenByFallback } = resolveDataBoundNode(effectiveResolved, dataContext);

  if (hiddenByFallback && !interactive) {
    return null;
  }

  // Runtime Conditional Visibility evaluation (always | logged_in | cart_not_empty | etc.)
  const condVis = (resolvedNode as any).conditionalVisibility || (node as any).conditionalVisibility;
  if (!interactive && condVis && condVis !== 'always' && typeof window !== 'undefined') {
    try {
      if (condVis === 'logged_in' || condVis === 'logged_out') {
        const { useBuyerAuthStore } = require('@/stores/buyer-auth-store');
        const loggedIn = Boolean(useBuyerAuthStore.getState()?.isAuthenticated && useBuyerAuthStore.getState()?.user);
        if (condVis === 'logged_in' && !loggedIn) return null;
        if (condVis === 'logged_out' && loggedIn) return null;
      } else if (condVis === 'cart_not_empty' || condVis === 'cart_empty') {
        const { usePreviewCommerceStore } = require('@/stores/preview-commerce-store');
        const cartLen = Array.isArray(usePreviewCommerceStore.getState()?.cart) ? usePreviewCommerceStore.getState().cart.length : 0;
        if (condVis === 'cart_not_empty' && cartLen === 0) return null;
        if (condVis === 'cart_empty' && cartLen > 0) return null;
      }
    } catch {}
  }

  // If node is explicitly hidden in blueprint visibility rules
  if (node.visibility?.hidden) {
    return null;
  }

  // Active simulated viewport visibility filter (including responsiveStyles display: 'none')
  if (activeViewport) {
    if (activeViewport === 'mobile' && (node.visibility?.mobile === false || node.responsiveStyles?.mobile?.display === 'none')) return null;
    if (activeViewport === 'tablet' && (node.visibility?.tablet === false || node.responsiveStyles?.tablet?.display === 'none')) return null;
    if ((activeViewport === 'desktop' || activeViewport === 'laptop') && (node.visibility?.desktop === false || node.responsiveStyles?.desktop?.display === 'none')) return null;
  }

  // Responsive CSS class helpers (only apply media-query hiding when not overriding with simulated viewport)
  const responsiveClasses: string[] = [];
  if (!activeViewport) {
    if (node.visibility?.desktop === false) responsiveClasses.push('lg:hidden');
    if (node.visibility?.tablet === false) responsiveClasses.push('md:max-lg:hidden');
    if (node.visibility?.mobile === false) responsiveClasses.push('max-md:hidden');
  }

  const isSelected = interactive && selectedComponentId === node.id;

  const handleDragStart = (e: React.DragEvent) => {
    if (!interactive || node.locked) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'LABEL'].includes(target.tagName) ||
        (target.closest('[role="toolbar"], [data-sovereign-editor-ui="true"]') &&
          !target.closest('[data-sovereign-drag-handle="true"]')))
    ) {
      e.preventDefault();
      return;
    }
    e.stopPropagation();
    e.dataTransfer.setData('application/sovereign-canvas-node', JSON.stringify({ id: node.id, type: node.type }));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!interactive || !hasCanvasDragPayload(e.dataTransfer.types)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = e.dataTransfer.types.includes('application/sovereign-canvas-node') ? 'move' : 'copy';
    if (!isDropOver) setIsDropOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!interactive) return;
    e.stopPropagation();
    if (isDropOver) setIsDropOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    if (!interactive) return;
    setIsDropOver(false);
    handleCanvasDropEvent(e, node);
  };

  const handleClick = (e: React.MouseEvent) => {
    if (interactive && onSelectComponent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[role="toolbar"], [data-sovereign-editor-ui="true"]')) return;
      if (target?.closest('a, [href], area')) {
        e.preventDefault();
      }
      e.stopPropagation();
      onSelectComponent(node.id);
    }
  };

  const handleHtmlCaptureClick = (e: React.MouseEvent) => {
    if (!interactive) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[role="toolbar"], [data-sovereign-editor-ui="true"]')) return;
    e.preventDefault();
    e.stopPropagation();
    onSelectComponent?.(node.id);
  };

  const handleCaptureSubmit = (e: React.FormEvent) => {
    if (interactive) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // Live override from HTML & Bootstrap Studio (bootstrap-element & custom-html use their own renderer with JS & attribute bindings)
  const hasHtmlOverride =
    node.type !== 'bootstrap-element' &&
    node.type !== 'custom-html' &&
    Boolean(
      node.props?.hasHtmlOverride ||
      (node.props?.htmlMarkup && typeof node.props.htmlMarkup === 'string' && node.props.htmlMarkup.trim().length > 0)
    );

  const animClass =
    node.animation && node.animation !== 'none' ? `sovereign-anim-${node.animation}` : '';
  const safeNodeClass = `sovereign-node-${String(node.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const extraInlineCss = parseInlineCss(
    resolvedNode.styles?.customCss ||
      (resolvedNode as any).customCss ||
      (node as any).customCss ||
      node.styles?.customCss ||
      node.props?.customCssInline
  );
  const st = (resolvedNode.styles || {}) as Record<string, any>;
  const surfaceTone = detectSurfaceTone(st.backgroundColor || st.background);
  const cssConverted = convertStylesToCss(resolvedNode.styles) as Record<string, any>;
  const propagatedCssVars: Record<string, any> = {};
  for (const [k, v] of Object.entries(cssConverted)) {
    if (k.startsWith('--') && v !== undefined && v !== '') {
      propagatedCssVars[k] = v;
    }
  }
  const blockAlignProp = resolvedNode.props?.blockAlign;
  const blockAlignMargins: React.CSSProperties =
    st.width && st.width !== '100%' && !st.margin && !st.marginLeft && !st.marginRight
      ? blockAlignProp === 'center'
        ? { marginLeft: 'auto', marginRight: 'auto' }
        : blockAlignProp === 'right'
        ? { marginLeft: 'auto', marginRight: '0' }
        : blockAlignProp === 'left'
        ? { marginLeft: '0', marginRight: 'auto' }
        : {}
      : {};
  const outerLayoutStyles: React.CSSProperties = {
    ...(st.position ? { position: st.position as any } : {}),
    ...(st.top ? { top: st.top } : {}),
    ...(st.right ? { right: st.right } : {}),
    ...(st.bottom ? { bottom: st.bottom } : {}),
    ...(st.left ? { left: st.left } : {}),
    ...(st.display ? { display: st.display as any } : {}),
    ...(st.alignSelf ? { alignSelf: st.alignSelf } : {}),
    ...(st.justifySelf ? { justifySelf: st.justifySelf } : {}),
    ...(st.flex ? { flex: st.flex } : {}),
    ...(st.flexGrow !== undefined ? { flexGrow: st.flexGrow } : {}),
    ...(st.flexShrink !== undefined ? { flexShrink: st.flexShrink } : {}),
    ...(st.order !== undefined ? { order: st.order } : {}),
    ...(st.width ? { width: st.width } : {}),
    ...(st.maxWidth ? { maxWidth: st.maxWidth } : {}),
    ...(st.minWidth ? { minWidth: st.minWidth } : {}),
    ...(st.height ? { height: st.height } : {}),
    ...(st.minHeight ? { minHeight: st.minHeight } : {}),
    ...(st.maxHeight ? { maxHeight: st.maxHeight } : {}),
    ...(st.aspectRatio ? { aspectRatio: st.aspectRatio } : {}),
    ...(st.margin ? { margin: st.margin } : {}),
    ...(st.marginTop ? { marginTop: st.marginTop } : {}),
    ...(st.marginRight ? { marginRight: st.marginRight } : {}),
    ...(st.marginBottom ? { marginBottom: st.marginBottom } : {}),
    ...(st.marginLeft ? { marginLeft: st.marginLeft } : {}),
    ...blockAlignMargins,
    ...(st.overflow ? { overflow: st.overflow as any } : {}),
    ...(st.zIndex !== undefined ? { zIndex: st.zIndex } : {}),
    ...propagatedCssVars,
    ...extraInlineCss,
  };

  const startCanvasResize = (e: React.MouseEvent, axis: 'x' | 'y' | 'xy') => {
    if (!interactive || node.locked) return;
    e.preventDefault();
    e.stopPropagation();
    const wrapper = (e.currentTarget as HTMLElement).parentElement;
    if (!wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = rect.width;
    const startH = rect.height;
    const finalPatch: Record<string, any> = {};

    const onMove = (ev: MouseEvent) => {
      if (axis === 'x' || axis === 'xy') {
        const nextW = Math.max(120, Math.round(startW + (ev.clientX - startX)));
        finalPatch.width = `${nextW}px`;
        wrapper.style.width = finalPatch.width;
      }
      if (axis === 'y' || axis === 'xy') {
        const nextH = Math.max(40, Math.round(startH + (ev.clientY - startY)));
        finalPatch.minHeight = `${nextH}px`;
        wrapper.style.minHeight = finalPatch.minHeight;
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (Object.keys(finalPatch).length > 0) {
        try {
          const { useBuilderStore } = require('@/stores/builder-store');
          const store = useBuilderStore.getState();
          store.updateComponentStyles(store.currentPageId, node.id, finalPatch);
        } catch {}
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };
  const wrapperPositionClass = st.position ? '' : 'relative';
  const wrapperStyleProp = Object.keys(outerLayoutStyles).length > 0 ? outerLayoutStyles : undefined;
  const mergedCustomAttrs = getSafeCustomAttributes({
    ...(node.props?.customAttributes && typeof node.props.customAttributes === 'object'
      ? node.props.customAttributes
      : {}),
    ...((node as any).attributes && typeof (node as any).attributes === 'object'
      ? (node as any).attributes
      : {}),
    ...(node.customAttributes && typeof node.customAttributes === 'object'
      ? node.customAttributes
      : {}),
  });

  if (hasHtmlOverride) {
    const rawMarkup = resolvedNode.props?.htmlMarkup || resolvedNode.props?.rawHtml || resolvedNode.props?.html || '';
    const sanitizedHtml = sanitizeCustomHtml(rawMarkup);
    const bootstrapClasses = resolvedNode.props?.bootstrapClasses || '';
    const customCss = String(resolvedNode.props?.customCss || '').replace(/<\/style/gi, '<\\/style');
    const customJs = resolvedNode.props?.customJs || '';
    const htmlBlockAlign = resolvedNode.props?.blockAlign || 'full';
    const htmlAlignStyles: React.CSSProperties =
      htmlBlockAlign === 'center'
        ? { marginLeft: 'auto', marginRight: 'auto' }
        : htmlBlockAlign === 'right'
        ? { marginLeft: 'auto', marginRight: '0' }
        : htmlBlockAlign === 'left'
        ? { marginLeft: '0', marginRight: 'auto' }
        : {};
    const convertedInner = convertStylesToCss(resolvedNode.styles) as Record<string, any>;
    const outerSkipKeys = new Set([
      'width', 'maxWidth', 'minWidth', 'height', 'minHeight', 'maxHeight',
      'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
      'position', 'top', 'right', 'bottom', 'left', 'zIndex', 'overflow',
    ]);
    const innerStylesOnly: Record<string, any> = {};
    for (const [k, v] of Object.entries(convertedInner)) {
      if (!outerSkipKeys.has(k)) innerStylesOnly[k] = v;
    }
    const customStyles: React.CSSProperties = { ...htmlAlignStyles, ...innerStylesOnly };
    const scopedHtmlOverrides = [
      (st.textColor || st.color) ? `[data-bootstrap-id="${node.id}"] .bs-markup-root, [data-bootstrap-id="${node.id}"] .bs-markup-root p, [data-bootstrap-id="${node.id}"] .bs-markup-root span:not(.badge), [data-bootstrap-id="${node.id}"] .bs-markup-root li { color: ${st.textColor || st.color} !important; }` : '',
      st.fontSize ? `[data-bootstrap-id="${node.id}"] .bs-markup-root, [data-bootstrap-id="${node.id}"] .bs-markup-root p, [data-bootstrap-id="${node.id}"] .bs-markup-root span:not(.badge):not([class*="material-symbols"]), [data-bootstrap-id="${node.id}"] .bs-markup-root li { font-size: ${/^\d+(\.\d+)?$/.test(String(st.fontSize).trim()) ? `${String(st.fontSize).trim()}px` : st.fontSize} !important; }` : '',
      st.headingColor ? `[data-bootstrap-id="${node.id}"] .bs-markup-root h1, [data-bootstrap-id="${node.id}"] .bs-markup-root h2, [data-bootstrap-id="${node.id}"] .bs-markup-root h3, [data-bootstrap-id="${node.id}"] .bs-markup-root h4, [data-bootstrap-id="${node.id}"] .bs-markup-root h5, [data-bootstrap-id="${node.id}"] .bs-markup-root h6 { color: ${st.headingColor} !important; }` : '',
      (st.linkColor || st.accentColor) ? `[data-bootstrap-id="${node.id}"] .bs-markup-root a:not(.btn):not([class*="btn-"]) { color: ${st.linkColor || st.accentColor} !important; }` : '',
      st.linkFontSize ? `[data-bootstrap-id="${node.id}"] .bs-markup-root a:not(.btn):not([class*="btn-"]) { font-size: ${/^\d+(\.\d+)?$/.test(String(st.linkFontSize).trim()) ? `${String(st.linkFontSize).trim()}px` : st.linkFontSize} !important; }` : '',
      (st.ctaBgColor || st.ctaTextColor || st.buttonFontSize) ? `[data-bootstrap-id="${node.id}"] .bs-markup-root .btn:not([class*="btn-outline-"]), [data-bootstrap-id="${node.id}"] .bs-markup-root button:not([class*="btn-outline-"]) { ${st.ctaBgColor ? `background-color:${st.ctaBgColor} !important;border-color:${st.ctaBgColor} !important;` : ''} ${st.ctaTextColor ? `color:${st.ctaTextColor} !important;` : ''} ${st.buttonFontSize ? `font-size:${/^\d+(\.\d+)?$/.test(String(st.buttonFontSize).trim()) ? `${String(st.buttonFontSize).trim()}px` : st.buttonFontSize} !important;` : ''} }` : '',
      (st.objectFit || st.objectPosition) ? `[data-bootstrap-id="${node.id}"] .bs-markup-root img { ${st.objectFit ? `object-fit:${st.objectFit};` : ''} ${st.objectPosition ? `object-position:${st.objectPosition};` : ''} }` : '',
      st.textAlign ? `[data-bootstrap-id="${node.id}"] .bs-markup-root { text-align: ${st.textAlign}; }` : '',
      st.fontFamily ? `[data-bootstrap-id="${node.id}"] .bs-markup-root { font-family: ${st.fontFamily}; }` : '',
    ].filter(Boolean).join('\n');
    const combinedCustomCss = [customCss, scopedHtmlOverrides].filter(Boolean).join('\n');

    return (
      <div
        draggable={interactive && !node.locked}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClickCapture={handleHtmlCaptureClick}
        onClick={handleClick}
        onSubmitCapture={handleCaptureSubmit}
        data-component-id={node.id}
        data-component-type={node.type}
        {...mergedCustomAttrs}
        style={wrapperStyleProp}
        className={`${wrapperPositionClass} transition-all duration-150 ${safeNodeClass} ${node.className || ''} ${animClass} ${responsiveClasses.join(' ')} ${
          isDropOver
            ? 'ring-2 ring-emerald-400 bg-emerald-500/10 z-40'
            : isSelected
            ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-slate-950 shadow-lg shadow-emerald-500/20 z-40'
            : interactive
            ? 'hover:ring-1 hover:ring-emerald-500/50 cursor-pointer'
            : ''
        }`}
      >
        {isSelected && (
          <CanvasComponentToolbar
            node={node}
            label={definition?.label ? `${definition.label} (Custom HTML)` : (node.name || 'Custom HTML Element')}
          />
        )}
        <div
          data-bootstrap-id={node.id}
          className={`sovereign-bootstrap-component ${bootstrapClasses}`}
          style={customStyles}
        >
          {combinedCustomCss && (
            <style dangerouslySetInnerHTML={{ __html: combinedCustomCss }} />
          )}
          <div
            className="bs-markup-root"
            dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
          />
          {!interactive && customJs && customJs.trim().length > 0 && (
            <script
              dangerouslySetInnerHTML={{
                __html: `(function(){function run(){try{var container=document.querySelector('[data-bootstrap-id="${node.id}"]')||document.querySelector('[data-component-id="${node.id}"]');if(!container||container.dataset.ssrJsRan==='1')return;container.dataset.ssrJsRan='1';var root=container.querySelector('.bs-markup-root')||container;var element=root.firstElementChild||container.firstElementChild;var fn=new Function('container','element',${JSON.stringify(customJs)});fn(container,element);}catch(e){console.warn('HTML override runtime:',e);}}if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',run);}else{run();}})();`,
              }}
            />
          )}
        </div>
      </div>
    );
  }

  // Handle Unknown Component Types (check for raw HTML fallback before reporting unknown)
  if (!definition) {
    const rawFallbackHtml = node.props?.rawHtml || node.props?.html;
    if (rawFallbackHtml && typeof rawFallbackHtml === 'string' && rawFallbackHtml.trim().length > 0) {
      const sanitizedFallback = sanitizeCustomHtml(rawFallbackHtml);
      const customStyles = convertStylesToCss(resolvedNode.styles);
      const customCss = String(node.props?.customCss || '').replace(/<\/style/gi, '<\\/style');
      const customJs = node.props?.customJs || '';
      return (
        <div
          draggable={interactive && !node.locked}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClickCapture={handleHtmlCaptureClick}
          onClick={handleClick}
          onSubmitCapture={handleCaptureSubmit}
          data-component-id={node.id}
          data-component-type={node.type}
          data-bootstrap-id={node.id}
          {...mergedCustomAttrs}
          style={wrapperStyleProp}
          className={`${wrapperPositionClass} transition-all duration-150 ${safeNodeClass} ${node.className || ''} ${animClass} ${responsiveClasses.join(' ')} ${
            isDropOver
              ? 'ring-2 ring-emerald-400 bg-emerald-500/10 z-20'
              : isSelected
              ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-slate-950 shadow-lg shadow-emerald-500/20 z-10'
              : interactive
              ? 'hover:ring-1 hover:ring-emerald-500/50 cursor-pointer'
              : ''
          }`}
        >
          {isSelected && typeof CanvasComponentToolbar === 'function' && (
            <CanvasComponentToolbar node={node} label={node.name || 'Embedded Custom Section'} />
          )}
          {customCss && <style dangerouslySetInnerHTML={{ __html: customCss }} />}
          <div style={customStyles} dangerouslySetInnerHTML={{ __html: sanitizedFallback }} />
          {!interactive && customJs && customJs.trim().length > 0 && (
            <script
              dangerouslySetInnerHTML={{
                __html: `(function(){function run(){try{var container=document.querySelector('[data-bootstrap-id="${node.id}"]')||document.querySelector('[data-component-id="${node.id}"]');if(!container||container.dataset.ssrJsRan==='1')return;container.dataset.ssrJsRan='1';var element=container.firstElementChild;var fn=new Function('container','element',${JSON.stringify(customJs)});fn(container,element);}catch(e){console.warn('Embedded HTML runtime:',e);}}if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',run);}else{run();}})();`,
              }}
            />
          )}
        </div>
      );
    }

    return (
      <div
        data-component-id={node.id}
        data-component-type={node.type}
        className="p-4 border border-dashed border-rose-800 bg-rose-950/20 text-rose-300 text-xs rounded-xl"
      >
        Unknown component type: <span className="font-mono font-bold">{node.type}</span> ({node.name})
      </div>
    );
  }

  const RendererComponent = definition.renderer;

  const isHtmlComponentType = node.type === 'bootstrap-element' || node.type === 'custom-html';

  const barPlacement = String(node.props?.barPlacement || '');
  const isStickyNav =
    (node.type === 'header' && node.props?.sticky !== false) ||
    (node.type === 'announcement-bar' &&
      (['sticky', 'sticky-top', 'floating-top'].includes(barPlacement) || node.props?.sticky === true));

  const scopedTypoCss = buildScopedTypographyCss(node.id, resolvedNode.styles);

  return (
    <div
      data-component-id={node.id}
      data-component-type={node.type}
      data-sovereign-id={node.id}
      data-sovereign-type={node.type}
      {...(surfaceTone ? { 'data-surface-tone': surfaceTone } : {})}
      draggable={interactive && !node.locked}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClickCapture={isHtmlComponentType ? handleHtmlCaptureClick : undefined}
      onClick={handleClick}
      onSubmitCapture={handleCaptureSubmit}
      {...mergedCustomAttrs}
      style={wrapperStyleProp}
      className={`${isStickyNav ? `sticky top-0 ${node.type === 'announcement-bar' ? 'z-50' : 'z-[9990]'}` : 'relative'} transition-all duration-150 ${safeNodeClass} ${node.className || ''} ${animClass} ${responsiveClasses.join(' ')} ${
        isDropOver
          ? 'ring-2 ring-emerald-400 bg-emerald-500/10 z-40'
          : isSelected
          ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-slate-950 shadow-lg shadow-emerald-500/20 z-40'
          : interactive
          ? 'hover:ring-1 hover:ring-emerald-500/50 cursor-pointer'
          : ''
      }`}
    >
      {isSelected && typeof CanvasComponentToolbar === 'function' && (
        <CanvasComponentToolbar node={node} label={definition.label} />
      )}
      {scopedTypoCss && <style dangerouslySetInnerHTML={{ __html: scopedTypoCss }} />}
      {isSelected && interactive && !node.locked && (
        <>
          <div
            data-resize-handle="x"
            onMouseDown={(e) => startCanvasResize(e, 'x')}
            title="Drag horizontally to resize width"
            className="hidden sm:block absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-8 rounded-full bg-emerald-500 border border-slate-950 shadow cursor-ew-resize z-50 opacity-85 hover:opacity-100"
          />
          <div
            data-resize-handle="y"
            onMouseDown={(e) => startCanvasResize(e, 'y')}
            title="Drag vertically to resize height"
            className="hidden sm:block absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-8 h-2.5 rounded-full bg-emerald-500 border border-slate-950 shadow cursor-ns-resize z-50 opacity-85 hover:opacity-100"
          />
          <div
            data-resize-handle="xy"
            onMouseDown={(e) => startCanvasResize(e, 'xy')}
            title="Drag corner to resize width & height"
            className="hidden sm:block absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-slate-950 shadow cursor-nwse-resize z-50"
          />
        </>
      )}
      <RendererComponent
        node={resolvedNode}
        dataContext={dataContext}
        interactive={interactive}
        selectedComponentId={selectedComponentId}
        onSelectComponent={onSelectComponent}
        activeViewport={activeViewport}
        renderChild={(child) => (
          <ComponentRenderer
            key={child.id}
            node={child}
            page={page}
            theme={theme}
            dataContext={dataContext}
            interactive={interactive}
            selectedComponentId={selectedComponentId}
            onSelectComponent={onSelectComponent}
            activeViewport={activeViewport}
          />
        )}
      />
    </div>
  );
};

