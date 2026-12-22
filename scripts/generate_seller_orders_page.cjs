const fs = require('fs');
const path = require('path');

console.log('Generating stitch-designs/seller_orders.html...');

// We will read seller_dashboard.html to extract the exact head, nav, modals (profile, typography, network, festive), and styles
const dashboardHtml = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

// Helper to extract block between markers
function extractBetween(str, startMarker, endMarker) {
  const s = str.indexOf(startMarker);
  if (s === -1) return '';
  const e = str.indexOf(endMarker, s + startMarker.length);
  if (e === -1) return '';
  return str.substring(s, e + endMarker.length);
}

// Let's create the master seller_orders.html template
const ordersPage = `<!DOCTYPE html>
<html class="dark" lang="en">
<head>
  <meta charset="utf-8"/>
  <meta content="width=device-width, initial-scale=1.0" name="viewport"/>
  <title>Orders &amp; Omnichannel Logistics Hub - SellerHub</title>
  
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
            "on-surface-variant": "#9ca3af",
            "background": "#090d16"
          },
          fontFamily: {
            sans: ["var(--font-body)", "'Plus Jakarta Sans'", "system-ui", "sans-serif"],
            display: ["var(--font-display)", "'Plus Jakarta Sans'", "system-ui", "sans-serif"],
            mono: ["var(--font-mono)", "'JetBrains Mono'", "monospace"]
          }
        }
      }
    };
  </script>

  <style>
    /* Ultra-Sleek Minimal Pro Scrollbars */
    *::-webkit-scrollbar { width: 4px; height: 4px; }
    *::-webkit-scrollbar-track { background: transparent; }
    *::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.2); border-radius: 9999px; }
    *::-webkit-scrollbar-thumb:hover { background: rgba(148, 163, 184, 0.4); }
    .custom-scroll::-webkit-scrollbar { width: 4px; height: 4px; }
    .custom-scroll::-webkit-scrollbar-track { background: transparent; }
    .custom-scroll::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.2); border-radius: 9999px; }
    .custom-scroll::-webkit-scrollbar-thumb:hover { background: rgba(148, 163, 184, 0.4); }

    :root {
      --font-display: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      --font-body: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      --font-mono: 'JetBrains Mono', monospace;
      --font-scale: 15px;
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
  <div class="h-full flex flex-col justify-between p-4 z-40 custom-scroll overflow-y-auto space-y-4">
    
    <!-- Brand & Active Merchant Card -->
    <div class="space-y-3">
      <div class="flex items-center justify-between px-1">
        <a href="/seller" class="flex items-center gap-2.5 group cursor-pointer">
          <img alt="Sellerz Logo" class="h-9 w-auto max-w-[170px] object-contain transition-transform group-hover:scale-105" src="/static/sellerz-logo.jpeg">
          <div>
            <span class="font-display text-base font-extrabold text-slate-900 dark:text-white tracking-tight">SellerHub</span>
            <div class="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Merchant Cockpit</div>
          </div>
        </a>
        <div class="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span class="text-[10px] font-mono text-emerald-400 font-bold">LIVE</span>
        </div>
      </div>

      <!-- Active Store Identity Card -->
      <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] space-y-2.5">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-lg shrink-0">
            🏺
          </div>
          <div class="min-w-0 flex-1">
            <div id="sidebar-store-name" class="text-xs font-bold text-slate-900 dark:text-white truncate">ArtisanCrafts by Priya</div>
            <div class="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span>Verified D2C Store</span>
            </div>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200 dark:border-white/5">
          <a href="/store/artisancrafts" target="_blank" class="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold flex items-center justify-center gap-1 transition-all">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">visibility</span>
            <span>See Store</span>
          </a>
          <button onclick="window.openMerchantProfileModal()" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">badge</span>
            <span>KYC Auth</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Categorized Navigation Links -->
    <nav class="space-y-4 flex-1 text-xs">
      <!-- Core Commerce -->
      <div class="space-y-1">
        <div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">Core Commerce</div>
        <a href="/seller" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">dashboard</span>
            <span>Dashboard</span>
          </div>
        </a>
        <a href="/seller/orders" class="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold transition-all shadow-sm">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">local_shipping</span>
            <span>Orders</span>
          </div>
          <span id="sidebar-order-badge" class="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">14 Live</span>
        </a>
        <a href="/store/artisancrafts" target="_blank" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">inventory_2</span>
            <span>Catalog &amp; Inventory</span>
          </div>
          <span class="text-[10px] font-mono text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-white/5 px-1.5 py-0.5 rounded border border-slate-200 dark:border-white/10">18 SKU</span>
        </a>
      </div>

      <!-- Autonomous AI Swarm -->
      <div class="space-y-1">
        <div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">AI Autonomous Swarm</div>
        <a href="/studio" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base text-purple-400 notranslate" translate="no">smart_toy</span>
            <span>Multi-Agent Studio</span>
          </div>
          <span class="w-2 h-2 rounded-full bg-purple-400 animate-pulse"></span>
        </a>
        <a href="/store-ranking" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base text-amber-400 notranslate" translate="no">leaderboard</span>
            <span>Store Leaderboard</span>
          </div>
          <span class="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20">#1 Top</span>
        </a>
      </div>

      <!-- Store Appearance & Templates -->
      <div class="space-y-1">
        <div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">Design &amp; Appearance</div>
        <a href="/seller/typography" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base text-sky-400 notranslate" translate="no">text_fields</span>
            <span>Typography Studio</span>
          </div>
          <span class="text-[9px] font-mono text-sky-400 bg-sky-500/10 px-1 py-0.2 rounded border border-sky-500/20">5 Pairs</span>
        </a>
        <a href="/seller/themes" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base text-pink-400 notranslate" translate="no">palette</span>
            <span>Theme Studio</span>
          </div>
          <span class="text-[9px] font-mono text-pink-400 bg-pink-500/10 px-1 py-0.2 rounded border border-pink-500/20">20 Themes</span>
        </a>
      </div>

      <!-- Ecosystem & Governance -->
      <div class="space-y-1">
        <div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">Ecosystem</div>
        <a href="/admin" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base text-indigo-400 notranslate" translate="no">admin_panel_settings</span>
            <span>SuperAdmin Console</span>
          </div>
        </a>
        <a href="/" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base text-slate-400 notranslate" translate="no">home</span>
            <span>Public Home</span>
          </div>
        </a>
      </div>
    </nav>

    <!-- Sidebar Footer Telemetry -->
    <div class="pt-3 border-t border-slate-200 dark:border-white/5 space-y-2">
      <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-1.5">
        <div class="flex items-center justify-between text-[11px]">
          <span class="text-slate-500 dark:text-slate-400 font-medium">OMS Engine SLA</span>
          <span class="font-mono text-emerald-400 font-bold">99.8%</span>
        </div>
        <div class="w-full bg-slate-200 dark:bg-white/10 h-1.5 rounded-full overflow-hidden">
          <div class="bg-gradient-to-r from-emerald-500 to-teal-400 h-full w-[99.8%]"></div>
        </div>
        <div class="flex items-center justify-between text-[10px] text-slate-400 font-mono">
          <span>Latency: 14ms</span>
          <span>Pan-India Air</span>
        </div>
      </div>
    </div>

  </div>
</aside>

<!-- ========================================================================= -->
<!-- MAIN COCKPIT WORKSPACE (OFFSET FOR SIDEBAR)                               -->
<!-- ========================================================================= -->
<div class="flex-1 ml-64 xl:ml-72 min-w-0 flex flex-col min-h-screen">

  <!-- ======================================================================= -->
  <!-- TOP STICKY COMMAND BAR                                                  -->
  <!-- ======================================================================= -->
  <header class="sticky top-0 z-30 bg-white/90 dark:bg-[#090d16]/90 backdrop-blur-xl border-b border-slate-200 dark:border-white/[0.08] px-6 py-3 transition-colors duration-200">
    <div class="flex items-center justify-between gap-4">
      
      <!-- Left: Breadcrumb & Title -->
      <div class="flex items-center gap-3">
        <a href="/seller" class="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors text-xs flex items-center gap-1">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">arrow_back</span>
          <span>Dashboard</span>
        </a>
        <span class="text-slate-300 dark:text-white/20">/</span>
        <div>
          <div class="flex items-center gap-2">
            <h1 class="text-sm font-bold text-slate-900 dark:text-white font-display">Orders &amp; Omnichannel Logistics Hub</h1>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">MULTI-CARRIER OMS</span>
          </div>
          <p class="text-[11px] text-slate-500 dark:text-slate-400">BlueDart • Delhivery • Xpressbees • Shadowfax • ONDC Protocol</p>
        </div>
      </div>

      <!-- Right: Real-Time Telemetry & Controls -->
      <div class="flex items-center gap-2.5">

        <!-- Live Location Widget -->
        <div class="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
          <span class="material-symbols-outlined text-emerald-400 text-sm notranslate" translate="no">location_on</span>
          <span id="top-bar-location" class="font-medium text-slate-700 dark:text-slate-300 text-[11px]">Darbhanga, Bihar</span>
        </div>

        <!-- Terminal Clock -->
        <div class="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-700 dark:text-slate-300">
          <span class="material-symbols-outlined text-amber-400 text-sm notranslate" translate="no">schedule</span>
          <span id="top-bar-clock">--:--:-- IST</span>
        </div>

        <!-- Signal Strength -->
        <div class="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px] font-mono text-emerald-400 font-bold">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">wifi</span>
          <span id="top-bar-signal">5G SA • 14ms</span>
        </div>

        <!-- Typography Studio Trigger -->
        <button onclick="window.openUniversalTypographyModal()" title="Customize Dashboard Font &amp; Scale" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-base notranslate" translate="no">font_download</span>
        </button>

        <!-- Dark/Light Theme Toggle -->
        <button onclick="window.togglePlatformTheme()" title="Switch Light/Dark Theme" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-base notranslate dark:hidden" translate="no">dark_mode</span>
          <span class="material-symbols-outlined text-base notranslate hidden dark:inline" translate="no">light_mode</span>
        </button>

        <!-- Profile Avatar Trigger -->
        <div onclick="window.openMerchantProfileModal()" class="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-0.5 cursor-pointer shadow-md hover:scale-105 transition-transform" title="Merchant KYC &amp; Store Profile">
          <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&amp;auto=format&amp;fit=crop&amp;q=80" alt="Priya Sharma" class="w-full h-full object-cover rounded-[10px]">
        </div>

      </div>

    </div>
  </header>

  <!-- ======================================================================= -->
  <!-- MAIN ORDERS CONTENT CONTAINER                                           -->
  <!-- ======================================================================= -->
  <main class="flex-1 p-6 space-y-6 max-w-7xl mx-auto w-full">

    <!-- Action & Command Header -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-3xl bg-white dark:bg-[#101623] border border-slate-200 dark:border-white/[0.08] shadow-sm">
      <div>
        <div class="flex items-center gap-2">
          <span class="text-xl">📦</span>
          <h2 class="text-lg font-extrabold text-slate-900 dark:text-white font-display">Real-Time Omnichannel Order Pipeline</h2>
        </div>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Multi-carrier allocation, automated AWB generation, thermal labels &amp; AI-powered NDR resolution.</p>
      </div>

      <!-- Quick Action Buttons -->
      <div class="flex flex-wrap items-center gap-2">
        <button onclick="window.triggerBulkAwbModal()" class="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-md hover:shadow-emerald-500/25 transition-all flex items-center gap-1.5 cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">qr_code_2</span>
          <span>Bulk Generate AWB</span>
        </button>
        <button onclick="window.triggerBulkManifestModal()" class="px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold shadow-md hover:shadow-indigo-500/25 transition-all flex items-center gap-1.5 cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">receipt_long</span>
          <span>Print Carrier Manifest</span>
        </button>
        <button onclick="window.exportGstCsv()" class="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">file_download</span>
          <span>Export GST CSV</span>
        </button>
        <button onclick="window.refreshAllOrdersSilently(true)" id="refresh-telemetry-btn" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 transition-all cursor-pointer" title="Refresh Live Telemetry">
          <span class="material-symbols-outlined text-base notranslate" translate="no">sync</span>
        </button>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- 5 EXECUTIVE TELEMETRY KPI CARDS (VIBRANT MULTICOLOR)                  -->
    <!-- ===================================================================== -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      
      <!-- Card 1: Total Orders & GMV (Emerald Gradient) -->
      <div class="order-card p-4 rounded-2xl bg-white dark:bg-[#121722] border-2 border-emerald-500/30 hover:border-emerald-500 transition-all shadow-sm group">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-mono text-emerald-500 font-bold uppercase tracking-wider">Total Volume &amp; GMV</span>
          <span class="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 material-symbols-outlined text-base notranslate" translate="no">shopping_bag</span>
        </div>
        <div class="mt-2.5">
          <div class="flex items-baseline gap-2">
            <span id="kpi-total-orders" class="text-2xl font-black text-slate-900 dark:text-white font-mono">128</span>
            <span class="text-xs text-slate-500 dark:text-slate-400 font-medium">Orders</span>
          </div>
          <div id="kpi-total-gmv" class="text-sm font-bold text-emerald-500 font-mono mt-0.5">₹4,82,900 GMV</div>
          <div class="text-[10px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
            <span class="text-emerald-500 font-bold">↑ +18.4%</span>
            <span>WoW Velocity</span>
          </div>
        </div>
      </div>

      <!-- Card 2: Ready for Dispatch (Amber Gradient) -->
      <div class="order-card p-4 rounded-2xl bg-white dark:bg-[#121722] border-2 border-amber-500/30 hover:border-amber-500 transition-all shadow-sm group">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-mono text-amber-500 font-bold uppercase tracking-wider">Ready for Dispatch</span>
          <span class="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 material-symbols-outlined text-base notranslate" translate="no">pending_actions</span>
        </div>
        <div class="mt-2.5">
          <div class="flex items-baseline gap-2">
            <span id="kpi-ready-dispatch" class="text-2xl font-black text-slate-900 dark:text-white font-mono">24</span>
            <span class="text-xs text-amber-500 font-medium font-mono">Urgent (4 &lt;2h)</span>
          </div>
          <div class="text-xs font-bold text-slate-700 dark:text-slate-300 mt-0.5">3 Courier Pickups Slotted</div>
          <div class="text-[10px] text-emerald-500 font-medium mt-1 flex items-center gap-1">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">verified</span>
            <span>99.8% SLA Protected</span>
          </div>
        </div>
      </div>

      <!-- Card 3: In-Transit Fleet (Cyan Gradient) -->
      <div class="order-card p-4 rounded-2xl bg-white dark:bg-[#121722] border-2 border-cyan-500/30 hover:border-cyan-500 transition-all shadow-sm group">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-mono text-cyan-500 font-bold uppercase tracking-wider">In-Transit Fleet</span>
          <span class="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-500 material-symbols-outlined text-base notranslate" translate="no">local_shipping</span>
        </div>
        <div class="mt-2.5">
          <div class="flex items-baseline gap-2">
            <span id="kpi-in-transit" class="text-2xl font-black text-slate-900 dark:text-white font-mono">68</span>
            <span class="text-xs text-slate-500 dark:text-slate-400 font-medium">On Road/Air</span>
          </div>
          <div id="kpi-avg-days" class="text-xs font-bold text-cyan-500 mt-0.5">1.8 Days Avg Pan-India</div>
          <div class="text-[10px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
            <span class="text-cyan-400 font-mono font-bold">42 Air</span>
            <span>•</span>
            <span class="text-slate-400 font-mono">26 Surface</span>
          </div>
        </div>
      </div>

      <!-- Card 4: NDR AI Shield (Rose/Purple Gradient) -->
      <div class="order-card p-4 rounded-2xl bg-white dark:bg-[#121722] border-2 border-rose-500/30 hover:border-rose-500 transition-all shadow-sm group">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-mono text-rose-500 font-bold uppercase tracking-wider">NDR AI Shield</span>
          <span class="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 material-symbols-outlined text-base notranslate" translate="no">shield_with_heart</span>
        </div>
        <div class="mt-2.5">
          <div class="flex items-baseline gap-2">
            <span id="kpi-ndr-count" class="text-2xl font-black text-rose-500 font-mono">6</span>
            <span class="text-xs text-rose-400 font-medium">Flagged</span>
          </div>
          <div class="text-xs font-bold text-slate-700 dark:text-slate-300 mt-0.5">94.2% AI Recovery Rate</div>
          <div class="text-[10px] text-rose-400 font-medium mt-1">WhatsApp IVR Active</div>
        </div>
      </div>

      <!-- Card 5: Courier Savings (Violet Gradient) -->
      <div class="order-card p-4 rounded-2xl bg-white dark:bg-[#121722] border-2 border-violet-500/30 hover:border-violet-500 transition-all shadow-sm group">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-mono text-violet-500 font-bold uppercase tracking-wider">Shipping Cost</span>
          <span class="p-1.5 rounded-lg bg-violet-500/10 text-violet-500 material-symbols-outlined text-base notranslate" translate="no">savings</span>
        </div>
        <div class="mt-2.5">
          <div class="flex items-baseline gap-2">
            <span id="kpi-avg-cost" class="text-2xl font-black text-slate-900 dark:text-white font-mono">₹48.20</span>
            <span class="text-[10px] text-slate-400">/500g</span>
          </div>
          <div id="kpi-monthly-savings" class="text-xs font-bold text-violet-400 font-mono mt-0.5">₹18,450 Saved</div>
          <div class="text-[10px] text-emerald-500 font-medium mt-1">Rate Optimizer: ACTIVE</div>
        </div>
      </div>

    </div>

    <!-- ===================================================================== -->
    <!-- INTERACTIVE CHARTS & VISUAL ANALYTICS SECTION                         -->
    <!-- ===================================================================== -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">

      <!-- Chart 1: 7-Day Velocity & Fulfillment Flow (Interactive SVG Area Curve) -->
      <div class="p-5 rounded-3xl bg-white dark:bg-[#101623] border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-sm font-extrabold text-slate-900 dark:text-white font-display">7-Day Order Velocity &amp; Fulfillment Flow</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Incoming Orders vs Dispatched vs Doorstep Delivered</p>
          </div>
          <div class="flex items-center gap-2">
            <span class="flex items-center gap-1 text-[10px] font-mono text-emerald-400"><span class="w-2 h-2 rounded-full bg-emerald-500"></span> Orders</span>
            <span class="flex items-center gap-1 text-[10px] font-mono text-cyan-400"><span class="w-2 h-2 rounded-full bg-cyan-400"></span> Dispatched</span>
            <span class="flex items-center gap-1 text-[10px] font-mono text-indigo-400"><span class="w-2 h-2 rounded-full bg-indigo-500"></span> Delivered</span>
          </div>
        </div>

        <!-- SVG Line/Area Spline -->
        <div class="h-52 w-full pt-2 relative">
          <svg viewBox="0 0 500 180" class="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#10b981" stop-opacity="0.35"/>
                <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
              </linearGradient>
              <linearGradient id="cyanGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.25"/>
                <stop offset="100%" stop-color="#06b6d4" stop-opacity="0.0"/>
              </linearGradient>
            </defs>

            <!-- Grid Lines -->
            <line x1="0" y1="30" x2="500" y2="30" stroke="currentColor" class="text-slate-200 dark:text-white/5" stroke-dasharray="3,3"/>
            <line x1="0" y1="80" x2="500" y2="80" stroke="currentColor" class="text-slate-200 dark:text-white/5" stroke-dasharray="3,3"/>
            <line x1="0" y1="130" x2="500" y2="130" stroke="currentColor" class="text-slate-200 dark:text-white/5" stroke-dasharray="3,3"/>

            <!-- Area Path for Incoming Orders -->
            <path d="M 0,140 Q 80,120 160,85 T 320,60 T 500,35 L 500,160 L 0,160 Z" fill="url(#emeraldGrad)"/>
            <path d="M 0,140 Q 80,120 160,85 T 320,60 T 500,35" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round"/>

            <!-- Line for Dispatched -->
            <path d="M 0,150 Q 80,135 160,105 T 320,80 T 500,50" fill="none" stroke="#06b6d4" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4,2"/>

            <!-- Line for Delivered -->
            <path d="M 0,160 Q 80,150 160,125 T 320,105 T 500,75" fill="none" stroke="#6366f1" stroke-width="2" stroke-linecap="round"/>

            <!-- Data Points with Hover Values -->
            <circle cx="0" cy="140" r="4" fill="#10b981" class="cursor-pointer hover:r-6 transition-all"/>
            <circle cx="80" cy="120" r="4" fill="#10b981" class="cursor-pointer hover:r-6 transition-all"/>
            <circle cx="160" cy="85" r="4" fill="#10b981" class="cursor-pointer hover:r-6 transition-all"/>
            <circle cx="240" cy="72" r="4" fill="#10b981" class="cursor-pointer hover:r-6 transition-all"/>
            <circle cx="320" cy="60" r="4" fill="#10b981" class="cursor-pointer hover:r-6 transition-all"/>
            <circle cx="410" cy="48" r="4" fill="#10b981" class="cursor-pointer hover:r-6 transition-all"/>
            <circle cx="500" cy="35" r="5" fill="#10b981" class="cursor-pointer hover:r-7 transition-all"/>
          </svg>

          <!-- Day Labels -->
          <div class="flex justify-between text-[10px] font-mono text-slate-400 mt-2 px-1">
            <span>25 Oct (Sun)</span>
            <span>26 Oct</span>
            <span>27 Oct</span>
            <span>28 Oct</span>
            <span>29 Oct</span>
            <span>30 Oct</span>
            <span class="text-emerald-400 font-bold">31 Oct (Today)</span>
          </div>
        </div>
      </div>

      <!-- Chart 2: Multi-Courier Speed & Performance Benchmark -->
      <div class="p-5 rounded-3xl bg-white dark:bg-[#101623] border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-3.5">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-sm font-extrabold text-slate-900 dark:text-white font-display">Multi-Courier Speed &amp; SLA Benchmark</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Live API performance across 28,000+ PIN code fleet</p>
          </div>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-mono text-indigo-400 bg-indigo-500/10 border border-indigo-500/20">AI ROUTER ACTIVE</span>
        </div>

        <div class="space-y-3 pt-1">

          <!-- BlueDart Air -->
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 flex items-center justify-between text-xs">
            <div class="flex items-center gap-3">
              <span class="text-base">✈️</span>
              <div>
                <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>BlueDart Air</span>
                  <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">Metro Fast</span>
                </div>
                <div class="text-[10px] text-slate-500 dark:text-slate-400">Avg: 1.2 Days • 42 Live Shipments</div>
              </div>
            </div>
            <div class="text-right">
              <div class="font-mono font-bold text-emerald-400">99.6% SLA</div>
              <div class="text-[10px] font-mono text-slate-400">₹68/500g • 4.9 ★</div>
            </div>
          </div>

          <!-- Delhivery Express -->
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 flex items-center justify-between text-xs">
            <div class="flex items-center gap-3">
              <span class="text-base">🚚</span>
              <div>
                <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>Delhivery Express</span>
                  <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">28k PIN Codes</span>
                </div>
                <div class="text-[10px] text-slate-500 dark:text-slate-400">Avg: 1.9 Days • 56 Live Shipments</div>
              </div>
            </div>
            <div class="text-right">
              <div class="font-mono font-bold text-emerald-400">98.9% SLA</div>
              <div class="text-[10px] font-mono text-slate-400">₹44/500g • 4.8 ★</div>
            </div>
          </div>

          <!-- Xpressbees Surface -->
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 flex items-center justify-between text-xs">
            <div class="flex items-center gap-3">
              <span class="text-base">📦</span>
              <div>
                <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>Xpressbees Surface</span>
                  <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">COD Leader</span>
                </div>
                <div class="text-[10px] text-slate-500 dark:text-slate-400">Avg: 2.1 Days • 18 Live Shipments</div>
              </div>
            </div>
            <div class="text-right">
              <div class="font-mono font-bold text-emerald-400">97.8% SLA</div>
              <div class="text-[10px] font-mono text-slate-400">₹41/500g • 4.7 ★</div>
            </div>
          </div>

          <!-- Shadowfax Hyperlocal -->
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 flex items-center justify-between text-xs">
            <div class="flex items-center gap-3">
              <span class="text-base">⚡</span>
              <div>
                <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>Shadowfax Hyperlocal</span>
                  <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-pink-500/10 text-pink-400 border border-pink-500/20">Same-Day 4h</span>
                </div>
                <div class="text-[10px] text-slate-500 dark:text-slate-400">Avg: 3.8 Hours • 12 Live Shipments</div>
              </div>
            </div>
            <div class="text-right">
              <div class="font-mono font-bold text-emerald-400">99.4% SLA</div>
              <div class="text-[10px] font-mono text-slate-400">₹55/order • 4.9 ★</div>
            </div>
          </div>

        </div>
      </div>

    </div>

    <!-- Second Visual Row: Zone Distribution & NDR Funnel -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">

      <!-- Zone-Wise Shipping Distribution (1 Col) -->
      <div class="p-5 rounded-3xl bg-white dark:bg-[#101623] border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-4">
        <div>
          <h3 class="text-sm font-extrabold text-slate-900 dark:text-white font-display">Zone Distribution</h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400">Shipments across Indian Logistics Zones</p>
        </div>

        <div class="space-y-3">
          <div>
            <div class="flex justify-between text-xs font-medium mb-1">
              <span class="text-slate-700 dark:text-slate-300">Metro-to-Metro</span>
              <span class="font-mono text-emerald-400 font-bold">38% (49 Orders)</span>
            </div>
            <div class="w-full bg-slate-100 dark:bg-white/10 h-2 rounded-full overflow-hidden">
              <div class="bg-emerald-500 h-full w-[38%]"></div>
            </div>
          </div>

          <div>
            <div class="flex justify-between text-xs font-medium mb-1">
              <span class="text-slate-700 dark:text-slate-300">Zone A (&lt; 500km)</span>
              <span class="font-mono text-cyan-400 font-bold">31% (40 Orders)</span>
            </div>
            <div class="w-full bg-slate-100 dark:bg-white/10 h-2 rounded-full overflow-hidden">
              <div class="bg-cyan-400 h-full w-[31%]"></div>
            </div>
          </div>

          <div>
            <div class="flex justify-between text-xs font-medium mb-1">
              <span class="text-slate-700 dark:text-slate-300">Zone B (500-1000km)</span>
              <span class="font-mono text-indigo-400 font-bold">21% (27 Orders)</span>
            </div>
            <div class="w-full bg-slate-100 dark:bg-white/10 h-2 rounded-full overflow-hidden">
              <div class="bg-indigo-500 h-full w-[21%]"></div>
            </div>
          </div>

          <div>
            <div class="flex justify-between text-xs font-medium mb-1">
              <span class="text-slate-700 dark:text-slate-300">Zone C &amp; North-East</span>
              <span class="font-mono text-amber-400 font-bold">10% (12 Orders)</span>
            </div>
            <div class="w-full bg-slate-100 dark:bg-white/10 h-2 rounded-full overflow-hidden">
              <div class="bg-amber-400 h-full w-[10%]"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Payment & COD Protection Gauge (1 Col) -->
      <div class="p-5 rounded-3xl bg-white dark:bg-[#101623] border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-4">
        <div>
          <h3 class="text-sm font-extrabold text-slate-900 dark:text-white font-display">Payment &amp; RTO Shield</h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400">Prepaid vs Verified COD Ratio</p>
        </div>

        <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 text-center space-y-2">
          <div class="text-3xl font-black font-mono text-emerald-400">78% : 22%</div>
          <div class="text-xs text-slate-600 dark:text-slate-300 font-bold">Prepaid UPI vs Cash on Delivery</div>
          <div class="text-[10px] text-slate-500 dark:text-slate-400">Zero RTO on Prepaid • 98.9% COD Doorstep Realization</div>
        </div>

        <div class="grid grid-cols-2 gap-2 text-center text-xs">
          <div class="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <div class="font-mono font-bold text-emerald-500">₹3,76,662</div>
            <div class="text-[10px] text-slate-500 dark:text-slate-400">Instant UPI Settled</div>
          </div>
          <div class="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <div class="font-mono font-bold text-amber-500">₹1,06,238</div>
            <div class="text-[10px] text-slate-500 dark:text-slate-400">COD in Remittance</div>
          </div>
        </div>
      </div>

      <!-- NDR AI Resolution Funnel (1 Col) -->
      <div class="p-5 rounded-3xl bg-white dark:bg-[#101623] border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-sm font-extrabold text-slate-900 dark:text-white font-display">NDR Recovery Funnel</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Automated WhatsApp AI Interventions</p>
          </div>
          <span class="text-xs font-mono font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/20">64% Saved</span>
        </div>

        <div class="space-y-2 text-xs">
          <div class="flex items-center justify-between p-2 rounded-lg bg-rose-500/10 text-rose-400 font-medium">
            <span>1. Delivery Failed (Door Locked/Unreachable)</span>
            <span class="font-mono font-bold">14 Cases</span>
          </div>
          <div class="flex items-center justify-between p-2 rounded-lg bg-amber-500/10 text-amber-400 font-medium">
            <span>2. Automated WhatsApp Bot Engaged</span>
            <span class="font-mono font-bold">12 Contacted</span>
          </div>
          <div class="flex items-center justify-between p-2 rounded-lg bg-cyan-500/10 text-cyan-400 font-medium">
            <span>3. Rescheduled / Address Landmark Added</span>
            <span class="font-mono font-bold">10 Confirmed</span>
          </div>
          <div class="flex items-center justify-between p-2 rounded-lg bg-emerald-500/10 text-emerald-400 font-bold">
            <span>4. Successfully Delivered to Doorstep</span>
            <span class="font-mono">9 Recovered</span>
          </div>
        </div>
      </div>

    </div>

    <!-- ===================================================================== -->
    <!-- MASTER ORDERS LEDGER & OPERATIONS TABLE                               -->
    <!-- ===================================================================== -->
    <div class="p-6 rounded-3xl bg-white dark:bg-[#101623] border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-4">
      
      <!-- Table Controls: Search, Filter Tabs & Dropdowns -->
      <div class="space-y-4">
        
        <!-- Filter Tabs -->
        <div class="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scroll text-xs border-b border-slate-200 dark:border-white/10">
          <button onclick="window.filterOrdersByTab('ALL', this)" class="order-tab-btn px-3 py-2 rounded-t-xl font-bold border-b-2 border-emerald-500 text-emerald-500 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>All Orders</span>
            <span id="tab-count-all" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400">14</span>
          </button>
          <button onclick="window.filterOrdersByTab('PROCESSING', this)" class="order-tab-btn px-3 py-2 rounded-t-xl font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>Ready to Dispatch</span>
            <span id="tab-count-processing" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-slate-100 dark:bg-white/5 text-slate-500">3</span>
          </button>
          <button onclick="window.filterOrdersByTab('SHIPPED', this)" class="order-tab-btn px-3 py-2 rounded-t-xl font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>In Transit</span>
            <span id="tab-count-shipped" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-400">4</span>
          </button>
          <button onclick="window.filterOrdersByTab('OUT_FOR_DELIVERY', this)" class="order-tab-btn px-3 py-2 rounded-t-xl font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>Out for Delivery</span>
            <span id="tab-count-outForDelivery" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-blue-500/10 text-blue-400">1</span>
          </button>
          <button onclick="window.filterOrdersByTab('DELIVERED', this)" class="order-tab-btn px-3 py-2 rounded-t-xl font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>Delivered</span>
            <span id="tab-count-delivered" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400">3</span>
          </button>
          <button onclick="window.filterOrdersByTab('NDR_PENDING', this)" class="order-tab-btn px-3 py-2 rounded-t-xl font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span class="text-rose-500 font-bold">NDR Action Needed</span>
            <span id="tab-count-ndr" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-rose-500/15 text-rose-400 font-bold">2</span>
          </button>
          <button onclick="window.filterOrdersByTab('RTO', this)" class="order-tab-btn px-3 py-2 rounded-t-xl font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>RTO / Returns</span>
            <span id="tab-count-rto" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-amber-500/10 text-amber-400">1</span>
          </button>
        </div>

        <!-- Search Bar and Dropdown Filters -->
        <div class="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          
          <!-- Search Input -->
          <div class="md:col-span-2 relative">
            <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm notranslate" translate="no">search</span>
            <input type="text" id="order-search-input" oninput="window.handleOrderSearchInput(event)" placeholder="Search orders (#ODR-8841), customer name, phone, city, AWB..." class="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 text-xs">
          </div>

          <!-- Courier Dropdown -->
          <select id="order-courier-filter" onchange="window.handleOrderFilterChange()" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 text-xs">
            <option value="ALL">All Couriers (BlueDart, Delhivery, Shadowfax...)</option>
            <option value="BLUEDART">BlueDart Air</option>
            <option value="DELHIVERY">Delhivery Express</option>
            <option value="XPRESSBEES">Xpressbees Surface</option>
            <option value="SHADOWFAX">Shadowfax Hyperlocal</option>
            <option value="DTDC">DTDC Express</option>
          </select>

          <!-- Sales Channel Dropdown -->
          <select id="order-channel-filter" onchange="window.handleOrderFilterChange()" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 text-xs">
            <option value="ALL">All Sales Channels</option>
            <option value="STOREFRONT">Direct Storefront</option>
            <option value="ONDC">ONDC Protocol Network</option>
            <option value="WHATSAPP">WhatsApp Commerce</option>
            <option value="INSTAGRAM">Instagram D2C</option>
          </select>

        </div>

      </div>

      <!-- Bulk Selection Toolbar (Appears when items checked) -->
      <div id="bulk-actions-bar" class="hidden p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between text-xs transition-all">
        <div class="flex items-center gap-2 text-emerald-400 font-bold">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">check_circle</span>
          <span id="bulk-selected-count">0 Orders Selected</span>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="window.applyBulkAction('BULK_AWB')" class="px-3 py-1.5 rounded-lg bg-emerald-500 text-white font-bold hover:bg-emerald-600 transition-all flex items-center gap-1 cursor-pointer">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">qr_code_2</span>
            <span>Assign AWBs</span>
          </button>
          <button onclick="window.applyBulkAction('BULK_MANIFEST')" class="px-3 py-1.5 rounded-lg bg-indigo-500 text-white font-bold hover:bg-indigo-600 transition-all flex items-center gap-1 cursor-pointer">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">receipt</span>
            <span>Generate Manifest</span>
          </button>
        </div>
      </div>

      <!-- Orders Table -->
      <div class="overflow-x-auto custom-scroll rounded-2xl border border-slate-200 dark:border-white/5">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="border-b border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-600 dark:text-slate-400 uppercase tracking-wider font-bold bg-slate-50/50 dark:bg-white/[0.02]">
              <th class="py-3 px-3 w-8">
                <input type="checkbox" id="select-all-orders" onchange="window.toggleSelectAllOrders(this)" class="rounded text-emerald-500 focus:ring-emerald-500">
              </th>
              <th class="py-3 px-3">Order &amp; Channel</th>
              <th class="py-3 px-3">Customer &amp; City</th>
              <th class="py-3 px-3">Items Summary</th>
              <th class="py-3 px-3">Payment</th>
              <th class="py-3 px-3">Courier &amp; AWB</th>
              <th class="py-3 px-3">Status</th>
              <th class="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody id="orders-table-tbody" class="divide-y divide-slate-200 dark:divide-white/5">
            <!-- Dynamically populated by JS -->
          </tbody>
        </table>
      </div>

      <!-- Table Footer / Count Telemetry -->
      <div class="flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 gap-2">
        <div id="table-showing-telemetry">Showing 14 of 14 live orders</div>
        <div class="flex items-center gap-2 font-mono text-[11px]">
          <span>Next Auto-Sync: <span id="auto-sync-countdown" class="text-emerald-400 font-bold">20s</span></span>
          <span>•</span>
          <span class="text-emerald-400 font-bold">OMS Engine Active</span>
        </div>
      </div>

    </div>

  </main>

  <!-- ======================================================================= -->
  <!-- FOOTER                                                                  -->
  <!-- ======================================================================= -->
  <footer class="mt-auto border-t border-slate-200 dark:border-white/10 bg-white/50 dark:bg-[#070b13]/50 backdrop-blur-lg px-6 py-6 text-xs text-slate-500 dark:text-slate-400">
    <div class="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
      <div class="flex items-center gap-2">
        <img alt="Sellerz" class="h-6 w-6 object-contain" src="/static/sellerz-logo.jpeg">
        <span class="font-display font-bold text-slate-900 dark:text-white">SellerHub</span>
        <span>— Sovereign Bharat E-Commerce &amp; Multi-Carrier Logistics Operations</span>
      </div>
      <div class="flex items-center gap-4 text-[11px]">
        <a href="/seller" class="hover:text-emerald-500 transition-colors">Dashboard</a>
        <span>•</span>
        <a href="/seller/orders" class="hover:text-emerald-500 transition-colors font-bold text-emerald-400">Orders</a>
        <span>•</span>
        <a href="/studio" class="hover:text-emerald-500 transition-colors">AI Studio</a>
        <span>•</span>
        <a href="/store-ranking" class="hover:text-emerald-500 transition-colors">Leaderboard</a>
      </div>
    </div>
  </footer>

</div>

<!-- ========================================================================= -->
<!-- MODAL 1: LIVE COURIER TRACKING MODAL (#orders-tracking-modal)             -->
<!-- ========================================================================= -->
<div id="orders-tracking-modal" class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm hidden items-center justify-center p-4" style="display: none;">
  <div class="bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto custom-scroll">
    <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
      <div class="flex items-center gap-2.5">
        <span class="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 material-symbols-outlined notranslate" translate="no">local_shipping</span>
        <div>
          <h3 id="tracking-modal-title" class="text-base font-extrabold text-slate-900 dark:text-white font-display">Live Shipment Tracking</h3>
          <p id="tracking-modal-subtitle" class="text-xs text-slate-500 dark:text-slate-400 font-mono">AWB #BD992817462 • BlueDart Air</p>
        </div>
      </div>
      <button onclick="window.closeTrackingModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors cursor-pointer">
        <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Stepper Timeline Container -->
    <div class="space-y-4 pt-2">
      <div id="tracking-timeline-container" class="space-y-4 relative pl-6 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-white/10">
        <!-- Dynamically rendered timeline events -->
      </div>
    </div>

    <!-- Courier Handshake Info -->
    <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2 text-xs">
      <div class="flex justify-between">
        <span class="text-slate-500 dark:text-slate-400">Current Node:</span>
        <span id="tracking-current-location" class="font-bold text-slate-900 dark:text-white">Jaipur Fulfillment Hub</span>
      </div>
      <div class="flex justify-between">
        <span class="text-slate-500 dark:text-slate-400">Delivery Executive:</span>
        <span id="tracking-driver" class="font-bold text-slate-900 dark:text-white">Santosh Gowda (+91 98451 90812)</span>
      </div>
    </div>

    <div class="flex justify-end pt-2">
      <button onclick="window.closeTrackingModal()" class="px-5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-800 dark:text-white text-xs font-bold transition-all cursor-pointer">
        Close Window
      </button>
    </div>
  </div>
</div>

<!-- ========================================================================= -->
<!-- MODAL 2: 4x6" THERMAL SHIPPING LABEL MODAL (#orders-label-modal)          -->
<!-- ========================================================================= -->
<div id="orders-label-modal" class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm hidden items-center justify-center p-4" style="display: none;">
  <div class="bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
    <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-emerald-500 notranslate" translate="no">print</span>
        <h3 class="text-sm font-extrabold text-slate-900 dark:text-white font-display">Thermal Shipping Label (4x6")</h3>
      </div>
      <button onclick="window.closeLabelModal()" class="text-slate-400 hover:text-white transition-colors cursor-pointer">
        <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Thermal Label Preview Frame -->
    <div id="thermal-label-preview" class="p-4 bg-white text-black font-sans text-xs border-2 border-dashed border-slate-400 rounded-xl space-y-3">
      <div class="flex justify-between items-center border-b pb-2">
        <div>
          <div class="font-black text-sm uppercase" id="label-carrier">BLUEDART AIR</div>
          <div class="text-[10px] font-mono">PRIORITY EXPRESS</div>
        </div>
        <div class="text-right">
          <div class="font-mono font-bold text-xs" id="label-routing-code">DEL-BOM-AIR</div>
          <div class="text-[9px] font-mono">E-WAY: 881290334812</div>
        </div>
      </div>

      <!-- Barcode simulation -->
      <div class="text-center py-2 space-y-1 bg-slate-100 rounded">
        <div class="font-mono text-xs tracking-widest font-black" id="label-awb-barcode">|||||| | |||| ||| ||||||| | |||||</div>
        <div class="font-mono text-[10px] font-bold" id="label-awb">BD992817462</div>
      </div>

      <div class="border-b pb-2 space-y-1">
        <div class="text-[9px] font-bold uppercase text-slate-500">Deliver To (Consignee):</div>
        <div class="font-bold text-xs" id="label-customer-name">Aarav Deshmukh</div>
        <div class="text-[11px]" id="label-customer-address">Flat 402, Lotus Towers, Andheri West, Mumbai, 400053</div>
        <div class="text-[10px] font-mono" id="label-customer-phone">Ph: +91 98220 11223</div>
      </div>

      <div class="flex justify-between items-center text-[10px] border-b pb-2">
        <div>
          <span class="font-bold">Order #:</span> <span id="label-order-number" class="font-mono">ODR-2024-8841</span>
        </div>
        <div>
          <span class="font-bold">Payment:</span> <span id="label-payment" class="font-mono font-bold text-emerald-700">PREPAID UPI</span>
        </div>
      </div>

      <div class="flex justify-between text-[9px] text-slate-600">
        <div>Shipper: ArtisanCrafts by Priya, Jaipur</div>
        <div>GSTIN: 08AAACP1234F1Z8</div>
      </div>
    </div>

    <!-- Actions -->
    <div class="flex items-center justify-end gap-2 pt-2">
      <button onclick="window.closeLabelModal()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-800 dark:text-white text-xs font-bold transition-all cursor-pointer">
        Cancel
      </button>
      <button onclick="window.printThermalLabel()" class="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-md cursor-pointer">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>
        <span>Print 4x6 Label</span>
      </button>
    </div>
  </div>
</div>

<!-- ========================================================================= -->
<!-- MODAL 3: NDR AI RESOLUTION ASSISTANT (#orders-ndr-modal)                  -->
<!-- ========================================================================= -->
<div id="orders-ndr-modal" class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm hidden items-center justify-center p-4" style="display: none;">
  <div class="bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
    <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-rose-500 notranslate" translate="no">support_agent</span>
        <div>
          <h3 class="text-sm font-extrabold text-slate-900 dark:text-white font-display">AI NDR Resolution Studio</h3>
          <p id="ndr-modal-subtitle" class="text-xs text-rose-400 font-mono">Non-Delivery Report #ODR-2024-8845</p>
        </div>
      </div>
      <button onclick="window.closeNdrModal()" class="text-slate-400 hover:text-white transition-colors cursor-pointer">
        <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
      </button>
    </div>

    <div class="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-1.5">
      <div class="text-[11px] font-bold text-rose-400 flex items-center gap-1.5">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">warning</span>
        <span>Courier Exception Reported:</span>
      </div>
      <p id="ndr-modal-reason" class="text-xs text-slate-700 dark:text-slate-200 font-medium">Consignee unavailable at address (Door locked).</p>
    </div>

    <div class="space-y-2 text-xs">
      <div class="font-bold text-slate-700 dark:text-slate-300">Select Resolution Strategy:</div>
      
      <button onclick="window.submitNdrAction('WHATSAPP_CONTACT')" class="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-emerald-500/10 border border-slate-200 dark:border-white/10 text-left transition-all group cursor-pointer flex items-center justify-between">
        <div>
          <div class="font-bold text-slate-900 dark:text-white group-hover:text-emerald-400 flex items-center gap-1.5">
            <span>💬 Trigger Automated WhatsApp Bot</span>
            <span class="px-1.5 py-0.2 rounded text-[9px] font-mono bg-emerald-500/10 text-emerald-400">Instant</span>
          </div>
          <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Sends interactive slot selector &amp; landmark pin request to buyer.</div>
        </div>
        <span class="material-symbols-outlined text-sm text-slate-400 group-hover:text-emerald-400 notranslate" translate="no">chevron_right</span>
      </button>

      <button onclick="window.submitNdrAction('REATTEMPT')" class="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-cyan-500/10 border border-slate-200 dark:border-white/10 text-left transition-all group cursor-pointer flex items-center justify-between">
        <div>
          <div class="font-bold text-slate-900 dark:text-white group-hover:text-cyan-400 flex items-center gap-1.5">
            <span>🔄 Reschedule Delivery for Tomorrow</span>
            <span class="px-1.5 py-0.2 rounded text-[9px] font-mono bg-cyan-500/10 text-cyan-400">Courier SLA</span>
          </div>
          <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Instructs courier dispatch hub for morning re-delivery attempt.</div>
        </div>
        <span class="material-symbols-outlined text-sm text-slate-400 group-hover:text-cyan-400 notranslate" translate="no">chevron_right</span>
      </button>

      <button onclick="window.submitNdrAction('RTO')" class="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-rose-500/10 border border-slate-200 dark:border-white/10 text-left transition-all group cursor-pointer flex items-center justify-between">
        <div>
          <div class="font-bold text-slate-900 dark:text-white group-hover:text-rose-400 flex items-center gap-1.5">
            <span>↩️ Initiate Return to Origin (RTO)</span>
            <span class="px-1.5 py-0.2 rounded text-[9px] font-mono bg-rose-500/10 text-rose-400">Reverse</span>
          </div>
          <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Cancels further delivery attempts and returns parcel to Jaipur.</div>
        </div>
        <span class="material-symbols-outlined text-sm text-slate-400 group-hover:text-rose-400 notranslate" translate="no">chevron_right</span>
      </button>
    </div>

    <div class="flex justify-end pt-2">
      <button onclick="window.closeNdrModal()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-800 dark:text-white text-xs font-bold transition-all cursor-pointer">
        Dismiss
      </button>
    </div>
  </div>
</div>

<!-- ========================================================================= -->
<!-- MODAL 4: COURIER RE-ALLOCATION MODAL (#orders-courier-modal)              -->
<!-- ========================================================================= -->
<div id="orders-courier-modal" class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm hidden items-center justify-center p-4" style="display: none;">
  <div class="bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
    <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-indigo-400 notranslate" translate="no">swap_horiz</span>
        <h3 class="text-sm font-extrabold text-slate-900 dark:text-white font-display">Re-Assign Courier &amp; AWB</h3>
      </div>
      <button onclick="window.closeCourierModal()" class="text-slate-400 hover:text-white transition-colors cursor-pointer">
        <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
      </button>
    </div>

    <div class="space-y-2 text-xs">
      <div class="font-bold text-slate-700 dark:text-slate-300">Select Carrier Partner:</div>

      <div onclick="window.selectCourier('BLUEDART', 'BlueDart Air')" class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-emerald-500/10 border border-slate-200 dark:border-white/10 transition-all cursor-pointer flex justify-between items-center group">
        <div>
          <div class="font-bold text-slate-900 dark:text-white group-hover:text-emerald-400">BlueDart Air Express</div>
          <div class="text-[10px] text-slate-400">Next-Day Flight SLA • Insured</div>
        </div>
        <div class="text-right font-mono text-emerald-400 font-bold">₹68</div>
      </div>

      <div onclick="window.selectCourier('DELHIVERY', 'Delhivery Express')" class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-emerald-500/10 border border-slate-200 dark:border-white/10 transition-all cursor-pointer flex justify-between items-center group">
        <div>
          <div class="font-bold text-slate-900 dark:text-white group-hover:text-emerald-400">Delhivery Express Surface</div>
          <div class="text-[10px] text-slate-400">2-Day Delivery • Widest Coverage</div>
        </div>
        <div class="text-right font-mono text-emerald-400 font-bold">₹44</div>
      </div>

      <div onclick="window.selectCourier('SHADOWFAX', 'Shadowfax Hyperlocal')" class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-emerald-500/10 border border-slate-200 dark:border-white/10 transition-all cursor-pointer flex justify-between items-center group">
        <div>
          <div class="font-bold text-slate-900 dark:text-white group-hover:text-emerald-400">Shadowfax Hyperlocal</div>
          <div class="text-[10px] text-slate-400">Same-Day 4-Hour Express</div>
        </div>
        <div class="text-right font-mono text-emerald-400 font-bold">₹55</div>
      </div>
    </div>

    <div class="flex justify-end pt-2">
      <button onclick="window.closeCourierModal()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-800 dark:text-white text-xs font-bold transition-all cursor-pointer">
        Cancel
      </button>
    </div>
  </div>
</div>

<!-- ========================================================================= -->
<!-- TOAST NOTIFICATION CONTAINER                                              -->
<!-- ========================================================================= -->
<div id="seller-toast-container" class="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none"></div>

<!-- ========================================================================= -->
<!-- CORE CLIENT JAVASCRIPT & REAL-TIME SILENT SYNC ENGINE                     -->
<!-- ========================================================================= -->
<script>
(function() {
  const currentStoreId = 'store_artisan_01';
  let allOrdersData = [];
  let currentActiveTab = 'ALL';
  let currentSearchQuery = '';
  let selectedOrderIds = new Set();
  let activeTrackingOrderId = null;
  let activeNdrOrderId = null;
  let activeCourierOrderId = null;
  let activeLabelOrderId = null;

  // Global Toast Dispatcher
  window.sellerShowToast = function(msg, icon = 'check_circle') {
    const container = document.getElementById('seller-toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'px-4 py-3 rounded-2xl bg-slate-900/95 dark:bg-white/95 text-white dark:text-slate-900 font-medium text-xs shadow-2xl flex items-center gap-2.5 border border-white/10 dark:border-black/10 transform transition-all duration-300 translate-y-4 opacity-0 pointer-events-auto';
    toast.innerHTML = '<span class="material-symbols-outlined text-emerald-400 dark:text-emerald-600 text-sm notranslate" translate="no">' + icon + '</span><span>' + msg + '</span>';
    container.appendChild(toast);
    requestAnimationFrame(() => {
      toast.classList.remove('translate-y-4', 'opacity-0');
    });
    setTimeout(() => {
      toast.classList.add('translate-y-4', 'opacity-0');
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  };

  // Clock Telemetry
  function startTerminalClock() {
    function tick() {
      const el = document.getElementById('top-bar-clock');
      if (el) {
        const now = new Date();
        const timeStr = now.toLocaleTimeString('en-IN', { hour12: false, timeZone: 'Asia/Kolkata' });
        el.textContent = timeStr + ' IST';
      }
    }
    tick();
    setInterval(tick, 1000);
  }

  // Silent Orders Fetcher
  window.fetchOrdersSilently = async function() {
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/orders');
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        allOrdersData = data.orders;
        updateTabCounts(data.counts);
        renderOrdersTable();
      }
    } catch(e) {
      console.warn('Orders fetch retry silently:', e);
    }
  };

  // Silent Analytics Fetcher
  window.fetchOrderAnalyticsSilently = async function() {
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/orders/analytics');
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && data.kpis) {
        const k = data.kpis;
        const totalEl = document.getElementById('kpi-total-orders');
        const gmvEl = document.getElementById('kpi-total-gmv');
        const readyEl = document.getElementById('kpi-ready-dispatch');
        const inTransitEl = document.getElementById('kpi-in-transit');
        const ndrEl = document.getElementById('kpi-ndr-count');
        const costEl = document.getElementById('kpi-avg-cost');
        const savingsEl = document.getElementById('kpi-monthly-savings');

        if (totalEl) totalEl.textContent = k.totalOrders || '128';
        if (gmvEl) gmvEl.textContent = '₹' + Number(k.totalGmv || 482900).toLocaleString('en-IN') + ' GMV';
        if (readyEl) readyEl.textContent = k.readyToDispatch || '24';
        if (inTransitEl) inTransitEl.textContent = k.inTransit || '68';
        if (ndrEl) ndrEl.textContent = k.ndrPending || '6';
        if (costEl) costEl.textContent = '₹' + (k.avgShippingCost || 48.20).toFixed(2);
        if (savingsEl) savingsEl.textContent = '₹' + Number(k.monthlySavings || 18450).toLocaleString('en-IN') + ' Saved';
      }
    } catch(e) {}
  };

  function updateTabCounts(counts) {
    if (!counts) return;
    const map = {
      'tab-count-all': counts.all,
      'tab-count-processing': counts.processing,
      'tab-count-shipped': counts.shipped,
      'tab-count-outForDelivery': counts.outForDelivery,
      'tab-count-delivered': counts.delivered,
      'tab-count-ndr': counts.ndr,
      'tab-count-rto': counts.rto
    };
    for (const [id, val] of Object.entries(map)) {
      const el = document.getElementById(id);
      if (el) el.textContent = val !== undefined ? val : 0;
    }
    const sidebarBadge = document.getElementById('sidebar-order-badge');
    if (sidebarBadge) sidebarBadge.textContent = counts.all + ' Live';
  }

  // Filter & Search Handlers
  window.filterOrdersByTab = function(tabName, btn) {
    currentActiveTab = tabName;
    document.querySelectorAll('.order-tab-btn').forEach(b => {
      b.classList.remove('border-b-2', 'border-emerald-500', 'text-emerald-500', 'font-bold');
      b.classList.add('text-slate-500', 'dark:text-slate-400', 'font-medium');
    });
    if (btn) {
      btn.classList.remove('text-slate-500', 'dark:text-slate-400', 'font-medium');
      btn.classList.add('border-b-2', 'border-emerald-500', 'text-emerald-500', 'font-bold');
    }
    renderOrdersTable();
  };

  window.handleOrderSearchInput = function(e) {
    currentSearchQuery = e.target.value.toLowerCase().trim();
    renderOrdersTable();
  };

  window.handleOrderFilterChange = function() {
    renderOrdersTable();
  };

  // Render Table Rows
  function renderOrdersTable() {
    const tbody = document.getElementById('orders-table-tbody');
    if (!tbody) return;

    const courierFilter = document.getElementById('order-courier-filter')?.value || 'ALL';
    const channelFilter = document.getElementById('order-channel-filter')?.value || 'ALL';

    let filtered = allOrdersData.filter(o => {
      // Tab status check
      if (currentActiveTab === 'PROCESSING') {
        if (o.orderStatus !== 'PROCESSING' && o.orderStatus !== 'PENDING' && o.orderStatus !== 'CONFIRMED') return false;
      } else if (currentActiveTab === 'SHIPPED') {
        if (o.orderStatus !== 'SHIPPED') return false;
      } else if (currentActiveTab === 'OUT_FOR_DELIVERY') {
        if (o.orderStatus !== 'OUT_FOR_DELIVERY') return false;
      } else if (currentActiveTab === 'DELIVERED') {
        if (o.orderStatus !== 'DELIVERED') return false;
      } else if (currentActiveTab === 'NDR_PENDING') {
        if (o.orderStatus !== 'NDR_PENDING') return false;
      } else if (currentActiveTab === 'RTO') {
        if (o.orderStatus !== 'RTO_INITIATED' && o.orderStatus !== 'RTO_DELIVERED') return false;
      }

      // Courier check
      if (courierFilter !== 'ALL') {
        if (o.logistics?.carrierCode?.toUpperCase() !== courierFilter.toUpperCase()) return false;
      }

      // Channel check
      if (channelFilter !== 'ALL') {
        if (o.channel?.toUpperCase() !== channelFilter.toUpperCase()) return false;
      }

      // Search query check
      if (currentSearchQuery) {
        const q = currentSearchQuery;
        const matchesOrder = o.orderNumber?.toLowerCase().includes(q);
        const matchesName = o.customer?.name?.toLowerCase().includes(q);
        const matchesPhone = o.customer?.phone?.includes(q);
        const matchesCity = o.customer?.city?.toLowerCase().includes(q);
        const matchesAwb = o.logistics?.awbNumber?.toLowerCase().includes(q);
        const matchesItem = o.items?.some(it => it.title?.toLowerCase().includes(q));
        if (!matchesOrder && !matchesName && !matchesPhone && !matchesCity && !matchesAwb && !matchesItem) return false;
      }

      return true;
    });

    const showingEl = document.getElementById('table-showing-telemetry');
    if (showingEl) showingEl.textContent = 'Showing ' + filtered.length + ' of ' + allOrdersData.length + ' live orders';

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center py-10 text-slate-400">No orders match the selected filters.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(o => {
      const isSelected = selectedOrderIds.has(o.id);
      
      // Status pill styles
      let statusPill = '';
      if (o.orderStatus === 'PROCESSING') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">Ready to Ship</span>';
      } else if (o.orderStatus === 'SHIPPED') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">In Transit</span>';
      } else if (o.orderStatus === 'OUT_FOR_DELIVERY') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">Out for Delivery</span>';
      } else if (o.orderStatus === 'DELIVERED') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Delivered</span>';
      } else if (o.orderStatus === 'NDR_PENDING') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 animate-pulse">NDR Action</span>';
      } else if (o.orderStatus === 'RTO_INITIATED' || o.orderStatus === 'RTO_DELIVERED') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">RTO Return</span>';
      } else {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-500/10 text-slate-400">' + o.orderStatus + '</span>';
      }

      // Channel badge
      const channel = o.channel || 'STOREFRONT';
      let channelBadge = '<span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-500">D2C</span>';
      if (channel === 'ONDC') channelBadge = '<span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">ONDC</span>';
      if (channel === 'WHATSAPP') channelBadge = '<span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-green-500/15 text-green-400 border border-green-500/30">WhatsApp</span>';
      if (channel === 'INSTAGRAM') channelBadge = '<span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-pink-500/15 text-pink-400 border border-pink-500/30">Insta</span>';

      const firstItem = o.items && o.items[0] ? o.items[0] : { title: 'Product Order', quantity: 1, unitPrice: o.totalAmount };
      const awb = o.logistics?.awbNumber || 'PENDING';
      const carrier = o.logistics?.carrier || 'BlueDart Air';
      const isCod = o.paymentMethod === 'COD';

      return \`
        <tr class="order-table-row hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all group \${isSelected ? 'bg-emerald-500/[0.04]' : ''}">
          <td class="py-3.5 px-3">
            <input type="checkbox" onchange="window.toggleOrderSelection('\${o.id}', this)" \${isSelected ? 'checked' : ''} class="order-row-checkbox rounded text-emerald-500 focus:ring-emerald-500">
          </td>
          <td class="py-3.5 px-3">
            <div class="flex items-center gap-1.5">
              <span class="font-mono font-bold text-slate-900 dark:text-white">\${o.orderNumber}</span>
              \${channelBadge}
            </div>
            <div class="text-[10px] text-slate-400 mt-0.5">31 Oct 2026 • Live</div>
          </td>
          <td class="py-3.5 px-3">
            <div class="font-bold text-slate-900 dark:text-white">\${o.customer.name}</div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <span>\${o.customer.city}, \${o.customer.state}</span>
              <span class="px-1 py-0.2 rounded text-[9px] font-mono bg-slate-100 dark:bg-white/5">\${o.customer.pincode}</span>
            </div>
          </td>
          <td class="py-3.5 px-3">
            <div class="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]" title="\${firstItem.title}">\${firstItem.title}</div>
            <div class="text-[10px] text-slate-400">Qty: \${firstItem.quantity} \${o.items.length > 1 ? '(+' + (o.items.length - 1) + ' more)' : ''}</div>
          </td>
          <td class="py-3.5 px-3">
            <div class="font-mono font-bold text-slate-900 dark:text-white">₹\${Number(o.totalAmount).toLocaleString('en-IN')}</div>
            <div class="text-[10px] font-medium \${isCod ? 'text-amber-500' : 'text-emerald-500'}">
              \${isCod ? 'COD (Verified)' : 'Prepaid UPI'}
            </div>
          </td>
          <td class="py-3.5 px-3">
            <div class="font-bold text-slate-900 dark:text-white text-[11px] flex items-center gap-1">
              <span>\${carrier}</span>
            </div>
            <div class="flex items-center gap-1 mt-0.5">
              <span class="font-mono text-[10px] text-cyan-400 bg-cyan-500/10 px-1.5 py-0.2 rounded">\${awb}</span>
              <button onclick="window.copyToClipboard('\${awb}', 'AWB copied to clipboard!')" class="text-slate-400 hover:text-white transition-colors cursor-pointer" title="Copy AWB">
                <span class="material-symbols-outlined text-xs notranslate" translate="no">content_copy</span>
              </button>
            </div>
          </td>
          <td class="py-3.5 px-3">
            \${statusPill}
          </td>
          <td class="py-3.5 px-3 text-right">
            <div class="flex items-center justify-end gap-1.5">
              <button onclick="window.openTrackingModal('\${o.id}')" title="Track Live GPS" class="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-cyan-500/20 text-slate-600 dark:text-slate-300 hover:text-cyan-400 transition-all cursor-pointer">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">near_me</span>
              </button>
              <button onclick="window.openLabelModal('\${o.id}')" title="Print 4x6 Thermal Label" class="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-600 dark:text-slate-300 hover:text-emerald-400 transition-all cursor-pointer">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>
              </button>
              <button onclick="window.openCourierModal('\${o.id}')" title="Change Courier Partner" class="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-indigo-500/20 text-slate-600 dark:text-slate-300 hover:text-indigo-400 transition-all cursor-pointer">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">swap_horiz</span>
              </button>
              \${o.orderStatus === 'NDR_PENDING' ? \`
                <button onclick="window.openNdrModal('\${o.id}')" title="Resolve NDR" class="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 font-bold transition-all cursor-pointer animate-bounce">
                  <span class="material-symbols-outlined text-sm notranslate" translate="no">support_agent</span>
                </button>
              \` : ''}
            </div>
          </td>
        </tr>
      \`;
    }).join('');
  }

  // Checkbox Selection Logic
  window.toggleOrderSelection = function(orderId, checkbox) {
    if (checkbox.checked) selectedOrderIds.add(orderId);
    else selectedOrderIds.delete(orderId);
    updateBulkToolbar();
  };

  window.toggleSelectAllOrders = function(masterCheckbox) {
    const checkboxes = document.querySelectorAll('.order-row-checkbox');
    checkboxes.forEach(cb => {
      cb.checked = masterCheckbox.checked;
    });
    if (masterCheckbox.checked) {
      allOrdersData.forEach(o => selectedOrderIds.add(o.id));
    } else {
      selectedOrderIds.clear();
    }
    updateBulkToolbar();
  };

  function updateBulkToolbar() {
    const bar = document.getElementById('bulk-actions-bar');
    const countEl = document.getElementById('bulk-selected-count');
    if (!bar || !countEl) return;
    if (selectedOrderIds.size > 0) {
      bar.classList.remove('hidden');
      countEl.textContent = selectedOrderIds.size + ' Orders Selected';
    } else {
      bar.classList.add('hidden');
    }
  }

  // Modal Controllers
  window.openTrackingModal = function(orderId) {
    activeTrackingOrderId = orderId;
    const order = allOrdersData.find(o => o.id === orderId);
    if (!order) return;
    const m = document.getElementById('orders-tracking-modal');
    if (!m) return;
    
    document.getElementById('tracking-modal-title').textContent = 'Tracking ' + order.orderNumber;
    document.getElementById('tracking-modal-subtitle').textContent = (order.logistics?.carrier || 'BlueDart Air') + ' • AWB #' + (order.logistics?.awbNumber || 'PENDING');
    document.getElementById('tracking-current-location').textContent = order.logistics?.currentLocation || (order.customer.city + ' Sort Facility');
    document.getElementById('tracking-driver').textContent = (order.logistics?.driverName || 'Ramesh Patel') + ' (' + (order.logistics?.driverPhone || '+91 98451 22910') + ')';

    const timelineContainer = document.getElementById('tracking-timeline-container');
    const timeline = order.logistics?.trackingTimeline || [
      { status: 'CONFIRMED', title: 'Order Placed & Verified', location: 'Jaipur Workshop Hub', timestamp: order.createdAt },
      { status: 'PACKED', title: 'Quality Audited & Packaged', location: 'Jaipur Fulfillment Node', timestamp: order.createdAt }
    ];

    timelineContainer.innerHTML = timeline.map((ev, i) => \`
      <div class="relative flex items-start gap-3">
        <span class="w-3.5 h-3.5 rounded-full \${i === timeline.length - 1 ? 'bg-emerald-500 ring-4 ring-emerald-500/20' : 'bg-slate-300 dark:bg-white/30'} -ml-[23px] mt-0.5"></span>
        <div class="space-y-0.5">
          <div class="text-xs font-bold text-slate-900 dark:text-white">\${ev.title}</div>
          <div class="text-[10px] text-slate-500 dark:text-slate-400 font-mono">\${ev.location} • \${new Date(ev.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
          \${ev.note ? '<div class="text-[10px] text-emerald-400 font-medium">' + ev.note + '</div>' : ''}
        </div>
      </div>
    \`).join('');

    m.style.display = 'flex';
  };

  window.closeTrackingModal = function() {
    const m = document.getElementById('orders-tracking-modal');
    if (m) m.style.display = 'none';
  };

  window.openLabelModal = function(orderId) {
    activeLabelOrderId = orderId;
    const order = allOrdersData.find(o => o.id === orderId);
    if (!order) return;
    const m = document.getElementById('orders-label-modal');
    if (!m) return;

    document.getElementById('label-carrier').textContent = (order.logistics?.carrier || 'BLUEDART AIR').toUpperCase();
    document.getElementById('label-awb').textContent = order.logistics?.awbNumber || 'BD992817462';
    document.getElementById('label-order-number').textContent = order.orderNumber;
    document.getElementById('label-customer-name').textContent = order.customer.name;
    document.getElementById('label-customer-address').textContent = order.customer.address + ', ' + order.customer.city + ' - ' + order.customer.pincode;
    document.getElementById('label-customer-phone').textContent = 'Ph: ' + order.customer.phone;
    document.getElementById('label-payment').textContent = order.paymentMethod === 'COD' ? 'CASH ON DELIVERY (₹' + order.totalAmount + ')' : 'PREPAID UPI (PAID)';

    m.style.display = 'flex';
  };

  window.closeLabelModal = function() {
    const m = document.getElementById('orders-label-modal');
    if (m) m.style.display = 'none';
  };

  window.printThermalLabel = function() {
    window.print();
  };

  window.openNdrModal = function(orderId) {
    activeNdrOrderId = orderId;
    const order = allOrdersData.find(o => o.id === orderId);
    if (!order) return;
    const m = document.getElementById('orders-ndr-modal');
    if (!m) return;

    document.getElementById('ndr-modal-subtitle').textContent = 'Non-Delivery Exception for ' + order.orderNumber;
    document.getElementById('ndr-modal-reason').textContent = order.logistics?.ndrDetails?.reason || 'Consignee unavailable at address (Door locked).';

    m.style.display = 'flex';
  };

  window.closeNdrModal = function() {
    const m = document.getElementById('orders-ndr-modal');
    if (m) m.style.display = 'none';
  };

  window.submitNdrAction = async function(action) {
    if (!activeNdrOrderId) return;
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/orders/' + activeNdrOrderId + '/ndr-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        window.sellerShowToast(data.message || 'NDR action applied successfully!', 'verified');
        window.closeNdrModal();
        await window.fetchOrdersSilently();
      }
    } catch(e) {
      window.sellerShowToast('Failed to apply NDR action', 'error');
    }
  };

  window.openCourierModal = function(orderId) {
    activeCourierOrderId = orderId;
    const m = document.getElementById('orders-courier-modal');
    if (m) m.style.display = 'flex';
  };

  window.closeCourierModal = function() {
    const m = document.getElementById('orders-courier-modal');
    if (m) m.style.display = 'none';
  };

  window.selectCourier = async function(carrierCode, carrierName) {
    if (!activeCourierOrderId) return;
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/orders/' + activeCourierOrderId + '/assign-courier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ carrierCode, carrierName })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        window.sellerShowToast(data.message || 'Courier assigned!', 'local_shipping');
        window.closeCourierModal();
        await window.fetchOrdersSilently();
      }
    } catch(e) {
      window.sellerShowToast('Error assigning courier', 'error');
    }
  };

  // Bulk Actions
  window.applyBulkAction = async function(action) {
    const ids = Array.from(selectedOrderIds);
    if (ids.length === 0) return;
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/orders/bulk-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, orderIds: ids })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        window.sellerShowToast(data.message || 'Bulk operation completed', 'done_all');
        selectedOrderIds.clear();
        updateBulkToolbar();
        await window.fetchOrdersSilently();
      }
    } catch(e) {}
  };

  window.triggerBulkAwbModal = function() {
    if (selectedOrderIds.size === 0) {
      allOrdersData.forEach(o => selectedOrderIds.add(o.id));
      updateBulkToolbar();
    }
    window.applyBulkAction('BULK_AWB');
  };

  window.triggerBulkManifestModal = function() {
    if (selectedOrderIds.size === 0) {
      allOrdersData.forEach(o => selectedOrderIds.add(o.id));
      updateBulkToolbar();
    }
    window.applyBulkAction('BULK_MANIFEST');
  };

  window.exportGstCsv = function() {
    const headers = ['Order Number', 'Date', 'Customer', 'City', 'State', 'Pincode', 'Total Amount', 'Tax Amount', 'Payment Method', 'Carrier', 'AWB'];
    const rows = allOrdersData.map(o => [
      o.orderNumber,
      o.createdAt,
      '"' + o.customer.name + '"',
      '"' + o.customer.city + '"',
      '"' + o.customer.state + '"',
      o.customer.pincode,
      o.totalAmount,
      o.taxAmount,
      o.paymentMethod,
      o.logistics?.carrier || 'BlueDart Air',
      o.logistics?.awbNumber || 'PENDING'
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'SellerHub_GST_Orders_' + new Date().toISOString().split('T')[0] + '.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.sellerShowToast('GST CSV Exported successfully!', 'file_download');
  };

  window.refreshAllOrdersSilently = async function(manualToast = false) {
    const btn = document.getElementById('refresh-telemetry-btn');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-base animate-spin notranslate" translate="no">sync</span>';
    await window.fetchOrdersSilently();
    await window.fetchOrderAnalyticsSilently();
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-base notranslate" translate="no">sync</span>';
    if (manualToast) window.sellerShowToast('Live telemetry synchronized across all couriers', 'sync');
  };

  window.copyToClipboard = function(text, toastMsg) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      window.sellerShowToast(toastMsg || 'Copied to clipboard!', 'content_copy');
    }
  };

  // Auto-sync countdown timer
  let countdownSecs = 20;
  setInterval(() => {
    countdownSecs--;
    const el = document.getElementById('auto-sync-countdown');
    if (el) el.textContent = countdownSecs + 's';
    if (countdownSecs <= 0) {
      countdownSecs = 20;
      window.refreshAllOrdersSilently(false);
    }
  }, 1000);

  // Initial Load
  document.addEventListener('DOMContentLoaded', () => {
    startTerminalClock();
    window.refreshAllOrdersSilently(false);
  });
})();
</script>

</body>
</html>`;

fs.writeFileSync('stitch-designs/seller_orders.html', ordersPage, 'utf8');
console.log('Successfully wrote stitch-designs/seller_orders.html, total bytes:', ordersPage.length);

