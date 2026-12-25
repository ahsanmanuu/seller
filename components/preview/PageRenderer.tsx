import React from 'react';
import { PageModel, Theme } from '@/lib/schemas/blueprint';
import { SectionRenderer } from './SectionRenderer';
import { generateThemeCssVariables } from '@/lib/theme/inheritance';
import { sanitizeCss } from '@/lib/security/sanitize';

export interface PageRendererProps {
  page: PageModel;
  theme: Theme;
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
  className?: string;
  activeViewport?: 'desktop' | 'laptop' | 'tablet' | 'mobile';
}

export const PageRenderer: React.FC<PageRendererProps> = ({
  page,
  theme,
  dataContext,
  interactive = false,
  selectedComponentId,
  onSelectComponent,
  className = '',
  activeViewport,
}) => {
  // Compute Theme CSS Custom Properties with Page-level overrides
  const themeVariables: React.CSSProperties = {
    ...generateThemeCssVariables(theme, page),
    backgroundColor: page.backgroundColor || 'var(--color-background, ' + theme.colors.background + ')',
    backgroundImage: page.backgroundImage ? `url(${page.backgroundImage})` : undefined,
    color: 'var(--color-text, ' + theme.colors.text + ')',
    fontFamily: theme.typography.fontBody,
  };

  // Respect sectionOrder if present
  let sections = page.sections || [];
  if (page.sectionOrder && page.sectionOrder.length > 0) {
    const orderMap = new Map(page.sectionOrder.map((id, index) => [id, index]));
    sections = [...sections].sort((a, b) => {
      const idxA = orderMap.has(a.id) ? orderMap.get(a.id)! : 999;
      const idxB = orderMap.has(b.id) ? orderMap.get(b.id)! : 999;
      return idxA - idxB;
    });
  }

  const isContained = page.layout === 'contained';
  const containerMaxWidth = page.containerWidth || theme.layout?.maxWidth || '1280px';
  const themeEffectPreset = (theme as any)?.effects?.themeEffectPreset || '';
  const sanitizedThemeCustomCss = (theme as any)?.customCss
    ? sanitizeCss(String((theme as any).customCss))
    : '';

  return (
    <div
      data-page-id={page.id}
      data-sovereign-page-id={page.id}
      data-page-path={page.path}
      data-page-layout={page.layout || 'default'}
      data-bs-theme={theme.mode === 'dark' ? 'dark' : 'light'}
      data-theme={theme.mode === 'dark' ? 'dark' : 'light'}
      data-theme-effect={themeEffectPreset}
      data-active-viewport={activeViewport || 'desktop'}
      style={themeVariables}
      className={`min-h-full w-full transition-colors duration-200 selection:bg-emerald-500 selection:text-slate-950 ${className}`}
    >
      <link rel="stylesheet" href="/static/storefront_polish.css" data-sh-polish="1" />
      <style
        id="sovereign-canvas-typography-css"
        dangerouslySetInnerHTML={{
          __html: `
            [style*="--heading-color"] h1:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--heading-color"] h2:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--heading-color"] h3:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--heading-color"] h4:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--heading-color"] h5:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--heading-color"] h6:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--heading-color"] .font-heading:not([data-sovereign-editor-ui] *):not([style*="color"]) { color: var(--heading-color) !important; }
            [style*="--text-color"] p:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--text-color"] li:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--text-color"] label:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--text-color"] span:not([data-sovereign-editor-ui] *):not([class*="badge"]):not([class*="material-symbols"]):not([style*="color"]) { color: var(--text-color) !important; }
            [style*="--muted-color"] .text-slate-400:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--muted-color"] .text-slate-500:not([data-sovereign-editor-ui] *):not([style*="color"]) { color: var(--muted-color) !important; }
            [style*="--link-color"] a:not([data-sovereign-editor-ui] *):not(.btn):not(.btn-primary):not([role="button"]):not([style*="color"]) { color: var(--link-color) !important; }
            [style*="--font-size"] p:not([data-sovereign-editor-ui] *):not([style*="font-size"]),
            [style*="--font-size"] li:not([data-sovereign-editor-ui] *):not([style*="font-size"]),
            [style*="--font-size"] td:not([data-sovereign-editor-ui] *):not([style*="font-size"]),
            [style*="--font-size"] span:not([data-sovereign-editor-ui] *):not([class*="material-symbols"]):not([class*="badge"]):not([style*="font-size"]) { font-size: var(--font-size) !important; }
            [style*="--link-font-size"] a:not([data-sovereign-editor-ui] *):not(.btn):not(.btn-primary):not([role="button"]):not([style*="font-size"]) { font-size: var(--link-font-size) !important; }
            [style*="--btn-font-size"] button:not([data-sovereign-editor-ui] *):not([style*="font-size"]),
            [style*="--btn-font-size"] .btn:not([data-sovereign-editor-ui] *):not([style*="font-size"]),
            [style*="--btn-font-size"] .btn-primary:not([data-sovereign-editor-ui] *):not([style*="font-size"]),
            [style*="--btn-font-size"] a[role="button"]:not([data-sovereign-editor-ui] *):not([style*="font-size"]) { font-size: var(--btn-font-size) !important; }
            [style*="--cta-bg"] button:not([data-sovereign-editor-ui] *):not([class*="carousel-dot"]):not([data-hero-dot]):not([data-banner-dot]):not([class*="btn-outline"]):not([style*="background"]),
            [style*="--cta-bg"] .btn:not([data-sovereign-editor-ui] *):not([class*="btn-outline"]):not([style*="background"]),
            [style*="--cta-bg"] .btn-primary:not([data-sovereign-editor-ui] *):not([style*="background"]),
            [style*="--cta-bg"] a[role="button"]:not([data-sovereign-editor-ui] *):not([style*="background"]) { background: var(--cta-bg) !important; background-color: var(--cta-bg) !important; border-color: var(--cta-bg) !important; }
            [style*="--cta-text"] button:not([data-sovereign-editor-ui] *):not([class*="carousel-dot"]):not([data-hero-dot]):not([data-banner-dot]):not([style*="color"]),
            [style*="--cta-text"] .btn:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--cta-text"] .btn-primary:not([data-sovereign-editor-ui] *):not([style*="color"]),
            [style*="--cta-text"] a[role="button"]:not([data-sovereign-editor-ui] *):not([style*="color"]) { color: var(--cta-text) !important; }
            [style*="--h1-size"] h1:not([data-sovereign-editor-ui] *) { font-size: var(--h1-size) !important; }
            [style*="--h2-size"] h2:not([data-sovereign-editor-ui] *) { font-size: var(--h2-size) !important; }
            [style*="--h3-size"] h3:not([data-sovereign-editor-ui] *) { font-size: var(--h3-size) !important; }
            [style*="--h4-size"] h4:not([data-sovereign-editor-ui] *) { font-size: var(--h4-size) !important; }
            [style*="--h5-size"] h5:not([data-sovereign-editor-ui] *) { font-size: var(--h5-size) !important; }
            [style*="--h6-size"] h6:not([data-sovereign-editor-ui] *) { font-size: var(--h6-size) !important; }
            [style*="--h1-color"] h1:not([data-sovereign-editor-ui] *) { color: var(--h1-color) !important; }
            [style*="--h2-color"] h2:not([data-sovereign-editor-ui] *) { color: var(--h2-color) !important; }
            [style*="--h3-color"] h3:not([data-sovereign-editor-ui] *) { color: var(--h3-color) !important; }
            [style*="--h4-color"] h4:not([data-sovereign-editor-ui] *) { color: var(--h4-color) !important; }
            [style*="--h5-color"] h5:not([data-sovereign-editor-ui] *) { color: var(--h5-color) !important; }
            [style*="--h6-color"] h6:not([data-sovereign-editor-ui] *) { color: var(--h6-color) !important; }
            [style*="--h1-decoration"] h1:not([data-sovereign-editor-ui] *) { text-decoration-line: var(--h1-decoration) !important; }
            [style*="--h2-decoration"] h2:not([data-sovereign-editor-ui] *) { text-decoration-line: var(--h2-decoration) !important; }
            [style*="--h3-decoration"] h3:not([data-sovereign-editor-ui] *) { text-decoration-line: var(--h3-decoration) !important; }
            [style*="--h4-decoration"] h4:not([data-sovereign-editor-ui] *) { text-decoration-line: var(--h4-decoration) !important; }
            [style*="--h5-decoration"] h5:not([data-sovereign-editor-ui] *) { text-decoration-line: var(--h5-decoration) !important; }
            [style*="--h6-decoration"] h6:not([data-sovereign-editor-ui] *) { text-decoration-line: var(--h6-decoration) !important; }
            [style*="--heading-weight"] h1:not([data-sovereign-editor-ui] *), [style*="--heading-weight"] h2:not([data-sovereign-editor-ui] *), [style*="--heading-weight"] h3:not([data-sovereign-editor-ui] *),
            [style*="--heading-weight"] h4:not([data-sovereign-editor-ui] *), [style*="--heading-weight"] h5:not([data-sovereign-editor-ui] *), [style*="--heading-weight"] h6:not([data-sovereign-editor-ui] *) { font-weight: var(--heading-weight) !important; }
            [style*="--text-decoration"] h1:not([data-sovereign-editor-ui] *),
            [style*="--text-decoration"] h2:not([data-sovereign-editor-ui] *),
            [style*="--text-decoration"] h3:not([data-sovereign-editor-ui] *),
            [style*="--text-decoration"] h4:not([data-sovereign-editor-ui] *),
            [style*="--text-decoration"] h5:not([data-sovereign-editor-ui] *),
            [style*="--text-decoration"] h6:not([data-sovereign-editor-ui] *),
            [style*="--text-decoration"] p:not([data-sovereign-editor-ui] *),
            [style*="--text-decoration"] li:not([data-sovereign-editor-ui] *),
            [style*="--text-decoration"] label:not([data-sovereign-editor-ui] *),
            [style*="--text-decoration"] span:not([data-sovereign-editor-ui] *):not([class*="material-symbols"]):not([class*="badge"]),
            [style*="--text-decoration"] a:not([data-sovereign-editor-ui] *):not(.btn):not(.btn-primary):not([role="button"]) {
              text-decoration-line: var(--text-decoration) !important;
              text-decoration-style: var(--text-decoration-style, solid) !important;
              text-decoration-color: var(--text-decoration-color, currentColor) !important;
              text-decoration-thickness: var(--text-decoration-thickness, auto) !important;
            }
            [style*="--text-transform"] h1:not([data-sovereign-editor-ui] *), [style*="--text-transform"] h2:not([data-sovereign-editor-ui] *), [style*="--text-transform"] h3:not([data-sovereign-editor-ui] *),
            [style*="--text-transform"] h4:not([data-sovereign-editor-ui] *), [style*="--text-transform"] h5:not([data-sovereign-editor-ui] *), [style*="--text-transform"] h6:not([data-sovereign-editor-ui] *),
            [style*="--text-transform"] p:not([data-sovereign-editor-ui] *), [style*="--text-transform"] span:not([data-sovereign-editor-ui] *):not([class*="material-symbols"]), [style*="--text-transform"] a:not([data-sovereign-editor-ui] *) { text-transform: var(--text-transform) !important; }
            [style*="--font-style"] h1:not([data-sovereign-editor-ui] *), [style*="--font-style"] h2:not([data-sovereign-editor-ui] *), [style*="--font-style"] h3:not([data-sovereign-editor-ui] *),
            [style*="--font-style"] p:not([data-sovereign-editor-ui] *), [style*="--font-style"] span:not([data-sovereign-editor-ui] *):not([class*="material-symbols"]), [style*="--font-style"] a:not([data-sovereign-editor-ui] *) { font-style: var(--font-style) !important; }
            [style*="--letter-spacing"] h1:not([data-sovereign-editor-ui] *), [style*="--letter-spacing"] h2:not([data-sovereign-editor-ui] *), [style*="--letter-spacing"] h3:not([data-sovereign-editor-ui] *),
            [style*="--letter-spacing"] p:not([data-sovereign-editor-ui] *), [style*="--letter-spacing"] span:not([data-sovereign-editor-ui] *):not([class*="material-symbols"]) { letter-spacing: var(--letter-spacing) !important; }
            [style*="--line-height"] h1:not([data-sovereign-editor-ui] *), [style*="--line-height"] h2:not([data-sovereign-editor-ui] *), [style*="--line-height"] h3:not([data-sovereign-editor-ui] *),
            [style*="--line-height"] p:not([data-sovereign-editor-ui] *), [style*="--line-height"] li:not([data-sovereign-editor-ui] *) { line-height: var(--line-height) !important; }
            [style*="--font-family"] :is(h1, h2, h3, h4, h5, h6, p, li, a, span, label, button, .font-heading, .font-sans):not([data-sovereign-editor-ui] *):not([class*="material-symbols"]) { font-family: var(--font-family) !important; }
            [style*="--font-weight"] :is(h1, h2, h3, h4, h5, h6, p, li, a, span, label):not([data-sovereign-editor-ui] *):not([class*="material-symbols"]) { font-weight: var(--font-weight) !important; }
            [style*="--text-align"] :is(h1, h2, h3, h4, h5, h6, p, li, .font-heading, .sovereign-footer-brand-name):not([data-sovereign-editor-ui] *) { text-align: var(--text-align) !important; }
            [style*="--card-title-size"] [data-card-title]:not([data-sovereign-editor-ui] *), [style*="--card-title-size"] .sovereign-card h3:not([data-sovereign-editor-ui] *), [style*="--card-title-size"] .sovereign-product-card h3:not([data-sovereign-editor-ui] *) { font-size: var(--card-title-size) !important; }
            [style*="--card-title-color"] [data-card-title]:not([data-sovereign-editor-ui] *), [style*="--card-title-color"] .sovereign-card h3:not([data-sovereign-editor-ui] *), [style*="--card-title-color"] .sovereign-product-card h3:not([data-sovereign-editor-ui] *) { color: var(--card-title-color) !important; }
            [style*="--card-title-decoration"] [data-card-title]:not([data-sovereign-editor-ui] *), [style*="--card-title-decoration"] .sovereign-card h3:not([data-sovereign-editor-ui] *), [style*="--card-title-decoration"] .sovereign-product-card h3:not([data-sovereign-editor-ui] *) { text-decoration-line: var(--card-title-decoration) !important; }
            [style*="--card-price-size"] [data-card-price]:not([data-sovereign-editor-ui] *) { font-size: var(--card-price-size) !important; }
            [style*="--card-price-color"] [data-card-price]:not([data-sovereign-editor-ui] *) { color: var(--card-price-color) !important; }
            [style*="--card-price-decoration"] [data-card-price]:not([data-sovereign-editor-ui] *) { text-decoration-line: var(--card-price-decoration) !important; }
            [style*="--card-subtitle-size"] [data-card-subtitle]:not([data-sovereign-editor-ui] *) { font-size: var(--card-subtitle-size) !important; }
            [style*="--card-subtitle-color"] [data-card-subtitle]:not([data-sovereign-editor-ui] *) { color: var(--card-subtitle-color) !important; }
            .sovereign-announcement-bar[style*="--ann-font-size"],
            .sovereign-announcement-bar[style*="--ann-font-size"] .sovereign-ann-item-text { font-size: var(--ann-font-size) !important; }
            [style*="--hover-scale"]:not([data-sovereign-editor-ui]):not(section):not(header):not(footer):not([data-component-type="carousel"]):not([data-component-type="hero"]):not([data-component-type="product-grid"]):not([data-component-type="collection-list"]):not([data-component-type="section-container"]):not([data-component-type="grid-container"]):not([data-component-type="column-container"]):hover,
            [style*="--hover-scale"] .sovereign-product-card:hover,
            [style*="--hover-scale"] .sovereign-card:hover { transform: scale(var(--hover-scale)) !important; transition: transform var(--transition-duration, 200ms) ease !important; }
            [style*="--hover-bg"]:not([data-sovereign-editor-ui]):hover { background: var(--hover-bg) !important; background-color: var(--hover-bg) !important; }
            [style*="--hover-color"]:not([data-sovereign-editor-ui]):hover,
            [style*="--hover-color"]:not([data-sovereign-editor-ui]):hover *:not([data-sovereign-editor-ui] *) { color: var(--hover-color) !important; }
            [style*="--hover-border"]:not([data-sovereign-editor-ui]):hover { border-color: var(--hover-border) !important; }
            [style*="--hover-shadow"]:not([data-sovereign-editor-ui]):hover { box-shadow: var(--hover-shadow) !important; }
            /* Mobile Viewport Simulation & Narrow Card Text Integrity */
            [data-active-viewport="mobile"] .carousel-track { flex-direction: column !important; padding: 14px !important; gap: 14px !important; }
            [data-active-viewport="mobile"] .carousel-track > div { width: 100% !important; min-width: 0 !important; }
            [data-active-viewport="mobile"] .carousel-indicator-dock { flex-wrap: wrap !important; justify-content: center !important; max-width: calc(100% - 16px) !important; border-radius: 16px !important; gap: 6px !important; padding: 6px 10px !important; }
            [data-active-viewport="mobile"] [data-component-type="image-with-text"] .md\:flex-row { flex-direction: column !important; }
            [data-active-viewport="mobile"] [data-component-type="image-with-text"] .md\:w-1\/2 { width: 100% !important; }
            [data-active-viewport="mobile"] [data-component-type="footer"] footer .grid { grid-template-columns: minmax(0, 1fr) !important; }
            [data-active-viewport="mobile"] [data-component-type="contact-form"] .grid,
            [data-active-viewport="mobile"] [data-component-type="testimonials"] .grid { grid-template-columns: minmax(0, 1fr) !important; }
            [data-active-viewport="mobile"] [data-component-type="collection-list"] [data-collections-container] > a { min-width: 0 !important; flex-direction: column !important; }
            [data-active-viewport="mobile"] [data-component-type="collection-list"] [data-collections-container] > a > div { width: 100% !important; min-width: 0 !important; }
            [data-active-viewport="mobile"] .sovereign-product-card > div:last-child { padding: 10px !important; min-width: 0 !important; }
            [data-active-viewport="mobile"] .sovereign-card,
            [data-active-viewport="mobile"] .sovereign-product-card { min-width: 0 !important; overflow-wrap: break-word !important; word-break: normal !important; }
            ${sanitizedThemeCustomCss}
          `,
        }}
      />
      <div
        className={isContained ? 'mx-auto w-full shadow-2xl' : 'w-full'}
        style={isContained ? { maxWidth: containerMaxWidth } : undefined}
      >
        {sections.length === 0 ? (
          <div className="py-24 px-6 text-center text-slate-400">
            <span className="text-4xl block mb-3">📄</span>
            <h3 className="text-lg font-bold text-slate-200">This page has no sections</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Add headers, hero banners, or product grids using the component library.
            </p>
          </div>
        ) : (
          sections.map((section) => (
            <SectionRenderer
              key={section.id}
              section={section}
              page={page}
              theme={theme}
              dataContext={dataContext}
              interactive={interactive}
              selectedComponentId={selectedComponentId}
              onSelectComponent={onSelectComponent}
              activeViewport={activeViewport}
            />
          ))
        )}
      </div>
    </div>
  );
};
