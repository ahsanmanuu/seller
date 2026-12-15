# Sovereign Visual Page Editor & Studio Guide

The **Sovereign Studio Visual Editor** (`/builder/editor`) is a pair-programming and visual builder interface for customizing every section, component, theme variable, and page layout of your storefront.

---

## 1. Creating a Storefront via AI Chat (`/builder/chat`)

1. Open `/builder/chat`.
2. Answer the 6 conversational storefront architect questions:
   - **Store Name & Brand**: e.g., *ArtisanCrafts by Priya*
   - **Category**: Fashion, Jewelry, Metalware, Home Decor, etc.
   - **Artisan Provenance / Story**: e.g., *Generational Moradabad brass castings and Katan silks*
   - **Brand Colors & Personality**: Heritage Gold, Royal Velvet, Botanical Sage
   - **Required Pages**: Home, Shop, Product, Cart, Contact
3. Click **"Generate Storefront"**.
4. The generation pipeline validates the response against `StoreBlueprintSchema` and opens `/builder/editor` with your customized store.

---

## 2. Editor Layout Anatomy

The editor shell consists of 4 synchronized zones:

```
┌────────────────────────────────────────────────────────────────────────┐
│ TOP TOOLBAR: Page Switcher | Viewport (Desktop/Tablet/Mobile) | Save | Publish │
├──────────────┬──────────────────────────────────────────┬──────────────┤
│ LEFT SIDEBAR │              CENTER CANVAS               │ RIGHT PANEL  │
│              │                                          │              │
│ • Pages List │ • Live Interactive Preview               │ • Content    │
│ • Section Tree│ • Hover Outline                          │ • Design     │
│ • Add Section│ • Selected Component Ring                │ • Layout     │
│ • Data Mode  │ • Drag & Drop Reorder                    │ • Data Bind  │
│              │                                          │ • Advanced   │
└──────────────┴──────────────────────────────────────────┴──────────────┘
```

---

## 3. Selecting & Editing Components

### Selecting a Component
- Click any section or block in the Center Canvas or select it from the Left Sidebar Structure Tree.
- The selected element is highlighted with an emerald selection outline.
- The Right Inspector Panel automatically opens to inspect that component's schema.

### Right Inspector Panel Tabs:
1. **Content Tab**:
   - Title, subtitle, ticker message, button label, button link, product picker, image picker.
2. **Design Tab**:
   - Background color, text color, font size, border radius, box shadow, padding, opacity.
3. **Layout Tab**:
   - Max width, container alignment, margin, padding, flex direction, grid columns, gap.
4. **Data Tab**:
   - Data source mode (`sample`, `live`, `snapshot`), slot binding selection (`settings.storeName`, `products`, `logistics.freeAbove`).
5. **Advanced Tab**:
   - Custom CSS classes, visibility toggles (hide on Mobile, Tablet, or Desktop), element lock toggle.

---

## 4. Page Settings & Global Theme Settings

### Page Settings Panel
Click **"Page Settings"** in the left sidebar:
- **Page Name & Route Path**: e.g. `Home` (`/`), `Shop` (`/shop`)
- **SEO Meta Title & Description**: Optimized for search engine indexation.
- **Layout Template**: `default` (Full header + footer), `minimal` (No header/footer), `landing` (Announcement + hero only).
- **Background Color & Background Image**: Page-level overrides.
- **Container Max Width**: Custom pixel width (e.g. `1280px`).

### Global Theme Settings Panel
Click **"Theme Settings"** in the toolbar or sidebar:
- **Color Palette**: Primary Brand, Secondary, Surface, Background, Accent, Text, Muted, Success, Danger.
- **Typography**: Heading Font (`Cinzel`, `Playfair Display`), Body Font (`Plus Jakarta Sans`), Base Font Size (`16px`).
- **Shape & Radii**: Button Radius (`8px`), Card Radius (`12px`), Badge Radius (`9999px`).
- **Elevation**: Card Shadow, Button Shadow.

---

## 5. Adding and Reordering Sections

### Adding a Section
1. Click **"+ Add Section"** in the Left Sidebar.
2. Choose from 7 categorized presets:
   - **Marketing**: Hero Banner, Slide Carousel, Announcement Bar
   - **Products**: Product Grid, Collection List, Product Spotlight
   - **Content**: Image with Text, Rich Text Block, Custom HTML Embed
   - **Trust**: Customer Testimonials, Provenance Badges
   - **Support**: FAQ Accordion, Customer Concierge Form
   - **Commerce**: Cart Summary, Checkout Summary, Policy Block
   - **Layout**: Section Container, Grid Container, Column Container
3. The new component is automatically assigned a collision-free unique ID and inserted into the page.

### Reordering Sections
- Use the **Move Up (▲)** and **Move Down (▼)** buttons in the Left Sidebar to adjust section placement.
- Or specify an explicit array of IDs in `page.sectionOrder`.
- The live canvas immediately reflects the updated visual order.

---

## 6. Saving, Previewing, and Publishing

- **Save Draft (`Ctrl+S`)**: Persists the blueprint and clears the dirty flag.
- **Draft Preview**: Click **"Preview"** to open `/preview/draft` in a dedicated tab.
- **Publish**: Click **"Publish"** to compile static HTML/CSS/JS output into `/published/{storeId}`. A modal displays the live URL `http://localhost:4100/{storeId}` with a 1-click **"Open in New Tab"** button.

