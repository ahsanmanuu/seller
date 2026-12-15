export type ThemeCategory =
  | "HERITAGE_LUXE"
  | "MINIMAL_D2C"
  | "STREETWEAR_HYPE"
  | "TECH_CYBER"
  | "WELLNESS_AYURVEDA"
  | "FOOD_GOURMET"
  | "JEWELRY_GLAM"
  | "BHARAT_FAST"
  | "B2B_INDUSTRIAL";

export type HeaderStyle =
  | "STICKY_BLUR"
  | "FLOATING_PILL"
  | "MINIMAL_TRANSPARENT"
  | "DOUBLE_TIER_LUXE"
  | "MEGA_MENU_GRID"
  | "SPLIT_CENTER_LOGO"
  | "COMMAND_BAR";

export type FooterLayout =
  | "COLUMNS_4"
  | "NEWSLETTER_HERO"
  | "MINIMAL_STRIP"
  | "BADGE_HEAVY_TRUST"
  | "ACCORDION_CLEAN"
  | "EDITORIAL_STAMP";

export type HeroLayout =
  | "SPLIT_BENTO"
  | "FULL_BLEED_CAROUSEL"
  | "EDITORIAL_MAGAZINE"
  | "3D_PRODUCT_STAGE"
  | "TYPOGRAPHY_BRUTALIST"
  | "MINIMAL_HERO_GRID"
  | "VIDEO_STORY";

export type TagShape =
  | "PILL_ROUNDED"
  | "SHARP_RECTANGULAR"
  | "NEON_GLOW_BORDER"
  | "SERIF_WAX_STAMP"
  | "MINIMAL_CHIP"
  | "OUTLINE_PRECISION";

export type OfferBannerStyle =
  | "FESTIVE_TICKER"
  | "COUNTDOWN_RIBBON"
  | "NEON_BADGE_BAR"
  | "STICKY_BOTTOM_DRAWER"
  | "FLOATING_COUPON_CARD"
  | "TOP_MARQUEE";

export type ProductDisplayStyle =
  | "BENTO_4_CARD"
  | "MASONRY_EDITORIAL"
  | "HIGH_DENSITY_GRID"
  | "MINIMAL_LOOKBOOK_2COL"
  | "SLIDER_CAROUSEL"
  | "TECHNICAL_SPECS_ROW";

export type CartStyle =
  | "SLIDE_OVER_DRAWER"
  | "STICKY_BOTTOM_DOCK"
  | "FLOATING_POPOVER"
  | "FULL_PAGE_EXPERIENCE"
  | "1_CLICK_FAST_MODAL";

export type CheckoutStyle =
  | "1_CLICK_BHARAT_UPI"
  | "3_STEP_ACCORDION"
  | "EXPRESS_BOTTOM_SHEET"
  | "WHATSAPP_NATIVE_CHECKOUT"
  | "EXPRESS_MINIMAL_SINGLE_PAGE"
  | "SOVEREIGN_FAST_CHECKOUT";

export type IconStyle =
  | "MINIMAL_STROKE"
  | "FILLED_DUOTONE"
  | "SHARP_GEOMETRIC"
  | "ROUNDED_FRIENDLY"
  | "VINTAGE_SERIF";

export interface ThemeColors {
  primary: string;
  primaryHover: string;
  secondary: string;
  accent: string;
  surfaceFloor: string;
  surfaceContainer: string;
  surfaceLow: string;
  surfaceHigh: string;
  textPrimary: string;
  textMuted: string;
  border: string;
  glowAccent: string;
  colorMode: "DARK" | "LIGHT" | "VIBRANT";
}

export interface ThemeTypography {
  headlineFont: string;
  bodyFont: string;
  accentFont: string;
  fontScale: string;
  headlineTracking: string;
  headlineWeight: string;
}

export interface ThemeHeaderConfig {
  style: HeaderStyle;
  height: string;
  navigationAlign: "left" | "center" | "right";
  announcement: {
    enabled: boolean;
    text: string;
    badge: string;
    bgColor: string;
    textColor: string;
  };
  showSearch: boolean;
  showPincode: boolean;
  showWishlist: boolean;
}

export interface ThemeFooterConfig {
  layout: FooterLayout;
  trustBadges: string[];
  copyrightText: string;
  showSocialIcons: boolean;
  showGstNumber: boolean;
}

export interface ThemeHeroConfig {
  layout: HeroLayout;
  headline: string;
  subheadline: string;
  badge: string;
  heroImage: string;
  accentGlow: string;
  ctaPrimary: { text: string; link: string };
  ctaSecondary: { text: string; link: string };
}

export interface ThemeTagsConfig {
  shape: TagShape;
  transform: "uppercase" | "capitalize" | "none";
  letterSpacing: string;
  defaultBg: string;
  defaultText: string;
  defaultBorder: string;
}

export interface ThemeOfferConfig {
  style: OfferBannerStyle;
  headline: string;
  discountText: string;
  couponCode: string;
  timerEnabled: boolean;
  timerTarget?: string;
}

export interface ThemeProductDisplayConfig {
  layout: ProductDisplayStyle;
  cardRadius: string;
  cardBorder: string;
  imageAspect: "square" | "portrait_4_5" | "tall_3_4" | "wide_16_9";
  hoverEffect: "scale_zoom" | "elevation_shadow" | "border_glow" | "tilt_3d" | "minimal_shift";
  showQuickAdd: boolean;
  showWhatsAppBtn: boolean;
  showStarRating: boolean;
  showCodPill: boolean;
}

export interface ThemeCartConfig {
  style: CartStyle;
  showFreeShippingProgress: boolean;
  freeShippingThreshold: number;
  showDiscountInput: boolean;
  showUpsellCarousel: boolean;
}

export interface ThemeCheckoutConfig {
  style: CheckoutStyle;
  primaryGateway: "BHARAT_UPI" | "RAZORPAY" | "CASHFREE" | "COD_ONLY";
  requireOtp: boolean;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  vertical: string;
  category: ThemeCategory;
  tagline: string;
  description: string;
  author: string;
  version: string;
  previewThumbnail: string;
  header: ThemeHeaderConfig;
  footer: ThemeFooterConfig;
  hero: ThemeHeroConfig;
  tags: ThemeTagsConfig;
  offer: ThemeOfferConfig;
  productDisplay: ThemeProductDisplayConfig;
  cart: ThemeCartConfig;
  checkout: ThemeCheckoutConfig;
  colors: ThemeColors;
  palette?: { primary: string; secondary: string; accent: string };
  typography: ThemeTypography;
  icons: { style: IconStyle };
}

export interface StoreThemeCustomization {
  storeId: string;
  activeThemeId: string;
  customOverrides?: Partial<{
    colors: Partial<ThemeColors>;
    typography: Partial<ThemeTypography>;
    header: Partial<ThemeHeaderConfig>;
    hero: Partial<ThemeHeroConfig>;
    offer: Partial<ThemeOfferConfig>;
    productDisplay: Partial<ThemeProductDisplayConfig>;
    cart: Partial<ThemeCartConfig>;
    checkout: Partial<ThemeCheckoutConfig>;
    tags: Partial<ThemeTagsConfig>;
    footer: Partial<ThemeFooterConfig>;
  }>;
  updatedAt: string;
}
