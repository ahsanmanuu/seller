# Blueprint Schema Specification
## Canonical Storefront Blueprint & SiteDocument Format

**Document Version:** 1.0.0  
**Status:** Locked & Approved (Phase 0)  
**Specification:** Sovereign JSON/TypeScript Storefront Schema  
**Scope:** Store Profile, Themes, Pages, Sections, Nodes, Props, Styles, Bindings, SEO, and Visibility

---

## 1. TypeScript Interface Definitions

```typescript
/**
 * Canonical Site Blueprint Specification (Version 1.0)
 * Represents the complete, portable, and compilable state of an e-commerce storefront.
 */

export type DataSourceMode = 'live' | 'mock' | 'custom' | 'snapshot';

export type DeviceBreakpoint = 'mobile' | 'tablet' | 'desktop';

export type ColorSchemeToken = 'light' | 'dark' | 'festive_gold' | 'emerald' | 'custom';

export type TargetKind = 'home' | 'collection' | 'product' | 'page' | 'external';

export interface RouteTarget {
  kind: TargetKind;
  collectionId?: string;
  productId?: string;
  pageId?: string;
  slug?: string;
  url?: string;
}

export interface NavigationItem {
  id: string;
  label: string;
  target: RouteTarget;
  isExternal?: boolean;
  children?: NavigationItem[];
}

export interface StoreProfileBlueprint {
  id: string;
  slug: string;
  name: string;
  tagline?: string;
  brandStory?: string;
  category: string;
  categoryDisplayName: string;
  location: {
    city: string;
    state: string;
    country: string;
    pincode?: string;
  };
  contact: {
    email: string;
    phone?: string;
    whatsapp?: string;
    socialLinks?: {
      instagram?: string;
      facebook?: string;
      twitter?: string;
      youtube?: string;
    };
  };
  commerce: {
    currency: string;             // ISO 4217, default 'INR'
    currencySymbol: string;       // e.g. '₹'
    gstin?: string;
    pan?: string;
    zeroCommissionVerified: boolean;
  };
}

export interface ThemeTokensBlueprint {
  primaryColor: string;          // e.g. '#10b981'
  secondaryColor: string;        // e.g. '#0f766e'
  accentColor: string;           // e.g. '#f59e0b'
  surfaceColor: string;          // e.g. '#0f172a'
  backgroundColor: string;        // e.g. '#090d16'
  textColor: string;             // e.g. '#f8fafc'
  mutedTextColor: string;        // e.g. '#94a3b8'
  fontFamily: string;            // Headline font, e.g. 'Space Grotesk'
  bodyFontFamily: string;        // Body font, e.g. 'Geist'
  monoFontFamily: string;        // Monospace telemetry, e.g. 'JetBrains Mono'
  borderRadius: string;          // e.g. '12px'
  spacingScale: number;          // e.g. 1.0, 1.25
  containerMaxWidth: string;     // e.g. '1280px'
}

export interface SeoMetadataBlueprint {
  title: string;
  description: string;
  keywords?: string[];
  ogImage?: string;
  canonicalUrl?: string;
  jsonLd?: Record<string, any>;
  noIndex?: boolean;
}

export interface VisibilityRules {
  desktop: boolean;              // default true
  tablet: boolean;               // default true
  mobile: boolean;               // default true
  authenticatedOnly?: boolean;
  sellerOnly?: boolean;
}

export interface DataBindingQuery {
  slot: string;                  // e.g. 'products', 'collections', 'reviews'
  kind: 'product' | 'collection' | 'review' | 'inventory' | 'settings';
  collectionId?: string;
  limit?: number;
  tags?: string[];
  sortBy?: 'price_asc' | 'price_desc' | 'popular' | 'newest';
  inStockOnly?: boolean;
}

export interface ComponentStyles {
  colorScheme?: ColorSchemeToken;
  textAlignment?: 'left' | 'center' | 'right';
  paddingTop?: string;           // e.g. '4rem'
  paddingBottom?: string;        // e.g. '4rem'
  paddingLeft?: string;
  paddingRight?: string;
  marginTop?: string;
  marginBottom?: string;
  spacingToken?: 'sectionSmall' | 'sectionMedium' | 'sectionLarge';
  backgroundColor?: string;
  textColor?: string;
  borderRadiusToken?: 'none' | 'small' | 'medium' | 'large' | 'full';
  customCss?: string;
}

export interface ComponentNode {
  id: string;
  component: string;             // One of the 25 registered components
  componentVersion: number;      // default 1
  title?: string;
  props: Record<string, any>;
  styles?: ComponentStyles;
  bindings?: Record<string, DataBindingQuery>;
  visibility?: VisibilityRules;
  children?: ComponentNode[];
  metadata?: {
    locked?: boolean;
    hidden?: boolean;
    customClasses?: string[];
  };
}

export interface SectionNode extends ComponentNode {
  isSection: true;
}

export interface PageDocumentBlueprint {
  id: string;
  slug: string;                  // e.g. '/', '/catalog', '/about'
  title: string;
  pageKind: 'home' | 'catalog' | 'product' | 'about' | 'contact' | 'custom';
  seo: SeoMetadataBlueprint;
  visibility?: VisibilityRules;
  sections: SectionNode[];
  updatedAt: string;
}

export interface SiteBlueprint {
  schemaVersion: number;         // Current: 1
  storeId: string;
  siteName: string;
  dataSourceMode: DataSourceMode;
  storeProfile: StoreProfileBlueprint;
  themeTokens: ThemeTokensBlueprint;
  navigation: NavigationItem[];
  footerNavigation?: NavigationItem[];
  pages: PageDocumentBlueprint[];
  createdAt: string;
  updatedAt: string;
}
```

---

## 2. Complete Canonical JSON Example

```json
{
  "$schema": "https://sellerhub.in/schemas/blueprint.v1.json",
  "schemaVersion": 1,
  "storeId": "store_artisan_01",
  "siteName": "ArtisanCrafts by Priya",
  "dataSourceMode": "live",
  "storeProfile": {
    "id": "store_artisan_01",
    "slug": "artisancrafts",
    "name": "ArtisanCrafts by Priya",
    "tagline": "Timeless Indian Craftsmanship, Engineered for the Modern World",
    "brandStory": "Empowering master generational karigars across Jaipur, Moradabad, and Srinagar with 0% platform intermediary markups.",
    "category": "heritage",
    "categoryDisplayName": "🏺 Heritage & Handcrafted Artifacts",
    "location": {
      "city": "Jaipur",
      "state": "Rajasthan",
      "country": "India",
      "pincode": "302001"
    },
    "contact": {
      "email": "priya@artisancrafts.in",
      "phone": "+91-98765-43210",
      "whatsapp": "+91-98765-43210",
      "socialLinks": {
        "instagram": "https://instagram.com/artisancrafts_priya",
        "youtube": "https://youtube.com/@artisancraftsbharat"
      }
    },
    "commerce": {
      "currency": "INR",
      "currencySymbol": "₹",
      "gstin": "08AAACP1234F1Z8",
      "zeroCommissionVerified": true
    }
  },
  "themeTokens": {
    "primaryColor": "#10b981",
    "secondaryColor": "#059669",
    "accentColor": "#f59e0b",
    "surfaceColor": "#0f172a",
    "backgroundColor": "#090d16",
    "textColor": "#f8fafc",
    "mutedTextColor": "#94a3b8",
    "fontFamily": "Space Grotesk",
    "bodyFontFamily": "Geist",
    "monoFontFamily": "JetBrains Mono",
    "borderRadius": "16px",
    "spacingScale": 1.0,
    "containerMaxWidth": "1280px"
  },
  "navigation": [
    { "id": "nav_1", "label": "Home", "target": { "kind": "home", "slug": "/" } },
    { "id": "nav_2", "label": "All Catalog", "target": { "kind": "collection", "collectionId": "all", "slug": "/catalog" } },
    { "id": "nav_3", "label": "Moradabad Brass", "target": { "kind": "collection", "collectionId": "brass" } },
    { "id": "nav_4", "label": "About Artisans", "target": { "kind": "page", "pageId": "about", "slug": "/about" } },
    { "id": "nav_5", "label": "Contact & Support", "target": { "kind": "page", "pageId": "contact", "slug": "/contact" } }
  ],
  "pages": [
    {
      "id": "page_home_01",
      "slug": "/",
      "title": "Home",
      "pageKind": "home",
      "updatedAt": "2026-11-06T14:30:00Z",
      "seo": {
        "title": "ArtisanCrafts by Priya | Certified GI Heritage Masterpieces",
        "description": "Authentic Moradabad solid brassware, Jaipur blue pottery, and pure Kashmiri pashmina crafted by master karigars with 0% platform fee.",
        "keywords": ["Moradabad Brass Diya", "Jaipur Pottery", "GI Tag Indian Crafts", "Zero Commission E-Commerce"]
      },
      "sections": [
        {
          "id": "sec_announcement",
          "component": "announcement-bar",
          "componentVersion": 1,
          "isSection": true,
          "title": "Festive Announcement Ribbon",
          "props": {
            "banner_text": "✨ FESTIVE MAHOTSAV: Flat 30% OFF with code DIWALI30 | Free Express Pan-India BlueDart Delivery",
            "coupon_code": "DIWALI30",
            "show_timer": true,
            "timer_text": "02d : 14h : 36m",
            "target": { "kind": "collection", "collectionId": "all" }
          },
          "styles": {
            "colorScheme": "festive_gold",
            "paddingTop": "8px",
            "paddingBottom": "8px"
          },
          "visibility": { "desktop": true, "tablet": true, "mobile": true }
        },
        {
          "id": "sec_hero",
          "component": "hero",
          "componentVersion": 1,
          "isSection": true,
          "title": "Hero Master Showcase",
          "props": {
            "eyebrow": "✨ Certified GI Provenance • Master Karigars",
            "heading": "Timeless Indian Craftsmanship, Engineered for the Modern World.",
            "subheading": "Direct artisan guild handcrafted deepams, urlis, and heirloom decor delivered with zero intermediary markups.",
            "primary_btn_text": "Explore Sovereign Collection →",
            "buttonTarget": { "kind": "collection", "collectionId": "all" },
            "secondary_btn_text": "Instant UPI 0% Fee ⚡",
            "image": "/static/hero-studio-art.svg"
          },
          "styles": {
            "colorScheme": "dark",
            "textAlignment": "left",
            "spacingToken": "sectionLarge"
          },
          "visibility": { "desktop": true, "tablet": true, "mobile": true }
        },
        {
          "id": "sec_showcase",
          "component": "product-grid",
          "componentVersion": 1,
          "isSection": true,
          "title": "Featured Sovereign Products",
          "props": {
            "heading": "Curated Artisan Masterpieces",
            "subheading": "Every piece carries verified Geographical Indication provenance.",
            "columns": 4,
            "limit": 8
          },
          "bindings": {
            "products": {
              "slot": "products",
              "kind": "product",
              "limit": 8,
              "sortBy": "popular",
              "inStockOnly": true
            }
          },
          "styles": {
            "colorScheme": "light",
            "spacingToken": "sectionMedium"
          },
          "visibility": { "desktop": true, "tablet": true, "mobile": true }
        }
      ]
    }
  ],
  "createdAt": "2026-11-06T12:00:00Z",
  "updatedAt": "2026-11-06T14:30:00Z"
}
```

