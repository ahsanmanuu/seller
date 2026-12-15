import React from 'react';
import { ComponentNode, PageModel, Theme, StyleOverride } from '../schemas/blueprint';

/**
 * Resolves effective styles for a component following strict 3-tier precedence:
 * Tier 1 (Highest): Component-level style overrides (node.styles)
 * Tier 2 (Medium):  Page-level defaultComponentAnatomy / page overrides
 * Tier 3 (Base):    Global theme anatomy defaults & layout defaults
 */
export function resolveEffectiveStyles(
  node: ComponentNode,
  page?: PageModel,
  theme?: Theme,
  viewport?: 'desktop' | 'tablet' | 'mobile'
): StyleOverride {
  const responsiveLayer = viewport && node.responsiveStyles?.[viewport]
    ? node.responsiveStyles[viewport]
    : undefined;
  const nodeStyles: StyleOverride = responsiveLayer
    ? { ...(node.styles || {}), ...responsiveLayer }
    : (node.styles || {});
  const pageAnatomy = page?.defaultComponentAnatomy?.[node.type] || {};
  const globalAnatomy = theme?.anatomyDefaults;
  const themeLayout = theme?.layout;

  // Determine global baseline radius, shadow & spacing for component type
  let globalRadius: string | undefined = undefined;
  let globalShadow: string | undefined = undefined;
  let globalCardRadius: string | undefined = undefined;
  let globalCardShadow: string | undefined = undefined;
  let globalPadding: string | undefined = undefined;

  if (node.type === 'button') {
    globalRadius = globalAnatomy?.button?.buttonRadius || themeLayout?.buttonRadius;
    globalShadow = globalAnatomy?.button?.buttonShadow || themeLayout?.buttonShadow;
  } else if (node.type === 'badge') {
    globalRadius = globalAnatomy?.badge?.badgeRadius || themeLayout?.badgeRadius;
  } else if (node.type === 'product-card' || node.type === 'product-grid') {
    globalRadius = globalAnatomy?.productCard?.cardRadius || globalAnatomy?.card?.borderRadius || themeLayout?.cardRadius;
    globalShadow = globalAnatomy?.productCard?.cardShadow || globalAnatomy?.card?.shadow || themeLayout?.cardShadow;
    globalCardRadius = pageAnatomy.cardRadius || pageAnatomy.borderRadius || globalRadius;
    globalCardShadow = pageAnatomy.cardShadow || pageAnatomy.boxShadow || globalShadow;
  } else if (node.type === 'collection-list' || node.type.includes('card') || node.type.includes('tile')) {
    globalRadius = globalAnatomy?.card?.borderRadius || themeLayout?.cardRadius;
    globalShadow = globalAnatomy?.card?.shadow || themeLayout?.cardShadow;
    globalCardRadius = pageAnatomy.cardRadius || pageAnatomy.borderRadius || globalRadius;
    globalCardShadow = pageAnatomy.cardShadow || pageAnatomy.boxShadow || globalShadow;
  } else if (node.type === 'image') {
    globalRadius = themeLayout?.imageRadius;
  } else if (node.type === 'section-container') {
    if (globalAnatomy?.sectionSpacing === 'compact') globalPadding = '32px 16px';
    else if (globalAnatomy?.sectionSpacing === 'spacious') globalPadding = '96px 32px';
    else if (globalAnatomy?.sectionSpacing === 'comfortable') globalPadding = '64px 24px';
    else if (themeLayout?.sectionPadding) globalPadding = themeLayout.sectionPadding;
  }

  const pick = <T,>(a: T | undefined, b: T | undefined, c?: T | undefined): T | undefined =>
    a !== undefined && a !== '' ? a : b !== undefined && b !== '' ? b : c;

  // Precedence Resolution: Component-level > Page-level > Global default
  const isCardType = ['product-card', 'product-grid', 'collection-list', 'category-tile', 'feature-card', 'card', 'video-cards'].includes(node.type);
  const globalCardAnatomy = globalAnatomy?.card as Record<string, any> | undefined;
  const effective: StyleOverride = {
    ...nodeStyles,
    borderRadius: pick(nodeStyles.borderRadius, pageAnatomy.borderRadius, globalRadius),
    cardRadius: isCardType
      ? pick(nodeStyles.cardRadius, pageAnatomy.cardRadius || pageAnatomy.borderRadius, globalCardRadius)
      : nodeStyles.cardRadius,
    boxShadow: pick(nodeStyles.boxShadow, pageAnatomy.boxShadow, globalShadow),
    cardShadow: isCardType
      ? pick(nodeStyles.cardShadow, pageAnatomy.cardShadow || pageAnatomy.boxShadow, globalCardShadow)
      : nodeStyles.cardShadow,
    borderColor: isCardType
      ? pick(nodeStyles.borderColor, pageAnatomy.borderColor, globalCardAnatomy?.borderColor)
      : pick(nodeStyles.borderColor, pageAnatomy.borderColor),
    cardBgColor: isCardType
      ? pick(nodeStyles.cardBgColor, pageAnatomy.cardBgColor, globalCardAnatomy?.bgColor || globalCardAnatomy?.backgroundColor)
      : nodeStyles.cardBgColor,
    cardBorderColor: isCardType
      ? pick(nodeStyles.cardBorderColor, pageAnatomy.cardBorderColor || pageAnatomy.borderColor, globalCardAnatomy?.borderColor)
      : nodeStyles.cardBorderColor,
    cardColor: isCardType
      ? pick(nodeStyles.cardColor, pageAnatomy.cardColor, globalCardAnatomy?.textColor || globalCardAnatomy?.color)
      : nodeStyles.cardColor,
    cardPadding: isCardType
      ? pick(nodeStyles.cardPadding, pageAnatomy.cardPadding, globalCardAnatomy?.padding)
      : nodeStyles.cardPadding,
    padding: pick(nodeStyles.padding, pageAnatomy.padding, globalPadding),
    fontWeight:
      node.type === 'button'
        ? pick(nodeStyles.fontWeight, pageAnatomy.fontWeight, globalAnatomy?.button?.fontWeight)
        : nodeStyles.fontWeight,
    textTransform:
      node.type === 'badge'
        ? pick(nodeStyles.textTransform, pageAnatomy.textTransform, globalAnatomy?.badge?.textTransform)
        : nodeStyles.textTransform,
  };

  return effective;
}

/**
 * Resolves a complete ComponentNode with strict 3-tier precedence across BOTH styles and anatomy props:
 * Tier 1 (Highest): Component-level node.props / node.styles
 * Tier 2 (Medium):  Page-level page.defaultComponentAnatomy / page.containerWidth
 * Tier 3 (Base):    Global theme.anatomyDefaults / theme.layout
 */
export function resolveEffectiveNode(
  node: ComponentNode,
  page?: PageModel,
  theme?: Theme,
  viewport?: 'desktop' | 'tablet' | 'mobile'
): ComponentNode {
  const effectiveStyles = resolveEffectiveStyles(node, page, theme, viewport);
  const props = node.props || {};
  const pageAnatomy = page?.defaultComponentAnatomy?.[node.type] || {};
  const globalAnatomy = theme?.anatomyDefaults;
  const nextProps: Record<string, any> = { ...props };

  if (node.type === 'header') {
    const hdrDefaults = globalAnatomy?.header;
    if (nextProps.sticky === undefined && (pageAnatomy.sticky !== undefined || hdrDefaults?.sticky !== undefined)) {
      nextProps.sticky = pageAnatomy.sticky ?? hdrDefaults?.sticky;
    }
    if (nextProps.showSearch === undefined && (pageAnatomy.showSearch !== undefined || hdrDefaults?.showSearch !== undefined)) {
      nextProps.showSearch = pageAnatomy.showSearch ?? hdrDefaults?.showSearch;
    }
    if (nextProps.showCart === undefined && (pageAnatomy.showCart !== undefined || hdrDefaults?.showCart !== undefined)) {
      nextProps.showCart = pageAnatomy.showCart ?? hdrDefaults?.showCart;
    }
    if (nextProps.navLayout === undefined && (pageAnatomy.layout || hdrDefaults?.layout)) {
      nextProps.navLayout = pageAnatomy.layout || hdrDefaults?.layout;
    }
  } else if (node.type === 'footer') {
    const ftrDefaults = globalAnatomy?.footer;
    if (nextProps.showSocialLinks === undefined && (pageAnatomy.showSocial !== undefined || ftrDefaults?.showSocial !== undefined)) {
      nextProps.showSocialLinks = pageAnatomy.showSocial ?? ftrDefaults?.showSocial;
    }
    if (nextProps.showNewsletter === undefined && (pageAnatomy.showNewsletter !== undefined || ftrDefaults?.showNewsletter !== undefined)) {
      nextProps.showNewsletter = pageAnatomy.showNewsletter ?? ftrDefaults?.showNewsletter;
    }
  } else if (node.type === 'product-card' || node.type === 'product-grid') {
    const cardDefaults = globalAnatomy?.productCard;
    if (nextProps.showBadge === undefined && (pageAnatomy.showBadge !== undefined || cardDefaults?.showBadge !== undefined)) {
      nextProps.showBadge = pageAnatomy.showBadge ?? cardDefaults?.showBadge;
    }
    if (nextProps.showRating === undefined && (pageAnatomy.showRating !== undefined || cardDefaults?.showRating !== undefined)) {
      nextProps.showRating = pageAnatomy.showRating ?? cardDefaults?.showRating;
    }
    if (!nextProps.imageShape && (pageAnatomy.imageAspect || (cardDefaults as any)?.imageAspect)) {
      const aspect = pageAnatomy.imageAspect || (cardDefaults as any)?.imageAspect;
      nextProps.imageShape =
        aspect === '4:5' ? 'portrait' : aspect === '16:9' ? 'landscape' : aspect === '1:1' ? 'square' : aspect;
    }
  } else if (node.type === 'product-detail') {
    const detailDefaults = globalAnatomy?.productDetail;
    if (nextProps.zoomEnabled === undefined && (pageAnatomy.zoomEnabled !== undefined || detailDefaults?.zoomEnabled !== undefined)) {
      nextProps.zoomEnabled = pageAnatomy.zoomEnabled ?? detailDefaults?.zoomEnabled;
    }
    if (!nextProps.zoomMode && (pageAnatomy.zoomMode || detailDefaults?.zoomMode)) {
      nextProps.zoomMode = pageAnatomy.zoomMode || detailDefaults?.zoomMode;
    }
    if (!nextProps.thumbnailLayout && (pageAnatomy.thumbnailLayout || detailDefaults?.thumbnailLayout)) {
      nextProps.thumbnailLayout = pageAnatomy.thumbnailLayout || detailDefaults?.thumbnailLayout;
    }
  } else if (node.type === 'section-container') {
    if (!nextProps.maxWidth && (page?.containerWidth || theme?.layout?.maxWidth)) {
      nextProps.maxWidth = page?.containerWidth || theme?.layout?.maxWidth;
    }
  }

  return {
    ...node,
    props: nextProps,
    styles: effectiveStyles,
  };
}

/**
 * Converts a hex color string to comma-separated RGB values (e.g. "#10B981" -> "16, 185, 129")
 */
export function hexToRgb(hex?: string): string {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return '16, 185, 129';
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `${r}, ${g}, ${b}`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    return `${r}, ${g}, ${b}`;
  }
  return '16, 185, 129';
}

/**
 * Generates the full set of CSS Custom Properties for a Theme + Page combination.
 */
export function generateThemeCssVariables(
  theme?: Theme,
  page?: PageModel,
  viewport: 'desktop' | 'tablet' | 'mobile' = 'desktop'
): React.CSSProperties {
  const colors = theme?.colors;
  const typo = theme?.typography;
  const layout = theme?.layout;
  const effects = (theme as any)?.effects || {};
  const isLightMode = theme?.mode === 'light';

  // Page background takes precedence over theme background for that page
  const rawBg = String(page?.backgroundColor || colors?.background || '').trim();
  const effectiveBg =
    rawBg && !(isLightMode && rawBg.toUpperCase() === '#090D16')
      ? rawBg
      : isLightMode
        ? '#F8FAFC'
        : '#090D16';
  const rawSurface = String(colors?.surface || '').trim();
  const effectiveSurface =
    rawSurface && !(isLightMode && rawSurface.toUpperCase() === '#0F172A')
      ? rawSurface
      : isLightMode
        ? '#FFFFFF'
        : '#0F172A';
  const rawText = String(colors?.text || '').trim();
  const effectiveText =
    rawText && !(isLightMode && rawText.toUpperCase() === '#F8FAFC')
      ? rawText
      : isLightMode
        ? '#0F172A'
        : '#F8FAFC';
  const primaryColor = colors?.primary || '#10B981';
  const primaryRgb = hexToRgb(primaryColor);
  const secondaryColor = colors?.secondary || '#F59E0B';
  const secondaryRgb = hexToRgb(secondaryColor);

  return {
    // Colors
    '--color-primary': primaryColor,
    '--color-primary-rgb': primaryRgb,
    '--color-secondary': secondaryColor,
    '--color-secondary-rgb': secondaryRgb,
    '--color-accent': colors?.accent || '#8B5CF6',
    '--color-background': effectiveBg,
    '--color-surface': effectiveSurface,
    '--color-text': effectiveText,
    '--color-muted': colors?.muted || (isLightMode ? '#64748B' : '#94A3B8'),
    '--color-border': colors?.border || (isLightMode ? '#E2E8F0' : '#1E293B'),
    '--color-success': colors?.success || '#10B981',
    '--color-warning': colors?.warning || '#F59E0B',
    '--color-danger': colors?.danger || '#EF4444',

    // Bootstrap 5.3 & 6.0 Custom Property Mappings
    '--bs-primary': primaryColor,
    '--bs-primary-rgb': primaryRgb,
    '--bs-secondary': secondaryColor,
    '--bs-secondary-rgb': secondaryRgb,
    '--bs-body-bg': effectiveBg,
    '--bs-body-color': effectiveText,
    '--bs-border-color': colors?.border || (isLightMode ? '#E2E8F0' : '#1E293B'),
    '--bs-card-bg': effectiveSurface,
    '--bs-card-color': effectiveText,
    '--bs-link-color': primaryColor,
    '--bs-link-hover-color': secondaryColor,
    '--bs-btn-border-radius': layout?.buttonRadius || '8px',
    '--bs-card-border-radius': layout?.cardRadius || '12px',

    // Typography (emit both builder & compiler aliases so canvas and published CSS never drift)
    '--font-heading': typo?.fontHeading || "'Cinzel', serif",
    '--font-body': typo?.fontBody || "'Plus Jakarta Sans', sans-serif",
    '--font-size-base': typo?.fontSizeBase || '16px',
    '--font-base-size': typo?.fontSizeBase || '16px',
    '--font-scale': typo?.fontScale || '1.25',
    '--line-height-base': typo?.lineHeightBase || '1.5',
    ...(colors?.headingColor ? { '--heading-color': colors.headingColor } : {}),
    ...(colors?.h1Color ? { '--h1-color': colors.h1Color } : {}),
    ...(colors?.h2Color ? { '--h2-color': colors.h2Color } : {}),
    ...(colors?.h3Color ? { '--h3-color': colors.h3Color } : {}),
    ...(colors?.h4Color ? { '--h4-color': colors.h4Color } : {}),
    ...(colors?.h5Color ? { '--h5-color': colors.h5Color } : {}),
    ...(colors?.h6Color ? { '--h6-color': colors.h6Color } : {}),
    ...(typo?.h1Size ? { '--h1-size': typo.h1Size } : {}),
    ...(typo?.h2Size ? { '--h2-size': typo.h2Size } : {}),
    ...(typo?.h3Size ? { '--h3-size': typo.h3Size } : {}),
    ...(typo?.h4Size ? { '--h4-size': typo.h4Size } : {}),
    ...(typo?.h5Size ? { '--h5-size': typo.h5Size } : {}),
    ...(typo?.h6Size ? { '--h6-size': typo.h6Size } : {}),

    // Spacing & Layout
    '--spacing-section': layout?.sectionPadding || '64px 24px',
    '--spacing-section-y': (layout?.sectionPadding || '64px 24px').split(' ')[0] || '64px',
    '--spacing-container': page?.responsiveOverrides?.[viewport]?.containerPadding || layout?.containerPadding || '24px',
    '--spacing-container-x': page?.responsiveOverrides?.[viewport]?.containerPadding || page?.responsiveOverrides?.mobile?.containerPadding || layout?.containerPadding || '24px',
    '--spacing-gap': layout?.gridGap || '24px',
    '--spacing-grid-gap': layout?.gridGap || '24px',
    '--max-width': page?.containerWidth || layout?.maxWidth || '1280px',

    // Theme Effects & Interactive Ambient Tokens
    '--theme-ambient-glow': effects?.ambientGlowColor || `rgba(${primaryRgb}, 0.28)`,

    // Radii
    '--radius-button': layout?.buttonRadius || '8px',
    '--radius-card': layout?.cardRadius || '12px',
    '--radius-badge': layout?.badgeRadius || '9999px',
    '--radius-image': layout?.imageRadius || '8px',

    // Shadows
    '--shadow-card': layout?.cardShadow || '0 4px 6px rgba(0,0,0,0.4)',
    '--shadow-button': layout?.buttonShadow || '0 10px 15px rgba(16,185,129,0.3)',
  } as React.CSSProperties;
}

