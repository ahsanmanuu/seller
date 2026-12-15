---
name: free-for-dev
description: >-
  Search, evaluate, and integrate 1,300+ free-tier developer tools, cloud platforms,
  APIs, AI models, databases, storage, email, and monitoring from the curated free-for-dev
  catalog. Use when designing zero-cost or VPS-friendly SaaS architecture, finding free APIs,
  or replacing paid cloud services with verified free tiers.
---

# Free Developer Resources & Infrastructure Skill

This skill allows Antigravity agents to discover, query, and integrate free-tier developer infrastructure from the official [free-for-dev](https://github.com/ripienaar/free-for-dev) repository (over 1,300 services across 57 categories).

## When to Use

- When selecting zero-cost architectural components (Postgres DB, Object Storage, Transactional Email, Monitoring, CDN, AI reasoning).
- When a user asks how to run SellerHub or any SaaS on a budget or minimum VPS specification.
- When an agent needs a specialized third-party API (e.g. SMS, WhatsApp, Geocoding, Translation, Scraping/Search, Auth) with a generous free tier.
- When evaluating alternatives to paid cloud infrastructure (e.g., Cloudflare R2 vs AWS S3, Neon vs RDS, Brevo vs SendGrid).

## Available Categories

The catalog contains 57 infrastructure categories including:
- **Generative AI & ML**: Google AI Studio (Gemini 2.5 Flash), Hugging Face, Cohere, Groq, Together AI
- **Managed Data Services & DBs**: Neon Serverless Postgres, Supabase, Turso (libSQL), PlanetScale, MongoDB Atlas
- **Storage and Media Processing**: Cloudflare R2 (zero egress fees), Backblaze B2, ImageKit, Cloudinary
- **Email Delivery**: Brevo (300/day free forever), Resend (3,000/mo free), Mailgun, Postmark
- **Messaging and Streaming**: Upstash Redis/Kafka, Pusher, Ably, CloudAMQP
- **Monitoring & Uptime**: Uptime Kuma, Better Stack, Cronitor, Grafana Cloud
- **Search**: Meilisearch (self-hosted), Algolia, Typesense
- **Authentication & User Management**: Supabase Auth, Clerk, Kinde, Stytch, Descope
- **PaaS & Web Hosting**: Vercel, Cloudflare Pages, Netlify, Render, Railway, Fly.io

---

## How to Query the Catalog

### 1. Via CLI Script (Direct Agent Execution)
Run the bundled search script:
```bash
node .agents/skills/free-for-dev/scripts/search.js "postgres"
node .agents/skills/free-for-dev/scripts/search.js "gemini" --category "Generative AI"
node .agents/skills/free-for-dev/scripts/search.js --category "Storage and Media Processing" --limit 10
```

### 2. Via SellerHub REST API
SellerHub exposes the indexed catalog directly:
- `GET /api/free-resources?q=redis` - Full text search across names, descriptions, and highlights
- `GET /api/free-resources?category=Email` - Filter by specific category
- `GET /api/free-resources/categories` - Returns all 57 categories with item counts
- `GET /api/free-resources/recommendations` - Returns the curated zero-cost stack for minimum-spec VPS

---

## SellerHub Zero-Cost VPS Reference Architecture

| System Layer | Selected Free Tier Provider | Free Limit & Specification | Monthly Cost |
| :--- | :--- | :--- | :--- |
| **Compute / VPS** | Hetzner Cloud / Contabo | 2 vCPU, 4GB RAM, 40GB NVMe | ~€3.79 / mo (or free Oracle Cloud Ampere ARM) |
| **AI Reasoning** | **Google AI Studio** | Gemini 2.5 Flash: 15 RPM, 1M TPM, 1,500 RPD | **\$0.00** |
| **Relational DB** | **Neon Postgres** | 0.5 GiB storage, serverless compute, branchable | **\$0.00** |
| **Cache & Queue** | **Local Redis / BullMQ** | In-process or lightweight local container (<25MB) | **\$0.00** |
| **Object Storage**| **Cloudflare R2** | 10 GB storage/mo, 10M Class B ops, \$0 egress | **\$0.00** |
| **Transactional Email**| **Brevo** | 300 emails/day (~9,000/month), unlimited contacts | **\$0.00** |
| **Search Engine** | **Meilisearch** | Self-hosted on VPS, instant search (<40MB RAM) | **\$0.00** |
| **Heartbeat Uptime**| **Better Stack / Kuma**| 10 monitors, 3-minute checks, email/webhook alerts| **\$0.00** |
| **SSL & Edge CDN**| **Cloudflare Free Tier**| Global CDN, DDoS mitigation, auto-SSL certificates| **\$0.00** |

