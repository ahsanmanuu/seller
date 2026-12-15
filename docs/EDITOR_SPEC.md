# Sovereign Visual Storefront Editor Specification

This document details the interface architecture, interaction design, state synchronization, and component inspection engine for the **SellerHub Sovereign Storefront Editor**.

---

## 1. Tri-Panel Studio Architecture

The visual editor utilizes an ergonomic, high-density tri-panel workspace styled according to the **Midnight Bazaar** design tokens:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ TOP GLOBAL APP BAR: Store Name • Page Switcher • Viewport Toggles • Undo/Redo • Preview • Publish CTA   │
├───────────────────────┬─────────────────────────────────────────────────┬──────────────────────────────┤
│      LEFT PANEL       │                  CENTER CANVAS                  │         RIGHT PANEL          │
│  (Navigation & Trees) │             (Live Interactive Stage)            │   (Component Inspector)      │
├───────────────────────┼─────────────────────────────────────────────────┼──────────────────────────────┤
│ [Pages]               │  ┌───────────────────────────────────────────┐  │ [Tabs: Content/Design/Layout]│
│ • Home (/)            │  │ Hover: Emerald Dashed Outline (#10B981)   │  │                              │
│ • Catalog (/catalog)  │  ├───────────────────────────────────────────┤  │ • Content Tab (Text/Media)  │
│ • Product Details     │  │ Selected: Emerald Solid Ring + Floating   │  │ • Design Tab (Colors/Shadow) │
│ • Cart / Checkout     │  │ Action Bar [↑][↓][Clone][Prompt][Delete]  │  │ • Layout Tab (Padding/Grid)  │
│                       │  ├───────────────────────────────────────────┤  │ • Data Tab (Bindings/Source) │
│ [Component Tree]      │  │                                           │  │ • Advanced Tab (Custom CSS)  │
│ ▾ Section 1: Hero     │  │ Responsive Stage:                         │  ├──────────────────────────────┤
│   - Badge             │  │ [ Desktop: 1280px / Tablet / Mobile: 390 ]│  │ Page Settings Panel          │
│   - Headline          │  │                                           │  │ Global Theme Panel           │
│   - Button            │  │                                           │  │ Anatomy Defaults Panel       │
│ + Add Section Button  │  └───────────────────────────────────────────┘  │                              │
└───────────────────────┴─────────────────────────────────────────────────┴──────────────────────────────┘
```

---

## 2. Left Panel Specification

The Left Panel (Width: `280px` - `320px`, collapsible) provides document organization, page switching, and hierarchy manipulation.

### Tabs & Views
1. **Pages Switcher**:
   * Lists all pages in the current blueprint (`Home`, `Catalog`, `Product`, `Story`, `Cart`, `Checkout`, `Policies`).
   * Clicking a page swaps the active canvas document instantly.
   * "Add Page" dialog allows creating custom landing pages or standard system routes.
2. **Component Tree (Layer Tree)**:
   * Real-time nested view of all sections and component nodes on the active page.
   * Drag-and-drop reordering handles (`::`) for rearranging sections vertically.
   * Eye icon toggle to quickly hide/show components (`visibility.hidden`).
   * Lock icon to prevent accidental canvas edits.
   * Clicking any node in the tree highlights and scrolls to that component on the center canvas.
3. **Section Library ("Add Section")**:
   * Modal / Slide-out panel presenting pre-composed Sovereign Section Templates:
     * *Hero Showcases* (Split Hero, Video Hero, Slider Hero).
     * *Product Grids* (Curated 4-column, Masonry, Festive Carousel).
     * *Brand Story* (Artisan Highlight, GI Tag Certificate, Video Reel).
     * *Conversion & Trust* (Testimonials, FAQs, Newsletter, Guarantee Bar).
4. **Block Library ("Add Block")**:
   * Drag-and-drop primitives to inject into existing sections: `button`, `badge`, `image`, `rich-text`, `custom-html`.
5. **AI Wireframe / Copilot Drawer**:
   * Quick input box: *"Add a festive countdown banner with gold accents"* -> generates and appends section into the component tree.

---

## 3. Center Canvas Specification

The Center Canvas provides a WYSIWYG rendering viewport with non-intrusive editing overlays.

### Viewport Modes
* **Desktop**: `1280px` centered canvas with subtle drop-shadow framing.
* **Tablet**: `768px` simulated iPad canvas.
* **Mobile**: `390px` simulated iPhone 15 Pro frame with device notch indicator.
* **Scale / Zoom**: Quick zoom presets (`50%`, `75%`, `100%`, `Fit to Screen`).

### Interaction & Selection Overlays
1. **Hover Outline**:
   * When hovering over any component, a subtle `1.5px dashed #10B981` (emerald) outline appears.
   * A small floating pill displays the component tag (e.g., `hero #sec_01`).
2. **Selected Outline**:
   * When clicked, the component is framed with a `2px solid #10B981` boundary ring.
   * Corner resize / padding handles appear if layout resizing is permitted.
3. **Floating Context Action Toolbar**:
   * Attached directly to the top-right corner of the selected component:
     * `[↑ Move Up]` - Swaps position with sibling above.
     * `[↓ Move Down]` - Swaps position with sibling below.
     * `[❐ Duplicate]` - Clones node with new unique ID.
     * `[✨ AI Refine]` - Opens inline prompt: *"Change headline to sound more poetic"*.
     * `[🗑️ Delete]` - Removes component with confirmation / undo support.
4. **Live In-Place Text Editing**:
   * Double-clicking headlines, subheadings, or button labels allows inline text editing with live cursor.

---

## 4. Top Header & Toolbar Specification

* **Store Identity**: Store name pill with live status badge (`Draft - Unsaved Changes` or `Synced`).
* **Page Switcher Dropdown**: Quick route selector (`/`, `/catalog`, `/cart`).
* **Viewport Switcher**: Segmented icon control `[Desktop 💻] [Tablet 📱] [Mobile 📲]`.
* **History Controls**:
  * `[↺ Undo]` (`Ctrl+Z` / `Cmd+Z`) - Rewinds state stack up to 50 actions.
  * `[↻ Redo]` (`Ctrl+Shift+Z` / `Cmd+Shift+Z`) - Advances state stack.
* **Save Blueprint**: Saves JSON tree to `blueprint_records` table in Supabase.
* **Draft Preview**: Opens isolated preview tab rendering exact canvas state without publish snapshot.
* **Publish Storefront**: Triggers the static compiler pipeline and serves to `http://localhost:3005/:slug`.

---

## 5. Right Side Panel (Component Inspector)

The Right Panel (Width: `340px` - `380px`) provides deep granular control over the selected component across **5 specialized inspector tabs**.

---

### Tab 1: Content
Focuses on textual copy, media assets, and functional links.
* **Props Editor**: Dynamically generated input controls based on component type:
  * Headline / Subtitle text areas.
  * Image source picker (Asset library uploader + Unsplash integration).
  * CTA Button text and target URL selector.
  * Badge text and icon picker.
  * Accordion FAQ item repeater (Add / Edit / Remove QA pairs).
  * Testimonial item repeater.

### Tab 2: Design
Focuses on visual aesthetics and colors.
* **Surface Style**: Solid, Transparent, Glassmorphic (`backdrop-blur`), Gradient.
* **Color Overrides**:
  * Background Color picker (with theme palette swatches).
  * Text Color & Muted Text Color.
  * Border Color & Accent Color.
* **Shadow Depth**: None, Soft (`shadow-sm`), Elevated (`shadow-lg`), Glow (`shadow-emerald-500/20`).
* **Opacity Slider**: 0% to 100%.

### Tab 3: Layout
Focuses on spacing, dimensions, alignment, and shapes.
* **Padding & Margin Controls**: Visual 4-box model (Top, Right, Bottom, Left) with linked toggle.
* **Dimensions**: Width (`Auto`, `Full Width`, `Custom px/%`), Min/Max Height.
* **Flexbox / Grid Alignment**:
  * Direction (`Row` / `Column`).
  * Justify (`Start`, `Center`, `Space-Between`, `End`).
  * Align (`Start`, `Center`, `Stretch`).
  * Gap slider (`0px` to `64px`).
* **Shape & Borders**:
  * Border Radius slider (`0px` square, `8px` rounded, `16px` smooth, `9999px` pill).
  * Border Width (`0px` to `4px`) and Style (`Solid`, `Dashed`, `None`).

### Tab 4: Data
Connects presentation components to live business records.
* **Data Source Selector**:
  * `Static / Manual` (Uses props defined in Content tab).
  * `Live Commerce Catalog` (Binds to `products`, `collections`, `orders`, `inventory`).
* **Filter Query**:
  * Collection filter (e.g. `category == "brassware"`).
  * Sort order (`Best Selling`, `Price: Low to High`, `Newest Arrivals`).
  * Limit count (`4`, `8`, `12`).
* **Inventory Stock Signal**:
  * Toggle: `Show 'Only X Left' alert when inventory < threshold`.

### Tab 5: Advanced
For power sellers and developer customizations.
* **Custom CSS Class**: Add custom Tailwind utility classes.
* **Inline Custom CSS**: Sandboxed CSS rule block targeting component ID.
* **Device Visibility Rules**:
  * Hide on Mobile (`hidden md:block`).
  * Hide on Desktop (`block md:hidden`).
* **HTML Tag Override**: Change wrapper tag (`<section>`, `<article>`, `<div>`, `<aside>`).
* **Raw JSON Inspector**: View and edit the component node's raw JSON representation.

---

## 6. Global Theme & Page Settings Panels

When no component is selected (or when toggled from the top toolbar), the Right Panel displays **Global Workspace Panels**:

### 1. Global Theme Panel
* **Color Palette Presets**: One-click theme switching (`Midnight Bazaar`, `Royal Jaipur Ruby`, `Imperial Indigo`, `Emerald Sovereign`).
* **Custom Color Tokens**: Primary, Secondary, Background, Surface, Text, Muted, Border.
* **Typography Tokens**:
  * Heading Font Family (`Cinzel`, `Playfair Display`, `Inter`, `Plus Jakarta Sans`).
  * Body Font Family (`Plus Jakarta Sans`, `Inter`, `Roboto`).
  * Base Font Size & Spacing Scale.
* **Global Radius**: Standardize curvature across all buttons, inputs, and cards (`4px`, `8px`, `12px`, `16px`).

### 2. Page Settings Panel
* **Page Title & Navigation Label**: e.g., "Artisan Catalog".
* **URL Slug**: e.g., `/catalog`.
* **SEO Meta Title & Meta Description**: Configures search engine snippet preview.
* **Social Sharing OpenGraph Image**: Upload custom preview image for WhatsApp / Twitter sharing.
* **Robots Indexing**: Toggle `index, follow` vs `noindex`.

### 3. Component Anatomy Defaults Panel
* Allows setting default props and styles for future components added to the canvas (e.g., all new buttons default to `variant="primary"` with `borderRadius="8px"`).

---

## 7. State Management & Undo/Redo Engine

The editor employs an immutable transaction stack:

```typescript
interface EditorState {
  past: StorefrontBlueprint[];       // History stack (max 50)
  present: StorefrontBlueprint;      // Current active blueprint
  future: StorefrontBlueprint[];     // Redo stack
  selectedComponentId: string | null;
  hoveredComponentId: string | null;
  activePageId: string;
  viewportMode: 'desktop' | 'tablet' | 'mobile';
  inspectorTab: 'content' | 'design' | 'layout' | 'data' | 'advanced';
  isDirty: boolean;
}
```

* Any user action (reordering sections, editing text, altering colors) records a deep snapshot into `past`.
* Keystrokes in text areas are debounced by 300ms before pushing to history.
* Triggering Undo restores `past.pop()` to `present` and moves previous state to `future`.

