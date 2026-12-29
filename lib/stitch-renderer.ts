import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

const DESIGNS_DIR = path.join(process.cwd(), 'stitch-designs');
const PARTIALS_DIR = path.join(DESIGNS_DIR, 'master_partials');

interface CachedHtmlEntry {
  sig: string;
  raw: Buffer;
  gzip: Buffer | null;
  br: Buffer | null;
}

const HTML_CACHE = new Map<string, CachedHtmlEntry>();
const MAX_HTML_CACHE_ENTRIES = 60;

function readMtimeMs(filePath: string): number {
  try {
    return fs.statSync(filePath).mtimeMs;
  } catch {
    return -1;
  }
}

function resolveAcceptedEncoding(): 'br' | 'gzip' | '' {
  try {
    const ae = String(headers().get('accept-encoding') || '').toLowerCase();
    if (ae.includes('br')) return 'br';
    if (ae.includes('gzip')) return 'gzip';
  } catch {
    // Called outside Next.js request context (e.g. unit test)
  }
  return '';
}

function getCompressed(entry: CachedHtmlEntry, encoding: 'br' | 'gzip'): Buffer {
  if (encoding === 'br') {
    if (!entry.br) {
      entry.br = zlib.brotliCompressSync(entry.raw, {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
          [zlib.constants.BROTLI_PARAM_SIZE_HINT]: entry.raw.length,
        },
      });
    }
    return entry.br;
  }
  if (!entry.gzip) {
    entry.gzip = zlib.gzipSync(entry.raw, { level: 6 });
  }
  return entry.gzip;
}

export function renderStitchHtml(
  fileName: string,
  injectConsent = true,
  options?: { embedAdmin?: boolean }
): NextResponse {
  const filePath = path.join(DESIGNS_DIR, fileName);
  const fileMtime = readMtimeMs(filePath);
  if (fileMtime < 0) {
    return new NextResponse(`Stitch Design ${fileName} not found`, { status: 404 });
  }

  const toastPath = path.join(PARTIALS_DIR, 'toast.html');
  const modalPath = path.join(PARTIALS_DIR, 'auth_modal.html');
  const cacheKey = `${fileName}|${injectConsent ? 1 : 0}|${options?.embedAdmin ? 1 : 0}`;
  const sig = `${fileMtime}|${readMtimeMs(toastPath)}|${readMtimeMs(modalPath)}`;

  let entry = HTML_CACHE.get(cacheKey);
  if (!entry || entry.sig !== sig) {
    let html = fs.readFileSync(filePath, 'utf8');

    // Guard against uncaught ReferenceError if cdn.tailwindcss.com fails to load (offline/firewall).
    html = html.replace(
      /(<script[^>]*src=["']https:\/\/cdn\.tailwindcss\.com[^"']*["'][^>]*><\/script>)/i,
      '$1\n<script>window.tailwind = window.tailwind || {};</script>'
    );

    // Inject cookie consent script if needed and not present.
    // Always target the LAST </body> so literals inside inline scripts are safe.
    const injectBeforeBodyEnd = (markup: string) => {
      const idx = html.toLowerCase().lastIndexOf('</body>');
      if (idx < 0) return html + markup;
      return html.slice(0, idx) + markup + '\n' + html.slice(idx);
    };
    if (injectConsent && !html.includes('cookie-consent.js')) {
      const snippet = '<script src="/static/cookie-consent.js" defer></script>';
      html = injectBeforeBodyEnd(snippet);
    }
    if (!html.includes('realtime-sync.js')) {
      html = injectBeforeBodyEnd('<script src="/static/realtime-sync.js" defer></script>');
    }
    if (!html.includes('sh_motion.css')) {
      const headIdxM = html.toLowerCase().indexOf('</head>');
      const motionCssTag = '<link rel="stylesheet" href="/static/sh_motion.css">';
      html = headIdxM >= 0
        ? html.slice(0, headIdxM) + motionCssTag + '\n' + html.slice(headIdxM)
        : motionCssTag + '\n' + html;
    }
    if (!html.includes('sh_motion.js')) {
      html = injectBeforeBodyEnd('<script src="/static/sh_motion.js" defer></script>');
    }

    if (options?.embedAdmin) {
      const embedHeadCss = `
    <style id="admin-embed-style">
      html { overflow-x: clip !important; overflow-y: auto !important; height: auto !important; }
      body > header, body > footer { display: none !important; }
      body { padding-top: 0 !important; overflow-x: clip !important; overflow-y: visible !important; min-height: 0 !important; height: auto !important; }
    </style>
    <script>
      window.addEventListener('message', function(ev) {
        if (ev && ev.origin === window.location.origin && ev.data && ev.data.type === 'sellerhub-theme-sync') {
          var isDark = ev.data.mode !== 'light';
          document.documentElement.classList.toggle('dark', isDark);
          document.documentElement.classList.toggle('light', !isDark);
        }
      });
    </script>`;
      const headIdx = html.toLowerCase().indexOf('</head>');
      if (headIdx >= 0) {
        html = html.slice(0, headIdx) + embedHeadCss + '\n' + html.slice(headIdx);
      }
    }

    // Seller pages: inject SuperAdmin-deactivation lock gate (frozen dashboard overlay).
    // The endpoint is session-scoped, so public/anonymous visits never lock.
    const SELLER_GATE_RE = /^(seller_|store_ranking\.html|theme_studio\.html)/;
    if (SELLER_GATE_RE.test(fileName) && !html.includes('seller-lock-gate')) {
      const lockSnippet = `
<div id="seller-lock-gate" role="alertdialog" aria-modal="true" aria-labelledby="seller-lock-title" style="display:none;position:fixed;inset:0;z-index:2147483000;background:rgba(2,6,23,.86);backdrop-filter:blur(8px);align-items:center;justify-content:center;padding:16px;font-family:Inter,system-ui,sans-serif">
  <div style="width:100%;max-width:430px;background:#fff;border:1px solid #fecdd3;border-radius:24px;padding:32px 28px;text-align:center;box-shadow:0 25px 60px rgba(0,0,0,.45)">
    <img src="/static/sellerz-logo.png" alt="Sellerz" style="width:52px;height:52px;object-fit:contain;margin:0 auto">
    <div style="width:62px;height:62px;border-radius:50%;background:#fff1f2;color:#e11d48;display:flex;align-items:center;justify-content:center;margin:18px auto 0"><span class="material-symbols-outlined" translate="no" style="font-size:32px">lock</span></div>
    <h2 id="seller-lock-title" style="margin:14px 0 0;font-size:20px;font-weight:800;color:#0f172a">Your store has been locked</h2>
    <p id="seller-lock-msg" style="margin:8px 0 0;font-size:13px;line-height:1.55;color:#64748b">Your seller dashboard is frozen until the store is reactivated by SellerHub Super Admin.</p>
    <div id="seller-lock-owner" style="display:none;margin-top:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:10px 14px;align-items:center;gap:12px;text-align:left">
      <img id="seller-lock-photo" alt="" style="width:44px;height:44px;border-radius:50%;object-fit:cover;display:none">
      <div><div id="seller-lock-owner-name" style="font-size:13px;font-weight:700;color:#1e293b"></div><div style="font-size:11px;color:#64748b">Seller account owner</div></div>
    </div>
    <div style="margin-top:14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:12px 14px;text-align:left">
      <div style="font-size:10px;font-weight:700;letter-spacing:.06em;color:#94a3b8;text-transform:uppercase">Please contact SellerHub support</div>
      <a id="seller-lock-phone" href="#" style="display:none;margin-top:6px;font-size:13px;font-weight:700;color:#4f46e5;text-decoration:none"></a>
      <a id="seller-lock-email" href="#" style="display:block;margin-top:2px;font-size:13px;font-weight:700;color:#4f46e5;text-decoration:none"></a>
    </div>
    <p style="margin:14px 0 0;font-size:11px;color:#94a3b8">Store ID: <span id="seller-lock-store-id" style="font-family:ui-monospace,monospace"></span> • SellerHub Super Admin</p>
  </div>
</div>
<script>
(function(){
  function load(){
    fetch('/api/seller/lock-status', { cache: 'no-store', credentials: 'same-origin' })
      .then(function(r){ return r.json(); })
      .then(function(d){
        if (!d || !d.success || !d.locked) return;
        var gate = document.getElementById('seller-lock-gate');
        if (!gate) return;
        if (d.storeName) document.getElementById('seller-lock-msg').innerHTML = '<b style="color:#1e293b">' + d.storeName.replace(/</g, '&lt;') + '</b> is currently deactivated by SellerHub Super Admin. Your seller dashboard is frozen until the store is reactivated.';
        if (d.ownerName || d.ownerPhotoUrl) {
          document.getElementById('seller-lock-owner').style.display = 'flex';
          document.getElementById('seller-lock-owner-name').textContent = d.ownerName || 'Store Owner';
          if (d.ownerPhotoUrl) { var ph = document.getElementById('seller-lock-photo'); ph.src = d.ownerPhotoUrl; ph.style.display = 'block'; }
        }
        if (d.contactPhone) { var ph2 = document.getElementById('seller-lock-phone'); ph2.href = 'tel:' + d.contactPhone.replace(/\\s+/g, ''); ph2.textContent = d.contactPhone; ph2.style.display = 'block'; }
        if (d.contactEmail) { var em = document.getElementById('seller-lock-email'); em.href = 'mailto:' + d.contactEmail; em.textContent = d.contactEmail; }
        document.getElementById('seller-lock-store-id').textContent = d.storeId || '';
        gate.style.display = 'flex';
        document.documentElement.style.overflow = 'hidden';
      })
      .catch(function(){});
  }
  load();
  setInterval(load, 30000);
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) load(); });
  window.addEventListener('focus', load);
})();
</script>`;
      html = injectBeforeBodyEnd(lockSnippet);
    }

    // If rendering landing_page.html, inject floating launcher if not already present
    // (AI Store Builder is intentionally not injected into the header navigation)
    if (fileName === 'landing_page.html' && !html.includes('href="/builder"')) {
      // Inject floating button before </body>
      const floatingLauncher = `
    <div style="position:fixed;bottom:24px;right:24px;z-index:9999;" class="notranslate" translate="no">
      <a href="/builder" class="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold text-xs shadow-2xl hover:scale-105 hover:shadow-emerald-500/30 transition-all border border-emerald-400/30">
        <span class="material-symbols-outlined text-base">auto_fix_high</span>
        <span>AI Store Builder</span>
      </a>
    </div>`;
      html = injectBeforeBodyEnd(floatingLauncher);
    }

    // Inject shared auth modal (#auth-modal), toast (#seller-toast) and their JS
    // into any Stitch-rendered page that does not already define them. This keeps
    // the "Create Store" / sign-in popup identical across /, /themes, /features,
    // /registered-stores, /store-ranking, product detail, etc.
    const needsToast = !html.includes('id="seller-toast"');
    const needsModal = !html.includes('id="auth-modal"');
    const needsJs = needsModal || !html.includes('toggleAuthModal');

    if (needsToast && fs.existsSync(toastPath)) {
      const toastHtml = fs.readFileSync(toastPath, 'utf8');
      html = injectBeforeBodyEnd(toastHtml);
    }
    if (needsModal && fs.existsSync(modalPath)) {
      const modalHtml = fs.readFileSync(modalPath, 'utf8');
      html = injectBeforeBodyEnd(modalHtml);
    }
    if (needsJs) {
      html = injectBeforeBodyEnd('<script src="/static/auth-modal.js" defer></script>');
    }

    entry = { sig, raw: Buffer.from(html, 'utf8'), gzip: null, br: null };
    if (HTML_CACHE.size >= MAX_HTML_CACHE_ENTRIES) {
      const firstKey = HTML_CACHE.keys().next().value;
      if (firstKey) HTML_CACHE.delete(firstKey);
    }
    HTML_CACHE.set(cacheKey, entry);
  }

  const resHeaders: Record<string, string> = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Vary': 'Accept-Encoding',
    'X-Frame-Options': 'SAMEORIGIN',
  };

  const encoding = resolveAcceptedEncoding();
  let body: Buffer = entry.raw;
  if (encoding && entry.raw.length > 1024) {
    body = getCompressed(entry, encoding);
    resHeaders['Content-Encoding'] = encoding;
  }

  return new NextResponse(new Uint8Array(body), {
    status: 200,
    headers: resHeaders,
  });
}
