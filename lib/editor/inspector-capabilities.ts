import { ComponentNode } from '@/lib/schemas/blueprint';

export interface ComponentInspectorCapabilities {
  isHtmlComponent: boolean;
  isLayoutContainer: boolean;
  isCardComponent: boolean;
  hasIconSupport: boolean;
  hasBadgeSupport: boolean;
  hasTypography: boolean;
  hasImageFit: boolean;
  supportsHoverDynamics: boolean;
  hasSizingSupport: boolean;
  hasPositioningSupport: boolean;
  hasPlacementSupport: boolean;
  hasHtmlStudioSupport: boolean;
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

export function getComponentInspectorCapabilities(node: ComponentNode): ComponentInspectorCapabilities {
  const type = node.type;
  const props = node.props || {};
  const isHtmlComponent =
    type === 'bootstrap-element' ||
    type === 'custom-html' ||
    Boolean(props.hasHtmlOverride);
  const isLayoutContainer = LAYOUT_CONTAINER_TYPES.has(type);
  const isStructuralSpacer = type === 'divider' || type === 'spacer';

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

  return {
    isHtmlComponent,
    isLayoutContainer,
    isCardComponent: !isHtmlComponent && (CARD_COMPONENT_TYPES.has(type) || props.cardStyle !== undefined),
    hasIconSupport: !isHtmlComponent && (ICON_COMPONENT_TYPES.has(type) || hasIconProp),
    hasBadgeSupport: !isHtmlComponent && (BADGE_COMPONENT_TYPES.has(type) || hasBadgeProp),
    hasTypography: !isStructuralSpacer,
    hasImageFit:
      hasImageProp ||
      type === 'image' ||
      type === 'image-with-text' ||
      type === 'hero' ||
      type === 'banner' ||
      type === 'carousel' ||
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
      type === 'video-showcase',
    supportsHoverDynamics: !isStructuralSpacer && !isLayoutContainer && !isHtmlComponent,
    hasSizingSupport: true,
    hasPositioningSupport: true,
    hasPlacementSupport: !isStructuralSpacer,
    hasHtmlStudioSupport: true,
  };
}
