import React from 'react';
import { StyleOverride } from '@/lib/schemas/blueprint';
import { detectSurfaceTone } from '@/lib/theme/presets';

export { detectSurfaceTone };

export function resolveSurfaceTone(styles?: StyleOverride): 'dark' | 'light' | null {
  if (!styles) return null;
  return detectSurfaceTone(styles.backgroundColor || styles.background);
}

/**
 * Converts blueprint StyleOverride properties into valid React CSSProperties.
 */
export function convertStylesToCss(styles?: StyleOverride): React.CSSProperties {
  if (!styles) return {};

  const css: React.CSSProperties = {};

  if (styles.width) css.width = styles.width;
  if (styles.height) css.height = styles.height;
  if (styles.maxWidth) css.maxWidth = styles.maxWidth;
  if ((styles as any).maxHeight) css.maxHeight = (styles as any).maxHeight;
  if (styles.minWidth) css.minWidth = styles.minWidth;
  if (styles.minHeight) css.minHeight = styles.minHeight;
  if (styles.margin) css.margin = styles.margin;
  if ((styles as any).marginTop) css.marginTop = (styles as any).marginTop;
  if ((styles as any).marginBottom) css.marginBottom = (styles as any).marginBottom;
  if ((styles as any).marginLeft) css.marginLeft = (styles as any).marginLeft;
  if ((styles as any).marginRight) css.marginRight = (styles as any).marginRight;
  if (styles.padding) css.padding = styles.padding;
  if ((styles as any).paddingTop) css.paddingTop = (styles as any).paddingTop;
  if ((styles as any).paddingBottom) css.paddingBottom = (styles as any).paddingBottom;
  if ((styles as any).paddingLeft) css.paddingLeft = (styles as any).paddingLeft;
  if ((styles as any).paddingRight) css.paddingRight = (styles as any).paddingRight;
  if (styles.background) css.background = styles.background;
  if (styles.backgroundColor) css.backgroundColor = styles.backgroundColor;
  if ((styles as any).backdropFilter) css.backdropFilter = (styles as any).backdropFilter;
  if ((styles as any).aspectRatio) css.aspectRatio = (styles as any).aspectRatio;
  if (styles.color) css.color = styles.color;
  if (styles.fontFamily) {
    css.fontFamily = styles.fontFamily;
    (css as any)['--font-family'] = styles.fontFamily;
  }
  if (styles.fontStyle) {
    css.fontStyle = styles.fontStyle as any;
    (css as any)['--font-style'] = styles.fontStyle;
  }
  if (styles.borderRadius) css.borderRadius = styles.borderRadius;
  if (styles.borderWidth) css.borderWidth = styles.borderWidth;
  if (styles.borderColor) css.borderColor = styles.borderColor;
  if (styles.borderStyle) {
    css.borderStyle = styles.borderStyle as any;
  } else if ((styles.borderWidth || styles.borderColor) && !styles.border) {
    css.borderStyle = 'solid';
  }
  if (styles.borderColor && !styles.borderWidth && !styles.border) {
    css.borderWidth = '1px';
  }
  if (styles.border) css.border = styles.border;
  if (styles.outline) css.outline = styles.outline;
  if (styles.boxShadow) css.boxShadow = styles.boxShadow;
  if (styles.textAlign) {
    css.textAlign = styles.textAlign as any;
    (css as any)['--text-align'] = styles.textAlign;
  }
  if (styles.fontSize !== undefined && styles.fontSize !== '') {
    const rawFs = String(styles.fontSize).trim();
    const normFs = /^\d+(\.\d+)?$/.test(rawFs) ? `${rawFs}px` : rawFs;
    css.fontSize = normFs;
    (css as any)['--font-size'] = normFs;
  }
  if (styles.fontWeight) {
    css.fontWeight = styles.fontWeight as any;
    (css as any)['--font-weight'] = String(styles.fontWeight);
  }
  if (styles.lineHeight) {
    css.lineHeight = styles.lineHeight;
    (css as any)['--line-height'] = String(styles.lineHeight);
  }
  if (styles.letterSpacing) {
    css.letterSpacing = styles.letterSpacing;
    (css as any)['--letter-spacing'] = String(styles.letterSpacing);
  }
  if (styles.textTransform) {
    css.textTransform = styles.textTransform as any;
    (css as any)['--text-transform'] = styles.textTransform;
  }
  if ((styles as any).textDecoration) {
    css.textDecoration = (styles as any).textDecoration;
    (css as any)['--text-decoration'] = (styles as any).textDecoration;
  }
  if ((styles as any).textDecorationStyle) {
    css.textDecorationStyle = (styles as any).textDecorationStyle;
    (css as any)['--text-decoration-style'] = (styles as any).textDecorationStyle;
  }
  if ((styles as any).textDecorationColor) {
    css.textDecorationColor = (styles as any).textDecorationColor;
    (css as any)['--text-decoration-color'] = (styles as any).textDecorationColor;
  }
  if ((styles as any).textDecorationThickness) {
    css.textDecorationThickness = (styles as any).textDecorationThickness;
    (css as any)['--text-decoration-thickness'] = (styles as any).textDecorationThickness;
  }
  if ((styles as any).whiteSpace) css.whiteSpace = (styles as any).whiteSpace;
  if (styles.display) css.display = styles.display as any;
  if (styles.flexDirection) css.flexDirection = styles.flexDirection as any;
  if (styles.flexWrap) css.flexWrap = styles.flexWrap as any;
  if (styles.alignItems) css.alignItems = styles.alignItems as any;
  if (styles.justifyContent) css.justifyContent = styles.justifyContent as any;
  if ((styles as any).alignSelf) css.alignSelf = (styles as any).alignSelf;
  if ((styles as any).justifySelf) css.justifySelf = (styles as any).justifySelf;
  if ((styles as any).placeItems) css.placeItems = (styles as any).placeItems;
  if ((styles as any).flex) css.flex = (styles as any).flex;
  if ((styles as any).flexGrow !== undefined) css.flexGrow = (styles as any).flexGrow;
  if ((styles as any).flexShrink !== undefined) css.flexShrink = (styles as any).flexShrink;
  if (styles.gap) css.gap = styles.gap;
  if (styles.gridColumns) {
    css.gridTemplateColumns =
      typeof styles.gridColumns === 'number'
        ? `repeat(${styles.gridColumns}, minmax(0, 1fr))`
        : String(styles.gridColumns);
  }
  if ((styles as any).gridTemplateColumns) {
    css.gridTemplateColumns = (styles as any).gridTemplateColumns;
  }
  if (styles.order) css.order = styles.order;
  if (styles.zIndex) css.zIndex = styles.zIndex;
  if (styles.position) css.position = styles.position as any;
  if ((styles as any).top) css.top = (styles as any).top;
  if ((styles as any).right) css.right = (styles as any).right;
  if ((styles as any).bottom) css.bottom = (styles as any).bottom;
  if ((styles as any).left) css.left = (styles as any).left;
  if (styles.overflow) css.overflow = styles.overflow as any;
  if ((styles as any).overflowX) css.overflowX = (styles as any).overflowX;
  if ((styles as any).overflowY) css.overflowY = (styles as any).overflowY;
  if (styles.objectFit) {
    css.objectFit = styles.objectFit as any;
    (css as any)['--img-object-fit'] = styles.objectFit;
  }
  if ((styles as any).objectPosition) {
    css.objectPosition = (styles as any).objectPosition;
  }
  if (styles.opacity !== undefined && (styles.opacity as unknown) !== '') {
    const rawOp = Number(styles.opacity);
    if (Number.isFinite(rawOp)) {
      css.opacity = rawOp > 1 ? Math.min(1, rawOp / 100) : Math.max(0, rawOp);
    }
  }
  if (styles.transitionDuration) {
    css.transitionDuration = styles.transitionDuration;
    (css as any)['--transition-duration'] = styles.transitionDuration;
  }
  if (styles.hoverScale || styles.hoverBackgroundColor || styles.hoverColor || styles.hoverBorderColor || styles.hoverBoxShadow) {
    if (styles.hoverScale) {
      const normalizedScale = String(styles.hoverScale)
        .trim()
        .replace(/^scale\((.*)\)$/i, '$1')
        .trim();
      if (normalizedScale) {
        (css as any)['--hover-scale'] = normalizedScale;
      }
    }
    if (styles.hoverBackgroundColor) (css as any)['--hover-bg'] = styles.hoverBackgroundColor;
    if (styles.hoverColor) (css as any)['--hover-color'] = styles.hoverColor;
    if (styles.hoverBorderColor) (css as any)['--hover-border'] = styles.hoverBorderColor;
    if (styles.hoverBoxShadow) (css as any)['--hover-shadow'] = styles.hoverBoxShadow;
  }
  if ((styles as any).iconSize) (css as any)['--icon-size'] = (styles as any).iconSize;
  if ((styles as any).iconColor) (css as any)['--icon-color'] = (styles as any).iconColor;
  if ((styles as any).iconBgColor) (css as any)['--icon-bg'] = (styles as any).iconBgColor;

  // Card Surfaces, Borders & Elevation (strictly scoped so parent container fill never clobbers child cards)
  if (styles.cardBgColor) {
    (css as any)['--card-bg'] = styles.cardBgColor;
  }
  if (styles.cardBorderColor) {
    (css as any)['--card-border'] = styles.cardBorderColor;
  }
  if (styles.cardColor) {
    (css as any)['--card-color'] = styles.cardColor;
  }
  if (styles.cardRadius) {
    (css as any)['--card-radius'] = styles.cardRadius;
  }
  if (styles.cardShadow) {
    (css as any)['--card-shadow'] = styles.cardShadow;
  }
  if (styles.cardPadding) {
    (css as any)['--card-padding'] = styles.cardPadding;
  }
  if (styles.badgeBgColor) {
    (css as any)['--badge-bg'] = styles.badgeBgColor;
  }
  if (styles.badgeColor) {
    (css as any)['--badge-color'] = styles.badgeColor;
  }
  if (styles.badgeBorderColor) {
    (css as any)['--badge-border'] = styles.badgeBorderColor;
  }

  // Heading, Text & Accent Typography Colors
  if (styles.headingColor) {
    (css as any)['--heading-color'] = styles.headingColor;
  }
  if (styles.textColor) {
    (css as any)['--text-color'] = styles.textColor;
  } else if (styles.color) {
    (css as any)['--text-color'] = styles.color;
  }
  if (styles.mutedColor) {
    (css as any)['--muted-color'] = styles.mutedColor;
  }
  if (styles.accentColor) {
    (css as any)['--accent-color'] = styles.accentColor;
  }
  if ((styles as any).linkColor) {
    (css as any)['--link-color'] = (styles as any).linkColor;
  }
  if ((styles as any).headingFontWeight) {
    (css as any)['--heading-weight'] = String((styles as any).headingFontWeight);
  }
  const normalizeDim = (v: unknown): string | undefined => {
    if (v === undefined || v === null || String(v).trim() === '') return undefined;
    const s = String(v).trim();
    return /^\d+(\.\d+)?$/.test(s) ? `${s}px` : s;
  };
  (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).forEach((tag) => {
    const sz = normalizeDim((styles as any)[`${tag}Size`]);
    if (sz) (css as any)[`--${tag}-size`] = sz;
    const col = (styles as any)[`${tag}Color`];
    if (col) (css as any)[`--${tag}-color`] = col;
    const dec = (styles as any)[`${tag}TextDecoration`];
    if (dec) (css as any)[`--${tag}-decoration`] = dec;
  });
  const cardTitleSz = normalizeDim((styles as any).cardTitleSize);
  if (cardTitleSz) (css as any)['--card-title-size'] = cardTitleSz;
  if ((styles as any).cardTitleColor) (css as any)['--card-title-color'] = (styles as any).cardTitleColor;
  if ((styles as any).cardTitleDecoration) (css as any)['--card-title-decoration'] = (styles as any).cardTitleDecoration;
  const cardPriceSz = normalizeDim((styles as any).cardPriceSize);
  if (cardPriceSz) (css as any)['--card-price-size'] = cardPriceSz;
  if ((styles as any).cardPriceColor) (css as any)['--card-price-color'] = (styles as any).cardPriceColor;
  if ((styles as any).cardPriceDecoration) (css as any)['--card-price-decoration'] = (styles as any).cardPriceDecoration;
  const cardSubSz = normalizeDim((styles as any).cardSubtitleSize);
  if (cardSubSz) (css as any)['--card-subtitle-size'] = cardSubSz;
  if ((styles as any).cardSubtitleColor) (css as any)['--card-subtitle-color'] = (styles as any).cardSubtitleColor;
  if ((styles as any).ctaBgColor) {
    (css as any)['--cta-bg'] = (styles as any).ctaBgColor;
  }
  if ((styles as any).ctaTextColor) {
    (css as any)['--cta-text'] = (styles as any).ctaTextColor;
  }
  const btnFs = normalizeDim((styles as any).buttonFontSize);
  if (btnFs) {
    (css as any)['--btn-font-size'] = btnFs;
  }
  const lnkFs = normalizeDim((styles as any).linkFontSize);
  if (lnkFs) {
    (css as any)['--link-font-size'] = lnkFs;
  }

  return css;
}

/**
 * Formats a price value (in paise/cents or direct units).
 */
export function formatPrice(price: number, currency: string = 'INR'): string {
  if (typeof price !== 'number' || isNaN(price)) return `${currency === 'INR' ? '₹' : currency + ' '}0`;
  // If price is stored in paise (e.g., >= 100000 and ends in 00), convert to rupees
  // Standard prices in rupees (like 500, 1000, 1500, 2500, 5000, 25000, 34490) must remain intact
  let amount = price;
  if (price >= 100000 && price % 100 === 0) {
    amount = price / 100;
  }

  const symbolMap: Record<string, string> = {
    INR: '₹',
    USD: '$',
    EUR: '€',
    GBP: '£',
    AED: 'AED ',
  };

  const symbol = symbolMap[currency] || `${currency} `;
  return `${symbol}${Math.round(amount).toLocaleString('en-IN')}`;
}

/**
 * Renderable SVG Placeholder for missing or failing image URLs.
 */
export const ImagePlaceholder: React.FC<{ label?: string; className?: string; showLabel?: boolean }> = ({
  label,
  className = 'w-full h-48',
  showLabel = false,
}) => {
  return (
    <div
      aria-label={label || 'Image Placeholder'}
      title={label || undefined}
      className={`bg-slate-900 border border-slate-800 rounded-lg flex flex-col items-center justify-center text-slate-500 p-4 select-none ${className}`}
    >
      <svg
        className="w-8 h-8 text-slate-600"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.5"
          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
        />
      </svg>
      {showLabel && label && (
        <span className="text-[11px] font-medium text-slate-500 text-center max-w-[80%] truncate mt-1">
          {label}
        </span>
      )}
    </div>
  );
};

/**
 * Parses a semicolon-separated CSS declaration string (from AdvancedTab Custom Inline CSS)
 * into a React.CSSProperties object safely.
 */
export function parseInlineCss(cssText?: string): React.CSSProperties {
  if (!cssText || typeof cssText !== 'string') return {};
  const result: Record<string, string> = {};
  for (const decl of cssText.split(';')) {
    const idx = decl.indexOf(':');
    if (idx <= 0) continue;
    const rawProp = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (!rawProp || !val) continue;
    // Block url(javascript:...) or expression(...)
    if (/javascript:|expression\s*\(/i.test(val)) continue;
    const camelProp = rawProp.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
    result[camelProp] = val;
  }
  return result as React.CSSProperties;
}

/**
 * Filters node.customAttributes to safe HTML attributes (data-*, aria-*, role, id, title, lang, dir, target, rel, tabIndex).
 */
export function getSafeCustomAttributes(attrs?: Record<string, any>): Record<string, any> {
  if (!attrs || typeof attrs !== 'object') return {};
  const safe: Record<string, any> = {};
  for (const [k, v] of Object.entries(attrs)) {
    const key = k.trim().toLowerCase();
    if (!key) continue;
    if (key === 'tabindex') {
      const n = Number(v);
      if (Number.isFinite(n)) safe.tabIndex = n;
      continue;
    }
    if (
      key.startsWith('data-') ||
      key.startsWith('aria-') ||
      key === 'role' ||
      key === 'id' ||
      key === 'title' ||
      key === 'lang' ||
      key === 'dir' ||
      key === 'rel' ||
      key === 'target'
    ) {
      safe[key] = String(v ?? '');
    }
  }
  return safe;
}

export const OUTER_LAYOUT_STYLE_KEYS = new Set([
  'width',
  'maxWidth',
  'minWidth',
  'height',
  'minHeight',
  'maxHeight',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'zIndex',
  'overflow',
  'order',
  'flex',
  'flexGrow',
  'flexShrink',
  'alignSelf',
  'justifySelf',
]);

/**
 * Strips layout positioning/sizing properties that ComponentRenderer already applies
 * on the outer wrapper so inner roots never double-apply widths or margins.
 */
export function stripOuterLayoutStyles(css: React.CSSProperties): React.CSSProperties {
  if (!css || typeof css !== 'object') return {};
  const cleaned: Record<string, any> = {};
  for (const [k, v] of Object.entries(css)) {
    if (!OUTER_LAYOUT_STYLE_KEYS.has(k)) {
      cleaned[k] = v;
    }
  }
  return cleaned as React.CSSProperties;
}

