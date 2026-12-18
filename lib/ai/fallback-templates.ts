import { StoreBlueprint, StoreBlueprintSchema } from '../schemas/blueprint';

export type TemplateCategory =
  | 'fashion'
  | 'beauty'
  | 'electronics'
  | 'grocery'
  | 'furniture'
  | 'jewelry'
  | 'fitness'
  | 'books'
  | 'toys'
  | 'general';

interface CategoryConfig {
  key: TemplateCategory;
  categoryName: string;
  defaultStoreName: string;
  slug: string;
  tagline: string;
  announcement: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
    muted: string;
    border: string;
    accent: string;
  };
  typography: {
    fontHeading: string;
    fontBody: string;
    borderRadius: string;
  };
  productKeywords: string[];
}

const CATEGORY_CONFIGS: Record<TemplateCategory, CategoryConfig> = {
  fashion: {
    key: 'fashion',
    categoryName: 'Apparel & Ethnic Fashion',
    defaultStoreName: 'Vogue & Heritage Couture',
    slug: 'vogue-heritage',
    tagline: 'Timeless handloom silhouettes, artisanal weaves, and contemporary high couture.',
    announcement: '✨ Festive Runway Edition: Complimentary Express Shipping On All Designer Sarees',
    heroTitle: 'Generational Weaves Reimagined for Modern Elegance',
    heroSubtitle: 'Handcrafted Banarasi silks, breathable khadi kurtas, and bespoke tailored couture.',
    heroCta: 'Explore Autumn Collection',
    colors: {
      primary: '#E11D48',
      secondary: '#D97706',
      background: '#0F0F12',
      surface: '#1A1820',
      text: '#FFFBEB',
      muted: '#A8A29E',
      border: '#2E2836',
      accent: '#F59E0B',
    },
    typography: {
      fontHeading: "'Playfair Display', serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
      borderRadius: '8px',
    },
    productKeywords: ['saree', 'kurta', 'silk', 'handloom', 'couture'],
  },

  beauty: {
    key: 'beauty',
    categoryName: 'Ayurvedic Wellness & Clean Beauty',
    defaultStoreName: 'Aura Botanicals & Wellness',
    slug: 'aura-botanicals',
    tagline: 'Pure Ayurvedic botanicals, cold-pressed elixirs, and holistic skin ritual solutions.',
    announcement: '🌿 Certified Organic: Enjoy a Complimentary Kumkumadi Face Oil on Orders Over ₹2,499',
    heroTitle: 'Sacred Botanicals for Radiance & Inner Balance',
    heroSubtitle: 'Ethically harvested forest herbs and pure botanical distillates bottled at the source.',
    heroCta: 'Discover Daily Rituals',
    colors: {
      primary: '#F43F5E',
      secondary: '#10B981',
      background: '#0C0A09',
      surface: '#1C1917',
      text: '#FAFAF9',
      muted: '#A8A29E',
      border: '#292524',
      accent: '#34D399',
    },
    typography: {
      fontHeading: "'Cormorant Garamond', serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
      borderRadius: '12px',
    },
    productKeywords: ['ayurveda', 'serum', 'elixir', 'clean beauty', 'skincare'],
  },

  electronics: {
    key: 'electronics',
    categoryName: 'Electronics & Audio Innovation',
    defaultStoreName: 'Apex Audio & Gadgets',
    slug: 'apex-audio',
    tagline: 'High-fidelity acoustic hardware, smart workspace tools, and wireless innovation.',
    announcement: '⚡ High-Performance Audio Drops: Flat ₹1,500 Instant Cashback with Code APEXSOUND',
    heroTitle: 'Precision Engineering Meets Unrivaled Acoustic Purity',
    heroSubtitle: 'Studio-grade planar magnetic headphones, wireless DACs, and minimalist desk gear.',
    heroCta: 'Experience Audiophile Sound',
    colors: {
      primary: '#3B82F6',
      secondary: '#06B6D4',
      background: '#030712',
      surface: '#0F172A',
      text: '#F8FAFC',
      muted: '#94A3B8',
      border: '#1E293B',
      accent: '#60A5FA',
    },
    typography: {
      fontHeading: "'Inter', sans-serif",
      fontBody: "'Inter', sans-serif",
      borderRadius: '6px',
    },
    productKeywords: ['headphones', 'dac', 'audio', 'gadgets', 'wireless'],
  },

  grocery: {
    key: 'grocery',
    categoryName: 'Gourmet Foods & Single-Origin Spices',
    defaultStoreName: 'PureHarvest Organics',
    slug: 'pureharvest-organics',
    tagline: 'Single-estate highland teas, cold-pressed virgin oils, and GI-tagged Malabar spices.',
    announcement: '🌾 Farm-to-Table Freshness: Free Same-Day Dispatch on All Farm Orders above ₹999',
    heroTitle: 'Single-Origin Flavors Direct From Regenerative Farms',
    heroSubtitle: 'Unadulterated heritage spices, raw forest honey, and organic stone-ground staples.',
    heroCta: 'Shop Fresh Harvest',
    colors: {
      primary: '#10B981',
      secondary: '#F59E0B',
      background: '#06130B',
      surface: '#0F2318',
      text: '#F0FDF4',
      muted: '#86EFAC',
      border: '#1E3A2B',
      accent: '#FBBF24',
    },
    typography: {
      fontHeading: "'Plus Jakarta Sans', sans-serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
      borderRadius: '10px',
    },
    productKeywords: ['spices', 'tea', 'organic', 'honey', 'grains'],
  },

  furniture: {
    key: 'furniture',
    categoryName: 'Furniture & Generational Home Decor',
    defaultStoreName: 'Heritage Sheesham Atelier',
    slug: 'heritage-sheesham',
    tagline: 'Solid teakwood joinery, brass-inlaid cabinets, and architectural statement pieces.',
    announcement: '🪵 White-Glove Installation Included on All Solid Wood Dining Sets Across 30+ Cities',
    heroTitle: 'Sculpted Hardwood Furniture Designed to Last Generations',
    heroSubtitle: 'Crafted from sustainably managed kiln-dried teak with mortise-and-tenon craftsmanship.',
    heroCta: 'Explore Living Catalog',
    colors: {
      primary: '#D97706',
      secondary: '#84CC16',
      background: '#140E0A',
      surface: '#241912',
      text: '#FEF3C7',
      muted: '#D4D4D8',
      border: '#3D2A1F',
      accent: '#F59E0B',
    },
    typography: {
      fontHeading: "'Cinzel', serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
      borderRadius: '8px',
    },
    productKeywords: ['teak', 'dining', 'coffee table', 'handcrafted', 'decor'],
  },

  jewelry: {
    key: 'jewelry',
    categoryName: 'Fine Jewelry & Royal Gems',
    defaultStoreName: 'Ratnam Royal Jewelers',
    slug: 'ratnam-royal',
    tagline: 'Hallmarked gold filigree, authentic polki kundan, and certified precious gemstones.',
    announcement: '💎 Royal Wedding Curation: 100% BIS Hallmarked Gold & Complimentary Insured Courier',
    heroTitle: 'Generational Royal Jewels Crafted for Imperial Celebrations',
    heroSubtitle: 'Heirloom polki necklaces, meenakari jhumkas, and conflict-free solitaire treasures.',
    heroCta: 'View Bridal Suite',
    colors: {
      primary: '#EAB308',
      secondary: '#A855F7',
      background: '#0A0910',
      surface: '#171424',
      text: '#FFFBEB',
      muted: '#C4B5FD',
      border: '#2E2746',
      accent: '#FACC15',
    },
    typography: {
      fontHeading: "'Cinzel', serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
      borderRadius: '10px',
    },
    productKeywords: ['kundan', 'polki', 'gold', 'jewelry', 'gemstones'],
  },

  fitness: {
    key: 'fitness',
    categoryName: 'Fitness Performance & Athletic Gear',
    defaultStoreName: 'Vanguard Athletic Lab',
    slug: 'vanguard-athletic',
    tagline: 'Engineered compression apparel, ergonomic weights, and clean functional fuel.',
    announcement: '🔥 Train Without Limits: Free 30-Day Express Returns and Free Shipping on Orders ₹1,499+',
    heroTitle: 'Engineered for Elite Human Physical Performance',
    heroSubtitle: 'Moisture-wicking seamless activewear, Olympic bumper plates, and recovery technology.',
    heroCta: 'Shop Training Gear',
    colors: {
      primary: '#EF4444',
      secondary: '#F59E0B',
      background: '#0A0A0A',
      surface: '#171717',
      text: '#FAFAFA',
      muted: '#A3A3A3',
      border: '#262626',
      accent: '#F97316',
    },
    typography: {
      fontHeading: "'Plus Jakarta Sans', sans-serif",
      fontBody: "'Inter', sans-serif",
      borderRadius: '4px',
    },
    productKeywords: ['compression', 'dumbbells', 'activewear', 'fitness', 'performance'],
  },

  books: {
    key: 'books',
    categoryName: 'Books, Art & Literary Editions',
    defaultStoreName: 'The Folio Guild & Antiquarian',
    slug: 'folio-guild',
    tagline: 'Clothbound classic editions, signed author copies, and curated philosophical literature.',
    announcement: '📚 The Guild Reading Society: Complimentary Ex Libris Bookplate with Every Hardcover',
    heroTitle: 'Curated Treasures for Curious Minds & Discerning Readers',
    heroSubtitle: 'Finely bound illustrated volumes, limited author releases, and historical anthologies.',
    heroCta: 'Browse Curated Library',
    colors: {
      primary: '#8B5CF6',
      secondary: '#F59E0B',
      background: '#0C0F17',
      surface: '#161B26',
      text: '#F8FAFC',
      muted: '#94A3B8',
      border: '#262F43',
      accent: '#A78BFA',
    },
    typography: {
      fontHeading: "'Cinzel', serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
      borderRadius: '8px',
    },
    productKeywords: ['hardcover', 'antiquarian', 'literature', 'art', 'classics'],
  },

  toys: {
    key: 'toys',
    categoryName: 'Toys, Creative Play & Collectibles',
    defaultStoreName: 'WonderCraft Imaginarium',
    slug: 'wondercraft',
    tagline: 'Non-toxic wooden play sets, STEM robotic kits, and delightful generational playthings.',
    announcement: '🎈 Sparks of Joy: 100% Non-Toxic Beechwood Certified Safe for Infants and Toddlers',
    heroTitle: 'Inspiring Creative Wonder & Lifelong Imagination',
    heroSubtitle: 'Heirloom wooden puzzles, STEM construction modules, and sensory discovery toys.',
    heroCta: 'Explore Play Sets',
    colors: {
      primary: '#EC4899',
      secondary: '#3B82F6',
      background: '#0B1320',
      surface: '#162238',
      text: '#F8FAFC',
      muted: '#93C5FD',
      border: '#253858',
      accent: '#F472B6',
    },
    typography: {
      fontHeading: "'Plus Jakarta Sans', sans-serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
      borderRadius: '16px',
    },
    productKeywords: ['wooden toys', 'stem', 'puzzles', 'learning', 'creative'],
  },

  general: {
    key: 'general',
    categoryName: 'Handicrafts & Decor',
    defaultStoreName: 'ArtisanCrafts by Priya',
    slug: 'artisancrafts',
    tagline: 'SellerHub marketplace for royal heritage Indian brassware and handloom artistry.',
    announcement: '✨ Festive Offer: Flat 15% OFF with code FESTIVE15 | Free Express Shipping across India',
    heroTitle: 'Generational Craftsmanship for Living Royalty',
    heroSubtitle: 'Explore authentic GI-tagged brassware, Banarasi silks, and tribal decor direct from generational masters.',
    heroCta: 'Shop SellerHub Collection',
    colors: {
      primary: '#10B981',
      secondary: '#F59E0B',
      background: '#090D16',
      surface: '#0F172A',
      text: '#F8FAFC',
      muted: '#94A3B8',
      border: '#1E293B',
      accent: '#8B5CF6',
    },
    typography: {
      fontHeading: "'Cinzel', serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
      borderRadius: '12px',
    },
    productKeywords: ['brassware', 'diya', 'urli', 'handloom', 'artisans'],
  },
};

/**
 * Builds a complete, schema-valid StoreBlueprint from a CategoryConfig.
 */
function buildBlueprintForCategory(cfg: CategoryConfig): StoreBlueprint {
  return {
    version: 1,
    store: {
      name: cfg.defaultStoreName,
      slug: cfg.slug,
      description: cfg.tagline,
      category: cfg.categoryName,
      logoUrl: '',
      faviconUrl: '/favicon.ico',
      currency: 'INR',
      locale: 'en-IN',
      contactEmail: `concierge@${cfg.slug}.in`,
      contactPhone: '+91 98765 43210',
      socialLinks: {
        instagram: `https://instagram.com/${cfg.slug}`,
        twitter: `https://x.com/${cfg.slug}`,
        facebook: `https://facebook.com/${cfg.slug}`,
      },
    },
    theme: {
      preset: cfg.key,
      colors: cfg.colors,
      typography: {
        fontHeading: cfg.typography.fontHeading,
        fontBody: cfg.typography.fontBody,
        fontSizeBase: '16px',
        lineHeightBase: '1.6',
      },
      layout: {
        maxWidth: '1280px',
        borderRadius: cfg.typography.borderRadius,
        spacingScale: 'comfortable',
      },
    },
    pages: [
      // 1. HOME PAGE
      {
        id: 'page_home',
        name: 'Home',
        path: '/',
        title: `${cfg.defaultStoreName} | ${cfg.tagline}`,
        layout: 'default',
        seo: {
          title: `${cfg.defaultStoreName} - ${cfg.categoryName}`,
          description: cfg.tagline,
          keywords: cfg.productKeywords,
        },
        sections: [
          {
            id: `sec_announcement_${cfg.key}`,
            type: 'announcement-bar',
            name: 'Top Announcement Bar',
            props: {
              message: cfg.announcement,
              linkUrl: '/shop',
              ctaText: 'Shop Now',
            },
            styles: {
              backgroundColor: cfg.colors.primary,
              color: cfg.colors.background,
              fontSize: '13px',
              fontWeight: '600',
              textAlign: 'center',
              padding: '8px 16px',
            },
            dataBinding: { source: 'settings' },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_header_${cfg.key}`,
            type: 'header',
            name: 'Primary Navigation Header',
            props: {
              logoText: cfg.defaultStoreName,
              sticky: true,
              showSearch: true,
              showCart: true,
              menuLinks: [
                { label: 'Home', href: '/' },
                { label: 'Shop', href: '/shop' },
                { label: 'Story', href: '/story' },
                { label: 'Contact', href: '/contact' },
              ],
            },
            styles: {
              backgroundColor: cfg.colors.surface,
              color: cfg.colors.text,
              padding: '16px 24px',
              borderColor: cfg.colors.border,
              borderWidth: '1px',
              borderStyle: 'solid',
            },
            dataBinding: { source: 'settings' },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_hero_${cfg.key}`,
            type: 'hero',
            name: 'Hero Showcase Banner',
            props: {
              title: cfg.heroTitle,
              subtitle: cfg.heroSubtitle,
              ctaText: cfg.heroCta,
              ctaLink: '/shop',
              badgeText: 'Curated Drop',
              imageUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=1200',
            },
            styles: {
              backgroundColor: cfg.colors.background,
              color: cfg.colors.text,
              padding: '80px 24px',
              textAlign: 'center',
            },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_grid_${cfg.key}`,
            type: 'product-grid',
            name: 'Featured Collection Grid',
            props: {
              title: 'Featured Masterpieces',
              subtitle: `Hand-selected creations from our ${cfg.categoryName} atelier`,
              columns: 4,
            },
            styles: {
              backgroundColor: cfg.colors.surface,
              padding: '64px 24px',
            },
            dataBinding: {
              source: 'products',
              limit: 8,
            },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_testi_${cfg.key}`,
            type: 'testimonials',
            name: 'Customer Testimonials',
            props: {
              title: 'Treasured by Connoisseurs Worldwide',
              reviews: [
                {
                  author: 'Vikramaditya S.',
                  location: 'Udaipur, Rajasthan',
                  text: 'The sheer depth of craftsmanship and weight of the artifacts took our breath away. Truly sovereign quality.',
                  rating: 5,
                },
                {
                  author: 'Dr. Ananya Ray',
                  location: 'Kolkata, WB',
                  text: 'Impeccable packaging, insured air courier, and genuine heritage authenticity. A benchmark in Indian commerce.',
                  rating: 5,
                },
              ],
            },
            styles: {
              backgroundColor: cfg.colors.background,
              padding: '56px 24px',
            },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_news_${cfg.key}`,
            type: 'newsletter',
            name: 'VIP Newsletter Subscription',
            props: {
              title: 'Join the Connoisseurs Circle',
              subtitle: 'Receive private invitations to seasonal drops, preview auctions, and artisan studio journals.',
              buttonText: 'Request Invitation',
            },
            styles: {
              backgroundColor: cfg.colors.surface,
              padding: '48px 24px',
              textAlign: 'center',
            },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_footer_${cfg.key}`,
            type: 'footer',
            name: 'Atelier Footer',
            props: {
              brandName: cfg.defaultStoreName,
              tagline: cfg.tagline,
              contactEmail: `concierge@${cfg.slug}.in`,
              contactPhone: '+91 98765 43210',
              copyrightText: `© ${new Date().getFullYear()} ${cfg.defaultStoreName}. SellerHub Commerce. All rights reserved.`,
            },
            styles: {
              backgroundColor: cfg.colors.background,
              color: cfg.colors.muted,
              padding: '48px 24px',
              borderColor: cfg.colors.border,
              borderWidth: '1px',
              borderStyle: 'solid',
            },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
        ],
      },

      // 2. SHOP PAGE
      {
        id: 'page_shop',
        name: 'Shop',
        path: '/shop',
        title: `Shop All Collections | ${cfg.defaultStoreName}`,
        layout: 'default',
        seo: {
          title: `Shop Collections - ${cfg.defaultStoreName}`,
          description: `Browse all ${cfg.categoryName} products, authentic and certified.`,
          keywords: cfg.productKeywords,
        },
        sections: [
          {
            id: `sec_shop_header_${cfg.key}`,
            type: 'header',
            name: 'Shop Header',
            props: {
              logoText: cfg.defaultStoreName,
              sticky: true,
              showSearch: true,
              showCart: true,
            },
            styles: { backgroundColor: cfg.colors.surface },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_shop_grid_${cfg.key}`,
            type: 'product-grid',
            name: 'Complete Catalog Grid',
            props: {
              title: 'All Curated Pieces',
              subtitle: 'Filtered by artisan guild, material, and availability',
              columns: 4,
            },
            styles: { backgroundColor: cfg.colors.background, padding: '48px 24px' },
            dataBinding: { source: 'products', limit: 24 },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_shop_footer_${cfg.key}`,
            type: 'footer',
            name: 'Shop Footer',
            props: {
              brandName: cfg.defaultStoreName,
              contactEmail: `concierge@${cfg.slug}.in`,
            },
            styles: { backgroundColor: cfg.colors.surface },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
        ],
      },

      // 3. PRODUCT DETAILS PAGE
      {
        id: 'page_product',
        name: 'Product Details',
        path: '/product/:id',
        title: `Product View | ${cfg.defaultStoreName}`,
        layout: 'default',
        seo: {
          title: `Artisan Creation - ${cfg.defaultStoreName}`,
          description: `Detailed material composition, artisan legacy notes, and GI certification details.`,
        },
        sections: [
          {
            id: `sec_pdp_header_${cfg.key}`,
            type: 'header',
            name: 'PDP Header',
            props: { logoText: cfg.defaultStoreName, sticky: true },
            styles: { backgroundColor: cfg.colors.surface },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_pdp_faq_${cfg.key}`,
            type: 'faq',
            name: 'Product Assurance & Care FAQ',
            props: {
              title: 'Material Care, Authenticity & Shipping FAQ',
              items: [
                {
                  question: 'How do I care for and maintain this piece?',
                  answer: 'Wipe with a soft cotton cloth. Avoid chemical abrasives and maintain natural brass/silk patina.',
                },
                {
                  question: 'Is transit insurance and certificate of origin included?',
                  answer: 'Yes, every dispatch travels under full transit insurance with a registered artisan provenance card.',
                },
              ],
            },
            styles: { backgroundColor: cfg.colors.background, padding: '48px 24px' },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_pdp_footer_${cfg.key}`,
            type: 'footer',
            name: 'PDP Footer',
            props: { brandName: cfg.defaultStoreName },
            styles: { backgroundColor: cfg.colors.surface },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
        ],
      },

      // 4. CART PAGE
      {
        id: 'page_cart',
        name: 'Cart',
        path: '/cart',
        title: `Your Shopping Cart | ${cfg.defaultStoreName}`,
        layout: 'default',
        seo: {
          title: `Cart - ${cfg.defaultStoreName}`,
          description: `Review your selections and proceed to sovereign checkout.`,
        },
        sections: [
          {
            id: `sec_cart_header_${cfg.key}`,
            type: 'header',
            name: 'Cart Header',
            props: { logoText: cfg.defaultStoreName },
            styles: { backgroundColor: cfg.colors.surface },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_cart_summary_${cfg.key}`,
            type: 'cart-summary',
            name: 'Active Shopping Cart Items',
            props: { emptyCartMessage: 'Your treasure box is currently empty.' },
            styles: { backgroundColor: cfg.colors.background, padding: '48px 24px' },
            dataBinding: { source: 'orders' },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_cart_checkout_${cfg.key}`,
            type: 'checkout-summary',
            name: 'Order Summary & Shipping Options',
            props: {
              taxLabel: 'GST Included',
              shippingGuarantee: 'Insured Delivery Guarantee',
            },
            styles: { backgroundColor: cfg.colors.surface, padding: '32px 24px' },
            dataBinding: { source: 'logistics' },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_cart_footer_${cfg.key}`,
            type: 'footer',
            name: 'Cart Footer',
            props: { brandName: cfg.defaultStoreName },
            styles: { backgroundColor: cfg.colors.surface },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
        ],
      },

      // 5. CONTACT PAGE
      {
        id: 'page_contact',
        name: 'Contact',
        path: '/contact',
        title: `Concierge & Atelier Contact | ${cfg.defaultStoreName}`,
        layout: 'default',
        seo: {
          title: `Contact - ${cfg.defaultStoreName}`,
          description: `Direct atelier phone, support concierge email, and artisan gallery inquiries.`,
        },
        sections: [
          {
            id: `sec_contact_header_${cfg.key}`,
            type: 'header',
            name: 'Contact Header',
            props: { logoText: cfg.defaultStoreName },
            styles: { backgroundColor: cfg.colors.surface },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_contact_form_${cfg.key}`,
            type: 'contact-form',
            name: 'Concierge Inquiry Form',
            props: {
              title: 'Speak with our Atelier Curators',
              subtitle: 'We assist with bespoke commissions, architectural orders, and international shipping inquiries.',
              recipientEmail: `concierge@${cfg.slug}.in`,
            },
            styles: { backgroundColor: cfg.colors.background, padding: '64px 24px' },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
          {
            id: `sec_contact_footer_${cfg.key}`,
            type: 'footer',
            name: 'Contact Footer',
            props: { brandName: cfg.defaultStoreName },
            styles: { backgroundColor: cfg.colors.surface },
            children: [],
            visibility: { desktop: true, tablet: true, mobile: true, hidden: false },
          },
        ],
      },
    ],
    dataSources: {
      products: { endpoint: '/api/products', pollIntervalMs: 60000 },
      inventory: { endpoint: '/api/inventory', pollIntervalMs: 30000 },
      orders: { endpoint: '/api/orders', pollIntervalMs: 15000 },
      logistics: { endpoint: '/api/logistics', pollIntervalMs: 120000 },
      settings: { endpoint: '/api/settings', pollIntervalMs: 300000 },
    },
  };
}

// Generate all 10 templates and validate them with Zod
export const FALLBACK_TEMPLATES: Record<TemplateCategory, StoreBlueprint> = {
  fashion: StoreBlueprintSchema.parse(buildBlueprintForCategory(CATEGORY_CONFIGS.fashion)),
  beauty: StoreBlueprintSchema.parse(buildBlueprintForCategory(CATEGORY_CONFIGS.beauty)),
  electronics: StoreBlueprintSchema.parse(buildBlueprintForCategory(CATEGORY_CONFIGS.electronics)),
  grocery: StoreBlueprintSchema.parse(buildBlueprintForCategory(CATEGORY_CONFIGS.grocery)),
  furniture: StoreBlueprintSchema.parse(buildBlueprintForCategory(CATEGORY_CONFIGS.furniture)),
  jewelry: StoreBlueprintSchema.parse(buildBlueprintForCategory(CATEGORY_CONFIGS.jewelry)),
  fitness: StoreBlueprintSchema.parse(buildBlueprintForCategory(CATEGORY_CONFIGS.fitness)),
  books: StoreBlueprintSchema.parse(buildBlueprintForCategory(CATEGORY_CONFIGS.books)),
  toys: StoreBlueprintSchema.parse(buildBlueprintForCategory(CATEGORY_CONFIGS.toys)),
  general: StoreBlueprintSchema.parse(buildBlueprintForCategory(CATEGORY_CONFIGS.general)),
};

/**
 * Resolves user category string to one of the 10 template categories.
 */
export function resolveCategoryKey(category?: string): TemplateCategory {
  if (!category) return 'general';
  const norm = category.toLowerCase().trim();

  if (norm.includes('fashion') || norm.includes('apparel') || norm.includes('clothing') || norm.includes('ethnic')) return 'fashion';
  if (norm.includes('beauty') || norm.includes('wellness') || norm.includes('ayurved') || norm.includes('skincare')) return 'beauty';
  if (norm.includes('electron') || norm.includes('audio') || norm.includes('gadget') || norm.includes('tech')) return 'electronics';
  if (norm.includes('groc') || norm.includes('food') || norm.includes('spice') || norm.includes('organic')) return 'grocery';
  if (norm.includes('furn') || norm.includes('wood') || norm.includes('decor') || norm.includes('home')) return 'furniture';
  if (norm.includes('jewel') || norm.includes('gem') || norm.includes('gold') || norm.includes('silver')) return 'jewelry';
  if (norm.includes('fit') || norm.includes('sport') || norm.includes('athlet') || norm.includes('gym')) return 'fitness';
  if (norm.includes('book') || norm.includes('print') || norm.includes('stationery') || norm.includes('publish')) return 'books';
  if (norm.includes('toy') || norm.includes('game') || norm.includes('kid') || norm.includes('child')) return 'toys';

  return 'general';
}

/**
 * Gets a deep clone of the fallback template for the given category.
 */
export function getFallbackTemplate(category?: string): StoreBlueprint {
  const key = resolveCategoryKey(category);
  const template = FALLBACK_TEMPLATES[key] || FALLBACK_TEMPLATES.general;
  return JSON.parse(JSON.stringify(template));
}
