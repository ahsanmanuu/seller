# Sovereign Commerce Data Model & Entity Specifications

This document defines the core data models supporting the SellerHub Sovereign Storefront Builder. It establishes the database schema, relational entities, TypeScript interfaces, and the strict architectural boundary between **Business Admin Data** and **Storefront Presentation Blueprints**.

---

## 1. Architectural Layer Separation

To maintain operational integrity and prevent design customizations from corrupting real financial or inventory records:

```
┌────────────────────────────────────────────────────────────────────────┐
│                   SOVEREIGN BUSINESS ADMIN LAYER                       │
│  (Supabase / PostgreSQL Canonical System of Record - STRICT COMMERCE)  │
├─────────────────┬─────────────────┬──────────────────┬─────────────────┤
│    Product      │  InventoryItem  │      Order       │ LogisticsMethod │
│  (SKUs, Prices) │ (Stock, Alerts) │ (Sales, Status)  │ (Carriers, SLAs)│
└────────┬────────┴────────┬────────┴────────┬─────────┴────────┬────────┘
         │                 │                 │                  │
         └─────────────────┼─────────────────┘                  │
                           ▼                                    ▼
                ┌─────────────────────┐             ┌─────────────────────┐
                │   DATA ADAPTER      │             │    StoreSettings    │
                │   (Read-Only View)  │             │ (Currency, Policies)│
                └──────────┬──────────┘             └──────────┬──────────┘
                           │                                   │
                           ▼                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                 STOREFRONT PRESENTATION BLUEPRINT LAYER                │
│            (Independent Versioned JSON Trees & Static Assets)          │
├──────────────────────────────────────┬─────────────────────────────────┤
│           BlueprintRecord            │       PublishedDeployment       │
│    (Layout, Themes, Blocks, Styles)  │  (Static HTML/CSS, Dist Artifacts)
└──────────────────────────────────────┴─────────────────────────────────┘
```

* **Rule 1**: The visual editor can **never** mutate `Product.price`, `InventoryItem.stock_quantity`, or `Order.total_amount`.
* **Rule 2**: Presentation components receive read-only projections via the **Data Adapter Layer**.
* **Rule 3**: Modifying colors, hero typography, or page order in `BlueprintRecord` has **zero** effect on warehouse sync or courier booking APIs.

---

## 2. Entity Schemas & TypeScript Definitions

---

### 1. `Product`
Represents sellable catalog items displayed in storefront collections and grids.

```typescript
export interface Product {
  id: string;                         // UUID primary key (e.g., "prod_01h7...")
  store_id: string;                   // Foreign key referencing Store.id
  title: string;                      // Display name (e.g., "Moradabad Pure Brass Diya")
  slug: string;                       // URL slug (e.g., "moradabad-pure-brass-diya")
  description: string;                // Full markdown or HTML description
  short_description?: string;         // Teaser for cards and search snippets
  sku: string;                        // Stock Keeping Unit identifier
  price: number;                      // Active selling price in lowest currency unit (e.g. 149900 for ₹1499.00)
  compare_at_price?: number;          // Original MRP for discount calculation
  cost_price?: number;                // Seller's private acquisition cost (Never leaked to storefront)
  currency: string;                   // ISO 4217 currency code (e.g., "INR", "USD")
  images: ProductImage[];             // Array of ordered media items
  category: string;                   // Category taxonomy key (e.g., "home-decor")
  tags: string[];                     // Searchable tags (e.g., ["brass", "handcrafted", "diwali"])
  artisan_origin?: string;            // Regional heritage origin (e.g., "Jaipur, Rajasthan")
  gi_tagged: boolean;                 // Geographical Indication certified authenticity
  is_published: boolean;              // Storefront visibility flag
  created_at: string;                 // ISO 8601 timestamp
  updated_at: string;                 // ISO 8601 timestamp
}

export interface ProductImage {
  id: string;
  url: string;                        // CDN image URL
  alt: string;                        // Accessible image description
  is_primary: boolean;                // Main thumbnail flag
  sort_order: number;
}
```

---

### 2. `InventoryItem`
Tracks warehouse location, batch allotments, safety stock, and real-time inventory counts.

```typescript
export interface InventoryItem {
  id: string;                         // UUID primary key
  store_id: string;                   // Foreign key referencing Store.id
  product_id: string;                 // Foreign key referencing Product.id
  sku: string;                        // Synced SKU
  stock_quantity: number;             // Real-time physical units available
  reserved_quantity: number;          // Units locked in active pending checkouts
  available_quantity: number;         // Computed (stock_quantity - reserved_quantity)
  low_stock_threshold: number;        // Threshold for triggering seller replenishment alerts (e.g. 5)
  allow_backorder: boolean;           // Whether buyers can purchase when stock = 0
  warehouse_location?: string;        // Physical warehouse or shelf identifier (e.g., "WH-DEL-A4")
  updated_at: string;
}
```

* **Storefront Integration**: The `product-card` and `product-grid` components check `available_quantity > 0` to display either the active **"Add to Cart"** button or the **"Sold Out"** badge.

---

### 3. `Order`
Captures confirmed customer orders, payment status, and fulfillment states.

```typescript
export interface Order {
  id: string;                         // UUID primary key (e.g., "ord_9872...")
  order_number: string;               // Human-readable reference (e.g., "#SH-2026-1042")
  store_id: string;                   // Foreign key referencing Store.id
  customer_id?: string;               // Optional registered customer reference
  customer_email: string;             // Buyer contact email
  customer_phone: string;             // Buyer contact phone (e.g., "+919876543210")
  shipping_address: Address;          // Full delivery address
  billing_address: Address;           // Tax billing address
  line_items: OrderLineItem[];        // Purchased products snapshot
  subtotal_amount: number;            // Total before tax and shipping
  tax_amount: number;                 // Calculated GST / sales tax
  shipping_amount: number;            // Applied shipping charge
  discount_amount: number;            // Coupon or promo deductions
  total_amount: number;               // Final charged amount
  currency: string;                   // "INR"
  payment_status: 'pending' | 'authorized' | 'paid' | 'failed' | 'refunded';
  fulfillment_status: 'unfulfilled' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  logistics_method_id?: string;       // Foreign key referencing LogisticsMethod.id
  tracking_number?: string;           // Courier AWB tracking number
  created_at: string;
  updated_at: string;
}

export interface OrderLineItem {
  product_id: string;
  sku: string;
  title: string;
  unit_price: number;
  quantity: number;
  total_price: number;
  image_url?: string;
}

export interface Address {
  full_name: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
}
```

---

### 4. `LogisticsMethod`
Defines available courier partners, delivery SLAs, shipping zones, and rates.

```typescript
export interface LogisticsMethod {
  id: string;                         // UUID primary key (e.g., "log_bd_express")
  store_id: string;                   // Foreign key referencing Store.id
  carrier_name: string;               // Carrier partner (e.g., "BlueDart Express", "Delhivery")
  service_level: string;              // "Standard Surface", "Air Express", "Same-Day Hyperlocal"
  base_rate: number;                  // Base cost for up to 500g in cents/paise
  per_kg_rate: number;                // Additional cost per kg
  free_shipping_threshold?: number;   // Minimum cart value for free delivery (e.g., ₹2,500)
  estimated_days_min: number;         // e.g., 2
  estimated_days_max: number;         // e.g., 4
  is_active: boolean;                 // Active for customer checkout
  supported_pincodes?: string[];      // Whitelisted serviceable pincodes (or wildcard all)
}
```

* **Storefront Integration**: Read by `checkout-summary` and `cart-summary` to display dynamic estimated delivery time ("Arrives in 2-4 business days via BlueDart") and free shipping progress bars.

---

### 5. `StoreSettings`
Seller-wide operational configuration including business details, compliance, and policies.

```typescript
export interface StoreSettings {
  id: string;                         // Primary key
  store_id: string;                   // Foreign key referencing Store.id
  legal_business_name: string;        // Registered corporate / LLP / proprietary name
  gstin?: string;                     // Indian GST Identification Number
  pan?: string;                       // Permanent Account Number
  default_currency: string;           // "INR"
  timezone: string;                   // "Asia/Kolkata"
  support_email: string;              // Public customer support email
  support_phone: string;              // Public support phone / WhatsApp hotline
  return_window_days: number;         // e.g., 7 days
  cod_enabled: boolean;               // Cash on Delivery active flag
  cod_fee?: number;                   // Convenience charge for COD
  shipping_policy_markdown: string;   // Full policy text
  refund_policy_markdown: string;     // Full policy text
  terms_policy_markdown: string;      // Full policy text
  privacy_policy_markdown: string;    // Full policy text
  social_links: {
    instagram?: string;
    facebook?: string;
    twitter?: string;
    youtube?: string;
    whatsapp?: string;
  };
}
```

* **Storefront Integration**: Automatically binds to `header`, `footer`, `contact-form`, and `policy-block` components without requiring manual seller copy-pasting.

---

### 6. `Store`
The central multi-tenant store record connecting users, domains, blueprints, and deployments.

```typescript
export interface Store {
  id: string;                         // UUID primary key (e.g., "store_raj_artisan_01")
  seller_id: string;                  // Owning user account ID
  name: string;                       // Store public title (e.g., "ArtisanCrafts by Priya")
  slug: string;                       // Canonical sub-path / subdomain identifier (e.g., "artisancrafts")
  custom_domain?: string;             // Custom mapped domain (e.g., "artisancrafts.in")
  category: string;                   // "Handicrafts & Decor", "Apparel", "Gourmet Foods"
  brand_personality: string;          // "Royal Heritage, Artisanal, Luxurious"
  logo_url?: string;                  // Store logo asset URL
  favicon_url?: string;               // Store browser favicon asset URL
  status: 'draft' | 'active' | 'suspended';
  created_at: string;
  updated_at: string;
}
```

---

### 7. `BlueprintRecord`
The versioned, serializable storefront design blueprint containing the entire structural JSON tree.

```typescript
export interface BlueprintRecord {
  id: string;                         // UUID primary key
  store_id: string;                   // Foreign key referencing Store.id
  version: number;                    // Incremental version number (1, 2, 3...)
  name: string;                       // Descriptive revision title (e.g., "Festive Diwali 2026 Release")
  status: 'draft' | 'published' | 'archived';
  blueprint_data: StorefrontBlueprint;// Full JSON schema compliant with BLUEPRINT_SCHEMA.md
  created_by: string;                 // User ID or "AI_AGENT"
  created_at: string;
  updated_at: string;
}
```

---

### 8. `PublishedDeployment`
Represents an immutable snapshot of static HTML/CSS/JS compiled artifacts deployed to disk or CDN.

```typescript
export interface PublishedDeployment {
  id: string;                         // UUID primary key (e.g., "deploy_20261106_001")
  store_id: string;                   // Foreign key referencing Store.id
  blueprint_id: string;               // Associated BlueprintRecord.id
  deployment_target: 'localhost' | 'edge_cdn' | 's3_bucket';
  published_url: string;              // Accessible URL (e.g., "http://localhost:3005/artisancrafts")
  output_directory: string;           // Path on disk (e.g., "dist/stores/artisancrafts")
  snapshot_hash: string;              // SHA-256 fingerprint of compiled artifacts
  total_files_count: number;          // Total compiled files (HTML, CSS, JS, data JSONs)
  bundle_size_kb: number;             // Total static bundle weight (must be < 500KB)
  published_at: string;               // ISO 8601 timestamp
  published_by: string;               // User ID
}
```

---

## 3. Database Schema (PostgreSQL DDL)

```sql
-- Sovereign Commerce PostgreSQL Schema

CREATE TABLE stores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    custom_domain VARCHAR(255) UNIQUE,
    category VARCHAR(100) NOT NULL,
    brand_personality TEXT,
    logo_url TEXT,
    favicon_url TEXT,
    status VARCHAR(50) DEFAULT 'draft',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    short_description TEXT,
    sku VARCHAR(100) NOT NULL,
    price INT NOT NULL,
    compare_at_price INT,
    cost_price INT,
    currency VARCHAR(10) DEFAULT 'INR',
    images JSONB NOT NULL DEFAULT '[]'::jsonb,
    category VARCHAR(100) NOT NULL,
    tags TEXT[] DEFAULT '{}',
    artisan_origin VARCHAR(255),
    gi_tagged BOOLEAN DEFAULT FALSE,
    is_published BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_store_sku UNIQUE (store_id, sku)
);

CREATE TABLE inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku VARCHAR(100) NOT NULL,
    stock_quantity INT NOT NULL DEFAULT 0,
    reserved_quantity INT NOT NULL DEFAULT 0,
    low_stock_threshold INT NOT NULL DEFAULT 5,
    allow_backorder BOOLEAN DEFAULT FALSE,
    warehouse_location VARCHAR(100),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(50) UNIQUE NOT NULL,
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    customer_id UUID,
    customer_email VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(50) NOT NULL,
    shipping_address JSONB NOT NULL,
    billing_address JSONB NOT NULL,
    line_items JSONB NOT NULL,
    subtotal_amount INT NOT NULL,
    tax_amount INT NOT NULL DEFAULT 0,
    shipping_amount INT NOT NULL DEFAULT 0,
    discount_amount INT NOT NULL DEFAULT 0,
    total_amount INT NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    payment_status VARCHAR(50) DEFAULT 'pending',
    fulfillment_status VARCHAR(50) DEFAULT 'unfulfilled',
    logistics_method_id UUID,
    tracking_number VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE logistics_methods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    carrier_name VARCHAR(100) NOT NULL,
    service_level VARCHAR(100) NOT NULL,
    base_rate INT NOT NULL,
    per_kg_rate INT NOT NULL DEFAULT 0,
    free_shipping_threshold INT,
    estimated_days_min INT NOT NULL DEFAULT 2,
    estimated_days_max INT NOT NULL DEFAULT 5,
    is_active BOOLEAN DEFAULT TRUE,
    supported_pincodes TEXT[]
);

CREATE TABLE store_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID UNIQUE NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    legal_business_name VARCHAR(255) NOT NULL,
    gstin VARCHAR(50),
    pan VARCHAR(50),
    default_currency VARCHAR(10) DEFAULT 'INR',
    timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
    support_email VARCHAR(255) NOT NULL,
    support_phone VARCHAR(50) NOT NULL,
    return_window_days INT DEFAULT 7,
    cod_enabled BOOLEAN DEFAULT TRUE,
    cod_fee INT DEFAULT 0,
    shipping_policy_markdown TEXT,
    refund_policy_markdown TEXT,
    terms_policy_markdown TEXT,
    privacy_policy_markdown TEXT,
    social_links JSONB DEFAULT '{}'::jsonb
);

CREATE TABLE blueprint_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    version INT NOT NULL DEFAULT 1,
    name VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'draft',
    blueprint_data JSONB NOT NULL,
    created_by VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE published_deployments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    blueprint_id UUID NOT NULL REFERENCES blueprint_records(id),
    deployment_target VARCHAR(50) DEFAULT 'localhost',
    published_url TEXT NOT NULL,
    output_directory TEXT NOT NULL,
    snapshot_hash VARCHAR(128) NOT NULL,
    total_files_count INT NOT NULL,
    bundle_size_kb INT NOT NULL,
    published_at TIMESTAMPTZ DEFAULT NOW(),
    published_by VARCHAR(100) NOT NULL
);

-- Indices for rapid querying & storefront lookup
CREATE INDEX idx_products_store ON products(store_id);
CREATE INDEX idx_products_slug ON products(slug);
CREATE INDEX idx_inventory_store_sku ON inventory_items(store_id, sku);
CREATE INDEX idx_orders_store ON orders(store_id);
CREATE INDEX idx_blueprints_store_status ON blueprint_records(store_id, status);
CREATE INDEX idx_deployments_store ON published_deployments(store_id);
```

---

## 4. Live Preview Population Contract

When the preview canvas renders, the **Data Adapter** dynamically hydrates blueprint nodes using the following mapping:

| Component Type | Bound Entity | Field Mapping |
|:---|:---|:---|
| `header` | `Store` & `StoreSettings` | `store.name` ➔ logoText, `store.logo_url` ➔ logoImageUrl |
| `announcement-bar` | `StoreSettings` | `settings.announcementMessage` ➔ message |
| `product-grid` | `Product[]` & `InventoryItem[]` | Fetches active products, joins stock for "In Stock" chip |
| `product-card` | `Product` | `price`, `compare_at_price`, `images[0]`, `artisan_origin` |
| `footer` | `StoreSettings` | `support_email`, `support_phone`, `social_links` |
| `policy-block` | `StoreSettings` | `shipping_policy_markdown`, `refund_policy_markdown` |
| `checkout-summary`| `LogisticsMethod` & Cart | Calculates exact shipping rate by selected carrier |

This strict, unidirectional data pipeline guarantees that the visual builder remains completely reactive, accurate, and completely non-destructive to real transactional commerce records.

