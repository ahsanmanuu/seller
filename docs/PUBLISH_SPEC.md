# Sovereign Storefront Static Publish & Localhost Server Specification

This document defines the static compilation pipeline, asset bundling, snapshot versioning, localhost preview server, dynamic port allocation, and production deployment lifecycle for the **SellerHub Sovereign Storefront Engine**.

---

## 1. Publishing Pipeline Architecture

```
┌────────────────────────────────────────────────────────┐
│                   Blueprint Snapshot                   │
│             (Validated JSON Blueprint Tree)            │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│           SOVEREIGN STATIC COMPILER ENGINE             │
├────────────────────────────────────────────────────────┤
│ 1. HTML Generator: Generates semantic index.html &     │
│    subpages with zero runtime JS required for render   │
│ 2. CSS Generator: Compiles scoped theme tokens, reset, │
│    and purges unused Tailwind utility classes          │
│ 3. JS Bundler: Emits micro vanilla script (<15KB) for  │
│    cart drawer, mobile menu, search, & checkout        │
│ 4. Asset Pipeline: Copies images, fonts, and favicons  │
│ 5. Data JSON Generator: Pre-bakes products.json,       │
│    collections.json, and store.json snapshots          │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│                 Output Directory                       │
│              dist/stores/<store-slug>/                 │
├────────────────────────────────────────────────────────┤
│ • index.html                 • js/storefront.js        │
│ • catalog/index.html         • js/cart.js              │
│ • product/index.html         • data/products.json      │
│ • cart/index.html            • data/store.json         │
│ • checkout/index.html        • assets/logo.png         │
│ • css/styles.css             • manifest.json           │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│             Localhost Static Server Layer              │
│       Node.js / Express static file server with        │
│      dynamic port binding (3000 -> 3010 fallback)      │
│        Serving: http://localhost:3005/<store-slug>     │
└────────────────────────────────────────────────────────┘
```

---

## 2. Compilation Stages

### Stage 1: Blueprint Validation & Snapshot Creation
1. Validate JSON against `BLUEPRINT_SCHEMA.md`.
2. Compute SHA-256 fingerprint of the blueprint tree.
3. Insert immutable record into `published_deployments` database table.
4. Create target destination folder: `dist/stores/{store.slug}/`.

### Stage 2: Semantic HTML Generation
For every page defined in `blueprint.pages`:
* Determine destination file:
  * Route `/` ➔ `dist/stores/{slug}/index.html`
  * Route `/catalog` ➔ `dist/stores/{slug}/catalog/index.html`
  * Route `/cart` ➔ `dist/stores/{slug}/cart/index.html`
  * Route `/checkout` ➔ `dist/stores/{slug}/checkout/index.html`
  * Route `/story` ➔ `dist/stores/{slug}/story/index.html`
  * Route `/policies` ➔ `dist/stores/{slug}/policies/index.html`
* Render standard HTML5 shell:
  * Doctype, `lang="en"`, UTF-8 charset.
  * Meta viewport for mobile responsiveness.
  * SEO Meta tags: `<title>`, `<meta name="description">`, OpenGraph tags, canonical link.
  * Favicon link.
  * Inline Critical CSS block + link to `css/styles.css`.
  * Hydrated component nodes rendered into standard semantic tags (`<header>`, `<main>`, `<section>`, `<footer>`, `<aside>`).
  * Deferred link to `js/storefront.js`.

### Stage 3: CSS Generation
* Extracts theme tokens from `blueprint.theme`:
  ```css
  :root {
    --color-primary: #10B981;
    --color-secondary: #F59E0B;
    --color-background: #090D16;
    --color-surface: #0F172A;
    --color-text: #F8FAFC;
    --color-muted: #94A3B8;
    --color-border: #1E293B;
    --font-heading: 'Cinzel', serif;
    --font-body: 'Plus Jakarta Sans', sans-serif;
    --radius-default: 12px;
  }
  ```
* Injects CSS base reset (box-sizing, modern normalize, image responsiveness).
* Generates component-specific utility rules matching inline style configs.
* Saves to `dist/stores/{slug}/css/styles.css`. Total target size: **< 28 KB**.

### Stage 4: Micro Vanilla JS Generation
Emits lightweight, zero-dependency browser JavaScript:
* **Mobile Drawer**: Toggles `#mobile-menu` on hamburger button click.
* **Shopping Cart State**:
  * Backed by `localStorage.getItem('sovereign_cart_{slug}')`.
  * Dispatches `cart:updated` custom events.
  * Updates cart counter badge in header in real time.
* **Add to Cart Handler**: Intercepts `.quick-add-btn` clicks, adds line item, opens cart drawer.
* **Checkout Redirect**: Bundles cart payload and redirects to `/checkout`.
* Saves to `dist/stores/{slug}/js/storefront.js`. Total target size: **< 12 KB**.

### Stage 5: Static Data JSON Generation
Pre-bakes read-only commerce data into static JSON files to eliminate database hits for static storefront viewers:
* `data/store.json`: Store name, logo, contact info, social links, currency, active policies.
* `data/products.json`: Array of active products with prices, images, stock status, and artisan tags.
* `data/categories.json`: Curated collection groupings and tags.

### Stage 6: Asset Copying
* Copies custom uploaded logos, favicons, and local banner assets into `dist/stores/{slug}/assets/`.
* External images from approved CDNs (e.g. Unsplash) retain absolute URLs with lazy loading.

---

## 3. Output Folder Structure

```
dist/
└── stores/
    └── [store-slug]/                  (e.g., artisancrafts)
        ├── index.html                 (Homepage)
        ├── catalog/
        │   └── index.html             (Product Catalog)
        ├── product/
        │   └── index.html             (Dynamic Product Detail Template)
        ├── cart/
        │   └── index.html             (Cart Review Page)
        ├── checkout/
        │   └── index.html             (Checkout Page)
        ├── story/
        │   └── index.html             (Artisan Story Page)
        ├── policies/
        │   └── index.html             (Legal & Shipping Policies)
        ├── css/
        │   └── styles.css             (Compiled CSS & Theme Tokens)
        ├── js/
        │   ├── storefront.js          (Cart, Menu & UI interactions)
        │   └── checkout.js            (Payment & Address step handler)
        ├── data/
        │   ├── store.json             (Pre-baked Store Settings)
        │   └── products.json          (Pre-baked Product Catalog)
        ├── assets/
        │   ├── logo.png
        │   └── favicon.ico
        └── manifest.json              (PWA Web App Manifest)
```

---

## 4. Localhost Static Server Specification

A dedicated lightweight static file server module (`server/staticStoreServer.ts`) runs as a service in the SellerHub ecosystem.

### Port Allocation & Conflict Handling
* **Primary Port**: `3005`
* **Fallback Port Range**: `3005` through `3015`
* **Conflict Resolution Strategy**:
  1. The server attempts to bind to port `3005`.
  2. If `EADDRINUSE` is encountered, it increments the port number (`3006`, `3007`...) up to `3015`.
  3. Once bound, it broadcasts the active port to the parent application and logs the ready event.

### Route Handling & Multi-Tenant Slug Resolution
* Serves static directory rooted at `dist/stores/`.
* Request path: `http://localhost:<PORT>/<store-slug>/...`
  * E.g. `http://localhost:3005/artisancrafts` ➔ Serves `dist/stores/artisancrafts/index.html`
  * E.g. `http://localhost:3005/artisancrafts/catalog` ➔ Serves `dist/stores/artisancrafts/catalog/index.html`
  * E.g. `http://localhost:3005/artisancrafts/css/styles.css` ➔ Serves with `Content-Type: text/css`
  * E.g. `http://localhost:3005/artisancrafts/data/products.json` ➔ Serves with `Content-Type: application/json`

### HTTP Headers & Security
* `Access-Control-Allow-Origin: *` (Allows preview canvas iframes to embed the storefront without CORS errors).
* `Cache-Control: no-cache, must-revalidate` (Guarantees instant updates when a seller re-publishes changes).
* `X-Content-Type-Options: nosniff`.

---

## 5. Published URL Formats

| Environment | Published URL Format |
|:---|:---|
| **Localhost Preview** | `http://localhost:3005/{store-slug}/` |
| **Localhost Subpage** | `http://localhost:3005/{store-slug}/{page-slug}` |
| **Staging Subdomain** | `https://{store-slug}.stage.sellerhub.shop/` |
| **Production Custom Domain** | `https://{custom_domain}/` or `https://{store-slug}.sellerhub.store/` |

---

## 6. Performance Benchmarks & Quality Gates

Before marking any static publish as successful, the publish engine verifies these strict quality gates:

1. **Bundle Weight Gate**: Total HTML + CSS + JS bundle size for any page must be **< 200 KB** (excluding external images).
2. **Initial Server Response**: Localhost static server response time must be **< 20ms**.
3. **Core Web Vitals Readiness**:
   * Largest Contentful Paint (LCP) < 1.2s.
   * Cumulative Layout Shift (CLS) < 0.05.
   * First Input Delay / Interaction to Next Paint (INP) < 50ms.
4. **Offline Resilience**: Pre-baked `data/products.json` enables browsing even if the main backend database is temporarily unreachable.

