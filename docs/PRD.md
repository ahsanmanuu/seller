# Product Requirements Document (PRD)
## Sovereign AI Storefront Builder & Store Studio

**Document Version:** 1.0.0  
**Status:** Locked & Approved (Phase 0)  
**System:** SellerHub Bharat OS E-Commerce Platform  
**Target Module:** Store Settings Hub → Build Store (`/seller/store-builder`)

---

## 1. Product Vision

The **Sovereign AI Storefront Builder** is an enterprise-grade, visual and AI-assisted e-commerce design studio engineered for Indian artisans, direct-to-consumer (D2C) brands, and high-velocity multi-category merchants. It enables sellers to transition from raw brand concept to a production-ready, sub-400ms edge storefront in under three minutes with zero code, zero agency fees, and zero platform lock-in.

### Core Value Pillars
1. **Sovereign & Open:** Storefronts compile into clean, dependency-free static HTML, modern CSS, and lightweight vanilla JavaScript that can run on any edge CDN, localhost server, or custom domain.
2. **AI-First yet Human-Supervised:** Merchants can either converse with a 16-step guided AI Architect or directly manipulate a high-density 3-panel visual canvas with atomic undo/redo and instant draft autosave.
3. **Strict Separation of Concerns:**
   - **Store Management Layer (Admin):** Inventory, SKU pricing, order processing, GST taxation, logistics courier allocation, and bank settlement remain strictly guarded in secure transactional modules.
   - **Storefront Presentation Layer (Builder):** The builder strictly controls layout, visual tokens, typography, component props, and marketing banners without direct write permissions to financial ledger states.
4. **Live Data Binding:** Component blocks seamlessly bind live product records, inventory levels, customer testimonials, and logistics tracking directly into preview canvases and published storefronts.

---

## 2. User Roles & Permission Matrix

| Role | Permissions & Scope | Primary Workspace |
| :--- | :--- | :--- |
| **Store Owner / Artisan Seller** | Full access to store profile, AI chat intake, visual layout canvas, draft preview, snapshot publishing, domain routing, and rollback. | Seller Account Store Settings Hub (`/seller/store-builder`) |
| **Store Designer / Staff** | Can edit component anatomy, adjust styles/colors, draft content copy, reorder sections, and run AI copilot prompts. Cannot publish live releases without owner approval. | Store Studio Canvas (`/seller/store-builder`) |
| **Platform SuperAdmin** | Multi-tenant tenant management, blueprint validation audits, component registry extensions, system deployment rollbacks, and compliance oversight. | SuperAdmin Sovereign Console (`/admin`) |
| **End Shopper / Buyer** | Browses published storefront, filters catalog, views PDPs, interacts with FAQs, adds to cart, and checks out via RuPay/UPI/COD. | Public Storefront (`/store/:slug` or custom domain) |

---

## 3. Core User Journey

```mermaid
flowchart TD
    A[Seller logs into SellerHub] --> B[Navigates to Store Settings Hub]
    B --> C[Selects 'Build Store' Studio Tab]
    C --> D{Choice of Flow}
    D -->|Conversational Intake| E[16-Step AI Chat Flow]
    D -->|Direct Visual Design| F[3-Panel Visual Canvas]
    E --> G[AI Synthesizes Validated Blueprint]
    G --> F
    F --> H[Live Preview & Component Tweaks]
    H --> I[Draft Autosave to Local & Supabase DB]
    I --> J[Publish Immutable Release Snapshot]
    J --> K[Static Compiler generates HTML/CSS/JS]
    K --> L[Localhost Preview Server :3000 / Edge Deployment]
```

---

## 4. Sub-Journeys

### 4.1 AI Chat Intake Journey
1. Merchant opens the docked AI Copilot or initiates the AI Store Setup wizard.
2. The AI systematically conducts a 16-question one-by-one interview (Store Name, Category, Customer Archetype, Brand Personality, Colors, Logo, Currency, Product Focus, Homepage Layout, Required Pages, Announcement Banner, Shipping Policy, Contact Email, Phone, Socials, and Special Design Directives).
3. Merchants can edit previous answers, skip optional prompts, or request AI suggestions.
4. The intake finishes with an interactive Blueprint Summary screen.
5. Upon merchant confirmation, the AI generates a strictly validated `BlueprintRecord` and loads it into the editor canvas.

### 4.2 Store Generation Journey
1. The AI engine consumes answers and generates typed component trees across 5 standard pages:
   - **Home (`/`)**: Announcement Bar, Sticky Header, Hero Banner, Trust Badges, Collection List, Product Grid, Testimonials, FAQ, Footer.
   - **Catalog (`/catalog`)**: Collection Header, Filter Sidebar, Product Grid, Pagination, Footer.
   - **Product Detail (`/product/:id`)**: Breadcrumbs, PDP Gallery, Product Info, Add to Cart / Buy Now, Specs Accordion, Related Products, Footer.
   - **About (`/about`)**: Artisan Story, GI Provenance Certificate, Workshop Gallery, Guild Team, Footer.
   - **Contact & Support (`/contact`)**: Contact Form, Pincode Delivery Hub Map, WhatsApp Concierge, Policy Block, Footer.
2. Generates semantic design tokens (Primary, Secondary, Accent, Surface, Font Pairings, Spacing, Border Radii).
3. Emits a valid `SiteDocument` matching `BLUEPRINT_SCHEMA.md`.

### 4.3 Visual Editing Journey
1. **Left Panel (Architecture Explorer):** Merchant navigates pages, views the hierarchical Component Tree, and drags new prebuilt sections from the Section Library.
2. **Center Canvas (Live Viewport):** Real-time interactive preview. Hovering highlights components with dashed emerald borders; clicking activates a 2px solid emerald bounding box and a floating quick-action toolbar (`Move Up`, `Move Down`, `Duplicate`, `AI Edit`, `Delete`).
3. **Right Panel (Dynamic Inspector):** 5-tab inspector (`Content`, `Design`, `Layout`, `Data`, `Advanced`) allows granular control over text, typography, color schemes, padding/margins, visibility rules, and live data binding queries.
4. **Global Theme Panel:** Instant one-click theme switching, typography pairing overrides, and border-radius scaling.
5. **Autosave & History:** Debounced 1000ms autosave with explicit undo/redo stack (`Ctrl+Z` / `Ctrl+Y`).

### 4.4 Save, Preview & Publish Journey
1. **Save Draft:** Stores working blueprint locally in IndexedDB and syncs to Supabase `store_blueprints` table with concurrency version locking.
2. **Responsive Preview:** Viewport switcher dynamically resizes canvas between Desktop (1440px), Tablet (768px), and Mobile (390px). External preview opens `/api/builder/render/:storeId`.
3. **Publish Pipeline:**
   - Validates all 25 component nodes, routes, and required props.
   - Creates an immutable `PublishedDeployment` snapshot with sha256 checksum.
   - Invokes Static Compiler to emit production `index.html`, `styles.css`, `storefront.js`, and `catalog.json`.
   - Binds to live localhost server port (`http://localhost:3000/store/:slug`) and updates live storefront.
4. **Rollback:** Instant 1-click restoration to any historical deployment revision.

### 4.5 Admin & Data Population Journey
1. Store settings (Store Name, Support Email, GSTIN, Default Currency) automatically populate footer legal rails, header contact info, and tax badges.
2. Product catalog items (Title, SKU, base price, stock inventory, discount tags) dynamically bind into `product-grid`, `carousel`, and `product-card` components.
3. Logistics methods (BlueDart, Delhivery, Express Delivery, COD terms) dynamically feed into checkout summaries, trust badges, and shipping estimate calculators.

---

## 5. Scope Definition

### 5.1 MVP Scope (Included)
- Full 25-component atomic component registry (`announcement-bar`, `header`, `footer`, `hero`, `carousel`, `image`, `image-with-text`, `product-grid`, `product-card`, `collection-list`, `category-tile`, `badge`, `button`, `rich-text`, `testimonials`, `newsletter`, `contact-form`, `faq`, `cart-summary`, `checkout-summary`, `policy-block`, `custom-html`, `section-container`, `grid-container`, `column-container`).
- 5 canonical storefront pages (`/`, `/catalog`, `/product/:id`, `/about`, `/contact`).
- Complete 16-step conversational AI intake flow with answer modification and progress tracking.
- Reversible AI Copilot patch proposals with diff preview and 1-click apply.
- 3-Panel Visual Studio: Component Tree, Section Library, Interactive Canvas with outlines, 5-tab Inspector, and Theme Studio.
- Two clearly separated configuration layers: Business Admin vs Visual Storefront Presentation.
- Data binding engine resolving live database records (`Product`, `InventoryItem`, `Order`, `LogisticsMethod`, `StoreSettings`).
- Static publication engine producing standalone HTML, CSS, JS, and JSON artifacts.
- Atomic snapshot creation, revision history timeline, and 1-click rollback.
- Localhost preview static server support and responsive viewport switcher (Desktop, Tablet, Mobile).

### 5.2 Out-of-Scope Items for MVP
- Live WebGL 3D product visualizer / AR camera preview.
- Multi-currency real-time Forex conversion (MVP strictly standardizes on INR `₹` with ISO fallback).
- Multi-language translation memory engine (MVP supports English and Hindi static text).
- Third-party app store plugin marketplace (all 25 components are natively integrated in core).
- Direct visual drag-and-drop freeform pixel canvas (MVP enforces accessible flex/grid box model constraints).

