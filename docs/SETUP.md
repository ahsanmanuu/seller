# Sovereign Storefront Studio — Local & Production Setup Guide

Welcome to the **Sovereign Storefront Studio & SellerHub Platform**. This guide provides step-by-step instructions for configuring your local environment, setting up the PostgreSQL database via Prisma, seeding baseline artisan catalog records, and launching the development server.

---

## 1. Prerequisites

Ensure your system meets the following minimum requirements:
- **Node.js**: `v20.0.0` or higher (`v22+` recommended)
- **Package Manager**: `npm` (v10+), `pnpm` (v9+), or `bun`
- **Database**: PostgreSQL `14+` (Local Postgres, Docker container, or hosted Supabase/Neon/Railway instance)
- **Operating System**: macOS, Linux, or Windows (PowerShell/WSL)

---

## 2. Clone & Install Dependencies

```bash
# Clone the repository
git clone https://github.com/sellerhub/sellerhub.git
cd sellerhub

# Install npm packages
npm install
```

---

## 3. Environment Variables Configuration

Copy `.env.example` to `.env` in the project root:

```bash
cp .env.example .env
```

Edit `.env` to configure your database and AI provider settings:

```env
# Application Server
PORT=3000
NODE_ENV=development
BASE_URL=http://localhost:3000

# Database Connection (PostgreSQL with PgBouncer or Direct connection)
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/sellerhub?schema=public"

# AI Provider Configuration ('mock' | 'openai' | 'anthropic' | 'gemini')
AI_PROVIDER="mock"
AI_MAX_REPAIR_RETRIES=3

# Optional AI API Keys (Only required if AI_PROVIDER is not 'mock')
OPENAI_API_KEY="sk-..."
ANTHROPIC_API_KEY="sk-ant-..."
GEMINI_API_KEY="AIzaSy..."

# Published Storefront Static Server
PUBLISHED_DEFAULT_PORT=4100
```

> **Note on Zero-Key Local Mode**: By default, `AI_PROVIDER="mock"` is active. You can generate, edit, preview, and publish full storefronts without any paid third-party AI keys.

---

## 4. Database Setup & Migrations

SellerHub uses **Prisma ORM** with PostgreSQL.

```bash
# Generate Prisma Client types
npx prisma generate

# Apply migrations to create schemas for Store, Product, Inventory, Order, Logistics, and Settings
npx prisma db push
```

---

## 5. Seed Sample Artisan Catalog

Populate your database with the authentic Indian artisan showcase:

```bash
# Run the seed script
npm run seed
```

The seeder populates:
- **Default Store**: *ArtisanCrafts by Priya* (GI-tagged brassware, Banarasi silks, Moradabad metalcraft)
- **10 Core Products**: Hand-cast Mayur Urli, Katan Silk Saree, Dhokra tribal statues, etc.
- **Inventory Warehouse Records**: Initial stock counts, low-stock thresholds, and replenishment alerts.
- **Logistics Delivery Methods**: BlueDart Air Express, India Post Insured Transit, Delhivery Surface.
- **Store Policies & Settings**: Authenticity certifications, return guidelines, and GST rates.

---

## 6. Launching the Development Server

Start the Next.js development server:

```bash
npm run dev
```

The application will be accessible at:
- **Studio Builder / AI Chat**: [http://localhost:3000/builder/chat](http://localhost:3000/builder/chat)
- **Visual Page Editor**: [http://localhost:3000/builder/editor](http://localhost:3000/builder/editor)
- **Draft Preview Canvas**: [http://localhost:3000/preview/draft](http://localhost:3000/preview/draft)
- **Admin Inventory Manager**: [http://localhost:3000/admin/inventory](http://localhost:3000/admin/inventory)
- **Admin Orders Ledger**: [http://localhost:3000/admin/orders](http://localhost:3000/admin/orders)
- **Admin Logistics Grid**: [http://localhost:3000/admin/logistics](http://localhost:3000/admin/logistics)
- **Admin Store Settings**: [http://localhost:3000/admin/store-settings](http://localhost:3000/admin/store-settings)

---

## 7. Starting the Published Static Server

Published storefronts are output to `/published/{storeId}` as standalone, self-contained HTML/CSS/JS applications. To serve them locally:

```bash
node scripts/serve-published.mjs
```

By default, the server listens on port `4100`:
- **Published Storefront**: `http://localhost:4100/{storeId}`
- *Example*: `http://localhost:4100/store_artisan_crafts`

If port `4100` is already in use by another service, the script will automatically discover and bind to the next available port (e.g. `4101`, `4102`).

