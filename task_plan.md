# Task Plan: Store Checkout, Product Details Showcase, and Canvas Component-Level Editing

## Overview
Implement deep, end-to-end enhancements across 3 primary areas requested by the user:
1. **Published Store Checkout Experience**:
   - Quantity stepper (`-` / `+`) and item deletion (`🗑️` / `✕`) with instant total recalculation.
   - Promo / coupon code application, removal, and live store offer chips tray.
   - Multi-address selection (Saved addresses e.g. Home, Office, Atelier), Edit Address, and Add Address with interactive OpenStreetMap location picker.
   - Dedicated Billing Details with "Same as Shipping" toggle.
   - "Frequently Added by Patrons / You May Also Like" checkout upsell recommendations with instant 1-click addition to cart.
2. **Product Details Page & Dynamic Showcase**:
   - Tabbed detail view: **Description** (artisan heritage narrative), **Specifications** (material, weight, dimensions, GI tag, SKU, inventory status, dispatch timeline), and **Provenance & Insurance** (master artisan seal, 100% transit insurance policy, return policy).
   - "✦ Related Creations from the Atelier" suggested products tiles below the details, dynamically mapped from the product catalog/inventory.
   - Builder controls for product detail suggestions and tabs.
3. **Canvas Component-Level Editing in Builder**:
   - Floating Action Toolbar above selected component on the canvas with:
     - Component label & quick edit trigger
     - Text formatting & font sizing (`A-` / `A+`)
     - Text alignment controls (Left, Center, Right)
     - Spacing / Padding presets (`S`, `M`, `L`, `XL`)
     - Move Up / Move Down buttons
     - Duplicate component
     - Delete component with safety check

---

## Phase Breakdown

- [x] **Phase 1: Deep Research & Blueprint / Data Alignment**
  - Inspected `data/products.json`, database models, and fallback datasets.
  - Enriched `mappedDbProducts` and fallback items with `description`, `sku`, `material`, `dimensions`, `weight`, `origin`, `craftTechnique`, `dispatchTime`, and `tags`.
- [x] **Phase 2: Published Store Checkout Experience**
  - Implemented interactive quantity steppers (`-`, qty, `+`) and deletion (`🗑️`) with immediate subtotal, coupon discount, courier fee, and total recalculation in `initCheckoutPage()`.
  - Added Saved Addresses Ribbon with default presets (Haveli, Atelier, Office) and `+ New Address` trigger.
  - Added OpenStreetMap Location Picker with regional artisan hub presets (Jaipur, Moradabad, New Delhi, Mumbai) and auto-population.
  - Added Dedicated Billing Details form with `[x] Billing address same as shipping destination` toggle.
  - Added Checkout Upsell Suggestions tray with 1-click `+ Add to Order` buttons.
- [x] **Phase 3: Product Details Dynamic Tabs & Related Products**
  - Updated `product.html` template in `lib/generator/html.ts` with tab buttons for **Description**, **Specifications**, and **Provenance & Info**.
  - Updated `initProductDetailPage()` in `lib/generator/js.ts` to hydrate rich artisan narratives, SKU, dimensions, weight, GI hub origin, craft techniques, and stock status.
  - Implemented responsive "✦ Related Creations from the Atelier" 4-tile grid below product details with direct 1-click addition and navigation to companion products.
- [x] **Phase 4: Canvas Component-Level Inline Action Toolbar**
  - Created `CanvasComponentToolbar.tsx` with component label badge, quick edit button, style button, font size step adjusters (`A-`/`A+`), text alignment buttons (`⇤`, `≡`, `⇥`), padding presets (`S`, `M`, `L`, `XL`), move controls (`⬆`, `⬇`), duplicate (`⎘`), and delete (`🗑️`).
  - Integrated `CanvasComponentToolbar` into `ComponentRenderer.tsx` when component is selected on the builder canvas.
- [x] **Phase 5: Verification & Testing**
  - Re-published store via `scripts/republish-artisancrafts.ts`.
  - Verified JavaScript syntax of `published/artisancrafts/assets/js/store.js` with Node.js `vm.Script` (152KB, valid syntax).
  - Created unit tests in `tests/unit/checkout-product-canvas-suite.test.ts` (all 5 passed).
  - Ran full test suite across 24 test files: **263 tests passed, 0 failures**.
