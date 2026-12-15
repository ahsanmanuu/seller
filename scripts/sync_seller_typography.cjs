const fs = require('fs');
const path = require('path');
const { getSidebarHtml } = require('./sidebar_generator.cjs');

console.log('Synchronizing stitch-designs/seller_typography.html...');

const oldTypo = fs.readFileSync('stitch-designs/seller_typography.html', 'utf8');

// 1. Extract the main content of typography studio
const mainStart = oldTypo.indexOf('<main');
const mainEnd = oldTypo.indexOf('</main>');
if (mainStart === -1 || mainEnd === -1) {
  console.error('Could not locate <main> in seller_typography.html');
  process.exit(1);
}
const mainContent = oldTypo.slice(mainStart, mainEnd + 7);

// 2. Extract the typography-specific script
const scriptStart = oldTypo.indexOf('<script>', mainEnd);
const scriptEnd = oldTypo.indexOf('</script>', scriptStart);
const typoScript = scriptStart !== -1 && scriptEnd !== -1 ? oldTypo.slice(scriptStart, scriptEnd + 9) : '';

// 3. Load Master Partials
const masterHeader = fs.readFileSync('stitch-designs/master_partials/master_header.html', 'utf8');
const masterFooter = fs.readFileSync('stitch-designs/master_partials/master_footer.html', 'utf8');
const masterModals = fs.readFileSync('stitch-designs/master_partials/master_modals.html', 'utf8');
const sidebarHtml = getSidebarHtml('typography');

// 4. Assemble polished seller_typography.html
const assembledTypo = `<!DOCTYPE html>
<html class="dark" lang="en">
<head>
  <meta charset="utf-8"/>
  <meta content="width=device-width, initial-scale=1.0" name="viewport"/>
  <title>SellerHub — Storefront Typography &amp; Appearance Studio</title>
  
  <!-- Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin=""/>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Geist:wght@300;400;500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600;700&family=Outfit:wght@400;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet"/>
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet"/>

  <!-- Tailwind CSS -->
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">
    tailwind.config = {
      darkMode: "class",
      theme: {
        extend: {
          colors: {
            "surface-container-lowest": "#0a0e17",
            "surface-container-low": "#121722",
            "surface-container": "#181e2b",
            "surface-container-high": "#222938",
            "surface-container-highest": "#2c3445",
            "primary": "#10b981",
            "primary-container": "#064e3b",
            "secondary": "#6366f1",
            "secondary-container": "#312e81",
            "tertiary": "#f59e0b",
            "tertiary-container": "#78350f",
            "outline": "#4b5563",
            "outline-variant": "rgba(255,255,255,0.08)",
            "on-surface": "#f3f4f6",
            "background": "#090d16"
          }
        }
      }
    };
  </script>

  <!-- Global Platform CSS & Scripts -->
  <link rel="stylesheet" href="/static/platform_theme.css"/>
  <script src="/static/platform_theme.js"></script>
  <script src="/static/universal_translator.js"></script>
  
  <style>
    :root {
      --font-scale: 15.5px;
    }
    html {
      font-size: var(--font-scale);
    }
    .custom-scroll::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    .custom-scroll::-webkit-scrollbar-track {
      background: rgba(0,0,0,0.1);
    }
    .custom-scroll::-webkit-scrollbar-thumb {
      background: rgba(148,163,184,0.3);
      border-radius: 9999px;
    }
    .custom-scroll::-webkit-scrollbar-thumb:hover {
      background: rgba(148,163,184,0.5);
    }
  </style>
</head>

<body class="bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 antialiased min-h-screen flex overflow-x-hidden selection:bg-emerald-500/20 selection:text-emerald-400 seller-dashboard-body transition-colors duration-200">

  <!-- ======================================================================= -->
  <!-- MASTER SELLER COCKPIT SIDEBAR (MATCHING DASHBOARD & ORDERS)             -->
  <!-- ======================================================================= -->
  ${sidebarHtml}

  <!-- ======================================================================= -->
  <!-- MAIN VIEWPORT CONTAINER                                                 -->
  <!-- ======================================================================= -->
  <div class="ml-64 xl:ml-72 flex-1 flex flex-col min-w-0 bg-[#090d16] transition-all">

    <!-- MASTER COCKPIT HEADER -->
    ${masterHeader}

    <!-- SUB-HEADER: STUDIO BREADCRUMBS & CONTROL DECK -->
    <div class="bg-slate-100/80 dark:bg-slate-900/40 border-b border-slate-200 dark:border-white/10 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <a href="/seller" class="hover:text-slate-900 dark:hover:text-white transition-colors">Seller Portal</a>
          <span>/</span>
          <a href="/seller/themes" class="hover:text-slate-900 dark:hover:text-white transition-colors">Design &amp; Styling</a>
          <span>/</span>
          <span class="text-emerald-500 font-bold flex items-center gap-1">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">format_shapes</span>
            Typography &amp; Appearance Studio
          </span>
        </div>
        <span class="text-[11px] font-mono text-slate-400 bg-slate-200/60 dark:bg-white/5 px-2 py-0.5 rounded border border-slate-300 dark:border-white/10 flex items-center gap-1">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          Auto-synchronized with Sovereign D2C
        </span>
      </div>
      <div class="flex items-center gap-2.5">
        <button onclick="window.resetGlobalTypography()" class="px-3 py-1.5 rounded-xl bg-slate-200/70 dark:bg-white/5 hover:bg-slate-300 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-white/10 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">undo</span>
          <span>Reset Defaults</span>
        </button>
        <a href="/store/artisancrafts" target="_blank" class="px-3 py-1.5 rounded-xl bg-slate-200/70 dark:bg-white/5 hover:bg-slate-300 dark:hover:bg-white/10 text-slate-900 dark:text-white border border-slate-300 dark:border-white/10 text-xs font-bold transition-all flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">open_in_new</span>
          <span>Storefront Live Preview</span>
        </a>
        <button id="publish-btn" onclick="window.sellerShowToast('Typography &amp; appearance published to live store!')" class="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 cursor-pointer active:scale-95">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">bolt</span>
          <span>Publish to Live Store</span>
        </button>
      </div>
    </div>

    <!-- PRIMARY CENTER STAGE CANVAS -->
    ${mainContent}

    <!-- MASTER FOOTER -->
    ${masterFooter}

  </div>

  <!-- MASTER MODALS -->
  ${masterModals}

  <!-- MASTER COMMON JS (Realtime clock, dynamic signal, modal controllers) -->
  <script src="/static/master_common.js"></script>

  <!-- Typography Studio Specific Scripts -->
  ${typoScript}

</body>
</html>
`;

fs.writeFileSync('stitch-designs/seller_typography.html', assembledTypo, 'utf8');
console.log('Successfully synchronized seller_typography.html (len:', assembledTypo.length, ')');

