import { ComponentDefinition, ComponentCategory } from './types';
import {
  announcementBarDefinition,
  headerDefinition,
  footerDefinition,
} from './definitions/navigation';
import {
  heroDefinition,
  carouselDefinition,
  imageDefinition,
  imageWithTextDefinition,
  richTextDefinition,
  customHtmlDefinition,
  iconBoxDefinition,
  videoShowcaseDefinition,
  videoCardsDefinition,
} from './definitions/media';
import {
  productGridDefinition,
  productCardDefinition,
  collectionListDefinition,
  categoryTileDefinition,
  badgeDefinition,
  cartSummaryDefinition,
  checkoutSummaryDefinition,
  policyBlockDefinition,
  refurbishedGradingChecklistDefinition,
  exchangeValuationCalculatorDefinition,
  bulkWholesaleTieredPricingDefinition,
  flashSaleCountdownBarDefinition,
  bankOffersEmiCalculatorDefinition,
  verifiedPhotoReviewsDefinition,
  specComparisonMatrixDefinition,
  pincodeCheckerDefinition,
  qcCertificateBadgeDefinition,
  productDetailDefinition,
  userAccountDefinition,
} from './definitions/commerce';
import {
  buttonDefinition,
  testimonialsDefinition,
  newsletterDefinition,
  contactFormDefinition,
  faqDefinition,
  storeMapDefinition,
} from './definitions/engagement';
import {
  sectionContainerDefinition,
  gridContainerDefinition,
  columnContainerDefinition,
} from './definitions/layout';
import { bootstrapElementDefinition } from './definitions/bootstrap';
import {
  SkeletonImage,
  SkeletonTextLine,
  SkeletonBadge,
  SkeletonButton,
  SkeletonCard,
  SkeletonGrid,
  SkeletonPagination,
  SkeletonInfiniteScroll,
  SkeletonDetail,
} from './definitions/skeleton';

export * from './types';
export * from './helpers';
export { bootstrapElementDefinition } from './definitions/bootstrap';
export {
  SkeletonImage,
  SkeletonTextLine,
  SkeletonBadge,
  SkeletonButton,
  SkeletonCard,
  SkeletonGrid,
  SkeletonPagination,
  SkeletonInfiniteScroll,
  SkeletonDetail,
} from './definitions/skeleton';

// ==============================================================================
// CANONICAL REGISTRY OF ALL REGISTERED COMPONENTS
// ==============================================================================
export const COMPONENT_REGISTRY: Record<string, ComponentDefinition> = {
  // Navigation (3)
  'announcement-bar': announcementBarDefinition,
  header: headerDefinition,
  footer: footerDefinition,

  // Media & Content (9)
  hero: heroDefinition,
  carousel: carouselDefinition,
  'video-showcase': videoShowcaseDefinition,
  'video-cards': videoCardsDefinition,
  image: imageDefinition,
  'image-with-text': imageWithTextDefinition,
  'rich-text': richTextDefinition,
  'custom-html': customHtmlDefinition,
  'icon-box': iconBoxDefinition,
  'bootstrap-element': bootstrapElementDefinition,

  // Commerce (17)
  'product-grid': productGridDefinition,
  'product-card': productCardDefinition,
  'collection-list': collectionListDefinition,
  'category-tile': categoryTileDefinition,
  badge: badgeDefinition,
  'cart-summary': cartSummaryDefinition,
  'checkout-summary': checkoutSummaryDefinition,
  'policy-block': policyBlockDefinition,
  'refurbished-grading-checklist': refurbishedGradingChecklistDefinition,
  'exchange-valuation-calculator': exchangeValuationCalculatorDefinition,
  'bulk-wholesale-tiered-pricing': bulkWholesaleTieredPricingDefinition,
  'flash-sale-countdown-bar': flashSaleCountdownBarDefinition,
  'bank-offers-emi-calculator': bankOffersEmiCalculatorDefinition,
  'verified-photo-reviews': verifiedPhotoReviewsDefinition,
  'spec-comparison-matrix': specComparisonMatrixDefinition,
  'pincode-checker': pincodeCheckerDefinition,
  'qc-certificate-badge': qcCertificateBadgeDefinition,
  'product-detail': productDetailDefinition,
  'user-account': userAccountDefinition,
  'auth-portal': userAccountDefinition,
  'checkout-form': checkoutSummaryDefinition,

  // Engagement & Feedback (6)
  button: buttonDefinition,
  testimonials: testimonialsDefinition,
  newsletter: newsletterDefinition,
  'contact-form': contactFormDefinition,
  faq: faqDefinition,
  'store-map': storeMapDefinition,

  // Layout Containers (3)
  'section-container': sectionContainerDefinition,
  'grid-container': gridContainerDefinition,
  'column-container': columnContainerDefinition,
};

/**
 * Retrieves a component definition by type, or returns a fallback container definition.
 */
export function getComponentDefinition(type: string): ComponentDefinition | undefined {
  return COMPONENT_REGISTRY[type];
}

/**
 * Registers or overrides a component definition dynamically.
 */
export function registerComponent(def: ComponentDefinition): void {
  COMPONENT_REGISTRY[def.type] = def;
}

/**
 * Returns all 25 registered component type keys.
 */
export function getRegisteredComponentTypes(): string[] {
  return Object.keys(COMPONENT_REGISTRY);
}

/**
 * Filters registered components by category.
 */
export function getComponentsByCategory(category: ComponentCategory): ComponentDefinition[] {
  return Object.values(COMPONENT_REGISTRY).filter((c) => c.category === category);
}

