# Sovereign Storefront Studio — Autonomous Multi-Tenant AI E-Commerce Platform 🇮🇳

[![Node.js](https://img.shields.io/badge/Node.js-20+-green.svg)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-14.2%20App%20Router-black.svg)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue.svg)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.0+-indigo.svg)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3.4+-38bdf8.svg)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Tests-210%2F210%20Passing-brightgreen.svg)](https://vitest.dev/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Sovereign Storefront Studio** is a production-grade, multi-tenant e-commerce marketplace and visual store builder tailored for Indian merchants. It combines an autonomous **12-agent AI swarm** running on Google Gemini, a drag-and-drop **Visual Editor Shell**, schema-driven dynamic component editing, an admin data layer, and a static publication pipeline that generates standalone, zero-dependency, lightning-fast static storefronts served via an embedded localhost server.

---

## 🌟 Table of Contents
1. [Project Overview](#-project-overview)
2. [Key Architecture & Features](#-key-architecture--features)
   - [Autonomous 12-Agent AI Swarm](#1-autonomous-12-agent-ai-swarm)
   - [Conversational AI Store Intake & Generation](#2-conversational-ai-store-intake--generation)
   - [Visual Editor Shell & Canvas Stage](#3-visual-editor-shell--canvas-stage)
   - [Schema-Driven Component Side Panel Inspector](#4-schema-driven-component-side-panel-inspector)
   - [Setting Bases & 3-Tier Inheritance Engine](#5-setting-bases--3-tier-inheritance-engine)
   - [Section & Block Management with Nesting Rules](#6-section--block-management-with-nesting-rules)
   - [Admin Data Pages & Live Preview Data Binding](#7-admin-data-pages--live-preview-data-binding)
   - [Save & Draft Preview Pipeline](#8-save--draft-preview-pipeline)
   - [Static Publisher Pipeline & Localhost Server](#9-static-publisher-pipeline--localhost-server)
   - [Code Quality, Responsive Hardening, Accessibility & Security](#10-code-quality-responsive-hardening-accessibility--security)
3. [Tech Stack](#-tech-stack)
4. [Folder Structure](#-folder-structure)
5. [Environment Variables](#-environment-variables)
6. [Setup Instructions](#-setup-instructions)
7. [Commands Reference](#-commands-reference)
8. [How to Run the Builder](#-how-to-run-the-builder)
9. [How to Run the Published Store](#-how-to-run-the-published-store)
10. [Testing & Verification Instructions](#-testing--verification-instructions)
11. [Documentation Library](#-documentation-library)

---

## 🎯 Project Overview

Sovereign Storefront Studio solves the problem of high-friction e-commerce store creation for Indian sellers by marrying natural language AI intake with precise visual page customization and an automated static HTML generator:
- **Zero-Code Onboarding**: Merchants answer a conversational questionnaire (or use Mock AI) to define business name, category, brand palette, and product lineup. The AI engine synthesizes a multi-page valid JSON Blueprint.
- **Visual Editing Cockpit**: A split-screen studio allows clicking any component directly on the live canvas to tweak content, design, layout, data bindings, and responsive visibility with immediate real-time feedback.
- **Autonomous Multi-Agent AI**: 12 agents handle everything from COD fraud scoring and Shiprocket rate optimization to Indian GST calculation, vernacular Hinglish copy, and cart recovery.
- **Production Static Publisher**: Publishes complete multi-page storefront bundles (`index.html`, `shop.html`, `product.html`, `cart.html`, etc.) with zero runtime framework overhead, serving them over an embedded HTTP server with dynamic port allocation (3005-3015).

---

## 🚀 Key Architecture & Features

### 1. Autonomous 12-Agent AI Swarm
All 12 agents operate event-driven over an in-memory/Redis stream event bus, with both **Global SuperAdmin** policies and **Local Store-Level** overrides:

| # | Agent Name | Trigger | Core Responsibility |
|---|---|---|---|
| 1 | **Product Agent** | `product.created` | Generates SEO titles, meta descriptions, image tags, and vernacular Hinglish catalog copy. |
| 2 | **Order Agent** | `order.placed` | Real-time COD fraud scoring (high RTO pincode filters, phone validation), auto-confirmations. |
| 3 | **Logistics Agent** | `order.confirmed` | Shiprocket / Delhivery rate matrix optimization, AWB generation, and delivery SLA predictions. |
| 4 | **Social Media Agent** | Inbound Webhooks | Ingests leads from WhatsApp, Instagram, Facebook Lead Ads, & LinkedIn with intent scoring. |
| 5 | **Marketing Agent** | Scheduled / Festive | Generates festive broadcast sequences (Diwali, Eid, etc.) and RoAS optimization nudges. |
| 6 | **Support Agent** | Customer Chat | 24/7 conversational chatbot using RAG over the store catalog; auto-approves legitimate RMA returns. |
| 7 | **User Behaviour Agent** | Page & Cart events | Real-time product recommendations (collaborative/content) and customer churn risk scoring. |
| 8 | **Finance Agent** | `order.confirmed` | Calculates Indian GST (CGST/SGST/IGST), generates e-invoice IRN schemas, and reconciles escrow. |
| 9 | **Notification Agent** | Any event | Multi-channel messaging dispatcher: WhatsApp Cloud API, DLT-registered SMS (MSG91), & Email. |
| 10 | **Cart Agent** | `cart.abandoned` | Multi-step recovery workflow (WhatsApp + SMS nudges with progressive discount; respects 10PM-8AM silent hours). |
| 11 | **Offer & Promo Agent** | Checkout / Promo | Dynamic coupon validation (`DIWALI30`), affiliate link tracking, and commission calculations. |
| 12 | **Review Agent** | `review.submitted` | NLP sentiment analysis (Positive/Neutral/Negative), fake review detection, and badge updates. |

### 2. Conversational AI Store Intake & Generation
- Route: `/builder/chat`
- 16-step guided intake with question branching, progress tracking, and validation.
- Multi-provider AI engine supporting **Mock AI** (deterministic, fast, zero-credential), **OpenAI** (gpt-4o / gpt-4o-mini), **Anthropic** (claude-3-5-sonnet), and **Gemini** (gemini-1.5-pro / flash).
- Robust JSON repair loop (`lib/ai/repair.ts`) with bracket-balancing and markdown stripper.
- 10 pre-engineered category fallback templates for instant zero-token blueprint synthesis.

### 3. Visual Editor Shell & Canvas Stage
- Routes: `/builder` and `/builder/editor`
- **Top Toolbar**: Page Switcher, Responsive Viewport Toggles (Desktop `1280px`, Tablet `768px`, Mobile `390px`), 50-step Undo/Redo stack, Save Draft button with dirty state indicator (`● Unsaved` vs `✓ Saved`), Preview link, Publish button.
- **Left Sidebar**: Page List, Section Structure Tree with drag handles, Add Section / Add Block triggers, Component Tree navigator, Theme/Page settings shortcuts, and Data Source status pills.
- **Center Canvas**: Interactive live preview using `PageRenderer`, cyan dashed hover outline, emerald selection outline with action badge, click-to-select via `data-component-id`.

### 4. Schema-Driven Component Side Panel Inspector
- 5 dynamic tabs populated automatically from the component registry schema:
  1. **Content**: Text, rich text, image pickers with curated Indian artisan presets, internal links, button labels/URLs, product and collection selectors, custom HTML.
  2. **Design**: Typography (size, weight, line-height, letter-spacing, text color), surfaces (background color, gradients, opacity), borders (radius 0px-9999px, width, style, color), elevation shadows, button/badge styles.
  3. **Layout**: Width, height, max-width, margins, paddings, display, flex direction, justify, align, gap, grid columns, order, overflow.
  4. **Data**: Data source bindings (`products`, `inventory`, `orders`, `logistics`, `settings`), category filters, featured toggles, item limits, sort orders, fallbacks.
  5. **Advanced**: Component ID inspector, custom CSS classes, custom inline CSS, responsive device visibility (desktop/tablet/mobile toggles), entry animations, delete/duplicate buttons.

### 5. Setting Bases & 3-Tier Inheritance Engine
- **Setting Base 1 (Page & Global Theme Settings)**:
  - **Page Settings**: Name, path, browser tab title, SEO meta title/description, layout type, container width, page background color/image, responsive overrides.
  - **Global Theme**: Brand color palette, typography font pairings, base font size, typographic scale, section/container padding, grid gap, card/button/badge/image radii, elevation shadows.
  - **Component Anatomy Defaults**: Store-wide defaults for Header (sticky, search, cart counter), Footer (social links, newsletter), Product Cards, and Section Spacing.
- **Setting Base 2 (3-Tier Precedence Hierarchy)**:
  1. Component-level override (`node.styles`) *(Highest)*
  2. Page-level override (`page.defaultComponentAnatomy`, `page.backgroundColor`) *(Medium)*
  3. Global theme default (`theme.anatomyDefaults`, `theme.colors`) *(Base)*

### 6. Section & Block Management with Nesting Rules
- **Add Section Modal**: 7 categories (`Marketing`, `Products`, `Content`, `Trust`, `Support`, `Commerce`, `Layout`) with 16 rich section templates.
- Insertion positions: *At Bottom*, *At Top*, or *After Selected Section*.
- **Nesting Rules Engine (`lib/schemas/nesting-rules.ts`)**: Prevents invalid layouts (e.g. nesting top-level sections into inner containers, nesting container inside itself, leaf nodes receiving children, depth exceeding 4).
- Drag-and-drop reordering with HTML5 handles (`⠿`) plus accessible `Move Up` (`▲`) and `Move Down` (`▼`) buttons.
- Duplicate with unique component ID generation (`validateNoDuplicateIds`).
- Lock/unlock component protection and responsive visibility toggles.

### 7. Admin Data Pages & Live Preview Data Binding
- 4 Admin Dashboards:
  - `/admin/inventory`: Product catalog table, stock quantities, stock status pills (`in_stock`, `low_stock`, `out_of_stock`), featured toggle, image picker, SKU, tags, prices in INR/paise.
  - `/admin/orders`: Order lifecycle tracking (`pending`, `confirmed`, `shipped`, `delivered`, `cancelled`), customer information, line item breakdown, fulfillment details.
  - `/admin/logistics`: Shipping methods, SLA estimates, rates, free shipping threshold (`freeAbove`), COD toggle, delivery zones.
  - `/admin/store-settings`: Store name, logo/favicon URLs, currency (INR, USD, EUR, GBP, AED, CAD), contact phone/email, address, social links, payment methods, policies.
- 5 CRUD REST APIs under `/api/data/*`.
- Dynamic Data Binding: Automates real-time data population in preview (`sample`, `live`, or `snapshot` modes).

### 8. Save & Draft Preview Pipeline
- APIs: `/api/store/save`, `/api/store/load`, `/api/store/list`.
- Dual-layer storage: Prisma SQLite database with automatic fallback to JSON flat-files (`data/stores/{storeId}.json`).
- Monotonically increasing version counter, dirty state indicators, last edited timestamps.
- Route `/preview/draft`: High-fidelity sandbox rendering with responsive viewport toggle and unpublished draft watermark.

### 9. Static Publisher Pipeline & Localhost Server
- Route: `/api/store/publish` and CLI helper `npm run publish:static`.
- Validates blueprint, freezes data snapshot into `data/products.json` and `data/store.json`.
- Compiles standalone, zero-dependency static files into `/published/{storeId}/`:
  - `index.html`, `shop.html`, `product.html`, `cart.html`, `checkout.html`, `contact.html`, `about.html`, `faq.html`.
  - `assets/css/store.css` (custom CSS variables, responsive breakpoints, accessible utility classes).
  - `assets/js/store.js` (vanilla interactive client runtime: cart management, modal drawers, mobile menu, keyboard navigation).
  - `assets/images/` (copied assets and fallback placeholders).
- Embedded Node.js static server: hunts for available ports in range `3005-3015`, reuses active server instances, and returns live URL (`http://localhost:3005`).

### 10. Code Quality, Responsive Hardening, Accessibility & Security
- **Semantic HTML5**: `<main id="main-content" role="main">`, `<header role="banner">`, `<footer role="contentinfo">`, `<aside role="region">`, `<article role="article">`, proper `h1` -> `h2` -> `h3` heading hierarchy, skip-to-content links.
- **CSS Architecture**: Clean CSS variables (`--color-primary`, etc.), explicit breakpoints (`mobile: < 640px`, `tablet: 640px - 1024px`, `desktop: > 1024px`), `:focus-visible` outlines, text truncation (`line-clamp-2`), safe word breaking.
- **Vanilla JS Runtime**: Completely decoupled from React/builder code, zero external libraries, zero secrets, zero `eval`, graceful fallback when data JSON is missing.
- **Accessibility (WCAG 2.1 AA)**: All buttons have accessible text/aria-labels, form inputs have explicit `<label htmlFor="...">`, images require alt text with automatic error fallback, keyboard accessibility (`Escape` dismisses modals/menus, Arrow keys control carousels).
- **Security Hardening**:
  - `sanitizeCustomHtml`: Blocks `<script>`, `<iframe>`, `javascript:` protocols, `onload`/`onerror` handlers.
  - `sanitizeCss`: Strips expression scripts, javascript URIs, and dangerous CSS injections.
  - Path traversal protection: Validates `storeId` against `/^[a-zA-Z0-9_-]+$/` and verifies resolved paths remain strictly inside base directories.
  - Safe file uploads: Restricts uploads to < 5MB and whitelisted MIME types (`image/jpeg`, `image/png`, `image/webp`, `image/svg+xml`).
  - Secret scrubbing: Automatically scrubs API keys (`sk-...`, `AIza...`, tokens) before generating public snapshots.

---

## 💻 Tech Stack

- **Framework**: Next.js 14.2 (App Router)
- **Language**: TypeScript 5.0+ (Strict Mode)
- **Styling**: Tailwind CSS 3.4 + Scoped Custom CSS Generators
- **State Management**: Zustand 4.5 (Dual stores: `useBuilderStore` and `useEditorStore`)
- **Database / ORM**: Prisma 5.22 with SQLite + Local JSON Flat-File Fallback
- **Validation**: Zod 3.23 schema validation
- **Testing**: Vitest 2.1 (Unit, Integration, E2E runners) & Playwright (Browser E2E)
- **Static Publishing**: Node.js `fs/promises` compilation pipeline + Built-in Node.js HTTP Server

---

## 📁 Folder Structure

```
d:\sellerhub/
├── app/                                # Next.js App Router
│   ├── admin/                          # Business Administration Dashboards
│   │   ├── inventory/page.tsx          # Product catalog and stock management
│   │   ├── logistics/page.tsx          # Shipping methods and free delivery thresholds
│   │   ├── orders/page.tsx             # Order lifecycle and customer fulfillment
│   │   └── store-settings/page.tsx     # Brand settings, currencies, policies
│   ├── api/                            # Backend REST APIs
│   │   ├── ai/chat/route.ts            # AI intake question flow
│   │   ├── ai/generate-blueprint/      # AI blueprint generator endpoint
│   │   ├── data/                       # CRUD APIs (products, inventory, orders, logistics, settings)
│   │   ├── store/save/route.ts         # Save blueprint endpoint
│   │   ├── store/load/route.ts         # Load blueprint endpoint
│   │   ├── store/list/route.ts         # List saved stores endpoint
│   │   ├── store/publish/route.ts      # Publish static storefront endpoint
│   │   ├── upload/route.ts             # Secure image upload endpoint
│   │   └── health/route.ts             # System health check
│   ├── builder/                        # Sovereign Storefront Builder
│   │   ├── page.tsx                    # Builder entry / redirect
│   │   ├── chat/page.tsx               # Conversational AI intake questionnaire
│   │   └── editor/page.tsx             # Visual Editor Shell cockpit
│   ├── preview/draft/page.tsx          # Live Sandbox Draft Preview route
│   ├── layout.tsx                      # Root HTML layout with fonts and metadata
│   └── page.tsx                        # Sovereign Hub homepage
├── components/                         # UI and Component Registry
│   ├── editor/                         # Visual Editor Shell Components
│   │   ├── EditorShell.tsx             # Tri-panel visual editor container
│   │   ├── TopToolbar.tsx              # Viewports, undo/redo, save, preview, publish
│   │   ├── LeftSidebar.tsx             # Page tree, structure, add section, component tree
│   │   ├── CanvasStage.tsx             # Center preview stage with outlines & click-select
│   │   ├── RightSidePanel.tsx          # 5-tab dynamic component inspector
│   │   ├── AddSectionModal.tsx         # Categorized section template library
│   │   └── tabs/                       # Inspector tabs (Content, Design, Layout, Data, Advanced, etc.)
│   ├── preview/                        # Live Preview React Renderers
│   │   ├── PageRenderer.tsx            # CSS variable injector & section mapper
│   │   ├── SectionRenderer.tsx         # Section container & data context propagator
│   │   ├── ComponentRenderer.tsx       # Component mapper with selection outlines
│   │   ├── DataContext.tsx             # React DataContext provider and consumer
│   │   └── Viewports.tsx               # Responsive device viewport frames
│   └── registry/                       # 25 Registered Component Definitions
│       ├── definitions/                # Navigation, Media, Commerce, Content, Engagement, Layout
│       └── index.ts                    # Component registry catalog and type lookups
├── lib/                                # Core Engine Libraries
│   ├── ai/                             # AI Engine: intake, prompt builder, providers, repair
│   ├── data/                           # Repositories, Prisma client, binding, storage fallback
│   ├── generator/                      # Static Generator: HTML, CSS, JS, publisher, localhost server
│   ├── schemas/                        # Zod schemas: blueprint, component, theme, nesting rules
│   ├── security/                       # Security: sanitize HTML/CSS, validate upload, path traversal
│   └── theme/                          # 3-Tier style inheritance & CSS variable generator
├── prisma/                             # Prisma ORM schema and migrations
├── published/                          # Output directory for published static stores
│   └── {storeId}/                      # Standalone HTML, CSS, JS, and data files
├── stores/                             # Zustand Client State Stores
│   ├── builder-store.ts                # Blueprint mutation, undo/redo, persistence state
│   ├── editor-store.ts                 # UI editor state (selection, viewports, inspector)
│   └── chat-store.ts                   # Conversational AI question state
├── tests/                              # Automated Test Suites (210 Tests)
│   ├── unit/                           # Unit tests for schemas, stores, AI, generators
│   ├── integration/                    # Integration tests for chat, APIs, publish, data binding
│   └── e2e/                            # E2E scenario runners & Playwright journey
└── docs/                               # Comprehensive System Documentation
```

---

## ⚙️ Environment Variables

Create a `.env` file in the root directory:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Database Configuration (Prisma SQLite default)
DATABASE_URL="file:./dev.db"

# AI Provider Selection: 'mock' | 'gemini' | 'openai' | 'anthropic'
AI_PROVIDER=mock

# AI Provider Credentials (Required only when not using 'mock')
GEMINI_API_KEY=""
OPENAI_API_KEY=""
ANTHROPIC_API_KEY=""

# Static Publisher Configuration
PUBLISH_DIR="./published"
PUBLISH_PORT_START=3005
PUBLISH_PORT_END=3015

# Storage & Upload Limits
MAX_UPLOAD_SIZE_MB=5
```

---

## 🛠️ Setup Instructions

### Prerequisites
- **Node.js**: `v20.x` or `v22.x` (LTS recommended)
- **npm**: `v10.x` or higher

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Configure Environment
```bash
cp .env.example .env
```
*(By default, `AI_PROVIDER=mock` is enabled, allowing complete offline operation without any paid API keys).*

### Step 3: Run Database Migrations & Prisma Client
```bash
npx prisma generate
npx prisma db push
```

### Step 4: Seed Sample Data
```bash
npx tsx prisma/seed.ts
```

### Step 5: Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📜 Commands Reference

| Command | Description |
|---|---|
| `npm run dev` | Starts Next.js development server on port 3000. |
| `npm run build` | Compiles Next.js for production with typecheck and linting. |
| `npm run start` | Starts Next.js production server. |
| `npm run lint` | Runs Next.js ESLint verification. |
| `npm run typecheck` | Runs TypeScript compiler check (`tsc --noEmit`). |
| `npm test` | Runs the full Vitest automated test suite (210 tests). |
| `npm run test:unit` | Runs unit test suites only. |
| `npm run test:integration` | Runs API and data binding integration tests. |
| `npm run test:e2e` | Runs E2E scenario runners and Playwright journeys. |
| `npm run prisma:generate` | Generates Prisma client types from `schema.prisma`. |
| `npm run prisma:push` | Syncs Prisma schema with the SQLite database. |
| `npm run prisma:seed` | Seeds database with Indian artisan sample catalog. |

---

## 🎨 How to Run the Builder

1. **Start the app**: `npm run dev`
2. **Access the Conversational AI Wizard**: Navigate to [http://localhost:3000/builder/chat](http://localhost:3000/builder/chat).
   - Answer the interactive questions (or click **Use Sample Answers** for 1-click completion).
   - Click **Generate Store**. The AI synthesizes a tailored 5-page blueprint.
3. **Open the Visual Editor**: Navigate to [http://localhost:3000/builder/editor](http://localhost:3000/builder/editor).
   - **Click any component** in the center canvas to open the right-side inspector.
   - Edit text, change colors, adjust border radius, or bind products.
   - Use the **Top Toolbar** to switch responsive viewports (Desktop / Tablet / Mobile).
   - Reorder sections or add fresh blocks via the **Left Sidebar**.
4. **Draft Preview**: Click **Preview** in the toolbar or open [http://localhost:3000/preview/draft](http://localhost:3000/preview/draft) to inspect the live draft.

---

## 🚢 How to Run the Published Store

1. **Inside the Visual Editor**:
   - Click the green **Publish** button in the Top Toolbar.
   - The publisher validates the blueprint, freezes the catalog snapshot, generates standalone static HTML/CSS/JS, and starts a local static server.
   - A modal displays the published URL: e.g. `http://localhost:3005`.
2. **Via REST API**:
   ```bash
   curl -X POST http://localhost:3000/api/store/publish \
     -H "Content-Type: application/json" \
     -d '{"storeId": "artisancrafts"}'
   ```
3. **Inspect Output Files**:
   Published files reside in `d:\sellerhub\published\artisancrafts\`:
   - `index.html` (Home page)
   - `shop.html` (Full catalog page)
   - `product.html` (Product detail page)
   - `cart.html` (Shopping cart page)
   - `checkout.html` (Checkout flow)
   - `contact.html`, `about.html`, `faq.html`
   - `assets/css/store.css`
   - `assets/js/store.js`
   - `data/products.json` & `data/store.json`
4. **Direct Browser Access**: Open `http://localhost:3005` in any browser to experience the lightning-fast, zero-framework published storefront!

---

## 🧪 Testing & Verification Instructions

Sovereign Storefront Studio enforces strict automated quality gates.

### Run All 210 Tests
```bash
npx vitest run
```
*Executes all 16 test files covering unit, integration, and E2E scenarios. 100% pass rate.*

### Run Playwright Browser E2E Test
```bash
npx playwright test
```

### Full Quality Gate Verification
Run the complete production release verification suite:
```bash
npm run typecheck    # 0 TypeScript errors
npm run lint         # 0 ESLint warnings
npx vitest run       # 210/210 tests passing
npm run build        # All 25 routes compiled successfully
```

---

## 📚 Documentation Library

Detailed documentation guides are available in the [`docs/`](docs/) directory:

- 📄 [`docs/SETUP.md`](docs/SETUP.md) — Comprehensive installation, database migrations, and development setup.
- 🤖 [`docs/AI_CONFIG.md`](docs/AI_CONFIG.md) — Multi-provider AI guide (Mock AI, OpenAI, Anthropic, Gemini), repair loop, and fallback templates.
- 🚀 [`docs/PUBLISH_GUIDE.md`](docs/PUBLISH_GUIDE.md) — Publishing pipeline, static file structure, localhost server, and port hunting.
- 💼 [`docs/ADMIN_GUIDE.md`](docs/ADMIN_GUIDE.md) — Admin hub management for inventory, orders, logistics, and store settings.
- 🎨 [`docs/EDITOR_GUIDE.md`](docs/EDITOR_GUIDE.md) — Visual Editor user manual, 5-tab inspector guide, keyboard shortcuts, and section management.
- 🔧 [`docs/TROUBLESHOOTING.md`](docs/TROUBLESHOOTING.md) — Common error resolution, port conflicts, database resets, and debugging steps.
- 📊 [`docs/PHASE_STATUS.md`](docs/PHASE_STATUS.md) — Implementation phase tracker and sign-off records (Phases 0 through 16).
- 🛡️ [`docs/QA_EVIDENCE.md`](docs/QA_EVIDENCE.md) — Complete quality assurance traceability and automated test run evidence.

---

## 📄 License
This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
