import { z } from 'zod';

// ==============================================================================
// 1. STYLE OVERRIDE SCHEMA
// ==============================================================================
export const StyleOverrideSchema = z.object({
  width: z.string().optional(),
  height: z.string().optional(),
  maxWidth: z.string().optional(),
  minWidth: z.string().optional(),
  minHeight: z.string().optional(),
  padding: z.string().optional(),
  paddingTop: z.string().optional(),
  paddingBottom: z.string().optional(),
  paddingLeft: z.string().optional(),
  paddingRight: z.string().optional(),
  margin: z.string().optional(),
  marginTop: z.string().optional(),
  marginBottom: z.string().optional(),
  marginLeft: z.string().optional(),
  marginRight: z.string().optional(),
  background: z.string().optional(),
  backgroundColor: z.string().optional(),
  color: z.string().optional(),
  borderRadius: z.string().optional(),
  borderWidth: z.string().optional(),
  borderColor: z.string().optional(),
  borderStyle: z.enum(['solid', 'dashed', 'dotted', 'double', 'none']).or(z.literal('')).optional(),
  border: z.string().optional(),
  outline: z.string().optional(),
  boxShadow: z.string().optional(),
  fontFamily: z.string().optional(),
  fontStyle: z.enum(['normal', 'italic', 'oblique']).or(z.literal('')).optional(),
  textAlign: z.enum(['left', 'center', 'right', 'justify']).or(z.literal('')).optional(),
  fontSize: z.union([z.string(), z.number()]).optional(),
  fontWeight: z.union([z.string(), z.number()]).optional(),
  lineHeight: z.string().optional(),
  letterSpacing: z.string().optional(),
  textTransform: z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).or(z.literal('')).optional(),
  display: z.enum(['block', 'flex', 'grid', 'inline-block', 'inline-flex', 'none']).or(z.literal('')).optional(),
  flexDirection: z.enum(['row', 'column', 'row-reverse', 'column-reverse']).or(z.literal('')).optional(),
  flexWrap: z.enum(['nowrap', 'wrap', 'wrap-reverse']).or(z.literal('')).optional(),
  alignItems: z.enum(['flex-start', 'center', 'flex-end', 'stretch', 'baseline']).or(z.literal('')).optional(),
  justifyContent: z.enum(['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly']).or(z.literal('')).optional(),
  gap: z.string().optional(),
  gridColumns: z.union([z.string(), z.number()]).optional(),
  gridTemplateColumns: z.string().optional(),
  order: z.union([z.number().int(), z.string()]).optional(),
  zIndex: z.union([z.number().int(), z.string()]).optional(),
  overflow: z.enum(['visible', 'hidden', 'scroll', 'auto']).or(z.literal('')).optional(),
  position: z.enum(['static', 'relative', 'absolute', 'fixed', 'sticky']).or(z.literal('')).optional(),
  top: z.string().optional(),
  right: z.string().optional(),
  bottom: z.string().optional(),
  left: z.string().optional(),
  maxHeight: z.string().optional(),
  aspectRatio: z.string().optional(),
  backdropFilter: z.string().optional(),
  objectFit: z.enum(['fill', 'contain', 'cover', 'none', 'scale-down']).or(z.literal('')).optional(),
  opacity: z.union([z.number().min(0).max(100), z.string()]).optional(),
  customCss: z.string().optional(),
  // Interactive Hover & Micro-Animations
  hoverScale: z.string().optional(),
  hoverBackgroundColor: z.string().optional(),
  hoverColor: z.string().optional(),
  hoverBorderColor: z.string().optional(),
  hoverBoxShadow: z.string().optional(),
  transitionDuration: z.string().optional(),
  // Icon Styling, Shape & Placement
  iconStyle: z.string().optional(),
  iconPlacement: z.enum(['left', 'right', 'top', 'center']).or(z.literal('')).optional(),
  iconSize: z.union([z.string(), z.number()]).optional(),
  iconColor: z.string().optional(),
  iconBgColor: z.string().optional(),
  iconShape: z.enum(['circle', 'rounded', 'square', 'pill', 'squircle']).or(z.literal('')).optional(),
  // Dedicated Cards, Surfaces, Badges & Typography Styling
  cardBgColor: z.string().optional(),
  cardColor: z.string().optional(),
  cardBorderColor: z.string().optional(),
  badgeBgColor: z.string().optional(),
  badgeColor: z.string().optional(),
  badgeBorderColor: z.string().optional(),
  headingColor: z.string().optional(),
  h1Color: z.string().optional(),
  h2Color: z.string().optional(),
  h3Color: z.string().optional(),
  h4Color: z.string().optional(),
  h5Color: z.string().optional(),
  h6Color: z.string().optional(),
  h1Size: z.union([z.string(), z.number()]).optional(),
  h2Size: z.union([z.string(), z.number()]).optional(),
  h3Size: z.union([z.string(), z.number()]).optional(),
  h4Size: z.union([z.string(), z.number()]).optional(),
  h5Size: z.union([z.string(), z.number()]).optional(),
  h6Size: z.union([z.string(), z.number()]).optional(),
  headingFontWeight: z.union([z.string(), z.number()]).optional(),
  textColor: z.string().optional(),
  mutedColor: z.string().optional(),
  accentColor: z.string().optional(),
  linkColor: z.string().optional(),
  textDecoration: z.string().optional(),
  textDecorationStyle: z.enum(['solid', 'double', 'dotted', 'dashed', 'wavy']).or(z.literal('')).optional(),
  textDecorationColor: z.string().optional(),
  textDecorationThickness: z.string().optional(),
  h1TextDecoration: z.string().optional(),
  h2TextDecoration: z.string().optional(),
  h3TextDecoration: z.string().optional(),
  h4TextDecoration: z.string().optional(),
  h5TextDecoration: z.string().optional(),
  h6TextDecoration: z.string().optional(),
  h1FontWeight: z.union([z.string(), z.number()]).optional(),
  h2FontWeight: z.union([z.string(), z.number()]).optional(),
  h3FontWeight: z.union([z.string(), z.number()]).optional(),
  h4FontWeight: z.union([z.string(), z.number()]).optional(),
  h5FontWeight: z.union([z.string(), z.number()]).optional(),
  h6FontWeight: z.union([z.string(), z.number()]).optional(),
  h1FontFamily: z.string().optional(),
  h2FontFamily: z.string().optional(),
  h3FontFamily: z.string().optional(),
  h4FontFamily: z.string().optional(),
  h5FontFamily: z.string().optional(),
  h6FontFamily: z.string().optional(),
  h1LineHeight: z.union([z.string(), z.number()]).optional(),
  h2LineHeight: z.union([z.string(), z.number()]).optional(),
  h3LineHeight: z.union([z.string(), z.number()]).optional(),
  h4LineHeight: z.union([z.string(), z.number()]).optional(),
  h5LineHeight: z.union([z.string(), z.number()]).optional(),
  h6LineHeight: z.union([z.string(), z.number()]).optional(),
  pSize: z.union([z.string(), z.number()]).optional(),
  pColor: z.string().optional(),
  pFontWeight: z.union([z.string(), z.number()]).optional(),
  pFontFamily: z.string().optional(),
  pLineHeight: z.union([z.string(), z.number()]).optional(),
  pTextDecoration: z.string().optional(),
  cardTitleSize: z.union([z.string(), z.number()]).optional(),
  cardTitleColor: z.string().optional(),
  cardTitleDecoration: z.string().optional(),
  cardPriceSize: z.union([z.string(), z.number()]).optional(),
  cardPriceColor: z.string().optional(),
  cardPriceDecoration: z.string().optional(),
  cardSubtitleSize: z.union([z.string(), z.number()]).optional(),
  cardSubtitleColor: z.string().optional(),
  ctaBgColor: z.string().optional(),
  ctaTextColor: z.string().optional(),
  buttonFontSize: z.union([z.string(), z.number()]).optional(),
  linkFontSize: z.union([z.string(), z.number()]).optional(),
  cardRadius: z.string().optional(),
  cardShadow: z.string().optional(),
  cardPadding: z.string().optional(),
  cardWidth: z.string().optional(),
  cardHeight: z.string().optional(),
  // Navigation & Header Typography / Surface Styling
  navLinkColor: z.string().optional(),
  navHoverColor: z.string().optional(),
  navActiveColor: z.string().optional(),
  navActiveStyle: z.enum(['underline', 'pill', 'dot', 'none']).or(z.literal('')).optional(),
  navFontSize: z.union([z.string(), z.number()]).optional(),
  navTextTransform: z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).or(z.literal('')).optional(),
  navFontWeight: z.union([z.string(), z.number()]).optional(),
  navGap: z.string().optional(),
  headerBorderColor: z.string().optional(),
  headerShadow: z.string().optional(),
  headerBackdrop: z.enum(['solid', 'glass-blur', 'transparent']).or(z.literal('')).optional(),
  // Dropdown, Side Menu (Drawer) & Pop Menu Formatting, Positioning, Sizing, Coloring, Animations
  dropdownBgColor: z.string().optional(),
  dropdownTextColor: z.string().optional(),
  dropdownHoverBg: z.string().optional(),
  dropdownBorderColor: z.string().optional(),
  dropdownRadius: z.string().optional(),
  dropdownShadow: z.string().optional(),
  dropdownWidth: z.string().optional(),
  dropdownPadding: z.string().optional(),
  dropdownAlign: z.enum(['left', 'center', 'right']).or(z.literal('')).optional(),
  dropdownAnimation: z.enum(['fade-down', 'scale', 'slide', 'none']).or(z.literal('')).optional(),
  drawerPosition: z.enum(['left', 'right', 'top-dropdown']).or(z.literal('')).optional(),
  drawerWidth: z.string().optional(),
  drawerBgColor: z.string().optional(),
  drawerTextColor: z.string().optional(),
  drawerHoverBg: z.string().optional(),
  drawerBorderColor: z.string().optional(),
  drawerOverlayColor: z.string().optional(),
  drawerPadding: z.string().optional(),
  drawerAnimation: z.enum(['slide', 'fade', 'scale']).or(z.literal('')).optional(),
  popMenuPosition: z.enum(['auto', 'left', 'center', 'right']).or(z.literal('')).optional(),
  popMenuWidth: z.string().optional(),
  popMenuBgColor: z.string().optional(),
  popMenuTextColor: z.string().optional(),
  popMenuBorderColor: z.string().optional(),
  popMenuRadius: z.string().optional(),
  popMenuAnimation: z.enum(['fade-scale', 'slide-down', 'none']).or(z.literal('')).optional(),
  footerLinkColor: z.string().optional(),
  footerBorderColor: z.string().optional(),
  // Header Action & Search Button Colors
  actionBtnBgColor: z.string().optional(),
  actionBtnTextColor: z.string().optional(),
  actionBtnBorderColor: z.string().optional(),
  actionBtnHoverBgColor: z.string().optional(),
  actionBtnHoverTextColor: z.string().optional(),
  searchBgColor: z.string().optional(),
  searchTextColor: z.string().optional(),
  searchBorderColor: z.string().optional(),
  // Product Detail Tabs & Specification Card Styling
  tabStyle: z.enum(['underline', 'pills', 'segmented', 'cards']).or(z.literal('')).optional(),
  tabAlignment: z.enum(['left', 'center', 'stretch']).or(z.literal('')).optional(),
  specsLayout: z.enum(['cards', 'striped-table']).or(z.literal('')).optional(),
  tabBgColor: z.string().optional(),
  tabActiveBgColor: z.string().optional(),
  tabActiveTextColor: z.string().optional(),
  tabInactiveTextColor: z.string().optional(),
  tabBorderColor: z.string().optional(),
  specCardBgColor: z.string().optional(),
  specCardBorderColor: z.string().optional(),
}).passthrough();

export type StyleOverride = z.infer<typeof StyleOverrideSchema>;

// ==============================================================================
// 2. DATA BINDING SCHEMA
// Allowed sources: 'products' | 'inventory' | 'orders' | 'logistics' | 'settings'
// ==============================================================================
export const DataBindingSourceEnum = z.enum([
  'products',
  'inventory',
  'orders',
  'logistics',
  'settings',
  'recent_imports',
  'collections',
  'store',
  'reviews',
  'faqs',
]);

export type DataBindingSource = z.infer<typeof DataBindingSourceEnum>;

export interface DataBinding {
  source: DataBindingSource;
  filter?: Record<string, any>;
  map?: Record<string, any>;
  limit?: number;
  sort?: string;
  fallback?: any;
}

export const DataBindingSchema: z.ZodType<DataBinding> = z.object({
  source: DataBindingSourceEnum,
  filter: z.record(z.string(), z.any()).optional(),
  map: z.record(z.string(), z.any()).optional(),
  limit: z.number().int().positive().optional(),
  sort: z.string().optional(),
  fallback: z.any().optional(),
});

// ==============================================================================
// 3. VISIBILITY SCHEMA
// ==============================================================================
export interface Visibility {
  desktop?: boolean;
  tablet?: boolean;
  mobile?: boolean;
  hidden?: boolean;
}

export const VisibilitySchema: z.ZodType<Visibility> = z.object({
  desktop: z.boolean().optional(),
  tablet: z.boolean().optional(),
  mobile: z.boolean().optional(),
  hidden: z.boolean().optional(),
});

// ==============================================================================
// 4. SEO SCHEMA
// ==============================================================================
export interface SEO {
  title?: string;
  description?: string;
  keywords?: string[];
  ogImage?: string;
  canonical?: string;
  noIndex?: boolean;
}

export const SEOSchema: z.ZodType<SEO> = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  ogImage: z.string().optional(),
  canonical: z.string().optional(),
  noIndex: z.boolean().optional(),
});

// ==============================================================================
// 5. COMPONENT NODE SCHEMA (Recursive)
// ==============================================================================
export interface ComponentNode {
  id: string;
  type: string;
  name: string;
  props: Record<string, any>;
  styles: StyleOverride;
  dataBinding?: DataBinding;
  children?: ComponentNode[];
  visibility?: Visibility;
  className?: string;
  customAttributes?: Record<string, string>;
  animation?: string;
  conditionalVisibility?: string;
  locked?: boolean;
  responsiveStyles?: Record<string, any>;
  subsections?: ComponentNode[];
  attributes?: Record<string, any>;
  customCss?: string;
}

export const ComponentNodeSchema: z.ZodType<ComponentNode> = z.lazy(() =>
  z.object({
    id: z.string().min(1, 'Component ID is required'),
    type: z.string().min(1, 'Component type is required'),
    name: z.string().min(1, 'Component name is required'),
    props: z.record(z.string(), z.any()).default({}),
    styles: StyleOverrideSchema.default({}),
    dataBinding: DataBindingSchema.optional(),
    children: z.array(ComponentNodeSchema).optional().default([]),
    subsections: z.array(ComponentNodeSchema).optional(),
    visibility: VisibilitySchema.optional().default({
      desktop: true,
      tablet: true,
      mobile: true,
      hidden: false,
    }),
    className: z.string().optional(),
    customAttributes: z.record(z.string(), z.any()).optional(),
    attributes: z.record(z.string(), z.any()).optional(),
    responsiveStyles: z.record(z.string(), z.any()).optional(),
    customCss: z.string().optional(),
    animation: z.string().optional(),
    conditionalVisibility: z.string().optional(),
    locked: z.boolean().optional().default(false),
  }).passthrough()
);

// ==============================================================================
// 6. PAGE MODEL SCHEMA
// ==============================================================================
export interface PageModel {
  id: string;
  name: string;
  path: string;
  title: string;
  seo: SEO;
  layout: string;
  containerWidth?: string;
  backgroundColor?: string;
  backgroundImage?: string;
  sectionOrder?: string[];
  defaultComponentAnatomy?: Record<string, any>;
  responsiveOverrides?: {
    mobile?: Record<string, any>;
    tablet?: Record<string, any>;
    desktop?: Record<string, any>;
  };
  sections: ComponentNode[];
}

export const PageModelSchema: z.ZodType<PageModel> = z.object({
  id: z.string().min(1, 'Page ID is required'),
  name: z.string().min(1, 'Page name is required'),
  path: z.string().min(1, 'Page path is required'),
  title: z.string().min(1, 'Page title is required'),
  seo: SEOSchema.default({}),
  layout: z.string().default('default'),
  containerWidth: z.string().optional(),
  backgroundColor: z.string().optional(),
  backgroundImage: z.string().optional(),
  sectionOrder: z.array(z.string()).optional(),
  defaultComponentAnatomy: z.record(z.string(), z.any()).optional(),
  responsiveOverrides: z.object({
    mobile: z.record(z.string(), z.any()).optional(),
    tablet: z.record(z.string(), z.any()).optional(),
    desktop: z.record(z.string(), z.any()).optional(),
  }).optional(),
  styles: StyleOverrideSchema.optional(),
  sections: z.array(ComponentNodeSchema).default([]),
}).passthrough();

// ==============================================================================
// 7. STORE PROFILE SCHEMA
// ==============================================================================
export interface StoreProfile {
  id?: string;
  name: string;
  slug: string;
  tagline?: string;
  description?: string;
  category?: string;
  logoUrl?: string;
  faviconUrl?: string;
  seo?: SEO;
  currency: string;
  locale: string;
  contactEmail?: string;
  contactPhone?: string;
  socialLinks?: Record<string, string>;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
}

export const StoreProfileSchema: z.ZodType<StoreProfile> = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Store name is required'),
  slug: z.string().min(1, 'Store slug is required'),
  tagline: z.string().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  logoUrl: z.string().optional(),
  faviconUrl: z.string().optional(),
  seo: SEOSchema.optional(),
  currency: z.string().default('INR'),
  locale: z.string().default('en-IN'),
  contactEmail: z.string().optional(),
  contactPhone: z.string().optional(),
  socialLinks: z.record(z.string(), z.string()).optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().optional(),
  country: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
}).passthrough();

// ==============================================================================
// 8. THEME SCHEMA
// ==============================================================================
export interface ThemeColors {
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  accent?: string;
  headingColor?: string;
  h1Color?: string;
  h2Color?: string;
  h3Color?: string;
  h4Color?: string;
  h5Color?: string;
  h6Color?: string;
  success?: string;
  warning?: string;
  danger?: string;
}

export interface ThemeTypography {
  fontHeading: string;
  fontBody: string;
  fontSizeBase?: string;
  fontScale?: string;
  lineHeightBase?: string;
  h1Size?: string;
  h2Size?: string;
  h3Size?: string;
  h4Size?: string;
  h5Size?: string;
  h6Size?: string;
}

export interface ThemeLayout {
  maxWidth?: string;
  borderRadius?: string;
  spacingScale?: string;
  sectionPadding?: string;
  containerPadding?: string;
  gridGap?: string;
  buttonRadius?: string;
  cardRadius?: string;
  badgeRadius?: string;
  imageRadius?: string;
  cardShadow?: string;
  buttonShadow?: string;
  galleryZoomEnabled?: boolean;
  galleryZoomMode?: string;
  galleryZoomRatio?: string;
  galleryLayout?: string;
  galleryScrollStyle?: string;
}

export interface AnatomyDefaults {
  header?: { sticky?: boolean; showSearch?: boolean; showCart?: boolean; layout?: string };
  footer?: { layout?: string; showSocial?: boolean; showNewsletter?: boolean };
  productCard?: { cardRadius?: string; cardShadow?: string; showBadge?: boolean; showRating?: boolean };
  productDetail?: { zoomEnabled?: boolean; zoomMode?: string; zoomRatio?: string; thumbnailLayout?: string };
  button?: { buttonRadius?: string; buttonShadow?: string; fontWeight?: string };
  badge?: { badgeRadius?: string; textTransform?: string };
  card?: { borderRadius?: string; shadow?: string; borderColor?: string };
  sectionSpacing?: string;
  containerBehavior?: string;
}

export interface ThemeEffects {
  themeEffectPreset?: 'luxe-shimmer' | 'editorial-silk' | 'kinetic-pulse' | 'organic-float' | 'bento-spring' | string;
  heroEffect?: string;
  cardHoverEffect?: 'glow' | 'lift' | 'scale' | 'tilt' | string;
  badgeEffect?: string;
  navAnimation?: string;
  dropdownAnimation?: string;
  sectionEntrance?: string;
  glassmorphism?: boolean;
  ambientGlowColor?: string;
}

export interface Theme {
  preset?: string;
  mode?: 'light' | 'dark';
  colors: ThemeColors;
  typography: ThemeTypography;
  layout?: ThemeLayout;
  anatomyDefaults?: AnatomyDefaults;
  effects?: ThemeEffects;
  customCss?: string;
}

export const ThemeEffectsSchema: z.ZodType<ThemeEffects> = z.object({
  themeEffectPreset: z.string().optional(),
  heroEffect: z.string().optional(),
  cardHoverEffect: z.string().optional(),
  badgeEffect: z.string().optional(),
  navAnimation: z.string().optional(),
  dropdownAnimation: z.string().optional(),
  sectionEntrance: z.string().optional(),
  glassmorphism: z.boolean().optional(),
  ambientGlowColor: z.string().optional(),
}).passthrough();

export const ThemeSchema: z.ZodType<Theme> = z.object({
  preset: z.string().optional().default('royal-ivory-light'),
  mode: z.enum(['light', 'dark']).optional().default('light'),
  colors: z.object({
    primary: z.string().default('#10B981'),
    secondary: z.string().default('#F59E0B'),
    background: z.string().default('#090D16'),
    surface: z.string().default('#0F172A'),
    text: z.string().default('#F8FAFC'),
    muted: z.string().default('#94A3B8'),
    border: z.string().default('#1E293B'),
    accent: z.string().optional().default('#8B5CF6'),
    headingColor: z.string().optional(),
    h1Color: z.string().optional(),
    h2Color: z.string().optional(),
    h3Color: z.string().optional(),
    h4Color: z.string().optional(),
    h5Color: z.string().optional(),
    h6Color: z.string().optional(),
    success: z.string().optional().default('#10B981'),
    warning: z.string().optional().default('#F59E0B'),
    danger: z.string().optional().default('#EF4444'),
  }),
  typography: z.object({
    fontHeading: z.string().default("'Cinzel', serif"),
    fontBody: z.string().default("'Plus Jakarta Sans', sans-serif"),
    fontSizeBase: z.string().optional().default('16px'),
    fontScale: z.string().optional().default('1.25'),
    lineHeightBase: z.string().optional().default('1.5'),
    h1Size: z.string().optional(),
    h2Size: z.string().optional(),
    h3Size: z.string().optional(),
    h4Size: z.string().optional(),
    h5Size: z.string().optional(),
    h6Size: z.string().optional(),
  }),
  layout: z.object({
    maxWidth: z.string().optional().default('1280px'),
    borderRadius: z.string().optional().default('12px'),
    spacingScale: z.string().optional().default('comfortable'),
    sectionPadding: z.string().optional().default('64px 24px'),
    containerPadding: z.string().optional().default('24px'),
    gridGap: z.string().optional().default('24px'),
    buttonRadius: z.string().optional().default('8px'),
    cardRadius: z.string().optional().default('12px'),
    badgeRadius: z.string().optional().default('9999px'),
    imageRadius: z.string().optional().default('8px'),
    cardShadow: z.string().optional().default('0 4px 6px rgba(0,0,0,0.4)'),
    buttonShadow: z.string().optional().default('0 10px 15px rgba(16,185,129,0.3)'),
    galleryZoomEnabled: z.boolean().optional().default(true),
    galleryZoomMode: z.string().optional().default('hover-magnifier'),
    galleryZoomRatio: z.string().optional().default('2.2x'),
    galleryLayout: z.string().optional().default('bottom-carousel'),
    galleryScrollStyle: z.string().optional().default('smooth-arrows'),
  }).optional().default({
    maxWidth: '1280px',
    borderRadius: '12px',
    spacingScale: 'comfortable',
    sectionPadding: '64px 24px',
    containerPadding: '24px',
    gridGap: '24px',
    buttonRadius: '8px',
    cardRadius: '12px',
    badgeRadius: '9999px',
    imageRadius: '8px',
    cardShadow: '0 4px 6px rgba(0,0,0,0.4)',
    buttonShadow: '0 10px 15px rgba(16,185,129,0.3)',
    galleryZoomEnabled: true,
    galleryZoomMode: 'hover-magnifier',
    galleryZoomRatio: '2.2x',
    galleryLayout: 'bottom-carousel',
    galleryScrollStyle: 'smooth-arrows',
  }),
  anatomyDefaults: z.object({
    header: z.object({
      sticky: z.boolean().optional(),
      showSearch: z.boolean().optional(),
      showCart: z.boolean().optional(),
      layout: z.string().optional(),
    }).optional(),
    footer: z.object({
      layout: z.string().optional(),
      showSocial: z.boolean().optional(),
      showNewsletter: z.boolean().optional(),
    }).optional(),
    productCard: z.object({
      cardRadius: z.string().optional(),
      cardShadow: z.string().optional(),
      showBadge: z.boolean().optional(),
      showRating: z.boolean().optional(),
    }).optional(),
    productDetail: z.object({
      zoomEnabled: z.boolean().optional(),
      zoomMode: z.string().optional(),
      zoomRatio: z.string().optional(),
      thumbnailLayout: z.string().optional(),
    }).optional(),
    button: z.object({
      buttonRadius: z.string().optional(),
      buttonShadow: z.string().optional(),
      fontWeight: z.string().optional(),
    }).optional(),
    badge: z.object({
      badgeRadius: z.string().optional(),
      textTransform: z.string().optional(),
    }).optional(),
    card: z.object({
      borderRadius: z.string().optional(),
      shadow: z.string().optional(),
      borderColor: z.string().optional(),
    }).optional(),
    sectionSpacing: z.string().optional(),
    containerBehavior: z.string().optional(),
  }).optional().default({}),
  effects: ThemeEffectsSchema.optional(),
  customCss: z.string().optional(),
});

// ==============================================================================
// 9. STORE BLUEPRINT SCHEMA (Root)
// ==============================================================================
export interface StoreBlueprint {
  version: number;
  store: StoreProfile;
  theme: Theme;
  customCss?: string;
  pages: PageModel[];
  dataSources: Record<string, any>;
}

export const StoreBlueprintSchema: z.ZodType<StoreBlueprint> = z.object({
  version: z.number().int().positive().default(1),
  store: StoreProfileSchema,
  theme: ThemeSchema,
  customCss: z.string().optional(),
  pages: z.array(PageModelSchema).min(1, 'At least one page is required in StoreBlueprint'),
  dataSources: z.record(z.string(), z.any()).default({
    products: { enabled: true },
    inventory: { enabled: true },
    orders: { enabled: true },
    logistics: { enabled: true },
    settings: { enabled: true },
  }),
}).passthrough();

export const storeBlueprintSchema = StoreBlueprintSchema;

// Helper validator function
export function validateStoreBlueprint(data: unknown): {
  success: boolean;
  data?: StoreBlueprint;
  error?: z.ZodError;
} {
  const result = StoreBlueprintSchema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, error: result.error };
}
