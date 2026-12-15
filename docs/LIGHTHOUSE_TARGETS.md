# SellerHub Lighthouse Targets

## Targets (mobile, production build, cold cache)

| Page | Performance | Accessibility | Best Practices | SEO | LCP | CLS | INP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Landing | >= 90 | >= 95 | >= 95 | >= 95 | <= 2.5s | <= 0.1 | <= 200ms |
| Features / Themes | >= 90 | >= 95 | >= 95 | >= 90 | <= 2.5s | <= 0.1 | <= 200ms |
| Registered stores | >= 85 | >= 95 | >= 95 | >= 90 | <= 3.0s | <= 0.1 | <= 200ms |
| Storefront home | >= 85 | >= 95 | >= 95 | >= 90 | <= 3.0s | <= 0.1 | <= 200ms |
| Product detail | >= 85 | >= 95 | >= 95 | >= 95 | <= 3.0s | <= 0.1 | <= 200ms |
| Seller dashboard | >= 80 | >= 90 | >= 95 | n/a | <= 3.5s | <= 0.1 | <= 200ms |

Desktop targets are the same or higher for Performance. Any regression of 5+ points on a launch-critical page must be investigated before release.

## Implemented performance controls

- Response cache for public storefront GETs (`PUBLIC_CACHE_ENABLED`, `PUBLIC_CACHE_TTL_MS`, default 30s).
- Tag/key invalidation on writes to stores, products, and publish state.
- Pagination for seller catalog, orders, and leads (`page`, `limit`/`pageSize`, max 200).
- Database indexes for store/status/created-at and customer email lookups (migration 006).
- Static assets served with long-lived caching; uploads served with safe cache headers.
- JSON body limits kept low outside upload routes.
- Request context and structured logging sized to avoid per-request overhead.
- In-memory cache eviction capped at 1,000 entries to bound memory.

## How to measure

Use Chrome Lighthouse against a production-like server behind the same proxy and cache configuration:

```powershell
npm run build
$env:NODE_ENV="production"
# ensure required secrets are set or run in staging with SKIP_PRODUCTION_CONFIG_CHECK=true
npm start
```

Then in Chrome DevTools:

1. Open the page in an Incognito window.
2. Set Device: Mobile, throttling: Simulated Slow 4G.
3. Run Lighthouse with Performance, Accessibility, Best Practices, and SEO.
4. Record the report JSON and compare against the table above.
5. Re-run with cache warm to confirm cache headers; report cold-cache numbers as the launch gate.

## Common regressions to watch

- Large inline scripts/styles on storefront templates increasing LCP.
- Unoptimized hero/catalog images (serve WebP/AVIF, set width/height, lazy-load below the fold).
- Third-party pixels or chat widgets blocking the main thread.
- Consent banner layout shifts; reserve space or use a fixed overlay.
- Uncached API calls on storefront load; keep above-the-fold data server-rendered or cached.
- Installing analytics before consent; gate it behind the consent choice.

## Release gate

A launch-critical page fails the gate when any of these is true:

- Performance < 85 on mobile.
- Accessibility < 90.
- LCP > 3.5s or CLS > 0.15.
- Any console error caused by first-party code.
- Any private upload or admin endpoint exposed without auth.
