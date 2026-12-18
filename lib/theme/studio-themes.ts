import {
  ComponentNode,
  PageModel,
  StoreBlueprint,
  Theme,
  ThemeEffects,
  ThemeLayout,
  AnatomyDefaults,
} from '../schemas/blueprint';
import { PresetPaletteDefinition, adaptNodeStylesForMode } from './presets';
import { formatStoreSlugAsName, isLegacyArtisanStore, isSampleArtisanLogoPlaceholder } from '../branding/store-branding';
import { normalizeTenantStoreId } from '../security/tenant';

export interface ProStudioThemeDefinition extends PresetPaletteDefinition {
  shortName: string;
  badgeTag: string;
  vertical: string;
  description: string;
  previewImage: string;
  carouselImages: [string, string, string];
  storyImage: string;
  heroTitleTemplate: (storeName: string) => string;
  heroSubtitleTemplate: (storeName: string) => string;
  announcementTextTemplate: (storeName: string) => string;
  promoCode: string;
  layout: ThemeLayout;
  anatomyDefaults: AnatomyDefaults;
  effects: ThemeEffects;
  cardVisualTheme: 'bordered' | 'elevated' | 'glassmorphism' | 'minimal';
  navAnimation: 'hover-lift' | 'hover-glow' | 'underline-slide' | 'bounce' | 'magnetic';
  dropdownAnimation: 'fade-down' | 'scale' | 'slide' | 'none';
  carouselTransition: 'slide' | 'fade' | 'zoom';
  arrowsShape: 'rounded-xl' | 'rounded-full' | 'square';
  dotsStyle: 'dots' | 'bars' | 'numbers';
  sectionEntrance: 'fade-in' | 'slide-up' | 'zoom-in' | 'tilt-rise';
  hoverScale: string;
  hoverBoxShadow: string;
  tagVariant: 'emerald' | 'amber' | 'cyan' | 'purple' | 'danger';
  tagLabels: [string, string, string];
}

export const PRO_STUDIO_THEMES: ProStudioThemeDefinition[] = [
  {
    id: 'sovereign-obsidian-gold',
    name: 'SellerHub Obsidian & Gold (Luxe Glass)',
    shortName: 'Obsidian Gold',
    badgeTag: 'Glass + Shimmer',
    vertical: 'Luxury Flagship & Heritage',
    description: 'Deep obsidian canvas paired with imperial gold shimmer badges, translucent frosted headers, smooth fade transitions, and glowing depth cards.',
    mode: 'dark',
    previewImage: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1400&q=80',
    carouselImages: [
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1615873968403-89e068629265?auto=format&fit=crop&w=1400&q=80',
    ],
    storyImage: 'https://images.unsplash.com/photo-1618220179428-22790b461013?auto=format&fit=crop&w=1200&q=80',
    heroTitleTemplate: (storeName) => `${storeName}: Crafted for SellerHub Living`,
    heroSubtitleTemplate: (storeName) =>
      `Signature objects, authenticated collector editions, and architectural detail curated exclusively by ${storeName}.`,
    announcementTextTemplate: (storeName) =>
      `✨ ${storeName} Private Reserve Release — Complimentary Insured Express Delivery | Code: SOVEREIGN15`,
    promoCode: 'SOVEREIGN15',
    colors: {
      primary: '#D4AF37',
      secondary: '#10B981',
      accent: '#F59E0B',
      background: '#080B14',
      surface: '#101726',
      text: '#F8FAFC',
      muted: '#94A3B8',
      border: '#1E293B',
      headingColor: '#FFFBEB',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: {
      fontHeading: "'Cinzel', serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
    },
    layout: {
      maxWidth: '1280px',
      borderRadius: '16px',
      spacingScale: 'spacious',
      sectionPadding: '72px 24px',
      containerPadding: '24px',
      gridGap: '24px',
      buttonRadius: '9999px',
      cardRadius: '16px',
      badgeRadius: '9999px',
      imageRadius: '12px',
      cardShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.55)',
      buttonShadow: '0 10px 25px rgba(212, 175, 55, 0.28)',
      galleryZoomEnabled: true,
      galleryZoomMode: 'hover-magnifier',
      galleryZoomRatio: '2.2x',
      galleryLayout: 'bottom-carousel',
      galleryScrollStyle: 'smooth-arrows',
    },
    anatomyDefaults: {
      header: { sticky: true, showSearch: true, showCart: true, layout: 'center' },
      footer: { layout: '4-column', showSocial: true, showNewsletter: true },
      productCard: { cardRadius: '16px', cardShadow: '0 16px 36px rgba(0,0,0,0.45)', showBadge: true, showRating: true },
      productDetail: { zoomEnabled: true, zoomMode: 'hover-magnifier', zoomRatio: '2.2x', thumbnailLayout: 'bottom-carousel' },
      button: { buttonRadius: '9999px', buttonShadow: '0 10px 25px rgba(212,175,55,0.28)', fontWeight: '700' },
      badge: { badgeRadius: '9999px', textTransform: 'uppercase' },
      card: { borderRadius: '16px', shadow: '0 16px 36px rgba(0,0,0,0.45)', borderColor: '#27324A' },
      sectionSpacing: 'spacious',
      containerBehavior: 'contained',
    },
    effects: {
      themeEffectPreset: 'luxe-shimmer',
      heroEffect: 'ambient-glow',
      cardHoverEffect: 'glow',
      badgeEffect: 'shimmer',
      navAnimation: 'hover-glow',
      dropdownAnimation: 'fade-down',
      sectionEntrance: 'fade-in',
      glassmorphism: true,
      ambientGlowColor: 'rgba(212, 175, 55, 0.35)',
    },
    cardVisualTheme: 'glassmorphism',
    navAnimation: 'hover-glow',
    dropdownAnimation: 'fade-down',
    carouselTransition: 'fade',
    arrowsShape: 'rounded-full',
    dotsStyle: 'bars',
    sectionEntrance: 'fade-in',
    hoverScale: '1.02',
    hoverBoxShadow: '0 0 28px rgba(212, 175, 55, 0.32)',
    tagVariant: 'amber',
    tagLabels: ['Obsidian Reserve', 'Insured Priority', 'Signature Edition'],
  },
  {
    id: 'ivory-editorial-atelier',
    name: 'Ivory Editorial Atelier (Warm Magazine)',
    shortName: 'Ivory Editorial',
    badgeTag: 'Editorial Silk',
    vertical: 'Fashion, Fine Living & Studios',
    description: 'Editorial Kinfolk-inspired warm cream canvas with refined Cormorant serif headings, silk slide-up transitions, and crisp hairline frames.',
    mode: 'light',
    previewImage: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=1400&q=80',
    carouselImages: [
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1400&q=80',
    ],
    storyImage: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1200&q=80',
    heroTitleTemplate: (storeName) => `${storeName} — Autumn Editorial Capsule`,
    heroSubtitleTemplate: (storeName) =>
      `Thoughtfully proportioned objects, small-batch craftsmanship, and luminous textures from ${storeName}.`,
    announcementTextTemplate: (storeName) =>
      `Editorial Lookbook Live — Enjoy 10% Off First Order at ${storeName} with code ATELIER10`,
    promoCode: 'ATELIER10',
    colors: {
      primary: '#0F766E',
      secondary: '#C2410C',
      accent: '#B45309',
      background: '#FAF7F2',
      surface: '#FFFFFF',
      text: '#18181B',
      muted: '#57534E',
      border: '#E7E5E4',
      headingColor: '#0F172A',
      success: '#059669',
      warning: '#D97706',
      danger: '#DC2626',
    },
    typography: {
      fontHeading: "'Cormorant Garamond', serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
    },
    layout: {
      maxWidth: '1280px',
      borderRadius: '10px',
      spacingScale: 'comfortable',
      sectionPadding: '64px 24px',
      containerPadding: '24px',
      gridGap: '24px',
      buttonRadius: '4px',
      cardRadius: '10px',
      badgeRadius: '4px',
      imageRadius: '8px',
      cardShadow: '0 10px 28px -12px rgba(24, 24, 27, 0.1)',
      buttonShadow: '0 8px 18px rgba(15, 118, 110, 0.18)',
      galleryZoomEnabled: true,
      galleryZoomMode: 'hover-magnifier',
      galleryZoomRatio: '2.0x',
      galleryLayout: 'left-strip',
      galleryScrollStyle: 'smooth-arrows',
    },
    anatomyDefaults: {
      header: { sticky: true, showSearch: true, showCart: true, layout: 'center' },
      footer: { layout: '4-column', showSocial: true, showNewsletter: true },
      productCard: { cardRadius: '10px', cardShadow: '0 8px 24px rgba(24,24,27,0.06)', showBadge: true, showRating: true },
      productDetail: { zoomEnabled: true, zoomMode: 'hover-magnifier', zoomRatio: '2.0x', thumbnailLayout: 'left-strip' },
      button: { buttonRadius: '4px', buttonShadow: '0 6px 14px rgba(15,118,110,0.16)', fontWeight: '600' },
      badge: { badgeRadius: '4px', textTransform: 'uppercase' },
      card: { borderRadius: '10px', shadow: '0 8px 24px rgba(24,24,27,0.06)', borderColor: '#E7E5E4' },
      sectionSpacing: 'comfortable',
      containerBehavior: 'contained',
    },
    effects: {
      themeEffectPreset: 'editorial-silk',
      heroEffect: 'editorial-reveal',
      cardHoverEffect: 'lift',
      badgeEffect: 'crisp',
      navAnimation: 'underline-slide',
      dropdownAnimation: 'fade-down',
      sectionEntrance: 'slide-up',
      glassmorphism: false,
      ambientGlowColor: 'rgba(15, 118, 110, 0.18)',
    },
    cardVisualTheme: 'bordered',
    navAnimation: 'underline-slide',
    dropdownAnimation: 'fade-down',
    carouselTransition: 'slide',
    arrowsShape: 'square',
    dotsStyle: 'numbers',
    sectionEntrance: 'slide-up',
    hoverScale: '1.015',
    hoverBoxShadow: '0 18px 34px -12px rgba(15, 118, 110, 0.18)',
    tagVariant: 'emerald',
    tagLabels: ['Editorial Pick', 'Small-Batch', 'Studio Curated'],
  },
  {
    id: 'cyber-kinetic-neon',
    name: 'Cyber Kinetic Studio (OLED Neon Dark)',
    shortName: 'Cyber Kinetic',
    badgeTag: 'Kinetic Pulse',
    vertical: 'Electronics, Audio & Streetwear',
    description: 'High-contrast OLED charcoal canvas lit by electric cyan & neon violet rings, zoom-focus hero sliders, pulsing offer tags, and kinetic card hover depth.',
    mode: 'dark',
    previewImage: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1400&q=80',
    carouselImages: [
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1400&q=80',
    ],
    storyImage: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
    heroTitleTemplate: (storeName) => `${storeName} — Precision Hardware Drops`,
    heroSubtitleTemplate: (storeName) =>
      `Engineered performance essentials, cybernetic gear, and limited-drop editions shipped nationwide by ${storeName}.`,
    announcementTextTemplate: (storeName) =>
      `⚡ FLASH DROP ACTIVE at ${storeName} — Use Code KINETIC20 for Instant Dispatch Perks`,
    promoCode: 'KINETIC20',
    colors: {
      primary: '#06B6D4',
      secondary: '#A855F7',
      accent: '#F43F5E',
      background: '#06080F',
      surface: '#0F1629',
      text: '#F8FAFC',
      muted: '#94A3B8',
      border: '#1E293B',
      headingColor: '#FFFFFF',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#F43F5E',
    },
    typography: {
      fontHeading: "'Outfit', sans-serif",
      fontBody: "'Inter', sans-serif",
    },
    layout: {
      maxWidth: '1320px',
      borderRadius: '14px',
      spacingScale: 'comfortable',
      sectionPadding: '64px 24px',
      containerPadding: '24px',
      gridGap: '20px',
      buttonRadius: '10px',
      cardRadius: '14px',
      badgeRadius: '6px',
      imageRadius: '10px',
      cardShadow: '0 16px 32px rgba(2, 6, 23, 0.7)',
      buttonShadow: '0 8px 24px rgba(6, 182, 212, 0.35)',
      galleryZoomEnabled: true,
      galleryZoomMode: 'hover-magnifier',
      galleryZoomRatio: '2.5x',
      galleryLayout: 'grid',
      galleryScrollStyle: 'smooth-arrows',
    },
    anatomyDefaults: {
      header: { sticky: true, showSearch: true, showCart: true, layout: 'center' },
      footer: { layout: '4-column', showSocial: true, showNewsletter: true },
      productCard: { cardRadius: '14px', cardShadow: '0 16px 32px rgba(2,6,23,0.65)', showBadge: true, showRating: true },
      productDetail: { zoomEnabled: true, zoomMode: 'hover-magnifier', zoomRatio: '2.5x', thumbnailLayout: 'grid' },
      button: { buttonRadius: '10px', buttonShadow: '0 8px 24px rgba(6,182,212,0.35)', fontWeight: '700' },
      badge: { badgeRadius: '6px', textTransform: 'uppercase' },
      card: { borderRadius: '14px', shadow: '0 16px 32px rgba(2,6,23,0.65)', borderColor: '#1E293B' },
      sectionSpacing: 'comfortable',
      containerBehavior: 'contained',
    },
    effects: {
      themeEffectPreset: 'kinetic-pulse',
      heroEffect: 'neon-grid',
      cardHoverEffect: 'scale',
      badgeEffect: 'pulse',
      navAnimation: 'hover-lift',
      dropdownAnimation: 'scale',
      sectionEntrance: 'zoom-in',
      glassmorphism: true,
      ambientGlowColor: 'rgba(6, 182, 212, 0.42)',
    },
    cardVisualTheme: 'elevated',
    navAnimation: 'hover-lift',
    dropdownAnimation: 'scale',
    carouselTransition: 'zoom',
    arrowsShape: 'rounded-xl',
    dotsStyle: 'bars',
    sectionEntrance: 'zoom-in',
    hoverScale: '1.03',
    hoverBoxShadow: '0 0 28px rgba(6, 182, 212, 0.38)',
    tagVariant: 'cyan',
    tagLabels: ['Pro Spec', 'Next-Gen Drop', 'Zero Latency'],
  },
  {
    id: 'botanical-vedic-sage',
    name: 'Botanical Vedic Sage (Organic Light)',
    shortName: 'Vedic Sage',
    badgeTag: 'Organic Float',
    vertical: 'Wellness, Ayurveda & Conscious Home',
    description: 'Airy sage mist background with forest green primaries, Playfair serif elegance, gentle organic float hovers, and pill-shaped nature tags.',
    mode: 'light',
    previewImage: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=1400&q=80',
    carouselImages: [
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?auto=format&fit=crop&w=1400&q=80',
    ],
    storyImage: 'https://images.unsplash.com/photo-1515377905703-c4788e51af15?auto=format&fit=crop&w=1200&q=80',
    heroTitleTemplate: (storeName) => `${storeName} — Pure Botanical Rituals`,
    heroSubtitleTemplate: (storeName) =>
      `Mindfully formulated botanicals, earth-grown formulations, and sustainable daily essentials from ${storeName}.`,
    announcementTextTemplate: (storeName) =>
      `🌿 Clean Botanicals Promise — Free Eco Delivery Over ₹999 at ${storeName} | Code: PURE10`,
    promoCode: 'PURE10',
    colors: {
      primary: '#15803D',
      secondary: '#D97706',
      accent: '#0D9488',
      background: '#F3F8F4',
      surface: '#FFFFFF',
      text: '#0F291E',
      muted: '#4D6B5E',
      border: '#D1E5D8',
      headingColor: '#052E16',
      success: '#16A34A',
      warning: '#D97706',
      danger: '#DC2626',
    },
    typography: {
      fontHeading: "'Playfair Display', serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
    },
    layout: {
      maxWidth: '1280px',
      borderRadius: '20px',
      spacingScale: 'comfortable',
      sectionPadding: '64px 24px',
      containerPadding: '24px',
      gridGap: '24px',
      buttonRadius: '9999px',
      cardRadius: '20px',
      badgeRadius: '9999px',
      imageRadius: '16px',
      cardShadow: '0 12px 28px -10px rgba(21, 128, 61, 0.12)',
      buttonShadow: '0 10px 20px rgba(21, 128, 61, 0.2)',
      galleryZoomEnabled: true,
      galleryZoomMode: 'hover-magnifier',
      galleryZoomRatio: '2.0x',
      galleryLayout: 'bottom-carousel',
      galleryScrollStyle: 'smooth-arrows',
    },
    anatomyDefaults: {
      header: { sticky: true, showSearch: true, showCart: true, layout: 'center' },
      footer: { layout: '4-column', showSocial: true, showNewsletter: true },
      productCard: { cardRadius: '20px', cardShadow: '0 12px 28px rgba(21,128,61,0.1)', showBadge: true, showRating: true },
      productDetail: { zoomEnabled: true, zoomMode: 'hover-magnifier', zoomRatio: '2.0x', thumbnailLayout: 'bottom-carousel' },
      button: { buttonRadius: '9999px', buttonShadow: '0 10px 20px rgba(21,128,61,0.2)', fontWeight: '600' },
      badge: { badgeRadius: '9999px', textTransform: 'uppercase' },
      card: { borderRadius: '20px', shadow: '0 12px 28px rgba(21,128,61,0.1)', borderColor: '#D1E5D8' },
      sectionSpacing: 'comfortable',
      containerBehavior: 'contained',
    },
    effects: {
      themeEffectPreset: 'organic-float',
      heroEffect: 'soft-aura',
      cardHoverEffect: 'lift',
      badgeEffect: 'float',
      navAnimation: 'bounce',
      dropdownAnimation: 'fade-down',
      sectionEntrance: 'slide-up',
      glassmorphism: false,
      ambientGlowColor: 'rgba(21, 128, 61, 0.22)',
    },
    cardVisualTheme: 'minimal',
    navAnimation: 'bounce',
    dropdownAnimation: 'fade-down',
    carouselTransition: 'fade',
    arrowsShape: 'rounded-full',
    dotsStyle: 'dots',
    sectionEntrance: 'slide-up',
    hoverScale: '1.02',
    hoverBoxShadow: '0 18px 32px -10px rgba(21, 128, 61, 0.22)',
    tagVariant: 'emerald',
    tagLabels: ['100% Botanical', 'Small-Batch', 'Sustainably Sourced'],
  },
  {
    id: 'monolith-bento-arch',
    name: 'Monolith Bento Architecture (Swiss Modern)',
    shortName: 'Monolith Bento',
    badgeTag: 'Bento Spring',
    vertical: 'Modern Design, Home & D2C Flagship',
    description: 'Clean architectural porcelain palette with cobalt indigo highlights, structured Bento modular subsections, 3D tilt-rise entrances, and spring elevation cards.',
    mode: 'light',
    previewImage: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1400&q=80',
    carouselImages: [
      'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=1400&q=80',
    ],
    storyImage: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=1200&q=80',
    heroTitleTemplate: (storeName) => `${storeName} — Modular Living Objects`,
    heroSubtitleTemplate: (storeName) =>
      `Clean proportions, tactile finishes, and versatile everyday essentials designed to endure by ${storeName}.`,
    announcementTextTemplate: (storeName) =>
      `NEW BENTO COLLECTION — Save ₹500 on Orders ₹2,499+ at ${storeName} | Code: BENTO500`,
    promoCode: 'BENTO500',
    colors: {
      primary: '#4F46E5',
      secondary: '#0EA5E9',
      accent: '#EC4899',
      background: '#F8FAFC',
      surface: '#FFFFFF',
      text: '#0F172A',
      muted: '#64748B',
      border: '#CBD5E1',
      headingColor: '#020617',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: {
      fontHeading: "'Outfit', sans-serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
    },
    layout: {
      maxWidth: '1320px',
      borderRadius: '18px',
      spacingScale: 'comfortable',
      sectionPadding: '64px 24px',
      containerPadding: '24px',
      gridGap: '24px',
      buttonRadius: '12px',
      cardRadius: '18px',
      badgeRadius: '8px',
      imageRadius: '14px',
      cardShadow: '0 14px 32px -12px rgba(79, 70, 229, 0.14)',
      buttonShadow: '0 10px 20px rgba(79, 70, 229, 0.24)',
      galleryZoomEnabled: true,
      galleryZoomMode: 'hover-magnifier',
      galleryZoomRatio: '2.2x',
      galleryLayout: 'bottom-carousel',
      galleryScrollStyle: 'smooth-arrows',
    },
    anatomyDefaults: {
      header: { sticky: true, showSearch: true, showCart: true, layout: 'center' },
      footer: { layout: '4-column', showSocial: true, showNewsletter: true },
      productCard: { cardRadius: '18px', cardShadow: '0 14px 32px rgba(15,23,42,0.08)', showBadge: true, showRating: true },
      productDetail: { zoomEnabled: true, zoomMode: 'hover-magnifier', zoomRatio: '2.2x', thumbnailLayout: 'bottom-carousel' },
      button: { buttonRadius: '12px', buttonShadow: '0 10px 20px rgba(79,70,229,0.22)', fontWeight: '700' },
      badge: { badgeRadius: '8px', textTransform: 'uppercase' },
      card: { borderRadius: '18px', shadow: '0 14px 32px rgba(15,23,42,0.08)', borderColor: '#CBD5E1' },
      sectionSpacing: 'comfortable',
      containerBehavior: 'contained',
    },
    effects: {
      themeEffectPreset: 'bento-spring',
      heroEffect: 'bento-depth',
      cardHoverEffect: 'tilt',
      badgeEffect: 'glow',
      navAnimation: 'magnetic',
      dropdownAnimation: 'scale',
      sectionEntrance: 'tilt-rise',
      glassmorphism: true,
      ambientGlowColor: 'rgba(79, 70, 229, 0.24)',
    },
    cardVisualTheme: 'elevated',
    navAnimation: 'magnetic',
    dropdownAnimation: 'scale',
    carouselTransition: 'slide',
    arrowsShape: 'rounded-xl',
    dotsStyle: 'dots',
    sectionEntrance: 'tilt-rise',
    hoverScale: '1.02',
    hoverBoxShadow: '0 22px 40px -12px rgba(79, 70, 229, 0.22)',
    tagVariant: 'purple',
    tagLabels: ['Swiss Bento', 'Modular System', 'Arch Studio'],
  },
];

export function findProStudioTheme(themeId?: string): ProStudioThemeDefinition | undefined {
  if (!themeId) return undefined;
  return PRO_STUDIO_THEMES.find((t) => t.id === themeId);
}

function buildMasterAnnouncement(
  theme: ProStudioThemeDefinition,
  storeName: string,
  idPrefix: string
): ComponentNode {
  return {
    id: `${idPrefix}_announcement`,
    type: 'announcement-bar',
    name: `${theme.shortName} Announcement Ticker`,
    props: {
      message: theme.announcementTextTemplate(storeName),
      badgeText: theme.badgeTag,
      showBadge: true,
      ctaText: 'Shop Drop',
      showCta: true,
      linkUrl: '/shop',
      displayMode: 'marquee',
      scrollMode: true,
      scrollSpeed: 22,
      pauseOnHover: true,
      direction: 'left',
      separatorStyle: 'sparkle',
      closable: true,
      items: [
        {
          id: `ann_1_${theme.id}`,
          kind: 'promo',
          enabled: true,
          slot: 'center',
          icon: 'redeem',
          text: theme.announcementTextTemplate(storeName),
          promoCode: theme.promoCode,
          ctaText: 'Explore',
          linkUrl: '/shop',
        },
        {
          id: `ann_2_${theme.id}`,
          kind: 'icon',
          enabled: true,
          slot: 'left',
          icon: 'verified',
          text: 'Verified Authentic • Insured Express Dispatch',
          badgeText: theme.tagLabels[0],
        },
      ],
    },
    styles: {
      backgroundColor: theme.colors.primary,
      color: theme.mode === 'dark' ? '#090D16' : '#FFFFFF',
      fontSize: '13px',
      fontWeight: '700',
      padding: '8px 16px',
    },
    animation: 'fade-in',
    visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    children: [],
  };
}

function buildMasterHeader(
  theme: ProStudioThemeDefinition,
  storeName: string,
  logoUrl: string,
  idPrefix: string
): ComponentNode {
  const isLight = theme.mode === 'light';
  return {
    id: `${idPrefix}_header`,
    type: 'header',
    name: `${theme.shortName} Navigation Header`,
    props: {
      logoText: storeName,
      logoUrl,
      sticky: true,
      showSearch: true,
      showUserAccount: true,
      showWishlist: true,
      showCart: true,
      navAnimation: theme.navAnimation,
      menuLinksEdited: true,
      menuLinks: [
        { label: 'Home', href: '/' },
        { label: 'Shop', href: '/shop' },
        { label: 'Story', href: '/about' },
        { label: 'FAQ', href: '/faq' },
        { label: 'Contact', href: '/contact' },
      ],
    },
    styles: {
      backgroundColor: theme.effects.glassmorphism
        ? isLight
          ? 'rgba(255, 255, 255, 0.85)'
          : 'rgba(10, 15, 28, 0.84)'
        : theme.colors.surface,
      color: theme.colors.text,
      borderWidth: '1px',
      borderColor: theme.colors.border,
      borderStyle: 'solid',
      padding: '14px 24px',
      dropdownAnimation: theme.dropdownAnimation,
      dropdownBgColor: theme.colors.surface,
      dropdownTextColor: theme.colors.text,
      drawerBgColor: theme.colors.surface,
      drawerTextColor: theme.colors.text,
    },
    visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    children: [],
  };
}

function buildMasterFooter(
  theme: ProStudioThemeDefinition,
  storeName: string,
  logoUrl: string,
  contactEmail: string,
  contactPhone: string,
  idPrefix: string
): ComponentNode {
  return {
    id: `${idPrefix}_footer`,
    type: 'footer',
    name: `${theme.shortName} Storefront Footer`,
    props: {
      brandName: storeName,
      logoUrl,
      col1Heading: storeName,
      contactEmail,
      contactPhone,
      showSocialLinks: true,
      showLegalLinks: true,
      showNewsletter: true,
      copyrightText: `© ${new Date().getFullYear()} ${storeName}. Powered by ${theme.shortName} Theme.`,
    },
    styles: {
      backgroundColor: theme.mode === 'dark' ? '#070A12' : theme.colors.surface,
      color: theme.colors.text,
      headingColor: theme.colors.headingColor || theme.colors.text,
      footerLinkColor: theme.colors.muted,
      borderWidth: '1px',
      borderColor: theme.colors.border,
      borderStyle: 'solid',
      padding: '56px 24px',
    },
    animation: theme.sectionEntrance,
    visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    children: [],
  };
}

function buildBentoSubsectionsAndBadges(
  theme: ProStudioThemeDefinition,
  storeName: string
): ComponentNode {
  return {
    id: 'sec_home_subsections_showcase',
    type: 'section-container',
    name: 'Curated Highlights, Subsections & Tags',
    props: {
      title: `Signature Highlights — ${storeName}`,
      subtitle: 'Modular editorial pillars paired with verified provenance badges and interactive tags.',
      headingTag: 'h2',
      sectionAlign: 'center',
      maxWidth: theme.layout.maxWidth || '1280px',
    },
    styles: {
      backgroundColor: theme.colors.background,
      padding: theme.layout.sectionPadding || '64px 24px',
      headingColor: theme.colors.headingColor,
      color: theme.colors.text,
    },
    animation: theme.sectionEntrance,
    visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    children: [
      {
        id: 'grid_home_subsections',
        type: 'grid-container',
        name: '3-Column Highlights Subsection Grid',
        props: {
          title: '',
          columns: 3,
          gap: theme.layout.gridGap || '24px',
        },
        styles: {
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: theme.layout.gridGap || '24px',
          marginTop: '12px',
        },
        visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
        children: [0, 1, 2].map((idx) => {
          const icons = ['workspace_premium', 'local_shipping', 'favorite'];
          const titles = [
            theme.tagLabels[idx] || 'Curated Quality',
            'Insured Express Dispatch',
            'Save Favorites to Wishlist',
          ];
          const descriptions = [
            `Every piece in ${storeName} carries quality verification and artisan-level finishing.`,
            `Tracked courier fulfillment with tamper-evident packaging across serviceable PIN codes.`,
            `Shortlist creations into your personal Wishlist or share collections across devices.`,
          ];
          const btnLabels = ['Explore Shop', 'Track Policy', 'Open Wishlist'];
          const btnLinks = ['/shop', '/faq', '/wishlist'];
          return {
            id: `subcol_highlight_${idx + 1}`,
            type: 'column-container',
            name: `Subsection Pillar ${idx + 1}: ${titles[idx]}`,
            props: {
              title: '',
              direction: 'column',
              gap: '12px',
            },
            styles: {
              backgroundColor: theme.colors.surface,
              cardBgColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderWidth: '1px',
              borderStyle: 'solid',
              borderRadius: theme.layout.cardRadius || '16px',
              boxShadow: theme.layout.cardShadow,
              padding: '24px',
              hoverScale: theme.hoverScale,
              hoverBoxShadow: theme.hoverBoxShadow,
            },
            animation: idx === 1 ? 'float' : theme.sectionEntrance,
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
            children: [
              {
                id: `badge_highlight_${idx + 1}`,
                type: 'badge',
                name: `Tag Badge: ${theme.tagLabels[idx]}`,
                props: {
                  badgeType: 'custom',
                  text: theme.tagLabels[idx],
                  icon: icons[idx],
                  variant: theme.tagVariant,
                  autoWorking: false,
                },
                styles: {
                  borderRadius: theme.layout.badgeRadius || '9999px',
                  badgeBgColor:
                    theme.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)',
                  badgeColor: theme.colors.primary,
                  badgeBorderColor: theme.colors.primary,
                },
                animation: theme.effects.badgeEffect === 'pulse' ? 'pulse' : 'none',
                visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
                children: [],
              },
              {
                id: `iconbox_highlight_${idx + 1}`,
                type: 'icon-box',
                name: titles[idx],
                props: {
                  title: titles[idx],
                  description: descriptions[idx],
                  icon: icons[idx],
                },
                styles: {
                  iconColor: theme.colors.primary,
                  headingColor: theme.colors.headingColor || theme.colors.text,
                  textColor: theme.colors.muted,
                  color: theme.colors.text,
                },
                visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
                children: [],
              },
              {
                id: `btn_highlight_${idx + 1}`,
                type: 'button',
                name: `Subsection CTA: ${btnLabels[idx]}`,
                props: {
                  label: btnLabels[idx],
                  href: btnLinks[idx],
                  variant: idx === 0 ? 'primary' : 'outline',
                  size: 'sm',
                },
                styles: {
                  borderRadius: theme.layout.buttonRadius || '8px',
                  btnBgColor: idx === 0 ? theme.colors.primary : 'transparent',
                  btnTextColor:
                    idx === 0
                      ? theme.mode === 'dark'
                        ? '#090D16'
                        : '#FFFFFF'
                      : theme.colors.primary,
                },
                visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
                children: [],
              },
            ],
          };
        }),
      },
    ],
  };
}

/**
 * Generates a full multi-page StoreBlueprint styled cleanly with one of the 5 Pro Studio Themes,
 * preserving tenant identity (store metadata, logo, slug, contact) without brand leakage.
 */
export function applyStudioThemeToBlueprint(
  currentBlueprint: StoreBlueprint,
  themeId: string,
  mode: 'full' | 'style' = 'full'
): StoreBlueprint {
  const studioTheme = findProStudioTheme(themeId);
  if (!studioTheme) return currentBlueprint;

  const storeSlug = normalizeTenantStoreId(
    currentBlueprint.store?.slug || currentBlueprint.store?.id,
    'artisancrafts'
  );
  const isArtisan = isLegacyArtisanStore(storeSlug);
  const storeName =
    String(currentBlueprint.store?.name || '').trim() || formatStoreSlugAsName(storeSlug);
  const rawLogo = currentBlueprint.store?.logoUrl || '';
  const logoUrl = !isSampleArtisanLogoPlaceholder(rawLogo, storeSlug) ? rawLogo : '';
  const contactEmail =
    currentBlueprint.store?.contactEmail || `concierge@${storeSlug || 'store'}.in`;
  const contactPhone = currentBlueprint.store?.contactPhone || '+91 80000 12345';

  const nextTheme: Theme = {
    ...currentBlueprint.theme,
    preset: studioTheme.id,
    mode: studioTheme.mode,
    colors: {
      ...(currentBlueprint.theme?.colors || {}),
      ...studioTheme.colors,
    },
    typography: {
      ...(currentBlueprint.theme?.typography || {}),
      ...studioTheme.typography,
      fontSizeBase: currentBlueprint.theme?.typography?.fontSizeBase || '16px',
      fontScale: currentBlueprint.theme?.typography?.fontScale || '1.25',
      lineHeightBase: currentBlueprint.theme?.typography?.lineHeightBase || '1.6',
    },
    layout: {
      ...(currentBlueprint.theme?.layout || {}),
      ...studioTheme.layout,
    },
    anatomyDefaults: {
      ...(currentBlueprint.theme?.anatomyDefaults || {}),
      ...studioTheme.anatomyDefaults,
    },
    effects: {
      ...studioTheme.effects,
    },
  };

  if (mode === 'style') {
    const adaptNodeForStudioTheme = (nodes: ComponentNode[]): ComponentNode[] =>
      nodes.map((node) => {
        const modeAdapted = adaptNodeStylesForMode(
          node.styles as any,
          node.type,
          studioTheme.mode,
          nextTheme.colors as any
        );
        const nextStyles: Record<string, any> = { ...(modeAdapted || node.styles || {}) };
        const nextProps: Record<string, any> = { ...(node.props || {}) };

        if (node.type === 'header') {
          nextProps.navAnimation = studioTheme.navAnimation;
          nextStyles.dropdownAnimation = studioTheme.dropdownAnimation;
        }
        if (node.type === 'product-grid' || node.type === 'product-card' || node.type === 'collection-list') {
          nextProps.cardStyle = studioTheme.cardVisualTheme;
          nextStyles.cardRadius = studioTheme.layout.cardRadius;
          nextStyles.cardShadow = studioTheme.layout.cardShadow;
          nextStyles.hoverScale = studioTheme.hoverScale;
          nextStyles.hoverBoxShadow = studioTheme.hoverBoxShadow;
        }
        if (node.type === 'carousel') {
          nextProps.transitionEffect = studioTheme.carouselTransition;
          nextProps.arrowsShape = studioTheme.arrowsShape;
          nextProps.dotsStyle = studioTheme.dotsStyle;
        }
        if (node.type === 'announcement-bar') {
          nextStyles.backgroundColor = studioTheme.colors.primary;
          nextStyles.color = studioTheme.mode === 'dark' ? '#090D16' : '#FFFFFF';
        }
        if (node.type === 'button') {
          nextStyles.borderRadius = studioTheme.layout.buttonRadius;
        }

        return {
          ...node,
          props: nextProps,
          styles: nextStyles,
          ...(Array.isArray(node.children) && node.children.length > 0
            ? { children: adaptNodeForStudioTheme(node.children) }
            : {}),
          ...(Array.isArray(node.subsections) && node.subsections.length > 0
            ? { subsections: adaptNodeForStudioTheme(node.subsections) }
            : {}),
        };
      });

    return {
      ...currentBlueprint,
      theme: nextTheme,
      pages: currentBlueprint.pages.map((p) => ({
        ...p,
        backgroundColor: '',
        sections: adaptNodeForStudioTheme(p.sections || []),
      })),
    };
  }

  // 'full' mode — Assemble complete 12-page connected storefront tailored to this theme
  const announcement = (prefix: string) => buildMasterAnnouncement(studioTheme, storeName, prefix);
  const header = (prefix: string) => buildMasterHeader(studioTheme, storeName, logoUrl, prefix);
  const footer = (prefix: string) =>
    buildMasterFooter(studioTheme, storeName, logoUrl, contactEmail, contactPhone, prefix);

  const heroSection: ComponentNode = {
    id: 'sec_home_hero',
    type: 'hero',
    name: `${studioTheme.shortName} Hero Showcase`,
    props: {
      headline: studioTheme.heroTitleTemplate(storeName),
      subheadline: studioTheme.heroSubtitleTemplate(storeName),
      badgeText: studioTheme.tagLabels[0],
      primaryCtaText: 'Explore Collection',
      primaryCtaUrl: '/shop',
      secondaryCtaText: 'View Wishlist',
      secondaryCtaUrl: '/wishlist',
      imageUrl: studioTheme.previewImage,
      backgroundUrl: studioTheme.previewImage,
      enableScrollReveal: true,
      bannerSizeMode: 'cover',
      overlayOpacity: studioTheme.mode === 'dark' ? 58 : 48,
      textBackdrop: 'shadow',
      alignment: 'center',
    },
    styles: {
      padding: '88px 24px',
      borderRadius: studioTheme.layout.cardRadius || '16px',
      color: '#FFFFFF',
      headingColor: '#FFFFFF',
    },
    animation: studioTheme.sectionEntrance,
    visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    children: [],
  };

  const carouselSection: ComponentNode = {
    id: 'sec_home_slider',
    type: 'carousel',
    name: `${studioTheme.shortName} Featured Lookbook Slider`,
    props: {
      autoPlay: true,
      autoPlayInterval: 4500,
      showArrows: true,
      showDots: true,
      aspectRatio: '16:9',
      transitionEffect: studioTheme.carouselTransition,
      arrowsShape: studioTheme.arrowsShape,
      dotsStyle: studioTheme.dotsStyle,
      slides: studioTheme.carouselImages.map((imgUrl, idx) => ({
        id: `slide_${studioTheme.id}_${idx + 1}`,
        title: `${storeName} — ${studioTheme.tagLabels[idx] || 'Signature Drop'}`,
        subtitle:
          idx === 0
            ? studioTheme.description
            : idx === 1
              ? `Handpicked seasonal arrivals curated in our ${studioTheme.shortName} studio.`
              : 'Save your favorites directly to Wishlist or unlock instant express checkout.',
        imageUrl: imgUrl,
        mediaType: 'image',
        ctaText: idx === 2 ? 'Open Wishlist' : 'Shop Now',
        ctaLink: idx === 2 ? '/wishlist' : '/shop',
      })),
    },
    styles: {
      backgroundColor: studioTheme.colors.surface,
      padding: '48px 24px',
      borderRadius: studioTheme.layout.cardRadius || '16px',
    },
    animation: studioTheme.sectionEntrance,
    visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    children: [],
  };

  const collectionsSection: ComponentNode = {
    id: 'sec_home_collections',
    type: 'collection-list',
    name: 'Curated Collection Cards',
    props: {
      title: 'Explore Curated Collections',
      subtitle: `Browse signature categories designed by ${storeName}`,
      layout: 'cards-overlay',
      cardStyle: studioTheme.cardVisualTheme,
      columnsDesktop: 3,
      showCountBadge: true,
      showDescription: true,
      useLiveCollections: true,
      collections: isArtisan
        ? undefined
        : [
            {
              title: 'Signature Releases',
              subtitle: `Core releases crafted by ${storeName}`,
              badge: studioTheme.tagLabels[0],
              imageUrl: studioTheme.carouselImages[0],
              link: '/shop',
              count: 12,
            },
            {
              title: 'Collector Editions',
              subtitle: 'Small-batch seasonal highlights',
              badge: studioTheme.tagLabels[1],
              imageUrl: studioTheme.carouselImages[1],
              link: '/shop',
              count: 8,
            },
            {
              title: 'Curated Studio Picks',
              subtitle: 'Verified quality & express shipping',
              badge: studioTheme.tagLabels[2],
              imageUrl: studioTheme.carouselImages[2],
              link: '/shop',
              count: 10,
            },
          ],
    },
    styles: {
      backgroundColor: studioTheme.colors.background,
      padding: '56px 24px',
      cardBgColor: studioTheme.colors.surface,
      cardBorderColor: studioTheme.colors.border,
      cardRadius: studioTheme.layout.cardRadius,
      cardShadow: studioTheme.layout.cardShadow,
      hoverScale: studioTheme.hoverScale,
      hoverBoxShadow: studioTheme.hoverBoxShadow,
    },
    dataBinding: { source: 'collections', limit: 6 },
    animation: studioTheme.sectionEntrance,
    visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    children: [],
  };

  const productGridSection = (id: string, title: string): ComponentNode => ({
    id,
    type: 'product-grid',
    name: title,
    props: {
      title,
      subtitle: `Live inventory synchronized in real time with ${storeName}`,
      cardStyle: studioTheme.cardVisualTheme,
      columnsDesktop: 4,
      columnsMobile: 1,
      limit: 8,
      showBadge: true,
      showRating: true,
      showWishlistButton: true,
    },
    styles: {
      backgroundColor: studioTheme.colors.background,
      padding: '56px 24px',
      gap: studioTheme.layout.gridGap || '24px',
      cardBgColor: studioTheme.colors.surface,
      cardBorderColor: studioTheme.colors.border,
      cardColor: studioTheme.colors.text,
      cardRadius: studioTheme.layout.cardRadius,
      cardShadow: studioTheme.layout.cardShadow,
      hoverScale: studioTheme.hoverScale,
      hoverBoxShadow: studioTheme.hoverBoxShadow,
    },
    dataBinding: { source: 'products', limit: 8, sort: 'featured' },
    animation: themeId === 'cyber-kinetic-neon' ? 'zoom-in' : studioTheme.sectionEntrance,
    visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    children: [],
  });

  const testimonialsSection: ComponentNode = {
    id: 'sec_home_testimonials',
    type: 'testimonials',
    name: 'Verified Customer Testimonials',
    props: {
      title: 'Collector & Buyer Reviews',
      subtitle: `Verified experiences from shoppers at ${storeName}`,
      layout: 'grid',
      showRatings: true,
      showVerifiedBadge: true,
    },
    styles: {
      backgroundColor: studioTheme.colors.surface,
      padding: '64px 24px',
      cardBgColor: studioTheme.colors.background,
      cardBorderColor: studioTheme.colors.border,
      cardRadius: studioTheme.layout.cardRadius,
      cardShadow: studioTheme.layout.cardShadow,
      hoverScale: studioTheme.hoverScale,
    },
    dataBinding: { source: 'reviews', limit: 3 },
    animation: studioTheme.sectionEntrance,
    visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    children: [],
  };

  const storySection: ComponentNode = {
    id: 'sec_home_story',
    type: 'image-with-text',
    name: 'Brand Philosophy & Craft Showcase',
    props: {
      title: `Designed Around Detail — ${storeName}`,
      content: `Every release from ${storeName} balances enduring materials, tactile craftsmanship, and transparent customer support.`,
      badgeText: studioTheme.tagLabels[1],
      ctaText: 'Read Our Story',
      ctaLink: '/about',
      imageUrl: studioTheme.storyImage,
      imagePosition: 'left',
    },
    styles: {
      backgroundColor: studioTheme.colors.background,
      padding: '64px 24px',
      cardRadius: studioTheme.layout.cardRadius,
    },
    animation: studioTheme.sectionEntrance,
    visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    children: [],
  };

  const newsletterSection: ComponentNode = {
    id: 'sec_home_newsletter',
    type: 'newsletter',
    name: 'VIP Insider Newsletter',
    props: {
      title: `Join the ${storeName} Collector List`,
      subtitle: `Receive early access to seasonal launches, promo code ${studioTheme.promoCode}, and restock notifications.`,
      placeholder: 'Enter your email address...',
      buttonText: 'Subscribe',
    },
    styles: {
      backgroundColor: studioTheme.colors.surface,
      padding: '56px 24px',
      borderRadius: studioTheme.layout.cardRadius,
    },
    animation: 'fade-in',
    visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
    children: [],
  };

  const pages: PageModel[] = [
    {
      id: 'page_home',
      name: 'Home',
      path: '/',
      title: `${storeName} | ${studioTheme.shortName}`,
      layout: 'default',
      seo: {
        title: `${storeName} — ${studioTheme.shortName} Storefront`,
        description: studioTheme.heroSubtitleTemplate(storeName),
      },
      sections: [
        announcement('sec_home'),
        header('sec_home'),
        heroSection,
        carouselSection,
        buildBentoSubsectionsAndBadges(studioTheme, storeName),
        collectionsSection,
        productGridSection('sec_home_grid', 'Featured Masterpieces & Releases'),
        storySection,
        testimonialsSection,
        newsletterSection,
        footer('sec_home'),
      ],
    },
    {
      id: 'page_shop',
      name: 'Shop',
      path: '/shop',
      title: `Shop Catalog | ${storeName}`,
      layout: 'default',
      seo: { title: `Shop All Products | ${storeName}`, description: `Browse full catalog at ${storeName}.` },
      sections: [
        announcement('sec_shop'),
        header('sec_shop'),
        collectionsSection,
        productGridSection('sec_shop_grid', `All Releases by ${storeName}`),
        carouselSection,
        footer('sec_shop'),
      ],
    },
    {
      id: 'page_wishlist',
      name: 'Wishlist',
      path: '/wishlist',
      title: `Saved Wishlist | ${storeName}`,
      layout: 'default',
      seo: { title: `Saved Wishlist | ${storeName}`, description: `Your saved favorites at ${storeName}.` },
      sections: [
        announcement('sec_wishlist'),
        header('sec_wishlist'),
        {
          id: 'sec_wishlist_portal',
          type: 'user-account',
          name: 'Saved Wishlist Portal',
          props: {
            title: 'Your Saved Wishlist',
            initialTab: 'wishlist',
            showWallet: true,
            showAddresses: true,
            showOrders: true,
          },
          styles: { padding: '40px 16px' },
          animation: studioTheme.sectionEntrance,
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        productGridSection('sec_wishlist_recs', 'Recommended Creations For You'),
        footer('sec_wishlist'),
      ],
    },
    {
      id: 'page_product',
      name: 'Product Detail',
      path: '/product/:id',
      title: `Product Specifications | ${storeName}`,
      layout: 'default',
      seo: { title: `Product Detail | ${storeName}`, description: `Specifications and gallery at ${storeName}.` },
      sections: [
        announcement('sec_product'),
        header('sec_product'),
        {
          id: 'sec_product_detail',
          type: 'product-detail',
          name: 'Interactive Product Gallery & Specs',
          props: {
            zoomEnabled: studioTheme.layout.galleryZoomEnabled ?? true,
            zoomMode: studioTheme.layout.galleryZoomMode || 'hover-magnifier',
            zoomRatio: studioTheme.layout.galleryZoomRatio || '2.2x',
            thumbnailLayout: studioTheme.layout.galleryLayout || 'bottom-carousel',
          },
          styles: { padding: '32px 16px' },
          dataBinding: { source: 'products' },
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        {
          id: 'sec_product_faq',
          type: 'faq',
          name: 'Shipping & Warranty FAQ',
          props: { title: 'Dispatch & Protection FAQ' },
          styles: { padding: '48px 24px' },
          dataBinding: { source: 'faqs' },
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        footer('sec_product'),
      ],
    },
    {
      id: 'page_cart',
      name: 'Cart',
      path: '/cart',
      title: `Shopping Bag | ${storeName}`,
      layout: 'default',
      seo: { title: `Cart | ${storeName}`, description: `Review your shopping bag at ${storeName}.` },
      sections: [
        announcement('sec_cart'),
        header('sec_cart'),
        {
          id: 'sec_cart_summary',
          type: 'cart-summary',
          name: 'Shopping Bag Summary',
          props: { title: 'Your Shopping Bag' },
          styles: { padding: '40px 16px' },
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        {
          id: 'sec_cart_policy',
          type: 'policy-block',
          name: 'Insured Transit & Return Policy',
          props: { policyType: 'shipping' },
          styles: { padding: '32px 24px' },
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        footer('sec_cart'),
      ],
    },
    {
      id: 'page_checkout',
      name: 'Checkout',
      path: '/checkout',
      title: `Secure Checkout | ${storeName}`,
      layout: 'default',
      seo: { title: `Checkout | ${storeName}`, description: `Complete your order safely at ${storeName}.` },
      sections: [
        announcement('sec_checkout'),
        header('sec_checkout'),
        {
          id: 'sec_checkout_summary',
          type: 'checkout-summary',
          name: 'Express Checkout Portal',
          props: { title: 'Secure Order Checkout' },
          styles: { padding: '40px 16px' },
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        {
          id: 'sec_checkout_policy',
          type: 'policy-block',
          name: 'Buyer Protection & Privacy',
          props: { policyType: 'privacy' },
          styles: { padding: '32px 24px' },
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        footer('sec_checkout'),
      ],
    },
    {
      id: 'page_account',
      name: 'My Account',
      path: '/account',
      title: `Customer Account | ${storeName}`,
      layout: 'default',
      seo: { title: `My Account | ${storeName}`, description: `Orders, wallet, wishlist & addresses at ${storeName}.` },
      sections: [
        announcement('sec_account'),
        header('sec_account'),
        {
          id: 'sec_account_portal',
          type: 'user-account',
          name: 'Customer Account Dashboard',
          props: {
            title: 'My Customer Account',
            allowAvatarUpload: true,
            showWallet: true,
            showAddresses: true,
            showOrders: true,
          },
          styles: { padding: '32px 16px' },
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        footer('sec_account'),
      ],
    },
    {
      id: 'page_login',
      name: 'Sign In',
      path: '/login',
      title: `Sign In | ${storeName}`,
      layout: 'default',
      seo: { title: `Sign In | ${storeName}`, description: `Customer sign in portal at ${storeName}.` },
      sections: [
        announcement('sec_login'),
        header('sec_login'),
        {
          id: 'sec_login_portal',
          type: 'user-account',
          name: 'Customer Sign In Experience',
          props: {
            title: `Sign In to ${storeName}`,
            initialAuthMode: 'signin',
          },
          styles: { padding: '48px 16px' },
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        footer('sec_login'),
      ],
    },
    {
      id: 'page_register',
      name: 'Register',
      path: '/register',
      title: `Create Account | ${storeName}`,
      layout: 'default',
      seo: { title: `Create Account | ${storeName}`, description: `Join ${storeName}.` },
      sections: [
        announcement('sec_register'),
        header('sec_register'),
        {
          id: 'sec_register_portal',
          type: 'user-account',
          name: 'Customer Registration Experience',
          props: {
            title: `Create Your ${storeName} Account`,
            initialAuthMode: 'register',
          },
          styles: { padding: '48px 16px' },
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        footer('sec_register'),
      ],
    },
    {
      id: 'page_about',
      name: 'About',
      path: '/about',
      title: `Our Story | ${storeName}`,
      layout: 'default',
      seo: { title: `Story | ${storeName}`, description: `Craft heritage and mission of ${storeName}.` },
      sections: [
        announcement('sec_about'),
        header('sec_about'),
        heroSection,
        buildBentoSubsectionsAndBadges(studioTheme, storeName),
        storySection,
        testimonialsSection,
        footer('sec_about'),
      ],
    },
    {
      id: 'page_faq',
      name: 'FAQ',
      path: '/faq',
      title: `FAQ & Concierge | ${storeName}`,
      layout: 'default',
      seo: { title: `FAQ | ${storeName}`, description: `Answers to frequent questions at ${storeName}.` },
      sections: [
        announcement('sec_faq'),
        header('sec_faq'),
        {
          id: 'sec_faq_accordion',
          type: 'faq',
          name: 'Interactive FAQ Center',
          props: { title: 'Frequently Asked Questions' },
          styles: { padding: '56px 24px' },
          dataBinding: { source: 'faqs' },
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        footer('sec_faq'),
      ],
    },
    {
      id: 'page_contact',
      name: 'Contact',
      path: '/contact',
      title: `Contact Us | ${storeName}`,
      layout: 'default',
      seo: { title: `Contact | ${storeName}`, description: `Get in touch with ${storeName}.` },
      sections: [
        announcement('sec_contact'),
        header('sec_contact'),
        {
          id: 'sec_contact_form',
          type: 'contact-form',
          name: 'Customer Concierge Form',
          props: {
            title: `Reach ${storeName} Concierge`,
            subtitle: 'Live response from our dedicated support studio.',
          },
          styles: { padding: '56px 24px' },
          visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          children: [],
        },
        footer('sec_contact'),
      ],
    },
  ];

  return {
    ...currentBlueprint,
    theme: nextTheme,
    pages,
  };
}
