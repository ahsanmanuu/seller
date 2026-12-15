import { ThemeDefinition } from "./themeTypes.js";

export const THEME_CATALOG: ThemeDefinition[] = [
  // 1. Royal Jaipur Luxe
  {
    id: "royal-jaipur-luxe",
    name: "Royal Jaipur Luxe",
    vertical: "Indian Heritage & Brass Crafts",
    category: "HERITAGE_LUXE",
    tagline: "Timeless sovereign brassware, warm oil candlelight, and regal obsidian geometry.",
    description: "Deep obsidian canvas with electric emerald and saffron amber glow, crafted for heritage artisan guilds, GI-tagged crafts, and royal Indian decor.",
    author: "SellerHub Vendora Labs",
    version: "2.4.0",
    previewThumbnail: "https://lh3.googleusercontent.com/aida-public/AB6AXuCs6ePLDVbodhr5HwlRMBSwF1svrCsYSoaq6bW_cAy07IMZIEQrPtuBe2ufFdsabCK9vr8O-V0fDSKmbvdXzxvWHakcMTad3TwKdQaZOJ4fdM0GnCsaE7TLniWXmqEwWolxFLkTF1FDIzHSRVJ_wfMDMpKN-nrwPI2LJU3pZyX8y1ryceA0q77GTbSvrw1GKf0-OCCljR4ayrvyVdHMhHSq53rwDLCtOZam7GuIWbfY5d3nowHosnNOKNwYTvyRkN7xAKQ9xv-3D5Y",
    header: {
      style: "DOUBLE_TIER_LUXE",
      height: "h-20",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "Diwali Festive Guarantee: Guaranteed Delivery Before Dhanteras with GI Provenance",
        badge: "✨ FESTIVE EXCLUSIVE",
        bgColor: "#0a0e17",
        textColor: "#f59e0b"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "BADGE_HEAVY_TRUST",
      trustBadges: ["Govt GI Tagged Authentic", "100% Solid Brass Casting", "RuPay 0% No-Cost EMI", "BlueDart 24h Express"],
      copyrightText: "© 2026 ArtisanCrafts by Priya | Powered by SellerHub Bharat OS. GSTIN: 08AAACA1122D1ZP",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "SPLIT_BENTO",
      headline: "Sacred Metallurgy & Vendora Indian Metalwork",
      subheadline: "Hand-engraved Moradabad brassware, 5-wick Aarti deepams, and authentic Kashmiri textiles delivered straight from heritage artisan workshops.",
      badge: "JAIPUR GUILD EXCLUSIVE",
      heroImage: "https://lh3.googleusercontent.com/aida-public/AB6AXuBapJIX3bmYb9PT-laIlFZoSEmaOvepn5tXZrPlN-zIsM4eix5yl_NAAxm20sFbGiDZnVc8eE2nQ6jg8gjAcfiJBceZzIxToTssRer_hCCA40dLt03wRCu0SFgi-xvIIL6HRFClY70c_uNimF7nXOvUEz-FH9rYh4fVewWbqv6gawjrO3L4KLDp16AyNSnLcvgka7ZYGlC6LwXGjBgmY3MkHuEjhMgL44rp_NJcZ42sB4qMbMXd1mKyEOORKs8zahyo__YDXQpI3Wo",
      accentGlow: "rgba(16, 185, 129, 0.25)",
      ctaPrimary: { text: "Explore Heritage Collection", link: "#collection" },
      ctaSecondary: { text: "Verify GI Certificate", link: "#gi-verify" }
    },
    tags: {
      shape: "SERIF_WAX_STAMP",
      transform: "uppercase",
      letterSpacing: "0.08em",
      defaultBg: "rgba(245, 158, 11, 0.15)",
      defaultText: "#f59e0b",
      defaultBorder: "rgba(245, 158, 11, 0.4)"
    },
    offer: {
      style: "FESTIVE_TICKER",
      headline: "Diwali Special: Flat 30% Off on Heritage Bell Metal Brass",
      discountText: "Save up to ₹1,500 on checkout",
      couponCode: "DIWALI30",
      timerEnabled: true,
      timerTarget: "2026-11-01T00:00:00"
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-xl",
      cardBorder: "border border-outline-variant/60",
      imageAspect: "square",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 1999,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#10b981",
      primaryHover: "#059669",
      secondary: "#8b5cf6",
      accent: "#f59e0b",
      surfaceFloor: "#090d16",
      surfaceContainer: "#131927",
      surfaceLow: "#0f131c",
      surfaceHigh: "#1f2738",
      textPrimary: "#f8fafc",
      textMuted: "#94a3b8",
      border: "rgba(148, 163, 184, 0.15)",
      glowAccent: "#10b981",
      colorMode: "DARK"
    },
    typography: {
      headlineFont: "Space Grotesk",
      bodyFont: "Geist",
      accentFont: "JetBrains Mono",
      fontScale: "1.0",
      headlineTracking: "-0.02em",
      headlineWeight: "700"
    },
    icons: { style: "FILLED_DUOTONE" }
  },
  // 1b. Diwali Festive (Deep Gold, Brass Diya & Festive Mahotsav)
  {
    id: "diwali-festive",
    name: "Diwali Festive",
    vertical: "Festive Indian Heritage & Shubh Deepawali",
    category: "HERITAGE_LUXE",
    tagline: "Shimmering gold, deep terracotta diyas, and festive Mahotsav celebrations.",
    description: "Deep obsidian & amber glow with saffron gold highlights, crafted for festive puja brassware, handcrafted deepams, and festive gifting collections.",
    author: "SellerHub Vendora Labs",
    version: "2.4.0",
    previewThumbnail: "https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=800&q=80",
    header: {
      style: "DOUBLE_TIER_LUXE",
      height: "h-20",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "🪔 Shubh Deepawali & Diwali Mahotsav: Guaranteed Delivery Before Dhanteras with GI Provenance",
        badge: "✨ DIWALI EXCLUSIVE",
        bgColor: "#1a1005",
        textColor: "#fbbf24"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "BADGE_HEAVY_TRUST",
      trustBadges: ["Govt GI Tagged Authentic", "100% Solid Brass Casting", "RuPay 0% No-Cost EMI", "BlueDart 24h Express"],
      copyrightText: "© 2026 ArtisanCrafts by Priya | Powered by SellerHub Bharat OS. GSTIN: 08AAACA1122D1ZP",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "SPLIT_BENTO",
      headline: "Shubh Deepawali: Sacred Brass Diyas & Festive Zari Silks",
      subheadline: "Handcrafted 5-wick Aarti deepams, pure Moradabad bell metal, and festive gift boxes straight from heritage artisan workshops.",
      badge: "🪔 DIWALI MAHOTSAV • 30% OFF",
      heroImage: "https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=900&q=80",
      accentGlow: "rgba(245, 158, 11, 0.35)",
      ctaPrimary: { text: "Shop Festive Collection ↗", link: "#collection" },
      ctaSecondary: { text: "Verify GI Certificate ⚡", link: "#gi-verify" }
    },
    tags: {
      shape: "SERIF_WAX_STAMP",
      transform: "uppercase",
      letterSpacing: "0.08em",
      defaultBg: "rgba(245, 158, 11, 0.2)",
      defaultText: "#f59e0b",
      defaultBorder: "rgba(245, 158, 11, 0.5)"
    },
    offer: {
      style: "FESTIVE_TICKER",
      headline: "Diwali Mahotsav: Flat 30% Off on Heritage Bell Metal Brass",
      discountText: "Save up to ₹1,500 using code DIWALI30",
      couponCode: "DIWALI30",
      timerEnabled: true,
      timerTarget: "2026-11-05T00:00:00"
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-2xl",
      cardBorder: "border border-amber-500/30",
      imageAspect: "square",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 999,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#f59e0b",
      primaryHover: "#d97706",
      secondary: "#ea580c",
      accent: "#fbbf24",
      surfaceFloor: "#120c04",
      surfaceContainer: "#1e1408",
      surfaceLow: "#170f06",
      surfaceHigh: "#291b0b",
      textPrimary: "#fffbeb",
      textMuted: "#d97706",
      border: "rgba(245, 158, 11, 0.25)",
      glowAccent: "#f59e0b",
      colorMode: "DARK"
    },
    typography: {
      headlineFont: "Playfair Display",
      bodyFont: "Outfit",
      accentFont: "JetBrains Mono",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "FILLED_DUOTONE" }
  },

  // 2. Neo-Brutalist D2C
  {
    id: "neo-brutalist-d2c",
    name: "Neo-Brutalist Hype",
    vertical: "Gen-Z Apparel & Streetwear Drops",
    category: "STREETWEAR_HYPE",
    tagline: "Stark black & electric yellow, heavy 3px borders, and ultra-high velocity drops.",
    description: "High impact typography-first architecture with stark high-contrast borders, rapid countdown tickers, and instant 1-click checkout for streetwear and sneaker drops.",
    author: "Studio Brutal",
    version: "1.2.0",
    previewThumbnail: "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "COMMAND_BAR",
      height: "h-16",
      navigationAlign: "left",
      announcement: {
        enabled: true,
        text: "DROP 04 IS LIVE • 200 PIECES ONLY • WORLDWIDE SHIPPING",
        badge: "⚡ LIVE DROP",
        bgColor: "#facc15",
        textColor: "#000000"
      },
      showSearch: true,
      showPincode: false,
      showWishlist: true
    },
    footer: {
      layout: "MINIMAL_STRIP",
      trustBadges: ["Worldwide DHL Express", "Numbered Certificate", "Zero Restocks"],
      copyrightText: "© 2026 UNTITLED BRUTAL CO. ALL RIGHTS RESERVED.",
      showSocialIcons: true,
      showGstNumber: false
    },
    hero: {
      layout: "TYPOGRAPHY_BRUTALIST",
      headline: "RAW UNCOMPROMISING FORM FACTOR",
      subheadline: "Heavyweight 450 GSM French Terry cotton hoodies and technical modular cargo pants. No restocking. When it's gone, it's gone.",
      badge: "SEASON 04 // DROP",
      heroImage: "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=80",
      accentGlow: "#facc15",
      ctaPrimary: { text: "COP DROP NOW →", link: "#drop" },
      ctaSecondary: { text: "READ MANIFESTO", link: "#about" }
    },
    tags: {
      shape: "SHARP_RECTANGULAR",
      transform: "uppercase",
      letterSpacing: "0.1em",
      defaultBg: "#facc15",
      defaultText: "#000000",
      defaultBorder: "2px solid #000000"
    },
    offer: {
      style: "TOP_MARQUEE",
      headline: "FAST DROP: ORDER IN NEXT 10 MINS GET FREE BALACLAVA",
      discountText: "Use code: RAW10",
      couponCode: "RAW10",
      timerEnabled: true,
      timerTarget: "2026-10-31T23:59:59"
    },
    productDisplay: {
      layout: "HIGH_DENSITY_GRID",
      cardRadius: "rounded-none",
      cardBorder: "border-2 border-black",
      imageAspect: "portrait_4_5",
      hoverEffect: "minimal_shift",
      showQuickAdd: true,
      showWhatsAppBtn: false,
      showStarRating: false,
      showCodPill: false
    },
    cart: {
      style: "1_CLICK_FAST_MODAL",
      showFreeShippingProgress: false,
      freeShippingThreshold: 0,
      showDiscountInput: true,
      showUpsellCarousel: false
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#facc15",
      primaryHover: "#eab308",
      secondary: "#000000",
      accent: "#ef4444",
      surfaceFloor: "#ffffff",
      surfaceContainer: "#f4f4f5",
      surfaceLow: "#fafafa",
      surfaceHigh: "#e4e4e7",
      textPrimary: "#09090b",
      textMuted: "#71717a",
      border: "#000000",
      glowAccent: "#facc15",
      colorMode: "LIGHT"
    },
    typography: {
      headlineFont: "Space Grotesk",
      bodyFont: "JetBrains Mono",
      accentFont: "Space Mono",
      fontScale: "1.05",
      headlineTracking: "-0.04em",
      headlineWeight: "900"
    },
    icons: { style: "SHARP_GEOMETRIC" }
  },

  // 3. Nordic Japandi Minimal
  {
    id: "nordic-japandi-minimal",
    name: "Nordic Japandi Minimal",
    vertical: "Modern Ceramics & Sustainable Living",
    category: "MINIMAL_D2C",
    tagline: "Serene sand hues, warm linen textures, and quiet editorial space.",
    description: "An oasis of calm elegance with floating pill headers, warm oatmeal paper tones, and museum-grade whitespace designed for studio pottery and bespoke interior furniture.",
    author: "Copenhagen Design Guild",
    version: "1.8.0",
    previewThumbnail: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "FLOATING_PILL",
      height: "h-16",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "Complimentary Carbon-Neutral Delivery on Orders Over ₹3,000",
        badge: "CONSCIOUS LUXURY",
        bgColor: "#292524",
        textColor: "#e7e5e4"
      },
      showSearch: true,
      showPincode: false,
      showWishlist: true
    },
    footer: {
      layout: "EDITORIAL_STAMP",
      trustBadges: ["Hand-Thrown Stoneware", "Plastic-Free Packaging", "Fair Wage Certified"],
      copyrightText: "© 2026 Atelier Japandi. Thoughtfully crafted in harmony with nature.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "EDITORIAL_MAGAZINE",
      headline: "Objects of Quiet Beauty & Ritual",
      subheadline: "Each vessel is wheel-thrown by master potters using natural river clays, unglazed raw textures, and botanical ash glazes.",
      badge: "AUTUMN EQUINOX COLLECTION",
      heroImage: "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(168, 162, 158, 0.2)",
      ctaPrimary: { text: "View Vessels", link: "#catalog" },
      ctaSecondary: { text: "The Potter's Story", link: "#story" }
    },
    tags: {
      shape: "PILL_ROUNDED",
      transform: "capitalize",
      letterSpacing: "0.02em",
      defaultBg: "#e7e5e4",
      defaultText: "#44403c",
      defaultBorder: "1px solid #d6d3d1"
    },
    offer: {
      style: "COUNTDOWN_RIBBON",
      headline: "Studio Batch 12: Only 45 hand-thrown tea sets available",
      discountText: "10% gift on your first atelier order",
      couponCode: "JAPANDI10",
      timerEnabled: false
    },
    productDisplay: {
      layout: "MINIMAL_LOOKBOOK_2COL",
      cardRadius: "rounded-2xl",
      cardBorder: "border border-stone-200",
      imageAspect: "tall_3_4",
      hoverEffect: "scale_zoom",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: false
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 3000,
      showDiscountInput: true,
      showUpsellCarousel: false
    },
    checkout: {
      style: "EXPRESS_MINIMAL_SINGLE_PAGE",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#57534e",
      primaryHover: "#292524",
      secondary: "#a8a29e",
      accent: "#d97706",
      surfaceFloor: "#fafaf9",
      surfaceContainer: "#f5f5f4",
      surfaceLow: "#ffffff",
      surfaceHigh: "#e7e5e4",
      textPrimary: "#1c1917",
      textMuted: "#78716c",
      border: "#e7e5e4",
      glowAccent: "#a8a29e",
      colorMode: "LIGHT"
    },
    typography: {
      headlineFont: "Playfair Display",
      bodyFont: "Inter",
      accentFont: "Geist",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "600"
    },
    icons: { style: "MINIMAL_STROKE" }
  },

  // 4. Cyberpunk Gadgets
  {
    id: "cyberpunk-gadgets",
    name: "Cyberpunk Precision",
    vertical: "Mechanical Keyboards & Audio Tech",
    category: "TECH_CYBER",
    tagline: "Ultra-violet lasers, phosphor cyan telemetry, and CNC anodized aluminum.",
    description: "An electrifying dark theme inspired by Tokyo neon alleys and high-end mechanical keebs, featuring monospace telemetry, sound test audio players, and live switch stock tickers.",
    author: "Matrix Keebs Co",
    version: "3.0.1",
    previewThumbnail: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "COMMAND_BAR",
      height: "h-16",
      navigationAlign: "left",
      announcement: {
        enabled: true,
        text: "⚡ QMK / VIA COMPATIBLE • HOT-SWAP GATERON INK BLACK SWITCHES RESTOCKED",
        badge: "SYS.ONLINE",
        bgColor: "#030712",
        textColor: "#06b6d4"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "COLUMNS_4",
      trustBadges: ["1000Hz Polling Rate", "Full Anodized Aluminum 6063", "2-Year Hardware Warranty", "FedEx Express Priority"],
      copyrightText: "© 2026 CYBERPUNK LABS INC. ENCRYPTED TERMINAL PROTOCOL.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "3D_PRODUCT_STAGE",
      headline: "Engineered For Pure Acoustic Tactility",
      subheadline: "Gasket-mounted FR4 plates, poron foam dampeners, and double-shot PBT keycaps tuned for the deepest marbly thock.",
      badge: "CNC SERIES 08",
      heroImage: "https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(6, 182, 212, 0.35)",
      ctaPrimary: { text: "Build Your Board", link: "#configurator" },
      ctaSecondary: { text: "Listen to Sound Test", link: "#sound" }
    },
    tags: {
      shape: "NEON_GLOW_BORDER",
      transform: "uppercase",
      letterSpacing: "0.06em",
      defaultBg: "rgba(6, 182, 212, 0.1)",
      defaultText: "#06b6d4",
      defaultBorder: "1px solid #06b6d4"
    },
    offer: {
      style: "NEON_BADGE_BAR",
      headline: "CYBER LAUNCH: FREE COILED AVIATOR CABLE WITH ANY BASEBOARD",
      discountText: "Automatic discount at checkout",
      couponCode: "AVIATOR",
      timerEnabled: true,
      timerTarget: "2026-11-15T00:00:00"
    },
    productDisplay: {
      layout: "TECHNICAL_SPECS_ROW",
      cardRadius: "rounded-lg",
      cardBorder: "border border-cyan-500/30",
      imageAspect: "wide_16_9",
      hoverEffect: "border_glow",
      showQuickAdd: true,
      showWhatsAppBtn: false,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "STICKY_BOTTOM_DOCK",
      showFreeShippingProgress: true,
      freeShippingThreshold: 5000,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#06b6d4",
      primaryHover: "#0891b2",
      secondary: "#8b5cf6",
      accent: "#ec4899",
      surfaceFloor: "#030712",
      surfaceContainer: "#0f172a",
      surfaceLow: "#020617",
      surfaceHigh: "#1e293b",
      textPrimary: "#f8fafc",
      textMuted: "#64748b",
      border: "rgba(6, 182, 212, 0.25)",
      glowAccent: "#06b6d4",
      colorMode: "DARK"
    },
    typography: {
      headlineFont: "Space Grotesk",
      bodyFont: "JetBrains Mono",
      accentFont: "Space Mono",
      fontScale: "1.0",
      headlineTracking: "-0.03em",
      headlineWeight: "700"
    },
    icons: { style: "SHARP_GEOMETRIC" }
  },

  // 5. Vedic Ayurveda Botanicals
  {
    id: "vedic-ayurveda-botanicals",
    name: "Vedic Ayurveda Botanicals",
    vertical: "Herbal Skincare & Classical Wellness",
    category: "WELLNESS_AYURVEDA",
    tagline: "Cold-pressed Kumkumadi, Vedic botanicals, and golden saffron infusions.",
    description: "Holistic wellness sanctuary with sage green hues, terracotta accents, classical serif typography, and Ayurvedic dosha quiz integrations.",
    author: "AyurVeda Guild of Kerala",
    version: "2.0.0",
    previewThumbnail: "https://images.unsplash.com/photo-1608248597359-00994364402a?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "FLOATING_PILL",
      height: "h-16",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "Pure Kashmiri Kesar & 26 Wildcrafted Herbs • Certified AYUSH Premium Mark",
        badge: "🌿 100% ORGANIC",
        bgColor: "#14532d",
        textColor: "#bbf7d0"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "NEWSLETTER_HERO",
      trustBadges: ["AYUSH Premium Certified", "Cruelty-Free & Vegan", "Zero Parabens or Sulphates", "GMP Certified Facility"],
      copyrightText: "© 2026 AyurBotanica Organics. Rooted in Charaka Samhita traditions.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "SPLIT_BENTO",
      headline: "Sacred Herbology for Ageless Luminous Skin",
      subheadline: "Slow-infused according to 5,000-year-old Taila Paka Vidhi. Pure red gold saffron from Pampore with cold-pressed black sesame oil.",
      badge: "KUMKUMADI THAILAM",
      heroImage: "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(234, 179, 8, 0.25)",
      ctaPrimary: { text: "Discover Your Dosha", link: "#quiz" },
      ctaSecondary: { text: "Shop Classical Oils", link: "#oils" }
    },
    tags: {
      shape: "PILL_ROUNDED",
      transform: "uppercase",
      letterSpacing: "0.04em",
      defaultBg: "rgba(20, 83, 45, 0.15)",
      defaultText: "#15803d",
      defaultBorder: "1px solid rgba(20, 83, 45, 0.3)"
    },
    offer: {
      style: "FESTIVE_TICKER",
      headline: "Festive Ritual: Free Pure Rose Water Mist on all orders over ₹1,499",
      discountText: "Complimentary handcrafted brass spoon",
      couponCode: "VEDICGIFT",
      timerEnabled: false
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-2xl",
      cardBorder: "border border-emerald-900/20",
      imageAspect: "square",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 999,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#15803d",
      primaryHover: "#166534",
      secondary: "#b45309",
      accent: "#eab308",
      surfaceFloor: "#fcfdfa",
      surfaceContainer: "#f0fdf4",
      surfaceLow: "#ffffff",
      surfaceHigh: "#dcfce7",
      textPrimary: "#14532d",
      textMuted: "#4b5563",
      border: "#d1fae5",
      glowAccent: "#15803d",
      colorMode: "LIGHT"
    },
    typography: {
      headlineFont: "Cinzel",
      bodyFont: "Plus Jakarta Sans",
      accentFont: "Geist",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "ROUNDED_FRIENDLY" }
  },

  // 6. Streetwear Midnight Drop
  {
    id: "streetwear-midnight-drop",
    name: "Midnight Drop",
    vertical: "Sneakers & Limited Hype Apparel",
    category: "STREETWEAR_HYPE",
    tagline: "Pitch black, neon lime hits, and high-adrenaline limited inventory queues.",
    description: "Engineered for hype sneaker raffles and flash streetwear sales with live queue waiting rooms, real-time inventory counter, and instant Apple Pay / GPay trigger.",
    author: "Tokyo Hype Lab",
    version: "2.1.0",
    previewThumbnail: "https://images.unsplash.com/photo-1556906781-9a412961c28c?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "STICKY_BLUR",
      height: "h-16",
      navigationAlign: "left",
      announcement: {
        enabled: true,
        text: "🔥 FLASH DROP: AIR RECON HIGH OREO • MAXIMUM 1 PAIR PER CUSTOMER",
        badge: "RAFFLE LIVE",
        bgColor: "#18181b",
        textColor: "#84cc16"
      },
      showSearch: true,
      showPincode: false,
      showWishlist: true
    },
    footer: {
      layout: "MINIMAL_STRIP",
      trustBadges: ["100% Authenticity Guarantee", "Verified Deadstock", "Discreet Courier Packing"],
      copyrightText: "© 2026 MIDNIGHT CORP. SNEAKER DIVISION.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "FULL_BLEED_CAROUSEL",
      headline: "VELOCITY ARCHITECTURE // 004",
      subheadline: "Carbon-fiber shank plates, reflective 3M overlays, and custom molded vibram soles engineered for city sprinting.",
      badge: "LIMITED EDITION // 350 PAIRS",
      heroImage: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(132, 204, 22, 0.3)",
      ctaPrimary: { text: "ENTER RAFFLE", link: "#raffle" },
      ctaSecondary: { text: "VIEW SPEC SHEET", link: "#specs" }
    },
    tags: {
      shape: "SHARP_RECTANGULAR",
      transform: "uppercase",
      letterSpacing: "0.08em",
      defaultBg: "#84cc16",
      defaultText: "#000000",
      defaultBorder: "none"
    },
    offer: {
      style: "COUNTDOWN_RIBBON",
      headline: "QUEUE CLOSES IN 14 MINUTES • 12 SIZES REMAINING",
      discountText: "Fast checkout enabled",
      couponCode: "FASTDROP",
      timerEnabled: true,
      timerTarget: "2026-10-30T18:00:00"
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-xl",
      cardBorder: "border border-zinc-800",
      imageAspect: "square",
      hoverEffect: "scale_zoom",
      showQuickAdd: true,
      showWhatsAppBtn: false,
      showStarRating: false,
      showCodPill: false
    },
    cart: {
      style: "STICKY_BOTTOM_DOCK",
      showFreeShippingProgress: false,
      freeShippingThreshold: 0,
      showDiscountInput: true,
      showUpsellCarousel: false
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#84cc16",
      primaryHover: "#65a30d",
      secondary: "#3f3f46",
      accent: "#f43f5e",
      surfaceFloor: "#09090b",
      surfaceContainer: "#18181b",
      surfaceLow: "#0c0a09",
      surfaceHigh: "#27272a",
      textPrimary: "#fafafa",
      textMuted: "#a1a1aa",
      border: "rgba(255, 255, 255, 0.1)",
      glowAccent: "#84cc16",
      colorMode: "DARK"
    },
    typography: {
      headlineFont: "Outfit",
      bodyFont: "JetBrains Mono",
      accentFont: "Space Grotesk",
      fontScale: "1.05",
      headlineTracking: "-0.03em",
      headlineWeight: "800"
    },
    icons: { style: "SHARP_GEOMETRIC" }
  },

  // 7. Gourmet Organic Spice
  {
    id: "gourmet-organic-spice",
    name: "Gourmet Terroir & Spices",
    vertical: "Single-Estate Spices & Artisanal Honey",
    category: "FOOD_GOURMET",
    tagline: "Wayanad black pepper, Coorg cardamom, and cold-pressed single estate oils.",
    description: "Earthy, rich culinary aesthetic with split-center header, harvest origin maps, and FSSAI certified lab report cards for high-end epicurean pantry stores.",
    author: "Malabar Spice Guild",
    version: "1.6.0",
    previewThumbnail: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "SPLIT_CENTER_LOGO",
      height: "h-20",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "Winter Harvest 2026 Black Pepper & Kashmiri Saffron Now Shipped Daily",
        badge: "🌶️ FRESH CROP",
        bgColor: "#451a03",
        textColor: "#fef3c7"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "COLUMNS_4",
      trustBadges: ["100% Single Estate", "FSSAI A+ Certified", "Pesticide-Free Lab Tested", "Nitrogen Flushed Jars"],
      copyrightText: "© 2026 Malabar Terroir Co. Direct farmer partnership across Kerala & Karnataka.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "SPLIT_BENTO",
      headline: "Pure Volatile Oils & Mountain Harvested Aroma",
      subheadline: "Hand-plucked high-altitude Tellicherry garbled black pepper with 4.5% natural piperine content. Grown in shade-grown biodynamic estates.",
      badge: "WAYANAD SINGLE ORIGIN",
      heroImage: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(217, 119, 6, 0.25)",
      ctaPrimary: { text: "Order Whole Spices", link: "#spices" },
      ctaSecondary: { text: "Download Lab Certificate", link: "#lab" }
    },
    tags: {
      shape: "SERIF_WAX_STAMP",
      transform: "uppercase",
      letterSpacing: "0.05em",
      defaultBg: "rgba(217, 119, 6, 0.15)",
      defaultText: "#b45309",
      defaultBorder: "1px solid #d97706"
    },
    offer: {
      style: "FESTIVE_TICKER",
      headline: "Harvest Festival: Free 50g Glass Jar of Coorg Cardamom on orders over ₹1,999",
      discountText: "Use coupon: HARVEST",
      couponCode: "HARVEST",
      timerEnabled: false
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-xl",
      cardBorder: "border border-amber-900/20",
      imageAspect: "square",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 1499,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#b45309",
      primaryHover: "#92400e",
      secondary: "#15803d",
      accent: "#d97706",
      surfaceFloor: "#fefce8",
      surfaceContainer: "#fef9c3",
      surfaceLow: "#ffffff",
      surfaceHigh: "#fef08a",
      textPrimary: "#451a03",
      textMuted: "#78716c",
      border: "#fde047",
      glowAccent: "#b45309",
      colorMode: "LIGHT"
    },
    typography: {
      headlineFont: "Playfair Display",
      bodyFont: "Geist",
      accentFont: "JetBrains Mono",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "VINTAGE_SERIF" }
  },

  // 8. Fine Jewelry Solitaire
  {
    id: "fine-jewelry-solitaire",
    name: "Fine Jewelry Solitaire",
    vertical: "High Diamonds, Polki & Gold Heirlooms",
    category: "JEWELRY_GLAM",
    tagline: "IGI certified diamonds, hallmarked 22K yellow gold, and obsidian vitrine display.",
    description: "The pinnacle of luxury with dark velvety charcoal backdrop, champagne gold serif accents, certificate verification modal, and insured safe transit dispatch.",
    author: "Zaveri Vendora Labs",
    version: "2.8.0",
    previewThumbnail: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "DOUBLE_TIER_LUXE",
      height: "h-20",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "BIS 916 Hallmarked Gold & IGI Certified Natural Diamonds • Fully Insured Doorstep Delivery",
        badge: "💎 HERITAGE JEWELLER",
        bgColor: "#0f172a",
        textColor: "#fef08a"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "BADGE_HEAVY_TRUST",
      trustBadges: ["BIS Hallmarked 22K/18K Gold", "IGI & GIA Certified Diamonds", "100% Lifetime Buyback Guarantee", "Armored Vault Doorstep Courier"],
      copyrightText: "© 2026 Royal Solitaire Heirlooms. Master Karigars Since 1948.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "EDITORIAL_MAGAZINE",
      headline: "Heirlooms Cast For Generations of Royalty",
      subheadline: "Hand-set uncut Polki chokers, certified VVS1 solitaires, and intricately filigreed temple necklaces forged in sovereign 22K gold.",
      badge: "THE NIZAM POLKI COLLECTION",
      heroImage: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(250, 204, 21, 0.3)",
      ctaPrimary: { text: "Book Private Viewing", link: "#consult" },
      ctaSecondary: { text: "Verify IGI Certificate", link: "#verify" }
    },
    tags: {
      shape: "SERIF_WAX_STAMP",
      transform: "uppercase",
      letterSpacing: "0.1em",
      defaultBg: "rgba(250, 204, 21, 0.15)",
      defaultText: "#facc15",
      defaultBorder: "1px solid rgba(250, 204, 21, 0.4)"
    },
    offer: {
      style: "COUNTDOWN_RIBBON",
      headline: "Festive Gold Rate Lock: 0% Making Charges on First 50 Solitaire Orders",
      discountText: "Certified IGI report with every order",
      couponCode: "SOLITAIRE",
      timerEnabled: true,
      timerTarget: "2026-11-05T00:00:00"
    },
    productDisplay: {
      layout: "MINIMAL_LOOKBOOK_2COL",
      cardRadius: "rounded-lg",
      cardBorder: "border border-amber-500/20",
      imageAspect: "tall_3_4",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: false
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 50000,
      showDiscountInput: true,
      showUpsellCarousel: false
    },
    checkout: {
      style: "3_STEP_ACCORDION",
      primaryGateway: "BHARAT_UPI",
      requireOtp: true
    },
    colors: {
      primary: "#facc15",
      primaryHover: "#eab308",
      secondary: "#f59e0b",
      accent: "#38bdf8",
      surfaceFloor: "#090d16",
      surfaceContainer: "#111827",
      surfaceLow: "#0b0f19",
      surfaceHigh: "#1f2937",
      textPrimary: "#f8fafc",
      textMuted: "#94a3b8",
      border: "rgba(250, 204, 21, 0.2)",
      glowAccent: "#facc15",
      colorMode: "DARK"
    },
    typography: {
      headlineFont: "Playfair Display",
      bodyFont: "Inter",
      accentFont: "JetBrains Mono",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "VINTAGE_SERIF" }
  },

  // 9. Bharat Fast Bazaar
  {
    id: "bharat-fast-bazaar",
    name: "Bharat Fast Bazaar",
    vertical: "Tier 2/3 Multi-Category Mega Marketplace",
    category: "BHARAT_FAST",
    tagline: "Vernacular Hinglish friendly, Flipkart-style speed, and COD-first trust.",
    description: "Built for massive conversion across Tier 2 and Tier 3 cities with sticky top search bar, Hindi audio search buttons, zero-cost RuPay EMI pills, and WhatsApp direct ordering.",
    author: "Bharat Commerce Lab",
    version: "3.2.0",
    previewThumbnail: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "DOUBLE_TIER_LUXE",
      height: "h-20",
      navigationAlign: "left",
      announcement: {
        enabled: true,
        text: "⚡ FESTIVE DHAMAKA: CASH ON DELIVERY AVAILABLE • 7-DIN MEIN ASANI SE RETURN",
        badge: "दिवाली सेल",
        bgColor: "#2563eb",
        textColor: "#ffffff"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "COLUMNS_4",
      trustBadges: ["100% Asli Samaan", "Cash on Delivery Available", "Aasan Return & Refund", "24x7 Customer Help"],
      copyrightText: "© 2026 Bharat Fast Bazaar. Digital India Swadeshi Platform.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "FULL_BLEED_CAROUSEL",
      headline: "Festive Mega Sale: Seedha Karkhane Se Ghar Tak",
      subheadline: "Factory price par electronics, festive decor aur kitchen appliances. Har order par guaranteed delivery aur WhatsApp update.",
      badge: "UP TO 70% OFF",
      heroImage: "https://images.unsplash.com/photo-1607083206869-4c7672e72a8a?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(37, 99, 235, 0.3)",
      ctaPrimary: { text: "Abhi Kharidein →", link: "#deals" },
      ctaSecondary: { text: "WhatsApp Order Karein", link: "#whatsapp" }
    },
    tags: {
      shape: "PILL_ROUNDED",
      transform: "uppercase",
      letterSpacing: "0.02em",
      defaultBg: "#2563eb",
      defaultText: "#ffffff",
      defaultBorder: "none"
    },
    offer: {
      style: "FESTIVE_TICKER",
      headline: "Dhamaka Deal: Extra ₹200 off on first UPI payment with code BHARAT200",
      discountText: "Sabhi pincodes par free delivery",
      couponCode: "BHARAT200",
      timerEnabled: true,
      timerTarget: "2026-11-04T00:00:00"
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-lg",
      cardBorder: "border border-slate-200",
      imageAspect: "square",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 499,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#2563eb",
      primaryHover: "#1d4ed8",
      secondary: "#ea580c",
      accent: "#16a34a",
      surfaceFloor: "#f8fafc",
      surfaceContainer: "#ffffff",
      surfaceLow: "#f1f5f9",
      surfaceHigh: "#e2e8f0",
      textPrimary: "#0f172a",
      textMuted: "#64748b",
      border: "#e2e8f0",
      glowAccent: "#2563eb",
      colorMode: "LIGHT"
    },
    typography: {
      headlineFont: "Plus Jakarta Sans",
      bodyFont: "Geist",
      accentFont: "JetBrains Mono",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "ROUNDED_FRIENDLY" }
  },

  // 10. Artisan Coffee Roastery
  {
    id: "artisan-coffee-roastery",
    name: "Artisan Coffee Roastery",
    vertical: "Specialty Coffee & Pour-Over Gear",
    category: "FOOD_GOURMET",
    tagline: "Roasted on order, Chikmagalur single origin, and precision extraction profiles.",
    description: "Designed for craft specialty roasters with roast-level sliders, tasting note flavor wheels, brewing guide calculators, and subscription repeat ordering.",
    author: "Bean & Brew Lab",
    version: "1.5.0",
    previewThumbnail: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "STICKY_BLUR",
      height: "h-16",
      navigationAlign: "left",
      announcement: {
        enabled: true,
        text: "Roasted Fresh Every Tuesday & Friday • Free Shipping Across India",
        badge: "☕ FRESH ROAST",
        bgColor: "#292524",
        textColor: "#fdba74"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "COLUMNS_4",
      trustBadges: ["100% Arabica Specialty Grade", "Elevation: 1,450m ASL", "Direct Trade With Farmers", "Freshness Valve Pouches"],
      copyrightText: "© 2026 Western Ghats Roastery. Roasted with love in Bengaluru.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "SPLIT_BENTO",
      headline: "Single-Origin Beans From High-Altitude Mist Estates",
      subheadline: "Washed process Catimor & S795 with tasting notes of wild orange blossom, dark cocoa 80%, and toasted macadamia nut.",
      badge: "ESTATE BATCH 88",
      heroImage: "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(249, 115, 22, 0.25)",
      ctaPrimary: { text: "Choose Your Roast", link: "#beans" },
      ctaSecondary: { text: "Start Subscription (15% Off)", link: "#subscribe" }
    },
    tags: {
      shape: "PILL_ROUNDED",
      transform: "capitalize",
      letterSpacing: "0.02em",
      defaultBg: "rgba(249, 115, 22, 0.15)",
      defaultText: "#ea580c",
      defaultBorder: "1px solid rgba(249, 115, 22, 0.3)"
    },
    offer: {
      style: "STICKY_BOTTOM_DRAWER",
      headline: "Try 3 Origins: Sample Tasting Pack at ₹699 with free V60 filters",
      discountText: "Fresh ground to your brewing style",
      couponCode: "ROASTFIRST",
      timerEnabled: false
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-xl",
      cardBorder: "border border-stone-800",
      imageAspect: "square",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 999,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#ea580c",
      primaryHover: "#c2410c",
      secondary: "#78716c",
      accent: "#f59e0b",
      surfaceFloor: "#1c1917",
      surfaceContainer: "#292524",
      surfaceLow: "#141210",
      surfaceHigh: "#44403c",
      textPrimary: "#fafaf9",
      textMuted: "#a8a29e",
      border: "rgba(255, 255, 255, 0.1)",
      glowAccent: "#ea580c",
      colorMode: "DARK"
    },
    typography: {
      headlineFont: "Space Grotesk",
      bodyFont: "Geist",
      accentFont: "JetBrains Mono",
      fontScale: "1.0",
      headlineTracking: "-0.02em",
      headlineWeight: "700"
    },
    icons: { style: "MINIMAL_STROKE" }
  },

  // 11. Temple Puja Samagri
  {
    id: "temple-puja-samagri",
    name: "Temple Puja Samagri",
    vertical: "Devotional Goods, Pure Camphor & Murtis",
    category: "HERITAGE_LUXE",
    tagline: "Bhimseni camphor, pure cow ghee, and Ashtadhatu temple sanctum craft.",
    description: "Sacred devotion aesthetic with auspicious vermillion, turmeric ochre, shloka banners, and festive muhurat delivery timers.",
    author: "Kashi Sanctum Guild",
    version: "2.1.0",
    previewThumbnail: "https://images.unsplash.com/photo-1609137144822-452f442b3fc2?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "DOUBLE_TIER_LUXE",
      height: "h-20",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "ॐ शुचिः शुद्धं च • 100% Pure Bhimseni Camphor & Cow Desi Ghee Diyas",
        badge: "पवित्र सामग्री",
        bgColor: "#7f1d1d",
        textColor: "#fef08a"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "BADGE_HEAVY_TRUST",
      trustBadges: ["100% Shudh Desi Ghee", "Bhimseni Edible Grade Kapoor", "Vedic Temple Quality", "Auspicious Muhurat Dispatch"],
      copyrightText: "© 2026 Kashi Pavitra Bhandar. Dedicated to spiritual purity.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "SPLIT_BENTO",
      headline: "Authentic Vedic Samagri For Your Sacred Home Temple",
      subheadline: "Hand-rolled sandalwood dhoop sticks, sacred Ganga jal from Gangotri, and heavy brass puja thalis engraved with Gayatri Mantra.",
      badge: "KASHI SANCTUM PUROHIT CHOICE",
      heroImage: "https://images.unsplash.com/photo-1609137144822-452f442b3fc2?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(239, 68, 68, 0.25)",
      ctaPrimary: { text: "Order Diwali Puja Kit", link: "#kits" },
      ctaSecondary: { text: "View Purity Certificate", link: "#purity" }
    },
    tags: {
      shape: "SERIF_WAX_STAMP",
      transform: "uppercase",
      letterSpacing: "0.05em",
      defaultBg: "rgba(239, 68, 68, 0.15)",
      defaultText: "#dc2626",
      defaultBorder: "1px solid rgba(239, 68, 68, 0.4)"
    },
    offer: {
      style: "FESTIVE_TICKER",
      headline: "Navratri & Diwali Box: 21 Sacred Items in Brass Box for ₹1,299",
      discountText: "Guaranteed Muhurat Delivery",
      couponCode: "SHUBH30",
      timerEnabled: true,
      timerTarget: "2026-11-01T18:00:00"
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-xl",
      cardBorder: "border border-amber-800/30",
      imageAspect: "square",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 999,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#dc2626",
      primaryHover: "#b91c1c",
      secondary: "#f59e0b",
      accent: "#ea580c",
      surfaceFloor: "#fffbeb",
      surfaceContainer: "#fef3c7",
      surfaceLow: "#ffffff",
      surfaceHigh: "#fde68a",
      textPrimary: "#7f1d1d",
      textMuted: "#78716c",
      border: "#fde68a",
      glowAccent: "#dc2626",
      colorMode: "LIGHT"
    },
    typography: {
      headlineFont: "Playfair Display",
      bodyFont: "Plus Jakarta Sans",
      accentFont: "JetBrains Mono",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "VINTAGE_SERIF" }
  },

  // 12. Active Sports Pro
  {
    id: "active-sports-pro",
    name: "Active Sports Pro",
    vertical: "Athletic Performance & Fitness Gear",
    category: "MINIMAL_D2C",
    tagline: "High-compression fabrics, carbon plating, and Olympic-grade workout gear.",
    description: "High energy performance aesthetic with carbon slate, hyper orange highlights, technical sizing guides, and sweat-wicking spec callouts.",
    author: "Endurance Dynamics",
    version: "1.4.0",
    previewThumbnail: "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "STICKY_BLUR",
      height: "h-16",
      navigationAlign: "left",
      announcement: {
        enabled: true,
        text: "⚡ FREE EXCHANGES & 30-DAY SWEAT-TEST GUARANTEE ON ALL RUNNING SHORTS",
        badge: "PRO ATHLETE",
        bgColor: "#ea580c",
        textColor: "#ffffff"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "COLUMNS_4",
      trustBadges: ["4-Way Ultra Stretch", "Anti-Odor Silver Infused", "Tested By Marathoners", "Seamless Laser Bonded"],
      copyrightText: "© 2026 KINETIC ATHLETICS. FOR UNSTOPPABLE BODIES.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "FULL_BLEED_CAROUSEL",
      headline: "Engineered For The Final Kilometre",
      subheadline: "Featherlight 78g ripstop race-day singlets with laser-cut ventilation zones designed to eliminate chafing under intense humidity.",
      badge: "SUB-3 MARATHON LAB",
      heroImage: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(234, 88, 12, 0.3)",
      ctaPrimary: { text: "Shop Marathon Edit", link: "#running" },
      ctaSecondary: { text: "Size & Fit Guide", link: "#size" }
    },
    tags: {
      shape: "SHARP_RECTANGULAR",
      transform: "uppercase",
      letterSpacing: "0.06em",
      defaultBg: "#ea580c",
      defaultText: "#ffffff",
      defaultBorder: "none"
    },
    offer: {
      style: "NEON_BADGE_BAR",
      headline: "MARATHON SEASON: 20% OFF ON COMPRESSION SETS WITH CODE STRIDE20",
      discountText: "Free hydration flask with every order",
      couponCode: "STRIDE20",
      timerEnabled: true,
      timerTarget: "2026-11-20T00:00:00"
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-lg",
      cardBorder: "border border-zinc-800",
      imageAspect: "portrait_4_5",
      hoverEffect: "scale_zoom",
      showQuickAdd: true,
      showWhatsAppBtn: false,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 1499,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#ea580c",
      primaryHover: "#c2410c",
      secondary: "#0284c7",
      accent: "#facc15",
      surfaceFloor: "#09090b",
      surfaceContainer: "#18181b",
      surfaceLow: "#0c0a09",
      surfaceHigh: "#27272a",
      textPrimary: "#fafafa",
      textMuted: "#a1a1aa",
      border: "rgba(255, 255, 255, 0.12)",
      glowAccent: "#ea580c",
      colorMode: "DARK"
    },
    typography: {
      headlineFont: "Space Grotesk",
      bodyFont: "Inter",
      accentFont: "JetBrains Mono",
      fontScale: "1.05",
      headlineTracking: "-0.03em",
      headlineWeight: "800"
    },
    icons: { style: "SHARP_GEOMETRIC" }
  },

  // 13. Indie Bookstore & Press
  {
    id: "indie-bookstore-press",
    name: "Indie Bookstore & Press",
    vertical: "Curated Literature & Independent Zines",
    category: "HERITAGE_LUXE",
    tagline: "Deckle-edged paper, letterpress prints, and thoughtful reader essays.",
    description: "An intimate literary salon with warm book-paper background, deep ink navy text, author pull quotes, and chapter excerpt sample drawers.",
    author: "Bibliophile Collective",
    version: "1.3.0",
    previewThumbnail: "https://images.unsplash.com/photo-1507842229450-7990c33c3724?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "MINIMAL_TRANSPARENT",
      height: "h-20",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "Curated First Editions & Signed Author Copies • Free Silk Ribbon Bookmark",
        badge: "📖 INDIE PRESS",
        bgColor: "#1e1b4b",
        textColor: "#e0e7ff"
      },
      showSearch: true,
      showPincode: false,
      showWishlist: true
    },
    footer: {
      layout: "EDITORIAL_STAMP",
      trustBadges: ["Hand-Packed in Recycled Cardboard", "Acid-Free Archival Paper", "Independent Authors Direct", "Hand-Stamped Ex Libris"],
      copyrightText: "© 2026 The Reader's Gazette. Celebrating the tactile art of the physical codex.",
      showSocialIcons: true,
      showGstNumber: false
    },
    hero: {
      layout: "EDITORIAL_MAGAZINE",
      headline: "Stories That Reshape The Boundaries of Wonder",
      subheadline: "Hand-set letterpress poetry, translated post-colonial fiction, and collectible hardcover editions from independent voices worldwide.",
      badge: "OCTOBER BOOK OF THE MONTH",
      heroImage: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(99, 102, 241, 0.2)",
      ctaPrimary: { text: "Read Sample Chapter", link: "#excerpt" },
      ctaSecondary: { text: "Browse All Editions", link: "#catalog" }
    },
    tags: {
      shape: "PILL_ROUNDED",
      transform: "none",
      letterSpacing: "0.01em",
      defaultBg: "#e0e7ff",
      defaultText: "#3730a3",
      defaultBorder: "1px solid #c7d2fe"
    },
    offer: {
      style: "FLOATING_COUPON_CARD",
      headline: "Book Club Special: 3 Curated Novels for ₹999 with Custom Bookplates",
      discountText: "Hand-wrapped in artisanal brown kraft paper",
      couponCode: "READERCLUB",
      timerEnabled: false
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-lg",
      cardBorder: "border border-stone-200",
      imageAspect: "tall_3_4",
      hoverEffect: "scale_zoom",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: false
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 999,
      showDiscountInput: true,
      showUpsellCarousel: false
    },
    checkout: {
      style: "EXPRESS_MINIMAL_SINGLE_PAGE",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#3730a3",
      primaryHover: "#312e81",
      secondary: "#0284c7",
      accent: "#b45309",
      surfaceFloor: "#fafaf9",
      surfaceContainer: "#f5f5f4",
      surfaceLow: "#ffffff",
      surfaceHigh: "#e7e5e4",
      textPrimary: "#0f172a",
      textMuted: "#64748b",
      border: "#e2e8f0",
      glowAccent: "#3730a3",
      colorMode: "LIGHT"
    },
    typography: {
      headlineFont: "Playfair Display",
      bodyFont: "Geist",
      accentFont: "Space Mono",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "VINTAGE_SERIF" }
  },

  // 14. Modern Baby & Nursery
  {
    id: "modern-baby-nursery",
    name: "Modern Baby & Nursery",
    vertical: "Organic Cotton Apparel & Wooden Toys",
    category: "MINIMAL_D2C",
    tagline: "GOTS certified organic cotton, toxin-free beechwood, and soft cloud hues.",
    description: "A reassuring, gentle baby aesthetic with rounded marshmallow cards, certified child-safe badges, age-milestone filters, and baby shower gift registries.",
    author: "Nordic Nursery Co",
    version: "1.2.0",
    previewThumbnail: "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "STICKY_BLUR",
      height: "h-16",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "👶 GOTS Certified Organic Cotton • 100% Chemical & Chemical-Bleach Free",
        badge: "CERTIFIED SAFE",
        bgColor: "#fef3c7",
        textColor: "#92400e"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "COLUMNS_4",
      trustBadges: ["GOTS 100% Organic Cotton", "Natural Food-Grade Dyes", "Zero Sharp Edges Tested", "Sterile Seal Packaging"],
      copyrightText: "© 2026 Little Sprout Organics. Safe beginnings for tiny humans.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "SPLIT_BENTO",
      headline: "The Softest Hugs For Newborn Tender Skin",
      subheadline: "Breathable ribbed organic rompers, hand-sanded non-splinter beechwood teething rings, and botanical pastel nursery bedding.",
      badge: "NEWBORN ESSENTIALS",
      heroImage: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(251, 191, 36, 0.2)",
      ctaPrimary: { text: "Shop Hospital Bag Kit", link: "#kit" },
      ctaSecondary: { text: "Create Baby Registry", link: "#registry" }
    },
    tags: {
      shape: "PILL_ROUNDED",
      transform: "none",
      letterSpacing: "0.01em",
      defaultBg: "#fef3c7",
      defaultText: "#b45309",
      defaultBorder: "none"
    },
    offer: {
      style: "FESTIVE_TICKER",
      headline: "Welcome Baby: Flat 20% Off on All Onesie Multi-Packs with code BABYLOVE",
      discountText: "Free organic cotton swaddle wrap included",
      couponCode: "BABYLOVE",
      timerEnabled: false
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-3xl",
      cardBorder: "border border-amber-100",
      imageAspect: "square",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 999,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#d97706",
      primaryHover: "#b45309",
      secondary: "#0284c7",
      accent: "#f472b6",
      surfaceFloor: "#fffbeb",
      surfaceContainer: "#ffffff",
      surfaceLow: "#fefce8",
      surfaceHigh: "#fef3c7",
      textPrimary: "#451a03",
      textMuted: "#78716c",
      border: "#fed7aa",
      glowAccent: "#d97706",
      colorMode: "LIGHT"
    },
    typography: {
      headlineFont: "Plus Jakarta Sans",
      bodyFont: "Geist",
      accentFont: "JetBrains Mono",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "ROUNDED_FRIENDLY" }
  },

  // 15. Cosmetic Glam Studio
  {
    id: "cosmetic-glam-studio",
    name: "Cosmetic Glam Studio",
    vertical: "Clean Beauty, Lipsticks & Velvet Serums",
    category: "JEWELRY_GLAM",
    tagline: "Ultra-hydrating hyaluronic acids, velvet pigments, and clean beauty glow.",
    description: "Sensual luxury beauty theme featuring shade swatch pickers, camera AR try-on hooks, before/after comparison sliders, and dermatologically tested badges.",
    author: "Parisian Glow Studio",
    version: "2.3.0",
    previewThumbnail: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "MINIMAL_TRANSPARENT",
      height: "h-16",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "✨ 100% VEGAN & CRUELTY-FREE • FREE MINI GLOW OIL WITH ANY ORDER OVER ₹1,200",
        badge: "CLEAN BEAUTY",
        bgColor: "#831843",
        textColor: "#fbcfe8"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "NEWSLETTER_HERO",
      trustBadges: ["PETA Approved Vegan", "Dermatologist Tested", "Non-Comedogenic", "Recyclable Glass Packaging"],
      copyrightText: "© 2026 Maison de Glamour. High-performance clean cosmetics.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "EDITORIAL_MAGAZINE",
      headline: "Velvet Melts Into Luminous Second Skin",
      subheadline: "Formulated with French cold-pressed plum oil, botanical squalane, and micro-milled minerals for weightless 16-hour hydration.",
      badge: "THE NUDE OBSESSION",
      heroImage: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(219, 39, 119, 0.25)",
      ctaPrimary: { text: "Find Your Shade", link: "#shades" },
      ctaSecondary: { text: "Try Virtual Camera", link: "#tryon" }
    },
    tags: {
      shape: "PILL_ROUNDED",
      transform: "uppercase",
      letterSpacing: "0.05em",
      defaultBg: "rgba(219, 39, 119, 0.15)",
      defaultText: "#db2777",
      defaultBorder: "1px solid rgba(219, 39, 119, 0.3)"
    },
    offer: {
      style: "FESTIVE_TICKER",
      headline: "Festive Glam Duo: Buy 1 Velvet Lipstick Get Hydrating Lip Oil at 50% Off",
      discountText: "Use code: VELVET50",
      couponCode: "VELVET50",
      timerEnabled: true,
      timerTarget: "2026-11-08T00:00:00"
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-2xl",
      cardBorder: "border border-pink-100",
      imageAspect: "portrait_4_5",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "FLOATING_POPOVER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 999,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#db2777",
      primaryHover: "#be185d",
      secondary: "#be123c",
      accent: "#f59e0b",
      surfaceFloor: "#fdf2f8",
      surfaceContainer: "#ffffff",
      surfaceLow: "#fce7f3",
      surfaceHigh: "#fbcfe8",
      textPrimary: "#831843",
      textMuted: "#6b7280",
      border: "#fbcfe8",
      glowAccent: "#db2777",
      colorMode: "LIGHT"
    },
    typography: {
      headlineFont: "Playfair Display",
      bodyFont: "Plus Jakarta Sans",
      accentFont: "Geist",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "ROUNDED_FRIENDLY" }
  },

  // 16. B2B Industrial Supply
  {
    id: "b2b-industrial-supply",
    name: "B2B Industrial Supply",
    vertical: "CNC Tooling, Fasteners & Factory Spares",
    category: "B2B_INDUSTRIAL",
    tagline: "Bulk tier pricing, GST e-invoicing, and DIN/ISO dimensional specs.",
    description: "High-density technical procurement portal with bulk price discount matrices, GSTIN tax input credit calculators, downloadable CAD step files, and RFQ quote generators.",
    author: "Industrial Bharat OS",
    version: "2.0.0",
    previewThumbnail: "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "COMMAND_BAR",
      height: "h-16",
      navigationAlign: "left",
      announcement: {
        enabled: true,
        text: "⚡ 100% GST INPUT TAX CREDIT • 30-DAY CREDIT TERMS FOR MSME REGISTERED BUYERS",
        badge: "B2B DIRECT",
        bgColor: "#0f172a",
        textColor: "#38bdf8"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: false
    },
    footer: {
      layout: "COLUMNS_4",
      trustBadges: ["ISO 9001:2015 Certified", "GST e-Invoice Automated IRN", "Bulk Pallet Freight SLA", "3.1 Material Test Reports"],
      copyrightText: "© 2026 Vendora Industrial Supply Ltd. Serving 40,000+ Indian Manufacturing MSMEs.",
      showSocialIcons: false,
      showGstNumber: true
    },
    hero: {
      layout: "MINIMAL_HERO_GRID",
      headline: "Zero-Latency Industrial MRO & Carbide Cutting Tools",
      subheadline: "Solid carbide endmills, high-tensile Grade 8.8 hex fasteners, and pneumatic fittings dispatched same-day from Pune & Manesar warehouses.",
      badge: "ISO 9001 ACCREDITED",
      heroImage: "https://images.unsplash.com/photo-1504917599217-d4dc5ebe6122?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(14, 165, 233, 0.3)",
      ctaPrimary: { text: "Upload RFQ / Excel BOM", link: "#rfq" },
      ctaSecondary: { text: "Search DIN / ISO SKU", link: "#catalog" }
    },
    tags: {
      shape: "OUTLINE_PRECISION",
      transform: "uppercase",
      letterSpacing: "0.08em",
      defaultBg: "transparent",
      defaultText: "#0284c7",
      defaultBorder: "1px solid #0284c7"
    },
    offer: {
      style: "NEON_BADGE_BAR",
      headline: "BULK PURCHASE: FLAT 18% OFF ON 100+ CARBIDE INSERTS + FREE FREIGHT",
      discountText: "Automated GST Tax Invoice Generated",
      couponCode: "BULK18",
      timerEnabled: false
    },
    productDisplay: {
      layout: "HIGH_DENSITY_GRID",
      cardRadius: "rounded",
      cardBorder: "border border-slate-700",
      imageAspect: "wide_16_9",
      hoverEffect: "minimal_shift",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: false,
      showCodPill: false
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 10000,
      showDiscountInput: true,
      showUpsellCarousel: false
    },
    checkout: {
      style: "3_STEP_ACCORDION",
      primaryGateway: "BHARAT_UPI",
      requireOtp: true
    },
    colors: {
      primary: "#0284c7",
      primaryHover: "#0369a1",
      secondary: "#ea580c",
      accent: "#10b981",
      surfaceFloor: "#0b0f19",
      surfaceContainer: "#111827",
      surfaceLow: "#080c14",
      surfaceHigh: "#1f2937",
      textPrimary: "#f8fafc",
      textMuted: "#94a3b8",
      border: "rgba(255, 255, 255, 0.15)",
      glowAccent: "#0284c7",
      colorMode: "DARK"
    },
    typography: {
      headlineFont: "Space Grotesk",
      bodyFont: "JetBrains Mono",
      accentFont: "Space Mono",
      fontScale: "0.95",
      headlineTracking: "-0.02em",
      headlineWeight: "700"
    },
    icons: { style: "SHARP_GEOMETRIC" }
  },

  // 17. Luxury Horology Time
  {
    id: "luxury-horology-time",
    name: "Luxury Horology Time",
    vertical: "Automatic Chronographs & Haute Horlogerie",
    category: "JEWELRY_GLAM",
    tagline: "Titanium grade 5 cases, sapphire exhibition backs, and 28,800 BPH calibers.",
    description: "Haute horlogerie showcase featuring deep titanium anthracite background, guilloché texture overlays, rotating 3D case inspection, and COSC chronometer certs.",
    author: "Geneva Vendora Labs",
    version: "2.5.0",
    previewThumbnail: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "MINIMAL_TRANSPARENT",
      height: "h-20",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "COSC Certified Swiss Movements • 5-Year International Manufacturer Warranty",
        badge: "CHRONOMETER",
        bgColor: "#09090b",
        textColor: "#d4af37"
      },
      showSearch: true,
      showPincode: false,
      showWishlist: true
    },
    footer: {
      layout: "EDITORIAL_STAMP",
      trustBadges: ["COSC Official Chronometer", "Double Anti-Reflective Sapphire", "100m Water Resistance Tested", "Insured Armored Express"],
      copyrightText: "© 2026 Vendora Horology SA. Master watchmakers since 1892.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "3D_PRODUCT_STAGE",
      headline: "The Architecture of Perpetual Motion",
      subheadline: "Featuring an in-house automatic tourbillon with 72-hour power reserve, hand-chamfered bridges, and deep sunburst obsidian dial.",
      badge: "CALIBER 9901 LIMITED",
      heroImage: "https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(212, 175, 55, 0.3)",
      ctaPrimary: { text: "Inspect Caliber", link: "#caliber" },
      ctaSecondary: { text: "Reserve Allocation", link: "#reserve" }
    },
    tags: {
      shape: "SERIF_WAX_STAMP",
      transform: "uppercase",
      letterSpacing: "0.12em",
      defaultBg: "rgba(212, 175, 55, 0.15)",
      defaultText: "#d4af37",
      defaultBorder: "1px solid #d4af37"
    },
    offer: {
      style: "COUNTDOWN_RIBBON",
      headline: "Limited Edition: Only 100 Pieces Worldwide • Free Handmade Alligator Strap",
      discountText: "Numbered engraving included",
      couponCode: "HOROLOGY",
      timerEnabled: true,
      timerTarget: "2026-11-12T00:00:00"
    },
    productDisplay: {
      layout: "MINIMAL_LOOKBOOK_2COL",
      cardRadius: "rounded-xl",
      cardBorder: "border border-amber-500/20",
      imageAspect: "tall_3_4",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: false
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 100000,
      showDiscountInput: true,
      showUpsellCarousel: false
    },
    checkout: {
      style: "3_STEP_ACCORDION",
      primaryGateway: "BHARAT_UPI",
      requireOtp: true
    },
    colors: {
      primary: "#d4af37",
      primaryHover: "#b89428",
      secondary: "#71717a",
      accent: "#06b6d4",
      surfaceFloor: "#09090b",
      surfaceContainer: "#18181b",
      surfaceLow: "#0c0a09",
      surfaceHigh: "#27272a",
      textPrimary: "#fafafa",
      textMuted: "#a1a1aa",
      border: "rgba(212, 175, 55, 0.2)",
      glowAccent: "#d4af37",
      colorMode: "DARK"
    },
    typography: {
      headlineFont: "Playfair Display",
      bodyFont: "Inter",
      accentFont: "JetBrains Mono",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "VINTAGE_SERIF" }
  },

  // 18. Artisan Chocolatier
  {
    id: "artisan-chocolatier",
    name: "Artisan Chocolatier",
    vertical: "Bean-to-Bar Chocolate & French Patisserie",
    category: "FOOD_GOURMET",
    tagline: "85% Idukki single-origin cocoa, edible gold leaf, and freeze-dried raspberries.",
    description: "Indulgent luxury confection aesthetic with deep cocoa brown velvet tones, gold foil embossing, flavor pairing wheels, and insulated cold-pack dispatch.",
    author: "Bruges Master Chocolatiers",
    version: "1.7.0",
    previewThumbnail: "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "DOUBLE_TIER_LUXE",
      height: "h-20",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "Insulated Thermal Box with Dry-Ice Guarantee • Zero Melting During Transit",
        badge: "🍫 MELT-PROOF",
        bgColor: "#29150b",
        textColor: "#fdba74"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "COLUMNS_4",
      trustBadges: ["Direct Trade Idukki Cocoa", "Zero Palm Oil or Emulsifiers", "Dry Ice Insulated Transit", "Handmade in Small Batches"],
      copyrightText: "© 2026 Maison du Chocolat Artisanal. Pure bean-to-bar craftsmanship.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "SPLIT_BENTO",
      headline: "Slow Conched In Granite Melangers For 72 Hours",
      subheadline: "Single-origin cocoa fermented with wild jungle bananas, stone-ground to 15 microns for an impossibly silky, buttery melt.",
      badge: "85% DARK REVERIE",
      heroImage: "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(249, 115, 22, 0.25)",
      ctaPrimary: { text: "Build Your Tasting Box", link: "#box" },
      ctaSecondary: { text: "Discover Single Origins", link: "#origins" }
    },
    tags: {
      shape: "SERIF_WAX_STAMP",
      transform: "uppercase",
      letterSpacing: "0.06em",
      defaultBg: "rgba(249, 115, 22, 0.15)",
      defaultText: "#ea580c",
      defaultBorder: "1px solid #ea580c"
    },
    offer: {
      style: "FESTIVE_TICKER",
      headline: "Diwali Gift Hamper: 16 Artisanal Bonbons in Wooden Box at ₹1,499 with Personal Note",
      discountText: "Complimentary handwritten calligraphy card",
      couponCode: "CHOCOLUXE",
      timerEnabled: true,
      timerTarget: "2026-11-02T00:00:00"
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-xl",
      cardBorder: "border border-amber-900/30",
      imageAspect: "square",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 1200,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "1_CLICK_BHARAT_UPI",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#ea580c",
      primaryHover: "#c2410c",
      secondary: "#f59e0b",
      accent: "#ec4899",
      surfaceFloor: "#1c110a",
      surfaceContainer: "#2b1a11",
      surfaceLow: "#140a05",
      surfaceHigh: "#3f2719",
      textPrimary: "#fafaf9",
      textMuted: "#a8a29e",
      border: "rgba(249, 115, 22, 0.2)",
      glowAccent: "#ea580c",
      colorMode: "DARK"
    },
    typography: {
      headlineFont: "Playfair Display",
      bodyFont: "Geist",
      accentFont: "JetBrains Mono",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "VINTAGE_SERIF" }
  },

  // 19. Street Dhaba Spices & Namkeen
  {
    id: "street-dhaba-spices",
    name: "Street Dhaba Spices",
    vertical: "Authentic Regional Snacks & Heritage Pickles",
    category: "BHARAT_FAST",
    tagline: "Kashmiri Lal Mirch, Sun-dried mango pickles, and crispy Indore namkeen.",
    description: "Vibrant festive Indian street food and snack aesthetic with warm saffron and chili red, Hinglish product descriptions, and instant WhatsApp ordering for quick pantry orders.",
    author: "Indore Zaikedaar Guild",
    version: "1.9.0",
    previewThumbnail: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "DOUBLE_TIER_LUXE",
      height: "h-20",
      navigationAlign: "left",
      announcement: {
        enabled: true,
        text: "🌶️ DADI MAA KE HAATH KA ACHAR • SHUDH SARSON KE TEL MEIN BANAYA GAYA",
        badge: "स्वादिष्ट नमकीन",
        bgColor: "#b91c1c",
        textColor: "#fef08a"
      },
      showSearch: true,
      showPincode: true,
      showWishlist: true
    },
    footer: {
      layout: "COLUMNS_4",
      trustBadges: ["100% Traditional Recipe", "Zero Artificial Colors", "Sun-Dried In Ceramic Barnis", "Air-Tight Vacuum Seal"],
      copyrightText: "© 2026 Indore Swad Namkeen Bhandar. Asli Zaikedaar Parampara.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "FULL_BLEED_CAROUSEL",
      headline: "Bikaneri Bhujia Aur Dadi Ke Haath Ka Aam Ka Achar",
      subheadline: "Shudh sarson ke tel mein bane authentic regional Indian pickles, crispy ratlami sev, aur mathri seedhe aapke doorstep par.",
      badge: "DIWALI SNACK BOX",
      heroImage: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(220, 38, 38, 0.3)",
      ctaPrimary: { text: "Order Namkeen Box →", link: "#snacks" },
      ctaSecondary: { text: "WhatsApp Order Karein", link: "#whatsapp" }
    },
    tags: {
      shape: "PILL_ROUNDED",
      transform: "uppercase",
      letterSpacing: "0.03em",
      defaultBg: "#dc2626",
      defaultText: "#ffffff",
      defaultBorder: "none"
    },
    offer: {
      style: "FESTIVE_TICKER",
      headline: "Dhamaka Combo: Buy 1kg Ratlami Sev Get 500g Heeng Achar FREE!",
      discountText: "Use coupon: ZAIKA",
      couponCode: "ZAIKA",
      timerEnabled: true,
      timerTarget: "2026-11-03T00:00:00"
    },
    productDisplay: {
      layout: "BENTO_4_CARD",
      cardRadius: "rounded-xl",
      cardBorder: "border border-red-200",
      imageAspect: "square",
      hoverEffect: "elevation_shadow",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: true
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 599,
      showDiscountInput: true,
      showUpsellCarousel: true
    },
    checkout: {
      style: "WHATSAPP_NATIVE_CHECKOUT",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#dc2626",
      primaryHover: "#b91c1c",
      secondary: "#ea580c",
      accent: "#f59e0b",
      surfaceFloor: "#fffbeb",
      surfaceContainer: "#ffffff",
      surfaceLow: "#fef3c7",
      surfaceHigh: "#fee2e2",
      textPrimary: "#7f1d1d",
      textMuted: "#64748b",
      border: "#fed7aa",
      glowAccent: "#dc2626",
      colorMode: "LIGHT"
    },
    typography: {
      headlineFont: "Plus Jakarta Sans",
      bodyFont: "Geist",
      accentFont: "JetBrains Mono",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "700"
    },
    icons: { style: "ROUNDED_FRIENDLY" }
  },

  // 20. Zen Tea Ceremony
  {
    id: "zen-tea-ceremony",
    name: "Zen Tea Ceremony",
    vertical: "Ceremonial Matcha & First Flush Darjeeling",
    category: "MINIMAL_D2C",
    tagline: "Stone-ground Uji matcha, misty Darjeeling first flush, and cast-iron teaware.",
    description: "Quiet meditative tea ritual design featuring soft celadon green, mist gray, bamboo whisk illustrations, steeping timers, and harvest elevation notes.",
    author: "Kyoto & Darjeeling Tea Guild",
    version: "1.4.0",
    previewThumbnail: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=600&q=80",
    header: {
      style: "FLOATING_PILL",
      height: "h-16",
      navigationAlign: "center",
      announcement: {
        enabled: true,
        text: "Spring 2026 First Flush Darjeeling Just Arrived from Makaibari Estate",
        badge: "🍵 TEA CEREMONY",
        bgColor: "#14532d",
        textColor: "#dcfce7"
      },
      showSearch: true,
      showPincode: false,
      showWishlist: true
    },
    footer: {
      layout: "EDITORIAL_STAMP",
      trustBadges: ["100% Whole Leaf First Flush", "Stone-Ground in Granite Mills", "Nitrogen Sealed Tins", "Direct Estate Partnership"],
      copyrightText: "© 2026 The Way of Tea. Mindfulness in every harvested leaf.",
      showSocialIcons: true,
      showGstNumber: true
    },
    hero: {
      layout: "EDITORIAL_MAGAZINE",
      headline: "The Art of Slow Steeping & Stillness",
      subheadline: "Single-estate high-mountain green teas and ceremonial grade Uji matcha vibrant with sweet chlorophyll and velvety umami.",
      badge: "MAKAIBARI FIRST FLUSH",
      heroImage: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=800&q=80",
      accentGlow: "rgba(22, 163, 74, 0.25)",
      ctaPrimary: { text: "Discover First Flush", link: "#tea" },
      ctaSecondary: { text: "Steeping Guide", link: "#guide" }
    },
    tags: {
      shape: "PILL_ROUNDED",
      transform: "capitalize",
      letterSpacing: "0.02em",
      defaultBg: "#dcfce7",
      defaultText: "#15803d",
      defaultBorder: "1px solid #bbf7d0"
    },
    offer: {
      style: "COUNTDOWN_RIBBON",
      headline: "Ceremonial Starter Set: Bamboo Chasen Whisk + 50g Uji Matcha at ₹1,199",
      discountText: "Complimentary ceramic chasen stand",
      couponCode: "ZENTEA",
      timerEnabled: false
    },
    productDisplay: {
      layout: "MINIMAL_LOOKBOOK_2COL",
      cardRadius: "rounded-2xl",
      cardBorder: "border border-emerald-100",
      imageAspect: "tall_3_4",
      hoverEffect: "scale_zoom",
      showQuickAdd: true,
      showWhatsAppBtn: true,
      showStarRating: true,
      showCodPill: false
    },
    cart: {
      style: "SLIDE_OVER_DRAWER",
      showFreeShippingProgress: true,
      freeShippingThreshold: 1499,
      showDiscountInput: true,
      showUpsellCarousel: false
    },
    checkout: {
      style: "EXPRESS_MINIMAL_SINGLE_PAGE",
      primaryGateway: "BHARAT_UPI",
      requireOtp: false
    },
    colors: {
      primary: "#15803d",
      primaryHover: "#166534",
      secondary: "#65a30d",
      accent: "#d97706",
      surfaceFloor: "#f0fdf4",
      surfaceContainer: "#ffffff",
      surfaceLow: "#dcfce7",
      surfaceHigh: "#bbf7d0",
      textPrimary: "#14532d",
      textMuted: "#4b5563",
      border: "#dcfce7",
      glowAccent: "#15803d",
      colorMode: "LIGHT"
    },
    typography: {
      headlineFont: "Playfair Display",
      bodyFont: "Inter",
      accentFont: "Geist",
      fontScale: "1.0",
      headlineTracking: "-0.01em",
      headlineWeight: "600"
    },
    icons: { style: "MINIMAL_STROKE" }
  }
];

