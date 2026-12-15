# SellerHub Security Hardening

Phase 13 hardens SellerHub against cross-tenant access, malicious uploads, forged webhooks, abuse, and unconsented data processing. This document describes the implemented controls and the remaining known gaps.

## Trust boundaries

- **Public browser**: untrusted. All query params, bodies, HTML, and file names are validated and sanitized.
- **Seller UI**: trusted for UX only, not for authorization. Store IDs from the client are not yet sufficient proof of tenant identity.
- **Admin console**: privileged; production requests require `x-admin-token`.
- **Webhook providers**: untrusted until the HMAC signature over the raw body is verified.
- **Supabase service-role key**: server-only, full database access. Never expose it to the browser.

## Row Level Security

Migrations `000_base_schema.sql` and `006_hardening_and_launch_readiness.sql`:

- Creates the full base table set when the database is empty.
- Enables RLS on all critical commerce, customer, builder, flow, sync, consent, webhook, and supporting base tables.
- Drops permissive legacy policies from earlier migrations.
- Uses `public.is_store_member(store_id, role)` and `auth.uid()` for tenant scoping.
- Allows public reads only for published stores/products and explicitly public content.
- Keeps order documents and invoices private; access is scoped to store staff and the matching buyer.
- Provides `public.verify_rls_hardening()` returning any critical table with missing RLS, no policies, or an insecure `true` write policy.

Run the gate with:

```powershell
npm run verify:rls
# or, read-only SQL:
psql "$env:DATABASE_URL" -f scripts/verify_rls.sql
```

The gate must return zero issues before launch.

## Tenant isolation

- Storefront, product, order, customer, wallet, warranty, review, and support queries carry a `store_id` filter.
- Customer order lookup requires email or phone and must match the order's contact.
- Checkout/customer APIs only return records belonging to the requested store.
- Builder sync is scoped to the project/store and rejects mutations against another store.
- Known gap: seller/store routes do not yet authenticate the caller. Until seller auth is rolled out, these routes must stay behind network controls and monitoring.

## Input validation and output encoding

- Zod schemas validate JSON bodies, params, and query strings at route boundaries.
- Query validation is applied without breaking Express 5's read-only `req.query` getter.
- `sanitizeSiteDocument` recursively strips event handlers, scripts, and unsafe URLs before persistence.
- `sanitizeHtml`, `sanitizeUrl`, and `sanitizeText` are used for user-facing content.
- Customer-supplied file names are reduced to safe path segments.

## Upload and storage policy

- Allowed MIME types: JPEG, PNG, WebP, AVIF, MP4, WebM, ZIP, PDF (`UPLOAD_ALLOWED_MIME_TYPES`).
- Default maximum upload size: 15 MB (`UPLOAD_MAX_BYTES`).
- Base64 uploads are decoded and validated by magic bytes and declared MIME type.
- File names are sanitized and resolved with `resolveWithin` to prevent traversal.
- Path convention: `<storeId>/<assetType>/<file>`.
- Public static serving blocks sensitive directories such as slips, invoices, documents, exports, and private uploads at any path depth.
- `product-images` and `store-assets` are public-read for storefront media; `order-documents` is private.
- Private bucket writes and reads require `is_store_member`; invoices are delivered through signed URLs.

## Webhook security

- Signatures are HMAC SHA-256 over the raw request body, verified with timing-safe comparison.
- `captureRawBody` preserves the exact bytes before JSON parsing.
- Razorpay, Meta/WhatsApp, Shopify, Shiprocket, and LinkedIn are covered.
- Production enforces signatures; development can opt out for local testing.
- Event IDs are stored in `webhook_idempotency_keys` so replays do not duplicate side effects.

## Abuse and rate limiting

| Scope | Default limit |
| --- | --- |
| Public API | 300 requests / 60s / IP |
| Seller API | 600 requests / 60s / IP |
| Auth/admin | 10 requests / 60s / IP |
| Webhooks | 120 requests / 60s / IP |

- Limits are configurable via `RATE_LIMIT_*`.
- Health checks, translations, and upload routes have dedicated limiters.
- `429` responses include `Retry-After` and `{ code: "RATE_LIMITED" }`.

## HTTP and browser hardening

- `helmet` sets CSP, HSTS (production), frame denial, nosniff, referrer policy, and permissions policy.
- CORS is allow-listed via `CORS_ORIGINS`; credentials are only enabled for configured origins.
- `x-powered-by` is disabled.
- Every response carries `x-request-id`; JSON error bodies include a request ID for support.
- Production enforces a 5 MB JSON limit, with 50 MB only for seller/builder/admin/store/custom upload routes.
- HTML sanitization and URL scheme allow-listing protect rendered user content.

## Compliance (GDPR / DPDP)

- Consent is recorded with store, email, marketing/analytics/necessary flags, source, policy version, IP hash, and user agent.
- Checkout and registration capture consent server-side.
- Data export produces a JSON bundle and a signed, expiring download token; production does not return tokens in the response.
- Deletion requires a confirmation step, is idempotent, anonymizes PII, and retains order/tax records required by law.
- Requests and outcomes are written to `privacy_requests` and `consent_records`.

## Secrets

- Production startup refuses to run when required secrets are missing or look like mocks (`assertProductionConfig`).
- Test runs set `SKIP_PRODUCTION_CONFIG_CHECK=true` and never require real secrets.
- Rotate webhook and compliance secrets on a schedule and after any suspected exposure.

## Known gaps / follow-ups

1. Seller authentication/authorization is not enforced on seller/store APIs yet.
2. Separate read/write database roles and connection pooling should replace the current single service-role client for defense in depth.
3. Redis-backed rate limiting and cache are needed for multi-instance deployments; the in-memory limiter is per-process.
4. Email/SMS delivery should be monitored for quota exhaustion and provider outages.
5. CSP currently allows inline scripts used by existing static pages; nonce-based CSP is a follow-up.
6. Automated dependency and container scanning should run in CI.
