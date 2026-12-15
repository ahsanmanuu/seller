# Sovereign Storefront Admin & Live Data Management Guide

The **SellerHub Admin Portal** provides merchant control over inventory stock, order fulfillment, shipping methods, and global store settings. All admin records dynamically populate into the Visual Page Editor via the **Data Binding Layer**.

---

## 1. Admin Navigation Routes

| Module | Route | Key Capabilities |
|---|---|---|
| **Inventory** | `/admin/inventory` | Add/Edit/Delete products, SKU tracking, stock quantities, stock status toggles, featured badges. |
| **Orders** | `/admin/orders` | Order management, payment reconciliation, delivery status tracking, customer drawer. |
| **Logistics** | `/admin/logistics` | BlueDart/Delhivery/India Post methods, free shipping thresholds, COD and pickup toggles, zones. |
| **Settings** | `/admin/store-settings` | Store title, logo, favicon, contact phone/email, address, currency, payment options, policies. |

---

## 2. Inventory Management (`/admin/inventory`)

### Adding and Editing Products
1. Navigate to `/admin/inventory` and click **"Add Product"**.
2. Fill in the required fields:
   - **Name**: e.g., *Pure Katan Banarasi Silk Saree*
   - **SKU**: Unique identifier, e.g., `KATAN-BANARASI-01`
   - **Price & Compare MRP**: In Indian Paise (e.g. ₹14,999.00 = `1499900`)
   - **Stock Quantity**: Physical warehouse count
   - **Stock Status**: `in_stock` (Green), `low_stock` (Amber), or `out_of_stock` (Red)
   - **Category**: Metalware, Textiles, Pottery, Woodcraft, Jewelry
   - **Featured Toggle**: Displays royal "Featured Masterwork" badge on storefront cards

### Live API Endpoints
- `GET /api/data/products`: List all products
- `POST /api/data/products`: Create a product
- `PUT /api/data/products`: Update product details
- `DELETE /api/data/products`: Delete a product
- `GET /api/data/inventory`: Retrieve warehouse stock statuses
- `PUT /api/data/inventory`: Update stock counts and thresholds

---

## 3. Orders Management (`/admin/orders`)

Track live customer orders across fulfillment stages:
- **Order Details**: Customer name, phone, address, ordered line items, subtotal, and tax.
- **Payment Status**: `paid`, `pending`, `refunded`, `failed`.
- **Fulfillment Status**: `unfulfilled`, `packed`, `shipped`, `delivered`, `returned`.
- **Quick Status Updates**: Click status buttons to advance orders through fulfillment pipelines.

### Live API Endpoints
- `GET /api/data/orders`: List all orders
- `POST /api/data/orders`: Create order
- `PUT /api/data/orders`: Update order status or tracking details

---

## 4. Logistics & Shipping Methods (`/admin/logistics`)

Configure hyperlocal and pan-India shipping:
- **Delivery SLAs**: e.g., *2-3 business days express air*
- **Shipping Rates**: Base delivery fee per order
- **Free Shipping Threshold**: Orders above this threshold receive complimentary shipping (e.g., `₹1,999.00`).
- **COD & Pickup Flags**: Toggle Cash on Delivery and Atelier Pickup availability.

### Live API Endpoints
- `GET /api/data/logistics`: List shipping methods
- `POST /api/data/logistics`: Add shipping method
- `PUT /api/data/logistics`: Update SLA, pricing, or active state

---

## 5. Store Settings (`/admin/store-settings`)

Configure brand profile and legal policies:
- **Store Name & Tagline**: Displayed in the storefront header and meta titles.
- **Branding Assets**: Store logo URL and browser favicon.
- **Contact Concierge**: Phone number, support email, physical studio address.
- **Currency & Locale**: `INR` (₹) or international multi-currency.
- **Policies**: Shipping terms, return window (e.g., 7-day authentic return policy), and authenticity certificates.

### Live API Endpoints
- `GET /api/data/settings`: Retrieve settings
- `PUT /api/data/settings`: Update settings and policies

---

## 6. Real-Time Data Population into the Editor

The Visual Page Editor supports 3 data modes switchable in the toolbar:
1. **Sample Mode**: Uses pre-configured baseline artisan data for design exploration.
2. **Live Mode**: Fetches real-time database records from `/api/data/*`. Any changes made in `/admin/inventory` or `/admin/store-settings` instantly reflect on the editor canvas.
3. **Snapshot Mode**: Freezes a point-in-time snapshot of the database for offline review.

### Dynamic Binding Slots:
- `settings.storeName` ──► Header brand title, footer copyright, and page titles.
- `logistics.freeAbove` ──► Announcement bar promotion ticker.
- `products` ──► Product Grid card titles, images, and prices.
- `inventory.stockStatus` ──► Product Card status badge (`In Stock`, `Low Stock`, `Sold Out`).

