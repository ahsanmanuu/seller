/**
 * Nesting Rules & Container Hierarchy Engine for SellerHub Storefront Studio
 * Governs permitted parent-child component relationships to prevent invalid layouts.
 */

export type SectionCategory =
  | 'Marketing'
  | 'Products'
  | 'Content'
  | 'Trust'
  | 'Support'
  | 'Commerce'
  | 'Layout';

export const SECTION_CATEGORIES: SectionCategory[] = [
  'Marketing',
  'Products',
  'Content',
  'Trust',
  'Support',
  'Commerce',
  'Layout',
];

/**
 * Maps each component type to one of the 7 official studio section categories.
 */
export const COMPONENT_CATEGORY_MAP: Record<string, SectionCategory> = {
  // Marketing
  hero: 'Marketing',
  carousel: 'Marketing',
  'announcement-bar': 'Marketing',
  newsletter: 'Marketing',
  'video-showcase': 'Marketing',
  'video-cards': 'Marketing',
  'flash-sale-countdown-bar': 'Marketing',

  // Products
  'product-grid': 'Products',
  'collection-list': 'Products',
  'category-tile': 'Products',
  'product-card': 'Products',
  'spec-comparison-matrix': 'Products',

  // Content
  'image-with-text': 'Content',
  'rich-text': 'Content',
  'custom-html': 'Content',
  'bootstrap-element': 'Content',
  'icon-box': 'Content',
  image: 'Content',

  // Trust
  testimonials: 'Trust',
  'policy-block': 'Trust',
  badge: 'Trust',
  'refurbished-grading-checklist': 'Trust',
  'verified-photo-reviews': 'Trust',
  'qc-certificate-badge': 'Trust',

  // Support
  'contact-form': 'Support',
  faq: 'Support',
  'store-map': 'Support',
  'pincode-checker': 'Support',

  // Commerce
  'cart-summary': 'Commerce',
  'checkout-summary': 'Commerce',
  button: 'Commerce',
  'exchange-valuation-calculator': 'Commerce',
  'bulk-wholesale-tiered-pricing': 'Commerce',
  'bank-offers-emi-calculator': 'Commerce',

  // Layout
  'section-container': 'Layout',
  'grid-container': 'Layout',
  'column-container': 'Layout',
  header: 'Layout',
  footer: 'Layout',
};

/**
 * Identifies whether a component is a structural layout container.
 */
export function isContainerComponent(type: string): boolean {
  return ['section-container', 'grid-container', 'column-container'].includes(type);
}

/**
 * Checks if a component can accept child blocks.
 */
export function canAcceptChildren(type: string): boolean {
  return isContainerComponent(type) || type === 'announcement-bar';
}

/**
 * Defines top-level-only sections that cannot be nested inside inner containers.
 */
export const TOP_LEVEL_ONLY_TYPES = new Set<string>([
  'section-container',
  'header',
  'footer',
  'announcement-bar',
]);

/**
 * Maximum allowed nesting depth for containers.
 */
export const MAX_NESTING_DEPTH = 4;

export interface NestingValidationResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Validates whether childType can be inserted into parentType.
 * Prevents invalid nestings such as section-container inside grid-container,
 * or adding children to leaf components like buttons or badges.
 */
export function validateNesting(
  parentType: string,
  childType: string,
  currentDepth: number = 0
): NestingValidationResult {
  if (currentDepth >= MAX_NESTING_DEPTH) {
    return {
      allowed: false,
      reason: `Maximum container nesting depth of ${MAX_NESTING_DEPTH} exceeded.`,
    };
  }

  // If parent cannot accept children at all
  if (!canAcceptChildren(parentType)) {
    return {
      allowed: false,
      reason: `Component '${parentType}' is a leaf component and cannot accept child blocks.`,
    };
  }

  // Section container cannot be nested inside another section container
  if (parentType === 'section-container' && childType === 'section-container') {
    return {
      allowed: false,
      reason: `Section containers cannot be nested inside another section container.`,
    };
  }

  // Prevent placing top-level only sections inside containers
  if (TOP_LEVEL_ONLY_TYPES.has(childType)) {
    return {
      allowed: false,
      reason: `Component '${childType}' is a top-level section and cannot be nested inside '${parentType}'.`,
    };
  }

  // Announcement bar accepts lightweight inline blocks only
  if (parentType === 'announcement-bar') {
    const allowedInAnnouncement = new Set([
      'custom-html',
      'bootstrap-element',
      'image',
      'badge',
      'button',
      'rich-text',
      'icon-box',
    ]);
    if (!allowedInAnnouncement.has(childType)) {
      return {
        allowed: false,
        reason: `Only HTML widgets, icons, images, badges, buttons, or rich text can be placed inside an Announcement Bar.`,
      };
    }
  }

  // Grid container nesting restrictions: cannot nest another grid container directly
  if (parentType === 'grid-container' && childType === 'grid-container') {
    return {
      allowed: false,
      reason: `Grid containers cannot be nested directly inside another grid container. Wrap inside a column-container first.`,
    };
  }

  return { allowed: true };
}

/**
 * Returns the list of component types that can legally be placed inside parentType.
 */
export function getAllowedChildrenFor(parentType: string): string[] {
  if (!canAcceptChildren(parentType)) return [];

  const allTypes = Object.keys(COMPONENT_CATEGORY_MAP);
  return allTypes.filter((childType) => validateNesting(parentType, childType).allowed);
}
