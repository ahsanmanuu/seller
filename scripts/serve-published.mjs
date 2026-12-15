import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publishedDir = path.join(rootDir, 'published');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.pdf': 'application/pdf',
};

const offlineAddresses = new Map();

function readStoreBrandingFromDisk(storeSlug) {
  if (!storeSlug) return null;
  const storeRoot = path.join(publishedDir, storeSlug);
  let storeJson = {};
  let settingsJson = {};
  try {
    const sj = path.join(storeRoot, 'data', 'store.json');
    if (fs.existsSync(sj)) storeJson = JSON.parse(fs.readFileSync(sj, 'utf-8'));
  } catch {}
  try {
    const cfg = path.join(storeRoot, 'data', 'settings.json');
    if (fs.existsSync(cfg)) settingsJson = JSON.parse(fs.readFileSync(cfg, 'utf-8'));
  } catch {}

  let logoUrl = String(settingsJson.logoUrl || storeJson.logoUrl || '').trim();
  let faviconUrl = String(settingsJson.faviconUrl || storeJson.faviconUrl || '').trim();
  if (faviconUrl === '/favicon.ico' || faviconUrl === 'favicon.ico' || faviconUrl === 'assets/images/favicon.svg') {
    faviconUrl = '';
  }

  // Check materialized store-favicon.* or public/uploads/<slug>/logos/*
  try {
    const imgDir = path.join(storeRoot, 'assets', 'images');
    if (fs.existsSync(imgDir)) {
      const favFile = fs.readdirSync(imgDir).find((f) => f.startsWith('store-favicon.'));
      if (favFile && !faviconUrl) faviconUrl = `assets/images/${favFile}`;
      const logoFile = fs.readdirSync(imgDir).find((f) => f.startsWith('custom-logo.'));
      if (logoFile && !logoUrl) logoUrl = `assets/images/${logoFile}`;
    }
  } catch {}

  if (!logoUrl) {
    try {
      const upDir = path.join(rootDir, 'public', 'uploads', storeSlug, 'logos');
      if (fs.existsSync(upDir)) {
        const firstLogo = fs.readdirSync(upDir).find((f) => /\.(png|jpe?g|webp|svg|gif|avif|ico)$/i.test(f));
        if (firstLogo) logoUrl = `/uploads/${storeSlug}/logos/${firstLogo}`;
      }
    } catch {}
  }

  const storeName = String(settingsJson.storeName || storeJson.name || storeSlug).trim();
  const isArtisan = storeSlug === 'artisancrafts' || storeSlug === 'store_artisan_01';
  return {
    storeSlug,
    storeName,
    logoUrl,
    faviconUrl: faviconUrl || logoUrl || 'assets/images/favicon.svg',
    isArtisan,
  };
}

function buildDynamicMonogramSvg(storeName, storeSlug) {
  const words = String(storeName || storeSlug || 'ST').replace(/[^a-zA-Z0-9\s-]+/g, ' ').trim().split(/[\s-]+/).filter(Boolean);
  const initials = (words.length >= 2 ? (words[0][0] + words[1][0]) : (words[0] || 'ST').slice(0, 2)).toUpperCase();
  const esc = initials.replace(/[&<>"]/g, '');
  const fontSize = esc.length > 1 ? 24 : 30;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect x="2" y="2" width="60" height="60" rx="16" fill="#090D16" stroke="#10B981" stroke-width="3.5"/>
  <text x="32" y="40" font-family="system-ui,-apple-system,sans-serif" font-size="${fontSize}" font-weight="800" fill="#10B981" text-anchor="middle">${esc}</text>
</svg>`;
}

function resolveStoreSlugByHostOverride(req, parsedUrl) {
  try {
    const queryOverride = parsedUrl?.searchParams?.get('host_override') || '';
    const headerOverride = req.headers['x-sellerhub-host'] || req.headers['x-forwarded-host'] || '';
    const rawHost = String(queryOverride || headerOverride || req.headers.host || '').trim().toLowerCase();
    const hostname = rawHost.split(',')[0].trim().split(':')[0];
    if (!hostname) return null;
    if (!queryOverride && !req.headers['x-sellerhub-host'] && (hostname === 'localhost' || hostname === '127.0.0.1')) {
      return null;
    }

    if (fs.existsSync(publishedDir)) {
      const dirs = fs.readdirSync(publishedDir, { withFileTypes: true }).filter((d) => d.isDirectory());
      for (const dir of dirs) {
        const domFile = path.join(publishedDir, dir.name, 'data', 'domains.json');
        if (fs.existsSync(domFile)) {
          try {
            const cfg = JSON.parse(fs.readFileSync(domFile, 'utf-8'));
            if (cfg.enableLocalOverride !== false) {
              const candidates = [
                cfg.localDomain,
                cfg.customDomain,
                cfg.platformDomain,
                cfg.subdomain ? `${cfg.subdomain}.localhost` : '',
              ]
                .map((x) => String(x || '').trim().toLowerCase())
                .filter(Boolean);
              if (candidates.includes(hostname)) {
                return dir.name;
              }
            }
          } catch {}
        }
      }
    }

    const centralFile = path.join(rootDir, 'data', 'seller-domains.json');
    if (fs.existsSync(centralFile)) {
      try {
        const all = JSON.parse(fs.readFileSync(centralFile, 'utf-8'));
        for (const [sid, cfg] of Object.entries(all || {})) {
          if (!cfg || cfg.enableLocalOverride === false) continue;
          const candidates = [
            cfg.localDomain,
            cfg.customDomain,
            cfg.platformDomain,
            cfg.subdomain ? `${cfg.subdomain}.localhost` : '',
          ]
            .map((x) => String(x || '').trim().toLowerCase())
            .filter(Boolean);
          if (candidates.includes(hostname)) {
            const candidateSlug = cfg.syncedPublishedSlugs?.[0] || sid;
            if (fs.existsSync(path.join(publishedDir, candidateSlug))) {
              return candidateSlug;
            }
          }
        }
      } catch {}
    }

    if (hostname.endsWith('.localhost')) {
      const sub = hostname.slice(0, -'.localhost'.length);
      if (sub && fs.existsSync(path.join(publishedDir, sub))) {
        return sub;
      }
    }
  } catch {}
  return null;
}

function hydrateServedHtmlHead(htmlText, storeSlug) {
  const brand = readStoreBrandingFromDisk(storeSlug);
  if (!brand) return htmlText;
  let next = htmlText;
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // Fix stale ArtisanCrafts <title> on non-artisan stores
  if (!brand.isArtisan && brand.storeName) {
    next = next.replace(/<title>([\s\S]*?)<\/title>/i, (_m, inner) => {
      const t = String(inner || '').trim();
      if (/artisancrafts|artisan crafts/i.test(t)) {
        if (/handcrafted royal brassware|generational indian artistry/i.test(t)) {
          return `<title>${esc(brand.storeName)} — Official Store</title>`;
        }
        const cleaned = t.replace(/ArtisanCrafts by Priya/gi, brand.storeName).replace(/ArtisanCrafts/gi, brand.storeName);
        return `<title>${esc(cleaned.toLowerCase().includes(brand.storeName.toLowerCase()) ? cleaned : `${brand.storeName} — ${cleaned}`)}</title>`;
      }
      if (!t.toLowerCase().includes(brand.storeName.toLowerCase())) {
        return `<title>${esc(brand.storeName)} — ${esc(t)}</title>`;
      }
      return `<title>${t}</title>`;
    });
  }

  // Upgrade legacy bare <link rel="icon" href="assets/images/favicon.svg"> if store has real logo/favicon
  if (brand.faviconUrl && brand.faviconUrl !== 'assets/images/favicon.svg') {
    const ext = path.extname(brand.faviconUrl.split('?')[0]).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : (ext === '.jpg' || ext === '.jpeg') ? 'image/jpeg' : ext === '.ico' ? 'image/x-icon' : ext === '.svg' ? 'image/svg+xml' : 'image/png';
    if (!next.includes(brand.faviconUrl)) {
      next = next.replace(
        /<link rel="icon" href="assets\/images\/favicon\.svg"[^>]*>/i,
        `<link rel="icon" href="assets/images/favicon.svg" type="image/svg+xml">\n  <link rel="icon" href="${esc(brand.faviconUrl)}" type="${mime}" sizes="any">\n  <link rel="apple-touch-icon" href="${esc(brand.faviconUrl)}">`
      );
    }
  }

  if (!next.includes('window.__SOVEREIGN_STORE__')) {
    const payload = JSON.stringify({
      name: brand.storeName,
      slug: brand.storeSlug,
      logoUrl: brand.logoUrl,
      faviconUrl: brand.faviconUrl,
    }).replace(/</g, '\\u003c');
    next = next.replace('</head>', `  <script>window.__SOVEREIGN_STORE__ = ${payload};</script>\n</head>`);
  }

  if (!next.includes('id="sovereign-universal-mobile-header-fix"')) {
    const universalMobileFix = `<style id="sovereign-universal-mobile-header-fix">
[data-sovereign-type="header"], [data-component-type="header"], .sovereign-header { z-index: 9990 !important; }
.sovereign-header.mobile-drawer-open,
[data-theme="light"] .sovereign-header.mobile-drawer-open[data-header-backdrop],
[data-sovereign-type="header"].mobile-drawer-open,
[data-component-type="header"].mobile-drawer-open,
[data-sovereign-type="header"]:has(.mobile-drawer-open),
[data-component-type="header"]:has(.mobile-drawer-open) {
  z-index: 9995 !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  transform: none !important;
  filter: none !important;
  contain: none !important;
  overflow: visible !important;
}
.sovereign-mobile-drawer { z-index: 9998 !important; }
.sovereign-mobile-drawer[data-drawer-position="left"],
.sovereign-mobile-drawer[data-drawer-position="right"] {
  position: fixed !important;
  top: 0 !important;
  bottom: 0 !important;
  height: 100dvh !important;
  max-height: 100dvh !important;
  z-index: 9998 !important;
}
.sovereign-header .sovereign-action-btn .material-symbols-outlined {
  background-color: transparent !important;
}
[data-animate] {
  opacity: 1 !important;
  transform: none !important;
}
[data-theme="light"] .sovereign-hero[data-has-banner="true"] .hero-overlay-subtitle:not([style*="color:"]) {
  color: #F1F5F9 !important;
  text-shadow: 0 1px 8px rgba(2, 6, 23, 0.75);
}
[data-theme="light"] .sovereign-hero[data-has-banner="true"] a:not(.btn-primary):not([style*="color:"]) {
  color: #FFFFFF !important;
  border-color: rgba(255, 255, 255, 0.45) !important;
  background-color: rgba(15, 23, 42, 0.45) !important;
}
@media (max-width: 639px) {
  .sovereign-carousel,
  .sovereign-products-grid,
  .sovereign-testimonials,
  section {
    max-width: 100% !important;
    overflow-x: clip !important;
  }
  .carousel-prev { left: 8px !important; }
  .carousel-next { right: 8px !important; }
  html body .sovereign-header .header-auth-btn,
  html body .sovereign-header #header-wishlist-btn,
  html body .sovereign-header .header-wishlist-btn,
  html body .sovereign-header .cart-icon-btn {
    position: relative !important;
    min-width: 34px !important;
    min-height: 34px !important;
    justify-content: center !important;
  }
  html body .sovereign-header .header-auth-btn > span:first-child,
  html body .sovereign-header #header-wishlist-btn > span:first-child,
  html body .sovereign-header .header-wishlist-btn > span.wishlist-icon,
  html body .sovereign-header .cart-icon-btn > span:first-child,
  html body .sovereign-header .cart-icon-btn > span.cart-icon,
  html body .sovereign-header .header-auth-btn .auth-icon,
  html body .sovereign-header .header-wishlist-btn .wishlist-icon,
  html body .sovereign-header .cart-icon-btn .cart-icon {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    opacity: 1 !important;
    visibility: visible !important;
  }
  html body .sovereign-header .header-auth-btn svg,
  html body .sovereign-header #header-wishlist-btn svg,
  html body .sovereign-header .header-wishlist-btn svg,
  html body .sovereign-header .cart-icon-btn svg {
    display: inline-block !important;
    width: 16px !important;
    height: 16px !important;
    opacity: 1 !important;
    visibility: visible !important;
  }
  html body .sovereign-header .header-wishlist-btn .wishlist-badge,
  html body .sovereign-header .cart-icon-btn .cart-badge {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    position: absolute !important;
    top: -4px !important;
    right: -4px !important;
  }
  html body[data-theme="light"] .sovereign-header .header-auth-btn svg,
  html body[data-theme="light"] .sovereign-header #header-wishlist-btn svg,
  html body[data-theme="light"] .sovereign-header .header-wishlist-btn svg,
  html body[data-theme="light"] .sovereign-header .header-auth-btn .material-symbols-outlined,
  html body[data-theme="light"] .sovereign-header .header-wishlist-btn .material-symbols-outlined,
  html body [data-theme="light"] .sovereign-header .header-auth-btn svg,
  html body [data-theme="light"] .sovereign-header #header-wishlist-btn svg,
  html body [data-theme="light"] .sovereign-header .header-wishlist-btn svg,
  html body [data-theme="light"] .sovereign-header .header-auth-btn .material-symbols-outlined,
  html body [data-theme="light"] .sovereign-header .header-wishlist-btn .material-symbols-outlined {
    color: #0F172A !important;
    stroke: currentColor !important;
  }
  html body[data-theme="light"] .sovereign-header .cart-icon-btn svg,
  html body[data-theme="light"] .sovereign-header .cart-icon-btn .material-symbols-outlined,
  html body [data-theme="light"] .sovereign-header .cart-icon-btn svg,
  html body [data-theme="light"] .sovereign-header .cart-icon-btn .material-symbols-outlined {
    color: #065F46 !important;
    stroke: currentColor !important;
  }
  html body [data-theme="light"] .sovereign-header .header-wishlist-btn .wishlist-badge { background-color: #F43F5E !important; color: #FFFFFF !important; }
  html body [data-theme="light"] .sovereign-header .cart-icon-btn .cart-badge { background-color: #10B981 !important; color: #020617 !important; }
}
</style>
<script id="sovereign-universal-mobile-header-script">
(function(){
  if (window.__sovereignMobileHeaderFixBound) return;
  window.__sovereignMobileHeaderFixBound = true;
  function syncDrawerState() {
    document.querySelectorAll('.sovereign-header, [data-sovereign-type="header"], [data-component-type="header"]').forEach(function (el) {
      var hasOpen = !!el.querySelector('.sovereign-mobile-drawer.mobile-open, .sovereign-mobile-drawer.flex:not(.hidden)');
      el.classList.toggle('mobile-drawer-open', hasOpen);
    });
  }
  function closeDrawers() {
    document.querySelectorAll('.sovereign-mobile-drawer.mobile-open, .sovereign-mobile-drawer:not(.hidden)').forEach(function (d) {
      d.classList.remove('mobile-open', 'flex');
      d.classList.add('hidden');
    });
    document.querySelectorAll('.mobile-drawer-open').forEach(function (el) { el.classList.remove('mobile-drawer-open'); });
    document.querySelectorAll('.mobile-menu-btn').forEach(function (b) {
      b.classList.remove('is-active');
      b.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', function () { setTimeout(syncDrawerState, 0); }, true);
  document.addEventListener('pointerdown', function (e) {
    var t = e.target;
    if (t && typeof t.closest === 'function' && !t.closest('.sovereign-mobile-drawer') && !t.closest('.mobile-menu-btn')) {
      closeDrawers();
    }
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawers(); });
})();
</script>`;
    next = next.replace('</head>', `${universalMobileFix}\n</head>`);
  }

  return next;
}

function createServer() {
  return http.createServer((req, res) => {
    // Add CORS headers for local preview
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      const parsedUrl = new URL(req.url, 'http://localhost');
      let pathname = decodeURIComponent(parsedUrl.pathname);

      // Handle /api/* requests by proxying to the Next.js dev server on port 3000
      if (pathname.startsWith('/api/')) {
        const reqChunks = [];
        req.on('data', (chunk) => {
          reqChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        req.on('end', () => {
          const reqBuffer = Buffer.concat(reqChunks);
          const reqBody = reqBuffer.toString('utf8');
          const proxyReq = http.request(
            {
              hostname: '127.0.0.1',
              port: 3000,
              path: req.url,
              method: req.method,
              headers: {
                ...req.headers,
                host: '127.0.0.1:3000',
              },
            },
            (proxyRes) => {
              res.writeHead(proxyRes.statusCode || 200, {
                ...proxyRes.headers,
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
              });
              proxyRes.pipe(res);
            }
          );

          proxyReq.setTimeout(25000, () => {
            proxyReq.destroy(new Error('Proxy timeout to Next.js server'));
          });

          proxyReq.on('error', () => {
            if (res.headersSent) return;
            const sendJson = (statusCode, payload) => {
              res.writeHead(statusCode, {
                'Content-Type': 'application/json; charset=utf-8',
                'Access-Control-Allow-Origin': '*',
              });
              res.end(JSON.stringify(payload));
            };

            if (pathname.includes('/buyer/login') || pathname.includes('/buyer/register')) {
              let fallbackEmail = 'patron@example.com';
              let fallbackName = 'Valued Patron';
              try {
                if (reqBody) {
                  const b = JSON.parse(reqBody);
                  if (b.email) fallbackEmail = b.email;
                  if (b.name) fallbackName = b.name;
                  else if (b.email) fallbackName = b.email.split('@')[0].toUpperCase();
                }
              } catch (_) {}
              sendJson(200, {
                success: true,
                user: { id: 'buyer_guest_' + Date.now(), name: fallbackName, email: fallbackEmail },
                token: 'token_local_' + Date.now(),
              });
            } else if (pathname.includes('/orders')) {
              let parsedBody = {};
              try { if (reqBody) parsedBody = JSON.parse(reqBody); } catch (_) {}
              const ship = parsedBody.shippingAddress || {};
              const street = String(ship.street || ship.addressLine1 || ship.line1 || '').trim();
              const city = String(ship.city || '').trim();
              const state = String(ship.state || '').trim();
              const pin = String(ship.postalCode || ship.pincode || '').replace(/\s+/g, '').trim();
              const customerName = String(parsedBody.customerName || ship.recipientName || '').trim();
              const customerEmail = String(parsedBody.email || '').trim().toLowerCase();

              if (req.method === 'POST') {
                if (!customerName || !customerEmail || street.length < 3 || !city || !state || !/^\d{6}$/.test(pin)) {
                  sendJson(400, {
                    success: false,
                    error: 'Complete delivery address (street, city, state, and 6-digit PIN code) is required before confirming an order.',
                  });
                  return;
                }
                const orderId = parsedBody.id || parsedBody.orderNumber || ('SOV-' + Math.floor(100000 + Math.random() * 900000));
                let savedAddress = null;
                if (req.headers.authorization && customerEmail) {
                  const list = offlineAddresses.get(customerEmail) || [];
                  const idx = list.findIndex((a) =>
                    String(a.addressLine1 || '').toLowerCase() === street.toLowerCase() &&
                    String(a.city || '').toLowerCase() === city.toLowerCase() &&
                    String(a.postalCode || '') === pin
                  );
                  const entry = {
                    id: idx >= 0 ? list[idx].id : ('addr_' + Date.now()),
                    customerEmail,
                    storeId: parsedBody.storeId || 'artisancrafts',
                    label: 'Delivery (' + city + ')',
                    recipientName: customerName,
                    phone: String(parsedBody.phone || ship.phone || ''),
                    addressLine1: street,
                    city,
                    state,
                    postalCode: pin,
                    country: 'India',
                    isDefault: idx >= 0 ? list[idx].isDefault : list.length === 0,
                  };
                  if (idx >= 0) list[idx] = entry;
                  else list.unshift(entry);
                  offlineAddresses.set(customerEmail, list);
                  savedAddress = entry;
                }
                sendJson(201, {
                  success: true,
                  data: {
                    id: orderId,
                    orderNumber: orderId,
                    awb: parsedBody.awb || ('BD-AIR-' + Math.floor(100000 + Math.random() * 900000) + 'IN'),
                    status: 'confirmed',
                    shippingAddress: {
                      recipientName: customerName,
                      phone: String(parsedBody.phone || ship.phone || ''),
                      addressLine1: street,
                      street,
                      city,
                      state,
                      postalCode: pin,
                      pincode: pin,
                      country: 'India',
                    },
                  },
                  savedAddress,
                });
              } else {
                sendJson(200, { success: true, data: [] });
              }
            } else if (pathname.includes('/buyer/addresses')) {
              let parsedBody = {};
              try { if (reqBody) parsedBody = JSON.parse(reqBody); } catch (_) {}
              const emailQuery = String(parsedUrl.searchParams.get('email') || parsedBody.customerEmail || '').trim().toLowerCase();
              if (req.method === 'POST') {
                const street = String(parsedBody.addressLine1 || parsedBody.street || parsedBody.line1 || '').trim();
                const city = String(parsedBody.city || '').trim();
                const state = String(parsedBody.state || '').trim();
                const pin = String(parsedBody.postalCode || parsedBody.pincode || '').replace(/\s+/g, '').trim();
                if (!street || !city || !state || !/^\d{6}$/.test(pin)) {
                  sendJson(400, {
                    success: false,
                    error: 'Valid street address, city, state, and 6-digit PIN code are required.',
                  });
                  return;
                }
                const list = offlineAddresses.get(emailQuery || 'patron@example.com') || [];
                const willBeDefault = Boolean(parsedBody.isDefault) || list.length === 0;
                if (willBeDefault) list.forEach((a) => { a.isDefault = false; });
                const newAddr = {
                  id: parsedBody.id || ('addr_' + Date.now()),
                  customerEmail: emailQuery || 'patron@example.com',
                  storeId: parsedBody.storeId || 'artisancrafts',
                  label: parsedBody.label || ('Delivery (' + city + ')'),
                  recipientName: parsedBody.recipientName || 'Valued Patron',
                  phone: parsedBody.phone || '',
                  addressLine1: street,
                  city,
                  state,
                  postalCode: pin,
                  country: parsedBody.country || 'India',
                  isDefault: willBeDefault,
                };
                const existingIdx = list.findIndex((a) => a.id === newAddr.id || (a.addressLine1.toLowerCase() === street.toLowerCase() && a.postalCode === pin));
                if (existingIdx >= 0) list[existingIdx] = newAddr;
                else list.unshift(newAddr);
                offlineAddresses.set(emailQuery || 'patron@example.com', list);
                sendJson(200, { success: true, address: newAddr, addresses: list });
              } else if (req.method === 'DELETE') {
                const delId = parsedUrl.searchParams.get('id');
                if (emailQuery && delId && offlineAddresses.has(emailQuery)) {
                  const list = offlineAddresses.get(emailQuery).filter((a) => a.id !== delId);
                  offlineAddresses.set(emailQuery, list);
                  sendJson(200, { success: true, addresses: list });
                } else {
                  sendJson(200, { success: true, addresses: [] });
                }
              } else {
                const list = emailQuery ? (offlineAddresses.get(emailQuery) || []) : [];
                sendJson(200, { success: true, addresses: list });
              }
            } else {
              sendJson(200, { success: true, message: 'Simulated API response' });
            }
          });

          if (reqBuffer.length > 0) {
            proxyReq.write(reqBuffer);
          }
          proxyReq.end();
        });
        return;
      }

      // Serve /favicon.ico cleanly per-store using Referer slug
      if (pathname === '/favicon.ico') {
        const refHeader = String(req.headers.referer || '');
        let refSlug = '';
        try {
          const refParts = new URL(refHeader).pathname.split('/').filter(Boolean);
          if (refParts.length > 0 && refParts[0] !== 'published') refSlug = refParts[0];
          else if (refParts.length > 1 && refParts[0] === 'published') refSlug = refParts[1];
        } catch {}
        const brand = readStoreBrandingFromDisk(refSlug);
        if (brand && brand.faviconUrl && !brand.faviconUrl.startsWith('http') && !brand.faviconUrl.startsWith('data:')) {
          const cand = brand.faviconUrl.startsWith('/uploads/')
            ? path.resolve(rootDir, 'public', brand.faviconUrl.replace(/^\/+/, ''))
            : path.resolve(publishedDir, refSlug, brand.faviconUrl.split('?')[0]);
          if (fs.existsSync(cand) && !fs.statSync(cand).isDirectory()) {
            const cExt = path.extname(cand).toLowerCase();
            res.writeHead(200, { 'Content-Type': MIME_TYPES[cExt] || 'image/png', 'Cache-Control': 'no-store' });
            res.end(fs.readFileSync(cand));
            return;
          }
        }
        res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
        res.end(buildDynamicMonogramSvg(brand?.storeName || 'Sovereign Store', refSlug || 'store'));
        return;
      }

      const hostMatchedSlug = resolveStoreSlugByHostOverride(req, parsedUrl);

      // Root ping (or serve matched store when local/custom domain override is active)
      if ((pathname === '/' || pathname === '') && !hostMatchedSlug) {
        let storeDirs = [];
        try {
          if (fs.existsSync(publishedDir)) {
            storeDirs = fs
              .readdirSync(publishedDir, { withFileTypes: true })
              .filter((d) => d.isDirectory())
              .map((d) => d.name);
          }
        } catch {}
        const storeLinks = storeDirs.length > 0
          ? storeDirs.map((slug) => `<li><a href="/${encodeURIComponent(slug)}/" style="color:#10B981; font-weight:bold;">Visit ${slug} →</a></li>`).join('')
          : '<li><em>No published storefronts yet. Publish from SellerHub Studio.</em></li>';
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`
          <!DOCTYPE html>
          <html>
            <head><title>Sovereign Published Stores</title></head>
            <body style="font-family:sans-serif; background:#090D16; color:#F8FAFC; padding:40px;">
              <h1>Sovereign Published Stores Server</h1>
              <p>Serving published static storefronts from <code>/published</code>.</p>
              <ul style="line-height:2;">${storeLinks}</ul>
            </body>
          </html>
        `);
        return;
      }

      // Serve /uploads/* directly from public/uploads/*
      if (pathname.startsWith('/uploads/')) {
        const publicUploadsDir = path.join(rootDir, 'public');
        const uploadPath = path.resolve(publicUploadsDir, '.' + pathname);
        const relUpload = path.relative(publicUploadsDir, uploadPath);
        if (!relUpload.startsWith('..') && !path.isAbsolute(relUpload) && fs.existsSync(uploadPath) && !fs.statSync(uploadPath).isDirectory()) {
          const ext = path.extname(uploadPath).toLowerCase();
          res.writeHead(200, {
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
            'Cache-Control': 'no-store, no-cache, must-revalidate',
          });
          res.end(fs.readFileSync(uploadPath));
          return;
        }
      }

      // Strip leading slash and optional 'published/' prefix
      let cleanPath = pathname.replace(/^\/+/, '');
      if (cleanPath.startsWith('published/')) {
        cleanPath = cleanPath.slice('published/'.length);
      }
      if (hostMatchedSlug) {
        if (!cleanPath) {
          cleanPath = `${hostMatchedSlug}/index.html`;
        } else if (!cleanPath.startsWith(`${hostMatchedSlug}/`) && !pathname.startsWith('/uploads/')) {
          cleanPath = `${hostMatchedSlug}/${cleanPath}`;
        }
      }
      let resolvedTarget = path.resolve(publishedDir, cleanPath);

      // Path traversal security check: Ensure target is strictly inside publishedDir
      const relative = path.relative(publishedDir, resolvedTarget);
      if (relative.startsWith('..') || path.isAbsolute(relative)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('403 Forbidden: Path traversal prohibited.');
        return;
      }

      let filePath = resolvedTarget;

      // Directory handling with 301 trailing slash redirect
      if (fs.existsSync(resolvedTarget) && fs.statSync(resolvedTarget).isDirectory()) {
        if (!pathname.endsWith('/')) {
          res.writeHead(301, {
            Location: pathname + '/' + (parsedUrl.search || ''),
            'Access-Control-Allow-Origin': '*',
          });
          res.end();
          return;
        }
        filePath = path.join(resolvedTarget, 'index.html');
      } else if (pathname.startsWith('/uploads/')) {
        const publicUploadTarget = path.resolve(rootDir, 'public', cleanPath);
        if (publicUploadTarget.startsWith(path.resolve(rootDir, 'public', 'uploads')) && fs.existsSync(publicUploadTarget) && !fs.statSync(publicUploadTarget).isDirectory()) {
          filePath = publicUploadTarget;
        }
      } else if (!fs.existsSync(resolvedTarget) || !path.extname(resolvedTarget)) {
        // Fallback for single store preview: if requested at root (e.g. /shop.html, /assets/..., /data/...), check in published/artisancrafts
        const artisanTarget = path.resolve(publishedDir, 'artisancrafts', cleanPath);
        if (fs.existsSync(artisanTarget) && !fs.statSync(artisanTarget).isDirectory()) {
          filePath = artisanTarget;
        } else if (fs.existsSync(`${artisanTarget}.html`)) {
          filePath = `${artisanTarget}.html`;
        } else if (fs.existsSync(`${resolvedTarget}.html`)) {
          filePath = `${resolvedTarget}.html`;
        } else if (fs.existsSync(path.join(resolvedTarget, 'index.html'))) {
          filePath = path.join(resolvedTarget, 'index.html');
        }
      }

      // Alias 'story' or 'story.html' to 'about.html' if story.html does not exist
      if (filePath.endsWith('story.html') && !fs.existsSync(filePath)) {
        const aboutPath = filePath.replace(/story\.html$/, 'about.html');
        if (fs.existsSync(aboutPath)) {
          filePath = aboutPath;
        }
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`
          <!DOCTYPE html>
          <html>
            <head><title>404 Not Found</title></head>
            <body style="font-family:sans-serif; background:#090D16; color:#F8FAFC; padding:40px;">
              <h2>404 - Published Store Resource Not Found</h2>
              <p>The requested file <code>${pathname}</code> was not found in <code>/published</code>.</p>
            </body>
          </html>
        `);
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      const relFromPub = path.relative(publishedDir, filePath).split(path.sep);
      const servedStoreSlug = relFromPub.length >= 2 ? relFromPub[0] : '';

      // If an un-migrated store still has the generic hardcoded 'S' favicon.svg, return its monogram dynamically
      if (ext === '.svg' && path.basename(filePath) === 'favicon.svg' && servedStoreSlug && !servedStoreSlug.startsWith('artisancrafts')) {
        const rawSvg = fs.readFileSync(filePath, 'utf-8');
        if (rawSvg.includes('<text x="16" y="21"') && rawSvg.includes('>S</text>')) {
          const brand = readStoreBrandingFromDisk(servedStoreSlug);
          res.writeHead(200, {
            'Content-Type': 'image/svg+xml',
            'Cache-Control': 'no-store, no-cache, must-revalidate',
            'Pragma': 'no-cache',
          });
          res.end(buildDynamicMonogramSvg(brand?.storeName || servedStoreSlug, servedStoreSlug));
          return;
        }
      }

      if (ext === '.html' && servedStoreSlug) {
        const htmlContent = hydrateServedHtmlHead(fs.readFileSync(filePath, 'utf-8'), servedStoreSlug);
        res.writeHead(200, {
          'Content-Type': contentType,
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'Pragma': 'no-cache',
        });
        res.end(htmlContent);
        return;
      }

      const content = fs.readFileSync(filePath);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
      });
      res.end(content);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end(`500 Internal Server Error: ${err.message}`);
    }
  });
}

/**
 * Finds available port and starts listening
 * @param {number} startPort
 * @returns {Promise<{ server: import('http').Server, port: number, url: string }>}
 */
export function startServer(startPort = 4100) {
  return new Promise((resolve, reject) => {
    let port = startPort;
    const maxPort = startPort + 50;

    function tryBind() {
      const server = createServer();

      server.once('error', (err) => {
        if (err.code === 'EADDRINUSE') {
          port++;
          if (port > maxPort) {
            reject(new Error(`Could not find an available port between ${startPort} and ${maxPort}`));
          } else {
            tryBind();
          }
        } else {
          reject(err);
        }
      });

      server.once('listening', () => {
        const url = `http://localhost:${port}`;
        resolve({ server, port, url });
      });

      server.listen(port);
    }

    tryBind();
  });
}

// Standalone execution CLI
if (process.argv[1] && process.argv[1].endsWith('serve-published.mjs')) {
  startServer(4100)
    .then(({ port, url }) => {
      console.log(`[PublishedServer] Serving /published on ${url} (port ${port})`);
    })
    .catch((err) => {
      console.error('[PublishedServer] Error:', err);
      process.exit(1);
    });
}
