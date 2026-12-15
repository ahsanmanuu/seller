# System Architecture Document
## Sovereign AI Storefront Studio & Visual Compiler

**Document Version:** 1.0.0  
**Status:** Locked & Approved (Phase 0)  
**System:** SellerHub Core Architecture  
**Primary Module:** Store Settings Hub → Build Store (`/seller/store-builder`)

---

## 1. High-Level Architectural Diagram

```mermaid
graph TD
    subgraph ClientLayer["1. Frontend Builder App (Seller Cockpit)"]
        UI_Tree[Component Tree & Page Switcher]
        UI_Canvas[Center Interactive Preview Canvas]
        UI_Inspector[5-Tab Dynamic Inspector]
        UI_Copilot[AI Design Copilot & Chat Intake]
        UI_Theme[Global Theme Studio]
    end

    subgraph ServiceLayer["2. Application & Orchestration Services"]
        AI_Orchestrator[AI Orchestration Layer / Multi-LLM Gateway]
        Validation_Engine[Blueprint Validation Layer / Zod Guard]
        Registry_Engine[Component Registry Layer / 25 Nodes]
        Data_Adapter[Commerce Data Adapter Layer]
    end

    subgraph CompilerLayer["3. Compiler & Static Runtime"]
        Preview_Renderer[Preview Renderer Layer / Live Iframe Bridge]
        Generator[HTML/CSS/JS Generator Layer]
        Publisher[Publisher & Snapshot Pipeline]
        Local_Server[Localhost Static Server Layer :3000]
    end

    subgraph PersistenceLayer["4. Persistence & Security Guardrails"]
        Admin_Pages[Admin Data Pages: Inventory, Orders, Logistics, Settings]
        DB_Storage[Database / Storage Layer: Postgres, Supabase, Local JSON]
        Security_Boundary[Strict Commerce Security Guardrail]
    end

    UI_Copilot -->|Prompts & History| AI_Orchestrator
    AI_Orchestrator -->|Reversible Patch Proposals| Validation_Engine
    Validation_Engine -->|Verified Blueprints| UI_Canvas
    UI_Inspector -->|Direct Prop/Style Edits| UI_Canvas
    UI_Canvas -->|Render Request| Preview_Renderer
    Preview_Renderer -->|Resolve Dynamic Props| Data_Adapter
    Data_Adapter -->|Read-Only Queries| Admin_Pages
    Admin_Pages --> DB_Storage
    UI_Canvas -->|Publish Command| Publisher
    Publisher -->|Validate Graph| Validation_Engine
    Publisher -->|Compile Assets| Generator
    Generator -->|Emit Static Bundle| Local_Server
    Generator -->|Save Snapshot| DB_Storage
    Security_Boundary -.->|Blocks write access to prices/logistics| AI_Orchestrator
```

---

## 2. Layer-by-Layer Architectural Specifications

### 2.1 Frontend Builder App
- **Location:** `stitch-designs/ai_store_builder.js` & `stitch-designs/build_store_studio.html`
- **Architecture:** High-density, reactive 3-panel single-page architecture built with vanilla ES6+ and Tailwind CSS.
- **Sub-Modules:**
  1. **Top Bar Control Rail:** Store Switcher dropdown, device preview toggles (`Desktop 1440px`, `Tablet 768px`, `Mobile 390px`), Zoom controls (`100%`, `75%`, `Fit`), Undo/Redo stack manager, live auto-save telemetry badge, and high-prominence emerald **Publish** CTA.
  2. **Left Panel (Architecture Explorer):** 
     - Page Switcher managing canonical storefront routes (`/`, `/catalog`, `/product/:id`, `/about`, `/contact`).
     - Hierarchical Component Tree with drag handles, collapse chevrons, lock toggles, and visibility eye buttons.
     - Section Library featuring 1-click insert cards for all 25 atomic components.
     - AI Chat Intake wizard panel.
  3. **Center Canvas (Live Viewport Preview):** Dot-grid background housing an isolated preview `iframe`. Embeds real-time hover indicators (`1px dashed #10b981`), selection bounding boxes (`2px solid #10b981`), and floating action toolbars (`Move Up`, `Move Down`, `Duplicate`, `AI Edit`, `Delete`).
  4. **Right Panel (Dynamic Component Inspector):** 5-tab inspector tabs:
     - `Content`: Text props, headings, copy, image uploaders, link targets.
     - `Design`: Color schemes, typography presets, border radius, shadows, opacity.
     - `Layout`: Padding X/Y sliders, margin, flex alignments, grid columns, gaps.
     - `Data`: Dynamic commerce bindings, query limits, tag filters, sorting rules.
     - `Advanced`: Custom CSS classes, node ID inspector, responsive visibility toggles.
  5. **Docked AI Design Copilot:** Multi-provider LLM selector, natural language chat input, streaming generation spinner, reversible patch staging cards, and 1-click apply/discard buttons.

### 2.2 AI Orchestration Layer
- **Location:** `src/services/aiOrchestrator.ts` & `src/services/aiProviderService.ts`
- **Responsibilities:**
  - Ingests user natural language prompts, conversation history, store profile, theme tokens, active page schema, currently selected node, and catalog samples.
  - Multi-provider gateway supporting Google Gemini 2.5 Flash/Pro, OpenRouter, Groq, NVIDIA NIM, OpenAI, Anthropic Claude 3.7, DeepSeek V3, Mistral, and local Ollama.
  - Formulates structured system prompts enforcing strict presentation boundaries.
  - Generates JSON patch proposals containing typed atomic operations (`updateComponent`, `addSection`, `removeSection`, `reorderSections`, `updateThemeTokens`).
  - Implements intelligent local sovereign engine fallback ensuring offline and zero-cost operation.

### 2.3 Blueprint Validation Layer
- **Location:** `src/schemas/aiStoreSchemas.ts` & `src/schemas/builderSchemas.ts`
- **Responsibilities:**
  - Validates all generated blueprints and proposals against formal Zod schemas before applying to working draft.
  - Verifies component hierarchy: prevents illegal parent-child nestings (e.g., placing a `header` inside a `column-container` or nesting a `footer` inside a `card`).
  - Verifies presence of required props (e.g. `heading`, `buttonLabel`, `imageSrc`).
  - Enforces version concurrency check (`baseVersion === server.draftVersion`) to prevent race conditions during collaborative or offline edits.

### 2.4 Component Registry Layer
- **Location:** `src/services/componentRegistry.ts`
- **Responsibilities:**
  - Universal repository registering all 25 core components.
  - Maintains strict schemas for default props, editable props, editable styles, data binding slots, allowed parents, allowed children, default DOM anatomy, and preview/export render functions.
  - Normalizes legacy block structures and prevents corrupt or unrecognized node ingestion.

### 2.5 Preview Renderer Layer
- **Location:** `src/services/siteRenderer.ts`
- **Responsibilities:**
  - Dynamically compiles a `PageDocument` or `SiteDocument` into responsive, semantic HTML markup with Tailwind CSS styling.
  - Injects live bidirectional postMessage bridge (`SELECT_BUILDER_NODE`) to synchronize canvas clicks with the builder inspector.
  - Resolves internal links via `RouteRegistry` (`kind: 'home'`, `'collection'`, `'product'`, `'page'`).
  - Renders responsive visibility classes (`hidden md:block`, `hidden sm:flex`).

### 2.6 HTML/CSS/JS Generator Layer
- **Location:** `src/services/siteCompiler.ts`
- **Responsibilities:**
  - Compiles the canonical `SiteDocument` into standalone, production-ready static assets:
    - `index.html`, `catalog.html`, `product.html`, `about.html`, `contact.html`
    - `styles.css` (Clean CSS compiled with theme tokens mapped to CSS variables)
    - `storefront.js` (Lightweight vanilla client script for cart state, mobile menu toggle, and instant search)
    - `catalog.json` (Optimized public catalog feed for offline browsing)
  - Produces deterministic, minified outputs ready for edge deployment.

### 2.7 Publisher Layer
- **Location:** `src/services/publishingPipelineService.ts`
- **Responsibilities:**
  - Executes 6 automated publish checks:
    1. `No Broken Routes`: Verifies all navigation targets exist.
    2. `No Invalid Blocks`: Ensures all 25 component nodes match registry schemas.
    3. `No Missing Required Fields`: Validates headings, labels, and SEO tags.
    4. `No Unpublished Dependencies`: Ensures referenced collections/products exist.
    5. `Function Lint & Security`: Audits custom scripts against malicious patterns.
    6. `Flow Connected Graph`: Validates event lifecycle automations.
  - Creates an immutable release snapshot in `store_deployments` and `store_deployment_snapshots`.
  - Increments store schema version and promotes draft to published state.
  - Provides instant 1-click rollback to any historical deployment revision.

### 2.8 Localhost Static Server Layer
- **Location:** `src/services/localhostStaticServer.ts` & Express HTTP Server
- **Responsibilities:**
  - Serves compiled static releases locally at `http://localhost:3000/store/:slug`.
  - Automatically handles dynamic port allocation (default: 3000; fallbacks: 3001-3010).
  - Implements Incremental Static Regeneration (ISR) with caching headers (`Cache-Control: s-maxage=60, stale-while-revalidate=300`).
  - Supports instant cache invalidation upon publish or manual revalidation.

### 2.9 Data Adapter Layer
- **Location:** `src/services/storefrontCommerceAdapter.ts`
- **Responsibilities:**
  - Acts as an asynchronous query interface between the storefront builder and core platform databases.
  - Queries real products, stock quantities, collections, and reviews.
  - Injects live INR currency formatting (`₹`), low stock warnings (`"Only 3 left!"`), and GI certification badges.
  - Strictly read-only for storefront generation: blocks mutation of core commerce records.

### 2.10 Admin Data Pages (Separation of Concerns)
- **Admin Modules (Business Logic & Finance):**
  - Inventory & SKU Management (`/seller/catalog`)
  - Order Processing & NDR Management (`/seller/orders`)
  - Multi-Courier Logistics Dispatch (`/seller/logistics`)
  - Customer Intelligence & CRM (`/seller/customers`)
  - Store Business & Tax Settings (`/seller/settings`)
- **Storefront Studio Module (Visual Presentation):**
  - Visual Layout, Themes, Component Anatomy, Marketing Banners (`/seller/store-builder`)
- **Boundary Guarantee:** Storefront builder changes can never modify SKU base prices, GST tax rates, courier SLAs, or payment gateway secret keys.

### 2.11 Database & Storage Layer
- **Relational Tables (Supabase / PostgreSQL & Local JSON Fallback):**
  - `stores`: Multi-tenant tenant accounts, slugs, domains, KYC status.
  - `store_settings`: Core business settings, currencies, taxation, logistics policies.
  - `products`: Catalog items, titles, categories, pricing, inventory references.
  - `inventory_items`: Granular warehouse stock counts, SKU identifiers, low-stock thresholds.
  - `orders`: Order records, buyer details, payment status, tracking numbers.
  - `logistics_methods`: Supported courier partners, shipping rates, SLA windows.
  - `store_blueprints`: Working draft site documents and page node trees.
  - `store_deployments`: Immutable publish history snapshots, checksum hashes, author logs.

