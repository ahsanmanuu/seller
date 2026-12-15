# SellerHub Launch Checklist

Use this checklist before pointing production traffic at SellerHub. Every unchecked item is a launch blocker unless it is explicitly marked optional.

## 1. Secrets and environment

- [ ] `NODE_ENV=production`.
- [ ] All required secrets are set to real values (not `mock_`, `demo_`, or `changeme`):
  - `META_APP_SECRET`
  - `RAZORPAY_WEBHOOK_SECRET`
  - `SHOPIFY_WEBHOOK_SECRET`
  - `SHIPROCKET_WEBHOOK_SECRET`
  - `COMPLIANCE_HMAC_SECRET` (at least 32 random bytes)
  - `ADMIN_API_TOKEN` (at least 32 random bytes)
- [ ] `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` point at the production project. The service-role key must never reach browser code.
- [ ] `APP_BASE_URL` and `CORS_ORIGINS` list the production hostnames only.
- [ ] `TRUST_PROXY=true` only when the app is behind a trusted reverse proxy.
- [ ] `ENFORCE_WEBHOOK_SIGNATURES=true` (defaults to true in production).
- [ ] `RATE_LIMIT_ENABLED=true` and limits match expected launch traffic.
- [ ] `PUBLIC_CACHE_ENABLED=true`; `PUBLIC_CACHE_TTL_MS` is acceptable for storefront freshness.
- [ ] Do not commit `.env`; rotate any secret that was ever committed or shared in chat.

## 2. Database and RLS

- [ ] Run migrations in order: `000_base_schema.sql` through `006_hardening_and_launch_readiness.sql`.
- [ ] Preferred runner: set `DATABASE_URL` to the Supabase pooled Postgres URL, then run `npm run db:migrate`. The runner records applied files in `public.schema_migrations` and skips them on re-run. Alternatively apply each SQL file in the Supabase SQL editor.
- [ ] Confirm migration 000 completed: base tables (`stores`, `products`, `orders`, `order_items`, customer/buyer tables, theme/settings/assets tables) exist.
- [ ] Confirm migration 006 completed: consent/privacy tables, `flow_run_logs`, storage policies, indexes, and `verify_rls_hardening()` exist.
- [ ] Run `npm run verify:rls`. It must print `PASS` with zero issues.
- [ ] Run `psql "$DATABASE_URL" -f scripts/verify_rls.sql` and confirm:
  - no critical-table issues,
  - `product-images` and `store-assets` are public-read buckets,
  - `order-documents` is a private bucket,
  - storage object policies exist.
- [ ] Confirm each store can read only its own products/orders/customers; cross-store probes must return zero rows.
- [ ] Confirm public storefront reads only published stores/products.

## 3. Storage and uploads

- [ ] Buckets `product-images`, `store-assets`, `order-documents` exist.
- [ ] `product-images` and `store-assets` are public-read (storefront media); `order-documents` is private.
- [ ] Uploads are namespaced as `<storeId>/<assetType>/<file>`.
- [ ] SVG, HTML, executables, and traversal paths are rejected.
- [ ] `/uploads/slips/*`, `/uploads/documents/*`, `/uploads/invoices/*`, and other sensitive directories return 404.
- [ ] Order documents and invoices require signed links; public buckets are never used for private documents.

## 4. Webhooks

- [ ] Razorpay, Meta/WhatsApp, Shopify, Shiprocket, and LinkedIn webhook secrets are configured.
- [ ] Provider dashboards point at the production URLs:
  - `/api/webhooks/razorpay`
  - `/api/webhooks/whatsapp`
  - `/api/webhooks/shopify`
  - `/api/webhooks/shiprocket`
  - `/api/webhooks/meta-ads`
  - `/api/webhooks/linkedin`
- [ ] A tampered payload returns 401/403 and is not processed.
- [ ] Replaying the same `event_id` is idempotent and does not duplicate orders/payments.
- [ ] WhatsApp verification challenge succeeds with the configured verify token.

## 5. Compliance and privacy

- [ ] Cookie consent banner is served from `/static/cookie-consent.js` and appears on all public pages.
- [ ] Checkout and registration persist consent with source and policy version.
- [ ] Data export works end to end and links expire after `COMPLIANCE_EXPORT_TTL_MINUTES`.
- [ ] Deletion request requires confirmation, is idempotent, anonymizes customer data, and retains legally required order/tax records.
- [ ] Privacy request audit rows are created in Supabase.
- [ ] Publish a privacy policy, terms, and grievance officer contact for the launch jurisdictions.

## 6. Admin and observability

- [ ] `/api/admin/*` requires `x-admin-token` in production.
- [ ] Superadmin console prompts for the token and exports CSV successfully.
- [ ] `/api/admin/observability`, `/observability/alerts`, and `/observability/errors` return data.
- [ ] Alert delivery channel (email/webhook) is tested.
- [ ] Logs include request IDs and never include secrets, raw card data, or full PII payloads.
- [ ] Error tracker receives a deliberate test error.

## 7. Performance

- [ ] `npm run build` passes.
- [ ] `npm test` passes (unit + API + rate limit).
- [ ] `npm run test:verify` passes.
- [ ] Lighthouse mobile scores meet `docs/LIGHTHOUSE_TARGETS.md`.
- [ ] Storefront HTML/API responses include cache headers and support conditional requests.
- [ ] Catalog and order lists paginate with `X-Total-Count`, `X-Page`, `X-Page-Size`.
- [ ] Database indexes from migration 006 exist.

## 8. Backup and recovery

- [ ] Automated Supabase database backups are enabled and retained per policy.
- [ ] Object storage backup/sync is configured.
- [ ] `SELLERHUB_DATA_DIR` JSON persistence is backed up if used.
- [ ] A restore drill was performed using `docs/BACKUP_RECOVERY.md`.
- [ ] Secret rotation procedure is documented and tested.

## 9. Rollout risks

- [ ] Seller/store APIs still rely on store IDs supplied by the UI until seller authentication rollout completes. Restrict network access and monitor anomalous store IDs until then.
- [ ] Analytics/consent gating is only as strong as the client code; server-side marketing actions must re-check consent.
- [ ] Third-party free tiers have quotas and availability limits. Confirm paid fallbacks for email, SMS, AI, and logistics.

## 10. Final smoke test

```powershell
npm run build
npm test
npm run test:verify
npm run verify:rls
```

Then verify in a browser:

1. Landing, features, themes, registered stores, storefront, product detail, and dashboard load with no console errors.
2. Consent banner appears once and the choice persists.
3. A test checkout creates an order and publishes `order.created`/`order.placed`.
4. A signed test webhook updates payment and logistics state exactly once.
5. Admin observability shows the request, flow run, and alert.
6. A private upload URL is not reachable without a signed link.
