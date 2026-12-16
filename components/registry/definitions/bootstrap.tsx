/* eslint-disable react-hooks/rules-of-hooks -- registry renderer callbacks invoke hooks in host render scope by design; runtime behavior unchanged */
import React from 'react';
import { ComponentDefinition } from '../types';
import { convertStylesToCss, getSafeCustomAttributes, parseInlineCss, stripOuterLayoutStyles } from '../helpers';
import { sanitizeCustomHtml } from '@/lib/security/sanitize';
import { interpolateDataPlaceholders } from '@/lib/editor/data-binding';

function buildHtmlScopedCss(nodeId: string, styles: Record<string, any> | undefined, hoverEffect?: string): string {
  const st = (styles || {}) as Record<string, any>;
  const scope = `[data-bootstrap-id="${nodeId}"] .bs-markup-root`;
  const rules: string[] = [];
  const textCol = st.textColor || st.color;
  if (textCol) rules.push(`${scope}, ${scope} p, ${scope} span:not(.badge):not([class*="bg-"]), ${scope} li { color: ${textCol}; }`);
  if (st.headingColor) rules.push(`${scope} h1, ${scope} h2, ${scope} h3, ${scope} h4, ${scope} h5, ${scope} h6 { color: ${st.headingColor}; }`);
  for (let h = 1; h <= 6; h++) {
    const hc = st[`h${h}Color`];
    const hs = st[`h${h}Size`];
    const hd = st[`h${h}TextDecoration`];
    if (hc) rules.push(`${scope} h${h} { color: ${hc} !important; }`);
    if (hs) rules.push(`${scope} h${h} { font-size: ${/^\d+(\.\d+)?$/.test(String(hs).trim()) ? `${String(hs).trim()}px` : hs} !important; }`);
    if (hd && hd !== 'none') rules.push(`${scope} h${h} { text-decoration-line: ${hd} !important; }`);
  }
  if (st.textDecoration && st.textDecoration !== 'none') {
    const decParts = [
      `text-decoration-line: ${st.textDecoration} !important;`,
      st.textDecorationStyle ? `text-decoration-style: ${st.textDecorationStyle} !important;` : '',
      st.textDecorationColor ? `text-decoration-color: ${st.textDecorationColor} !important;` : '',
      st.textDecorationThickness ? `text-decoration-thickness: ${st.textDecorationThickness} !important;` : '',
    ].filter(Boolean).join(' ');
    rules.push(`${scope} h1, ${scope} h2, ${scope} h3, ${scope} h4, ${scope} h5, ${scope} h6, ${scope} p, ${scope} li, ${scope} span:not([class*="material-symbols"]), ${scope} a { ${decParts} }`);
  }
  if (st.fontStyle && st.fontStyle !== 'normal') {
    rules.push(`${scope} h1, ${scope} h2, ${scope} h3, ${scope} p, ${scope} li, ${scope} span:not([class*="material-symbols"]), ${scope} a { font-style: ${st.fontStyle} !important; }`);
  }
  if (st.mutedColor) rules.push(`${scope} .text-muted, ${scope} .text-body-secondary, ${scope} small { color: ${st.mutedColor} !important; }`);
  if (st.linkColor || st.accentColor) rules.push(`${scope} a:not(.btn):not([class*="btn-"]) { color: ${st.linkColor || st.accentColor} !important; }`);
  if (st.linkFontSize) {
    const lfs = /^\d+(\.\d+)?$/.test(String(st.linkFontSize).trim()) ? `${String(st.linkFontSize).trim()}px` : st.linkFontSize;
    rules.push(`${scope} a:not(.btn):not([class*="btn-"]) { font-size: ${lfs} !important; }`);
  }
  if (st.ctaBgColor || st.ctaTextColor || st.buttonFontSize) {
    const bg = st.ctaBgColor ? `background-color: ${st.ctaBgColor} !important; border-color: ${st.ctaBgColor} !important;` : '';
    const fg = st.ctaTextColor ? `color: ${st.ctaTextColor} !important;` : '';
    const bfs = st.buttonFontSize
      ? `font-size: ${/^\d+(\.\d+)?$/.test(String(st.buttonFontSize).trim()) ? `${String(st.buttonFontSize).trim()}px` : st.buttonFontSize} !important;`
      : '';
    rules.push(`${scope} .btn:not([class*="btn-outline-"]), ${scope} .btn-primary, ${scope} button[type="button"]:not([class*="btn-outline-"]), ${scope} button[type="submit"]:not([class*="btn-outline-"]), ${scope} a.btn:not([class*="btn-outline-"]) { ${bg} ${fg} ${bfs} }`);
  }
  const typoParts = [
    st.fontFamily ? `font-family: ${st.fontFamily};` : '',
    st.fontSize ? `font-size: ${/^\d+(\.\d+)?$/.test(String(st.fontSize).trim()) ? `${String(st.fontSize).trim()}px` : st.fontSize};` : '',
    st.fontWeight ? `font-weight: ${st.fontWeight};` : '',
    st.lineHeight ? `line-height: ${st.lineHeight};` : '',
    st.letterSpacing ? `letter-spacing: ${st.letterSpacing};` : '',
    st.textTransform && st.textTransform !== 'none' ? `text-transform: ${st.textTransform};` : '',
    st.textAlign ? `text-align: ${st.textAlign};` : '',
  ].filter(Boolean).join(' ');
  if (typoParts) {
    rules.push(`${scope} { ${typoParts} }`);
    if (st.fontSize) {
      const fsz = /^\d+(\.\d+)?$/.test(String(st.fontSize).trim()) ? `${String(st.fontSize).trim()}px` : st.fontSize;
      rules.push(`${scope} p, ${scope} li, ${scope} span:not(.badge):not([class*="material-symbols"]) { font-size: ${fsz} !important; }`);
    }
  }
  if (st.objectFit || st.objectPosition) {
    rules.push(`${scope} img { ${st.objectFit ? `object-fit: ${st.objectFit};` : ''} ${st.objectPosition ? `object-position: ${st.objectPosition};` : ''} }`);
  }
  if (hoverEffect === 'lift') {
    rules.push(`[data-bootstrap-id="${nodeId}"] { transition: transform 0.25s ease, box-shadow 0.25s ease; } [data-bootstrap-id="${nodeId}"]:hover { transform: translateY(-4px); }`);
  } else if (hoverEffect === 'scale') {
    rules.push(`[data-bootstrap-id="${nodeId}"] { transition: transform 0.25s ease; } [data-bootstrap-id="${nodeId}"]:hover { transform: scale(1.02); }`);
  } else if (hoverEffect === 'glow') {
    rules.push(`[data-bootstrap-id="${nodeId}"] { transition: box-shadow 0.25s ease; } [data-bootstrap-id="${nodeId}"]:hover { box-shadow: 0 12px 32px -6px rgba(16, 185, 129, 0.28); }`);
  }
  return rules.join('\n');
}

export const bootstrapElementDefinition: ComponentDefinition = {
  type: 'bootstrap-element',
  label: 'Bootstrap Element',
  category: 'content',
  defaultProps: {
    title: 'Bootstrap Component',
    htmlMarkup: `<div class="p-4 bg-body-tertiary border rounded-3 text-center">
  <h4 class="fw-bold mb-2">Custom Bootstrap Component</h4>
  <p class="text-body-secondary small mb-3">Customize this element in the right inspector panel with HTML, CSS & JS.</p>
  <button type="button" class="btn btn-primary px-4 rounded-pill">Explore Craft →</button>
</div>`,
    bootstrapClasses: '',
    customCss: '',
    customJs: '',
    blockAlign: 'full',
    hoverEffect: 'none',
    customAttributes: {},
  },
  defaultStyles: {
    padding: '16px 0px',
  },
  editableControls: [
    { name: 'title', label: 'Block Name / Label', type: 'text', category: 'props' },
    {
      name: 'blockAlign',
      label: 'Block Static Placement',
      type: 'select',
      options: [
        { label: 'Full Width', value: 'full' },
        { label: 'Left Aligned', value: 'left' },
        { label: 'Centered', value: 'center' },
        { label: 'Right Aligned', value: 'right' },
      ],
      category: 'props',
    },
    {
      name: 'hoverEffect',
      label: 'Hover Interaction',
      type: 'select',
      options: [
        { label: 'None', value: 'none' },
        { label: 'Subtle Lift', value: 'lift' },
        { label: 'Scale Pop', value: 'scale' },
        { label: 'Emerald Glow', value: 'glow' },
      ],
      category: 'props',
      defaultValue: 'none',
    },
    { name: 'backgroundColor', label: 'Container Background', type: 'color', category: 'styles' },
    { name: 'headingColor', label: 'Heading Color (H1–H6)', type: 'color', category: 'styles' },
    { name: 'textColor', label: 'Body Text Color', type: 'color', category: 'styles' },
    { name: 'fontSize', label: 'Text Font Size', type: 'text', category: 'styles' },
    { name: 'fontWeight', label: 'Font Weight', type: 'text', category: 'styles' },
    {
      name: 'textDecoration',
      label: 'Text Decoration',
      type: 'select',
      options: [
        { label: 'None', value: 'none' },
        { label: 'Underline', value: 'underline' },
        { label: 'Strikethrough', value: 'line-through' },
        { label: 'Overline', value: 'overline' },
      ],
      category: 'styles',
    },
    {
      name: 'textTransform',
      label: 'Text Transform',
      type: 'select',
      options: [
        { label: 'None', value: 'none' },
        { label: 'UPPERCASE', value: 'uppercase' },
        { label: 'Capitalize', value: 'capitalize' },
        { label: 'lowercase', value: 'lowercase' },
      ],
      category: 'styles',
    },
    { name: 'linkColor', label: 'Link Text Color', type: 'color', category: 'styles' },
    { name: 'linkFontSize', label: 'Link Text Size', type: 'text', category: 'styles' },
    { name: 'ctaBgColor', label: 'Inner Button Background', type: 'color', category: 'styles' },
    { name: 'ctaTextColor', label: 'Inner Button Text Color', type: 'color', category: 'styles' },
    { name: 'buttonFontSize', label: 'Inner Button Text Size', type: 'text', category: 'styles' },
    { name: 'padding', label: 'Inner Padding', type: 'text', category: 'styles', defaultValue: '16px 0px' },
    { name: 'borderRadius', label: 'Border Radius', type: 'text', category: 'styles' },
    { name: 'htmlMarkup', label: 'HTML Markup', type: 'textarea', category: 'props' },
    { name: 'bootstrapClasses', label: 'Bootstrap Utility Classes', type: 'text', category: 'props' },
    { name: 'customCss', label: 'Scoped Custom CSS', type: 'textarea', category: 'props' },
    { name: 'customJs', label: 'Interactive JavaScript', type: 'textarea', category: 'props' },
  ],
  dataBindingSlots: ['store.name', 'products.list', 'collections.list', 'settings.contact'],
  allowedParents: ['page', 'section-container', 'grid-container', 'column-container', 'announcement-bar'],
  allowedChildren: [],
  renderer: ({ node, dataContext, interactive = false }) => {
    const containerRef = typeof window !== 'undefined' && typeof React.useRef === 'function'
      ? React.useRef<HTMLDivElement>(null)
      : { current: null as HTMLDivElement | null };
    const rawHtmlMarkup =
      node.props.htmlMarkup || node.props.rawHtml || node.props.html || '<!-- empty bootstrap element -->';
    const htmlMarkup = interpolateDataPlaceholders(rawHtmlMarkup, dataContext, node.dataBinding);
    const bootstrapClasses = node.props.bootstrapClasses || node.className || '';
    const customCss = node.props.customCss || '';
    const customJs = node.props.customJs || '';
    const blockAlign = node.props.blockAlign || 'full';
    const alignStyles: React.CSSProperties =
      blockAlign === 'center'
        ? { marginLeft: 'auto', marginRight: 'auto', ...(node.styles?.width ? {} : { width: 'fit-content' }) }
        : blockAlign === 'right'
          ? { marginLeft: 'auto', marginRight: '0', ...(node.styles?.width ? {} : { width: 'fit-content' }) }
          : blockAlign === 'left'
            ? { marginLeft: '0', marginRight: 'auto', ...(node.styles?.width ? {} : { width: 'fit-content' }) }
            : {};
    const customStyles: React.CSSProperties = {
      ...alignStyles,
      ...stripOuterLayoutStyles(convertStylesToCss(node.styles)),
      ...stripOuterLayoutStyles(parseInlineCss(node.props?.customCssInline)),
    };
    const scopedOverrides = buildHtmlScopedCss(node.id, node.styles, node.props.hoverEffect);

    const safeCustomAttrs = getSafeCustomAttributes({
      ...(typeof node.props.customAttributes === 'object' && node.props.customAttributes ? node.props.customAttributes : {}),
      ...(typeof node.customAttributes === 'object' && node.customAttributes ? node.customAttributes : {}),
    });

    // Run custom script safely on mount/change without duplicate side-effects
    if (typeof window !== 'undefined' && typeof React.useEffect === 'function') {
      React.useEffect(() => {
        if (!containerRef.current) return;
        let cleanupFn: void | (() => void);

        // Run interactive JS in browser (both Builder canvas & Store Preview CSR), unless SSR <script> already executed
        const sig = `${node.id}:${customJs}:${htmlMarkup}`;
        if (
          customJs &&
          customJs.trim().length > 0 &&
          containerRef.current.dataset.ssrJsRan !== '1' &&
          containerRef.current.dataset.jsSig !== sig
        ) {
          containerRef.current.dataset.jsSig = sig;
          try {
            const root = containerRef.current.querySelector('.bs-markup-root');
            const targetEl = (root && root.firstElementChild) || containerRef.current.firstElementChild;
            const fn = new Function('container', 'element', customJs);
            cleanupFn = fn(containerRef.current, targetEl);
          } catch (err) {
            console.warn('Bootstrap element script execution notice:', err);
          }
        }
        return () => {
          if (typeof cleanupFn === 'function') {
            try { cleanupFn(); } catch { }
          }
        };
      }, [node.id, htmlMarkup, customJs, interactive, containerRef]);
    }

    const sanitizedHtml = sanitizeCustomHtml(htmlMarkup);
    const safeCustomCss = [customCss ? customCss.replace(/<\/style/gi, '<\\/style') : '', scopedOverrides]
      .filter(Boolean)
      .join('\n');

    return (
      <div
        ref={containerRef}
        data-component-id={node.id}
        data-component-type={node.type}
        data-bootstrap-id={node.id}
        {...safeCustomAttrs}
        className={`sovereign-bootstrap-component ${bootstrapClasses}`}
        style={customStyles}
      >
        {safeCustomCss && (
          <style dangerouslySetInnerHTML={{ __html: safeCustomCss }} />
        )}
        <div
          className="bs-markup-root"
          dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
        />
        {!interactive && customJs && customJs.trim().length > 0 && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){function run(){try{var container=document.querySelector('[data-bootstrap-id="${node.id}"]')||document.querySelector('[data-component-id="${node.id}"]');if(!container||container.dataset.ssrJsRan==='1')return;container.dataset.ssrJsRan='1';var root=container.querySelector('.bs-markup-root');var element=(root&&root.firstElementChild)||container.firstElementChild;var fn=new Function('container','element',${JSON.stringify(customJs)});fn(container,element);}catch(e){console.warn('Bootstrap element runtime:',e);}}if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',run);}else{run();}})();`,
            }}
          />
        )}
      </div>
    );
  },
  exportTemplate: (node, dataContext) => {
    const rawHtmlMarkup = node.props.htmlMarkup || node.props.rawHtml || '';
    const interpolated = interpolateDataPlaceholders(rawHtmlMarkup, dataContext, node.dataBinding);
    const sanitizedHtml = sanitizeCustomHtml(interpolated);
    const bootstrapClasses = node.props.bootstrapClasses || '';
    const customCss = node.props.customCss || '';
    const customJs = node.props.customJs || '';
    const blockAlign = node.props.blockAlign || 'full';
    const alignObj: Record<string, string> =
      blockAlign === 'center'
        ? { marginLeft: 'auto', marginRight: 'auto' }
        : blockAlign === 'right'
          ? { marginLeft: 'auto', marginRight: '0' }
          : blockAlign === 'left'
            ? { marginLeft: '0', marginRight: 'auto' }
            : {};
    const cssObj = { ...alignObj, ...convertStylesToCss(node.styles), ...parseInlineCss(node.styles?.customCss || node.props?.customCssInline) };
    const styleAttr = Object.entries(cssObj)
      .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
      .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/([A-Z])/g, '-$1').toLowerCase()}:${v}`)
      .join(';');
    const safeAttrs = getSafeCustomAttributes({
      ...(typeof node.props.customAttributes === 'object' && node.props.customAttributes ? node.props.customAttributes : {}),
      ...(typeof node.customAttributes === 'object' && node.customAttributes ? node.customAttributes : {}),
    });
    const attrStr = Object.entries(safeAttrs)
      .filter(([k]) => k !== 'data-component-id' && k !== 'data-component-type' && k !== 'data-bootstrap-id')
      .map(([k, v]) => ` ${k}="${String(v).replace(/"/g, '&quot;')}"`)
      .join('');
    const scopedOverrides = buildHtmlScopedCss(node.id, node.styles, node.props.hoverEffect);
    const safeCss = [customCss ? customCss.replace(/<\/style/gi, '<\\/style') : '', scopedOverrides].filter(Boolean).join('\n');

    let output = `<div class="sovereign-bootstrap-component ${bootstrapClasses}" data-bootstrap-id="${node.id}" data-component-id="${node.id}"${attrStr}${styleAttr ? ` style="${styleAttr}"` : ''}>`;
    if (safeCss && safeCss.trim()) {
      output += `<style>${safeCss}</style>`;
    }
    output += `<div class="bs-markup-root">\n${sanitizedHtml}\n</div>`;
    if (customJs && customJs.trim()) {
      output += `<script>(function(){ try { var container = document.querySelector('[data-bootstrap-id="${node.id}"]') || document.querySelector('[data-component-id="${node.id}"]'); var root = container && container.querySelector('.bs-markup-root'); var element = (root && root.firstElementChild) || (container && container.firstElementChild); var fn = new Function('container', 'element', ${JSON.stringify(customJs)}); fn(container, element); } catch(e){ console.error(e); } })();</script>\n`;
    }
    output += `</div>`;
    return output;
  },
};

