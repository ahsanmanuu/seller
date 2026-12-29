import { ComponentNode } from '@/lib/schemas/blueprint';

export interface ComponentInspectorCapabilities {
  isHtmlComponent: boolean;
  isLayoutContainer: boolean;
  isCardComponent: boolean;
  isStructuralSpacer: boolean;
  hasIconSupport: boolean;
  hasBadgeSupport: boolean;
  hasTypography: boolean;
  hasImageFit: boolean;
  supportsHoverDynamics: boolean;
  hasSizingSupport: boolean;
  hasPositioningSupport: boolean;
  hasPlacementSupport: boolean;
  hasHtmlStudioSupport: boolean;
  // Granular toolbar & panel tool-gating flags
  canEditHeading: boolean;
  canEditParagraph: boolean;
  canEditText: boolean;
  canEditLinks: boolean;
  canEditButtons: boolean;
  canEditLogo: boolean;
  canEditSearch: boolean;
  canEditFilter: boolean;
  canEditSlides: boolean;
  canEditLocation: boolean;
  canEditDataBinding: boolean;
  canEditShape: boolean;
  canEditAlignment: boolean;
  canEditPadding: boolean;
  canEditColors: boolean;
  canResize: boolean;
  canReorder: boolean;
}

const CARD_COMPONENT_TYPES = new Set([
  'product-grid',
  'product-card',
  'collection-list',
  'category-tile',
  'category-grid',
  'category-showcase',
  'collection-showcase',
  'features',
  'feature-cards',
  'testimonials',
  'testimonial-slider',
  'video-cards',
  'comparison-table',
  'spec-comparison-matrix',
  'verified-photo-reviews',
  'refurbished-grading-checklist',
  'bulk-wholesale-tiered-pricing',
  'bank-offers-emi-calculator',
  'policy-block',
  'faq',
  'accordion',
  'blog-grid',
  'carousel',
  'hero',
  'banner',
  'stats',
]);

const ICON_COMPONENT_TYPES = new Set([
  'header',
  'footer',
  'announcement-bar',
  'top-nav',
  'features',
  'feature-cards',
  'trust-badges',
  'badge',
  'button',
  'icon-box',
  'social-links',
  'whatsapp-float',
  'product-detail',
  'product-grid',
  'product-card',
  'category-tile',
  'policy-block',
  'video-cards',
  'hero',
  'image-with-text',
  'newsletter',
  'faq',
  'contact-form',
  'testimonials',
  'flash-sale-countdown-bar',
  'pincode-checker',
  'qc-certificate-badge',
]);

const BADGE_COMPONENT_TYPES = new Set([
  'product-grid',
  'product-card',
  'hero',
  'banner',
  'announcement-bar',
  'badge',
  'video-showcase',
  'video-cards',
  'countdown',
]);

const LAYOUT_CONTAINER_TYPES = new Set([
  'section-container',
  'grid-container',
  'column-container',
  'flex-row',
  'divider',
  'spacer',
]);

const DATA_BINDING_TYPES = new Set([
  'product-grid',
  'product-card',
  'product-detail',
  'collection-list',
  'category-tile',
  'category-grid',
  'category-showcase',
  'collection-showcase',
  'video-cards',
  'testimonials',
  'testimonial-slider',
  'header',
  'footer',
  'faq',
  'contact-form',
  'announcement-bar',
  'custom-html',
  'bootstrap-element',
  'search-bar',
  'filter-bar',
]);

const HEADING_TYPES = new Set([
  'header',
  'footer',
  'hero',
  'banner',
  'carousel',
  'slide',
  'image-with-text',
  'rich-text',
  'product-grid',
  'product-card',
  'product-detail',
  'collection-list',
  'category-tile',
  'category-grid',
  'category-showcase',
  'collection-showcase',
  'features',
  'feature-cards',
  'testimonials',
  'testimonial-slider',
  'video-cards',
  'video-showcase',
  'faq',
  'accordion',
  'contact-form',
  'newsletter',
  'policy-block',
  'comparison-table',
  'stats',
  'stats-counter',
  'trust-badges',
  'icon-box',
  'announcement-bar',
  'blog-grid',
]);

const LINK_TYPES = new Set([
  'header',
  'footer',
  'top-nav',
  'navigation',
  'announcement-bar',
  'hero',
  'banner',
  'carousel',
  'button',
  'social-links',
  'product-grid',
  'product-card',
  'collection-list',
  'category-tile',
  'image-with-text',
  'rich-text',
  'video-cards',
  'contact-form',
]);

const BUTTON_TYPES = new Set([
  'header',
  'footer',
  'announcement-bar',
  'hero',
  'banner',
  'carousel',
  'slide',
  'button',
  'product-grid',
  'product-card',
  'product-detail',
  'image-with-text',
  'newsletter',
  'contact-form',
  'video-cards',
  'collection-list',
  'filter-bar',
  'search-bar',
]);

export function getComponentInspectorCapabilities(node: ComponentNode): ComponentInspectorCapabilities {
  const type = String(node.type || '').toLowerCase();
  const props = node.props || {};
  const isHtmlComponent =
    type === 'bootstrap-element' ||
    type === 'custom-html' ||
    Boolean(props.hasHtmlOverride);
  const isLayoutContainer = LAYOUT_CONTAINER_TYPES.has(type);
  const isStructuralSpacer = type === 'divider' || type === 'spacer';
  const isDividerOnly = type === 'divider';

  const hasIconProp = Object.keys(props).some((k) => {
    const lower = k.toLowerCase();
    return lower === 'icon' || lower.endsWith('icon') || lower.includes('badgeicon');
  });

  const hasBadgeProp = props.badgeText !== undefined || props.badge !== undefined;

  const hasImageProp = Boolean(
    props.src !== undefined ||
      props.imageUrl !== undefined ||
      props.backgroundUrl !== undefined ||
      props.bannerUrl !== undefined ||
      props.logoUrl !== undefined ||
      props.posterUrl !== undefined ||
      Array.isArray(props.items)
  );

  const isCardComponent = !isHtmlComponent && (CARD_COMPONENT_TYPES.has(type) || props.cardStyle !== undefined);
  const hasTypography = !isStructuralSpacer;
  const hasTextProps =
    props.title !== undefined ||
    props.headline !== undefined ||
    props.heading !== undefined ||
    props.subtitle !== undefined ||
    props.subheadline !== undefined ||
    props.description !== undefined ||
    props.message !== undefined ||
    props.content !== undefined ||
    props.body !== undefined ||
    props.label !== undefined ||
    props.buttonText !== undefined ||
    props.tagline !== undefined ||
    props.brandName !== undefined ||
    props.logoText !== undefined;

  const hasHeading =
    !isStructuralSpacer &&
    !isDividerOnly &&
    (HEADING_TYPES.has(type) ||
      type.includes('hero') ||
      type.includes('card') ||
      type.includes('banner') ||
      type.includes('header') ||
      type.includes('footer') ||
      props.title !== undefined ||
      props.headline !== undefined ||
      props.heading !== undefined);

  const hasParagraph =
    !isStructuralSpacer &&
    type !== 'button' &&
    type !== 'badge' &&
    type !== 'search-bar' &&
    type !== 'filter-bar' &&
    (hasHeading ||
      type === 'rich-text' ||
      props.subtitle !== undefined ||
      props.subheadline !== undefined ||
      props.description !== undefined ||
      props.content !== undefined ||
      props.body !== undefined ||
      props.tagline !== undefined ||
      props.col1Subheading !== undefined);

  const canEditLogo = type === 'header' || type === 'footer' || props.logoUrl !== undefined;
  const canEditSearch = type === 'header' || type === 'search-bar' || type.includes('search') || props.showSearch !== undefined;
  const canEditFilter =
    type === 'product-grid' ||
    type === 'filter-bar' ||
    type.includes('filter') ||
    props.showFilters !== undefined ||
    props.showCategoryFilter !== undefined ||
    props.showSort !== undefined;
  const canEditSlides = type === 'carousel' || type === 'slide' || Array.isArray(props.slides);
  const canEditLocation =
    type === 'contact-form' ||
    type === 'map' ||
    type === 'store-locator' ||
    props.showMap !== undefined ||
    props.mapLat !== undefined ||
    props.mapLng !== undefined;
  const canEditLinks =
    !isStructuralSpacer &&
    (LINK_TYPES.has(type) ||
      type.includes('nav') ||
      props.linkUrl !== undefined ||
      props.href !== undefined ||
      props.ctaLink !== undefined ||
      props.primaryCtaUrl !== undefined ||
      Array.isArray(props.menuLinks) ||
      Array.isArray(props.links));
  const canEditButtons =
    !isStructuralSpacer &&
    (BUTTON_TYPES.has(type) ||
      props.ctaText !== undefined ||
      props.primaryCtaText !== undefined ||
      props.buttonText !== undefined ||
      props.showCta !== undefined ||
      props.submitButtonText !== undefined);

  const hasImageFit =
    hasImageProp ||
    type === 'image' ||
    type === 'image-with-text' ||
    type === 'hero' ||
    type === 'banner' ||
    type === 'carousel' ||
    type === 'slide' ||
    type === 'product-grid' ||
    type === 'product-card' ||
    type === 'collection-list' ||
    type === 'category-tile' ||
    type === 'video-cards' ||
    type === 'announcement-bar' ||
    type === 'header' ||
    type === 'footer' ||
    type === 'icon-box' ||
    type === 'custom-html' ||
    type === 'bootstrap-element' ||
    type === 'video-showcase';

  return {
    isHtmlComponent,
    isLayoutContainer,
    isCardComponent,
    isStructuralSpacer,
    hasIconSupport: !isHtmlComponent && !isStructuralSpacer && (ICON_COMPONENT_TYPES.has(type) || hasIconProp),
    hasBadgeSupport: !isHtmlComponent && !isStructuralSpacer && (BADGE_COMPONENT_TYPES.has(type) || hasBadgeProp),
    hasTypography,
    hasImageFit,
    supportsHoverDynamics: !isStructuralSpacer && !isLayoutContainer && !isHtmlComponent,
    hasSizingSupport: true,
    hasPositioningSupport: true,
    hasPlacementSupport: !isStructuralSpacer,
    hasHtmlStudioSupport: true,
    canEditHeading: hasHeading,
    canEditParagraph: hasParagraph,
    canEditText: !isStructuralSpacer && (hasHeading || hasParagraph || hasTextProps || isHtmlComponent),
    canEditLinks,
    canEditButtons,
    canEditLogo,
    canEditSearch,
    canEditFilter,
    canEditSlides,
    canEditLocation,
    canEditDataBinding: !isStructuralSpacer && (DATA_BINDING_TYPES.has(type) || Boolean(node.dataBinding)),
    canEditShape: !isStructuralSpacer,
    canEditAlignment: !isStructuralSpacer && type !== 'image',
    canEditPadding: !isDividerOnly,
    canEditColors: !isStructuralSpacer || isDividerOnly,
    canResize: !node.locked,
    canReorder: !node.locked,
  };
}
