# SellerHub Codebase Analysis & Improvement Recommendations

**Generated:** December 2026  
**Scope:** Deep analysis of flows, logic, hooks, routes, functions, database schemas, storage, and real-time update mechanisms

---

## Executive Summary

The SellerHub codebase is a sophisticated multi-tenant commerce operating system with:
- **Visual storefront builder** (drag-and-drop editor)
- **Real-time preview system** (builder ↔ live preview sync via BroadcastChannel)
- **Dual storage** (local SQLite via Prisma + Supabase PostgreSQL cloud sync)
- **Hydration system** (auto-recovery after Render sleep/restart)
- **Multi-tenant isolation** (tenant-scoped storage, BroadcastChannel, data paths)

Key strengths: Real-time sync architecture, tenant isolation, graceful degradation, comprehensive fallback strategies.

---

## 1. Database Schema Improvements

### Current Issues
```prisma
// schema.prisma - Issues identified:
model Product {
  images       String         @default("[]") // JSON string - no relational integrity
  tags         String         @default("[]") // JSON string - query limitations
  // Missing: SEO fields, variant support, inventory reservations
}

model Order {
  shippingAddress   String?     // JSON string - no validation
  // Missing: order timeline/history, refund tracking, partial fulfillment
}

model StoreSettings {
  socialLinks    String   @default("{}") // JSON - no schema validation
  paymentMethods String   @default("[]") // JSON - no type safety
  policies       String   @default("{}") // JSON - no versioning
}
```

### Recommendations

| Priority | Improvement | Impact |
|----------|-------------|--------|
| **High** | Add `ProductVariant` model with SKU, price override, attributes | Enables variant pricing, inventory per variant |
| **High** | Add `OrderEvent` model for audit trail (status changes, payments, fulfillments) | Critical for dispute resolution, analytics |
| **Medium** | Normalize `Product.tags` → `ProductTag` join table | Queryable filtering, facet search |
| **Medium** | Add `StoreSettingsVersion` for settings history + rollback | Safe settings migration, audit compliance |
| **Medium** | Add `InventoryReservation` for cart hold (TTL-based) | Prevents overselling during checkout |
| **Low** | Add `ProductSEO` relation (metaTitle, metaDescription, canonicalUrl) | Better SEO control per product |

### Migration Strategy
```prisma
// Add these models (non-breaking):
model ProductVariant {
  id            String   @id @default(uuid())
  productId     String
  product       Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  sku           String   @unique
  price         Int      // override price in paise
  comparePrice  Int?
  attributes    String   @default("{}") // JSON: {color: "Gold", size: "M"}
  stockQuantity Int      @default(0)
  images        String   @default("[]")
  isDefault     Boolean  @default(false)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  
  @@index([productId])
}

model OrderEvent {
  id          String   @id @default(uuid())
  orderId     String
  order       Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  type        String   // STATUS_CHANGE, PAYMENT, FULFILLMENT, REFUND, NOTE
  fromStatus  String?
  toStatus    String?
  payload     String   @default("{}") // JSON context
  actor       String?  // userId, 'system', 'webhook'
  createdAt   DateTime @default(now())
  
  @@index([orderId, createdAt])
}

model InventoryReservation {
  id            String   @id @default(uuid())
  productId     String
  variantId     String?
  cartSessionId String
  quantity      Int
  expiresAt     DateTime
  createdAt     DateTime @default(now())
  
  @@unique([productId, variantId, cartSessionId])
  @@index([expiresAt])
}
```

---

## 2. Storage & Hydration Mechanism Improvements

### Current Architecture (Working Well)
- **Dual-write**: Local disk + Supabase Storage (isolated buckets per tenant)
- **Hydration**: `ensureHydratedFromSupabase()` with stale-while-revalidate (2min TTL)
- **Fallback**: JSON files in `data/` directory for Render ephemeral disk recovery

### Critical Issues Found

| Issue | Location | Risk |
|-------|----------|------|
| **N+1 Hydration** | `supabase-hydration.ts:80-114` - 13 parallel queries but each table fetches all rows | 500-1500 rows per table = slow cold starts |
| **No Incremental Sync** | Full re-sync on every hydration | Wastes bandwidth, slow recovery |
| **Hardcoded `artisancrafts`** | Multiple files default to `artisancrafts` | Multi-tenant leakage risk |
| **No Conflict Resolution** | Last-write-wins on upsert | Data loss in concurrent edits |
| **Missing Retry/Backoff** | `withTimeout` returns null on timeout | Silent failures during network issues |

### Recommendations

#### 2.1 Incremental Hydration with Cursors
```typescript
// lib/storage/supabase-hydration.ts - Add cursor-based pagination
interface HydrationCursor {
  table: string;
  lastSyncedAt: string;     // ISO timestamp
  lastId?: string;          // For keyset pagination
  version: number;          // Schema version for migration
}

// Store cursors in runtime-kv.json
const HYDRATION_CURSORS_KEY = 'hydration-cursors.json';

async function hydrateIncremental(table: string, cursor?: HydrationCursor): Promise<HydrationCursor> {
  const since = cursor?.lastSyncedAt || '1970-01-01T00:00:00Z';
  const { data } = await supabaseAdmin
    .from(table)
    .select('*')
    .gt('updated_at', since)
    .order('updated_at', { ascending: true })
    .limit(1000);
  
  // Process data...
  return { table, lastSyncedAt: new Date().toISOString(), lastId: data[data.length-1]?.id, version: 1 };
}
```

#### 2.2 Conflict Resolution Strategy
```typescript
// Add to uploadStoreMedia / blueprintStorage.save
interface ConflictResolution {
  strategy: 'server-wins' | 'client-wins' | 'merge' | 'manual';
  serverVersion: number;
  clientVersion: number;
  mergedData?: any;
}

// Implement optimistic locking with version field
await prisma.storeSettings.update({
  where: { id: settingsId, version: expectedVersion },
  data: { ...patch, version: { increment: 1 } }
}).catch((e) => {
  if (e.code === 'P2025') throw new ConflictError('VERSION_MISMATCH');
});
```

#### 2.3 Remove Hardcoded Tenant Defaults
```typescript
// Replace ALL instances of 'artisancrafts' with context-aware resolution
// lib/security/tenant.ts - Already has good utilities, enforce usage:

// BAD: const storeId = 'artisancrafts';
// GOOD: const storeId = resolveTenantStoreId(request, session, blueprint);
```

#### 2.4 Add Retry with Exponential Backoff
```typescript
// lib/storage/supabase-storage.ts - Replace withTimeout
async function withRetry<T>(
  fn: () => Promise<T>,
  options: { retries?: number; baseDelay?: number; maxDelay?: number } = {}
): Promise<T> {
  const { retries = 3, baseDelay = 500, maxDelay = 5000 } = options;
  let lastError: Error;
  
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (attempt < retries) {
        const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
        await new Promise(r => setTimeout(r, delay + Math.random() * 100));
      }
    }
  }
  throw lastError!;
}
```

---

## 3. Real-Time Sync Architecture Improvements

### Current Implementation (`useSupabaseRealtimeSync.ts`)
- Subscribes to 7 PostgreSQL tables via Supabase Realtime
- Mirrors to `BroadcastChannel('sovereign_builder_sync')`
- Tenant-scoped via `isTenantMatch()`

### Issues

| Issue | Impact |
|-------|--------|
| **No Connection Health Monitoring** | Silent disconnection = stale preview |
| **Single Channel Per Hook** | Multiple components = multiple connections |
| **No Reconnection Logic** | Network blip = permanent desync until refresh |
| **No Message Deduplication** | Duplicate events on reconnect |
| **BroadcastChannel Only** | No SSR/hydration support for initial state |

### Recommendations

#### 3.1 Singleton Realtime Manager
```typescript
// hooks/useSupabaseRealtimeSync.ts - Create singleton
class RealtimeManager {
  private static instance: RealtimeManager;
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private subscribers = new Map<string, Set<RealtimeCallback>>();
  private connectionState: 'connecting' | 'connected' | 'disconnected' = 'disconnected';
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  
  static getInstance(): RealtimeManager { ... }
  
  subscribe(storeId: string, callback: RealtimeCallback): () => void { ... }
  
  private connect(): void { ... }
  private handleReconnect(): void { ... }
  private deduplicateMessage(payload: RealtimePayload): boolean { ... }
}

// Hook becomes thin wrapper
export function useSupabaseRealtimeSync(options) {
  const manager = RealtimeManager.getInstance();
  useEffect(() => manager.subscribe(storeId, handleEvent), [storeId]);
}
```

#### 3.2 Add Server-Sent Events (SSE) Fallback
```typescript
// For SSR/hydration and environments without WebSocket
export function createSSEConnection(storeId: string): EventSource {
  const url = `/api/realtime/stream?storeId=${encodeURIComponent(storeId)}`;
  const es = new EventSource(url);
  es.onmessage = (e) => handleRealtimeEvent(JSON.parse(e.data));
  return es;
}
```

#### 3.3 Add Presence & Typing Indicators
```typescript
// Extend BroadcastChannel messages
interface BuilderSyncMessage {
  type: 'DRAFT_UPDATED' | 'STORE_BRANDING_UPDATED' | 'PRESENCE' | 'TYPING';
  storeId: string;
  userId?: string;
  userName?: string;
  cursorPosition?: { pageId: string; sectionId: string; x: number; y: number };
  ts: number;
}
```

---

## 4. API Route Patterns & Consistency

### Current State
- 100+ API routes with inconsistent patterns
- Some use `extractStoreIdFromRequest`, others use cookies, others query params
- Error handling varies (some try/catch, some don't)
- No standardized response envelope

### Recommendations

#### 4.1 Standardized API Response Envelope
```typescript
// lib/api/response.ts - Create once, use everywhere
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: ResponseMeta;
}

export interface ApiError {
  code: string;           // MACHINE_READABLE_CODE
  message: string;        // Human readable
  details?: Record<string, any>;
  fieldErrors?: FieldError[];
}

export interface ResponseMeta {
  version?: number;
  timestamp: string;
  requestId: string;
  pagination?: PaginationMeta;
}

// Usage in every route:
export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const data = await doWork();
    return NextResponse.json<ApiResponse>({
      success: true,
      data,
      meta: { timestamp: new Date().toISOString(), requestId }
    });
  } catch (error) {
    return NextResponse.json<ApiResponse>({
      success: false,
      error: normalizeError(error),
      meta: { timestamp: new Date().toISOString(), requestId }
    }, { status: error.statusCode || 500 });
  }
}
```

#### 4.2 Unified Tenant Resolution Middleware
```typescript
// lib/api/tenant-middleware.ts
export async function resolveTenantContext(request: NextRequest): Promise<TenantContext> {
  // Priority: explicit query > cookie > session > blueprint > default
  const explicit = request.nextUrl.searchParams.get('storeId') 
    || request.nextUrl.searchParams.get('store');
  
  if (explicit) return { storeId: normalizeTenantStoreId(explicit), source: 'query' };
  
  const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
  if (cookieStoreId) return { storeId: cookieStoreId, source: 'cookie' };
  
  // Fallback to header for server-to-server
  const headerStoreId = request.headers.get('x-sellerhub-store-id');
  if (headerStoreId) return { storeId: normalizeTenantStoreId(headerStoreId), source: 'header' };
  
  return { storeId: 'artisancrafts', source: 'default' };
}
```

#### 4.3 Rate Limiting & Abuse Prevention
```typescript
// lib/api/rate-limit.ts
import { Redis } from '@upstash/redis';

const redis = new Redis({ url: process.env.UPSTASH_REDIS_URL, token: process.env.UPSTASH_REDIS_TOKEN });

export async function rateLimit(
  identifier: string,
  options: { limit: number; windowMs: number; prefix?: string } = { limit: 100, windowMs: 60000 }
) {
  const key = `ratelimit:${options.prefix || 'api'}:${identifier}`;
  const current = await redis.incr(key);
  
  if (current === 1) {
    await redis.pexpire(key, options.windowMs);
  }
  
  const ttl = await redis.pttl(key);
  
  return {
    allowed: current <= options.limit,
    remaining: Math.max(0, options.limit - current),
    resetAt: Date.now() + ttl,
    headers: {
      'X-RateLimit-Limit': options.limit.toString(),
      'X-RateLimit-Remaining': Math.max(0, options.limit - current).toString(),
      'X-RateLimit-Reset': Math.ceil((Date.now() + ttl) / 1000).toString(),
    }
  };
}
```

---

## 5. Hooks & State Management Improvements

### Current Patterns
- **Zustand stores**: `buyer-auth-store`, `preview-commerce-store`, `builder-store`
- **localStorage persistence** per tenant
- **BroadcastChannel** for cross-tab sync

### Issues

| Store | Issue |
|-------|-------|
| `buyer-auth-store` | No token refresh, no session expiry handling |
| `preview-commerce-store` | No optimistic UI for wishlist/server sync |
| `builder-store` | Large blueprint in memory, no virtualization |
| All | No devtools integration, no persistence migration |

### Recommendations

#### 5.1 Add Token Refresh & Session Management
```typescript
// stores/buyer-auth-store.ts
interface BuyerAuthState {
  // ...existing
  sessionExpiry: number | null;
  refreshToken: () => Promise<void>;
}

export const useBuyerAuthStore = create<BuyerAuthState>((set, get) => ({
  // ...existing
  
  sessionExpiry: null,
  
  login: async ({ email, password, storeId }) => {
    // ...existing login
    // Calculate expiry from JWT or set default 24h
    const expiry = Date.now() + 24 * 60 * 60 * 1000;
    set({ sessionExpiry: expiry });
    scheduleTokenRefresh(expiry);
  },
  
  refreshToken: async () => {
    const { token } = get();
    if (!token) return;
    try {
      const res = await fetch('/api/auth/buyer/refresh', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success && data.token) {
        const { tokenKey } = getTenantAuthKeys(get().user?.storeId);
        localStorage.setItem(tokenKey, data.token);
        set({ token: data.token, sessionExpiry: Date.now() + 24*60*60*1000 });
      }
    } catch {}
  }
}));

// Auto-refresh 5 min before expiry
function scheduleTokenRefresh(expiry: number) {
  const delay = Math.max(0, expiry - Date.now() - 5*60*1000);
  setTimeout(() => useBuyerAuthStore.getState().refreshToken(), delay);
}
```

#### 5.2 Optimistic Wishlist with Rollback
```typescript
// stores/preview-commerce-store.ts
toggleWishlist: async (item, auth) => {
  const { storeId, wishlist } = get();
  const exists = wishlist.some((w) => w.productId === item.productId);
  const previousWishlist = [...wishlist]; // Snapshot for rollback
  
  // Optimistic update
  const next = exists
    ? wishlist.filter((w) => w.productId !== item.productId)
    : [{ ...item, createdAt: item.createdAt || new Date().toISOString() }, ...wishlist];
  
  persistList(wishKey(storeId), next);
  set({ wishlist: next });
  get().showToast(exists ? `Removed` : `Saved`);
  
  // Server sync with rollback on failure
  if (auth?.email || auth?.token) {
    try {
      await fetch('/api/buyer/wishlist', { /* ... */ });
    } catch {
      // Rollback
      persistList(wishKey(storeId), previousWishlist);
      set({ wishlist: previousWishlist });
      get().showToast('Sync failed, changes reverted');
    }
  }
}
```

#### 5.3 Blueprint Virtualization for Builder Store
```typescript
// stores/builder-store.ts - Only keep active page in memory
interface BuilderStoreState {
  // Instead of full blueprint:
  blueprintMeta: { store: StoreMeta; theme: Theme; pages: PageMeta[] };
  activePage: PageModel | null;
  loadedPageIds: Set<string>;
  
  loadPage: (pageId: string) => Promise<PageModel>;
  unloadPage: (pageId: string) => void;
  updateSection: (pageId: string, sectionId: string, patch: Partial<Section>) => void;
}

// Lazy-load pages from localStorage/IndexedDB on demand
```

---

## 6. Middleware & Authentication Improvements

### Current (`middleware.ts`)
- HMAC-signed admin tokens (`sh_adm_<payload>.<sig>`)
- Public paths allowlist
- `.html` rewrite to `/preview`
- Skips `/api/*`

### Issues
- **No CSRF protection** on state-changing routes
- **Token in cookie only** - no Authorization header support
- **No request ID propagation** for tracing
- **Hardcoded secret fallback** in production

### Recommendations

#### 6.1 Add CSRF Protection
```typescript
// middleware.ts - Add CSRF for mutating methods
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export async function middleware(request: NextRequest) {
  // ...existing
  
  if (MUTATING_METHODS.has(request.method) && pathname.startsWith('/api/')) {
    const csrfToken = request.headers.get('x-csrf-token') 
      || request.cookies.get('csrf_token')?.value;
    const expectedToken = request.cookies.get('csrf_token')?.value;
    
    if (!csrfToken || csrfToken !== expectedToken) {
      return NextResponse.json(
        { success: false, error: { code: 'CSRF_INVALID', message: 'Invalid CSRF token' } },
        { status: 403 }
      );
    }
  }
  
  // ...existing
}
```

#### 6.2 Support Authorization Header + Cookie
```typescript
async function verifyAdminEdgeToken(request: NextRequest): Promise<AdminPayload | null> {
  // 1. Check Authorization header (Bearer)
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return verifyAdminEdgeToken(authHeader.slice(7));
  }
  
  // 2. Check cookie (existing)
  const cookieToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (cookieToken) {
    return verifyAdminEdgeToken(cookieToken);
  }
  
  return null;
}
```

#### 6.3 Request ID Propagation
```typescript
// middleware.ts - Add early
const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
const response = NextResponse.next();
response.headers.set('x-request-id', requestId);

// Pass to API routes via headers
request.headers.set('x-request-id', requestId);
```

---

## 7. Component Architecture & Performance

### Current (`DraftPreviewSandbox.tsx` - 1100 lines)
- Monolithic component handling: routing, auth, cart, wishlist, real-time sync, viewport, branding
- `useEffect` with massive dependency arrays (line 768: 22 deps)
- Inline fallback page generation (300+ lines)
- Direct DOM manipulation for favicon/title (lines 755-767)

### Issues
| Issue | Location | Impact |
|-------|----------|--------|
| **God Component** | `DraftPreviewSandbox` | Hard to test, maintain, bundle size |
| **Excessive Re-renders** | `useEffect` deps: blueprint, activePage, previewData, store | Performance on every keystroke |
| **DOM Manipulation in React** | Lines 755-767 (favicon/title) | Hydration mismatches, race conditions |
| **Inline Fallback Pages** | Lines 119-373 | Bloats component, not reusable |

### Recommendations

#### 7.1 Decompose DraftPreviewSandbox
```tsx
// components/preview/DraftPreviewSandbox.tsx → Split into:

// 1. PreviewShell - Layout, viewport, top bar
export function PreviewShell({ children, viewportMode, onViewportChange, pages, currentPageId, onPageChange }) { ... }

// 2. PreviewCanvas - Renders active page with PageRenderer
export function PreviewCanvas({ page, theme, dataContext, viewportMode }) { ... }

// 3. PreviewNavigation - Handles all link interception
export function PreviewNavigation({ onNavigate, blueprint, activePage }) { ... }

// 4. PreviewBranding - Manages favicon, title, meta (useEffect only)
export function PreviewBranding({ blueprint, activePage, storeSlug }) { ... }

// 5. PreviewRealtimeSync - BroadcastChannel + storage events
export function PreviewRealtimeSync({ onBlueprintUpdate, storeId }) { ... }

// 6. PreviewCommerceProviders - Cart, Wishlist, Auth context
export function PreviewCommerceProviders({ children, storeId }) { ... }
```

#### 7.2 Move Fallback Pages to Separate Module
```typescript
// lib/preview/fallback-pages.ts
export const fallbackPages: Record<string, (storeName: string, logoUrl: string) => PageModel> = {
  shop: createShopFallback,
  cart: createCartFallback,
  checkout: createCheckoutFallback,
  contact: createContactFallback,
  login: createAuthFallback('signin'),
  register: createAuthFallback('register'),
  account: createAuthFallback('profile'),
  wishlist: createAuthFallback('wishlist'),
};

export function getFallbackPage(pageKey: string, storeName: string, logoUrl: string): PageModel {
  const factory = fallbackPages[pageKey] || fallbackPages.generic;
  return factory(storeName, logoUrl);
}
```

#### 7.3 Use React Helmet / next/head for Meta
```tsx
// components/preview/PreviewHead.tsx
import Head from 'next/head';

export function PreviewHead({ blueprint, activePage, storeSlug }) {
  const title = formatBrowserTabTitle({ pageTitle: activePage?.title, ... });
  const favicon = resolveFavicon(blueprint, storeSlug);
  
  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={activePage?.seo?.description} />
      {favicon && (
        <>
          <link rel="icon" href={favicon} />
          <link rel="apple-touch-icon" href={favicon} />
        </>
      )}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={activePage?.seo?.description} />
    </Head>
  );
}
```

---

## 8. Security Hardening Checklist

### Current Gaps
| Area | Status | Recommendation |
|------|--------|----------------|
| **Input Validation** | Partial (some sanitize calls) | Add Zod schemas to ALL API inputs |
| **SQL Injection** | Protected (Prisma) | ✓ Good |
| **XSS** | Partial (React auto-escape) | Add CSP headers, sanitize HTML components |
| **CSRF** | Missing | Add CSRF tokens (see 6.1) |
| **Rate Limiting** | Missing | Add Upstash Redis rate limiting (see 4.3) |
| **Secrets Management** | `.env` + hardcoded fallbacks | Remove fallbacks, use Vault/1Password |
| **Dependency Scanning** | Not configured | Add `npm audit` + Dependabot in CI |
| **Security Headers** | Partial | Add comprehensive headers in `next.config.js` |

### Immediate Actions
```typescript
// next.config.js - Add security headers
const securityHeaders = [
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net https://fonts.googleapis.com",
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com https://fonts.gstatic.com",
      "img-src 'self' data: https: blob:",
      "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; ')
  }
];

module.exports = {
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  }
};
```

---

## 9. Testing & Observability Gaps

### Current State
- No test files visible in codebase
- Console.log for performance monitoring (LCP, FID, CLS)
- No structured logging, no distributed tracing

### Recommendations

#### 9.1 Add Test Infrastructure
```json
// package.json - Add test scripts
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "test:e2e": "playwright test"
  },
  "devDependencies": {
    "vitest": "^1.0.0",
    "@playwright/test": "^1.40.0",
    "@testing-library/react": "^14.0.0",
    "msw": "^2.0.0"
  }
}
```

#### 9.2 Structured Logging
```typescript
// lib/observability/logger.ts
import { v4 as uuidv4 } from 'uuid';

export const logger = {
  info: (message: string, meta?: Record<string, any>) => 
    console.log(JSON.stringify({ level: 'info', message, ...meta, timestamp: new Date().toISOString(), requestId: getRequestId() })),
  
  warn: (message: string, meta?: Record<string, any>) => 
    console.warn(JSON.stringify({ level: 'warn', message, ...meta, timestamp: new Date().toISOString(), requestId: getRequestId() })),
  
  error: (message: string, error: Error, meta?: Record<string, any>) => 
    console.error(JSON.stringify({ level: 'error', message, error: error.message, stack: error.stack, ...meta, timestamp: new Date().toISOString(), requestId: getRequestId() })),
  
  audit: (action: string, meta: Record<string, any>) => 
    console.log(JSON.stringify({ level: 'audit', action, ...meta, timestamp: new Date().toISOString(), requestId: getRequestId() }))
};

function getRequestId(): string {
  // Extract from async local storage or generate
  return (globalThis as any).__REQUEST_ID__ || uuidv4();
}
```

#### 9.3 Add Health Check Endpoint
```typescript
// app/api/health/route.ts
export async function GET() {
  const checks = await Promise.allSettled([
    checkDatabase(),
    checkSupabase(),
    checkStorage(),
    checkRedis()
  ]);
  
  const healthy = checks.every(c => c.status === 'fulfilled');
  
  return NextResponse.json({
    status: healthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    checks: checks.map((c, i) => ({
      name: ['database', 'supabase', 'storage', 'redis'][i],
      status: c.status,
      ...(c.status === 'rejected' ? { error: c.reason.message } : {})
    }))
  }, { status: healthy ? 200 : 503 });
}
```

---

## 10. Prioritized Implementation Roadmap

### Phase 1: Critical Fixes (Week 1-2)
| Task | Effort | Risk Reduction |
|------|--------|----------------|
| Remove hardcoded `artisancrafts` defaults | 2 days | Multi-tenant data leakage |
| Add CSRF protection to mutating APIs | 1 day | Account takeover via CSRF |
| Add rate limiting to auth/payment endpoints | 1 day | Brute force, abuse |
| Fix hydration N+1 with cursors | 2 days | Cold start >30s on Render |
| Add conflict resolution (optimistic locking) | 2 days | Data loss on concurrent edits |

### Phase 2: Architecture Improvements (Week 3-4)
| Task | Effort | Impact |
|------|--------|--------|
| Singleton RealtimeManager with reconnection | 3 days | Reliable real-time sync |
| Standardize API response envelope | 2 days | Consistent DX, easier debugging |
| Decompose DraftPreviewSandbox | 3 days | Maintainability, bundle size |
| Add token refresh to buyer auth | 2 days | Session reliability |

### Phase 3: Feature Enhancements (Week 5-6)
| Task | Effort | Value |
|------|--------|-------|
| ProductVariant + InventoryReservation models | 3 days | Variant support, oversell prevention |
| OrderEvent audit trail | 2 days | Compliance, analytics |
| Optimistic wishlist with rollback | 1 day | Better UX |
| SSE fallback for realtime | 2 days | SSR support, firewall traversal |

### Phase 4: Observability & Quality (Week 7-8)
| Task | Effort | Value |
|------|--------|-------|
| Add Vitest + Playwright test suite | 4 days | Regression prevention |
| Structured logging + request tracing | 2 days | Debugging production issues |
| Health check + readiness probes | 1 day | Kubernetes/Render deployment |
| Security headers + CSP | 1 day | XSS/clickjacking protection |

---

## 11. Quick Wins (Do Today)

```bash
# 1. Remove hardcoded secret fallback in middleware.ts:40
#    Replace with: process.env.ADMIN_AUTH_SECRET (fail if missing in production)

# 2. Add requestId to all API responses (2 lines per route)
const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
response.headers.set('x-request-id', requestId);

# 3. Enable npm audit in CI
npm audit --audit-level=high

# 4. Add .nvmrc for consistent Node version
echo "20.10.0" > .nvmrc

# 5. Add Prettier + ESLint config if missing
npx eslint --init
npx prettier --write .
```

---

## Appendix: File Reference Map

| Area | Key Files |
|------|-----------|
| **Database** | `prisma/schema.prisma` |
| **Hydration** | `lib/storage/supabase-hydration.ts` |
| **Storage** | `lib/storage/supabase-storage.ts` |
| **Real-time** | `hooks/useSupabaseRealtimeSync.ts` |
| **Preview** | `components/preview/DraftPreviewSandbox.tsx` |
| **Auth** | `stores/buyer-auth-store.ts`, `middleware.ts` |
| **Blueprint** | `lib/data/blueprint-storage.ts` |
| **API Routes** | `app/api/**/route.ts` |
| **Tenant Logic** | `lib/security/tenant.ts`, `lib/security/sanitize.ts` |
| **Branding** | `lib/branding/store-branding.ts` |
| **State** | `stores/*.ts` |
| **Components** | `components/**/*.tsx` |

---

*This analysis covers the codebase as of December 2026. Recommendations are prioritized by risk reduction and implementation effort.*