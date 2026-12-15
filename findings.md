# Research Findings & Architecture Discoveries

## 1. Checkout System
- `initCheckoutPage()` in `lib/generator/js.ts` has been upgraded with interactive quantity steppers (`-`, qty, `+`) and deletion (`🗑️` / `✕`), recalculating subtotals, coupon discounts, courier fees, and payable totals instantly.
- Added saved address management (`sovereign_saved_addresses`) with presets for Haveli Residence, Artisan Atelier, and Corporate Studio, plus inline `+ New Address` trigger.
- Added OpenStreetMap Location Picker with simulated artisan hub presets (`Jaipur`, `Moradabad`, `New Delhi`, `Mumbai`), allowing 1-click address and PIN population.
- Added dedicated Billing Details form with an accessible `[x] Billing address is same as shipping destination` toggle.
- Added Checkout Recommendations / Upsell tray (`#checkout-upsells-list`) populated dynamically from `data/products.json`, featuring 1-click `+ Add to Order` buttons that dynamically refresh cart items and totals.

## 2. Product Details Showcase
- `product.html` template in `lib/generator/html.ts` upgraded with a 3-tab Information Studio:
  - **Description**: Rich heritage artisan narrative and generational craft notes.
  - **Specifications**: 8-item attribute grid (SKU code, primary material, dimensions, weight, GI tag origin, craft technique, stock availability, dispatch timeline).
  - **Provenance & Info**: Verified GI National Registry seal, 100% transit insurance policy with shockproof crating, and direct fair-trade artisan revenue allocation.
- Added "✦ Related Creations from the Atelier" section below the product showcase, displaying a responsive 4-tile grid of companion artifacts with links and 1-click addition.
- `lib/generator/data-snapshot.ts` enriched to ensure all database products and fallback catalogs include complete specifications (`sku`, `material`, `dimensions`, `weight`, `origin`, `craftTechnique`, `dispatchTime`, `tags`, and full descriptions).

## 3. Canvas Component-Level Inline Action Toolbar
- Created `CanvasComponentToolbar.tsx` and integrated it into `ComponentRenderer.tsx` when `isSelected` is true on the builder canvas.
- Features:
  - Component label badge
  - Quick Edit trigger (opens right panel to `ContentTab`)
  - Quick Style trigger (opens right panel to `DesignTab`)
  - Text sizing controls (`A-` / `A+`) with live step scaling
  - Text alignment presets (`⇤` Left, `≡` Center, `⇥` Right)
  - Spacing / Padding presets (`S`, `M`, `L`, `XL`)
  - Reordering controls (`⬆` Move Up, `⬇` Move Down)
  - Duplicate component (`⎘`)
  - Delete component (`🗑️`)
- Safely excluded during static SSR generation (`interactive={false}`), preserving 100% server rendering safety and pipeline stability.

## 4. Test Verification
- All 263 tests passed across 24 test files in Vitest with zero regressions.
- `published/artisancrafts/assets/js/store.js` passes Node.js `vm.Script` syntax analysis.
