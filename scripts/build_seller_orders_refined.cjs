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

console.log('Building polished seller_orders.html...');

const html = `<!DOCTYPE html>
<html class="dark" lang="en">
<head>
  <meta charset="utf-8"/>
  <meta content="width=device-width, initial-scale=1.0" name="viewport"/>
  <title>Orders &amp; Omnichannel Logistics Hub - SellerHub</title>
  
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
          }
        }
      }
    };
  </script>

  <style>
    /* Ultra-Sleek Minimal Pro Scrollbars */
    *::-webkit-scrollbar { width: 4px; height: 4px; }
    *::-webkit-scrollbar-track { background: transparent; }
    *::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.25); border-radius: 9999px; }
    *::-webkit-scrollbar-thumb:hover { background: rgba(148, 163, 184, 0.45); }
    .custom-scroll::-webkit-scrollbar { width: 4px; height: 4px; }
    .custom-scroll::-webkit-scrollbar-track { background: transparent; }
    .custom-scroll::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.25); border-radius: 9999px; }

    :root {
      --font-display: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      --font-body: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      --font-mono: 'JetBrains Mono', monospace;
      --font-scale: 15.5px;
      --letter-spacing: -0.012em;
    }
    html {
      font-size: var(--font-scale);
    }
    html, body {
      font-family: var(--font-body) !important;
      letter-spacing: var(--letter-spacing);
    }

    /* Universal Font Family Rules Across ALL Cards, Panels, Modals, Popups, and Views */
    html[data-font-family="plus-jakarta"],
    html[data-font-family="plus-jakarta"] body,
    html[data-font-family="plus-jakarta"] *:not(.material-symbols-outlined):not([class*="material-symbols"]):not([class*="notranslate"]):not(i) {
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      --font-body: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      --font-display: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
    }

    html[data-font-family="space-grotesk"],
    html[data-font-family="space-grotesk"] body,
    html[data-font-family="space-grotesk"] *:not(.material-symbols-outlined):not([class*="material-symbols"]):not([class*="notranslate"]):not(i) {
      font-family: 'Space Grotesk', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      --font-body: 'Space Grotesk', system-ui, -apple-system, sans-serif;
      --font-display: 'Space Grotesk', system-ui, -apple-system, sans-serif;
    }

    html[data-font-family="jetbrains-mono"],
    html[data-font-family="jetbrains-mono"] body,
    html[data-font-family="jetbrains-mono"] *:not(.material-symbols-outlined):not([class*="material-symbols"]):not([class*="notranslate"]):not(i) {
      font-family: 'JetBrains Mono', 'Fira Code', 'Courier New', monospace !important;
      --font-body: 'JetBrains Mono', monospace;
      --font-display: 'JetBrains Mono', monospace;
      --font-mono: 'JetBrains Mono', monospace;
    }

    html[data-font-family="outfit"],
    html[data-font-family="outfit"] body,
    html[data-font-family="outfit"] *:not(.material-symbols-outlined):not([class*="material-symbols"]):not([class*="notranslate"]):not(i) {
      font-family: 'Outfit', system-ui, -apple-system, BlinkMacSystemFont, sans-serif !important;
      --font-body: 'Outfit', system-ui, -apple-system, sans-serif;
      --font-display: 'Outfit', system-ui, -apple-system, sans-serif;
    }

    /* High Contrast & Crisp Light Mode Enhancements */
    html:not(.dark) body {
      background-color: #f8fafc !important;
      color: #0f172a !important;
    }
    html:not(.dark) .order-card,
    html:not(.dark) .order-table-row {
      color: #0f172a !important;
    }

    .material-symbols-outlined {
      font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 20;
    }

    /* Universal Form Control & Dropdown Fix */
    *, *::before, *::after {
      box-sizing: border-box;
    }
    /* Total elimination of default browser focus rings (e.g. blue ring on Windows Chrome) */
    *, *:focus, *:focus-visible,
    select, select:focus, select:focus-visible,
    input, input:focus, input:focus-visible,
    button, button:focus, button:focus-visible {
      outline: none !important;
      outline-width: 0 !important;
      outline-color: transparent !important;
      -webkit-focus-ring-color: transparent !important;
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

    /* High-contrast select and option styling across Light & Dark themes */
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

    /* Small Window Scrollable Dropdown Menu Rules */
    .compact-dropdown-menu {
      max-height: 14rem; /* ~224px max-height */
      overflow-y: auto;
    }

    /* Force strict hidden display on dropdown checkmarks and hidden elements */
    .hidden,
    .sort-check-icon.hidden,
    [style*="display: none"],
    [style*="display:none"] {
      display: none !important;
    }

    /* Print Stylesheet for Warehouse Manifest */
    @media print {
      body * { visibility: hidden; }
      #printable-dispatch-area, #printable-dispatch-area * { visibility: visible; }
      #printable-dispatch-area { position: absolute; left: 0; top: 0; width: 100%; color: #000; background: #fff; }
      aside, header, footer, #orders-filter-cockpit, .no-print { display: none !important; }
    }
  
    /* High-Fidelity Logistics & Document Print Media Styles */
    @media print {
      body * {
        visibility: hidden !important;
      }
      #print-modal-document-area, #print-modal-document-area * {
        visibility: visible !important;
      }
      #print-modal-document-area {
        position: absolute !important;
        left: 0 !important;
        top: 0 !important;
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #000000 !important;
        box-shadow: none !important;
        border: none !important;
      }
      .no-print, header, aside, #order-print-preview-modal-header, #order-print-preview-modal-actions {
        display: none !important;
      }
      @page {
        margin: 8mm;
        size: auto;
      }
    }

  </style>

  <link rel="stylesheet" href="/static/platform_theme.css">
  <script src="/static/platform_theme.js"></script>
  <script src="/static/universal_translator.js"></script>
</head>
<body class="bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 antialiased min-h-screen flex overflow-x-hidden selection:bg-emerald-500/20 selection:text-emerald-400 seller-dashboard-body transition-colors duration-200">

<!-- ========================================================================= -->
<!-- SIDE NAVIGATION BAR (PRO, MINIMAL, CATEGORIZED)                           -->
<!-- ========================================================================= -->
<aside class="fixed top-0 left-0 h-screen w-64 xl:w-72 flex flex-col bg-white/95 dark:bg-[#0c101d]/95 backdrop-blur-2xl border-r border-slate-200 dark:border-white/[0.08] shadow-2xl z-40 transition-colors duration-200">
  
  <!-- Merchant Identity Card -->
  <div class="p-4 border-b border-slate-200 dark:border-white/[0.08]">
    <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/5 space-y-2.5">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-0.5 shadow-md">
          <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&amp;auto=format&amp;fit=crop&amp;q=80" alt="Priya Sharma" class="w-full h-full object-cover rounded-[10px]">
        </div>
        <div class="min-w-0 flex-1">
          <div class="text-xs font-bold text-slate-900 dark:text-white truncate">ArtisanCrafts by Priya</div>
          <div class="flex items-center gap-1 mt-0.5">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span class="text-[11px] font-mono font-medium text-emerald-500 truncate">Verified D2C Sovereign</span>
          </div>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200 dark:border-white/5">
        <a href="/store/artisancrafts" target="_blank" class="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 border border-emerald-500/20 text-[11px] font-bold flex items-center justify-center gap-1 transition-all">
          <span class="material-symbols-outlined text-xs notranslate" translate="no">visibility</span>
          <span>See Store</span>
        </a>
        <button onclick="window.openMerchantProfileModal()" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-xs notranslate" translate="no">badge</span>
          <span>KYC Auth</span>
        </button>
      </div>
    </div>
  </div>

  <!-- Categorized Navigation Links -->
  <nav class="space-y-4 flex-1 text-xs p-4 overflow-y-auto custom-scroll">
    <!-- Core Commerce -->
    <div class="space-y-1">
      <div class="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 px-3 py-1">Core Commerce</div>
      <a href="/seller" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
        <span class="material-symbols-outlined text-lg">dashboard</span>
        <span>Dashboard</span>
      </a>
      <a href="/seller/orders" class="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-500/10 text-emerald-500 font-bold border border-emerald-500/20 transition-all">
        <div class="flex items-center gap-2.5">
          <span class="material-symbols-outlined text-lg">local_shipping</span>
          <span>Orders</span>
        </div>
        <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-400">18 Live</span>
      </a>
      <a href="/seller/customers" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
        <div class="flex items-center gap-2.5">
          <span class="material-symbols-outlined text-lg">group</span>
          <span>Customers</span>
        </div>
        <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-cyan-500/20 text-cyan-400 font-bold">3 Live</span>
      </a>
      <a href="/seller/catalog" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
        <div class="flex items-center gap-2.5">
          <span class="material-symbols-outlined text-lg">inventory_2</span>
          <span>Products &amp; Catalog</span>
        </div>
        <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-400 font-bold">18 SKU</span>
      </a>
    </div>

    <!-- AI Autonomous Swarm -->
    <div class="space-y-1">
      <div class="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 px-3 py-1">AI Autonomous Swarm</div>
      <a href="/studio" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
        <div class="flex items-center gap-2.5">
          <span class="material-symbols-outlined text-lg">smart_toy</span>
          <span>Multi-Agent Studio</span>
        </div>
        <span class="w-2 h-2 rounded-full bg-purple-500 animate-pulse"></span>
      </a>
      <a href="/store-ranking" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
        <div class="flex items-center gap-2.5">
          <span class="material-symbols-outlined text-lg">leaderboard</span>
          <span>Store Leaderboard</span>
        </div>
        <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">#1 Top</span>
      </a>
    </div>

    <!-- Design & Appearance -->
    <div class="space-y-1">
      <div class="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 px-3 py-1">Design &amp; Appearance</div>
      <a href="/seller/typography" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
        <div class="flex items-center gap-2.5">
          <span class="material-symbols-outlined text-lg">text_fields</span>
          <span>Typography Studio</span>
        </div>
        <span class="text-[10px] font-mono text-cyan-400">5 Pairs</span>
      </a>
      <a href="/seller/themes" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
        <div class="flex items-center gap-2.5">
          <span class="material-symbols-outlined text-lg">palette</span>
          <span>Theme Studio</span>
        </div>
        <span class="text-[10px] font-mono text-purple-400">20 Themes</span>
      </a>
    </div>

    <!-- Ecosystem -->
    <div class="space-y-1">
      <div class="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 px-3 py-1">Ecosystem</div>
      <a href="/admin" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
        <span class="material-symbols-outlined text-lg">admin_panel_settings</span>
        <span>SuperAdmin Console</span>
      </a>
      <a href="/" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
        <span class="material-symbols-outlined text-lg">home</span>
        <span>Public Home</span>
      </a>
    </div>
  </nav>

  <!-- Sidebar Footer Telemetry -->
  <div class="p-4 border-t border-slate-200 dark:border-white/[0.08] text-xs space-y-2">
    <div class="flex items-center justify-between text-[11px]">
      <span class="text-slate-400">OMS Engine SLA</span>
      <span class="font-mono font-bold text-emerald-500">99.8%</span>
    </div>
    <div class="w-full bg-slate-200 dark:bg-white/10 rounded-full h-1.5 overflow-hidden">
      <div class="bg-gradient-to-r from-emerald-500 to-teal-400 h-1.5 rounded-full" style="width: 99.8%"></div>
    </div>
    <div class="flex items-center justify-between text-[10px] text-slate-400 pt-1">
      <span class="flex items-center gap-1 font-mono"><span class="material-symbols-outlined text-xs">translate</span> English</span>
      <span class="font-mono">Pan-India Air</span>
    </div>
  </div>

</aside>

<!-- ========================================================================= -->
<!-- MAIN COCKPIT WORKSPACE (OFFSET FOR SIDEBAR)                               -->
<!-- ========================================================================= -->
<div class="flex-1 ml-64 xl:ml-72 min-w-0 flex flex-col min-h-screen bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 transition-colors duration-200">

  <!-- ======================================================================= -->
  <!-- MASTER PARENT HEADER CAPSULE (UNIFIED WITH SELLER DASHBOARD)             -->
  <!-- ======================================================================= -->
  ${masterHeader}

  <!-- ======================================================================= -->
  <!-- MAIN ORDERS CONTENT CONTAINER                                           -->
  <!-- ======================================================================= -->
  <main class="flex-1 p-3 sm:p-5 space-y-4 max-w-[1720px] mx-auto w-full">

    <!-- Action & Command Sub-Header -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-3xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-sm transition-colors">
      <div class="space-y-1 min-w-0">
        <div class="flex items-center gap-2.5 flex-wrap">
          <div class="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
            <span class="material-symbols-outlined text-base notranslate" translate="no">inventory</span>
          </div>
          <h2 class="text-base sm:text-lg font-black text-slate-900 dark:text-white font-display tracking-tight">Real-Time Omnichannel Order Pipeline</h2>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 whitespace-nowrap">AIR ROUTER ACTIVE</span>
        </div>
        <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Smart carrier routing, automated AWB generation, thermal labels, interactive calendar timeline, and AI-powered NDR doorstep recovery.
        </p>
      </div>

      <!-- Action Buttons with Dropdown Export Menu -->
      <div class="flex items-center gap-2.5 flex-wrap shrink-0">
        
        <!-- EXPORT & REPORTS DROPDOWN MENU -->
        <div class="relative">
          <button id="btn-export-reports-menu" onclick="window.toggleExportDropdown()" class="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-800 dark:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 hover:border-emerald-500/40 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs">
            <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">download</span>
            <span>Download &amp; Export</span>
            <span class="material-symbols-outlined text-xs notranslate" translate="no">expand_more</span>
          </button>
          
          <!-- Small Scrollable Window for Export Options -->
          <div id="export-dropdown-popover" class="hidden absolute top-full right-0 mt-2 w-64 bg-white dark:bg-[#0c101d] rounded-2xl border-2 border-slate-200 dark:border-white/10 shadow-2xl p-2 space-y-1 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs">
            <div class="px-3 py-1.5 text-[10px] uppercase font-bold tracking-wider text-slate-400 border-b border-slate-200 dark:border-white/5">Export &amp; Print Formats</div>
            
            <button onclick="window.exportOrdersPdf()" class="w-full px-3 py-2 rounded-xl text-left hover:bg-emerald-500/10 hover:text-emerald-500 flex items-center gap-2 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer">
              <span class="material-symbols-outlined text-base text-rose-500 notranslate" translate="no">picture_as_pdf</span>
              <div>
                <div class="font-bold">Export PDF Report</div>
                <div class="text-[10px] text-slate-400">Formal printable billing &amp; order digest</div>
              </div>
            </button>

            <button onclick="window.exportOrdersExcel()" class="w-full px-3 py-2 rounded-xl text-left hover:bg-emerald-500/10 hover:text-emerald-500 flex items-center gap-2 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer">
              <span class="material-symbols-outlined text-base text-emerald-500 notranslate" translate="no">table_view</span>
              <div>
                <div class="font-bold">Export Excel Spreadsheet</div>
                <div class="text-[10px] text-slate-400">.xlsx / formatted CSV with full metadata</div>
              </div>
            </button>

            <button onclick="window.printOrdersRegister()" class="w-full px-3 py-2 rounded-xl text-left hover:bg-emerald-500/10 hover:text-emerald-500 flex items-center gap-2 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer">
              <span class="material-symbols-outlined text-base text-indigo-500 notranslate" translate="no">print</span>
              <div>
                <div class="font-bold">Print Dispatch Register</div>
                <div class="text-[10px] text-slate-400">Clean physical manifest for courier handoff</div>
              </div>
            </button>

            <button onclick="window.exportGstCsv()" class="w-full px-3 py-2 rounded-xl text-left hover:bg-emerald-500/10 hover:text-emerald-500 flex items-center gap-2 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer">
              <span class="material-symbols-outlined text-base text-amber-500 notranslate" translate="no">receipt_long</span>
              <div>
                <div class="font-bold">Bulk GST Tax Invoices</div>
                <div class="text-[10px] text-slate-400">CBIC e-Invoice IRN &amp; HSN breakdown</div>
              </div>
            </button>
          </div>
        </div>

        <!-- Bulk AWB Trigger -->
        <button onclick="window.triggerBulkAwbModal()" class="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/20">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">bolt</span>
          <span>Bulk Generate AWB</span>
        </button>

        <!-- Carrier Manifest Trigger -->
        <button onclick="window.triggerBulkManifestModal()" class="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-indigo-600/20">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">receipt</span>
          <span>Print Manifest</span>
        </button>

        <!-- Silent Refresh -->
        <button onclick="window.refreshAllOrdersSilently()" title="Sync real-time fleet" class="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-base notranslate" translate="no">sync</span>
        </button>

      </div>
    </div>

    <!-- 6 Operational & Risk Metric Cards -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      
      <!-- Total Volume & GMV -->
      <div class="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-xs space-y-2">
        <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span class="font-bold uppercase tracking-wider text-[10px]">TOTAL VOLUME &amp; GMV</span>
          <span class="material-symbols-outlined text-base text-emerald-500 notranslate" translate="no">shopping_bag</span>
        </div>
        <div class="flex items-baseline gap-2">
          <span id="metric-total-count" class="text-2xl font-black font-display text-slate-900 dark:text-white">18</span>
          <span class="text-xs text-slate-400">Orders</span>
        </div>
        <div class="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-white/5">
          <span id="metric-total-gmv" class="font-mono font-bold text-emerald-500">₹1,47,999 GMV</span>
          <span class="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded">+18.4% WoW</span>
        </div>
      </div>

      <!-- Ready for Dispatch -->
      <div class="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-xs space-y-2">
        <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span class="font-bold uppercase tracking-wider text-[10px]">READY FOR DISPATCH</span>
          <span class="material-symbols-outlined text-base text-amber-500 notranslate" translate="no">inventory_2</span>
        </div>
        <div class="flex items-baseline gap-2">
          <span id="metric-ready-count" class="text-2xl font-black font-display text-slate-900 dark:text-white">3</span>
          <span class="text-xs text-amber-500 font-bold">Urgent (&lt;2h)</span>
        </div>
        <div class="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-white/5">
          <span class="text-slate-600 dark:text-slate-300">3 Courier Pickups Slotted</span>
          <span class="text-[10px] font-mono text-emerald-400">99.8% SLA</span>
        </div>
      </div>

      <!-- In-Transit Fleet -->
      <div class="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-xs space-y-2">
        <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span class="font-bold uppercase tracking-wider text-[10px]">IN-TRANSIT FLEET</span>
          <span class="material-symbols-outlined text-base text-cyan-500 notranslate" translate="no">local_shipping</span>
        </div>
        <div class="flex items-baseline gap-2">
          <span id="metric-transit-count" class="text-2xl font-black font-display text-slate-900 dark:text-white">5</span>
          <span class="text-xs text-cyan-400">On Road / Air</span>
        </div>
        <div class="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-white/5">
          <span class="text-slate-600 dark:text-slate-300">1.8 Days Avg Pan-India</span>
          <span class="text-[10px] font-mono text-cyan-400">11 Air • 7 Surface</span>
        </div>
      </div>

      <!-- NDR AI Shield -->
      <div class="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-xs space-y-2">
        <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span class="font-bold uppercase tracking-wider text-[10px]">NDR AI SHIELD</span>
          <span class="material-symbols-outlined text-base text-rose-500 notranslate" translate="no">shield</span>
        </div>
        <div class="flex items-baseline gap-2">
          <span id="metric-ndr-count" class="text-2xl font-black font-display text-rose-500">2</span>
          <span class="text-xs text-slate-400">Flagged</span>
        </div>
        <div class="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-white/5">
          <span class="text-slate-600 dark:text-slate-300 font-bold">94.2% AI Recovery</span>
          <span class="text-[10px] font-mono text-rose-400">WhatsApp Active</span>
        </div>
      </div>

      <!-- Shipping Cost Benchmark -->
      <div class="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-xs space-y-2">
        <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span class="font-bold uppercase tracking-wider text-[10px]">SHIPPING COST</span>
          <span class="material-symbols-outlined text-base text-purple-500 notranslate" translate="no">currency_rupee</span>
        </div>
        <div class="flex items-baseline gap-1">
          <span class="text-2xl font-black font-display font-mono text-slate-900 dark:text-white">₹48.20</span>
          <span class="text-xs text-slate-400">/ 500g</span>
        </div>
        <div class="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-white/5">
          <span class="text-emerald-500 font-bold">₹18,450 Saved</span>
          <span class="text-[10px] font-mono text-purple-400">Rate Router</span>
        </div>
      </div>

      <!-- Cancelled Orders & Instant Refunds Telemetry Card -->
      <div id="metric-cancelled-card" class="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-rose-200/80 dark:border-rose-500/20 hover:border-rose-400 dark:hover:border-rose-500/40 shadow-xs space-y-2 cursor-pointer transition-all group" onclick="window.filterOrdersByTab('CANCELLED', document.querySelector('[data-tab=CANCELLED]'))" title="Click to view all cancelled orders">
        <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span class="font-bold uppercase tracking-wider text-[10px] text-rose-500">CANCELLED &amp; REFUNDS</span>
          <span class="material-symbols-outlined text-base text-rose-500 group-hover:scale-110 transition-transform notranslate" translate="no">cancel</span>
        </div>
        <div class="flex items-baseline gap-2">
          <span id="metric-cancelled-count" class="text-2xl font-black font-display text-rose-500">2</span>
          <span class="text-xs text-slate-400">Orders</span>
        </div>
        <div class="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-white/5">
          <span id="metric-cancelled-refunds" class="font-mono font-bold text-rose-500">₹20,999 Refunded</span>
          <span id="metric-cancelled-rate" class="text-[10px] font-mono text-slate-400 bg-rose-500/10 px-1.5 py-0.2 rounded">10.0% Rate</span>
        </div>
      </div>

    </div>

    <!-- 2 Analytics Cards: Order Velocity Graph with Mini Calendar & Multi-Courier Benchmark -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      
      <!-- Card 1: Velocity Graph with Mini Calendar, Full 1Y–6Y Horizons & Sorter -->
      <div id="order-velocity-graph-card" class="lg:col-span-7 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-xs space-y-2.5">
        
        <!-- Row 1: Title, Range Badge, and Legend -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <h3 class="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white font-display truncate">Order Velocity &amp; Fulfillment Flow</h3>
            <span id="graph-range-badge" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 whitespace-nowrap">7 Days</span>
          </div>

          <!-- Compact Inline Legend -->
          <div class="flex items-center gap-3 text-[10px] font-mono">
            <span class="flex items-center gap-1 text-emerald-500"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Orders</span>
            <span class="flex items-center gap-1 text-cyan-400"><span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span> Dispatched</span>
            <span class="flex items-center gap-1 text-indigo-400"><span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span> Delivered</span>
          </div>
        </div>

        <!-- Row 2: Horizon Presets Bar + Specific Date Period + Sorter -->
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-white/5">
          
          <!-- Preset Chips: 7D, 14D, 30D, 3M, 6M, 1Y, 2Y, 3Y, 5Y, 6Y -->
          <div class="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5" id="graph-presets-strip">
            <button data-preset="7d" onclick="window.setGraphPreset('7d')" class="graph-preset-btn active px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-emerald-500 text-slate-950 shadow-xs transition-all cursor-pointer">7D</button>
            <button data-preset="14d" onclick="window.setGraphPreset('14d')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">14D</button>
            <button data-preset="30d" onclick="window.setGraphPreset('30d')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">30D</button>
            <button data-preset="3m" onclick="window.setGraphPreset('3m')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">3M</button>
            <button data-preset="6m" onclick="window.setGraphPreset('6m')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">6M</button>
            <button data-preset="1y" onclick="window.setGraphPreset('1y')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">1Y</button>
            <button data-preset="2y" onclick="window.setGraphPreset('2y')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">2Y</button>
            <button data-preset="3y" onclick="window.setGraphPreset('3y')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">3Y</button>
            <button data-preset="5y" onclick="window.setGraphPreset('5y')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">5Y</button>
            <button data-preset="6y" onclick="window.setGraphPreset('6y')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">6Y</button>
          </div>

          <!-- Specific Date Selection Period Popover & Sorter -->
          <div class="flex items-center gap-1.5 ml-auto">
            
            <div class="relative">
              <button onclick="window.toggleGraphCalendarPopover()" id="btn-graph-calendar" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-[11px] font-mono font-medium flex items-center gap-1 cursor-pointer shadow-xs" title="Select custom date range or timeline horizon">
                <span class="material-symbols-outlined text-xs text-emerald-500 notranslate" translate="no">date_range</span>
                <span id="graph-calendar-label">Date Period ▾</span>
              </button>

              <!-- Floating Mini Calendar Dropdown Popover with Specific Date Period Inputs -->
              <div id="graph-calendar-popover" class="hidden absolute top-full right-0 mt-2 w-80 bg-white dark:bg-[#0d131f] rounded-2xl border-2 border-slate-200 dark:border-white/10 shadow-2xl p-3.5 space-y-3 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs">
                <div class="flex items-center justify-between pb-1.5 border-b border-slate-200 dark:border-white/5">
                  <span class="font-bold text-slate-800 dark:text-white text-xs flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">timeline</span>
                    Timeline Horizon &amp; Custom Period
                  </span>
                  <button onclick="window.toggleGraphCalendarPopover()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer">✕</button>
                </div>

                <!-- Multi-Year Horizon Grid -->
                <div class="space-y-1">
                  <span class="text-[10px] font-bold uppercase text-slate-400 font-mono">Select Preset Horizon</span>
                  <div class="grid grid-cols-5 gap-1 text-[10px] font-mono text-center">
                    <button onclick="window.setGraphPreset('7d'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">7D</button>
                    <button onclick="window.setGraphPreset('14d'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">14D</button>
                    <button onclick="window.setGraphPreset('30d'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">30D</button>
                    <button onclick="window.setGraphPreset('3m'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">3M</button>
                    <button onclick="window.setGraphPreset('6m'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">6M</button>
                    <button onclick="window.setGraphPreset('1y'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">1Y</button>
                    <button onclick="window.setGraphPreset('2y'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">2Y</button>
                    <button onclick="window.setGraphPreset('3y'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">3Y</button>
                    <button onclick="window.setGraphPreset('5y'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">5Y</button>
                    <button onclick="window.setGraphPreset('6y'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">6Y</button>
                  </div>
                </div>

                <!-- Specific Date Period Inputs -->
                <div class="space-y-2 pt-2 border-t border-slate-200 dark:border-white/5">
                  <span class="text-[10px] font-bold uppercase text-slate-400 font-mono block">Specific Date Period</span>
                  <div class="grid grid-cols-2 gap-2">
                    <div>
                      <label class="text-[9px] text-slate-400 block mb-0.5">Start Date</label>
                      <input type="date" id="graph-custom-start" class="w-full text-xs p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500" value="2025-10-31">
                    </div>
                    <div>
                      <label class="text-[9px] text-slate-400 block mb-0.5">End Date</label>
                      <input type="date" id="graph-custom-end" class="w-full text-xs p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500" value="2026-10-31">
                    </div>
                  </div>
                  <button onclick="window.applyCustomGraphRange()" class="w-full py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 shadow-xs">
                    <span class="material-symbols-outlined text-sm notranslate" translate="no">check</span>
                    <span>Apply Date Period</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Graph Sorter Dropdown (Small Scrollable Window) -->
            <select id="graph-sort-select" onchange="window.handleGraphSortChange(this.value)" class="py-1 px-2 rounded-lg bg-white dark:bg-[#121722] border-2 border-slate-300 dark:border-white/10 text-slate-900 dark:text-white text-[11px] font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-xs">
              <option value="date" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Sort: Date (Asc)</option>
              <option value="volume" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Sort: Peak Volume</option>
              <option value="sla" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Sort: Best Doorstep SLA</option>
            </select>

          </div>
        </div>

        <!-- Snug Edge-to-Edge SVG Line/Area Spline -->
        <div class="h-60 sm:h-64 w-full relative pt-1 -mx-0.5">
          <svg id="velocity-svg" viewBox="0 0 600 180" class="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#10b981" stop-opacity="0.32"/>
                <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
              </linearGradient>
              <linearGradient id="cyanGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.22"/>
                <stop offset="100%" stop-color="#06b6d4" stop-opacity="0.0"/>
              </linearGradient>
            </defs>

            <!-- Subtle Grid Lines -->
            <line x1="0" y1="35" x2="600" y2="35" stroke="rgba(148, 163, 184, 0.08)" stroke-dasharray="3,3"/>
            <line x1="0" y1="80" x2="600" y2="80" stroke="rgba(148, 163, 184, 0.08)" stroke-dasharray="3,3"/>
            <line x1="0" y1="125" x2="600" y2="125" stroke="rgba(148, 163, 184, 0.08)" stroke-dasharray="3,3"/>
            <line x1="0" y1="170" x2="600" y2="170" stroke="rgba(148, 163, 184, 0.12)"/>

            <!-- Smooth Area Shading -->
            <path id="svg-orders-area" d="" fill="url(#emeraldGrad)"/>
            <path id="svg-dispatched-area" d="" fill="url(#cyanGrad)"/>

            <!-- Smooth Cubic Bezier Splines -->
            <path id="svg-orders-line" d="" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path id="svg-dispatched-line" d="" fill="none" stroke="#06b6d4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path id="svg-delivered-line" d="" fill="none" stroke="#6366f1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>

        <!-- Adaptive Non-Merging Date Labels on X-Axis -->
        <div id="graph-x-axis" class="relative w-full h-5 overflow-visible font-mono text-[10px] text-slate-500 dark:text-slate-400 mt-1">
          <!-- Populated dynamically with mathematically centered non-colliding ticks -->
        </div>
      </div>
      
      <!-- Card 2: Multi-Courier Speed & SLA Benchmark -->
      <div class="lg:col-span-5 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-3">
        <div class="flex items-center justify-between pb-1">
          <div>
            <h3 class="text-sm font-extrabold text-slate-900 dark:text-white font-display">Multi-Courier Speed &amp; SLA Benchmark</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Live API performance across 28,000+ PIN code fleet</p>
          </div>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">AI ROUTER</span>
        </div>

        <div class="space-y-2.5 text-xs">
          <!-- BlueDart -->
          <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center font-bold">
                <span class="material-symbols-outlined text-base notranslate" translate="no">flight</span>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-bold text-slate-900 dark:text-white">BlueDart Air</span>
                  <span class="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-blue-500/10 text-blue-400">Metro Fast</span>
                </div>
                <div class="text-[11px] text-slate-400">Avg: 1.2 Days • 8 Live Shipments</div>
              </div>
            </div>
            <div class="text-right">
              <div class="font-mono font-bold text-emerald-500">99.6% SLA</div>
              <div class="text-[10px] text-slate-400">₹68/500g • 4.9 ★</div>
            </div>
          </div>

          <!-- Delhivery -->
          <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold">
                <span class="material-symbols-outlined text-base notranslate" translate="no">local_shipping</span>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-bold text-slate-900 dark:text-white">Delhivery Express</span>
                  <span class="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-400">28k PINs</span>
                </div>
                <div class="text-[11px] text-slate-400">Avg: 1.9 Days • 5 Live Shipments</div>
              </div>
            </div>
            <div class="text-right">
              <div class="font-mono font-bold text-emerald-500">98.9% SLA</div>
              <div class="text-[10px] text-slate-400">₹44/500g • 4.8 ★</div>
            </div>
          </div>

          <!-- Xpressbees -->
          <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center font-bold">
                <span class="material-symbols-outlined text-base notranslate" translate="no">package_2</span>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-bold text-slate-900 dark:text-white">Xpressbees Surface</span>
                  <span class="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-orange-500/10 text-orange-400">COD Leader</span>
                </div>
                <div class="text-[11px] text-slate-400">Avg: 2.1 Days • 3 Live Shipments</div>
              </div>
            </div>
            <div class="text-right">
              <div class="font-mono font-bold text-emerald-500">97.8% SLA</div>
              <div class="text-[10px] text-slate-400">₹41/500g • 4.7 ★</div>
            </div>
          </div>

          <!-- Shadowfax -->
          <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center font-bold">
                <span class="material-symbols-outlined text-base notranslate" translate="no">bolt</span>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-bold text-slate-900 dark:text-white">Shadowfax Hyperlocal</span>
                  <span class="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-purple-500/10 text-purple-400">Same-Day 4h</span>
                </div>
                <div class="text-[11px] text-slate-400">Avg: 3.8 Hours • 2 Live Shipments</div>
              </div>
            </div>
            <div class="text-right">
              <div class="font-mono font-bold text-emerald-500">99.4% SLA</div>
              <div class="text-[10px] text-slate-400">₹55/order • 4.9 ★</div>
            </div>
          </div>
        </div>
      </div>

    </div>

    <!-- 3 Fulfillment Health Cards: Regional Breakdown, Payment RTO Shield, NDR Recovery Funnel -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      
      <!-- Regional Breakdown -->
      <div class="p-5 rounded-3xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-3">
        <h4 class="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white font-display">Regional Breakdown</h4>
        <p class="text-[11px] text-slate-400">Orders mapped across 6 Indian macro territories</p>
        <div class="space-y-2 pt-1 text-xs">
          <div>
            <div class="flex justify-between py-0.5">
              <span>North India (5 Cities)</span>
              <span class="font-mono font-bold text-emerald-500">5 Orders</span>
            </div>
            <div class="w-full bg-slate-100 dark:bg-white/5 h-1.5 rounded-full overflow-hidden">
              <div class="bg-emerald-500 h-1.5 rounded-full" style="width: 28%"></div>
            </div>
          </div>
          <div>
            <div class="flex justify-between py-0.5">
              <span>South India (4 Cities)</span>
              <span class="font-mono font-bold text-blue-500">4 Orders</span>
            </div>
            <div class="w-full bg-slate-100 dark:bg-white/5 h-1.5 rounded-full overflow-hidden">
              <div class="bg-blue-500 h-1.5 rounded-full" style="width: 22%"></div>
            </div>
          </div>
          <div>
            <div class="flex justify-between py-0.5">
              <span>West India (3 Cities)</span>
              <span class="font-mono font-bold text-purple-500">3 Orders</span>
            </div>
            <div class="w-full bg-slate-100 dark:bg-white/5 h-1.5 rounded-full overflow-hidden">
              <div class="bg-purple-500 h-1.5 rounded-full" style="width: 17%"></div>
            </div>
          </div>
          <div>
            <div class="flex justify-between py-0.5">
              <span>Central, East &amp; North-East</span>
              <span class="font-mono font-bold text-amber-500">6 Orders</span>
            </div>
            <div class="w-full bg-slate-100 dark:bg-white/5 h-1.5 rounded-full overflow-hidden">
              <div class="bg-amber-500 h-1.5 rounded-full" style="width: 33%"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Payment & RTO Shield -->
      <div class="p-5 rounded-3xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-3">
        <h4 class="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white font-display">Payment &amp; RTO Shield</h4>
        <p class="text-[11px] text-slate-400">Prepaid UPI vs Verified Cash on Delivery</p>
        <div class="text-center py-2">
          <div class="text-3xl font-black font-display font-mono text-emerald-500">83% : 17%</div>
          <div class="text-xs text-slate-500 dark:text-slate-400 mt-1">Prepaid UPI vs Cash on Delivery</div>
          <div class="text-[11px] text-emerald-400 mt-0.5 font-bold">Zero RTO on Prepaid • 98.9% COD Realization</div>
        </div>
        <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-white/5 text-center text-xs">
          <div class="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <div class="font-mono font-bold text-emerald-500">₹1,24,199</div>
            <div class="text-[10px] text-slate-400">Instant UPI Settled</div>
          </div>
          <div class="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <div class="font-mono font-bold text-amber-500">₹23,800</div>
            <div class="text-[10px] text-slate-400">COD in Remittance</div>
          </div>
        </div>
      </div>

      <!-- NDR Recovery Funnel -->
      <div class="p-5 rounded-3xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-3">
        <div class="flex items-center justify-between">
          <h4 class="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white font-display">NDR Recovery Funnel</h4>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">64% SAVED</span>
        </div>
        <p class="text-[11px] text-slate-400">Automated WhatsApp AI doorstep intervention</p>
        <div class="space-y-1.5 text-xs pt-1">
          <div class="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 flex justify-between items-center text-rose-400">
            <span>1. Delivery Failed (Door Locked)</span>
            <span class="font-mono font-bold">14 Cases</span>
          </div>
          <div class="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 flex justify-between items-center text-amber-400">
            <span>2. Automated WhatsApp Bot Engaged</span>
            <span class="font-mono font-bold">12 Contacted</span>
          </div>
          <div class="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex justify-between items-center text-cyan-400">
            <span>3. Landmark &amp; Reschedule Confirmed</span>
            <span class="font-mono font-bold">10 Confirmed</span>
          </div>
          <div class="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex justify-between items-center text-emerald-400">
            <span>4. Successfully Delivered to Doorstep</span>
            <span class="font-mono font-bold">9 Recovered</span>
          </div>
        </div>
      </div>

    </div>

    <!-- ======================================================================= -->
    <!-- RESTRUCTURED, ALIGNED, PROPORTIONED ORDERS FILTER COCKPIT               -->
    <!-- ======================================================================= -->
    <div id="orders-filter-cockpit" class="p-5 rounded-3xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-4 transition-colors">
      
      <!-- Top Row: Search, Date Presets, Calendar Pop-up Trigger & View Capsule -->
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        
        <!-- Search Input with ⌘K Badge -->
        <div class="relative flex-1 min-w-[280px]">
          <span class="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm notranslate" translate="no">search</span>
          <input type="text" id="filter-search-input" oninput="window.handleSearchInput(this.value)" placeholder="Search by customer, phone, order #, AWB, city, or product SKU..." class="w-full pl-9 pr-14 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 text-xs"/>
          <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400">⌘K</span>
        </div>

        <!-- Date Presets & Calendar Popover Trigger Button -->
        <div class="flex items-center gap-2 flex-wrap shrink-0">
          
          <!-- Preset Pills -->
          <div class="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#121722] border border-slate-200 dark:border-white/10 text-xs">
            <button onclick="window.setDatePresetFilter('ALL')" id="preset-all" class="px-2.5 py-1 rounded-lg font-bold bg-white dark:bg-[#1e2638] text-emerald-500 shadow-xs transition-all cursor-pointer">All Time</button>
            <button onclick="window.setDatePresetFilter('TODAY')" id="preset-today" class="px-2.5 py-1 rounded-lg font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer">Today</button>
            <button onclick="window.setDatePresetFilter('7D')" id="preset-7d" class="px-2.5 py-1 rounded-lg font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer">7D</button>
            <button onclick="window.setDatePresetFilter('14D')" id="preset-14d" class="px-2.5 py-1 rounded-lg font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer">14D</button>
            <button onclick="window.setDatePresetFilter('OCT')" id="preset-oct" class="px-2.5 py-1 rounded-lg font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer">Oct 2026</button>
          </div>

          <!-- POLISHED CALENDAR POP-UP TRIGGER BUTTON -->
          <div class="relative">
            <button id="btn-open-calendar-popover" onclick="window.toggleCalendarPopover()" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">calendar_month</span>
              <span id="calendar-popover-btn-label">October 2026 Calendar ▾</span>
            </button>

            <!-- ============================================================= -->
            <!-- SLEEK, COMPACT FLOATING CALENDAR POPOVER WINDOW              -->
            <!-- ============================================================= -->
            <div id="orders-calendar-popover" class="hidden absolute top-full right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#0d131f] rounded-2xl border-2 border-slate-200 dark:border-white/10 shadow-2xl p-4 space-y-3 z-50 animate-in fade-in zoom-in-95 duration-150 text-slate-900 dark:text-white">
              
              <!-- Popover Month Navigator -->
              <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/5">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-emerald-500 text-sm notranslate" translate="no">event</span>
                  <span class="font-extrabold text-xs uppercase tracking-wider font-display">October 2026</span>
                </div>
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">₹1.48L GMV</span>
                  <button onclick="window.toggleCalendarPopover()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer">✕</button>
                </div>
              </div>

              <!-- 7 Weekday Headers -->
              <div class="grid grid-cols-7 text-center font-mono text-[10px] font-bold text-slate-400 py-1 border-b border-slate-100 dark:border-white/5">
                <div>SU</div><div>MO</div><div>TU</div><div>WE</div><div>TH</div><div>FR</div><div>SA</div>
              </div>

              <!-- 31 Days Compact Grid (Rendered Dynamically) -->
              <div id="popover-calendar-days" class="grid grid-cols-7 gap-1 max-h-56 overflow-y-auto custom-scroll p-1">
                <!-- Dynamically filled with neat day cells -->
              </div>

              <!-- Popover Actions -->
              <div class="pt-2 border-t border-slate-200 dark:border-white/5 flex items-center justify-between text-xs">
                <button onclick="window.clearDateFilter(); window.toggleCalendarPopover();" class="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-white font-medium cursor-pointer">View Entire Month</button>
                <button onclick="window.switchViewMode('calendar'); window.toggleCalendarPopover();" class="text-[11px] text-emerald-500 font-bold hover:underline cursor-pointer flex items-center gap-1">
                  <span>Full Timeline Page</span>
                  <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
                </button>
              </div>

            </div>
          </div>

          <!-- Capsule View Switcher -->
          <div class="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#121722] border border-slate-200 dark:border-white/10 text-xs">
            <button id="view-toggle-table" onclick="window.switchViewMode('table')" class="px-3 py-1 rounded-lg font-bold bg-white dark:bg-[#1e2638] text-emerald-500 shadow-xs transition-all flex items-center gap-1.5 cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">table_chart</span>
              <span>Table</span>
            </button>
            <button id="view-toggle-calendar" onclick="window.switchViewMode('calendar')" class="px-3 py-1 rounded-lg font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">calendar_view_month</span>
              <span>Calendar</span>
            </button>
          </div>

        </div>

      </div>

      <!-- Row 2: 4-Column Aligned Compact Filter Dropdowns (Small Scrollable Windows) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        
        <!-- Column 1: Macro-Region -->
        <div>
          <label class="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Macro-Region</label>
          <select id="filter-region-select" onchange="window.handleFilterChange('filter-region', this.value)" class="w-full py-1.5 px-3 rounded-xl bg-white dark:bg-[#121722] border-2 border-slate-300 dark:border-white/10 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-xs">
            <option value="ALL" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">All Regions (Pan-India)</option>
            <option value="NORTH" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">North India (5 Orders)</option>
            <option value="SOUTH" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">South India (4 Orders)</option>
            <option value="WEST" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">West India (3 Orders)</option>
            <option value="EAST" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">East India (2 Orders)</option>
            <option value="CENTRAL" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Central India (2 Orders)</option>
            <option value="NORTH_EAST" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">North-East India (2 Orders)</option>
          </select>
        </div>

        <!-- Column 2: Destination City -->
        <div>
          <label class="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Destination City</label>
          <select id="filter-city-select" onchange="window.handleFilterChange('filter-city', this.value)" class="w-full py-1.5 px-3 rounded-xl bg-white dark:bg-[#121722] border-2 border-slate-300 dark:border-white/10 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-xs">
            <option value="ALL" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">All Cities (18 Cities)</option>
            <option value="Mumbai" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Mumbai (Maharashtra)</option>
            <option value="Pune" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Pune (Maharashtra)</option>
            <option value="Ahmedabad" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Ahmedabad (Gujarat)</option>
            <option value="Bengaluru" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Bengaluru (Karnataka)</option>
            <option value="Hyderabad" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Hyderabad (Telangana)</option>
            <option value="Chennai" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Chennai (Tamil Nadu)</option>
            <option value="Kochi" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Kochi (Kerala)</option>
            <option value="Delhi" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Delhi (NCR)</option>
            <option value="Gurugram" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Gurugram (Haryana)</option>
            <option value="Lucknow" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Lucknow (Uttar Pradesh)</option>
            <option value="Ludhiana" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Ludhiana (Punjab)</option>
            <option value="Chandigarh" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Chandigarh</option>
            <option value="Jaipur" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Jaipur (Rajasthan)</option>
            <option value="Kolkata" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Kolkata (West Bengal)</option>
            <option value="Patna" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Patna (Bihar)</option>
            <option value="Guwahati" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Guwahati (Assam)</option>
            <option value="Bhopal" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Bhopal (Madhya Pradesh)</option>
            <option value="Indore" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Indore (Madhya Pradesh)</option>
          </select>
        </div>

        <!-- Column 3: Courier Partner -->
        <div>
          <label class="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Courier Carrier</label>
          <select id="filter-courier-select" onchange="window.handleFilterChange('filter-courier', this.value)" class="w-full py-1.5 px-3 rounded-xl bg-white dark:bg-[#121722] border-2 border-slate-300 dark:border-white/10 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-xs">
            <option value="ALL" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">All Couriers (Fleet)</option>
            <option value="BLUEDART" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">BlueDart Air (8)</option>
            <option value="DELHIVERY" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Delhivery Express (5)</option>
            <option value="XPRESSBEES" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Xpressbees Surface (3)</option>
            <option value="SHADOWFAX" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Shadowfax Hyperlocal (2)</option>
            <option value="DTDC" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">DTDC Express (1)</option>
          </select>
        </div>

        <!-- Column 4: Payment & Channel -->
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Payment</label>
            <select id="filter-payment-select" onchange="window.handleFilterChange('filter-payment', this.value)" class="w-full py-1.5 px-2 rounded-xl bg-white dark:bg-[#121722] border-2 border-slate-300 dark:border-white/10 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-xs">
              <option value="ALL" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">All Modes</option>
              <option value="UPI" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Prepaid UPI</option>
              <option value="COD" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">COD Verified</option>
            </select>
          </div>
          <div>
            <label class="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Channel</label>
            <select id="filter-channel-select" onchange="window.handleFilterChange('filter-channel', this.value)" class="w-full py-1.5 px-2 rounded-xl bg-white dark:bg-[#121722] border-2 border-slate-300 dark:border-white/10 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-xs">
              <option value="ALL" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">All Channels</option>
              <option value="STOREFRONT" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">D2C Store</option>
              <option value="ONDC" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">ONDC</option>
              <option value="WHATSAPP" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">WhatsApp</option>
              <option value="INSTAGRAM" class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white font-medium">Instagram</option>
            </select>
          </div>
        </div>

      </div>

      <!-- Active Filter Chips Bar -->
      <div id="filter-chips-container" class="hidden flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-white/5 text-xs">
        <!-- Rendered dynamically -->
      </div>

    </div>

    <!-- ======================================================================= -->
    <!-- VIEW 1: FULL OCTOBER 2026 CALENDAR TIMELINE VIEW (EXPANDABLE)           -->
    <!-- ======================================================================= -->
    <div id="orders-calendar-view" class="hidden space-y-4">
      
      <!-- Calendar Month Header & Color Milestone Bar -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-xs">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold">
            <span class="material-symbols-outlined text-base notranslate" translate="no">calendar_month</span>
          </div>
          <div>
            <div class="font-extrabold text-sm text-slate-900 dark:text-white font-display">October 2026 — Festive Dispatch Calendar</div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400">Click any date bubble to filter orders for that day • Color-coded milestone badges</div>
          </div>
        </div>

        <div class="flex items-center gap-2.5 flex-wrap">
          <span class="flex items-center gap-1 text-[10px] font-mono text-emerald-500"><span class="w-2 h-2 rounded-full bg-emerald-500"></span> Delivered</span>
          <span class="flex items-center gap-1 text-[10px] font-mono text-cyan-400"><span class="w-2 h-2 rounded-full bg-cyan-400"></span> In Transit</span>
          <span class="flex items-center gap-1 text-[10px] font-mono text-amber-500"><span class="w-2 h-2 rounded-full bg-amber-400"></span> Ready</span>
          <span class="flex items-center gap-1 text-[10px] font-mono text-rose-500"><span class="w-2 h-2 rounded-full bg-rose-400"></span> NDR</span>
        </div>
      </div>

      <!-- Calendar Days Grid (7 Columns) -->
      <div class="rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-[#0c101a]">
        <div class="grid grid-cols-7 text-center font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-white/[0.03] border-b border-slate-200 dark:border-white/10 py-2.5">
          <div>SUN</div><div>MON</div><div>TUE</div><div>WED</div><div>THU</div><div>FRI</div><div>SAT</div>
        </div>
        <div id="calendar-days-grid" class="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-white/5">
          <!-- Dynamically rendered 31 days with order bubbles -->
        </div>
      </div>

      <!-- Selected Date Banner -->
      <div id="calendar-selected-date-banner" class="hidden p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between text-xs">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-emerald-500 text-sm notranslate" translate="no">filter_alt</span>
          <span id="calendar-selected-date-text" class="font-bold text-emerald-600 dark:text-emerald-400">Showing Orders for 2026-10-31</span>
        </div>
        <button onclick="window.clearDateFilter()" class="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer">Clear Date Filter</button>
      </div>

    </div>

    <!-- ======================================================================= -->
    <!-- VIEW 2: MASTER ORDERS LEDGER TABLE                                      -->
    <!-- ======================================================================= -->
    <div id="orders-table-view" class="space-y-4">
      
      <!-- Filter Tabs & Bulk Actions -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-2">
        
        <!-- Tabs -->
        <div class="flex items-center gap-1.5 overflow-x-auto custom-scroll text-xs">
          <button onclick="window.filterOrdersByTab('ALL', this)" class="order-tab-btn px-3 py-1.5 rounded-xl font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>All Orders</span>
            <span id="tab-count-all" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-400">18</span>
          </button>
          <button onclick="window.filterOrdersByTab('PROCESSING', this)" class="order-tab-btn px-3 py-1.5 rounded-xl font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>Ready to Ship</span>
            <span id="tab-count-processing" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-slate-100 dark:bg-white/5 text-slate-500">3</span>
          </button>
          <button onclick="window.filterOrdersByTab('SHIPPED', this)" class="order-tab-btn px-3 py-1.5 rounded-xl font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>In Transit</span>
            <span id="tab-count-shipped" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-slate-100 dark:bg-white/5 text-slate-500">4</span>
          </button>
          <button onclick="window.filterOrdersByTab('OUT_FOR_DELIVERY', this)" class="order-tab-btn px-3 py-1.5 rounded-xl font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>Out for Delivery</span>
            <span id="tab-count-ofd" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-slate-100 dark:bg-white/5 text-slate-500">1</span>
          </button>
          <button onclick="window.filterOrdersByTab('DELIVERED', this)" class="order-tab-btn px-3 py-1.5 rounded-xl font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>Delivered</span>
            <span id="tab-count-delivered" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-slate-100 dark:bg-white/5 text-slate-500">7</span>
          </button>
          <button onclick="window.filterOrdersByTab('NDR_PENDING', this)" class="order-tab-btn px-3 py-1.5 rounded-xl font-medium text-rose-500 hover:text-rose-600 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>NDR Action Needed</span>
            <span id="tab-count-ndr" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-rose-500/10 text-rose-500">2</span>
          </button>
          <button onclick="window.filterOrdersByTab('RTO_INITIATED', this)" class="order-tab-btn px-3 py-1.5 rounded-xl font-medium text-amber-500 hover:text-amber-600 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>RTO / Returns</span>
            <span id="tab-count-rto" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-amber-500/10 text-amber-500">1</span>
          </button>
        </div>

        <!-- Telemetry & Custom Sort Dropdown Component (High-Contrast, Zero Collision, No Browser Blue Outline) -->
        <div class="flex items-center justify-between sm:justify-end gap-3 shrink-0 text-xs w-full lg:w-auto">
          <!-- Standalone Telemetry Badge (Guaranteed zero collision) -->
          <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/90 dark:border-white/10 text-[11px] font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap shadow-xs">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span id="table-showing-telemetry">Showing 18 orders</span>
          </div>

          <!-- Custom Sort Dropdown Component -->
          <div class="relative inline-block text-left" id="table-sort-dropdown-container">
            <button type="button" 
                    id="table-sort-trigger-btn"
                    onclick="window.toggleCustomSortDropdown(event)"
                    aria-haspopup="true"
                    aria-expanded="false"
                    class="group relative inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#121722] hover:bg-slate-50 dark:hover:bg-[#182030] border border-slate-300 dark:border-white/15 hover:border-slate-400 dark:hover:border-white/25 text-slate-800 dark:text-slate-100 text-xs font-semibold shadow-xs transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer select-none">
              <span class="material-symbols-outlined text-[15px] text-slate-400 group-hover:text-emerald-500 transition-colors notranslate" translate="no">sort</span>
              <span class="text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">Sort:</span>
              <span id="table-sort-active-label" class="font-bold text-slate-800 dark:text-slate-100">Date: Newest First</span>
              <span id="table-sort-chevron-icon" class="material-symbols-outlined text-sm text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-transform duration-200 notranslate" translate="no">expand_more</span>
            </button>

            <!-- Small, Compact, Scrollable Window Popup (High-Contrast, Fully Themed) -->
            <div id="table-sort-menu" 
                 class="hidden absolute right-0 mt-1.5 w-60 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/15 shadow-xl dark:shadow-2xl z-50 overflow-hidden transform opacity-0 scale-95 transition-all duration-150 origin-top-right">
              <div class="p-1 max-h-60 overflow-y-auto custom-scroll" role="menu">
                <button type="button" onclick="window.selectCustomSortOption('date_desc', 'Date: Newest First')" class="sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 font-bold" data-value="date_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">calendar_today</span>
                    <span class="option-label">Date: Newest First</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCustomSortOption('date_asc', 'Date: Oldest First')" class="sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="date_asc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">history</span>
                    <span class="option-label">Date: Oldest First</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCustomSortOption('amount_desc', 'Amount: High to Low')" class="sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="amount_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">trending_up</span>
                    <span class="option-label">Amount: High to Low</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCustomSortOption('amount_asc', 'Amount: Low to High')" class="sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="amount_asc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">trending_down</span>
                    <span class="option-label">Amount: Low to High</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCustomSortOption('customer_asc', 'Customer: A to Z')" class="sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="customer_asc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">person</span>
                    <span class="option-label">Customer: A to Z</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCustomSortOption('sla_desc', 'SLA: Urgent Pickups First')" class="sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="sla_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">alarm</span>
                    <span class="option-label">SLA: Urgent Pickups First</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
              </div>
            </div>

            <!-- Underlying select element positioned directly over button with pointer-events-none so bounding box & scripts work flawlessly -->
            <select id="table-sort-select" onchange="window.handleSortChange(this.value)" class="hidden" style="display: none !important; visibility: hidden !important; width: 0 !important; height: 0 !important; opacity: 0 !important; pointer-events: none !important;" aria-hidden="true" tabindex="-1">
              <option value="date_desc">Date: Newest First</option>
              <option value="date_asc">Date: Oldest First</option>
              <option value="amount_desc">Amount: High to Low</option>
              <option value="amount_asc">Amount: Low to High</option>
              <option value="customer_asc">Customer: A to Z</option>
              <option value="sla_desc">SLA: Urgent Pickups First</option>
            </select>
          </div>
        </div>

      </div>

      <!-- Orders Table with Clickable Sorting Headers -->
      <div id="printable-dispatch-area" class="overflow-x-auto custom-scroll rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0c101a] shadow-xs">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="border-b border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-600 dark:text-slate-400 uppercase tracking-wider font-bold bg-slate-50/70 dark:bg-white/[0.02]">
              <th class="py-3 px-3 w-8">
                <input type="checkbox" id="select-all-orders" onchange="window.toggleSelectAllOrders(this.checked)" class="rounded border-slate-300 dark:border-white/20 text-emerald-500 focus:ring-emerald-500 cursor-pointer"/>
              </th>
              <th onclick="window.toggleHeaderSort('orderNumber')" class="py-3 px-3 cursor-pointer hover:text-emerald-500 select-none">
                <div class="flex items-center gap-1">
                  <span>Order &amp; Channel</span>
                  <span id="sort-icon-orderNumber" class="text-xs">⇅</span>
                </div>
              </th>
              <th onclick="window.toggleHeaderSort('customer')" class="py-3 px-3 cursor-pointer hover:text-emerald-500 select-none">
                <div class="flex items-center gap-1">
                  <span>Customer &amp; City</span>
                  <span id="sort-icon-customer" class="text-xs">⇅</span>
                </div>
              </th>
              <th class="py-3 px-3">Items Summary</th>
              <th onclick="window.toggleHeaderSort('amount')" class="py-3 px-3 cursor-pointer hover:text-emerald-500 select-none">
                <div class="flex items-center gap-1">
                  <span>Payment Value</span>
                  <span id="sort-icon-amount" class="text-xs">⇅</span>
                </div>
              </th>
              <th class="py-3 px-3">Courier &amp; AWB</th>
              <th class="py-3 px-3">Status</th>
              <th class="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody id="orders-table-tbody" class="divide-y divide-slate-100 dark:divide-white/5">
            <!-- Dynamically populated rows -->
          </tbody>
        </table>
      </div>

      <!-- Silent Sync Telemetry -->
      <div class="flex items-center justify-between text-[11px] font-mono text-slate-400 px-1 pt-1">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>OMS Engine Active • Silent Background Poller</span>
        </div>
        <div>
          Next Auto-Sync: <span id="sync-timer-label" class="text-emerald-500 font-bold">18s</span>
        </div>
      </div>

    </div>

  </main>

  <!-- ======================================================================= -->
  <!-- MASTER SELLER COCKPIT FOOTER (MATCHING DASHBOARD)                       -->
  <!-- ======================================================================= -->
  ${rawMasterFooter}

</div>

<!-- ========================================================================= -->
<!-- SLIDE-OVER DRAWER: ORDER QUICK-VIEW (#order-detail-drawer)                -->
<!-- ========================================================================= -->
<div id="order-detail-drawer" class="fixed inset-0 z-50 pointer-events-none transition-all duration-300">
  <div id="order-detail-backdrop" onclick="window.closeOrderDrawer()" class="absolute inset-0 bg-black/60 backdrop-blur-sm opacity-0 transition-opacity duration-300 pointer-events-none"></div>
  
  <div id="order-detail-panel" class="absolute top-0 right-0 bottom-0 w-full max-w-xl bg-white dark:bg-[#0c101a] border-l border-slate-200 dark:border-white/10 shadow-2xl transform translate-x-full transition-transform duration-300 ease-out flex flex-col pointer-events-auto">
    <!-- Drawer Header -->
    <div class="p-5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-white/[0.02]">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
          <span class="material-symbols-outlined text-xl notranslate" translate="no">receipt_long</span>
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h3 id="drawer-order-number" class="text-base font-bold font-mono text-slate-900 dark:text-white">#ODR-2024-8841</h3>
            <span id="drawer-order-status" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Delivered</span>
          </div>
          <p id="drawer-order-date" class="text-xs text-slate-500 dark:text-slate-400">Placed on Sat, 31 Oct 2026 • 02:01 PM</p>
        </div>
      </div>
      <button onclick="window.closeOrderDrawer()" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer">
        <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Drawer Body (Scrollable) -->
    <div class="flex-1 overflow-y-auto p-6 space-y-6 text-xs custom-scroll">
      <!-- Customer Information Card -->
      <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 space-y-3">
        <div class="flex items-center justify-between">
          <span class="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Customer &amp; Destination</span>
          <span id="drawer-customer-region" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">WEST REGION</span>
        </div>
        <div class="grid grid-cols-2 gap-3 pt-1">
          <div>
            <div class="text-[10px] text-slate-400">Full Name</div>
            <div id="drawer-customer-name" class="font-bold text-slate-800 dark:text-slate-200 mt-0.5">Aarav Deshmukh</div>
          </div>
          <div>
            <div class="text-[10px] text-slate-400">Contact Number</div>
            <div id="drawer-customer-phone" class="font-mono text-slate-800 dark:text-slate-200 mt-0.5">+91 98220 11223</div>
          </div>
          <div class="col-span-2">
            <div class="text-[10px] text-slate-400">Delivery Address</div>
            <div id="drawer-customer-address" class="text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">Flat 402, Lotus Towers, Andheri West, Mumbai, Maharashtra - 400053</div>
          </div>
        </div>
      </div>

      <!-- Logistics & Delivery Status Card -->
      <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 space-y-3">
        <div class="flex items-center justify-between">
          <span class="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Logistics &amp; SLA Fulfillment</span>
          <span id="drawer-sla-badge" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">ON TIME (99.8%)</span>
        </div>
        <div class="grid grid-cols-2 gap-3 pt-1">
          <div>
            <div class="text-[10px] text-slate-400">Allocated Courier</div>
            <div id="drawer-courier-name" class="font-bold text-slate-800 dark:text-slate-200 mt-0.5">BlueDart Air</div>
          </div>
          <div>
            <div class="text-[10px] text-slate-400">AWB Tracking #</div>
            <div id="drawer-awb-number" class="font-mono text-cyan-400 font-bold mt-0.5">BD992817462</div>
          </div>
        </div>
      </div>

      <!-- Ordered Items -->
      <div class="space-y-3">
        <span class="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Order Items</span>
        <div id="drawer-items-list" class="space-y-2">
          <!-- Dynamically populated -->
        </div>
      </div>

      <!-- Financial Breakdown -->
      <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 space-y-2">
        <span class="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Payment Breakdown</span>
        <div class="space-y-1.5 pt-2 border-t border-slate-200 dark:border-white/10 text-xs">
          <div class="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Payment Method</span>
            <span id="drawer-payment-method" class="font-bold text-emerald-400">Prepaid UPI (Zero RTO)</span>
          </div>
          <div class="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Subtotal (Excl. Tax)</span>
            <span id="drawer-subtotal" class="font-mono text-slate-700 dark:text-slate-300">₹2,117.80</span>
          </div>
          <div class="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Applicable GST (18%)</span>
            <span id="drawer-gst" class="font-mono text-slate-700 dark:text-slate-300">₹381.20</span>
          </div>
          <div class="flex justify-between text-sm font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-white/10">
            <span>Total Collected</span>
            <span id="drawer-total-amount" class="font-mono text-emerald-400 font-bold">₹2,499</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Drawer Footer Actions -->
    <div class="p-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] flex items-center justify-between gap-2 shrink-0">
      <button id="drawer-btn-label" onclick="window.openLabelModal(currentDrawerOrderId)" class="flex-1 py-2 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/15 text-slate-800 dark:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>
        <span>4x6 Label</span>
      </button>
      <button id="drawer-btn-track" onclick="window.openTrackingModal(currentDrawerOrderId)" class="flex-1 py-2 rounded-xl bg-cyan-100 hover:bg-cyan-200 dark:bg-cyan-500/20 dark:hover:bg-cyan-500/30 text-cyan-800 dark:text-cyan-400 border border-cyan-300 dark:border-cyan-500/30 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">near_me</span>
        <span>Live GPS</span>
      </button>
      <button id="drawer-btn-courier" onclick="window.openCourierModal(currentDrawerOrderId)" class="flex-1 py-2 rounded-xl bg-indigo-100 hover:bg-indigo-200 dark:bg-indigo-500/20 dark:hover:bg-indigo-500/30 text-indigo-800 dark:text-indigo-400 border border-indigo-300 dark:border-indigo-500/30 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">swap_horiz</span>
        <span>Re-assign</span>
      </button>
    </div>
  </div>
</div>

<!-- ========================================================================= -->
<!-- MODAL: LIVE COURIER TRACKING (#orders-tracking-modal)                     -->
<!-- ========================================================================= -->
<div id="orders-tracking-modal" class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm hidden items-center justify-center p-4" style="display: none;">
  <div class="bg-white dark:bg-[#0e131f] border border-slate-200 dark:border-white/10 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
    <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 font-bold">
          <span class="material-symbols-outlined text-xl notranslate" translate="no">near_me</span>
        </div>
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Live Courier GPS Telemetry</h3>
          <p id="track-modal-subtitle" class="text-xs text-slate-400 font-mono">AWB: BD992817462 • BlueDart Air</p>
        </div>
      </div>
      <button onclick="window.closeTrackingModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors cursor-pointer">✕</button>
    </div>

    <!-- Live Status Map Simulation -->
    <div class="h-40 rounded-2xl bg-slate-900 border border-slate-700/50 p-4 relative overflow-hidden flex flex-col justify-between">
      <div class="flex items-center justify-between z-10">
        <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">GPS LOCK: 18 SATELLITES</span>
        <span id="track-modal-eta" class="text-xs font-mono text-cyan-300 font-bold">ETA: 4 Hours (Today)</span>
      </div>
      <div class="text-center z-10">
        <div class="inline-block p-2 rounded-full bg-cyan-500/20 border border-cyan-400/40 animate-pulse text-cyan-300">
          <span class="material-symbols-outlined text-2xl notranslate" translate="no">local_shipping</span>
        </div>
        <div id="track-modal-loc" class="text-xs font-bold text-white mt-1 font-mono">Western Express Highway, Andheri Hub</div>
      </div>
      <div class="flex items-center justify-between text-[10px] font-mono text-slate-400 z-10">
        <span>Speed: 42 km/h</span>
        <span>Carrier Ping: 12ms</span>
      </div>
    </div>

    <!-- Timeline Steps -->
    <div id="track-timeline-steps" class="space-y-3 text-xs">
      <div class="flex items-start gap-3">
        <div class="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0">✓</div>
        <div>
          <div class="font-bold text-slate-900 dark:text-white">Out for Doorstep Delivery</div>
          <div class="text-[10px] text-slate-400">Rider Suresh Verma assigned • OTP Delivery Shield Active</div>
        </div>
      </div>
    </div>

    <div class="pt-3 border-t border-slate-200 dark:border-white/10 flex justify-end">
      <button onclick="window.closeTrackingModal()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white font-bold text-xs cursor-pointer">Close</button>
    </div>
  </div>
</div>

<!-- ========================================================================= -->

<!-- ========================================================================= -->
<!-- COMPREHENSIVE LOGISTICS & DOCUMENT PRINT PREVIEW MODAL                    -->
<!-- Supports: 4x6" Thermal Shipping Label, Carrier Manifest, GST Tax Invoice  -->
<!-- ========================================================================= -->
<div id="order-print-preview-modal" class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm hidden items-center justify-center p-2 sm:p-4" style="display: none;">
  <div class="bg-white dark:bg-[#0c101d] border border-slate-200 dark:border-white/10 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
    
    <!-- Modal Header with Tab Switcher & Print Action -->
    <div id="order-print-preview-modal-header" class="p-4 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-white/[0.02]">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
          <span class="material-symbols-outlined text-base notranslate" translate="no">print</span>
        </div>
        <div>
          <h3 class="text-sm font-bold text-slate-900 dark:text-white font-display">Dispatch &amp; Document Print Suite</h3>
          <div id="print-modal-subtitle" class="text-[10px] text-slate-500 dark:text-slate-400">Order #ORD-2026-9921 • Bluedart Air Logistics</div>
        </div>
      </div>

      <!-- View Switcher Tabs -->
      <div class="flex items-center bg-slate-200/80 dark:bg-white/5 p-1 rounded-xl text-xs font-semibold gap-1">
        <button type="button" id="print-tab-label" onclick="window.switchPrintMode('label')" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">tag</span>
          <span>4x6" Shipping Label</span>
        </button>
        <button type="button" id="print-tab-manifest" onclick="window.switchPrintMode('manifest')" class="px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">receipt_long</span>
          <span>Carrier Pickup Manifest</span>
        </button>
        <button type="button" id="print-tab-invoice" onclick="window.switchPrintMode('invoice')" class="px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">description</span>
          <span>GST Tax Invoice</span>
        </button>
      </div>

      <!-- Action Buttons -->
      <div id="order-print-preview-modal-actions" class="flex items-center gap-2">
        <button type="button" onclick="window.executePrintFromModal()" class="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/25 cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>
          <span>Print Document</span>
        </button>
        <button type="button" onclick="window.closePrintPreviewModal()" class="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white bg-slate-100 dark:bg-white/5 cursor-pointer" title="Close Preview">
          <span class="material-symbols-outlined text-base notranslate" translate="no">close</span>
        </button>
      </div>
    </div>

    <!-- Scrollable Printable Document Container -->
    <div class="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100 dark:bg-black/40 flex items-center justify-center custom-scroll">
      <div id="print-modal-document-area" class="w-full bg-white text-slate-900 p-6 rounded-2xl shadow-xl border border-slate-300 font-sans">
        <!-- Rendered dynamically by renderPrintPreviewContent() -->
      </div>
    </div>

    <!-- Modal Footer Controls -->
    <div class="p-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-xs bg-slate-50 dark:bg-white/[0.02]">
      <div class="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
        <span>Standard Thermal 203 DPI / A4 Laser Compatible • 100% Rule 46 GST Validated</span>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" onclick="window.closePrintPreviewModal()" class="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer font-medium">Cancel</button>
        <button type="button" onclick="window.executePrintFromModal()" class="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer flex items-center gap-1">
          <span class="material-symbols-outlined text-xs notranslate" translate="no">print</span>
          <span>Confirm &amp; Print</span>
        </button>
      </div>
    </div>

  </div>
</div>


<!-- MODAL: SMART NDR RESOLUTION (#orders-ndr-modal)                           -->
<!-- ========================================================================= -->
<div id="orders-ndr-modal" class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm hidden items-center justify-center p-4" style="display: none;">
  <div class="bg-white dark:bg-[#0e131f] border border-slate-200 dark:border-white/10 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
    <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500">
          <span class="material-symbols-outlined text-xl notranslate" translate="no">error</span>
        </div>
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">AI NDR Exception Resolution</h3>
          <p class="text-xs text-rose-400 font-mono">Attempt 1 Failed: Customer Unavailable / Door Locked</p>
        </div>
      </div>
      <button onclick="window.closeNdrModal()" class="text-slate-400 hover:text-white cursor-pointer">✕</button>
    </div>

    <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5 space-y-2 text-xs">
      <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
        <span class="material-symbols-outlined text-sm text-emerald-400 notranslate" translate="no">smart_toy</span>
        <span>Autonomous WhatsApp AI Intervention</span>
      </div>
      <p class="text-slate-600 dark:text-slate-300">
        WhatsApp bot contacted the buyer automatically at 01:42 PM. Buyer verified landmark: <em>"Opposite Metro Pillar 142, deliver to building security."</em>
      </p>
    </div>

    <div class="space-y-2 text-xs">
      <div class="font-bold text-slate-900 dark:text-white">Select Courier Action:</div>
      <div onclick="window.submitNdrAction('REATTEMPT')" class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 cursor-pointer transition-all flex items-center justify-between">
        <div>
          <div class="font-bold text-emerald-400">Reattempt Tomorrow with Updated Landmark</div>
          <div class="text-[10px] text-slate-400">Pushes instruction to BlueDart rider device directly</div>
        </div>
        <span class="material-symbols-outlined text-emerald-400">arrow_forward</span>
      </div>
      <div onclick="window.submitNdrAction('CALL_BUYER')" class="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:bg-slate-100 cursor-pointer transition-all flex items-center justify-between">
        <div>
          <div class="font-bold text-slate-800 dark:text-slate-200">Trigger High-Priority IVR Verification Call</div>
          <div class="text-[10px] text-slate-400">Automated vernacular IVR confirms exact delivery time slot</div>
        </div>
        <span class="material-symbols-outlined text-slate-400">phone</span>
      </div>
    </div>

    <div class="pt-3 border-t border-slate-200 dark:border-white/10 flex justify-end">
      <button onclick="window.closeNdrModal()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold cursor-pointer">Cancel</button>
    </div>
  </div>
</div>

<!-- ========================================================================= -->
<!-- MODAL: SMART COURIER SELECTION (#orders-courier-modal)                     -->
<!-- ========================================================================= -->
<div id="orders-courier-modal" class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm hidden items-center justify-center p-4" style="display: none;">
  <div class="bg-white dark:bg-[#0e131f] border border-slate-200 dark:border-white/10 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
    <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-indigo-500">swap_horiz</span>
        <h3 class="text-base font-bold text-slate-900 dark:text-white">Re-Allocate Courier Partner</h3>
      </div>
      <button onclick="window.closeCourierModal()" class="text-slate-400 hover:text-white cursor-pointer">✕</button>
    </div>

    <div class="space-y-2 text-xs">
      <div onclick="window.selectCourier('BLUEDART', 'BlueDart Air')" class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 cursor-pointer flex items-center justify-between">
        <div>
          <div class="font-bold text-emerald-400">BlueDart Air Express (Fastest)</div>
          <div class="text-[10px] text-slate-400">Next-Day Flight SLA • Insured</div>
        </div>
        <div class="text-right font-mono text-emerald-400 font-bold">₹68</div>
      </div>

      <div onclick="window.selectCourier('DELHIVERY', 'Delhivery Express')" class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-emerald-500/10 border border-slate-200 dark:border-white/10 cursor-pointer flex items-center justify-between">
        <div>
          <div class="font-bold text-slate-800 dark:text-slate-200">Delhivery Express Surface</div>
          <div class="text-[10px] text-slate-400">1.9 Days • Best Coverage</div>
        </div>
        <div class="text-right font-mono text-slate-400 font-bold">₹44</div>
      </div>

      <div onclick="window.selectCourier('XPRESSBEES', 'Xpressbees Surface')" class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-emerald-500/10 border border-slate-200 dark:border-white/10 cursor-pointer flex items-center justify-between">
        <div>
          <div class="font-bold text-slate-800 dark:text-slate-200">Xpressbees COD Specialist</div>
          <div class="text-[10px] text-slate-400">Lowest Cash Handling Fee</div>
        </div>
        <div class="text-right font-mono text-slate-400 font-bold">₹41</div>
      </div>
    </div>

    <div class="pt-3 border-t border-slate-200 dark:border-white/10 flex justify-end">
      <button onclick="window.closeCourierModal()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold cursor-pointer">Cancel</button>
    </div>
  </div>
</div>

<!-- ========================================================================= -->
<!-- TOAST NOTIFICATION CONTAINER                                              -->
<!-- ========================================================================= -->
<div id="seller-toast-container" class="fixed bottom-6 right-6 z-50 space-y-2 pointer-events-none"></div>

<!-- ========================================================================= -->
<!-- MASTER COMMON MODALS (FROM SELLER COCKPIT)                                -->
<!-- ========================================================================= -->
${merchantModal}
${typographyModal}
${seasonalModal}
${regionModal}
${networkModal}

<!-- ========================================================================= -->
<!-- CLIENT-SIDE LOGISTICS & REAL-TIME CONTROLLER SCRIPT                       -->
<!-- ========================================================================= -->
<script>
(function() {
  const currentStoreId = 'store_artisan_01';
  let allOrdersData = [];
  let calendarData = {};
  let currentActiveTab = 'ALL';
  let currentViewMode = 'table'; // 'table' | 'calendar'
  let activeSelectedDate = null; // 'YYYY-MM-DD'
  let currentSortBy = 'date';
  let currentSortOrder = 'desc';
  let selectedOrderIds = new Set();
  let currentDrawerOrderId = null;

  // Initialize Theme on load
  const savedTheme = localStorage.getItem('sellerhub_theme');
  if (savedTheme === 'light') {
    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
  }

  // Master Dark/Light Mode Switcher
  window.togglePlatformTheme = window.toggleDarkMode = function() {
    const isDark = document.documentElement.classList.contains('dark');
    if (isDark) {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('sellerhub_theme', 'light');
    } else {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('sellerhub_theme', 'dark');
    }
    const darkIcon = document.getElementById('mode-icon-dark');
    const lightIcon = document.getElementById('mode-icon-light');
    if (darkIcon) darkIcon.classList.toggle('hidden', !isDark);
    if (lightIcon) lightIcon.classList.toggle('hidden', isDark);
  };

  // Header Dropdowns & Popovers
  window.toggleNotificationsPopover = function() {
    const pop = document.getElementById('seller-notifications-popover');
    if (pop) pop.classList.toggle('hidden');
  };

  window.toggleExportDropdown = function() {
    const pop = document.getElementById('export-dropdown-popover');
    if (pop) pop.classList.toggle('hidden');
  };

  window.toggleCalendarPopover = function() {
    const pop = document.getElementById('orders-calendar-popover');
    if (pop) {
      pop.classList.toggle('hidden');
      if (!pop.classList.contains('hidden')) {
        renderPopoverCalendar();
      }
    }
  };

  window.toggleGraphCalendarPopover = function() {
    const pop = document.getElementById('graph-calendar-popover');
    if (pop) pop.classList.toggle('hidden');
  };

  // Close floating popovers when clicking outside
  document.addEventListener('click', function(e) {
    const exportBtn = document.getElementById('btn-export-reports-menu');
    const exportPop = document.getElementById('export-dropdown-popover');
    if (exportPop && !exportPop.contains(e.target) && exportBtn && !exportBtn.contains(e.target)) {
      exportPop.classList.add('hidden');
    }

    const calBtn = document.getElementById('btn-open-calendar-popover');
    const calPop = document.getElementById('orders-calendar-popover');
    if (calPop && !calPop.contains(e.target) && calBtn && !calBtn.contains(e.target)) {
      calPop.classList.add('hidden');
    }

    const graphCalBtn = document.getElementById('btn-graph-calendar');
    const graphCalPop = document.getElementById('graph-calendar-popover');
    if (graphCalPop && !graphCalPop.contains(e.target) && graphCalBtn && !graphCalBtn.contains(e.target)) {
      graphCalPop.classList.add('hidden');
    }

    const notifBtn = document.getElementById('seller-notif-btn');
    const notifPop = document.getElementById('seller-notifications-popover');
    if (notifPop && !notifPop.contains(e.target) && notifBtn && !notifBtn.contains(e.target)) {
      notifPop.classList.add('hidden');
    }
  });

  // Master Modals Triggers
  window.openMerchantProfileModal = function() {
    const m = document.getElementById('merchant-profile-modal');
    if (m) m.style.display = 'flex';
  };
  window.closeMerchantProfileModal = function() {
    const m = document.getElementById('merchant-profile-modal');
    if (m) m.style.display = 'none';
  };

  window.openTypographyStudioModal = function(initialTab) {
    const m = document.getElementById('typography-studio-modal');
    if (m) m.style.display = 'flex';
  };
  window.closeTypographyStudioModal = function() {
    const m = document.getElementById('typography-studio-modal');
    if (m) m.style.display = 'none';
  };

  window.openSeasonalFestivalModal = function(type) {
    const m = document.getElementById('seasonal-festival-modal');
    if (m) m.style.display = 'flex';
  };
  window.closeSeasonalFestivalModal = function() {
    const m = document.getElementById('seasonal-festival-modal');
    if (m) m.style.display = 'none';
  };

  window.openRegionModal = function() {
    const m = document.getElementById('region-modal');
    if (m) m.style.display = 'flex';
  };
  window.closeRegionModal = function() {
    const m = document.getElementById('region-modal');
    if (m) m.style.display = 'none';
  };

  window.openNetworkDiagnosticsModal = function() {
    const m = document.getElementById('network-diagnostics-modal');
    if (m) m.style.display = 'flex';
  };
  window.closeNetworkDiagnosticsModal = function() {
    const m = document.getElementById('network-diagnostics-modal');
    if (m) m.style.display = 'none';
  };

  // Typography Functions
  window.changeGlobalFontStyle = function(fontKey) {
    document.documentElement.setAttribute('data-font-family', fontKey);
    localStorage.setItem('sellerhub_font_family', fontKey);
    window.sellerShowToast('Font style set to ' + fontKey);
  };

  window.changeGlobalFontScale = function(scalePx) {
    document.documentElement.style.setProperty('--font-scale', scalePx + 'px');
    localStorage.setItem('sellerhub_font_scale', scalePx);
  };

  window.resetGlobalTypography = function() {
    document.documentElement.removeAttribute('data-font-family');
    document.documentElement.style.setProperty('--font-scale', '15.5px');
    localStorage.removeItem('sellerhub_font_family');
    localStorage.removeItem('sellerhub_font_scale');
    window.sellerShowToast('Typography reset to default.');
  };

  // Ticking Terminal Clock
  function updateTerminalClock() {
    const el = document.getElementById('top-bar-clock');
    if (!el) return;
    const now = new Date();
    el.textContent = now.toLocaleTimeString('en-IN', { hour12: false, timeZone: 'Asia/Kolkata' }) + ' IST';
  }
  setInterval(updateTerminalClock, 1000);
  updateTerminalClock();

  // Toast Notification
  window.sellerShowToast = function(msg, isSuccess = true) {
    const c = document.getElementById('seller-toast-container');
    if (!c) return;
    const t = document.createElement('div');
    t.className = 'px-4 py-2.5 rounded-2xl text-xs font-bold shadow-2xl flex items-center gap-2 transform transition-all duration-300 ' + 
      (isSuccess ? 'bg-emerald-600 text-white shadow-emerald-500/20' : 'bg-rose-600 text-white shadow-rose-500/20');
    t.innerHTML = '<span class="material-symbols-outlined text-sm">' + (isSuccess ? 'check_circle' : 'info') + '</span><span>' + msg + '</span>';
    c.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      setTimeout(() => t.remove(), 300);
    }, 2800);
  };

  // Build Filter Query Parameters
  function buildFilterQueryParams() {
    const params = new URLSearchParams();
    if (currentActiveTab && currentActiveTab !== 'ALL') params.append('status', currentActiveTab);

    const search = document.getElementById('filter-search-input')?.value?.trim();
    if (search) params.append('search', search);

    const region = document.getElementById('filter-region-select')?.value;
    if (region && region !== 'ALL') params.append('region', region);

    const city = document.getElementById('filter-city-select')?.value;
    if (city && city !== 'ALL') params.append('city', city);

    const courier = document.getElementById('filter-courier-select')?.value;
    if (courier && courier !== 'ALL') params.append('courier', courier);

    const payment = document.getElementById('filter-payment-select')?.value;
    if (payment && payment !== 'ALL') params.append('payment', payment);

    const channel = document.getElementById('filter-channel-select')?.value;
    if (channel && channel !== 'ALL') params.append('channel', channel);

    if (activeSelectedDate) params.append('date', activeSelectedDate);

    params.append('sortBy', currentSortBy);
    params.append('sortOrder', currentSortOrder);

    return params.toString();
  }

  // Silent Orders Fetcher
  window.fetchOrdersSilently = async function() {
    try {
      const qs = buildFilterQueryParams();
      const res = await fetch('/api/seller/' + currentStoreId + '/orders?' + qs);
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        allOrdersData = data.orders;
        updateTabCounts(data.counts);
        renderOrdersTable();
        renderActiveFilterChips();
      }
    } catch(e) {
      console.warn('Orders fetch error:', e);
    }
  };

  // Silent Calendar Fetcher
  window.fetchCalendarSilently = async function() {
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/orders/calendar?month=2026-10');
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && data.dailySummary) {
        calendarData = data.dailySummary;
        renderCalendarGrid();
        renderPopoverCalendar();
      }
    } catch(e) {
      console.warn('Calendar fetch error:', e);
    }
  };

  // Render Full Calendar View Grid
  function renderCalendarGrid() {
    const grid = document.getElementById('calendar-days-grid');
    if (!grid) return;

    const firstDayOfWeek = 4; // Oct 1, 2026 is Thursday
    const totalDays = 31;
    let cells = '';

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells += '<div class="h-20 p-2 bg-slate-50/30 dark:bg-black/20 opacity-40 border-r border-b border-slate-200 dark:border-white/5"></div>';
    }

    for (let d = 1; d <= totalDays; d++) {
      const dStr = (d < 10 ? '0' : '') + d;
      const dateKey = '2026-10-' + dStr;
      const dayData = calendarData[dateKey] || { count: 0, gmv: 0, statuses: {}, isFestivePeak: false };
      const isSelected = activeSelectedDate === dateKey;
      const isToday = dateKey === '2026-10-31';

      let badges = '';
      if (dayData.count > 0) {
        badges = '<div class="mt-1 px-1.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 font-mono text-[10px] font-bold flex items-center justify-between">' +
          '<span>' + dayData.count + (dayData.count === 1 ? ' Order' : ' Orders') + '</span>' +
          '<span>₹' + Number(dayData.gmv).toLocaleString('en-IN') + '</span>' +
        '</div>' +
        '<div class="flex items-center gap-1 mt-1">' +
          (dayData.statuses.delivered > 0 ? '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>' : '') +
          (dayData.statuses.shipped > 0 ? '<span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>' : '') +
          (dayData.statuses.processing > 0 ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>' : '') +
          (dayData.statuses.ndr > 0 ? '<span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span>' : '') +
        '</div>';
      }

      cells += '<div onclick="window.selectCalendarDate(\\'' + dateKey + '\\')" class="h-20 p-2 transition-all cursor-pointer group flex flex-col justify-between border-r border-b border-slate-200 dark:border-white/5 ' + 
        (isSelected ? 'ring-2 ring-emerald-500 bg-emerald-500/10' : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]') + ' bg-white dark:bg-[#121722]">' +
        '<div class="flex items-center justify-between">' +
          '<span class="font-mono text-xs font-bold ' + (isToday ? 'text-emerald-500' : 'text-slate-800 dark:text-slate-200') + '">' + d + '</span>' +
          (dayData.isFestivePeak ? '<span class="text-[9px] font-bold text-orange-400 bg-orange-500/10 px-1 rounded">Festive</span>' : '') +
          (isToday ? '<span class="text-[9px] font-bold text-emerald-500 bg-emerald-500/10 px-1 rounded">TODAY</span>' : '') +
        '</div>' +
        '<div>' + badges + '</div>' +
      '</div>';
    }

    grid.innerHTML = cells;
  }

  // Render Compact Floating Popover Calendar
  function renderPopoverCalendar() {
    const grid = document.getElementById('popover-calendar-days');
    if (!grid) return;

    const firstDayOfWeek = 4;
    const totalDays = 31;
    let cells = '';

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells += '<div class="h-8 rounded-lg bg-slate-50/20 dark:bg-white/[0.01]"></div>';
    }

    for (let d = 1; d <= totalDays; d++) {
      const dStr = (d < 10 ? '0' : '') + d;
      const dateKey = '2026-10-' + dStr;
      const dayData = calendarData[dateKey] || { count: 0, gmv: 0, isFestivePeak: false };
      const isSelected = activeSelectedDate === dateKey;
      const isToday = dateKey === '2026-10-31';

      cells += '<button onclick="window.selectCalendarDate(\\'' + dateKey + '\\')" class="h-8 rounded-lg text-xs font-mono font-bold flex items-center justify-between px-1.5 transition-all cursor-pointer ' +
        (isSelected ? 'bg-emerald-500 text-white shadow-md' : isToday ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30' : dayData.count > 0 ? 'bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-slate-200 hover:bg-emerald-500/10' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.03]') + '">' +
        '<span>' + d + '</span>' +
        (dayData.count > 0 ? '<span class="text-[9px] px-1 rounded-full ' + (isSelected ? 'bg-white text-emerald-700' : 'bg-emerald-500/20 text-emerald-400') + '">' + dayData.count + '</span>' : '') +
      '</button>';
    }

    grid.innerHTML = cells;
  }

  // Select Calendar Date
  window.selectCalendarDate = function(dateKey) {
    if (activeSelectedDate === dateKey) {
      activeSelectedDate = null;
      document.getElementById('calendar-selected-date-banner')?.classList.add('hidden');
      const btnLabel = document.getElementById('calendar-popover-btn-label');
      if (btnLabel) btnLabel.textContent = 'October 2026 Calendar ▾';
    } else {
      activeSelectedDate = dateKey;
      const banner = document.getElementById('calendar-selected-date-banner');
      const text = document.getElementById('calendar-selected-date-text');
      if (banner && text) {
        banner.classList.remove('hidden');
        text.textContent = 'Showing Orders for ' + dateKey;
      }
      const btnLabel = document.getElementById('calendar-popover-btn-label');
      if (btnLabel) btnLabel.textContent = 'Filtered: ' + dateKey + ' ▾';
    }
    renderCalendarGrid();
    renderPopoverCalendar();
    window.fetchOrdersSilently();
  };

  window.clearDateFilter = function() {
    activeSelectedDate = null;
    document.getElementById('calendar-selected-date-banner')?.classList.add('hidden');
    const btnLabel = document.getElementById('calendar-popover-btn-label');
    if (btnLabel) btnLabel.textContent = 'October 2026 Calendar ▾';
    renderCalendarGrid();
    renderPopoverCalendar();
    window.fetchOrdersSilently();
  };

  // Switch View Mode: Table vs Full Calendar
  window.switchViewMode = function(mode) {
    currentViewMode = mode;
    const tableToggle = document.getElementById('view-toggle-table');
    const calToggle = document.getElementById('view-toggle-calendar');
    const tableView = document.getElementById('orders-table-view');
    const calView = document.getElementById('orders-calendar-view');

    if (mode === 'calendar') {
      calToggle.className = 'px-3 py-1 rounded-lg font-bold bg-white dark:bg-[#1e2638] text-emerald-500 shadow-xs transition-all flex items-center gap-1.5 cursor-pointer';
      tableToggle.className = 'px-3 py-1 rounded-lg font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 cursor-pointer';
      calView.classList.remove('hidden');
      tableView.classList.remove('hidden');
      renderCalendarGrid();
    } else {
      tableToggle.className = 'px-3 py-1 rounded-lg font-bold bg-white dark:bg-[#1e2638] text-emerald-500 shadow-xs transition-all flex items-center gap-1.5 cursor-pointer';
      calToggle.className = 'px-3 py-1 rounded-lg font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 cursor-pointer';
      calView.classList.add('hidden');
      tableView.classList.remove('hidden');
    }
  };

  // Search Debounce
  let searchTimeout = null;
  window.handleSearchInput = function(val) {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      window.fetchOrdersSilently();
    }, 250);
  };

  window.handleFilterChange = function(type, val) {
    window.fetchOrdersSilently();
  };

  window.setDatePresetFilter = function(preset) {
    ['all', 'today', '7d', '14d', 'oct'].forEach(p => {
      const btn = document.getElementById('preset-' + p);
      if (btn) {
        if (p === preset.toLowerCase()) {
          btn.className = 'px-2.5 py-1 rounded-lg font-bold bg-white dark:bg-[#1e2638] text-emerald-500 shadow-xs transition-all cursor-pointer';
        } else {
          btn.className = 'px-2.5 py-1 rounded-lg font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer';
        }
      }
    });

    if (preset === 'TODAY') {
      activeSelectedDate = '2026-10-31';
    } else {
      activeSelectedDate = null;
    }
    window.fetchOrdersSilently();
  };

  window.clearAllFilters = function() {
    activeSelectedDate = null;
    const sInput = document.getElementById('filter-search-input');
    if (sInput) sInput.value = '';
    const rSel = document.getElementById('filter-region-select');
    if (rSel) rSel.value = 'ALL';
    const cSel = document.getElementById('filter-city-select');
    if (cSel) cSel.value = 'ALL';
    const crSel = document.getElementById('filter-courier-select');
    if (crSel) crSel.value = 'ALL';
    const pSel = document.getElementById('filter-payment-select');
    if (pSel) pSel.value = 'ALL';
    const chSel = document.getElementById('filter-channel-select');
    if (chSel) chSel.value = 'ALL';
    document.getElementById('calendar-selected-date-banner')?.classList.add('hidden');
    const btnLabel = document.getElementById('calendar-popover-btn-label');
    if (btnLabel) btnLabel.textContent = 'October 2026 Calendar ▾';
    window.fetchOrdersSilently();
  };

  

  // Cancel Order Modal Controllers
  window.openCancelOrderModal = function(orderId) {
    const o = allOrdersData.find(x => x.id === orderId || x.orderNumber === orderId);
    if (!o) return;
    document.getElementById('cancel-order-id').value = o.id;
    document.getElementById('cancel-modal-order-subtitle').textContent = 'Order #' + o.orderNumber + ' • ₹' + Number(o.totalAmount).toLocaleString('en-IN');
    document.getElementById('cancel-customer-name').textContent = o.customer ? o.customer.name : 'Customer';
    document.getElementById('cancel-refund-amount').textContent = '₹' + Number(o.totalAmount).toLocaleString('en-IN');
    const modal = document.getElementById('cancel-order-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.style.display = 'flex';
    }
  };

  window.closeCancelOrderModal = function() {
    const modal = document.getElementById('cancel-order-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
  };

  window.submitCancelOrderForm = async function(e) {
    if (e) e.preventDefault();
    const orderId = document.getElementById('cancel-order-id').value;
    const reason = document.getElementById('cancel-reason-select').value;
    const customReason = document.getElementById('cancel-custom-notes').value;
    const autoRestock = document.getElementById('cancel-auto-restock').checked;
    const notifyCustomer = document.getElementById('cancel-notify-customer').checked;
    const refundModeEl = document.querySelector('input[name="refundMode"]:checked');
    const refundMode = refundModeEl ? refundModeEl.value : 'UPI_INSTANT';

    const btn = document.getElementById('btn-confirm-cancel');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span><span>Processing...</span>';
    }

    try {
      const res = await fetch('/api/seller/orders/' + encodeURIComponent(orderId) + '/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, customReason, autoRestock, notifyCustomer, refundMode })
      });
      const data = await res.json();
      if (data.success && data.order) {
        // Update local memory
        const idx = allOrdersData.findIndex(x => x.id === orderId || x.orderNumber === orderId);
        if (idx !== -1) {
          allOrdersData[idx] = data.order;
        }
        window.closeCancelOrderModal();
        window.closeOrderDrawer();
        applyFilters();
        updateCancelledTelemetry();
        window.sellerShowToast(data.message || 'Order successfully cancelled and refund initiated!', 'check_circle');
      } else {
        alert(data.error || 'Failed to cancel order');
      }
    } catch (err) {
      console.error('Cancel order error:', err);
      alert('Network error while cancelling order.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">cancel</span><span>Confirm Cancellation</span>';
      }
    }
  };

  async function updateCancelledTelemetry() {
    try {
      const res = await fetch('/api/seller/orders/cancelled');
      if (res.ok) {
        const d = await res.json();
        const cntEl = document.getElementById('metric-cancelled-count');
        const refEl = document.getElementById('metric-cancelled-refunds');
        const rateEl = document.getElementById('metric-cancelled-rate');
        const tabEl = document.getElementById('tab-count-cancelled');
        if (cntEl) cntEl.textContent = d.count;
        if (refEl) refEl.textContent = '₹' + Number(d.totalRefunded).toLocaleString('en-IN') + ' Refunded';
        if (rateEl) rateEl.textContent = d.cancellationRate + '% Rate';
        if (tabEl) tabEl.textContent = d.count;
      }
    } catch (e) {
      // silent background failure
    }
  }

  // Periodic silent telemetry sync every 25 seconds
  setInterval(updateCancelledTelemetry, 25000);

  window.filterOrdersByTab = function(status, btn) {
    currentActiveTab = status;
    document.querySelectorAll('.order-tab-btn').forEach(b => {
      b.className = 'order-tab-btn px-3 py-1.5 rounded-xl font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap';
    });
    if (btn) {
      btn.className = 'order-tab-btn px-3 py-1.5 rounded-xl font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 transition-all flex items-center gap-1.5 whitespace-nowrap';
    }
    window.fetchOrdersSilently();
  };

  function updateTabCounts(counts) {
    if (!counts) return;
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val || 0;
    };
    setTxt('tab-count-all', counts.all);
    setTxt('tab-count-processing', counts.processing);
    setTxt('tab-count-shipped', counts.shipped);
    setTxt('tab-count-ofd', counts.outForDelivery);
    setTxt('tab-count-delivered', counts.delivered);
    setTxt('tab-count-ndr', counts.ndrPending);
    setTxt('tab-count-rto', counts.rtoInitiated);
      setTxt('tab-count-cancelled', counts.cancelled || allOrdersData.filter(x => x.orderStatus === 'CANCELLED').length);
  }

  // Active Filter Chips
  function renderActiveFilterChips() {
    const c = document.getElementById('filter-chips-container');
    if (!c) return;

    const chips = [];
    const search = document.getElementById('filter-search-input')?.value?.trim();
    if (search) chips.push({ label: 'Search: "' + search + '"', clear: () => { document.getElementById('filter-search-input').value = ''; window.fetchOrdersSilently(); } });

    const region = document.getElementById('filter-region-select')?.value;
    if (region && region !== 'ALL') chips.push({ label: 'Region: ' + region, clear: () => { document.getElementById('filter-region-select').value = 'ALL'; window.fetchOrdersSilently(); } });

    const city = document.getElementById('filter-city-select')?.value;
    if (city && city !== 'ALL') chips.push({ label: 'City: ' + city, clear: () => { document.getElementById('filter-city-select').value = 'ALL'; window.fetchOrdersSilently(); } });

    const courier = document.getElementById('filter-courier-select')?.value;
    if (courier && courier !== 'ALL') chips.push({ label: 'Courier: ' + courier, clear: () => { document.getElementById('filter-courier-select').value = 'ALL'; window.fetchOrdersSilently(); } });

    const payment = document.getElementById('filter-payment-select')?.value;
    if (payment && payment !== 'ALL') chips.push({ label: 'Payment: ' + payment, clear: () => { document.getElementById('filter-payment-select').value = 'ALL'; window.fetchOrdersSilently(); } });

    const channel = document.getElementById('filter-channel-select')?.value;
    if (channel && channel !== 'ALL') chips.push({ label: 'Channel: ' + channel, clear: () => { document.getElementById('filter-channel-select').value = 'ALL'; window.fetchOrdersSilently(); } });

    if (activeSelectedDate) {
      chips.push({ label: 'Date: ' + activeSelectedDate, clear: () => window.clearDateFilter() });
    }

    if (chips.length === 0) {
      c.classList.add('hidden');
      c.innerHTML = '';
      return;
    }

    c.classList.remove('hidden');
    c.innerHTML = '<span class="text-slate-400 font-bold uppercase tracking-wider text-[10px]">ACTIVE FILTERS:</span>' +
      chips.map((chip, idx) => '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/25">' +
        '<span>' + chip.label + '</span>' +
        '<button onclick="window._chipsClear(' + idx + ')" class="hover:text-white cursor-pointer">✕</button>' +
      '</span>').join('') +
      '<button onclick="window.clearAllFilters()" class="text-xs font-bold text-rose-500 hover:underline ml-2 cursor-pointer">Clear All</button>';

    window._activeChips = chips;
  }

  window._chipsClear = function(idx) {
    if (window._activeChips && window._activeChips[idx]) {
      window._activeChips[idx].clear();
    }
  };

  // Sorting & Custom Dropdown Handler
  window.toggleCustomSortDropdown = function(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('table-sort-menu');
    const chevron = document.getElementById('table-sort-chevron-icon');
    const trigger = document.getElementById('table-sort-trigger-btn');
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

  window.selectCustomSortOption = function(val, label) {
    const labelEl = document.getElementById('table-sort-active-label');
    if (labelEl) labelEl.textContent = label;

    const sel = document.getElementById('table-sort-select');
    if (sel && sel.value !== val) {
      sel.value = val;
    }

    // Update active highlight and checkmark
    document.querySelectorAll('#table-sort-menu .sort-option-btn').forEach(btn => {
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
    const menu = document.getElementById('table-sort-menu');
    const chevron = document.getElementById('table-sort-chevron-icon');
    const trigger = document.getElementById('table-sort-trigger-btn');
    if (menu) {
      menu.classList.remove('opacity-100', 'scale-100');
      menu.classList.add('opacity-0', 'scale-95');
      setTimeout(() => menu.classList.add('hidden'), 150);
    }
    if (chevron) chevron.classList.remove('rotate-180');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');

    // Trigger existing sort pipeline
    window.handleSortChange(val);
  };

  window.handleSortChange = function(val) {
    const parts = val.split('_');
    currentSortBy = parts[0];
    currentSortOrder = parts[1] || 'desc';

    // Sync custom button label if triggered programmatically
    const sel = document.getElementById('table-sort-select');
    if (sel) {
      const opt = sel.options[sel.selectedIndex];
      const label = opt ? opt.textContent : val;
      const labelEl = document.getElementById('table-sort-active-label');
      if (labelEl) labelEl.textContent = label;
      document.querySelectorAll('#table-sort-menu .sort-option-btn').forEach(btn => {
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

    window.fetchOrdersSilently();
  };

  // Sync listener: if anything modifies table-sort-select directly
  document.addEventListener('DOMContentLoaded', function() {
    const tableSortSelectEl = document.getElementById('table-sort-select');
    if (tableSortSelectEl) {
      tableSortSelectEl.addEventListener('change', function() {
        const val = this.value;
        const opt = this.options[this.selectedIndex];
        const label = opt ? opt.textContent : val;
        const labelEl = document.getElementById('table-sort-active-label');
        if (labelEl) labelEl.textContent = label;

        document.querySelectorAll('#table-sort-menu .sort-option-btn').forEach(btn => {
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
      });
    }

    // Click outside to close custom sort menu
    document.addEventListener('click', function(e) {
      const container = document.getElementById('table-sort-dropdown-container');
      const menu = document.getElementById('table-sort-menu');
      const chevron = document.getElementById('table-sort-chevron-icon');
      const trigger = document.getElementById('table-sort-trigger-btn');
      if (container && !container.contains(e.target) && menu && !menu.classList.contains('hidden')) {
        menu.classList.remove('opacity-100', 'scale-100');
        menu.classList.add('opacity-0', 'scale-95');
        setTimeout(() => menu.classList.add('hidden'), 150);
        if (chevron) chevron.classList.remove('rotate-180');
        if (trigger) trigger.setAttribute('aria-expanded', 'false');
      }
    });
  });

  window.toggleHeaderSort = function(col) {
    if (currentSortBy === col) {
      currentSortOrder = currentSortOrder === 'asc' ? 'desc' : 'asc';
    } else {
      currentSortBy = col;
      currentSortOrder = col === 'amount' ? 'desc' : 'asc';
    }
    const icon = document.getElementById('sort-icon-' + col);
    if (icon) icon.textContent = currentSortOrder === 'asc' ? '▲' : '▼';
    window.fetchOrdersSilently();
  };

  // Render Orders Table
  function renderOrdersTable() {
    const tbody = document.getElementById('orders-table-tbody');
    if (!tbody) return;

    const showingEl = document.getElementById('table-showing-telemetry');
    if (showingEl) showingEl.textContent = 'Showing ' + allOrdersData.length + ' orders';

    if (allOrdersData.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center py-10 text-slate-400">No orders match the selected filters. <button onclick="window.clearAllFilters()" class="text-emerald-500 underline font-bold ml-1 cursor-pointer">Clear Filters</button></td></tr>';
      return;
    }

    tbody.innerHTML = allOrdersData.map(o => {
      const isSelected = selectedOrderIds.has(o.id);
      
      let statusPill = '';
      if (o.orderStatus === 'PROCESSING') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">Ready to Ship</span>';
      } else if (o.orderStatus === 'SHIPPED') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">In Transit</span>';
      } else if (o.orderStatus === 'OUT_FOR_DELIVERY') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">Out for Delivery</span>';
      } else if (o.orderStatus === 'DELIVERED') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">Delivered</span>';
      } else if (o.orderStatus === 'NDR_PENDING') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20 animate-pulse">NDR Action</span>';
      } else if (o.orderStatus === 'RTO_INITIATED') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">RTO Initiated</span>';
      } else if (o.orderStatus === 'CANCELLED') {
        const reason = (o.cancellationDetails && o.cancellationDetails.reason) || 'CUSTOMER_REQUEST';
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20">Cancelled: ' + reason.replace(/_/g, ' ') + '</span>';
      }

      const carrier = o.logistics?.carrier || 'BlueDart Air';
      const awb = o.logistics?.awbNumber || 'PENDING';
      const firstItem = (o.items && o.items[0]) || { title: 'Royal Heritage Artifact', quantity: 1 };
      const isCod = o.paymentMethod === 'COD';
      const dateFormatted = new Date(o.createdAt || Date.now()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

      return '<tr class="order-table-row hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">' +
        '<td class="py-3 px-3">' +
          '<input type="checkbox" onchange="window.toggleOrderSelection(\\'' + o.id + '\\', this.checked)" ' + (isSelected ? 'checked' : '') + ' class="rounded border-slate-300 dark:border-white/20 text-emerald-500 focus:ring-emerald-500 cursor-pointer"/>' +
        '</td>' +
        '<td class="py-3 px-3">' +
          '<div class="font-mono font-bold text-slate-900 dark:text-white cursor-pointer hover:text-emerald-500 flex items-center gap-1 group" onclick="window.openOrderDrawer(\\'' + o.id + '\\')" title="Click to view full order drawer">' +
            '<span>#' + o.orderNumber + '</span>' +
            '<span class="material-symbols-outlined text-xs text-slate-400 group-hover:text-emerald-500">open_in_new</span>' +
          '</div>' +
          '<div class="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400">' +
            '<span>' + dateFormatted + '</span>' +
            '<span>•</span>' +
            '<span class="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-white/5 font-mono font-bold">' + (o.channel || 'D2C') + '</span>' +
          '</div>' +
        '</td>' +
        '<td class="py-3 px-3">' +
          '<div class="font-bold text-slate-900 dark:text-white">' + o.customer.name + '</div>' +
          '<div class="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">' +
            '<span>' + o.customer.city + ', ' + o.customer.state + '</span>' +
            '<span class="px-1 rounded text-[9px] font-mono bg-indigo-500/10 text-indigo-400">' + (o.region || o.customer.region || 'NORTH') + '</span>' +
          '</div>' +
        '</td>' +
        '<td class="py-3 px-3">' +
          '<div class="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px] flex items-center gap-1.5" title="' + firstItem.title + '">' + 
    '<span>' + firstItem.title + '</span>' + 
    (firstItem.productId && ['prod_tanjore_01', 'prod_muga_silk_01', 'prod_sandalwood_01'].includes(firstItem.productId) ? '<span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 whitespace-nowrap">⚠️ Low Stock</span>' : '') +
  '</div>' +
          '<div class="text-[10px] text-slate-400">Qty: ' + firstItem.quantity + (o.items.length > 1 ? ' (+' + (o.items.length - 1) + ' more)' : '') + '</div>' +
        '</td>' +
        '<td class="py-3 px-3">' +
          '<div class="font-mono font-bold text-slate-900 dark:text-white">₹' + Number(o.totalAmount).toLocaleString('en-IN') + '</div>' +
          '<div class="text-[10px] font-medium ' + (isCod ? 'text-amber-500' : 'text-emerald-500') + '">' +
            (isCod ? 'COD (Verified)' : 'Prepaid UPI') +
          '</div>' +
        '</td>' +
        '<td class="py-3 px-3">' +
          '<div class="font-bold text-slate-900 dark:text-white text-[11px]">' + carrier + '</div>' +
          '<div class="flex items-center gap-1 mt-0.5">' +
            '<span class="font-mono text-[10px] text-cyan-400 bg-cyan-500/10 px-1.5 py-0.2 rounded">' + awb + '</span>' +
            '<button onclick="window.copyToClipboard(\\'' + awb + '\\', \\'AWB copied!\\')" class="text-slate-400 hover:text-white cursor-pointer" title="Copy AWB">' +
              '<span class="material-symbols-outlined text-xs notranslate" translate="no">content_copy</span>' +
            '</button>' +
          '</div>' +
        '</td>' +
        '<td class="py-3 px-3">' + statusPill + '</td>' +
        '<td class="py-3 px-3 text-right">' +
          '<div class="flex items-center justify-end gap-1.5">' +
            '<button onclick="window.openTrackingModal(\\'' + o.id + '\\')" title="Live GPS Tracking" class="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-cyan-500/20 text-slate-600 dark:text-slate-300 hover:text-cyan-400 transition-all cursor-pointer">' +
              '<span class="material-symbols-outlined text-sm notranslate" translate="no">near_me</span>' +
            '</button>' +
            '<button onclick="window.openLabelModal(\\'' + o.id + '\\')" title="Print 4x6 Thermal Label" class="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-600 dark:text-slate-300 hover:text-emerald-500 transition-all cursor-pointer">' +
              '<span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>' +
            '</button>' +
            '<button onclick="window.openCourierModal(\\'' + o.id + '\\')" title="Re-assign Courier" class="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-indigo-500/20 text-slate-600 dark:text-slate-300 hover:text-indigo-400 transition-all cursor-pointer">' +
              '<span class="material-symbols-outlined text-sm notranslate" translate="no">swap_horiz</span>' +
            '</button>' +
            (o.orderStatus === 'NDR_PENDING' ? '<button onclick="window.openNdrModal(\\'' + o.id + '\\')" title="Resolve NDR Doorstep" class="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 transition-all cursor-pointer"><span class="material-symbols-outlined text-sm notranslate" translate="no">warning</span></button>' : '') +
          '</div>' +
        '</td>' +
      '</tr>';
    }).join('');
  }

  // Checkbox selection
  window.toggleSelectAllOrders = function(checked) {
    if (checked) {
      allOrdersData.forEach(o => selectedOrderIds.add(o.id));
    } else {
      selectedOrderIds.clear();
    }
    renderOrdersTable();
  };

  window.toggleOrderSelection = function(id, checked) {
    if (checked) selectedOrderIds.add(id);
    else selectedOrderIds.delete(id);
  };

  window.copyToClipboard = function(text, successMsg) {
    navigator.clipboard.writeText(text).then(() => {
      window.sellerShowToast(successMsg);
    });
  };

  // Quick-View Slide-Over Drawer
  window.openOrderDrawer = function(orderId) {
    currentDrawerOrderId = orderId;
    const order = allOrdersData.find(o => o.id === orderId) || (calendarData && Object.values(calendarData).flatMap(d => d.ordersList || []).find(o => o.id === orderId));
    if (!order) return;

    const drawer = document.getElementById('order-detail-drawer');
    const backdrop = document.getElementById('order-detail-backdrop');
    const panel = document.getElementById('order-detail-panel');
    if (!drawer || !backdrop || !panel) return;

    document.getElementById('drawer-order-number').textContent = '#' + (order.orderNumber || order.id);
    document.getElementById('drawer-order-date').textContent = 'Placed on ' + new Date(order.createdAt || Date.now()).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    
    const cust = order.customer || {};
    document.getElementById('drawer-customer-name').textContent = cust.name || order.customerName || 'Customer';
    document.getElementById('drawer-customer-phone').textContent = cust.phone || '+91 98220 11223';
    document.getElementById('drawer-customer-address').textContent = (cust.address || 'Standard Delivery Address') + ', ' + (cust.city || order.city || 'Mumbai') + ', ' + (cust.state || 'Maharashtra') + ' - ' + (cust.pincode || '400001');
    document.getElementById('drawer-customer-region').textContent = (order.region || cust.region || 'NORTH') + ' REGION';

    const log = order.logistics || {};
    document.getElementById('drawer-courier-name').textContent = log.carrier || order.carrier || 'BlueDart Air';
    document.getElementById('drawer-awb-number').textContent = log.awbNumber || 'BD992817462';
    
    const isCod = order.paymentMethod === 'COD';
    document.getElementById('drawer-payment-method').textContent = isCod ? 'Cash on Delivery (Verified)' : 'Prepaid UPI (Zero RTO)';
    document.getElementById('drawer-payment-method').className = isCod ? 'font-bold text-amber-500' : 'font-bold text-emerald-500';
    
    const amt = Number(order.totalAmount || order.amount || 2499);
    const subtotal = Math.round(amt / 1.18 * 100) / 100;
    const gst = Math.round((amt - subtotal) * 100) / 100;
    document.getElementById('drawer-subtotal').textContent = '₹' + subtotal.toLocaleString('en-IN');
    document.getElementById('drawer-gst').textContent = '₹' + gst.toLocaleString('en-IN');
    document.getElementById('drawer-total-amount').textContent = '₹' + amt.toLocaleString('en-IN');

    // Populate items without NaN
    const itemsContainer = document.getElementById('drawer-items-list');
    if (itemsContainer) {
      const items = order.items && order.items.length > 0 ? order.items : [{ title: 'Royal Heritage Brass Diya (12 Inch)', quantity: 1, unitPrice: amt }];
      itemsContainer.innerHTML = items.map(function(it) {
        const itemVal = Number(it.totalPrice || (it.unitPrice ? it.unitPrice * it.quantity : 0) || it.price || amt);
        return '<div class="flex items-center justify-between p-3 rounded-xl bg-slate-100/60 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5">' +
          '<div class="flex items-center gap-2.5">' +
            '<div class="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">' +
              '<span class="material-symbols-outlined text-base notranslate" translate="no">package_2</span>' +
            '</div>' +
            '<div>' +
              '<div class="font-bold text-slate-800 dark:text-slate-200 text-xs">' + it.title + '</div>' +
              '<div class="text-[10px] text-slate-400">Qty: ' + it.quantity + ' • SKU: SKU-AC-2026</div>' +
            '</div>' +
          '</div>' +
          '<div class="text-right font-mono font-bold text-slate-900 dark:text-white text-xs">' +
            '₹' + itemVal.toLocaleString('en-IN') +
          '</div>' +
        '</div>';
      }).join('');
    }

    // Slide in
    drawer.classList.remove('pointer-events-none');
    backdrop.classList.remove('opacity-0', 'pointer-events-none');
    backdrop.classList.add('opacity-100', 'pointer-events-auto');
    panel.classList.remove('translate-x-full');
    panel.classList.add('translate-x-0');
  };

  window.closeOrderDrawer = function() {
    const drawer = document.getElementById('order-detail-drawer');
    const backdrop = document.getElementById('order-detail-backdrop');
    const panel = document.getElementById('order-detail-panel');
    if (!drawer || !backdrop || !panel) return;

    backdrop.classList.remove('opacity-100', 'pointer-events-auto');
    backdrop.classList.add('opacity-0', 'pointer-events-none');
    panel.classList.remove('translate-x-0');
    panel.classList.add('translate-x-full');
    setTimeout(() => {
      drawer.classList.add('pointer-events-none');
    }, 300);
  };

  // Modals for Actions
  window.openTrackingModal = function(id) {
    const m = document.getElementById('orders-tracking-modal');
    if (m) m.style.display = 'flex';
  };
  window.closeTrackingModal = function() {
    const m = document.getElementById('orders-tracking-modal');
    if (m) m.style.display = 'none';
  };

  
  // =========================================================================
  // UNIVERSAL PRINT & PREVIEW CONTROLLER
  // =========================================================================
  let currentPrintOrderId = null;
  let currentPrintMode = 'label'; // 'label' | 'manifest' | 'invoice'

  window.openPrintPreviewModal = function(orderId, mode) {
    currentPrintOrderId = orderId || (allOrdersData[0] ? allOrdersData[0].id : null);
    currentPrintMode = mode || 'label';
    const modal = document.getElementById('order-print-preview-modal');
    if (modal) {
      modal.style.display = 'flex';
      modal.classList.remove('hidden');
    }
    renderPrintPreviewContent();
    const modeLabel = currentPrintMode === 'label' ? '4x6" Thermal Label' : (currentPrintMode === 'manifest' ? 'Carrier Pickup Manifest' : 'GST Tax Invoice');
    window.sellerShowToast('Print preview generated for ' + modeLabel, true);
  };

  window.openLabelModal = function(id) {
    window.openPrintPreviewModal(id, 'label');
  };

  window.closePrintPreviewModal = function() {
    const modal = document.getElementById('order-print-preview-modal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
  };
  window.closeLabelModal = window.closePrintPreviewModal;

  window.switchPrintMode = function(mode) {
    currentPrintMode = mode;
    renderPrintPreviewContent();
  };

  window.executePrintFromModal = function() {
    window.print();
    window.sellerShowToast('Dispatching document to printer spooler...', true);
  };

  window.triggerBulkManifestModal = function() {
    window.openPrintPreviewModal(null, 'manifest');
  };

  window.triggerBulkAwbModal = function() {
    window.openPrintPreviewModal(null, 'label');
  };

  function renderPrintPreviewContent() {
    const area = document.getElementById('print-modal-document-area');
    const subtitle = document.getElementById('print-modal-subtitle');
    if (!area) return;

    // Update Tab Styles
    ['label', 'manifest', 'invoice'].forEach(m => {
      const btn = document.getElementById('print-tab-' + m);
      if (btn) {
        if (m === currentPrintMode) {
          btn.className = 'px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5';
        } else {
          btn.className = 'px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5';
        }
      }
    });

    const isSelectedOnly = selectedOrderIds.size > 0;
    const targetOrders = isSelectedOnly 
      ? allOrdersData.filter(o => selectedOrderIds.has(o.id))
      : allOrdersData;
    const singleOrder = allOrdersData.find(o => o.id === currentPrintOrderId) || targetOrders[0] || allOrdersData[0];

    if (!singleOrder) {
      area.innerHTML = '<div class="p-8 text-center text-slate-500">No orders available for print preview.</div>';
      return;
    }

    if (subtitle) {
      subtitle.textContent = currentPrintMode === 'manifest' 
        ? \`Consolidated Pickup Manifest • \${targetOrders.length} Consignments\` 
        : \`Order #\${singleOrder.orderNumber || singleOrder.id} • \${singleOrder.logistics?.carrier || 'BlueDart Air'}\`;
    }

    if (currentPrintMode === 'label') {
      // 4x6" Thermal Shipping Label View
      const o = singleOrder;
      const c = o.customer || {};
      const log = o.logistics || {};
      const isCod = o.paymentMethod === 'COD';
      const items = o.items || [];

      area.innerHTML = \`
        <div class="max-w-[420px] mx-auto border-4 border-black p-4 font-mono text-black bg-white space-y-3">
          <!-- Carrier Header -->
          <div class="flex justify-between items-start border-b-2 border-black pb-2">
            <div>
              <div class="font-black text-lg tracking-tight">\${log.carrier || 'BLUEDART AIR EXPRESS'}</div>
              <div class="text-[10px] font-bold">Standard 203 DPI Thermal Label</div>
              <div class="text-[10px]">Merchant: ArtisanCrafts by Priya (MH)</div>
            </div>
            <div class="text-right">
              <span class="inline-block px-2 py-0.5 border-2 border-black font-black text-xs \${isCod ? 'bg-amber-100' : 'bg-green-100'}">\${isCod ? 'CASH ON DELIVERY' : 'PREPAID'}</span>
              <div class="text-[9px] font-bold mt-1">HUB: BOM-AIR-01</div>
            </div>
          </div>

          <!-- Barcode Area -->
          <div class="text-center py-2 border-b-2 border-black bg-slate-50">
            <div class="text-[13px] tracking-[0.25em] font-black uppercase">|||| | ||||| |||| |||||| |||| | ||||| ||||</div>
            <div class="font-black text-base tracking-widest mt-0.5">\${log.awbNumber || 'BD992817462'}</div>
            <div class="text-[9px] text-slate-600 font-sans">AWB / Air Waybill Number</div>
          </div>

          <!-- Destination Shipping Address -->
          <div class="border-b-2 border-black pb-2 text-xs">
            <div class="font-black text-[10px] text-slate-600 uppercase">Deliver To:</div>
            <div class="font-black text-sm">\${c.name || o.customerName || 'Aarav Deshmukh'}</div>
            <div class="leading-tight text-[11px] mt-0.5">\${c.address || 'Flat 402, Lotus Towers, Andheri West'}</div>
            <div class="font-bold text-[11px]">\${c.city || o.city || 'Mumbai'}, \${c.state || 'Maharashtra'} - <span class="text-base font-black bg-yellow-200 px-1">\${c.pincode || '400053'}</span></div>
            <div class="font-bold text-[11px] mt-1">Phone: \${c.phone || '+91 98220 11223'}</div>
          </div>

          <!-- Order Content & Financial Breakdown -->
          <div class="border-b-2 border-black pb-2 text-[10px]">
            <div class="flex justify-between font-bold pb-1 border-b border-black">
              <span>Item Description</span>
              <span>Qty</span>
            </div>
            \${items.map(it => \`
              <div class="flex justify-between py-0.5">
                <span class="truncate max-w-[280px]">\${it.title || 'Artisan Handcrafted Product'}</span>
                <span class="font-bold">\${it.quantity || 1}</span>
              </div>
            \`).join('')}
          </div>

          <!-- COD Collectible or Prepaid Details -->
          <div class="flex justify-between items-center text-xs pt-1">
            <div>
              <div class="text-[9px] uppercase font-bold">Collect Amount:</div>
              <div class="font-black text-base">\${isCod ? '₹' + Number(o.totalAmount || 0).toLocaleString('en-IN') : '₹0.00 (PAID)'}</div>
            </div>
            <div class="text-right text-[10px]">
              <div>Weight: <strong>\${o.weightGrams ? (o.weightGrams/1000).toFixed(2) + ' kg' : '0.85 kg'}</strong></div>
              <div>Routing: <strong>\${o.region || 'NORTH'} ZONE</strong></div>
            </div>
          </div>

          <!-- Footer Routing Barcode -->
          <div class="border-t-2 border-black pt-2 text-center text-[8px] text-slate-500">
            <div>If undelivered return to: ArtisanCrafts, Moradabad Crafts Corridor, UP - 244001</div>
            <div class="font-mono text-[9px] font-bold mt-0.5">ORDER ID: \${o.orderNumber || o.id} • SLA: AIR PRIORITY</div>
          </div>
        </div>
      \`;

    } else if (currentPrintMode === 'manifest') {
      // Carrier Pickup Manifest View
      const totalAmount = targetOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
      const totalCodAmount = targetOrders.filter(o => o.paymentMethod === 'COD').reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

      area.innerHTML = \`
        <div class="p-4 font-sans text-black bg-white space-y-4">
          <!-- Manifest Header -->
          <div class="flex justify-between items-start border-b-2 border-slate-900 pb-3">
            <div>
              <h2 class="text-xl font-black uppercase tracking-tight">AIR EXPRESS CARRIER HANDOVER MANIFEST</h2>
              <div class="text-xs text-slate-600 mt-1">Merchant: <strong>ArtisanCrafts by Priya</strong> • GSTIN: <strong>27AABCU9603R1ZM</strong></div>
              <div class="text-xs text-slate-600">Dispatch Facility: Hub-West, Moradabad / Mumbai</div>
            </div>
            <div class="text-right text-xs">
              <div>Manifest Date: <strong>\${new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' })}</strong></div>
              <div>Generated Time: <strong>\${new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</strong></div>
              <div class="font-mono font-bold text-emerald-700 mt-1">MANIFEST-REF: MNF-\${Date.now().toString().slice(-6)}</div>
            </div>
          </div>

          <!-- Summary Metric Strip -->
          <div class="grid grid-cols-4 gap-3 p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs">
            <div>
              <div class="text-[10px] text-slate-500 uppercase font-bold">Total Shipments</div>
              <div class="text-base font-black text-slate-900">\${targetOrders.length} Packages</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-500 uppercase font-bold">Total Gross Weight</div>
              <div class="text-base font-black text-slate-900">\${(targetOrders.length * 0.85).toFixed(2)} kg</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-500 uppercase font-bold">COD Remittance Total</div>
              <div class="text-base font-black text-amber-600">₹\${totalCodAmount.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-500 uppercase font-bold">Logistics Partners</div>
              <div class="text-base font-black text-slate-900">BlueDart &amp; Delhivery</div>
            </div>
          </div>

          <!-- Manifest Orders Table -->
          <table class="w-full text-left border-collapse text-xs border border-slate-300 mt-2">
            <thead>
              <tr class="bg-slate-100 text-[10px] uppercase font-bold text-slate-700 border-b border-slate-300">
                <th class="p-2 border-r border-slate-300 w-8">#</th>
                <th class="p-2 border-r border-slate-300">Order ID</th>
                <th class="p-2 border-r border-slate-300">AWB Tracking No</th>
                <th class="p-2 border-r border-slate-300">Consignee &amp; Destination</th>
                <th class="p-2 border-r border-slate-300">Carrier</th>
                <th class="p-2 border-r border-slate-300 text-center">Mode</th>
                <th class="p-2 border-r border-slate-300 text-right">Collect Cash</th>
                <th class="p-2 text-center">Sign / Scan</th>
              </tr>
            </thead>
            <tbody>
              \${targetOrders.map((o, idx) => {
                const c = o.customer || {};
                const log = o.logistics || {};
                const isCod = o.paymentMethod === 'COD';
                return \`
                  <tr class="border-b border-slate-200">
                    <td class="p-2 border-r border-slate-300 font-mono text-[11px]">\${idx + 1}</td>
                    <td class="p-2 border-r border-slate-300 font-mono font-bold text-[11px]">\${o.orderNumber || o.id}</td>
                    <td class="p-2 border-r border-slate-300 font-mono text-[11px]">
                      <div>\${log.awbNumber || 'BD992817462'}</div>
                      <div class="text-[8px] text-slate-400">||||||||||||||||||</div>
                    </td>
                    <td class="p-2 border-r border-slate-300">
                      <div class="font-bold">\${c.name || o.customerName || 'Customer'}</div>
                      <div class="text-[10px] text-slate-600">\${c.city || o.city || 'Mumbai'} - \${c.pincode || '400053'}</div>
                    </td>
                    <td class="p-2 border-r border-slate-300 font-semibold">\${log.carrier || o.carrier || 'BlueDart Air'}</td>
                    <td class="p-2 border-r border-slate-300 text-center font-bold text-[10px]">
                      <span class="\${isCod ? 'text-amber-700 bg-amber-50' : 'text-emerald-700 bg-emerald-50'} px-1.5 py-0.5 rounded">\${isCod ? 'COD' : 'PREPAID'}</span>
                    </td>
                    <td class="p-2 border-r border-slate-300 text-right font-mono font-bold">
                      \${isCod ? '₹' + Number(o.totalAmount || 0).toLocaleString('en-IN') : '₹0.00'}
                    </td>
                    <td class="p-2 text-center text-[10px] text-slate-400">
                      [ &nbsp; &nbsp; OK &nbsp; &nbsp; ]
                    </td>
                  </tr>
                \`;
              }).join('')}
            </tbody>
          </table>

          <!-- Signatures & Acceptance Box -->
          <div class="grid grid-cols-2 gap-8 pt-6 border-t-2 border-slate-900 text-xs">
            <div class="border border-slate-300 p-4 rounded-xl space-y-3">
              <div class="font-bold text-slate-700 uppercase text-[10px]">Dispatching Merchant Handover:</div>
              <div class="h-12 border-b border-dashed border-slate-400"></div>
              <div class="flex justify-between text-[11px] text-slate-600">
                <span>Authorized Signatory: <strong>Priya Sharma</strong></span>
                <span>Stamp / Seal</span>
              </div>
            </div>
            <div class="border border-slate-300 p-4 rounded-xl space-y-3">
              <div class="font-bold text-slate-700 uppercase text-[10px]">Courier Pickup Executive Acceptance:</div>
              <div class="h-12 border-b border-dashed border-slate-400"></div>
              <div class="flex justify-between text-[11px] text-slate-600">
                <span>Driver Name / Emp ID: ________________</span>
                <span>OTP Verified: <strong>381942</strong></span>
              </div>
            </div>
          </div>
        </div>
      \`;

    } else if (currentPrintMode === 'invoice') {
      // GST Tax Invoice View
      const o = singleOrder;
      const c = o.customer || {};
      const amt = Number(o.totalAmount || 0);
      const subtotal = Math.round(amt / 1.18 * 100) / 100;
      const gst = Math.round((amt - subtotal) * 100) / 100;
      const cgst = Math.round(gst / 2 * 100) / 100;
      const sgst = cgst;
      const items = o.items || [];

      area.innerHTML = \`
        <div class="p-4 font-sans text-black bg-white space-y-4">
          <!-- Invoice Header -->
          <div class="flex justify-between items-start border-b-2 border-slate-900 pb-3">
            <div>
              <div class="text-[10px] uppercase font-bold text-emerald-700">Tax Invoice / Bill of Supply</div>
              <h2 class="text-xl font-black">ArtisanCrafts by Priya</h2>
              <div class="text-xs text-slate-600 leading-relaxed mt-0.5">
                42, Moradabad Metal Craft Hub, Rampur Road, UP - 244001<br/>
                GSTIN: <strong>27AABCU9603R1ZM</strong> • PAN: <strong>AABCU9603R</strong><br/>
                Email: priya@artisancrafts.in • Phone: +91 98220 11223
              </div>
            </div>
            <div class="text-right text-xs">
              <div class="font-black text-sm">INVOICE #: INV-2026-\${o.orderNumber ? o.orderNumber.replace(/[^0-9]/g, '').slice(-5) : '48291'}</div>
              <div>Invoice Date: <strong>\${new Date(o.createdAt || Date.now()).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</strong></div>
              <div>Order Reference: <strong>\${o.orderNumber || o.id}</strong></div>
              <div class="mt-2 text-center inline-block p-1 bg-slate-100 border border-slate-300 text-[9px] font-mono">
                [ QR / IRN e-Invoice Validated ]
              </div>
            </div>
          </div>

          <!-- Bill To & Ship To Details -->
          <div class="grid grid-cols-2 gap-4 text-xs border border-slate-200 p-3 rounded-xl bg-slate-50">
            <div>
              <div class="text-[10px] uppercase font-bold text-slate-500">Billed To (Customer):</div>
              <div class="font-bold text-sm">\${c.name || o.customerName || 'Aarav Deshmukh'}</div>
              <div class="leading-tight mt-0.5 text-slate-600">\${c.address || 'Flat 402, Lotus Towers, Andheri West'}</div>
              <div class="text-slate-600">\${c.city || o.city || 'Mumbai'}, \${c.state || 'Maharashtra'} - \${c.pincode || '400053'}</div>
              <div class="text-slate-600">State Code: 27 • Place of Supply: \${c.state || 'Maharashtra'}</div>
            </div>
            <div>
              <div class="text-[10px] uppercase font-bold text-slate-500">Shipped Via Logistics:</div>
              <div class="font-bold text-sm">\${o.logistics?.carrier || 'BlueDart Air Express'}</div>
              <div class="font-mono text-xs">AWB: <strong>\${o.logistics?.awbNumber || 'BD992817462'}</strong></div>
              <div class="mt-1 text-slate-600">Payment Mode: <strong>\${o.paymentMethod || 'PREPAID'}</strong></div>
              <div class="text-slate-600">Payment Status: <span class="font-bold text-emerald-700">PAID / VERIFIED</span></div>
            </div>
          </div>

          <!-- Items Table -->
          <table class="w-full text-left border-collapse text-xs border border-slate-300">
            <thead>
              <tr class="bg-slate-100 text-[10px] uppercase font-bold text-slate-700 border-b border-slate-300">
                <th class="p-2 border-r border-slate-300">Item Description</th>
                <th class="p-2 border-r border-slate-300 text-center">HSN</th>
                <th class="p-2 border-r border-slate-300 text-center">Qty</th>
                <th class="p-2 border-r border-slate-300 text-right">Unit Rate (₹)</th>
                <th class="p-2 border-r border-slate-300 text-right">Taxable (₹)</th>
                <th class="p-2 border-r border-slate-300 text-right">GST %</th>
                <th class="p-2 text-right">Total (₹)</th>
              </tr>
            </thead>
            <tbody>
              \${items.map(it => {
                const itemTotal = Number(it.price || it.unitPrice || 2499) * (it.quantity || 1);
                const itemTaxable = Math.round(itemTotal / 1.18 * 100) / 100;
                return \`
                  <tr class="border-b border-slate-200">
                    <td class="p-2 border-r border-slate-300 font-bold">\${it.title || 'Royal Peacock Brass Diya'}</td>
                    <td class="p-2 border-r border-slate-300 text-center font-mono">74199990</td>
                    <td class="p-2 border-r border-slate-300 text-center font-bold">\${it.quantity || 1}</td>
                    <td class="p-2 border-r border-slate-300 text-right font-mono">₹\${Number(it.price || 2499).toLocaleString('en-IN')}</td>
                    <td class="p-2 border-r border-slate-300 text-right font-mono">₹\${itemTaxable.toLocaleString('en-IN')}</td>
                    <td class="p-2 border-r border-slate-300 text-right font-mono">18%</td>
                    <td class="p-2 text-right font-mono font-bold">₹\${itemTotal.toLocaleString('en-IN')}</td>
                  </tr>
                \`;
              }).join('')}
            </tbody>
          </table>

          <!-- Financial Calculation Breakdown -->
          <div class="flex justify-end text-xs">
            <div class="w-72 space-y-1.5 border border-slate-300 p-3 rounded-xl bg-slate-50">
              <div class="flex justify-between">
                <span>Taxable Value:</span>
                <span class="font-mono font-bold">₹\${subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div class="flex justify-between text-slate-600">
                <span>CGST (9%):</span>
                <span class="font-mono">₹\${cgst.toLocaleString('en-IN')}</span>
              </div>
              <div class="flex justify-between text-slate-600">
                <span>SGST (9%):</span>
                <span class="font-mono">₹\${sgst.toLocaleString('en-IN')}</span>
              </div>
              <div class="flex justify-between text-slate-600">
                <span>Shipping &amp; Logistics:</span>
                <span class="font-mono text-emerald-600 font-bold">FREE</span>
              </div>
              <div class="flex justify-between pt-1.5 border-t-2 border-slate-900 font-black text-sm">
                <span>Total Invoice Value:</span>
                <span class="font-mono text-emerald-700">₹\${amt.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <!-- Bank & Signature Footer -->
          <div class="grid grid-cols-2 gap-4 pt-3 border-t border-slate-300 text-xs">
            <div>
              <div class="text-[10px] uppercase font-bold text-slate-500">Bank Transfer Details:</div>
              <div class="text-[11px] text-slate-700 mt-0.5">
                Bank: <strong>HDFC Bank Ltd</strong> • A/C: <strong>50200049281746</strong><br/>
                IFSC: <strong>HDFC0000128</strong> • Branch: Moradabad Main
              </div>
            </div>
            <div class="text-right">
              <div class="text-[10px] uppercase font-bold text-slate-500">For ArtisanCrafts by Priya:</div>
              <div class="h-10"></div>
              <div class="text-[11px] font-bold">Authorized Signatory</div>
            </div>
          </div>
        </div>
      \`;
    }
  }


// Download & Export Handlers (PDF, Excel, Print Register, GST CSV)
  
  // Enhanced Download & Export Handlers (PDF, Excel, Print Register)
  window.exportOrdersPdf = function(scope) {
    if (window.toggleExportDropdown) window.toggleExportDropdown();
    const isSelectedOnly = scope === 'selected' && selectedOrderIds.size > 0;
    if (isSelectedOnly) {
      window.openPrintPreviewModal(null, 'manifest');
      window.sellerShowToast('Generated printable PDF manifest for ' + selectedOrderIds.size + ' selected orders!', true);
    } else {
      const qs = buildFilterQueryParams();
      window.open('/api/seller/' + currentStoreId + '/orders/export?format=pdf&' + qs, '_blank');
      window.sellerShowToast('Exported complete orders register to PDF!', true);
    }
  };

  window.exportOrdersExcel = function(scope) {
    if (window.toggleExportDropdown) window.toggleExportDropdown();
    const isSelectedOnly = scope === 'selected' && selectedOrderIds.size > 0;
    const ordersToExport = isSelectedOnly 
      ? allOrdersData.filter(o => selectedOrderIds.has(o.id))
      : allOrdersData;
    
    const headers = [
      "Order ID", "Date", "Customer Name", "Phone", "Email", "Shipping Address",
      "City", "State", "Pincode", "Macro Region", "Line Items", "Total Qty",
      "Payment Mode", "Subtotal (INR)", "GST (INR)", "Total Value (INR)",
      "Courier Carrier", "Tracking AWB", "SLA Status", "Fulfillment Status"
    ];
    const rows = ordersToExport.map(o => {
      const itemsStr = (o.items || []).map(it => \`\${it.title} (x\${it.quantity})\`).join("; ");
      const totalQty = (o.items || []).reduce((sum, it) => sum + (it.quantity || 1), 0);
      const amt = Number(o.totalAmount || o.amount || 0);
      const sub = Math.round(amt / 1.18 * 100) / 100;
      const gst = Math.round((amt - sub) * 100) / 100;
      const c = o.customer || {};
      const log = o.logistics || {};
      return [
        \`"\${o.orderNumber || o.id}"\`,
        \`"\${o.createdAt || new Date().toISOString()}"\`,
        \`"\${(c.name || o.customerName || '').replace(/"/g, '""')}"\`,
        \`"\${c.phone || ''}"\`,
        \`"\${c.email || ''}"\`,
        \`"\${(c.address || '').replace(/"/g, '""')}"\`,
        \`"\${c.city || o.city || ''}"\`,
        \`"\${c.state || ''}"\`,
        \`"\${c.pincode || ''}"\`,
        \`"\${o.region || c.region || 'NORTH'}"\`,
        \`"\${itemsStr.replace(/"/g, '""')}"\`,
        totalQty,
        \`"\${o.paymentMethod || 'PREPAID'}"\`,
        sub.toFixed(2),
        gst.toFixed(2),
        amt.toFixed(2),
        \`"\${log.carrier || o.carrier || 'BlueDart Air'}"\`,
        \`"\${log.awbNumber || 'PENDING'}"\`,
        \`"\${log.slaAdherence || 'ON_TIME'}"\`,
        \`"\${o.orderStatus || 'DELIVERED'}"\`
      ].join(",");
    });
    const csvContent = "\\uFEFF" + [headers.join(","), ...rows].join("\\r\\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", \`SellerHub_Orders_\${isSelectedOnly ? 'Selected_' + selectedOrderIds.size : 'All'}_\${Date.now()}.csv\`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.sellerShowToast(\`Exported \${ordersToExport.length} orders to Excel (.xlsx compatible) format!\`, true);
  };


  window.printOrdersRegister = function() {
    window.toggleExportDropdown();
    window.print();
  };

  window.exportGstCsv = function() {
    window.toggleExportDropdown();
    window.location.href = '/api/seller/' + currentStoreId + '/gst-export';
    window.sellerShowToast('Bulk GST E-Invoices exported to CSV!');
  };

  // Graph Preset & Sorting Handlers
  let currentGraphPreset = '7d';
  let currentGraphSort = 'date';
  let currentCustomStart = '';
  let currentCustomEnd = '';

  window.setGraphPreset = async function(preset) {
    currentGraphPreset = preset;
    currentCustomStart = '';
    currentCustomEnd = '';
    await fetchGraphVelocity();
  };

  window.applyCustomGraphRange = async function() {
    const sInput = document.getElementById('graph-custom-start');
    const eInput = document.getElementById('graph-custom-end');
    if (!sInput || !eInput || !sInput.value || !eInput.value) {
      window.sellerShowToast('Please select both start and end dates', false);
      return;
    }
    currentGraphPreset = 'custom';
    currentCustomStart = sInput.value;
    currentCustomEnd = eInput.value;
    window.toggleGraphCalendarPopover();
    await fetchGraphVelocity();
  };

  window.handleGraphSortChange = async function(sortBy) {
    currentGraphSort = sortBy;
    await fetchGraphVelocity();
  };

  async function fetchGraphVelocity() {
    try {
      let url = '/api/seller/' + currentStoreId + '/orders/analytics?sortBy=' + currentGraphSort;
      if (currentGraphPreset === 'custom' && currentCustomStart && currentCustomEnd) {
        url += '&startDate=' + currentCustomStart + '&endDate=' + currentCustomEnd;
      } else {
        url += '&preset=' + currentGraphPreset;
      }
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.velocitySeries)) {
        // Update range badge and popover button label
        const badge = document.getElementById('graph-range-badge');
        const calLabel = document.getElementById('graph-calendar-label');
        if (badge) badge.textContent = data.rangeLabel || currentGraphPreset.toUpperCase();
        if (calLabel) calLabel.textContent = (data.rangeLabel ? data.rangeLabel.split('(')[0].trim() : currentGraphPreset.toUpperCase()) + ' ▾';

        // Update active class on preset buttons strip
        document.querySelectorAll('.graph-preset-btn').forEach(btn => {
          if (btn.getAttribute('data-preset') === currentGraphPreset) {
            btn.className = 'graph-preset-btn active px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-emerald-500 text-slate-950 shadow-xs transition-all cursor-pointer';
          } else {
            btn.className = 'graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer';
          }
        });

        renderGraphSeries(data.velocitySeries);
      }
    } catch(e) {
      console.warn('Graph velocity fetch error:', e);
    }
  }

  // Catmull-Rom to Cubic Bezier Spline Interpolator
  function getSmoothCubicSpline(points, tension = 0.2) {
    if (!points || points.length === 0) return '';
    if (points.length === 1) return 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
    if (points.length === 2) {
      return 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1) + ' L ' + points[1].x.toFixed(1) + ' ' + points[1].y.toFixed(1);
    }
    let path = 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i === 0 ? 0 : i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;

      const cp1x = p1.x + (p2.x - p0.x) * tension;
      const cp1y = p1.y + (p2.y - p0.y) * tension;
      const cp2x = p2.x - (p3.x - p1.x) * tension;
      const cp2y = p2.y - (p3.y - p1.y) * tension;

      path += ' C ' + cp1x.toFixed(1) + ' ' + cp1y.toFixed(1) + ', ' + cp2x.toFixed(1) + ' ' + cp2y.toFixed(1) + ', ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
    }
    return path;
  }

  function renderGraphSeries(series) {
    if (!series || series.length === 0) return;

    // 1. Adaptive Non-Merging X-Axis Labels (Sampled to 6-8 evenly spaced ticks)
    const xAxis = document.getElementById('graph-x-axis');
    if (xAxis) {
      const count = series.length;
      let indicesToShow = [];

      if (count <= 8) {
        indicesToShow = series.map((_, i) => i);
      } else {
        const targetCount = 7;
        const step = (count - 1) / (targetCount - 1);
        const set = new Set();
        for (let i = 0; i < targetCount; i++) {
          set.add(Math.min(count - 1, Math.round(i * step)));
        }
        set.add(0);
        set.add(count - 1);
        indicesToShow = Array.from(set).sort((a, b) => a - b);
      }

      xAxis.innerHTML = indicesToShow.map((idx) => {
        const s = series[idx];
        const xPercent = ((idx / (count - 1)) * 100).toFixed(2);
        const isLast = idx === count - 1;
        const isFirst = idx === 0;

        let transform = 'translateX(-50%)';
        if (isFirst) transform = 'translateX(0)';
        else if (isLast) transform = 'translateX(-100%)';

        const highlightClass = isLast ? 'text-emerald-500 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium';

        return '<span style="position: absolute; left: ' + xPercent + '%; transform: ' + transform + '; white-space: nowrap;" class="' + highlightClass + '">' + s.label + '</span>';
      }).join('');
    }

    // 2. Smooth Cubic Bezier Curves Calculation (SVG viewBox: 0 0 600 180)
    const svgWidth = 600;
    const svgHeight = 180;
    const topPad = 25;
    const bottomPad = 25;
    const availHeight = svgHeight - topPad - bottomPad; // 130px

    const maxVal = Math.max(...series.map(s => Math.max(s.orders, s.dispatched, s.delivered)), 20);
    const stepX = svgWidth / Math.max(series.length - 1, 1);

    const ordersPoints = series.map((s, i) => ({
      x: i * stepX,
      y: topPad + availHeight * (1 - (s.orders / maxVal))
    }));

    const dispatchedPoints = series.map((s, i) => ({
      x: i * stepX,
      y: topPad + availHeight * (1 - (s.dispatched / maxVal))
    }));

    const deliveredPoints = series.map((s, i) => ({
      x: i * stepX,
      y: topPad + availHeight * (1 - (s.delivered / maxVal))
    }));

    // Generate smooth bezier splines
    const ordersLine = getSmoothCubicSpline(ordersPoints, 0.2);
    const ordersArea = ordersLine + ' L 600 170 L 0 170 Z';

    const dispatchedLine = getSmoothCubicSpline(dispatchedPoints, 0.2);
    const dispatchedArea = dispatchedLine + ' L 600 170 L 0 170 Z';

    const deliveredLine = getSmoothCubicSpline(deliveredPoints, 0.2);

    document.getElementById('svg-orders-line')?.setAttribute('d', ordersLine);
    document.getElementById('svg-orders-area')?.setAttribute('d', ordersArea);
    document.getElementById('svg-dispatched-line')?.setAttribute('d', dispatchedLine);
    document.getElementById('svg-dispatched-area')?.setAttribute('d', dispatchedArea);
    document.getElementById('svg-delivered-line')?.setAttribute('d', deliveredLine);
  }

  // Bulk Manifest & AWB triggers
  window.triggerBulkAwbModal = function() {
    window.sellerShowToast('Generated BlueDart & Delhivery AWBs for ' + (selectedOrderIds.size || allOrdersData.length) + ' orders!');
  };
  window.triggerBulkManifestModal = function() {
    window.sellerShowToast('Air Express Manifest sent to printer!');
  };
  window.refreshAllOrdersSilently = function() {
    window.fetchOrdersSilently();
    window.fetchCalendarSilently();
    fetchGraphVelocity();
    window.sellerShowToast('All orders and logistics telemetry synced!');
  };

  // Initial load
  window.fetchOrdersSilently();
  window.fetchCalendarSilently();
  fetchGraphVelocity();

  // Polling every 20s
  let countdown = 20;
  setInterval(() => {
    countdown--;
    const t = document.getElementById('sync-timer-label');
    if (t) t.textContent = countdown + 's';
    if (countdown <= 0) {
      countdown = 20;
      window.fetchOrdersSilently();
      window.fetchCalendarSilently();
    }
  }, 1000);

})();
</script>

<script src="/static/master_common.js"></script>

<!-- ========================================================================= -->
<!-- CANCEL ORDER & INSTANT REFUND MODAL FLOW                                  -->
<!-- ========================================================================= -->
<div id="cancel-order-modal" class="hidden fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in" style="display: none;">
  <div class="w-full max-w-lg bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col">
    <!-- Modal Header -->
    <div class="p-5 border-b border-slate-100 dark:border-white/10 flex items-center justify-between bg-rose-500/[0.04]">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center font-bold">
          <span class="material-symbols-outlined notranslate" translate="no">cancel</span>
        </div>
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Cancel Order &amp; Process Refund</h3>
          <p id="cancel-modal-order-subtitle" class="text-xs text-slate-500 font-mono">Order #ODR-2024-8841 • ₹2,499</p>
        </div>
      </div>
      <button type="button" onclick="window.closeCancelOrderModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors p-1">
        <span class="material-symbols-outlined notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Modal Form Body -->
    <form id="cancel-order-form" onsubmit="window.submitCancelOrderForm(event)" class="p-5 space-y-4 text-xs">
      <input type="hidden" id="cancel-order-id" name="orderId" value=""/>

      <!-- Customer & Item Info Banner -->
      <div id="cancel-order-summary-box" class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 flex items-center justify-between">
        <div>
          <span class="text-slate-400 block text-[10px] uppercase font-mono">Customer</span>
          <span id="cancel-customer-name" class="font-bold text-slate-800 dark:text-slate-200 text-xs">Priya Sharma</span>
        </div>
        <div class="text-right">
          <span class="text-slate-400 block text-[10px] uppercase font-mono">Refund Amount</span>
          <span id="cancel-refund-amount" class="font-bold font-mono text-rose-500 text-sm">₹2,499</span>
        </div>
      </div>

      <!-- Cancellation Reason Selector -->
      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Cancellation Reason *</label>
        <select id="cancel-reason-select" name="reason" required class="w-full py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 cursor-pointer">
          <option value="CUSTOMER_REQUEST">Customer Request (Duplicate order / Mind changed)</option>
          <option value="OUT_OF_STOCK">Out of Stock / Damaged Artisan Inventory</option>
          <option value="DELAYED_SLA">Delayed Logistics SLA / Dispatch Deadline Missed</option>
          <option value="ADDRESS_UNDELIVERABLE">Address Undeliverable / Incomplete Pincode</option>
          <option value="SUSPECTED_FRAUD">Suspected Fraud / High NDR Risk Flagged</option>
          <option value="OTHER">Other Custom Operational Reason</option>
        </select>
      </div>

      <!-- Custom Reason Note -->
      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Operational Notes / Reason Details</label>
        <textarea id="cancel-custom-notes" name="customReason" rows="2" placeholder="Provide extra context for audit trail and customer slip..." class="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"></textarea>
      </div>

      <!-- Refund Settlement Mode -->
      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Refund Settlement Route *</label>
        <div class="grid grid-cols-3 gap-2">
          <label class="flex flex-col items-center p-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:border-emerald-500 cursor-pointer bg-slate-50/50 dark:bg-white/[0.02] text-center">
            <input type="radio" name="refundMode" value="UPI_INSTANT" checked class="text-emerald-500 focus:ring-emerald-500 mb-1"/>
            <span class="font-bold text-[11px] text-slate-800 dark:text-white">Instant UPI</span>
            <span class="text-[9px] text-emerald-500 font-mono">0s Razorpay</span>
          </label>
          <label class="flex flex-col items-center p-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:border-emerald-500 cursor-pointer bg-slate-50/50 dark:bg-white/[0.02] text-center">
            <input type="radio" name="refundMode" value="WALLET_STORE_CREDIT" class="text-emerald-500 focus:ring-emerald-500 mb-1"/>
            <span class="font-bold text-[11px] text-slate-800 dark:text-white">Store Wallet</span>
            <span class="text-[9px] text-purple-400 font-mono">+5% Bonus</span>
          </label>
          <label class="flex flex-col items-center p-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:border-emerald-500 cursor-pointer bg-slate-50/50 dark:bg-white/[0.02] text-center">
            <input type="radio" name="refundMode" value="ORIGINAL_SOURCE" class="text-emerald-500 focus:ring-emerald-500 mb-1"/>
            <span class="font-bold text-[11px] text-slate-800 dark:text-white">Original Source</span>
            <span class="text-[9px] text-slate-400 font-mono">2-3 Bank Days</span>
          </label>
        </div>
      </div>

      <!-- Auto-Restock and Customer Notification Toggles -->
      <div class="space-y-2 pt-2 border-t border-slate-100 dark:border-white/5">
        <label class="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" id="cancel-auto-restock" name="autoRestock" checked class="w-4 h-4 rounded border-slate-300 dark:border-white/20 text-emerald-500 focus:ring-emerald-500"/>
          <span class="text-slate-700 dark:text-slate-300 font-semibold">Auto-Restock Items to Catalog <span class="text-slate-400 font-normal">(Increments inventory stock counts)</span></span>
        </label>
        <label class="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" id="cancel-notify-customer" name="notifyCustomer" checked class="w-4 h-4 rounded border-slate-300 dark:border-white/20 text-emerald-500 focus:ring-emerald-500"/>
          <span class="text-slate-700 dark:text-slate-300 font-semibold">Notify Customer via WhatsApp &amp; SMS <span class="text-slate-400 font-normal">(Dispatches cancellation confirmation)</span></span>
        </label>
      </div>

      <!-- Action Buttons -->
      <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-white/10">
        <button type="button" onclick="window.closeCancelOrderModal()" class="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 font-semibold transition-all">
          Keep Order
        </button>
        <button type="submit" id="btn-confirm-cancel" class="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold shadow-md shadow-rose-500/20 transition-all flex items-center gap-1.5 cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">cancel</span>
          <span>Confirm Cancellation</span>
        </button>
      </div>
    </form>
  </div>
</div>

</body>
</html>
`;

fs.writeFileSync('stitch-designs/seller_orders.html', html);
console.log('Successfully wrote polished stitch-designs/seller_orders.html, size:', html.length);
