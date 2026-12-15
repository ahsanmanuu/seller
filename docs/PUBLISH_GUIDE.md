# Sovereign Storefront Publishing & Localhost Static Hosting Guide

This guide explains the complete lifecycle of saving drafts, inspecting responsive previews, running the publish compilation pipeline, and hosting standalone storefronts locally.

---

## 1. Publishing Workflow Overview

```
 [Visual Editor]
        │  Click "Save Draft"
        ▼
 [Draft Envelope Persistence] (PostgreSQL Prisma / File Fallback)
        │  Click "Publish"
        ▼
 [Publish Pipeline Orchestrator] (/api/store/publish)
        ├── 1. Validate Blueprint Schema (Zod)
        ├── 2. Freeze Data Snapshot (products.json, settings.json, logistics.json)
        ├── 3. Generate Standalone Theme CSS (assets/css/store.css)
        ├── 4. Generate Standalone Client Runtime JS (assets/js/store.js)
        ├── 5. Copy Brand Assets & SVG Crests (assets/images/)
        ├── 6. Render All 8 Static HTML Pages (React Server DOM to HTML5)
        └── 7. Clean Builder Attributes (Strips internal data-component-id)
        │
        ▼
 [Published Directory Output] (/published/{storeId}/)
        │
        ▼
 [Localhost Static Server] (http://localhost:4100/{storeId})
```

---

## 2. Saving Drafts & Draft Preview

### Save Blueprint
In the Visual Editor (`/builder/editor`):
1. Click the **"Save Draft"** button in the top toolbar or press `Ctrl+S` / `Cmd+S`.
2. The dirty state indicator changes from **Unsaved Changes** to **Saved**.
3. The store blueprint, page structures, theme variables, and component overrides are persisted to PostgreSQL (or `lib/data/fallback/saved-blueprint.json` if offline).
4. An incremental version number and timestamp are saved in the database.

### Draft Preview Route
Navigate to:
```
http://localhost:3000/preview/draft
```
- **Live In-Memory & Database Sync**: Renders the current working draft using your active data source mode (`sample`, `live`, or `snapshot`).
- **Responsive Viewport Switcher**: Toggle Desktop (1280px), Tablet (768px), or Mobile (390px) frames with a single click.
- **Unpublished Draft Banner**: Visual indication that draft changes are uncommitted to production.

---

## 3. The Publish Pipeline API (`/api/store/publish`)

To trigger publication programmatically:

```bash
curl -X POST http://localhost:3000/api/store/publish \
  -H "Content-Type: application/json" \
  -d '{
    "storeId": "store_artisan_crafts"
  }'
```

**Successful Response:**
```json
{
  "success": true,
  "data": {
    "storeId": "store_artisan_crafts",
    "storeName": "ArtisanCrafts by Priya",
    "url": "http://localhost:4100/store_artisan_crafts",
    "port": 4100,
    "pagesGenerated": [
      "index.html",
      "shop.html",
      "product.html",
      "cart.html",
      "checkout.html",
      "contact.html",
      "about.html",
      "faq.html"
    ],
    "publishedAt": "2026-11-06T21:45:00.000Z"
  }
}
```

---

## 4. Output Folder Structure (`/published/{storeId}`)

Every published storefront is compiled into a completely self-contained static directory with **zero dependencies on Next.js or the editor runtime**:

```
/published/{storeId}/
  ├── index.html                  # Homepage (Hero, collections, artisan story)
  ├── shop.html                   # Filterable product catalog
  ├── product.html                # Product detail template with buy actions
  ├── cart.html                   # Cart summary page
  ├── checkout.html               # Multi-step checkout & payment selection
  ├── contact.html                # Concierge inquiry form
  ├── about.html                  # Guild history and master craftsman story
  ├── faq.html                    # Accordion FAQ & transit guidelines
  ├── assets/
  │   ├── css/
  │   │   └── store.css           # Standalone CSS with CSS theme variables
  │   ├── js/
  │   │   └── store.js            # Standalone Vanilla JS (Cart, menu, filters)
  │   └── images/
  │       ├── brand-crest.svg     # Brand emblem icon
  │       ├── favicon.svg         # Standalone favicon
  │       └── placeholder.svg     # Fallback placeholder image
  └── data/
      ├── store.json              # Frozen store metadata
      ├── products.json           # Catalog products snapshot
      ├── settings.json           # Store settings & policies
      └── logistics.json          # Active delivery methods & SLAs
```

---

## 5. Localhost Server & Port Collision Handling

Start the static file server:

```bash
node scripts/serve-published.mjs
```

### Port Conflict Discovery:
1. The server attempts to bind to port `4100`.
2. If port `4100` is already in use by another process, the server catches `EADDRINUSE` and increments to `4101`, `4102`, etc., until an open port is bound.
3. Access your published stores at:
   ```
   http://localhost:4100/{storeId}
   ```

---

## 6. Republishing & Static Cache Invalidation

When you make edits in the Studio Editor and click **Publish** again:
- The existing files in `/published/{storeId}` are overwritten in-place with freshly rendered static HTML and CSS variables.
- Data snapshots (`data/products.json`, `data/settings.json`) are updated with the latest live inventory.
- Simply refresh your browser tab on `http://localhost:4100/{storeId}` to view the updated storefront immediately.

