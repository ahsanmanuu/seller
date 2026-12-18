/**
 * Shared Theme Mode Palettes, Stock Color Migration & Surface Contrast Helpers.
 * Single source of truth used across Builder UI, Store State, Schema/Registration,
 * Onboarding, Component Renderers, and Static Storefront Generation.
 */

export interface PresetPaletteDefinition {
  id: string;
  name: string;
  mode: 'light' | 'dark';
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    text: string;
    muted: string;
    border: string;
    headingColor: string;
    success: string;
    warning: string;
    danger: string;
  };
  typography: {
    fontHeading: string;
    fontBody: string;
  };
}

export const THEME_PRESETS_CATALOG: PresetPaletteDefinition[] = [
  {
    id: 'sovereign-obsidian-gold',
    name: 'SellerHub Obsidian & Gold (Luxe Glass)',
    mode: 'dark',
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
    typography: { fontHeading: "'Cinzel', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'ivory-editorial-atelier',
    name: 'Ivory Editorial Atelier (Warm Magazine)',
    mode: 'light',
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
    typography: { fontHeading: "'Cormorant Garamond', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'cyber-kinetic-neon',
    name: 'Cyber Kinetic Studio (OLED Neon Dark)',
    mode: 'dark',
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
    typography: { fontHeading: "'Outfit', sans-serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'botanical-vedic-sage',
    name: 'Botanical Vedic Sage (Organic Light)',
    mode: 'light',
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
    typography: { fontHeading: "'Playfair Display', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'monolith-bento-arch',
    name: 'Monolith Bento Architecture (Swiss Modern)',
    mode: 'light',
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
    typography: { fontHeading: "'Outfit', sans-serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'royal-ivory-light',
    name: 'Jaipur Ivory Elegance (Warm Light / Cream & Gold)',
    mode: 'light',
    colors: {
      primary: '#059669',
      secondary: '#D97706',
      accent: '#7C3AED',
      background: '#FAF7F2',
      surface: '#FFFFFF',
      text: '#0F172A',
      muted: '#64748B',
      border: '#E2E8F0',
      headingColor: '#0F172A',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Cinzel', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'studio-pure-light',
    name: 'Artisan Studio Pure Light (Clean White & Emerald)',
    mode: 'light',
    colors: {
      primary: '#10B981',
      secondary: '#B45309',
      accent: '#6366F1',
      background: '#FFFFFF',
      surface: '#F8FAFC',
      text: '#090D16',
      muted: '#475569',
      border: '#CBD5E1',
      headingColor: '#090D16',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Outfit', sans-serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'kashi-parchment-light',
    name: 'Silk Heritage Parchment Light (Terracotta & Gold)',
    mode: 'light',
    colors: {
      primary: '#C2410C',
      secondary: '#D97706',
      accent: '#7C3AED',
      background: '#FDFBF7',
      surface: '#FFFFFF',
      text: '#1C1917',
      muted: '#78716C',
      border: '#E7E5E4',
      headingColor: '#1C1917',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Cormorant Garamond', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'royal-jaipur',
    name: 'Royal Jaipur Luxe (Emerald Gold)',
    mode: 'dark',
    colors: {
      primary: '#10B981',
      secondary: '#F59E0B',
      accent: '#8B5CF6',
      background: '#090D16',
      surface: '#0F172A',
      text: '#F8FAFC',
      muted: '#94A3B8',
      border: '#1E293B',
      headingColor: '#FFFFFF',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Cinzel', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'apex-kinetic',
    name: 'Apex Kinetic (Carbon Dark & Neon)',
    mode: 'dark',
    colors: {
      primary: '#06B6D4',
      secondary: '#3B82F6',
      accent: '#F43F5E',
      background: '#0B0F19',
      surface: '#111827',
      text: '#F9FAFB',
      muted: '#9CA3AF',
      border: '#1F2937',
      headingColor: '#FFFFFF',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Outfit', sans-serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'lumina-spatial',
    name: 'Lumina Spatial (Cyberpunk Audiophile)',
    mode: 'dark',
    colors: {
      primary: '#8B5CF6',
      secondary: '#EC4899',
      accent: '#06B6D4',
      background: '#0D0B18',
      surface: '#171328',
      text: '#FAF5FF',
      muted: '#A855F7',
      border: '#2E1065',
      headingColor: '#FFFFFF',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Plus Jakarta Sans', sans-serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'botanica-organics',
    name: 'Botanica Organics (Vedic Herbal)',
    mode: 'dark',
    colors: {
      primary: '#059669',
      secondary: '#D97706',
      accent: '#10B981',
      background: '#0C130E',
      surface: '#132117',
      text: '#F0FDF4',
      muted: '#6EE7B7',
      border: '#064E3B',
      headingColor: '#F0FDF4',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Playfair Display', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'kashi-silks',
    name: 'Kashi Banarasi (Purple Gold)',
    mode: 'dark',
    colors: {
      primary: '#7C3AED',
      secondary: '#F59E0B',
      accent: '#EC4899',
      background: '#120A1E',
      surface: '#1E1133',
      text: '#FAF5FF',
      muted: '#C4B5FD',
      border: '#4C1D95',
      headingColor: '#FAF5FF',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Cormorant Garamond', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'chola-spices',
    name: 'Chola Spices (Turmeric Amber)',
    mode: 'dark',
    colors: {
      primary: '#D97706',
      secondary: '#DC2626',
      accent: '#F59E0B',
      background: '#160E08',
      surface: '#24170E',
      text: '#FFFBEB',
      muted: '#FDE68A',
      border: '#78350F',
      headingColor: '#FFFBEB',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Cinzel', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  // --- 20 Extended Curated Themes (Gallery + Builder Connected) ---
  {
    id: 'horology-chronograph-dark',
    name: 'Vacheron Chronos Lab (Horology Dark)',
    mode: 'dark',
    colors: {
      primary: '#EAB308',
      secondary: '#38BDF8',
      accent: '#F59E0B',
      background: '#090B10',
      surface: '#121620',
      text: '#F8FAFC',
      muted: '#94A3B8',
      border: '#1E293B',
      headingColor: '#FEFCE8',
      success: '#10B981',
      warning: '#EAB308',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Cinzel', serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'terracotta-clay-craft',
    name: 'Terracotta Kiln Studio (Earth Light)',
    mode: 'light',
    colors: {
      primary: '#C2410C',
      secondary: '#1E40AF',
      accent: '#D97706',
      background: '#FBF6F0',
      surface: '#FFFFFF',
      text: '#291D16',
      muted: '#7C6558',
      border: '#E7D8CA',
      headingColor: '#1C140F',
      success: '#15803D',
      warning: '#D97706',
      danger: '#DC2626',
    },
    typography: { fontHeading: "'Playfair Display', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'aurora-skincare-dew',
    name: 'Aurora Peptide Dew (Clinical Light)',
    mode: 'light',
    colors: {
      primary: '#0284C7',
      secondary: '#E11D48',
      accent: '#38BDF8',
      background: '#F5FAFF',
      surface: '#FFFFFF',
      text: '#0F172A',
      muted: '#64748B',
      border: '#DBEAFE',
      headingColor: '#0C4A6E',
      success: '#059669',
      warning: '#F59E0B',
      danger: '#E11D48',
    },
    typography: { fontHeading: "'Outfit', sans-serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'midnight-esports-rgb',
    name: 'Midnight Valkyrie RGB (Gaming Dark)',
    mode: 'dark',
    colors: {
      primary: '#EC4899',
      secondary: '#22D3EE',
      accent: '#A855F7',
      background: '#05050A',
      surface: '#11111B',
      text: '#F8FAFC',
      muted: '#A1A1AA',
      border: '#27273A',
      headingColor: '#FFFFFF',
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#F43F5E',
    },
    typography: { fontHeading: "'Outfit', sans-serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'nordic-oak-living',
    name: 'Nordic Oak & Teak (Architectural Light)',
    mode: 'light',
    colors: {
      primary: '#1B4332',
      secondary: '#B45309',
      accent: '#2D6A4F',
      background: '#F9F8F6',
      surface: '#FFFFFF',
      text: '#1F2421',
      muted: '#6B705C',
      border: '#E5E0D8',
      headingColor: '#14241B',
      success: '#2D6A4F',
      warning: '#B45309',
      danger: '#DC2626',
    },
    typography: { fontHeading: "'Cormorant Garamond', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'malabar-matcha-ritual',
    name: 'Malabar Matcha Ritual (Botanical Light)',
    mode: 'light',
    colors: {
      primary: '#3F6212',
      secondary: '#A16207',
      accent: '#65A30D',
      background: '#F6F9F3',
      surface: '#FFFFFF',
      text: '#1A2E05',
      muted: '#576B3E',
      border: '#D9E5C9',
      headingColor: '#142404',
      success: '#4D7C0F',
      warning: '#CA8A04',
      danger: '#DC2626',
    },
    typography: { fontHeading: "'Playfair Display', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'deccan-diamond-vault',
    name: 'Deccan Solitaire Vault (Platinum Dark)',
    mode: 'dark',
    colors: {
      primary: '#E5E7EB',
      secondary: '#6366F1',
      accent: '#A5B4FC',
      background: '#0A090F',
      surface: '#14121D',
      text: '#F9FAFB',
      muted: '#9CA3AF',
      border: '#2A263D',
      headingColor: '#FFFFFF',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Cinzel', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'bombay-noir-menswear',
    name: 'Bombay Tailored Noir (Sartorial Dark)',
    mode: 'dark',
    colors: {
      primary: '#D97706',
      secondary: '#E7E5E4',
      accent: '#F59E0B',
      background: '#0C0A09',
      surface: '#1C1917',
      text: '#F5F5F4',
      muted: '#A8A29E',
      border: '#292524',
      headingColor: '#FAFAF9',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Cormorant Garamond', serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'coastal-coral-active',
    name: 'Coastal Coral Trail (Outdoor Light)',
    mode: 'light',
    colors: {
      primary: '#0D9488',
      secondary: '#F97316',
      accent: '#0EA5E9',
      background: '#F4FAFB',
      surface: '#FFFFFF',
      text: '#0F172A',
      muted: '#475569',
      border: '#CCFBF1',
      headingColor: '#134E4A',
      success: '#0D9488',
      warning: '#F97316',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Outfit', sans-serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'ayush-saffron-elixir',
    name: 'Ayush Saffron Elixir (Royal Dark)',
    mode: 'dark',
    colors: {
      primary: '#F59E0B',
      secondary: '#DC2626',
      accent: '#FBBF24',
      background: '#110B09',
      surface: '#1F1410',
      text: '#FFFBEB',
      muted: '#D6B89C',
      border: '#4A2B1D',
      headingColor: '#FEF3C7',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Cinzel', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'marigold-festive-bazaar',
    name: 'Marigold Utsav Bazaar (Festive Light)',
    mode: 'light',
    colors: {
      primary: '#EA580C',
      secondary: '#BE185D',
      accent: '#D97706',
      background: '#FFFDF5',
      surface: '#FFFFFF',
      text: '#27140A',
      muted: '#785A4A',
      border: '#FED7AA',
      headingColor: '#7C2D12',
      success: '#059669',
      warning: '#D97706',
      danger: '#DC2626',
    },
    typography: { fontHeading: "'Playfair Display', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'minimal-serif-books',
    name: 'Archival Serif Press (Editorial Light)',
    mode: 'light',
    colors: {
      primary: '#1E3A8A',
      secondary: '#B91C1C',
      accent: '#D97706',
      background: '#FAF8F3',
      surface: '#FFFFFF',
      text: '#1E293B',
      muted: '#64748B',
      border: '#E2DCCD',
      headingColor: '#0F172A',
      success: '#15803D',
      warning: '#D97706',
      danger: '#B91C1C',
    },
    typography: { fontHeading: "'Cormorant Garamond', serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'neon-street-sneakers',
    name: 'Torque Kicks Acid (Streetwear Dark)',
    mode: 'dark',
    colors: {
      primary: '#84CC16',
      secondary: '#8B5CF6',
      accent: '#22D3EE',
      background: '#09090B',
      surface: '#141418',
      text: '#FAFAFA',
      muted: '#A1A1AA',
      border: '#27272A',
      headingColor: '#FFFFFF',
      success: '#84CC16',
      warning: '#FACC15',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Outfit', sans-serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'velvet-patisserie-rose',
    name: 'Velvet Patisserie Rose (Gourmet Light)',
    mode: 'light',
    colors: {
      primary: '#9D174D',
      secondary: '#059669',
      accent: '#EC4899',
      background: '#FFF8FA',
      surface: '#FFFFFF',
      text: '#3B0F21',
      muted: '#835467',
      border: '#FBCFE8',
      headingColor: '#500724',
      success: '#059669',
      warning: '#D97706',
      danger: '#E11D48',
    },
    typography: { fontHeading: "'Playfair Display', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'cobalt-b2b-industrial',
    name: 'Cobalt Forge Industrial (B2B Light)',
    mode: 'light',
    colors: {
      primary: '#1D4ED8',
      secondary: '#F59E0B',
      accent: '#0EA5E9',
      background: '#F8FAFC',
      surface: '#FFFFFF',
      text: '#0F172A',
      muted: '#475569',
      border: '#CBD5E1',
      headingColor: '#020617',
      success: '#059669',
      warning: '#D97706',
      danger: '#DC2626',
    },
    typography: { fontHeading: "'Montserrat', sans-serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'crimson-oud-parfum',
    name: 'Kannauj Crimson Oud (Nocturne Dark)',
    mode: 'dark',
    colors: {
      primary: '#E11D48',
      secondary: '#D4AF37',
      accent: '#FB7185',
      background: '#12070B',
      surface: '#1F0C14',
      text: '#FFF1F2',
      muted: '#FDA4AF',
      border: '#4C0519',
      headingColor: '#FFE4E6',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#F43F5E',
    },
    typography: { fontHeading: "'Cinzel', serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'pastel-baby-cloud',
    name: 'Neev Pastel Cloud (Soft Light)',
    mode: 'light',
    colors: {
      primary: '#0284C7',
      secondary: '#F59E0B',
      accent: '#10B981',
      background: '#FEFDFB',
      surface: '#FFFFFF',
      text: '#1E293B',
      muted: '#64748B',
      border: '#E0F2FE',
      headingColor: '#0F172A',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Outfit', sans-serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'obsidian-sound-vinyl',
    name: 'HiFi Analog Vinyl (Studio Dark)',
    mode: 'dark',
    colors: {
      primary: '#FB923C',
      secondary: '#10B981',
      accent: '#F59E0B',
      background: '#0B0A0E',
      surface: '#16141C',
      text: '#F4F4F5',
      muted: '#A1A1AA',
      border: '#27272A',
      headingColor: '#FFF7ED',
      success: '#10B981',
      warning: '#FB923C',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Montserrat', sans-serif", fontBody: "'Inter', sans-serif" },
  },
  {
    id: 'paws-natural-petcare',
    name: 'Paws & Hearth Natural (Warm Light)',
    mode: 'light',
    colors: {
      primary: '#15803D',
      secondary: '#EA580C',
      accent: '#D97706',
      background: '#FBF9F5',
      surface: '#FFFFFF',
      text: '#1C1917',
      muted: '#6B6258',
      border: '#E7E0D4',
      headingColor: '#14291A',
      success: '#16A34A',
      warning: '#EA580C',
      danger: '#DC2626',
    },
    typography: { fontHeading: "'Outfit', sans-serif", fontBody: "'Plus Jakarta Sans', sans-serif" },
  },
  {
    id: 'glacier-mineral-hydration',
    name: 'Glacier Mineral Ice (Polar Dark)',
    mode: 'dark',
    colors: {
      primary: '#22D3EE',
      secondary: '#3B82F6',
      accent: '#A5F3FC',
      background: '#071118',
      surface: '#0F1F2C',
      text: '#ECFEFF',
      muted: '#94A3B8',
      border: '#164E63',
      headingColor: '#FFFFFF',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    typography: { fontHeading: "'Outfit', sans-serif", fontBody: "'Inter', sans-serif" },
  },
];

export const STOCK_DARK_BACKGROUNDS = new Set([
  '#080B14',
  '#06080F',
  '#090D16',
  '#0B0F19',
  '#0B1120',
  '#0D0B18',
  '#0C130E',
  '#120A1E',
  '#160E08',
  '#020617',
  '#090B10',
  '#05050A',
  '#0A090F',
  '#0C0A09',
  '#110B09',
  '#09090B',
  '#12070B',
  '#0B0A0E',
  '#071118',
]);

export const STOCK_DARK_SURFACES = new Set([
  '#101726',
  '#0F1629',
  '#0F172A',
  '#111827',
  '#171328',
  '#132117',
  '#1E1133',
  '#24170E',
  '#1E293B',
  '#090D16',
  '#121620',
  '#11111B',
  '#14121D',
  '#1C1917',
  '#1F1410',
  '#141418',
  '#1F0C14',
  '#16141C',
  '#0F1F2C',
  'RGBA(15, 23, 42, 0.95)',
  'RGBA(9, 13, 22, 0.85)',
  'RGBA(15, 23, 42, 0.9)',
  'RGBA(15, 23, 42, 0.8)',
]);

export const STOCK_LIGHT_BACKGROUNDS = new Set([
  '#FAF7F2',
  '#FFFFFF',
  '#FDFBF7',
  '#F8FAFC',
  '#F1F5F9',
  '#FAF5EE',
  '#F3F8F4',
  '#FBF6F0',
  '#F5FAFF',
  '#F9F8F6',
  '#F6F9F3',
  '#F4FAFB',
  '#FFFDF5',
  '#FAF8F3',
  '#FFF8FA',
  '#FEFDFB',
  '#FBF9F5',
]);

export const STOCK_LIGHT_SURFACES = new Set([
  '#FFFFFF',
  '#F8FAFC',
  '#F1F5F9',
  '#FAF7F2',
  '#FDFBF7',
  '#FBF6F0',
  '#F5FAFF',
  '#F9F8F6',
  '#F6F9F3',
  '#F4FAFB',
  '#FFFDF5',
  '#FAF8F3',
  '#FFF8FA',
  '#FEFDFB',
  '#FBF9F5',
  'RGBA(255, 255, 255, 0.95)',
  'RGBA(248, 250, 252, 0.95)',
]);

export const STOCK_DARK_TEXTS = new Set(['#0F172A', '#090D16', '#1C1917', '#1E293B', '#334155', '#020617', '#291D16', '#1F2421', '#1A2E05', '#27140A', '#3B0F21']);
export const STOCK_LIGHT_TEXTS = new Set(['#F8FAFC', '#F9FAFB', '#FAF5FF', '#F0FDF4', '#FFFBEB', '#FFFFFF', '#F1F5F9', '#E2E8F0', '#CBD5E1', '#F5F5F4', '#FAFAFA', '#FFF1F2', '#F4F4F5', '#ECFEFF']);
export const STOCK_DARK_MUTED = new Set(['#94A3B8', '#9CA3AF', '#A855F7', '#6EE7B7', '#C4B5FD', '#FDE68A', '#CBD5E1', '#A1A1AA', '#A8A29E', '#D6B89C', '#FDA4AF']);
export const STOCK_LIGHT_MUTED = new Set(['#64748B', '#475569', '#78716C', '#6B7280', '#7C6558', '#6B705C', '#576B3E', '#785A4A', '#835467', '#6B6258']);
export const STOCK_DARK_BORDERS = new Set(['#1E293B', '#1F2937', '#2E1065', '#064E3B', '#4C1D95', '#78350F', '#334155', '#27273A', '#2A263D', '#292524', '#4A2B1D', '#27272A', '#4C0519', '#164E63']);
export const STOCK_LIGHT_BORDERS = new Set(['#E2E8F0', '#CBD5E1', '#E7E5E4', '#D1D5DB', '#E7D8CA', '#DBEAFE', '#E5E0D8', '#D9E5C9', '#CCFBF1', '#FED7AA', '#E2DCCD', '#FBCFE8', '#E0F2FE', '#E7E0D4']);

export function normalizeColorToken(val?: string): string {
  return String(val || '').trim().replace(/\s+/g, ' ').toUpperCase();
}

/**
 * Computes surface tone ('dark' | 'light' | null) from a literal CSS hex/rgb(a) background color.
 * Returns null for var(...), linear-gradient(...), transparent, or empty values.
 */
export function detectSurfaceTone(colorStr?: string): 'dark' | 'light' | null {
  if (!colorStr || typeof colorStr !== 'string') return null;
  const raw = colorStr.trim().toLowerCase();
  if (!raw || raw === 'transparent' || raw.includes('var(') || raw.includes('gradient(')) {
    return null;
  }

  let r = -1;
  let g = -1;
  let b = -1;
  let a = 1;

  if (raw.startsWith('#')) {
    const hex = raw.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      r = parseInt(hex[0] + hex[0], 16);
      g = parseInt(hex[1] + hex[1], 16);
      b = parseInt(hex[2] + hex[2], 16);
      if (hex.length === 4) a = parseInt(hex[3] + hex[3], 16) / 255;
    } else if (hex.length === 6 || hex.length === 8) {
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
      if (hex.length === 8) a = parseInt(hex.slice(6, 8), 16) / 255;
    }
  } else if (raw.startsWith('rgb')) {
    const parts = raw.match(/[\d.]+/g);
    if (parts && parts.length >= 3) {
      r = Number(parts[0]);
      g = Number(parts[1]);
      b = Number(parts[2]);
      if (parts.length >= 4) a = Number(parts[3]);
    }
  }

  if (r < 0 || g < 0 || b < 0 || Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) || a < 0.2) {
    return null;
  }

  const toLinear = (c: number) => {
    const s = Math.max(0, Math.min(255, c)) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum < 0.45 ? 'dark' : 'light';
}

export function buildModeSwitchedColors(
  curColors: Record<string, any> | undefined,
  nextMode: 'light' | 'dark'
): Record<string, any> {
  const c = curColors || {};
  const norm = normalizeColorToken;

  const isLightMode = nextMode === 'light';
  const nextBg = isLightMode
    ? (STOCK_DARK_BACKGROUNDS.has(norm(c.background)) || !c.background ? '#FAF7F2' : c.background)
    : (STOCK_LIGHT_BACKGROUNDS.has(norm(c.background)) || !c.background ? '#090D16' : c.background);

  const nextSurface = isLightMode
    ? (STOCK_DARK_SURFACES.has(norm(c.surface)) || !c.surface ? '#FFFFFF' : c.surface)
    : (STOCK_LIGHT_SURFACES.has(norm(c.surface)) || !c.surface ? '#0F172A' : c.surface);

  const nextText = isLightMode
    ? (STOCK_LIGHT_TEXTS.has(norm(c.text)) || !c.text ? '#0F172A' : c.text)
    : (STOCK_DARK_TEXTS.has(norm(c.text)) || !c.text ? '#F8FAFC' : c.text);

  const nextMuted = isLightMode
    ? (STOCK_DARK_MUTED.has(norm(c.muted)) || !c.muted ? '#64748B' : c.muted)
    : (STOCK_LIGHT_MUTED.has(norm(c.muted)) || !c.muted ? '#94A3B8' : c.muted);

  const nextBorder = isLightMode
    ? (STOCK_DARK_BORDERS.has(norm(c.border)) || !c.border ? '#E2E8F0' : c.border)
    : (STOCK_LIGHT_BORDERS.has(norm(c.border)) || !c.border ? '#1E293B' : c.border);

  const headingPatch: Record<string, any> = {};
  for (const hKey of ['headingColor', 'h1Color', 'h2Color', 'h3Color', 'h4Color', 'h5Color', 'h6Color'] as const) {
    const val = c[hKey];
    if (!val) continue;
    const nVal = norm(val);
    if (isLightMode && STOCK_LIGHT_TEXTS.has(nVal)) {
      headingPatch[hKey] = '#0F172A';
    } else if (!isLightMode && STOCK_DARK_TEXTS.has(nVal)) {
      headingPatch[hKey] = '#F8FAFC';
    }
  }

  return {
    ...c,
    background: nextBg,
    surface: nextSurface,
    text: nextText,
    muted: nextMuted,
    border: nextBorder,
    ...headingPatch,
  };
}

/**
 * When theme mode changes, adapts stock-default section/footer/header/card inline hexes
 * to the target mode while strictly leaving genuinely custom seller colors untouched.
 */
export function adaptNodeStylesForMode(
  styles: Record<string, any> | undefined,
  nodeType: string,
  targetMode: 'light' | 'dark',
  targetColors?: Record<string, any>
): Record<string, any> | undefined {
  if (!styles || typeof styles !== 'object') return styles;
  let changed = false;
  const next = { ...styles };
  const norm = normalizeColorToken;
  const isLight = targetMode === 'light';

  if (next.backgroundColor && !String(next.backgroundColor).includes('var(')) {
    const bgNorm = norm(next.backgroundColor);
    if (isLight && (STOCK_DARK_BACKGROUNDS.has(bgNorm) || STOCK_DARK_SURFACES.has(bgNorm))) {
      next.backgroundColor =
        nodeType === 'header'
          ? 'rgba(255, 255, 255, 0.95)'
          : nodeType === 'footer'
            ? targetColors?.surface || '#F8FAFC'
            : nodeType === 'newsletter' || nodeType === 'image-with-text'
              ? targetColors?.surface || '#FFFFFF'
              : targetColors?.background || '#FAF7F2';
      changed = true;
    } else if (!isLight && (STOCK_LIGHT_BACKGROUNDS.has(bgNorm) || STOCK_LIGHT_SURFACES.has(bgNorm))) {
      next.backgroundColor =
        nodeType === 'header'
          ? 'rgba(15, 23, 42, 0.95)'
          : nodeType === 'footer'
            ? '#090D16'
            : nodeType === 'newsletter'
              ? '#1E293B'
              : targetColors?.surface || '#0F172A';
      changed = true;
    }
  }

  if (next.borderColor && !String(next.borderColor).includes('var(')) {
    const bNorm = norm(next.borderColor);
    if (isLight && STOCK_DARK_BORDERS.has(bNorm)) {
      next.borderColor = targetColors?.border || '#E2E8F0';
      changed = true;
    } else if (!isLight && STOCK_LIGHT_BORDERS.has(bNorm)) {
      next.borderColor = targetColors?.border || '#1E293B';
      changed = true;
    }
  }

  if (next.footerBorderColor && !String(next.footerBorderColor).includes('var(')) {
    const fbNorm = norm(next.footerBorderColor);
    if (isLight && STOCK_DARK_BORDERS.has(fbNorm)) {
      next.footerBorderColor = targetColors?.border || '#E2E8F0';
      changed = true;
    } else if (!isLight && STOCK_LIGHT_BORDERS.has(fbNorm)) {
      next.footerBorderColor = targetColors?.border || '#1E293B';
      changed = true;
    }
  }

  const adaptColorField = (key: string, lightVal: string, darkVal: string, isMuted = false) => {
    const raw = next[key];
    if (!raw || String(raw).includes('var(')) return;
    const cNorm = norm(raw);
    if (isLight && (STOCK_LIGHT_TEXTS.has(cNorm) || (isMuted && STOCK_DARK_MUTED.has(cNorm)))) {
      if (nodeType === 'hero' && (key === 'headingColor' || key === 'textColor' || key === 'color')) return;
      next[key] = lightVal;
      changed = true;
    } else if (!isLight && (STOCK_DARK_TEXTS.has(cNorm) || (isMuted && STOCK_LIGHT_MUTED.has(cNorm)))) {
      next[key] = darkVal;
      changed = true;
    }
  };

  adaptColorField('headingColor', targetColors?.headingColor || targetColors?.text || '#0F172A', targetColors?.headingColor || '#FFFFFF');
  adaptColorField('h1Color', targetColors?.headingColor || '#0F172A', '#FFFFFF');
  adaptColorField('h2Color', targetColors?.headingColor || '#0F172A', '#FFFFFF');
  adaptColorField('h3Color', targetColors?.headingColor || '#0F172A', '#FFFFFF');
  adaptColorField('h4Color', targetColors?.headingColor || '#0F172A', '#FFFFFF');
  adaptColorField('h5Color', targetColors?.headingColor || '#0F172A', '#FFFFFF');
  adaptColorField('h6Color', targetColors?.headingColor || '#0F172A', '#FFFFFF');
  adaptColorField('textColor', targetColors?.text || '#0F172A', targetColors?.text || '#F8FAFC');
  adaptColorField('color', targetColors?.text || '#0F172A', targetColors?.text || '#F8FAFC');
  adaptColorField('mutedColor', targetColors?.muted || '#64748B', targetColors?.muted || '#94A3B8', true);
  adaptColorField('footerLinkColor', '#334155', '#CBD5E1', true);
  adaptColorField('navLinkColor', '#334155', '#E2E8F0', true);

  return changed ? next : styles;
}
