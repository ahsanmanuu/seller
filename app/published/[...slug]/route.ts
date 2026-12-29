import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { validatePathSafety } from '@/lib/security/sanitize';
import { getTenantStoreAliases, normalizeTenantStoreId } from '@/lib/security/tenant';
import { fetchPublishedArtifactFromCloud } from '@/lib/storage/supabase-storage';
import { safeExternalRedirect } from '@/lib/branding/safe-redirect';
import {
  normalizePublishedHtmlLinks,
  resolvePublishedPageTarget,
  resolveUnifiedUserPortalRoute,
} from '@/lib/branding/published-links';
import { rehydratePublishedStoreIfNeeded } from '@/lib/generator/rehydrate';

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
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
};

function isStaticAssetRequest(relInsideStore: string): boolean {
  const clean = relInsideStore.replace(/^\/+/, '').toLowerCase();
  if (clean.startsWith('assets/') || clean.startsWith('data/')) return true;
  const ext = path.extname(clean);
  return Boolean(ext && ext !== '.html' && ext !== '.htm');
}

async function readCandidateBuffer(
  baseDir: string,
  storeAliases: string[],
  candidateFiles: string[]
): Promise<{ buffer: Buffer; matchedRel: string; matchedSlug: string } | null> {
  // 1. Check local disk across store aliases & candidate filenames
  for (const alias of storeAliases) {
    for (const rel of candidateFiles) {
      const candidatePath = path.join(baseDir, alias, rel);
      validatePathSafety(baseDir, candidatePath);
      if (fs.existsSync(candidatePath) && !fs.statSync(candidatePath).isDirectory()) {
        return {
          buffer: fs.readFileSync(candidatePath),
          matchedRel: rel,
          matchedSlug: alias,
        };
      }
    }
  }

  // 2. Fallback to Supabase Storage cloud artifacts across aliases & candidate filenames
  for (const rel of candidateFiles) {
    for (const alias of storeAliases) {
      const cloudBuf = await fetchPublishedArtifactFromCloud(alias, rel);
      if (cloudBuf) {
        return {
          buffer: cloudBuf,
          matchedRel: rel,
          matchedSlug: alias,
        };
      }
    }
  }

  return null;
}

function isCustomDomainHost(rawHost?: string | null): boolean {
  const bare = String(rawHost || '')
    .split(',')[0]
    .trim()
    .split(':')[0]
    .toLowerCase()
    .replace(/^www\./, '');
  if (!bare) return false;
  if (bare === 'localhost' || bare === '127.0.0.1' || bare === '0.0.0.0') return false;
  if (bare.endsWith('.onrender.com') || bare.endsWith('.vercel.app')) return false;
  if (bare === 'sellerhub.in' || bare.endsWith('.sellerhub.in')) return false;
  return true;
}

function rewriteHtmlLinksForCustomDomain(html: string, storeSlug: string): string {
  const escSlug = storeSlug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pubPrefixRe = new RegExp(`^\\/(?:published|store)\\/${escSlug}(?:\\/(.*))?$`, 'i');
  return html.replace(/(<a\b[^>]*?\bhref=)(["'])([^"']*)(\2)/gi, (match, prefix, quote, rawHref, closeQuote) => {
    const href = String(rawHref || '').trim();
    if (!href || href.startsWith('#') || href.startsWith('?') || /^(mailto:|tel:|javascript:|data:|blob:|https?:|\/\/)/i.test(href)) {
      return match;
    }
    const hashIdx = href.indexOf('#');
    const hashPart = hashIdx >= 0 ? href.slice(hashIdx) : '';
    const withoutHash = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
    const qIdx = withoutHash.indexOf('?');
    const queryPart = qIdx >= 0 ? withoutHash.slice(qIdx) : '';
    const pathPart = (qIdx >= 0 ? withoutHash.slice(0, qIdx) : withoutHash).trim();
    if (!pathPart || /^(?:\/?(?:api|static|uploads|_next)\/|(?:\.\/)?(?:assets|data)\/)/i.test(pathPart)) {
      return match;
    }
    let clean = pathPart;
    const pm = clean.match(pubPrefixRe);
    if (pm) {
      clean = String(pm[1] || '');
    } else if (/^\.\//.test(clean)) {
      clean = clean.slice(2);
    } else if (clean.startsWith('/')) {
      clean = clean.slice(1);
    }
    clean = clean.replace(/^\/+|\/+$/g, '');
    if (!clean || /^index(?:\.html?)?$/i.test(clean)) {
      return `${prefix}${quote}/${queryPart}${hashPart}${closeQuote}`;
    }
    // Convert sibling HTML files (shop.html, about.html, cart.html, checkout.html) to clean paths (/shop, /about, /cart)
    if (/\.html?$/i.test(clean)) {
      const noExt = clean.replace(/\.html?$/i, '');
      return `${prefix}${quote}/${noExt}${queryPart}${hashPart}${closeQuote}`;
    }
    // Ensure relative clean slugs become root-relative (/shop, /product/123)
    if (!pathPart.startsWith('/')) {
      return `${prefix}${quote}/${clean}${queryPart}${hashPart}${closeQuote}`;
    }
    return match;
  });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> | { slug: string[] } }
) {
  try {
    const resolved = await Promise.resolve(params);
    const slugParts = (resolved.slug || []).filter(Boolean);
    if (slugParts.length === 0) {
      return new NextResponse('Store Not Found', { status: 404 });
    }

    const effectiveHost =
      request.headers.get('x-sh-custom-domain-host') ||
      request.headers.get('x-forwarded-host') ||
      request.headers.get('host') ||
      '';
    const isCustomDomain =
      Boolean(request.headers.get('x-sh-custom-domain-host')) || isCustomDomainHost(effectiveHost);

    const baseDir = path.resolve(process.cwd(), 'published');
    const rawStoreSegment = slugParts[0];

    // Redirect bare `/published/<slug>` (no trailing file) to `/published/<slug>/index.html`
    // ONLY on platform hosts. On custom domains (e.g. dtechcart.in), serve index.html directly at "/".
    if (slugParts.length === 1 && !path.extname(rawStoreSegment) && !isCustomDomain) {
      const targetUrl = new URL(`/published/${rawStoreSegment}/index.html`, 'http://localhost');
      request.nextUrl.searchParams.forEach((val, key) => {
        targetUrl.searchParams.set(key, val);
      });
      return safeExternalRedirect(`${targetUrl.pathname}${targetUrl.search}`, request, 307);
    }

    const relInsideStore = slugParts.slice(1).join('/') || 'index.html';
    const canonicalGuess = normalizeTenantStoreId(rawStoreSegment, rawStoreSegment);
    const storeAliases = Array.from(
      new Set([rawStoreSegment, canonicalGuess, ...getTenantStoreAliases(rawStoreSegment)])
    ).filter(Boolean);

    // If this is a page request without `.html` (e.g. `/published/<slug>/shop`, `/published/<slug>/story`,
    // `/published/<slug>/about`, `/published/<slug>/contact`, `/published/<slug>/product/123`)
    // OR has a trailing slash (`/published/<slug>/shop/`):
    // - On platform hosts: redirect 307 to the canonical `.html` file.
    // - On custom domains: NEVER expose `/published/<slug>/...` — serve the resolved HTML directly with HTTP 200!
    if (!isStaticAssetRequest(relInsideStore)) {
      const userPortalView = resolveUnifiedUserPortalRoute(relInsideStore);
      const lastRawSeg = slugParts[slugParts.length - 1] || '';
      if (userPortalView && !/\.html?$/i.test(lastRawSeg)) {
        const canonicalUserSlug = normalizeTenantStoreId(rawStoreSegment, rawStoreSegment);
        const userUrl = new URL(`/user/${userPortalView}`, 'http://localhost');
        userUrl.searchParams.set('store', canonicalUserSlug);
        request.nextUrl.searchParams.forEach((val, key) => {
          if (!userUrl.searchParams.has(key)) userUrl.searchParams.set(key, val);
        });
        return safeExternalRedirect(`${userUrl.pathname}${userUrl.search}`, request, 307);
      }

      const resolvedTarget = resolvePublishedPageTarget(relInsideStore);
      const lastSeg = slugParts[slugParts.length - 1] || '';
      const hasHtmlExt = /\.html?$/i.test(lastSeg);
      const hasTrailingSlash = request.nextUrl.pathname.endsWith('/');

      if ((!hasHtmlExt || hasTrailingSlash) && !isCustomDomain) {
        const targetUrl = new URL(`/published/${rawStoreSegment}/${resolvedTarget.fileName}`, 'http://localhost');
        request.nextUrl.searchParams.forEach((val, key) => {
          targetUrl.searchParams.set(key, val);
        });
        if (resolvedTarget.queryAdditions) {
          for (const [k, v] of Object.entries(resolvedTarget.queryAdditions)) {
            if (!targetUrl.searchParams.has(k)) {
              targetUrl.searchParams.set(k, v);
            }
          }
        }
        const hash = resolvedTarget.hash || '';
        return safeExternalRedirect(`${targetUrl.pathname}${targetUrl.search}${hash}`, request, 307);
      }

      const candidateFiles = Array.from(
        new Set([resolvedTarget.fileName, relInsideStore, ...resolvedTarget.fallbackFiles])
      ).filter(Boolean);

      let found = await readCandidateBuffer(baseDir, storeAliases, candidateFiles);

      // Self-heal on Render sleep/cold start or partial upload: rehydrate published store bundle from blueprint/Supabase
      if (!found) {
        const rehydrateRes = await rehydratePublishedStoreIfNeeded({
          storeSlug: rawStoreSegment,
          missingRelativePath: resolvedTarget.fileName,
          request,
        });
        if (rehydrateRes.rehydrated) {
          const refreshedAliases = Array.from(
            new Set([rehydrateRes.canonicalSlug, ...storeAliases])
          ).filter(Boolean);
          found = await readCandidateBuffer(baseDir, refreshedAliases, candidateFiles);
        }
      }

      if (!found) {
        return new NextResponse(`File not found: ${path.join(rawStoreSegment, relInsideStore)}`, {
          status: 404,
        });
      }

      // Normalize legacy internal links (e.g. `/shop`, `/story`, `/about`) & inject live compliance/realtime scripts
      let html = normalizePublishedHtmlLinks(found.buffer.toString('utf-8'), found.matchedSlug || rawStoreSegment);
      // Guard older published bundles against ReferenceError when Tailwind CDN is slow or blocked
      if (html.includes('tailwind.config =') && !html.includes('window.tailwind = window.tailwind')) {
        html = html.replace(/tailwind\.config\s*=/, 'window.tailwind = window.tailwind || {};\n    tailwind.config =');
      }
      // Inject universal theme-aware storefront design system CSS into <head> for ALL already-published stores
      if (!html.includes('storefront_polish.css')) {
        const polishLink = '<link rel="stylesheet" href="/static/storefront_polish.css" data-sh-polish="1">';
        html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, () => `  ${polishLink}\n</head>`) : `${polishLink}\n${html}`;
      }
      // Guarantee full-screen announcement bar width even on already-published legacy bundles
      if (!html.includes('sh-universal-bar-fullwidth')) {
        const barCss = `<style id="sh-universal-bar-fullwidth">[data-section-type="announcement-bar"],[data-component-type="announcement-bar"],.sovereign-announcement-bar:not([data-bar-placement="floating-top"]):not([data-bar-placement="floating-bottom"]){width:100%!important;max-width:100%!important;margin-left:0!important;margin-right:0!important;box-sizing:border-box!important;}.sovereign-announcement-bar .sovereign-ticker-viewport{flex:1 1 0%!important;width:100%!important;max-width:100%!important;min-width:0!important;}</style>`;
        html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, () => `  ${barCss}\n</head>`) : `${barCss}\n${html}`;
      }
      const snippets: string[] = [];
      if (!html.includes('cookie-consent.js')) {
        snippets.push('<script src="/static/cookie-consent.js" defer></script>');
      }
      if (!html.includes('realtime-sync.js')) {
        snippets.push('<script src="/static/realtime-sync.js" defer></script>');
      }
      if (!html.includes('storefront_polish.js')) {
        snippets.push('<script src="/static/storefront_polish.js" defer></script>');
      }
      if (snippets.length > 0) {
        const block = `${snippets.join('\n  ')}\n</body>`;
        html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => block) : `${html}\n${snippets.join('\n')}`;
      }

      // Live fix for ALL already-published stores (e.g. /published/lko/checkout.html):
      // Guarantee Payment Pipeline & Final Order Summary render as centered blurred
      // modal overlays on top of the checkout page (never inline as a next screen).
      if (/checkout\.html$/i.test(resolvedTarget.fileName) && !html.includes('sellerhub-pay-modal-overlay-fix')) {
        const modalFixBlock = `
<style id="sellerhub-pay-modal-overlay-fix">
  #checkout-payment-pipeline-modal.hidden,
  #checkout-order-success.hidden {
    display: none !important;
    pointer-events: none !important;
  }
  #checkout-payment-pipeline-modal,
  #checkout-order-success {
    position: fixed !important;
    inset: 0 !important;
    top: 0 !important; right: 0 !important; bottom: 0 !important; left: 0 !important;
    width: 100vw !important;
    height: 100dvh !important;
    padding: 16px !important;
    background: rgba(2, 6, 23, 0.72) !important;
    -webkit-backdrop-filter: blur(14px) !important;
    backdrop-filter: blur(14px) !important;
    overflow-y: auto !important;
    -webkit-overflow-scrolling: touch !important;
    box-sizing: border-box !important;
  }
  #checkout-payment-pipeline-modal { z-index: 2147483000 !important; }
  #checkout-order-success { z-index: 2147482999 !important; }
  #checkout-payment-pipeline-modal:not(.hidden),
  #checkout-order-success:not(.hidden) {
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
  }
  #checkout-payment-pipeline-modal > div,
  #checkout-order-success > div {
    position: relative !important;
    width: 100% !important;
    max-width: min(512px, calc(100vw - 24px)) !important;
    max-height: calc(100dvh - 32px) !important;
    overflow-y: auto !important;
    margin: auto !important;
    border-radius: 20px !important;
    box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65) !important;
  }
  [data-theme="light"] #checkout-payment-pipeline-modal { background: rgba(15, 23, 42, 0.55) !important; }
  [data-theme="light"] #checkout-payment-pipeline-modal > div { background: #ffffff !important; color: #0f172a !important; }
  [data-theme="light"] #checkout-payment-pipeline-modal > div h3,
  [data-theme="light"] #checkout-payment-pipeline-modal > div .text-white { color: #0f172a !important; }
  [data-theme="light"] #checkout-payment-pipeline-modal > div .bg-slate-950 { background: #f8fafc !important; border-color: #e2e8f0 !important; }
</style>
<script id="sellerhub-pay-modal-portal-fix">
(function(){
  function portal(id){
    var el = document.getElementById(id);
    if (!el) return;
    if (el.parentElement !== document.body) document.body.appendChild(el);
    function sync(){
      var open = !el.classList.contains('hidden');
      el.style.display = open ? 'flex' : 'none';
      if (open) { document.body.style.overflow = 'hidden'; }
      else {
        var anyOpen = ['checkout-payment-pipeline-modal','checkout-order-success'].some(function(x){
          var n = document.getElementById(x); return n && !n.classList.contains('hidden');
        });
        if (!anyOpen) document.body.style.overflow = '';
      }
    }
    sync();
    try { new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['class'] }); } catch(_){}
  }
  function boot(){ portal('checkout-payment-pipeline-modal'); portal('checkout-order-success'); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 600);
})();
</script>`;
        html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => `${modalFixBlock}\n</body>`) : `${html}\n${modalFixBlock}`;
      }

      // Live real-time logistics rate hydration for older already-published checkout pages
      if (/checkout\.html$/i.test(resolvedTarget.fileName) && !html.includes('checkout-courier-options') && !html.includes('sellerhub-live-logistics-checkout')) {
        const logSlug = String(found.matchedSlug || rawStoreSegment).replace(/'/g, '');
        const logScript = `
<script id="sellerhub-live-logistics-checkout">
(function(){
  function hydrate(){
    var firstRadio = document.querySelector('input[name="courierOption"]');
    if (!firstRadio) return;
    var container = firstRadio.closest('.space-y-2\\\\.5') || firstRadio.parentElement && firstRadio.parentElement.parentElement && firstRadio.parentElement.parentElement.parentElement;
    if (!container) return;
    var subEl = document.getElementById('checkout-subtotal');
    var sub = subEl ? parseFloat(String(subEl.textContent || '').replace(/[^0-9.]/g, '')) || 0 : 0;
    var pinEl = document.getElementById('checkout-pincode') || document.getElementById('checkout-postal-code');
    var pin = pinEl ? String(pinEl.value || '').replace(/\\D/g, '').slice(0, 6) : '';
    fetch('/api/buyer/logistics?storeId=' + encodeURIComponent('${logSlug}') + '&subtotal=' + encodeURIComponent(String(sub)) + '&pincode=' + encodeURIComponent(pin || '400001'), { cache: 'no-store' })
      .then(function(r){ return r.json(); })
      .then(function(q){
        if (!q || !q.success || !Array.isArray(q.activeCarriers) || !q.activeCarriers.length) return;
        var chosen = q.activeCarriers.find(function(c){ return c.recommended; }) || q.activeCarriers[0];
        container.innerHTML = q.activeCarriers.map(function(c){
          var sel = c.id === chosen.id;
          var txt = Number(c.rateInr || 0) > 0 ? ('+₹' + Number(c.rateInr).toLocaleString('en-IN')) : 'Complimentary';
          return '<label class="flex items-center justify-between p-3.5 rounded-xl border cursor-pointer ' + (sel ? 'border-emerald-500/60 bg-emerald-950/20' : 'border-slate-800 bg-slate-950/40') + '">' +
            '<div class="flex items-center gap-3"><input type="radio" name="courierOption" value="' + c.id + '" ' + (sel ? 'checked' : '') + ' class="accent-emerald-500"/><div><span class="font-semibold text-xs text-white block">' + c.name + (c.recommended ? ' • BEST' : '') + '</span><span class="text-[11px] text-slate-400">Live ETA: ' + Number(c.etaDays || 2).toFixed(1) + ' days</span></div></div>' +
            '<span class="font-mono font-bold text-xs ' + (Number(c.rateInr || 0) > 0 ? 'text-slate-200' : 'text-emerald-400') + '">' + txt + '</span></label>';
        }).join('');
      }).catch(function(){});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(hydrate, 300); });
  else setTimeout(hydrate, 300);
})();
</script>`;
        html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => `${logScript}\n</body>`) : `${html}\n${logScript}`;
      }

      // Ensure relative assets/ and data/ URLs resolve on custom domains (e.g. https://dtechcart.in/)
      // where the browser base path is "/" instead of "/published/<slug>/".
      const matchedSlugFinal = String(found.matchedSlug || rawStoreSegment);
      const assetBasePrefix = `/published/${encodeURIComponent(matchedSlugFinal)}/`;
      html = html
        .replace(/(\b(?:src|href|poster|data-src)=["'])(?:\.\/)?(assets\/|data\/)/gi, `$1${assetBasePrefix}$2`)
        .replace(/(url\(\s*['"]?)(?:\.\/)?(assets\/)/gi, `$1${assetBasePrefix}$2`)
        .replace(/((?:this\.)?src\s*=\s*['"])(?:\.\/)?assets\/images\/placeholder\.svg(['"])/gi, `$1${assetBasePrefix}assets/images/placeholder.svg$2`);

      // Clean repeated legacy "by Priya" suffix inside <title> on non-ArtisanCrafts stores
      if (matchedSlugFinal.toLowerCase() !== 'artisancrafts') {
        html = html.replace(/<title[^>]*>([\s\S]*?)<\/title>/i, (_full, inner) => {
          const cleaned = String(inner || '')
            .replace(/(?:\s+by\s+Priya){2,}/gi, '')
            .replace(/^\s*ArtisanCrafts(?:\s+by\s+Priya)?\s*[—–-]\s*/i, '');
          return `<title>${cleaned}</title>`;
        });
      }

      // On custom domains, rewrite all internal <a href> links to spotless clean URLs (/, /shop, /about, /cart, etc.)
      if (isCustomDomain) {
        html = rewriteHtmlLinksForCustomDomain(html, matchedSlugFinal);
      }

      if (!html.includes('sellerhub-custom-domain-base')) {
        const slugJson = JSON.stringify(matchedSlugFinal);
        const assetShim = `<script id="sellerhub-custom-domain-base">(function(){var h=String(location.hostname||'').toLowerCase().replace(/^www\\./,'');var isPlatform=!h||h==='localhost'||h==='127.0.0.1'||h==='0.0.0.0'||/\\.(onrender\\.com|vercel\\.app)$/.test(h)||h==='sellerhub.in'||h.endsWith('.sellerhub.in');if(isPlatform)return;var slug=${slugJson};var base=${JSON.stringify(assetBasePrefix)};try{var m=location.pathname.match(new RegExp('^/(?:published|store)/'+slug.replace(/[.*+?^$\{\}()|[\\]\\\\]/g,'\\\\$&')+'(?:/(.*))?$','i'));if(m){var rest=String(m[1]||'').replace(/^\\/+|\\/+$/g,'');if(!/^(assets|data)\\//i.test(rest)){var clean=(!rest||/^index(?:\\.html?)?$/i.test(rest))?'/':('/'+rest.replace(/\\.html?$/i,''));history.replaceState(null,'',clean+location.search+location.hash);}}else if(/^\\/index(?:\\.html?)?$/i.test(location.pathname)){history.replaceState(null,'','/'+location.search+location.hash);}}catch(_){}var origFetch=window.fetch;if(typeof origFetch==='function'){window.fetch=function(input,init){try{if(typeof input==='string'&&/^(?:\\.\\/)?(?:assets|data)\\//.test(input)){input=base+input.replace(/^\\.\\//,'');}}catch(_){}return origFetch.call(this,input,init);};}document.addEventListener('click',function(e){try{var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;var rh=a.getAttribute('href')||'';if(!rh||rh.startsWith('#')||rh.startsWith('?')||/^(mailto:|tel:|javascript:|data:|blob:|https?:|\\/\\/)/i.test(rh))return;if(/^(?:\\/?(?:api|static|uploads|_next)\\/|(?:\\.\\/)?(?:assets|data)\\/)/i.test(rh))return;var hi=rh.indexOf('#');var hp=hi>=0?rh.slice(hi):'';var wh=hi>=0?rh.slice(0,hi):rh;var qi=wh.indexOf('?');var qp=qi>=0?wh.slice(qi):'';var pp=(qi>=0?wh.slice(0,qi):wh).replace(/^\\.\\//,'').replace(/^\\/+|\\/+$/g,'');var pubRe=new RegExp('^(?:published|store)/'+slug.replace(/[.*+?^$\{\}()|[\\]\\\\]/g,'\\\\$&')+'(?:/(.*))?$','i');var pm=pp.match(pubRe);if(pm)pp=String(pm[1]||'').replace(/^\\/+|\\/+$/g,'');if(!pp||/^index(?:\\.html?)?$/i.test(pp)){e.preventDefault();location.href='/'+qp+hp;}else if(/\\.html?$/i.test(pp)){e.preventDefault();location.href='/'+pp.replace(/\\.html?$/i,'')+qp+hp;}}catch(_){}},true);})();</script>`;
        // MUST use a replacement callback so regex special token ($' / $&) inside assetShim is NEVER expanded by String.replace!
        html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, () => `${assetShim}\n</head>`) : `${assetShim}\n${html}`;
      }

      // Universal 10-effect Motion Engine for all already-published & future stores
      if (!html.includes('sh_motion.css')) {
        const motionHead = `<link rel="stylesheet" href="/static/sh_motion.css" />`;
        html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, () => `${motionHead}\n</head>`) : `${motionHead}\n${html}`;
      }
      if (!html.includes('sh_motion.js')) {
        const motionTail = `<script src="/static/sh_motion.js" defer></script>`;
        html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => `${motionTail}\n</body>`) : `${html}\n${motionTail}`;
      }

      return new NextResponse(new Uint8Array(Buffer.from(html, 'utf-8')), {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          Pragma: 'no-cache',
        },
      });
    }

    // Static asset / data snapshot request (assets/css/..., assets/js/..., data/..., favicon.svg, manifest.json)
    const candidatePath = path.join(baseDir, rawStoreSegment, relInsideStore);
    validatePathSafety(baseDir, candidatePath);

    let foundAsset = await readCandidateBuffer(baseDir, storeAliases, [relInsideStore]);
    if (!foundAsset) {
      const rehydrateRes = await rehydratePublishedStoreIfNeeded({
        storeSlug: rawStoreSegment,
        missingRelativePath: relInsideStore,
        request,
      });
      if (rehydrateRes.rehydrated) {
        const refreshedAliases = Array.from(
          new Set([rehydrateRes.canonicalSlug, ...storeAliases])
        ).filter(Boolean);
        foundAsset = await readCandidateBuffer(baseDir, refreshedAliases, [relInsideStore]);
      }
    }

    if (!foundAsset) {
      return new NextResponse(`File not found: ${path.join(rawStoreSegment, relInsideStore)}`, {
        status: 404,
      });
    }

    const ext = path.extname(foundAsset.matchedRel || relInsideStore).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';
    let responseBuf = foundAsset.buffer;

    // Self-heal already-published store.js bundles created between 805463c and 21ac3e3
    // (unescaped apostrophe in COD shield text + unescaped placeholder quote inside onerror)
    // so Add to Cart, Wishlist, and Checkout run cleanly without forcing a republish.
    if (/assets\/js\/store\.js$/i.test(foundAsset.matchedRel || relInsideStore)) {
      const matchedJsSlug = encodeURIComponent(String(foundAsset.matchedSlug || rawStoreSegment));
      const rawJs = responseBuf.toString('utf-8');
      const healedJs = rawJs
        .replaceAll("by the seller's High-RTO Shield.", 'by the seller’s High-RTO Shield.')
        .replaceAll(
          `onerror="this.onerror=null;this.src='assets/images/placeholder.svg';"`,
          `onerror="this.onerror=null;this.src=\\'/published/${matchedJsSlug}/assets/images/placeholder.svg\\';"`
        )
        .replaceAll(
          `this.src=\\'assets/images/placeholder.svg\\'`,
          `this.src=\\'/published/${matchedJsSlug}/assets/images/placeholder.svg\\'`
        )
        .replaceAll("'assets/images/placeholder.svg'", `'/published/${matchedJsSlug}/assets/images/placeholder.svg'`)
        .replaceAll("'/api/admin/csrf'", "'/api/csrf-token'")
        // Self-heal TDZ ReferenceError in already-published stores (lko, tkart, etc.) where
        // renderCheckoutTotals() read `cachedCheckoutProducts` before `let cachedCheckoutProducts = [];`
        .replaceAll('let cachedCheckoutProducts = [];', 'var cachedCheckoutProducts = [];')
        .replace(
          /window\.addEventListener\('sovereign:cart-updated', function \(\) \{\s*items = Cart\.getItems\(\);\s*renderCheckoutUpsells\(cachedCheckoutProducts\);/,
          "window.addEventListener('sovereign:cart-updated', function () {\n      items = Cart.getItems();\n      renderCheckoutTotals();\n      renderCheckoutUpsells(cachedCheckoutProducts);"
        );
      if (healedJs !== rawJs) {
        responseBuf = Buffer.from(healedJs, 'utf-8');
      }
    }

    return new NextResponse(new Uint8Array(responseBuf), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        Pragma: 'no-cache',
      },
    });
  } catch (err: any) {
    return new NextResponse(`Access Denied: ${err.message}`, { status: 403 });
  }
}
