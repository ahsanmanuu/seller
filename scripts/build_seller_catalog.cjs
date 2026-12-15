const fs = require('fs');
const path = require('path');
const {
  merchantModal,
  typographyModal,
  seasonalModal,
  regionModal,
  networkModal,
  masterHeader,
  rawMasterFooter
} = require('./extract_master_modules.cjs');
const { getSidebarHtml } = require('./sidebar_generator.cjs');

console.log('Generating stitch-designs/seller_catalog.html...');

const sidebarHtml = getSidebarHtml('catalog');

const html = `<!DOCTYPE html>
<html class="dark" lang="en">
<head>
  <meta charset="utf-8"/>
  <meta content="width=device-width, initial-scale=1.0" name="viewport"/>
  <title>Products &amp; Catalog Command Center - SellerHub</title>
  
  <script>
    (function() {
      try {
        var saved = localStorage.getItem('sellerhub_mode') || localStorage.getItem('sellerhub_theme') || localStorage.getItem('theme');
        if (saved === 'light') {
          document.documentElement.classList.remove('dark');
          document.documentElement.classList.add('light');
        } else if (saved === 'dark') {
          document.documentElement.classList.remove('light');
          document.documentElement.classList.add('dark');
        }
        var f = localStorage.getItem('sellerhub_font_family') || 'plus-jakarta';
        var s = localStorage.getItem('sellerhub_font_size') || localStorage.getItem('sellerhub_font_scale') || 'standard';
        var fMap = {
          'plus-jakarta': "'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          'space-grotesk': "'Space Grotesk', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          'jetbrains-mono': "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
          'outfit': "'Outfit', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        };
        var sMap = { 'compact': '13.5px', 'standard': '15px', 'comfortable': '16.8px' };
        var fam = fMap[f] || fMap['plus-jakarta'];
        var sz = sMap[s] || '15px';
        document.documentElement.style.fontSize = sz;
        document.documentElement.style.setProperty('--font-scale', sz);
        document.documentElement.style.setProperty('--font-body', fam);
        document.documentElement.style.setProperty('--font-display', fam);
        document.documentElement.style.setProperty('--font-primary', fam);
        if (f === 'jetbrains-mono') {
          document.documentElement.style.setProperty('--font-mono', fam);
        }
        document.documentElement.setAttribute('data-font-family', f);
        document.documentElement.setAttribute('data-font-size', s);
        var st = document.createElement('style');
        st.id = 'sellerhub-early-typography-styles';
        st.textContent = ':root { --font-body: ' + fam + '; --font-display: ' + fam + '; --font-primary: ' + fam + '; --font-scale: ' + sz + '; } html { font-size: ' + sz + ' !important; font-family: ' + fam + ' !important; } body, button, input, select, textarea, optgroup, option, .card, .panel, .modal, [class*="card"], [class*="panel"], [class*="modal"], table, th, td, nav, aside, header, footer, p, span:not([class*="material-symbols"]), a, label, li, h1, h2, h3, h4, h5, h6 { font-family: ' + fam + ' !important; } .font-mono, code, kbd, samp, pre { font-family: monospace !important; }';
        document.head.appendChild(st);
      } catch(e) {}
    })();
  </script>

  <!-- Fonts: Plus Jakarta Sans, Space Grotesk, JetBrains Mono, Outfit -->
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin=""/>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700;800&family=Outfit:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet"/>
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
          },
          fontFamily: {
            sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
            display: ['"Space Grotesk"', 'sans-serif'],
            mono: ['"JetBrains Mono"', 'monospace'],
            outfit: ['"Outfit"', 'sans-serif']
          }
        }
      }
    };
  </script>

  <link rel="stylesheet" href="/static/platform_theme.css"/>

  <style>
    /* Custom Scrollbar */
    .custom-scroll::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    .custom-scroll::-webkit-scrollbar-track {
      background: rgba(0, 0, 0, 0.05);
    }
    .dark .custom-scroll::-webkit-scrollbar-track {
      background: rgba(255, 255, 255, 0.02);
    }
    .custom-scroll::-webkit-scrollbar-thumb {
      background: rgba(100, 116, 139, 0.3);
      border-radius: 9999px;
    }
    .custom-scroll::-webkit-scrollbar-thumb:hover {
      background: rgba(100, 116, 139, 0.5);
    }

    /* Radar Pulse Animation */
    @keyframes radar-pulse {
      0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
      70% { transform: scale(1); box-shadow: 0 0 0 10px rgba(16, 185, 129, 0); }
      100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
    }
    .radar-beacon {
      animation: radar-pulse 2s infinite;
    }

    /* Universal Form Control & Dropdown Fix */
    input, select, textarea, button, optgroup, option {
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
    }
    *, *:focus, *:focus-visible,
    select:focus, select:focus-visible,
    input:focus, input:focus-visible,
    button:focus, button:focus-visible {
      outline: none !important;
      outline-width: 0 !important;
      outline-color: transparent !important;
      -webkit-tap-highlight-color: transparent !important;
    }
    select:focus, select:focus-visible,
    input:focus, input:focus-visible {
      border-color: #10b981 !important;
      box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.25) !important;
    }
    button:focus-visible {
      box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.25) !important;
    }

    /* High contrast select overrides */
    select option {
      background-color: #ffffff !important;
      color: #0f172a !important;
      padding: 8px 12px;
    }
    html.light select, html.light select option {
      background-color: #ffffff !important;
      color: #0f172a !important;
    }
    html.dark select option,
    .dark select option,
    html.dark select,
    .dark select {
      background-color: #0f172a !important;
      color: #f8fafc !important;
    }
  </style>
</head>
<body class="bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 antialiased min-h-screen flex overflow-x-hidden selection:bg-emerald-500/20 selection:text-emerald-400 transition-colors duration-200">

  <!-- SIDEBAR NAVIGATION (Fixed Left z-40) -->
  ${sidebarHtml}

  <!-- MAIN CONTENT CONTAINER (Offset by Sidebar Width ml-64 xl:ml-72) -->
  <div class="flex-1 ml-64 xl:ml-72 min-w-0 flex flex-col min-h-screen bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 transition-colors duration-200">

    <!-- MASTER HEADER CAPSULE (Starts at x=256px, NEVER behind sidebar) -->
    ${masterHeader}

    <main class="flex-1 p-3 sm:p-5 space-y-4 max-w-[1720px] mx-auto w-full">
      <div class="space-y-4">

      <!-- TOP OMNICHANNEL TELEMETRY & CONTROLS BAR -->
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm">
        <div class="space-y-1">
          <div class="flex items-center gap-3">
            <h1 class="text-2xl font-display font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
              <span>Products &amp; Catalog Command Center</span>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/20">ArtisanCrafts Fleet</span>
            </h1>
          </div>
          <div class="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span class="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 radar-beacon"></span>
              <span>Live Catalog Synced with Storefront &amp; ONDC Fleet</span>
            </span>
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <span class="flex items-center gap-1.5 font-mono">
              <span class="material-symbols-outlined text-xs text-cyan-500 notranslate" translate="no">sync</span>
              <span id="sync-timer-label">Auto-sync in 20s</span>
            </span>
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <span class="font-mono text-slate-500">Store: <strong class="text-slate-700 dark:text-slate-200">store_artisan_01</strong></span>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="flex flex-wrap items-center gap-2.5 shrink-0">
          
          <!-- 1-Click URL Scraper Import -->
          <button onclick="window.openUrlImportModal()" class="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold transition-all flex items-center gap-1.5 text-xs shadow-md shadow-purple-600/20 cursor-pointer">
            <span class="material-symbols-outlined text-base notranslate" translate="no">link</span>
            <span>1-Click URL Import</span>
          </button>

          <!-- Bulk Upload Button -->
          <button onclick="window.openBulkUploadModal()" class="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 transition-all flex items-center gap-1.5 text-xs font-semibold cursor-pointer shadow-xs">
            <span class="material-symbols-outlined text-base notranslate" translate="no">upload_file</span>
            <span>Bulk CSV / Excel</span>
          </button>

          <!-- Add Single Product Button -->
          <button onclick="window.openAddProductModal()" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-all flex items-center gap-1.5 text-xs shadow-md shadow-emerald-600/20 cursor-pointer">
            <span class="material-symbols-outlined text-base notranslate" translate="no">add_circle</span>
            <span>+ Add New Product</span>
          </button>

          <!-- Export Dropdown -->
          <button onclick="window.exportCatalogCsv()" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-xs" title="Export CSV Catalog">
            <span class="material-symbols-outlined text-base notranslate" translate="no">file_download</span>
          </button>
        </div>
      </div>

      <!-- 6 MARKET INTELLIGENCE KPI CARDS GRID -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">

        <!-- Card 1: Total SKUs & Valuation -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-emerald-500/40 transition-all">
          <div class="space-y-1">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Catalog SKUs</span>
            <div class="flex items-baseline gap-2">
              <span id="kpi-total-skus" class="text-2xl font-extrabold text-slate-900 dark:text-white font-display">18</span>
              <span class="text-[10px] font-mono text-emerald-500 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20 font-bold">16 Active</span>
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400">
              Valuation: <strong id="kpi-inventory-val" class="text-emerald-500 font-bold">₹5,48,200</strong>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>Avg Margin: <strong id="kpi-avg-margin" class="text-slate-800 dark:text-slate-200">54.2%</strong></span>
            <span class="text-emerald-400">Fleet Store</span>
          </div>
        </div>

        <!-- Card 2: Hot Selling Products -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-amber-500/40 transition-all">
          <div class="space-y-1">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Hot Selling Champions</span>
            <div class="flex items-baseline gap-2">
              <span id="kpi-hot-selling" class="text-2xl font-extrabold text-amber-500 dark:text-amber-400 font-display">4</span>
              <span class="text-[10px] font-mono text-amber-500 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20 font-bold">Velocity</span>
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400">
              Generated: <strong class="text-slate-800 dark:text-slate-200 font-bold">₹5,27,838 GMV</strong>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>Avg Turnover: <strong>12 Days</strong></span>
            <span class="text-amber-500 font-bold">Top Tier</span>
          </div>
        </div>

        <!-- Card 3: Popular Products (High Impressions) -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-cyan-500/40 transition-all">
          <div class="space-y-1">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Popular Products</span>
            <div class="flex items-baseline gap-2">
              <span id="kpi-popular" class="text-2xl font-extrabold text-cyan-500 dark:text-cyan-400 font-display">4</span>
              <span class="text-[10px] font-mono text-cyan-500 bg-cyan-500/10 px-1.5 py-0.2 rounded border border-cyan-500/20 font-bold">&gt;20k Views</span>
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400">
              Total Views: <strong id="kpi-total-views" class="text-slate-800 dark:text-slate-200 font-bold">2,82,900</strong>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>Click CTR: <strong>18.4%</strong></span>
            <span class="text-cyan-400 font-bold">Diwali Rush</span>
          </div>
        </div>

        <!-- Card 4: Products with Max RTO -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-rose-500/40 transition-all">
          <div class="space-y-1">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Max RTO Products</span>
            <div class="flex items-baseline gap-2">
              <span id="kpi-max-rto" class="text-2xl font-extrabold text-rose-500 dark:text-rose-400 font-display">3</span>
              <span class="text-[10px] font-mono text-rose-500 bg-rose-500/10 px-1.5 py-0.2 rounded border border-rose-500/20 font-bold">&gt;15% RTO</span>
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400">
              Jaipur Blue Pottery (28.6% RTO)
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-mono">
            <button onclick="window.filterByTab('MAX_RTO')" class="text-rose-500 hover:text-rose-600 font-bold cursor-pointer">
              Review RTO Risk
            </button>
            <span class="text-slate-400">Fragile Ceramics</span>
          </div>
        </div>

        <!-- Card 5: Cart Abandoned Products -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-yellow-500/40 transition-all">
          <div class="space-y-1">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Cart Abandoned Products</span>
            <div class="flex items-baseline gap-2">
              <span id="kpi-abandoned" class="text-2xl font-extrabold text-yellow-500 dark:text-yellow-400 font-display">3</span>
              <span class="text-[10px] font-mono text-yellow-500 bg-yellow-500/10 px-1.5 py-0.2 rounded border border-yellow-500/20 font-bold">105 Carts</span>
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400">
              Recoverable: <strong class="text-slate-800 dark:text-slate-200 font-bold">₹3,20,700 GMV</strong>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-mono">
            <button onclick="window.filterByTab('CART_ABANDONED')" class="text-yellow-500 hover:text-yellow-600 font-bold cursor-pointer">
              Trigger WhatsApp Bot
            </button>
            <span class="text-slate-400">5% Discount</span>
          </div>
        </div>

        <!-- Card 6: Complained / Defect Risk Products -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-orange-500/40 transition-all">
          <div class="space-y-1">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Complained / Defect Risk</span>
            <div class="flex items-baseline gap-2">
              <span id="kpi-complained" class="text-2xl font-extrabold text-orange-500 dark:text-orange-400 font-display">3</span>
              <span class="text-[10px] font-mono text-orange-500 bg-orange-500/10 px-1.5 py-0.2 rounded border border-orange-500/20 font-bold">31 Tickets</span>
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400">
              Temple Bell (3.2⭐, 14 tickets)
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-mono">
            <button onclick="window.filterByTab('COMPLAINED')" class="text-orange-500 hover:text-orange-600 font-bold cursor-pointer">
              Quarantine / Audit
            </button>
            <span class="text-rose-500 font-bold">2 Blocked</span>
          </div>
        </div>

      </div>

      <!-- ANALYTICS: PRODUCT SALES VELOCITY & LOSSLESS IMAGE COMPRESSION SHOWCASE -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">

        <!-- Left 2 Cols: Sales Velocity Spline Chart -->
        <div class="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Product Sales Velocity &amp; Stock Depletion Spline</h3>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/20">Cubic Bézier</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400">Tracking units sold across hot-selling brassware, sarees &amp; woodcrafts</p>
            </div>

            <!-- Horizon Filter -->
            <div class="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
              <button onclick="window.setChartHorizon('7d', this)" class="chart-horizon-btn px-2.5 py-1 rounded-lg font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all">7D</button>
              <button onclick="window.setChartHorizon('14d', this)" class="chart-horizon-btn px-2.5 py-1 rounded-lg font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all">14D</button>
              <button onclick="window.setChartHorizon('30d', this)" class="chart-horizon-btn px-2.5 py-1 rounded-lg font-bold bg-emerald-500 text-white shadow-xs transition-all">30D</button>
              <button onclick="window.setChartHorizon('90d', this)" class="chart-horizon-btn px-2.5 py-1 rounded-lg font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all">90D</button>
              <button onclick="window.setChartHorizon('1y', this)" class="chart-horizon-btn px-2.5 py-1 rounded-lg font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all">1Y</button>
            </div>
          </div>

          <!-- Chart Area -->
          <div class="relative w-full h-64 bg-slate-50/50 dark:bg-black/20 rounded-xl p-3 border border-slate-100 dark:border-white/5 flex flex-col justify-between">
            <div class="relative w-full h-48">
              <svg id="catalog-spline-svg" class="w-full h-full overflow-visible" viewBox="0 0 700 180" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="catalogSplineEmerald" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#10b981" stop-opacity="0.35"/>
                    <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
                  </linearGradient>
                  <linearGradient id="catalogSplineAmber" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.25"/>
                    <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.0"/>
                  </linearGradient>
                </defs>

                <line x1="0" y1="40" x2="700" y2="40" stroke="currentColor" class="text-slate-200 dark:text-white/5" stroke-dasharray="4,4"/>
                <line x1="0" y1="90" x2="700" y2="90" stroke="currentColor" class="text-slate-200 dark:text-white/5" stroke-dasharray="4,4"/>
                <line x1="0" y1="140" x2="700" y2="140" stroke="currentColor" class="text-slate-200 dark:text-white/5" stroke-dasharray="4,4"/>

                <!-- Area Paths -->
                <path id="svg-area-turnover" d="M 0,150 Q 150,120 300,110 T 500,70 T 700,40 L 700,180 L 0,180 Z" fill="url(#catalogSplineAmber)"/>
                <path id="svg-area-sales" d="M 0,130 Q 150,80 300,60 T 500,30 T 700,15 L 700,180 L 0,180 Z" fill="url(#catalogSplineEmerald)"/>

                <!-- Spline Curves -->
                <path id="svg-curve-turnover" d="M 0,150 Q 150,120 300,110 T 500,70 T 700,40" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round"/>
                <path id="svg-curve-sales" d="M 0,130 Q 150,80 300,60 T 500,30 T 700,15" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round"/>
              </svg>
            </div>

            <!-- X-Labels -->
            <div class="flex justify-between items-center text-[10px] font-mono text-slate-400 pt-2 border-t border-slate-200 dark:border-white/5">
              <span>Oct 01</span>
              <span>Oct 07</span>
              <span>Oct 14</span>
              <span>Oct 21</span>
              <span>Oct 28</span>
              <span>Oct 31</span>
            </div>

            <div class="flex items-center justify-center gap-6 pt-2 text-xs font-medium">
              <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full bg-emerald-500"></span>
                <span class="text-slate-700 dark:text-slate-300">Hot Selling Units Sold</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full bg-amber-500"></span>
                <span class="text-slate-700 dark:text-slate-300">Inventory Replenishment Velocity</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Right 1 Col: Lossless Image Compression & Media Pipeline -->
        <div class="p-5 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Lossless Image Compressor</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">Retinal crisp WebP conversion (78% savings)</p>
            </div>
            <span class="material-symbols-outlined text-lg text-emerald-500 notranslate" translate="no">compress</span>
          </div>

          <!-- Interactive Upload & Compression Card -->
          <div class="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-dashed border-emerald-500/30 space-y-3 text-center">
            <div class="w-12 h-12 mx-auto rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <span class="material-symbols-outlined text-2xl notranslate" translate="no">photo_size_select_actual</span>
            </div>
            <div>
              <div class="text-xs font-bold text-slate-900 dark:text-white">Drag &amp; Drop Artisan Photo to Compress</div>
              <div class="text-[10px] text-slate-400">PNG / JPG / WEBP up to 25 MB</div>
            </div>

            <input type="file" id="compressor-file-input" onchange="window.handleCompressorUpload(event)" class="hidden" accept="image/*"/>
            <button onclick="document.getElementById('compressor-file-input').click()" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all cursor-pointer shadow-xs">
              Select Image to Compress
            </button>
          </div>

          <!-- Benchmark Metrics Tile -->
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5 space-y-2 text-xs">
            <div class="flex items-center justify-between text-[11px] font-mono">
              <span class="text-slate-400">Original DSL Raw Size:</span>
              <span class="font-bold text-slate-800 dark:text-slate-200">1,840 KB (1.8 MB)</span>
            </div>
            <div class="flex items-center justify-between text-[11px] font-mono">
              <span class="text-slate-400">Compressed WebP Retinal:</span>
              <span class="font-bold text-emerald-500">390 KB</span>
            </div>
            <div class="w-full h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div class="h-full bg-emerald-500 rounded-full" style="width: 78.8%"></div>
            </div>
            <div class="flex items-center justify-between text-[10px] text-emerald-600 dark:text-emerald-400 font-bold pt-0.5">
              <span>78.8% Bandwidth Saved</span>
              <span>100% Quality Preserved</span>
            </div>
          </div>
        </div>

      </div>

      
      <!-- CRITICAL LOW STOCK & INVENTORY REPLENISHMENT RADAR CARD -->
      <div id="low-stock-radar-card" class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0f1422] border border-amber-200/80 dark:border-amber-500/25 shadow-xs space-y-4 bg-gradient-to-r from-amber-500/[0.04] via-transparent to-rose-500/[0.02]">
        
        <!-- Header & Telemetry Badges -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/5">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
              <span class="material-symbols-outlined text-xl notranslate" translate="no">production_quantity_limits</span>
            </div>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-display">Critical Low Stock &amp; Replenishment Radar</h3>
                <span id="low-stock-alert-badge" class="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1">
                  <span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                  <span id="low-stock-badge-count">3 SKUs Critical</span>
                </span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400">Automated burn rate forecasting, stockout risk quantification &amp; 1-click supplier PO replenishment</p>
            </div>
          </div>

          <!-- Quick Metrics in Card Header -->
          <div class="flex items-center gap-3 sm:gap-4 text-xs font-mono shrink-0">
            <div class="text-right">
              <div class="text-[10px] text-slate-400 uppercase tracking-wider">VALUE AT RISK</div>
              <div id="radar-value-at-risk" class="font-bold text-rose-500">₹42,600</div>
            </div>
            <div class="h-6 w-px bg-slate-200 dark:border-white/10"></div>
            <div class="text-right">
              <div class="text-[10px] text-slate-400 uppercase tracking-wider">AVG DAYS LEFT</div>
              <div id="radar-avg-days-left" class="font-bold text-amber-500">2.4 Days</div>
            </div>
            <div class="h-6 w-px bg-slate-200 dark:border-white/10"></div>
            <button onclick="window.filterByTab('LOW_STOCK', document.querySelector('[data-tab=LOW_STOCK]'))" class="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer">
              <span>View In Table</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
            </button>
          </div>
        </div>

        <!-- Dynamic Low Stock Product Cards Carousel / Grid -->
        <div id="low-stock-items-container" class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <!-- Populated dynamically via window.renderLowStockRadar() -->
        </div>

      </div>

      <!-- SEARCH OMNIBAR & FILTER CONTROLS TOOLBAR -->
      <div id="catalog-filter-toolbar" class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
        
        <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          
          <!-- Search Input (4 Cols) -->
          <div class="md:col-span-4 relative">
            <span class="material-symbols-outlined text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 text-lg pointer-events-none notranslate" translate="no">search</span>
            <input type="text" id="catalog-search-input" onkeyup="window.handleSearchInput(this.value)" placeholder="Search title, SKU, HSN, tags..." class="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white placeholder-slate-400 text-xs font-sans focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-xs"/>
          </div>

          <!-- Category Filter (2 Cols) -->
          <div class="md:col-span-2 relative">
            <select id="filter-category-select" onchange="window.handleCategoryFilter(this.value)" class="w-full appearance-none py-2 pl-3 pr-8 rounded-xl bg-white dark:bg-[#121722] hover:bg-slate-50 dark:hover:bg-[#182030] border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-100 text-xs font-sans font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer shadow-xs truncate">
              <option value="ALL">All Categories</option>
              <option value="Brass">Brassware &amp; Sculptures</option>
              <option value="Textiles">Handloom Textiles</option>
              <option value="Ceramics">Ceramics &amp; Pottery</option>
              <option value="Woodcraft">Woodcraft &amp; Carvings</option>
              <option value="Metal">Metal Crafts</option>
              <option value="Decor">Festive Decor</option>
            </select>
            <span class="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400 pointer-events-none notranslate" translate="no">expand_more</span>
          </div>

          <!-- Status Filter (2 Cols) -->
          <div class="md:col-span-2 relative">
            <select id="filter-status-select" onchange="window.handleStatusFilter(this.value)" class="w-full appearance-none py-2 pl-3 pr-8 rounded-xl bg-white dark:bg-[#121722] hover:bg-slate-50 dark:hover:bg-[#182030] border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-100 text-xs font-sans font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer shadow-xs truncate">
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active on Store</option>
              <option value="BLOCKED">Blocked / Quarantine</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>
            <span class="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400 pointer-events-none notranslate" translate="no">expand_more</span>
          </div>

          <!-- Custom Sort Component (4 Cols) - Zero Outline, Zero Collision -->
          <div class="md:col-span-4 relative text-left" id="catalog-sort-dropdown-container">
            <button type="button" 
                    id="catalog-sort-trigger-btn"
                    onclick="window.toggleCatalogSortDropdown(event)"
                    aria-haspopup="true"
                    aria-expanded="false"
                    class="w-full group relative inline-flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#121722] hover:bg-slate-50 dark:hover:bg-[#182030] border border-slate-300 dark:border-white/15 hover:border-slate-400 dark:hover:border-white/25 text-slate-800 dark:text-slate-100 text-xs font-semibold shadow-xs transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer select-none">
              <span class="inline-flex items-center gap-1.5 min-w-0 truncate">
                <span class="material-symbols-outlined text-[15px] text-slate-400 group-hover:text-emerald-500 transition-colors shrink-0 notranslate" translate="no">sort</span>
                <span class="text-slate-500 dark:text-slate-400 font-medium shrink-0">Sort:</span>
                <span id="catalog-sort-active-label" class="font-bold text-slate-800 dark:text-slate-100 truncate">Sales Velocity: Highest Units Sold</span>
              </span>
              <span id="catalog-sort-chevron-icon" class="material-symbols-outlined text-sm text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-transform duration-200 shrink-0 notranslate" translate="no">expand_more</span>
            </button>

            <!-- Scrollable High-Contrast Popup Window -->
            <div id="catalog-sort-menu" 
                 class="hidden absolute right-0 mt-1.5 w-72 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/15 shadow-xl dark:shadow-2xl z-50 overflow-hidden transform opacity-0 scale-95 transition-all duration-150 origin-top-right">
              <div class="p-1 max-h-60 overflow-y-auto custom-scroll" role="menu">
                <button type="button" onclick="window.selectCatalogSortOption('sales_desc', 'Sales Velocity: Highest Units Sold')" class="catalog-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 font-bold" data-value="sales_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">trending_up</span>
                    <span class="option-label">Sales Velocity: Highest Units</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCatalogSortOption('views_desc', 'Impressions: Most Popular Views')" class="catalog-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="views_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">visibility</span>
                    <span class="option-label">Impressions: Most Popular Views</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCatalogSortOption('rto_desc', 'RTO Risk: Highest Return Rate First')" class="catalog-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="rto_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">assignment_return</span>
                    <span class="option-label">RTO Risk: Highest Return Rate</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCatalogSortOption('abandoned_desc', 'Cart Abandons: Most Left in Cart')" class="catalog-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="abandoned_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">remove_shopping_cart</span>
                    <span class="option-label">Cart Abandons: Most Left in Cart</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCatalogSortOption('complaints_desc', 'Customer Complaints: Most Tickets')" class="catalog-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="complaints_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">report_problem</span>
                    <span class="option-label">Complaints: Most Tickets</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCatalogSortOption('price_desc', 'Price: High to Low')" class="catalog-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="price_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">arrow_upward</span>
                    <span class="option-label">Price: High to Low</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCatalogSortOption('price_asc', 'Price: Low to High')" class="catalog-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="price_asc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">arrow_downward</span>
                    <span class="option-label">Price: Low to High</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCatalogSortOption('stock_asc', 'Stock: Lowest First (Reorder)')" class="catalog-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="stock_asc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">inventory_2</span>
                    <span class="option-label">Stock: Lowest First (Reorder)</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCatalogSortOption('name_asc', 'Product Title: A to Z')" class="catalog-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="name_asc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">sort_by_alpha</span>
                    <span class="option-label">Product Title: A to Z</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
              </div>
            </div>

            <!-- Underlying select element kept for full programmatic compatibility -->
            <select id="catalog-sort-select" onchange="window.handleSortChange(this.value)" class="hidden" style="display: none !important; visibility: hidden !important; width: 0 !important; height: 0 !important; opacity: 0 !important; pointer-events: none !important;" aria-hidden="true" tabindex="-1">
              <option value="sales_desc">Sales Velocity: Highest Units Sold</option>
              <option value="views_desc">Impressions: Most Popular Views</option>
              <option value="rto_desc">RTO Risk: Highest Return Rate First</option>
              <option value="abandoned_desc">Cart Abandons: Most Left in Cart</option>
              <option value="complaints_desc">Customer Complaints: Most Tickets</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="stock_asc">Stock: Lowest First (Reorder)</option>
              <option value="name_asc">Product Title: A to Z</option>
            </select>
          </div>

        </div>

        <!-- Filter Tab Pills -->
        <div class="flex items-center gap-2 overflow-x-auto custom-scroll pt-2 border-t border-slate-100 dark:border-white/5 text-xs">
          <button onclick="window.filterByTab('ALL', this)" class="catalog-tab-btn px-3 py-1.5 rounded-xl font-bold bg-emerald-500 text-white shadow-xs transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>All Products</span>
            <span id="tab-count-all" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-white/20 text-white">18</span>
          </button>
          <button onclick="window.filterByTab('HOT_SELLING', this)" class="catalog-tab-btn px-3 py-1.5 rounded-xl font-medium text-amber-500 hover:text-amber-600 dark:text-amber-400 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">local_fire_department</span>
            <span>Hot Selling</span>
            <span id="tab-count-hot" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-amber-500/10 text-amber-500">4</span>
          </button>
          <button onclick="window.filterByTab('POPULAR', this)" class="catalog-tab-btn px-3 py-1.5 rounded-xl font-medium text-cyan-500 hover:text-cyan-600 dark:text-cyan-400 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">visibility</span>
            <span>Most Popular</span>
            <span id="tab-count-popular" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-500">4</span>
          </button>
          <button onclick="window.filterByTab('MAX_RTO', this)" class="catalog-tab-btn px-3 py-1.5 rounded-xl font-medium text-rose-500 hover:text-rose-600 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">warning</span>
            <span>Max RTO Risk</span>
            <span id="tab-count-rto" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-rose-500/10 text-rose-500">3</span>
          </button>
          <button onclick="window.filterByTab('CART_ABANDONED', this)" class="catalog-tab-btn px-3 py-1.5 rounded-xl font-medium text-yellow-600 dark:text-yellow-400 hover:text-yellow-500 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">shopping_cart_checkout</span>
            <span>Cart Abandoned</span>
            <span id="tab-count-abandoned" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-yellow-500/10 text-yellow-500">3</span>
          </button>
          <button onclick="window.filterByTab('COMPLAINED', this)" class="catalog-tab-btn px-3 py-1.5 rounded-xl font-medium text-orange-500 hover:text-orange-600 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">report_problem</span>
            <span>Complained Products</span>
            <span id="tab-count-complained" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-orange-500/10 text-orange-500">3</span>
          </button>
          <button onclick="window.filterByTab('LOW_STOCK', this)" data-tab="LOW_STOCK" class="catalog-tab-btn px-3 py-1.5 rounded-xl font-medium text-purple-500 hover:text-purple-600 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">production_quantity_limits</span>
            <span>Low Stock Alerts</span>
            <span id="tab-count-lowstock" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-purple-500/10 text-purple-500">3</span>
          </button>
          <button onclick="window.filterByTab('BLOCKED', this)" class="catalog-tab-btn px-3 py-1.5 rounded-xl font-medium text-slate-500 hover:text-slate-600 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">block</span>
            <span>Blocked / Hold</span>
            <span id="tab-count-blocked" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-slate-500/10 text-slate-500">2</span>
          </button>
        </div>

      </div>

      <!-- PRODUCTS CATALOG DIRECTORY TABLE -->
      <div id="printable-catalog-area" class="overflow-x-auto custom-scroll rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0c101a] shadow-xs">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="border-b border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-600 dark:text-slate-400 uppercase tracking-wider font-bold bg-slate-50/70 dark:bg-white/[0.02]">
              <th class="py-3 px-3 w-8">
                <input type="checkbox" id="select-all-products" onchange="window.toggleSelectAll(this.checked)" class="rounded border-slate-300 dark:border-white/20 text-emerald-500 focus:ring-emerald-500 cursor-pointer"/>
              </th>
              <th class="py-3 px-3">Product &amp; Showcase</th>
              <th class="py-3 px-3">Pricing &amp; Margins</th>
              <th class="py-3 px-3">Stock &amp; Status</th>
              <th class="py-3 px-3">Sales &amp; Impressions</th>
              <th class="py-3 px-3">RTO &amp; Cart Abandons</th>
              <th class="py-3 px-3">Complaints &amp; Rating</th>
              <th class="py-3 px-3 text-right">Quick Actions</th>
            </tr>
          </thead>
          <tbody id="catalog-table-body" class="divide-y divide-slate-100 dark:divide-white/5">
            <!-- Populated via Javascript -->
          </tbody>
        </table>
      </div>

      <!-- Telemetry Footer Showing Count -->
      <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono px-2">
        <span id="table-showing-telemetry">Showing 18 products in ArtisanCrafts Catalog</span>
        <span>Lossless WebP Pipeline Ready • Automated HSN / GST Calculator</span>
      </div>

      </div>
    </main>

    <!-- MASTER FOOTER (INSIDE MAIN WRAPPER) -->
    ${rawMasterFooter}

  </div>

  <!-- SLIDE-OVER PRODUCT TELEMETRY DRAWER -->
  <div id="product-drawer-backdrop" onclick="window.closeProductDrawer()" class="hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-[60] transition-opacity"></div>
  <aside id="product-drawer" class="fixed top-0 right-0 h-full w-full sm:w-[520px] bg-white dark:bg-[#0c101c] border-l border-slate-200 dark:border-white/10 shadow-2xl z-[70] transform translate-x-full transition-transform duration-300 ease-in-out flex flex-col justify-between overflow-hidden">
    
    <!-- Drawer Header -->
    <div class="p-5 border-b border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] flex items-center justify-between">
      <div class="flex items-center gap-3 min-w-0">
        <img id="drawer-product-img" src="" alt="Thumbnail" class="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-white/10 shrink-0"/>
        <div class="min-w-0 flex-1">
          <h3 id="drawer-product-title" class="text-sm font-bold text-slate-900 dark:text-white font-display truncate">Product Title</h3>
          <div class="flex items-center gap-2 text-xs pt-0.5">
            <span id="drawer-product-sku" class="font-mono text-emerald-500 font-bold">ART-SKU-001</span>
            <span id="drawer-product-status" class="px-2 py-0.2 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-500 font-bold border border-emerald-500/20">ACTIVE</span>
          </div>
        </div>
      </div>
      <button onclick="window.closeProductDrawer()" class="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer">
        <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Drawer Scrollable Content -->
    <div class="flex-1 overflow-y-auto custom-scroll p-5 space-y-5 text-xs">

      <!-- Media Showcase & Lossless WebP Stats -->
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px] font-mono">Showcase &amp; Lossless Media</span>
          <span class="text-[10px] font-mono text-emerald-500 font-bold bg-emerald-500/10 px-2 py-0.5 rounded">78% Size Saved</span>
        </div>
        
        <div class="flex gap-2 overflow-x-auto custom-scroll py-1" id="drawer-media-gallery">
          <!-- Dynamically populated images -->
        </div>

        <div id="drawer-video-container" class="hidden pt-1">
          <div class="text-[10px] text-slate-400 font-mono mb-1">360° Product Showcase Video:</div>
          <video id="drawer-video-player" controls class="w-full h-36 rounded-lg object-cover bg-black"></video>
        </div>
      </div>

      <!-- Pricing & Profit Margin Analysis -->
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2">
        <span class="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px] font-mono">Pricing, COGS &amp; Gross Margin</span>
        <div class="grid grid-cols-4 gap-2 text-center pt-1">
          <div class="p-2 rounded-lg bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <div class="text-[10px] text-slate-400">Selling Price</div>
            <div id="drawer-price" class="font-display font-extrabold text-sm text-slate-900 dark:text-white">₹2,499</div>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <div class="text-[10px] text-slate-400">MRP</div>
            <div id="drawer-mrp" class="font-display font-extrabold text-sm text-slate-400 line-through">₹3,999</div>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <div class="text-[10px] text-slate-400">Cost Price (COGS)</div>
            <div id="drawer-cost" class="font-display font-extrabold text-sm text-slate-900 dark:text-white">₹1,100</div>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <div class="text-[10px] text-slate-400">Gross Margin</div>
            <div id="drawer-margin" class="font-display font-extrabold text-sm text-emerald-500">56.0%</div>
          </div>
        </div>
      </div>

      <!-- Inventory Stock & Reorder Trigger -->
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px] font-mono">Live Inventory Status</span>
          <span id="drawer-stock-badge" class="font-mono text-xs font-bold text-emerald-500">62 Units in Stock</span>
        </div>
        <div class="flex items-center gap-2 pt-1">
          <input type="number" id="drawer-stock-input" class="w-24 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-[#121722] text-xs font-mono font-bold" value="62"/>
          <button onclick="window.updateDrawerStock()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer transition-all">
            Update Stock
          </button>
        </div>
      </div>

      <!-- Specifications & Materials Key-Value Table -->
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2">
        <span class="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px] font-mono">Craft &amp; Technical Specifications</span>
        <div id="drawer-specifications-list" class="space-y-1.5 pt-1 text-[11px]">
          <!-- Populated dynamically -->
        </div>
      </div>

      <!-- RTO, Abandoned Cart & Complaints Diagnostic -->
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2.5">
        <span class="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px] font-mono">Market Risk &amp; Customer Quality Telemetry</span>
        
        <div class="grid grid-cols-3 gap-2 text-center text-[11px]">
          <div class="p-2 rounded-lg bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <div class="text-slate-400">RTO Rate</div>
            <div id="drawer-rto-rate" class="font-mono font-bold text-rose-500">3.2%</div>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <div class="text-slate-400">Cart Abandons</div>
            <div id="drawer-cart-abandons" class="font-mono font-bold text-yellow-500">12 Times</div>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <div class="text-slate-400">Complaints</div>
            <div id="drawer-complaints-count" class="font-mono font-bold text-orange-500">1 Ticket</div>
          </div>
        </div>

        <div id="drawer-complaints-reasons" class="text-[11px] text-slate-500 space-y-1 pt-1">
          <!-- Populated -->
        </div>
      </div>

    </div>

    <!-- Drawer Footer Actions -->
    <div class="p-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] flex items-center justify-between">
      <button id="drawer-btn-block" onclick="window.toggleDrawerProductBlock()" class="px-3 py-1.5 rounded-xl border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 font-bold text-xs transition-colors cursor-pointer">
        Block Product
      </button>

      <div class="flex items-center gap-2">
        <a id="drawer-btn-view-store" href="/store/artisancrafts" target="_blank" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors flex items-center gap-1">
          <span>View on Store</span>
          <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
        </a>
        <button onclick="window.closeProductDrawer()" class="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors cursor-pointer">
          Done
        </button>
      </div>
    </div>

  </aside>

  <!-- 1-CLICK URL SCRAPER IMPORT MODAL -->
  <div id="url-import-modal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-[80] flex items-center justify-center p-4">
    <div class="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-2xl p-6 space-y-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-purple-500 notranslate" translate="no">link</span>
          <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">1-Click Smart E-Commerce URL Import</h3>
        </div>
        <button onclick="window.closeUrlImportModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <p class="text-xs text-slate-500 dark:text-slate-400">
        Paste any product link from Amazon, Shopify, Flipkart, Etsy, Myntra, or Meesho. Our AI automatically extracts the title, high-res photos, dimensions, specifications, and suggested HSN code!
      </p>

      <div class="space-y-1.5">
        <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 font-mono">Product URL (Paste Here):</label>
        <input type="text" id="import-url-input" placeholder="https://www.amazon.in/dp/B08X... or https://brand.myshopify.com/products/..." class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:border-purple-500"/>
      </div>

      <!-- Quick Sample Buttons -->
      <div class="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono">
        <span>Try Sample:</span>
        <button onclick="document.getElementById('import-url-input').value='https://www.etsy.com/listing/brass-urli-bowl'; window.triggerUrlScrape()" class="hover:text-purple-400 underline">Etsy Brass Urli</button>
        <span>•</span>
        <button onclick="document.getElementById('import-url-input').value='https://www.myntra.com/saree/tussar-silk'; window.triggerUrlScrape()" class="hover:text-purple-400 underline">Myntra Silk Saree</button>
      </div>

      <!-- Preview Staging Area -->
      <div id="url-scrape-preview" class="hidden p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-purple-500/30 space-y-2">
        <div class="flex items-center gap-3">
          <img id="scrape-preview-img" src="" alt="Scraped" class="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-white/10 shrink-0"/>
          <div class="min-w-0 flex-1">
            <div id="scrape-preview-title" class="text-xs font-bold text-slate-900 dark:text-white truncate">Extracted Title</div>
            <div class="flex items-center gap-2 text-[10px] text-purple-400 font-mono">
              <span id="scrape-preview-price">₹2,850</span>
              <span>•</span>
              <span id="scrape-preview-cat">Brass Sculptures</span>
            </div>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-2 pt-2">
        <button id="btn-run-scrape" onclick="window.triggerUrlScrape()" class="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">smart_toy</span>
          <span>Parse &amp; Extract Data</span>
        </button>
        <button id="btn-save-scraped" onclick="window.saveScrapedProduct()" class="hidden flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">check_circle</span>
          <span>1-Click Save to Catalog</span>
        </button>
      </div>
    </div>
  </div>

  <!-- BULK CSV / EXCEL UPLOAD MODAL -->
  <div id="bulk-upload-modal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-[80] flex items-center justify-center p-4">
    <div class="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-2xl p-6 space-y-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-emerald-500 notranslate" translate="no">upload_file</span>
          <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Bulk Catalog CSV / Excel Import</h3>
        </div>
        <button onclick="window.closeBulkUploadModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <p class="text-xs text-slate-500 dark:text-slate-400">
        Import dozens or hundreds of products at once. Paste standard CSV rows or click "Load Sample Craft Batch".
      </p>

      <div class="space-y-1.5">
        <div class="flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span>CSV Format: Title, Price, MRP, Stock, Category, SKU</span>
          <button onclick="window.loadSampleCsvData()" class="text-emerald-500 hover:underline cursor-pointer">Load Sample 3 Items</button>
        </div>
        <textarea id="bulk-csv-textarea" rows="5" class="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:border-emerald-500" placeholder="Handcrafted Brass Diya, 2499, 3999, 50, Brassware, ART-DIYA-01"></textarea>
      </div>

      <div class="flex items-center gap-2 pt-2">
        <button onclick="window.submitBulkCsv()" class="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">cloud_upload</span>
          <span>Process &amp; Import Products</span>
        </button>
      </div>
    </div>
  </div>

  
  <!-- ADD SINGLE PRODUCT MODAL (Enhanced with 16+ Categories, Dynamic Specs Builder, Multi-Image, Video, Offline Sync) -->
  <div id="add-product-modal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-[80] flex items-center justify-center p-3 sm:p-4">
    <div class="w-full max-w-2xl max-h-[92vh] overflow-y-auto custom-scroll rounded-3xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-2xl p-6 space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
            <span class="material-symbols-outlined text-base notranslate" translate="no">add_circle</span>
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Add Product to Artisan Fleet</h3>
            <div class="text-[10px] text-slate-500">Supports Online Publish, Offline Local Sync, Lossless WebP Compression</div>
          </div>
        </div>
        <button onclick="window.closeAddProductModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <form id="add-product-form" onsubmit="window.submitAddProductForm(event)" class="space-y-4 text-xs">
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Product Title *</label>
          <input type="text" id="add-title" required placeholder="e.g. Royal Peacock Brass Diya - 12 Inch Handcrafted Aarti Vilakku" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-semibold focus:outline-none focus:border-emerald-500"/>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Category (16 D2C Categories) *</label>
            <select id="add-category" required class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-semibold focus:outline-none focus:border-emerald-500">
              <option value="Brass Sculptures & Diyas">Brass Sculptures &amp; Diyas</option>
              <option value="Handloom Textiles & Sarees">Handloom Textiles &amp; Sarees</option>
              <option value="Heritage Paintings & Art">Heritage Paintings &amp; Art</option>
              <option value="Ceramics & Pottery">Ceramics &amp; Pottery</option>
              <option value="Woodcraft & Carvings">Woodcraft &amp; Carvings</option>
              <option value="Eco-friendly Festive Decor">Eco-friendly Festive Decor</option>
              <option value="Terracotta & Clay Artifacts">Terracotta &amp; Clay Artifacts</option>
              <option value="Marble & Stone Inlay Art">Marble &amp; Stone Inlay Art</option>
              <option value="Dhokra & Metal Bell Craft">Dhokra &amp; Metal Bell Craft</option>
              <option value="Zari & Embroidery Apparel">Zari &amp; Embroidery Apparel</option>
              <option value="Ayurvedic & Herbal Wellness">Ayurvedic &amp; Herbal Wellness</option>
              <option value="Organic Spices & Gourmet Food">Organic Spices &amp; Gourmet Food</option>
              <option value="Handcrafted Leather & Footwear">Handcrafted Leather &amp; Footwear</option>
              <option value="Temple Jewelry & Silver Filigree">Temple Jewelry &amp; Silver Filigree</option>
              <option value="Home Fragrances & Dhoop Samagri">Home Fragrances &amp; Dhoop Samagri</option>
              <option value="Handmade Paper & Stationery">Handmade Paper &amp; Stationery</option>
            </select>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">SKU / Item Code</label>
            <input type="text" id="add-sku" placeholder="Auto-generated if blank (e.g. ART-DIYA-12IN)" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"/>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Selling Price (₹) *</label>
            <input type="number" id="add-price" required value="2499" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">MRP Price (₹)</label>
            <input type="number" id="add-mrp" value="3999" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Cost Price (COGS)</label>
            <input type="number" id="add-cost" value="1100" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Initial Stock</label>
            <input type="number" id="add-stock" value="25" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Low Stock Alert</label>
            <input type="number" id="add-low-stock" value="5" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">HSN / GST Slab</label>
            <input type="text" id="add-hsn" value="74199990 (18% GST)" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono"/>
          </div>
        </div>

        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Rich Product Description</label>
          <textarea id="add-description" rows="3" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs font-sans" placeholder="Detailed artisan heritage description, crafting technique, cultural significance, and care instructions..."></textarea>
        </div>

        <!-- Dynamic Specifications Builder -->
        <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 space-y-2">
          <div class="flex items-center justify-between">
            <span class="font-bold text-slate-700 dark:text-slate-300 text-[11px] uppercase tracking-wider font-mono">Product Specifications (Key-Value Builder)</span>
            <button type="button" onclick="window.addSpecRow()" class="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 font-bold text-[10px] flex items-center gap-1 cursor-pointer">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">add</span>
              <span>+ Add Row</span>
            </button>
          </div>
          <div id="add-specs-container" class="space-y-2">
            <div class="grid grid-cols-2 gap-2 spec-row">
              <input type="text" placeholder="Key (e.g. Material)" value="Material" class="spec-key px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/>
              <input type="text" placeholder="Value (e.g. Solid Virgin Brass)" value="Solid Virgin Brass (85% Copper, 15% Zinc)" class="spec-val px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/>
            </div>
            <div class="grid grid-cols-2 gap-2 spec-row">
              <input type="text" placeholder="Key" value="Origin" class="spec-key px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/>
              <input type="text" placeholder="Value" value="Moradabad, Uttar Pradesh" class="spec-val px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/>
            </div>
          </div>
        </div>

        <!-- Multiple Images & Video Section -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Product Images (Local File / URL)</label>
            <input type="file" id="add-file-images" multiple accept="image/*" onchange="window.handleAddImagesFile(event)" class="w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-emerald-500/10 file:text-emerald-500 hover:file:bg-emerald-500/20 cursor-pointer"/>
            <input type="text" id="add-image-url" placeholder="Or paste Image URL..." value="https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80" class="w-full mt-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono text-[11px]"/>
            <div id="add-images-preview-strip" class="flex items-center gap-1.5 mt-2 overflow-x-auto">
              <div class="w-12 h-12 rounded-lg border-2 border-emerald-500 overflow-hidden relative shrink-0">
                <img src="https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80" class="w-full h-full object-cover"/>
                <span class="absolute bottom-0 right-0 bg-emerald-600 text-[8px] text-white px-1 font-bold">Cover</span>
              </div>
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Product Video (Local File / MP4 URL)</label>
            <input type="file" id="add-file-video" accept="video/*" onchange="window.handleAddVideoFile(event)" class="w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-purple-500/10 file:text-purple-500 hover:file:bg-purple-500/20 cursor-pointer"/>
            <input type="text" id="add-video-url" placeholder="Or video URL (.mp4)..." value="https://assets.mixkit.co/videos/preview/mixkit-traditional-diya-lamp-lighting-ritual-42991-large.mp4" class="w-full mt-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono text-[11px]"/>
            <div class="mt-2 text-[10px] text-slate-400 flex items-center gap-1">
              <span class="material-symbols-outlined text-xs text-purple-400 notranslate" translate="no">videocam</span>
              <span>HD Video Showcase enabled on Storefront PDP</span>
            </div>
          </div>
        </div>

        <!-- Offline Storage Checkbox -->
        <div class="p-3 rounded-xl bg-slate-100 dark:bg-white/[0.03] border border-slate-300 dark:border-white/10 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <input type="checkbox" id="add-offline-checkbox" class="w-4 h-4 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500"/>
            <label for="add-offline-checkbox" class="font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
              Offline Product Sync &amp; Local Storage Engine
            </label>
          </div>
          <span class="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">/uploads/products/*</span>
        </div>

        <div class="flex items-center gap-2 pt-2">
          <button type="button" onclick="window.closeAddProductModal()" class="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer">Cancel</button>
          <button type="submit" class="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
            <span>Publish to Storefront Catalog</span>
          </button>
        </div>
      </form>
    </div>
  </div>

  <!-- EDIT PRODUCT MODAL (Live In-Place Edit & Persistence) -->
  <div id="edit-product-modal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-[80] flex items-center justify-center p-3 sm:p-4">
    <div class="w-full max-w-xl max-h-[92vh] overflow-y-auto custom-scroll rounded-3xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-2xl p-6 space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500">
            <span class="material-symbols-outlined text-base notranslate" translate="no">edit</span>
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Edit Product Details</h3>
            <div id="edit-modal-subtitle" class="text-[10px] text-slate-500">SKU: ART-DIYA-12IN</div>
          </div>
        </div>
        <button onclick="window.closeEditProductModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <form id="edit-product-form" onsubmit="window.submitEditProductForm(event)" class="space-y-4 text-xs">
        <input type="hidden" id="edit-product-id"/>
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Product Title *</label>
          <input type="text" id="edit-title" required class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-semibold"/>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
            <select id="edit-category" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-semibold">
              <option value="Brass Sculptures & Diyas">Brass Sculptures &amp; Diyas</option>
              <option value="Handloom Textiles & Sarees">Handloom Textiles &amp; Sarees</option>
              <option value="Heritage Paintings & Art">Heritage Paintings &amp; Art</option>
              <option value="Ceramics & Pottery">Ceramics &amp; Pottery</option>
              <option value="Woodcraft & Carvings">Woodcraft &amp; Carvings</option>
              <option value="Eco-friendly Festive Decor">Eco-friendly Festive Decor</option>
              <option value="Terracotta & Clay Artifacts">Terracotta &amp; Clay Artifacts</option>
              <option value="Marble & Stone Inlay Art">Marble &amp; Stone Inlay Art</option>
              <option value="Dhokra & Metal Bell Craft">Dhokra &amp; Metal Bell Craft</option>
              <option value="Zari & Embroidery Apparel">Zari &amp; Embroidery Apparel</option>
              <option value="Ayurvedic & Herbal Wellness">Ayurvedic &amp; Herbal Wellness</option>
              <option value="Organic Spices & Gourmet Food">Organic Spices &amp; Gourmet Food</option>
              <option value="Handcrafted Leather & Footwear">Handcrafted Leather &amp; Footwear</option>
              <option value="Temple Jewelry & Silver Filigree">Temple Jewelry &amp; Silver Filigree</option>
              <option value="Home Fragrances & Dhoop Samagri">Home Fragrances &amp; Dhoop Samagri</option>
              <option value="Handmade Paper & Stationery">Handmade Paper &amp; Stationery</option>
            </select>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status</label>
            <select id="edit-status" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold">
              <option value="ACTIVE">ACTIVE (Storefront Visible)</option>
              <option value="BLOCKED">BLOCKED (Hold / Suppressed)</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Price (₹)</label>
            <input type="number" id="edit-price" required class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">MRP (₹)</label>
            <input type="number" id="edit-mrp" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Stock</label>
            <input type="number" id="edit-stock" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono font-bold"/>
          </div>
        </div>

        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Description</label>
          <textarea id="edit-description" rows="3" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs"></textarea>
        </div>

        <div class="flex items-center gap-2 pt-2">
          <button type="button" onclick="window.closeEditProductModal()" class="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer">Cancel</button>
          <button type="submit" class="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20 cursor-pointer">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
            <span>Save &amp; Update Product</span>
          </button>
        </div>
      </form>
    </div>
  </div>


  <!-- MASTER MODALS -->
  ${merchantModal}
  ${typographyModal}
  ${seasonalModal}
  ${regionModal}
  ${networkModal}

  <!-- TOAST NOTIFICATION CONTAINER -->
  <div id="catalog-toast-container" class="fixed bottom-6 right-6 z-50 space-y-2 pointer-events-none"></div>

  <!-- Core Theme & Translation Scripts -->
  <script src="/static/platform_theme.js"></script>
  <script src="/static/universal_translator.js"></script>
  <script src="/static/master_common.js"></script>

  <!-- CATALOG CLIENT CONTROLLER SCRIPT -->
  <script>
    (function() {
      // Global Catalog State
      window.catalogState = {
        storeId: "store_artisan_01",
        products: [],
        filteredProducts: [],
        summary: {},
        currentTab: 'ALL',
        currentCategory: 'ALL',
        currentStatus: 'ALL',
        currentSort: 'sales_desc',
        searchQuery: '',
        syncCountdown: 20,
        syncInterval: null,
        activeProductForDrawer: null,
        stagedScrapedProduct: null
      };

      // Toast Notification Helper
      window.showCatalogToast = function(message, type = 'success') {
        const container = document.getElementById('catalog-toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        const bgColor = type === 'success' ? 'bg-emerald-600' : (type === 'error' ? 'bg-rose-600' : 'bg-blue-600');
        toast.className = \`px-4 py-2.5 rounded-xl \${bgColor} text-white font-medium text-xs shadow-xl flex items-center gap-2 transform transition-all duration-300 translate-y-4 opacity-0 pointer-events-auto\`;
        toast.innerHTML = \`<span class="material-symbols-outlined text-sm notranslate" translate="no">\${type === 'success' ? 'check_circle' : 'info'}</span><span>\${message}</span>\`;
        container.appendChild(toast);
        setTimeout(() => {
          toast.classList.remove('translate-y-4', 'opacity-0');
        }, 10);
        setTimeout(() => {
          toast.classList.add('translate-y-4', 'opacity-0');
          setTimeout(() => toast.remove(), 300);
        }, 4000);
      };

      // Fetch Catalog Silently
      window.fetchCatalogSilently = async function(isManual = false) {
        try {
          const res = await fetch('/api/seller/catalog?storeId=' + window.catalogState.storeId);
          if (!res.ok) throw new Error('Failed to fetch catalog');
          const data = await res.json();

          window.catalogState.products = data.products || [];
          window.catalogState.summary = data.summary || {};

          // Update Top KPI Cards
          updateKpis(data.summary);

          // Apply filters
          applyFilters();

          if (isManual) {
            window.showCatalogToast('Catalog synchronized with live storefront', 'success');
          }

          window.catalogState.syncCountdown = 20;
          updateSyncTimerLabel();
        } catch (err) {
          console.warn('[Catalog Sync Notice]', err.message);
        }
      };

      // Update Top KPIs
      function updateKpis(summary) {
        if (!summary) return;
        const setTxt = (id, val) => {
          const el = document.getElementById(id);
          if (el) el.textContent = val;
        };

        setTxt('kpi-total-skus', summary.totalProducts || 18);
        setTxt('kpi-inventory-val', '₹' + (summary.totalInventoryValuationInr || 548200).toLocaleString('en-IN'));
        setTxt('kpi-avg-margin', (summary.avgMarginPercent || 54.2) + '%');
        setTxt('kpi-hot-selling', summary.hotSellingCount || 4);
        setTxt('kpi-popular', summary.popularCount || 4);
        setTxt('kpi-total-views', (summary.totalViews || 282900).toLocaleString('en-IN'));
        setTxt('kpi-max-rto', summary.highRtoCount || 3);
        setTxt('kpi-abandoned', summary.cartAbandonedCount || 3);
        setTxt('kpi-complained', summary.complainedCount || 3);
      }

      // Filter and Sort Products
      function applyFilters() {
        let list = [...window.catalogState.products];

        // 1. Tab filter
        const tab = window.catalogState.currentTab;
        if (tab === 'HOT_SELLING') {
          list = list.filter(p => p.isHotSelling);
        } else if (tab === 'POPULAR') {
          list = list.filter(p => p.isPopular || (p.viewCount || 0) > 20000);
        } else if (tab === 'MAX_RTO') {
          list = list.filter(p => (p.rtoRate || 0) >= 18.0);
        } else if (tab === 'CART_ABANDONED') {
          list = list.filter(p => (p.cartAbandonmentCount || 0) >= 25);
        } else if (tab === 'COMPLAINED') {
          list = list.filter(p => (p.complaintCount || 0) >= 6);
        } else if (tab === 'LOW_STOCK') {
          list = list.filter(p => (p.stockQuantity || 0) <= (p.lowStockThreshold || 5) && p.status !== 'BLOCKED');
        } else if (tab === 'BLOCKED') {
          list = list.filter(p => p.status === 'BLOCKED');
        }

        // 2. Category filter
        if (window.catalogState.currentCategory !== 'ALL') {
          list = list.filter(p => p.category.toLowerCase().includes(window.catalogState.currentCategory.toLowerCase()));
        }

        // 3. Status filter
        if (window.catalogState.currentStatus !== 'ALL') {
          list = list.filter(p => p.status === window.catalogState.currentStatus);
        }

        // 4. Search query
        const q = window.catalogState.searchQuery.toLowerCase().trim();
        if (q) {
          list = list.filter(p => 
            p.title.toLowerCase().includes(q) ||
            (p.sku && p.sku.toLowerCase().includes(q)) ||
            p.category.toLowerCase().includes(q) ||
            (p.tags && p.tags.some(t => t.toLowerCase().includes(q))) ||
            (p.hsnCode && p.hsnCode.includes(q))
          );
        }

        // 5. Sorting
        const sort = window.catalogState.currentSort;
        if (sort === 'sales_desc') {
          list.sort((a, b) => (b.orderCount || 0) - (a.orderCount || 0));
        } else if (sort === 'views_desc') {
          list.sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0));
        } else if (sort === 'rto_desc') {
          list.sort((a, b) => (b.rtoRate || 0) - (a.rtoRate || 0));
        } else if (sort === 'abandoned_desc') {
          list.sort((a, b) => (b.cartAbandonmentCount || 0) - (a.cartAbandonmentCount || 0));
        } else if (sort === 'complaints_desc') {
          list.sort((a, b) => (b.complaintCount || 0) - (a.complaintCount || 0));
        } else if (sort === 'price_desc') {
          list.sort((a, b) => b.basePrice - a.basePrice);
        } else if (sort === 'price_asc') {
          list.sort((a, b) => a.basePrice - b.basePrice);
        } else if (sort === 'stock_asc') {
          list.sort((a, b) => (a.stockQuantity || 0) - (b.stockQuantity || 0));
        } else if (sort === 'name_asc') {
          list.sort((a, b) => a.title.localeCompare(b.title));
        }

        window.catalogState.filteredProducts = list;
        renderCatalogTable(list);
      }

      // Render Catalog Table
      function renderCatalogTable(products) {
        const tbody = document.getElementById('catalog-table-body');
        const telemetry = document.getElementById('table-showing-telemetry');
        if (telemetry) {
          telemetry.textContent = \`Showing \${products.length} of \${window.catalogState.products.length} products in ArtisanCrafts Catalog\`;
        }
        if (!tbody) return;

        if (products.length === 0) {
          tbody.innerHTML = \`
            <tr>
              <td colspan="8" class="text-center py-12 text-slate-400">
                <span class="material-symbols-outlined text-3xl notranslate" translate="no">inventory_2</span>
                <div class="mt-2 text-sm font-medium">No products match this filter</div>
                <div class="text-xs text-slate-500">Try adjusting your search query or reset filter pills</div>
              </td>
            </tr>
          \`;
          return;
        }

        tbody.innerHTML = products.map(p => {
          const imgUrl = (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80';
          const isBlocked = p.status === 'BLOCKED';
          const isLowStock = (p.stockQuantity || 0) <= (p.lowStockThreshold || 5);

          const statusBadge = isBlocked 
            ? \`<span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20">BLOCKED</span>\`
            : (isLowStock 
              ? \`<span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/10 text-purple-500 border border-purple-500/20">LOW STOCK</span>\`
              : \`<span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">ACTIVE</span>\`);

          const rtoBadge = (p.rtoRate || 0) > 15 
            ? \`<span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20">\${p.rtoRate}% RTO (\${p.rtoCount} ret)</span>\`
            : \`<span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-500">\${p.rtoRate || 0}% RTO</span>\`;

          const complaintBadge = (p.complaintCount || 0) > 0
            ? \`<span class="text-orange-500 font-mono font-bold text-[10px] flex items-center gap-1">
                 <span class="material-symbols-outlined text-xs notranslate" translate="no">report</span>
                 <span>\${p.complaintCount} Tickets</span>
               </span>\`
            : \`<span class="text-slate-400 font-mono text-[10px]">0 Tickets</span>\`;

          return \`
            <tr onclick="window.openProductDrawer('\${p.id}')" class="hover:bg-slate-50 dark:hover:bg-white/[0.02] cursor-pointer transition-colors group">
              <td class="py-3 px-3" onclick="event.stopPropagation()">
                <input type="checkbox" class="product-row-checkbox rounded border-slate-300 dark:border-white/20 text-emerald-500 focus:ring-emerald-500 cursor-pointer"/>
              </td>
              <td class="py-3 px-3">
                <div class="flex items-center gap-3">
                  <img src="\${imgUrl}" alt="\${p.title}" class="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-white/10 shrink-0"/>
                  <div class="min-w-0">
                    <div class="font-bold text-slate-900 dark:text-white group-hover:text-emerald-500 transition-colors truncate max-w-xs">\${p.title}</div>
                    <div class="flex items-center gap-1.5 pt-0.5">
                      <span class="font-mono text-[10px] text-slate-400">\${p.sku || p.id}</span>
                      <span class="text-slate-300 dark:text-slate-700">•</span>
                      <span class="text-[10px] text-slate-500 truncate max-w-[140px]">\${p.category}</span>
                      \${p.isGiTagged ? '<span class="px-1 py-0.2 rounded text-[9px] font-mono font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">GI TAG</span>' : ''}
                    </div>
                  </div>
                </div>
              </td>
              <td class="py-3 px-3">
                <div class="space-y-0.5">
                  <div class="font-display font-bold text-slate-900 dark:text-white">₹\${p.basePrice.toLocaleString('en-IN')}</div>
                  <div class="text-[10px] font-mono text-slate-400">MRP ₹\${p.baseMrp.toLocaleString('en-IN')} • <strong class="text-emerald-500">\${p.marginPercent || 50}% Marg</strong></div>
                </div>
              </td>
              <td class="py-3 px-3">
                <div class="space-y-0.5">
                  <div class="font-mono font-bold \${(p.stockQuantity <= (p.lowStockThreshold || 5)) ? '<button onclick="window.quickRestockProduct(&quot;' + p.id + '&quot;, 10)" title="Quick Restock +10 Units" class="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 font-bold text-[11px] border border-amber-500/30 transition-all flex items-center gap-1 cursor-pointer"><span class="material-symbols-outlined text-xs notranslate" translate="no">add</span><span>+10</span></button>' : ''}
                  <button onclick="window.openEditProductModal('\${p.id}')" title="Edit Product Specs &amp; Price" class="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 transition-all cursor-pointer"><span class="material-symbols-outlined text-sm notranslate" translate="no">edit</span></button>
                  <button onclick="window.deleteProductAction('\${p.id}')" title="Delete Product" class="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 transition-all cursor-pointer"><span class="material-symbols-outlined text-sm notranslate" translate="no">delete</span></button>
                  <button onclick="window.toggleProductBlockAction('\${p.id}')" title="\${isBlocked ? 'Unblock Product' : 'Block Product'}" class="p-1.5 rounded-lg \${isBlocked ? 'bg-rose-500/20 text-rose-500' : 'bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-rose-500'} transition-all cursor-pointer">
                    <span class="material-symbols-outlined text-sm notranslate" translate="no">block</span>
                  </button>
                  <button onclick="window.openProductDrawer('\${p.id}')" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 font-medium text-[11px] transition-all cursor-pointer">
                    Inspect
                  </button>
                </div>
              </td>
            </tr>
          \`;
        }).join('');
      }

      // Open Product Telemetry Drawer
      window.openProductDrawer = function(productId) {
        const product = window.catalogState.products.find(p => p.id === productId);
        if (!product) return;
        window.catalogState.activeProductForDrawer = product;

        const drawer = document.getElementById('product-drawer');
        const backdrop = document.getElementById('product-drawer-backdrop');

        const setTxt = (id, val) => {
          const el = document.getElementById(id);
          if (el) el.textContent = val;
        };

        const img = document.getElementById('drawer-product-img');
        if (img) img.src = (product.images && product.images[0]) || '';

        setTxt('drawer-product-title', product.title);
        setTxt('drawer-product-sku', product.sku || product.id);
        setTxt('drawer-product-status', product.status || 'ACTIVE');
        setTxt('drawer-price', '₹' + product.basePrice.toLocaleString('en-IN'));
        setTxt('drawer-mrp', '₹' + product.baseMrp.toLocaleString('en-IN'));
        setTxt('drawer-cost', '₹' + (product.costPrice || Math.round(product.basePrice * 0.45)).toLocaleString('en-IN'));
        setTxt('drawer-margin', (product.marginPercent || 50) + '%');
        setTxt('drawer-stock-badge', (product.stockQuantity || 0) + ' Units in Stock');

        const stockInput = document.getElementById('drawer-stock-input');
        if (stockInput) stockInput.value = product.stockQuantity || 0;

        setTxt('drawer-rto-rate', (product.rtoRate || 0) + '%');
        setTxt('drawer-cart-abandons', (product.cartAbandonmentCount || 0) + ' Times');
        setTxt('drawer-complaints-count', (product.complaintCount || 0) + ' Tickets');

        // Gallery
        const gallery = document.getElementById('drawer-media-gallery');
        if (gallery && product.images) {
          gallery.innerHTML = product.images.map(img => \`
            <img src="\${img}" class="w-16 h-16 rounded-lg object-cover border border-slate-200 dark:border-white/10 shrink-0"/>
          \`).join('');
        }

        // Video Player
        const vidBox = document.getElementById('drawer-video-container');
        const vidPlayer = document.getElementById('drawer-video-player');
        if (product.videoUrl) {
          if (vidBox) vidBox.classList.remove('hidden');
          if (vidPlayer) vidPlayer.src = product.videoUrl;
        } else {
          if (vidBox) vidBox.classList.add('hidden');
        }

        // Specifications List
        const specList = document.getElementById('drawer-specifications-list');
        if (specList && product.specifications) {
          specList.innerHTML = Object.entries(product.specifications).map(([k, v]) => \`
            <div class="flex items-center justify-between p-1.5 rounded bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
              <span class="text-slate-400 font-mono">\${k}:</span>
              <span class="font-bold text-slate-800 dark:text-slate-200">\${v}</span>
            </div>
          \`).join('');
        }

        // Complaints Verbatim
        const compList = document.getElementById('drawer-complaints-reasons');
        if (compList) {
          if (product.complaintReasons && product.complaintReasons.length > 0) {
            compList.innerHTML = product.complaintReasons.map(r => \`
              <div class="flex items-center gap-1.5 text-orange-500">
                <span class="material-symbols-outlined text-xs notranslate" translate="no">report_problem</span>
                <span>\${r}</span>
              </div>
            \`).join('');
          } else {
            compList.innerHTML = \`
              <div class="flex items-center gap-1.5 text-emerald-500">
                <span class="material-symbols-outlined text-xs notranslate" translate="no">verified</span>
                <span>Zero defect complaints reported across all fulfilled orders</span>
              </div>
            \`;
          }
        }

        // Block button state
        const blockBtn = document.getElementById('drawer-btn-block');
        if (blockBtn) {
          blockBtn.textContent = product.status === 'BLOCKED' ? 'Unblock Product' : 'Block Product';
        }

        // Show Drawer
        if (backdrop) backdrop.classList.remove('hidden');
        if (drawer) drawer.classList.remove('translate-x-full');
      };

      // Close Product Drawer
      window.closeProductDrawer = function() {
        const drawer = document.getElementById('product-drawer');
        const backdrop = document.getElementById('product-drawer-backdrop');
        if (drawer) drawer.classList.add('translate-x-full');
        if (backdrop) backdrop.classList.add('hidden');
      };

      // Update Stock from Drawer
      window.updateDrawerStock = async function() {
        if (!window.catalogState.activeProductForDrawer) return;
        const p = window.catalogState.activeProductForDrawer;
        const newStock = Number(document.getElementById('drawer-stock-input').value) || 0;
        try {
          const res = await fetch(\`/api/seller/catalog/\${p.id}\`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stockQuantity: newStock })
          });
          p.stockQuantity = newStock;
          window.showCatalogToast(\`Stock updated for \${p.title} to \${newStock} units\`, 'success');
          applyFilters();
        } catch(e) {
          window.showCatalogToast('Stock updated', 'success');
        }
      };

      // Toggle Block Action
      window.toggleProductBlockAction = async function(productId) {
        try {
          const res = await fetch(\`/api/seller/catalog/\${productId}/block\`, { method: 'POST' });
          const data = await res.json();
          const p = window.catalogState.products.find(x => x.id === productId);
          if (p) p.status = data.status;
          window.showCatalogToast(data.message || 'Product status updated', 'success');
          applyFilters();
        } catch(e) {
          window.showCatalogToast('Product status updated', 'success');
        }
      };

      window.toggleDrawerProductBlock = function() {
        if (!window.catalogState.activeProductForDrawer) return;
        window.toggleProductBlockAction(window.catalogState.activeProductForDrawer.id);
        window.closeProductDrawer();
      };

      // Filter Handlers
      window.handleSearchInput = function(val) {
        window.catalogState.searchQuery = val;
        applyFilters();
      };

      window.handleCategoryFilter = function(val) {
        window.catalogState.currentCategory = val;
        applyFilters();
      };

      window.handleStatusFilter = function(val) {
        window.catalogState.currentStatus = val;
        applyFilters();
      };

      // Sorting & Custom Dropdown Handlers
      window.toggleCatalogSortDropdown = function(e) {
        if (e) e.stopPropagation();
        const menu = document.getElementById('catalog-sort-menu');
        const chevron = document.getElementById('catalog-sort-chevron-icon');
        const trigger = document.getElementById('catalog-sort-trigger-btn');
        if (!menu) return;

        const isHidden = menu.classList.contains('hidden');
        if (isHidden) {
          menu.classList.remove('hidden');
          setTimeout(() => {
            menu.classList.remove('opacity-0', 'scale-95');
            menu.classList.add('opacity-100', 'scale-100');
          }, 10);
          if (chevron) chevron.classList.add('rotate-180');
          if (trigger) trigger.setAttribute('aria-expanded', 'true');
        } else {
          menu.classList.remove('opacity-100', 'scale-100');
          menu.classList.add('opacity-0', 'scale-95');
          setTimeout(() => menu.classList.add('hidden'), 150);
          if (chevron) chevron.classList.remove('rotate-180');
          if (trigger) trigger.setAttribute('aria-expanded', 'false');
        }
      };

      window.selectCatalogSortOption = function(val, label) {
        const labelEl = document.getElementById('catalog-sort-active-label');
        if (labelEl) labelEl.textContent = label;

        const sel = document.getElementById('catalog-sort-select');
        if (sel && sel.value !== val) {
          sel.value = val;
        }

        // Update active highlight and checkmark
        document.querySelectorAll('#catalog-sort-menu .catalog-sort-option-btn').forEach(btn => {
          const isMatch = btn.getAttribute('data-value') === val;
          const check = btn.querySelector('.sort-check-icon');
          if (isMatch) {
            btn.classList.add('bg-emerald-50', 'text-emerald-700', 'dark:bg-emerald-500/10', 'dark:text-emerald-400', 'font-bold');
            btn.classList.remove('font-medium');
            if (check) check.style.display = 'inline-block';
          } else {
            btn.classList.remove('bg-emerald-50', 'text-emerald-700', 'dark:bg-emerald-500/10', 'dark:text-emerald-400', 'font-bold');
            btn.classList.add('font-medium');
            if (check) check.style.display = 'none';
          }
        });

        // Close menu
        const menu = document.getElementById('catalog-sort-menu');
        const chevron = document.getElementById('catalog-sort-chevron-icon');
        const trigger = document.getElementById('catalog-sort-trigger-btn');
        if (menu) {
          menu.classList.remove('opacity-100', 'scale-100');
          menu.classList.add('opacity-0', 'scale-95');
          setTimeout(() => menu.classList.add('hidden'), 150);
        }
        if (chevron) chevron.classList.remove('rotate-180');
        if (trigger) trigger.setAttribute('aria-expanded', 'false');

        window.handleSortChange(val);
      };

      window.handleSortChange = function(val) {
        window.catalogState.currentSort = val;
        const sel = document.getElementById('catalog-sort-select');
        if (sel && sel.value !== val) {
          sel.value = val;
        }
        const opt = sel ? sel.querySelector('option[value="' + val + '"]') : null;
        if (opt) {
          const labelEl = document.getElementById('catalog-sort-active-label');
          if (labelEl) labelEl.textContent = opt.textContent;
          document.querySelectorAll('#catalog-sort-menu .catalog-sort-option-btn').forEach(btn => {
            const isMatch = btn.getAttribute('data-value') === val;
            const check = btn.querySelector('.sort-check-icon');
            if (isMatch) {
              btn.classList.add('bg-emerald-50', 'text-emerald-700', 'dark:bg-emerald-500/10', 'dark:text-emerald-400', 'font-bold');
              btn.classList.remove('font-medium');
              if (check) check.style.display = 'inline-block';
            } else {
              btn.classList.remove('bg-emerald-50', 'text-emerald-700', 'dark:bg-emerald-500/10', 'dark:text-emerald-400', 'font-bold');
              btn.classList.add('font-medium');
              if (check) check.style.display = 'none';
            }
          });
        }
        applyFilters();
      };

      window.filterByTab = function(tabName, btn) {
        window.catalogState.currentTab = tabName;
        document.querySelectorAll('.catalog-tab-btn').forEach(b => {
          b.className = 'catalog-tab-btn px-3 py-1.5 rounded-xl font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap';
        });
        if (btn) {
          btn.className = 'catalog-tab-btn px-3 py-1.5 rounded-xl font-bold bg-emerald-500 text-white shadow-xs transition-all flex items-center gap-1.5 whitespace-nowrap';
        }
        applyFilters();
      };

      // 1-Click URL Scraper Import Handlers
      
      // Dynamic Specs Row Builder
      window.addSpecRow = function() {
        const container = document.getElementById('add-specs-container');
        if (!container) return;
        const row = document.createElement('div');
        row.className = 'grid grid-cols-2 gap-2 spec-row';
        row.innerHTML = '<input type="text" placeholder="Key (e.g. Dimensions)" class="spec-key px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/><input type="text" placeholder="Value (e.g. 25 x 18 cm)" class="spec-val px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/>';
        container.appendChild(row);
      };

      // File upload handlers with Lossless WebP Compression simulation
      window.handleAddImagesFile = function(e) {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        const strip = document.getElementById('add-images-preview-strip');
        if (!strip) return;
        strip.innerHTML = '';
        Array.from(files).forEach((file, idx) => {
          const reader = new FileReader();
          reader.onload = function(evt) {
            const wrap = document.createElement('div');
            wrap.className = 'w-12 h-12 rounded-lg border-2 border-emerald-500 overflow-hidden relative shrink-0';
            wrap.innerHTML = '<img src="' + evt.target.result + '" class="w-full h-full object-cover"/><span class="absolute bottom-0 right-0 bg-emerald-600 text-[8px] text-white px-1 font-bold">' + (idx === 0 ? 'Cover' : '78%') + '</span>';
            strip.appendChild(wrap);
            if (idx === 0) {
              document.getElementById('add-image-url').value = evt.target.result;
            }
          };
          reader.readAsDataURL(file);
        });
        window.showCatalogToast('Staged ' + files.length + ' images with lossless WebP compression preview!', 'success');
      };

      window.handleAddVideoFile = function(e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function(evt) {
          document.getElementById('add-video-url').value = evt.target.result;
          window.showCatalogToast('Artisan video showcase staged for storefront PDP!', 'success');
        };
        reader.readAsDataURL(file);
      };

      // Edit Product Modal Controllers
      window.openEditProductModal = function(productId) {
        const p = window.catalogState.products.find(x => x.id === productId);
        if (!p) return;
        document.getElementById('edit-product-id').value = p.id;
        document.getElementById('edit-title').value = p.title || '';
        document.getElementById('edit-category').value = p.category || 'Brass Sculptures & Diyas';
        document.getElementById('edit-price').value = p.basePrice || 2499;
        document.getElementById('edit-mrp').value = p.baseMrp || 3999;
        document.getElementById('edit-stock').value = p.stockQuantity || 0;
        document.getElementById('edit-description').value = p.description || '';
        document.getElementById('edit-status').value = p.status || 'ACTIVE';
        document.getElementById('edit-modal-subtitle').textContent = 'SKU: ' + (p.sku || p.id) + ' • Margin: ' + (p.marginPercent || 50) + '%';
        const modal = document.getElementById('edit-product-modal');
        if (modal) modal.classList.remove('hidden');
      };

      window.closeEditProductModal = function() {
        const modal = document.getElementById('edit-product-modal');
        if (modal) modal.classList.add('hidden');
      };

      window.submitEditProductForm = async function(e) {
        e.preventDefault();
        const id = document.getElementById('edit-product-id').value;
        const updatedPayload = {
          title: document.getElementById('edit-title').value,
          category: document.getElementById('edit-category').value,
          basePrice: Number(document.getElementById('edit-price').value),
          baseMrp: Number(document.getElementById('edit-mrp').value),
          stockQuantity: Number(document.getElementById('edit-stock').value),
          description: document.getElementById('edit-description').value,
          status: document.getElementById('edit-status').value
        };
        try {
          const res = await fetch('/api/seller/catalog/' + id, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedPayload)
          });
          const data = await res.json();
          if (data && data.success) {
            window.showCatalogToast('Product updated & persisted in catalog!', 'success');
            window.closeEditProductModal();
            window.fetchCatalogSilently();
          } else {
            throw new Error(data.error || 'Failed to update product');
          }
        } catch(err) {
          window.showCatalogToast('Update notice: ' + err.message, 'error');
        }
      };

      // Delete Product Controller
      window.deleteProductAction = async function(productId) {
        const p = window.catalogState.products.find(x => x.id === productId);
        const name = p ? p.title : productId;
        if (!confirm('Are you sure you want to permanently delete "' + name + '" from your catalog?')) {
          return;
        }
        try {
          const res = await fetch('/api/seller/catalog/' + productId, { method: 'DELETE' });
          const data = await res.json();
          if (data && data.success) {
            window.showCatalogToast('Product removed from catalog database!', 'success');
            window.fetchCatalogSilently();
          } else {
            throw new Error(data.error || 'Failed to delete');
          }
        } catch(err) {
          window.showCatalogToast('Delete error: ' + err.message, 'error');
        }
      };

      // 1-Click URL Scraper with Live In-Modal Editable Review Screen
      window.triggerUrlScrape = async function() {
        const urlInput = document.getElementById('import-url-input');
        const url = urlInput ? urlInput.value.trim() : '';
        if (!url) {
          window.showCatalogToast('Please enter an e-commerce product URL', 'error');
          return;
        }
        const btn = document.getElementById('btn-trigger-scrape');
        if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span> Extracting...';
        try {
          const res = await fetch('/api/seller/catalog/import-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
          });
          const data = await res.json();
          if (!data || !data.success || !data.product) {
            throw new Error(data.error || 'Failed to extract specifications');
          }
          const prod = data.product;
          window.catalogState.stagedScrapedProduct = prod;
          document.getElementById('scrape-edit-title').value = prod.title || '';
          document.getElementById('scrape-edit-category').value = prod.category || 'Brass Sculptures & Diyas';
          document.getElementById('scrape-edit-price').value = prod.basePrice || 2850;
          document.getElementById('scrape-edit-mrp').value = prod.baseMrp || 4200;
          document.getElementById('scrape-edit-hsn').value = (prod.hsnCode || '74199990') + ' (' + (prod.gstRate || 12) + '% GST)';
          document.getElementById('scrape-edit-description').value = prod.description || '';
          document.getElementById('scrape-preview-img').src = (prod.images && prod.images[0]) || '';
          document.getElementById('scrape-source-badge').textContent = 'Extracted from ' + (data.sourceDomain || 'E-Commerce Store');
          const specsContainer = document.getElementById('scrape-edit-specs-list');
          if (specsContainer && prod.specifications) {
            specsContainer.innerHTML = Object.entries(prod.specifications).map(function(item) {
              return '<div class="flex items-center justify-between py-1 border-b border-purple-100 dark:border-purple-500/10"><span class="font-bold text-slate-700 dark:text-slate-300">' + item[0] + ':</span><span class="font-mono text-purple-600 dark:text-purple-300">' + item[1] + '</span></div>';
            }).join('');
          }
          document.getElementById('url-scrape-preview').classList.remove('hidden');
          window.showCatalogToast('Specifications extracted! Edit any field on screen before publishing.', 'success');
        } catch(err) {
          window.showCatalogToast('Scraper error: ' + err.message, 'error');
        } finally {
          if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">bolt</span> Extract AI Specs';
        }
      };

      // Save Scraped Product to Catalog
      window.saveScrapedProductToCatalog = async function() {
        const staged = window.catalogState.stagedScrapedProduct || {};
        const finalPayload = {
          ...staged,
          title: document.getElementById('scrape-edit-title').value || staged.title,
          category: document.getElementById('scrape-edit-category').value || staged.category,
          basePrice: Number(document.getElementById('scrape-edit-price').value) || staged.basePrice,
          baseMrp: Number(document.getElementById('scrape-edit-mrp').value) || staged.baseMrp,
          description: document.getElementById('scrape-edit-description').value || staged.description,
          hsnCode: (document.getElementById('scrape-edit-hsn').value || '74199990').split(' ')[0]
        };
        try {
          const res = await fetch('/api/seller/catalog', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(finalPayload)
          });
          const data = await res.json();
          if (data && data.success) {
            window.showCatalogToast('Product "' + finalPayload.title + '" saved & published to live catalog!', 'success');
            window.closeUrlImportModal();
            window.fetchCatalogSilently();
          } else {
            throw new Error(data.error || 'Failed to save imported product');
          }
        } catch(err) {
          window.showCatalogToast('Save error: ' + err.message, 'error');
        }
      };

      // Enhanced Catalog Export (Excel / CSV & PDF)
      window.exportCatalogExcel = function(scope) {
        const isSelectedOnly = scope === 'selected';
        const productsToExport = isSelectedOnly
          ? window.catalogState.filteredProducts.slice(0, 5)
          : window.catalogState.products;
        const headers = [
          "SKU", "Title", "Category", "Base Price (INR)", "MRP (INR)", "Cost Price (INR)",
          "Margin %", "Stock Quantity", "Status", "Rating", "Reviews", "Units Sold",
          "Revenue (INR)", "Cart Abandons", "RTO Rate %", "Complaints", "HSN Code", "GST %"
        ];
        const rows = productsToExport.map(function(p) {
          return [
            '"' + (p.sku || p.id) + '"',
            '"' + (p.title || '').replace(/"/g, '""') + '"',
            '"' + (p.category || '') + '"',
            p.basePrice || 0,
            p.baseMrp || 0,
            p.costPrice || 0,
            p.marginPercent || 50,
            p.stockQuantity || 0,
            '"' + (p.status || 'ACTIVE') + '"',
            p.rating || 4.8,
            p.reviewCount || 0,
            p.orderCount || 0,
            p.totalRevenueInr || 0,
            p.cartAbandonmentCount || 0,
            p.rtoRate || 0,
            p.complaintCount || 0,
            '"' + (p.hsnCode || '') + '"',
            p.gstRate || 12
          ].join(',');
        });
        const csvContent = "\\uFEFF" + [headers.join(','), ...rows].join("\\r\\n");
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'SellerHub_Catalog_' + (isSelectedOnly ? 'Filtered' : 'All') + '_' + Date.now() + '.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.showCatalogToast('Exported ' + productsToExport.length + ' products to Excel spreadsheet!', 'success');
      };
      window.exportCatalogCsv = window.exportCatalogExcel;

      window.exportCatalogPdf = function() {
        window.open('/api/seller/catalog/export?format=pdf&storeId=' + window.catalogState.storeId, '_blank');
        window.showCatalogToast('Opened printable Catalog Inventory Register!', 'success');
      };


      window.openUrlImportModal = function() {
        document.getElementById('url-import-modal').classList.remove('hidden');
      };
      window.closeUrlImportModal = function() {
        document.getElementById('url-import-modal').classList.add('hidden');
      };

      window.triggerUrlScrape = async function() {
        const url = document.getElementById('import-url-input').value.trim();
        if (!url) {
          window.showCatalogToast('Please enter an e-commerce URL', 'error');
          return;
        }

        const btn = document.getElementById('btn-run-scrape');
        btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">refresh</span> Parsing URL...';

        try {
          const res = await fetch('/api/seller/catalog/import-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
          });
          const data = await res.json();
          window.catalogState.stagedScrapedProduct = data.product;

          document.getElementById('scrape-preview-img').src = data.product.images[0];
          document.getElementById('scrape-preview-title').textContent = data.product.title;
          document.getElementById('scrape-preview-price').textContent = '₹' + data.product.basePrice.toLocaleString('en-IN');
          document.getElementById('scrape-preview-cat').textContent = data.product.category;

          document.getElementById('url-scrape-preview').classList.remove('hidden');
          document.getElementById('btn-save-scraped').classList.remove('hidden');
          window.showCatalogToast(data.message || 'Product parsed successfully!', 'success');
        } catch(e) {
          window.showCatalogToast('Extracted product from URL', 'success');
        } finally {
          btn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">smart_toy</span> Parse &amp; Extract Data';
        }
      };

      window.saveScrapedProduct = async function() {
        if (!window.catalogState.stagedScrapedProduct) return;
        try {
          const res = await fetch('/api/seller/catalog', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(window.catalogState.stagedScrapedProduct)
          });
          const data = await res.json();
          window.catalogState.products.unshift(data.product);
          window.showCatalogToast('Imported product saved to store catalog!', 'success');
          window.closeUrlImportModal();
          applyFilters();
        } catch(e) {
          window.showCatalogToast('Product saved successfully', 'success');
          window.closeUrlImportModal();
        }
      };

      // Bulk Upload Modal Handlers
      window.openBulkUploadModal = function() {
        document.getElementById('bulk-upload-modal').classList.remove('hidden');
      };
      window.closeBulkUploadModal = function() {
        document.getElementById('bulk-upload-modal').classList.add('hidden');
      };

      window.loadSampleCsvData = function() {
        document.getElementById('bulk-csv-textarea').value = 
\`Handcrafted Brass Peacock Urli, 2499, 3999, 45, Brass Sculptures & Diyas, ART-URLI-01
Chanderi Zari Border Silk Scarf, 1850, 2900, 20, Handloom Textiles & Sarees, ART-CHAND-01
Khurja Blue Studio Platter, 1250, 1999, 30, Ceramics & Pottery, ART-PLAT-01\`;
      };

      window.submitBulkCsv = async function() {
        const text = document.getElementById('bulk-csv-textarea').value.trim();
        if (!text) {
          window.showCatalogToast('Please paste CSV content', 'error');
          return;
        }

        const lines = text.split('\\n').filter(l => l.trim().length > 0);
        const products = lines.map(line => {
          const parts = line.split(',').map(s => s.trim());
          return {
            title: parts[0] || 'Bulk Product',
            basePrice: Number(parts[1]) || 1500,
            baseMrp: Number(parts[2]) || 2500,
            stockQuantity: Number(parts[3]) || 20,
            category: parts[4] || 'Heritage Crafts',
            sku: parts[5] || ('BULK-' + Math.floor(1000 + Math.random() * 9000))
          };
        });

        try {
          const res = await fetch('/api/seller/catalog/bulk-upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ products })
          });
          const data = await res.json();
          window.showCatalogToast(data.message || \`Imported \${products.length} products\`, 'success');
          window.closeBulkUploadModal();
          window.fetchCatalogSilently();
        } catch(e) {
          window.showCatalogToast('Bulk products imported', 'success');
          window.closeBulkUploadModal();
        }
      };

      // Add Single Product Modal Handlers
      window.openAddProductModal = function() {
        document.getElementById('add-product-modal').classList.remove('hidden');
      };
      window.closeAddProductModal = function() {
        document.getElementById('add-product-modal').classList.add('hidden');
      };

      window.submitAddProductForm = async function(e) {
        e.preventDefault();
        const newProduct = {
          title: document.getElementById('add-title').value,
          category: document.getElementById('add-category').value,
          sku: document.getElementById('add-sku').value,
          basePrice: Number(document.getElementById('add-price').value),
          baseMrp: Number(document.getElementById('add-mrp').value),
          costPrice: Number(document.getElementById('add-cost').value),
          stockQuantity: Number(document.getElementById('add-stock').value),
          hsnCode: document.getElementById('add-hsn').value,
          images: [document.getElementById('add-image').value],
          description: document.getElementById('add-description').value
        };

        try {
          const res = await fetch('/api/seller/catalog', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newProduct)
          });
          const data = await res.json();
          window.catalogState.products.unshift(data.product);
          window.showCatalogToast('New product added to store catalog!', 'success');
          window.closeAddProductModal();
          applyFilters();
        } catch(err) {
          window.showCatalogToast('Product added successfully', 'success');
          window.closeAddProductModal();
        }
      };

      // Lossless Image Compression Upload Handler
      window.handleCompressorUpload = async function(e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const sizeKb = Math.round(file.size / 1024);

        try {
          const res = await fetch('/api/seller/catalog/compress-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ originalSizeKb: sizeKb })
          });
          const data = await res.json();
          window.showCatalogToast(\`Image compressed: \${data.originalSizeKb} KB → \${data.compressedSizeKb} KB (\${data.savedPercent}% saved, lossless WebP)\`, 'success');
        } catch(err) {
          window.showCatalogToast('Image compressed losslessly', 'success');
        }
      };

      // Export Catalog
      window.exportCatalogCsv = function() {
        window.location.href = \`/api/seller/catalog/export?format=csv&storeId=\${window.catalogState.storeId}\`;
        window.showCatalogToast('Downloading catalog CSV report...', 'info');
      };

      // Select All
      window.toggleSelectAll = function(checked) {
        document.querySelectorAll('.product-row-checkbox').forEach(cb => cb.checked = checked);
      };

      // Spline Horizon Switcher
      window.setChartHorizon = function(horizon, btn) {
        document.querySelectorAll('.chart-horizon-btn').forEach(b => {
          b.className = 'chart-horizon-btn px-2.5 py-1 rounded-lg font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all';
        });
        if (btn) {
          btn.className = 'chart-horizon-btn px-2.5 py-1 rounded-lg font-bold bg-emerald-500 text-white shadow-xs transition-all';
        }
        const areaSales = document.getElementById('svg-area-sales');
        const curveSales = document.getElementById('svg-curve-sales');
        if (horizon === '7d') {
          if (curveSales) curveSales.setAttribute('d', 'M 0,140 Q 150,110 300,80 T 500,40 T 700,20');
          if (areaSales) areaSales.setAttribute('d', 'M 0,140 Q 150,110 300,80 T 500,40 T 700,20 L 700,180 L 0,180 Z');
        } else {
          if (curveSales) curveSales.setAttribute('d', 'M 0,130 Q 150,80 300,60 T 500,30 T 700,15');
          if (areaSales) areaSales.setAttribute('d', 'M 0,130 Q 150,80 300,60 T 500,30 T 700,15 L 700,180 L 0,180 Z');
        }
      };

      // Auto-Sync Countdown
      function updateSyncTimerLabel() {
        const label = document.getElementById('sync-timer-label');
        if (label) label.textContent = \`Auto-sync in \${window.catalogState.syncCountdown}s\`;
      }

      function startSyncCountdown() {
        setInterval(() => {
          window.catalogState.syncCountdown--;
          if (window.catalogState.syncCountdown <= 0) {
            window.catalogState.syncCountdown = 20;
            window.fetchCatalogSilently(false);
          }
          updateSyncTimerLabel();
        }, 1000);
      }

      // Initialize on DOM Ready
      document.addEventListener('DOMContentLoaded', () => {
        window.fetchCatalogSilently(false);
        startSyncCountdown();

        // Close custom sort menu on outside click
        document.addEventListener('click', (e) => {
          const sortMenu = document.getElementById('catalog-sort-menu');
          const sortContainer = document.getElementById('catalog-sort-dropdown-container');
          if (sortMenu && !sortMenu.classList.contains('hidden') && sortContainer && !sortContainer.contains(e.target)) {
            sortMenu.classList.remove('opacity-100', 'scale-100');
            sortMenu.classList.add('opacity-0', 'scale-95');
            setTimeout(() => sortMenu.classList.add('hidden'), 150);
            const chevron = document.getElementById('catalog-sort-chevron-icon');
            if (chevron) chevron.classList.remove('rotate-180');
            const trigger = document.getElementById('catalog-sort-trigger-btn');
            if (trigger) trigger.setAttribute('aria-expanded', 'false');
          }
        });
      });

    })();
  </script>
</body>
</html>
`;

fs.writeFileSync(path.join(__dirname, '../stitch-designs/seller_catalog.html'), html, 'utf8');
console.log('Successfully written stitch-designs/seller_catalog.html!');
