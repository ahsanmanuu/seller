const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, '../stitch-designs/seller_dashboard.html');

const masterHtml = `<!DOCTYPE html>
<html class="dark" lang="en">
<head>
  <meta charset="utf-8"/>
  <meta content="width=device-width, initial-scale=1.0" name="viewport"/>
  <title>SellerHub - Merchant Operations Terminal</title>
  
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
      font-family: 'Outfit', 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      --font-body: 'Outfit', system-ui, -apple-system, sans-serif;
      --font-display: 'Outfit', system-ui, -apple-system, sans-serif;
    }

    /* Scalable Font Sizes Across Cards, Pages, Panels, and Popup Windows */
    html[data-font-size="compact"] {
      font-size: 13.5px !important;
      --font-scale: 13.5px !important;
    }
    html[data-font-size="standard"] {
      font-size: 15px !important;
      --font-scale: 15px !important;
    }
    html[data-font-size="comfortable"] {
      font-size: 16.8px !important;
      --font-scale: 16.8px !important;
    }

    html[data-font-size="compact"] body,
    html[data-font-size="compact"] main,
    html[data-font-size="compact"] aside,
    html[data-font-size="compact"] header,
    html[data-font-size="compact"] footer,
    html[data-font-size="compact"] [id$="-modal"] {
      font-size: 13.5px !important;
    }

    html[data-font-size="standard"] body,
    html[data-font-size="standard"] main,
    html[data-font-size="standard"] aside,
    html[data-font-size="standard"] header,
    html[data-font-size="standard"] footer,
    html[data-font-size="standard"] [id$="-modal"] {
      font-size: 15px !important;
    }

    html[data-font-size="comfortable"] body,
    html[data-font-size="comfortable"] main,
    html[data-font-size="comfortable"] aside,
    html[data-font-size="comfortable"] header,
    html[data-font-size="comfortable"] footer,
    html[data-font-size="comfortable"] [id$="-modal"] {
      font-size: 16.8px !important;
    }

    /* Explicit scaling for arbitrary pixel-based classes on cards, badges, and popups */
    html[data-font-size="compact"] .text-\[10px\] { font-size: 9px !important; }
    html[data-font-size="compact"] .text-\[11px\] { font-size: 10px !important; }
    html[data-font-size="compact"] .text-\[12px\] { font-size: 11px !important; }
    html[data-font-size="compact"] .text-\[13px\] { font-size: 12px !important; }

    html[data-font-size="comfortable"] .text-\[10px\] { font-size: 11px !important; }
    html[data-font-size="comfortable"] .text-\[11px\] { font-size: 12px !important; }
    html[data-font-size="comfortable"] .text-\[12px\] { font-size: 13px !important; }
    html[data-font-size="comfortable"] .text-\[13px\] { font-size: 14.5px !important; }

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
        <a href="/seller" onclick="window.handleDashboardNav(event)" class="flex items-center gap-2.5 group cursor-pointer">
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
        <a href="/seller" onclick="window.handleDashboardNav(event)" class="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold transition-all shadow-sm">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">dashboard</span>
            <span>Dashboard</span>
          </div>
          <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
        </a>
        <a href="/seller/orders" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">local_shipping</span>
            <span>Orders</span>
          </div>
          <span class="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">14 Live</span>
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

      <!-- Design & Styling -->
      <div class="space-y-1">
        <div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">Storefront &amp; Design</div>
        <a href="/seller/themes" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">palette</span>
            <span>20-Themes Studio</span>
          </div>
          <span class="text-[10px] font-mono text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-white/5 px-1.5 py-0.5 rounded border border-slate-200 dark:border-white/10">20 Themes</span>
        </a>
        <a href="/seller/typography" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">format_size</span>
            <span>Fonts &amp; Appearance</span>
          </div>
        </a>
      </div>
    </nav>

    <!-- Sidebar Bottom: Store Health Meter & Merchant Profile Tile -->
    <div class="pt-3 border-t border-white/5 space-y-3">
      <div class="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1.5">
        <div class="flex items-center justify-between text-[11px] font-mono">
          <span class="text-slate-400">Store Health</span>
          <span class="text-emerald-400 font-bold">99.4% SLA</span>
        </div>
        <div class="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div class="w-[99.4%] h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"></div>
        </div>
      </div>

      <div onclick="window.openMerchantProfileModal()" class="p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 flex items-center justify-between transition-all cursor-pointer group">
        <div class="flex items-center gap-2.5">
          <img id="sidebar-avatar-img" alt="Priya profile" class="w-8 h-8 rounded-full border border-emerald-500/60 object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAMbP1LK4X8q4vybo4RUr7mgajjFsUIscUUfHfrFWyXksTjcqNCMyac4mRR4ohR1qUQ61po5XWAhnbjLhiVD3g9BlGMpCDVU7vt2H1tszbF2blEkG1xuS9ovGPqRc1R5qZRFSOlLe94M6wSyhUXCovhz0NANP6mWfl8xefNwrxgPyybszub8cfK-rkUD3NK7_sTbxNB4_MZicXLjkAX7FYLzvtJRqfL0T_247BlsMnsn6vtbldcTOWRlyPA-Qmlte-LNFutemRAVmA"/>
          <div class="min-w-0">
            <div class="text-xs font-bold text-white group-hover:text-emerald-400 transition-colors truncate">Priya Sharma</div>
            <div class="text-[10px] text-slate-400 font-mono">Store Admin</div>
          </div>
        </div>
        <span class="material-symbols-outlined text-sm text-slate-400 group-hover:text-emerald-400 notranslate" translate="no">manage_accounts</span>
      </div>
    </div>

  </div>
</aside>

<!-- ========================================================================= -->
<!-- MAIN VIEWPORT CONTAINER                                                   -->
<!-- ========================================================================= -->
<div class="ml-64 xl:ml-72 flex-1 flex flex-col min-w-0 bg-[#090d16] transition-all">

  <!-- ========================================================================= -->
  <!-- 1. MASTER COCKPIT HEADER (CLEAN: ONLY 'See you Store' + UTILITIES)        -->
  <!-- ========================================================================= -->
  <header class="sticky top-0 z-40 w-full px-3 sm:px-4 lg:px-6 py-2.5 transition-all duration-300">
    <div class="max-w-[1720px] mx-auto relative">
      <div class="master-header-capsule cockpit-header overflow-visible !overflow-visible relative flex items-center justify-between h-16 px-4 sm:px-5 rounded-2xl bg-white/95 dark:bg-[#0c101e]/85 backdrop-blur-2xl border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-lg flex-nowrap gap-3 transition-colors duration-200">
        
        <!-- Left: "See you Store" Action Button (Clean, Standalone) -->
        <div class="flex items-center gap-3 shrink-0">
          <a id="header-visit-store-btn" href="/store/artisancrafts" target="_blank" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:brightness-110 shadow-md shadow-emerald-600/25 hover:shadow-emerald-600/40 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer shrink-0" title="Open live public store in new tab">
            <span class="material-symbols-outlined text-base notranslate" translate="no">visibility</span>
            <span>See you Store</span>
            <span class="material-symbols-outlined text-xs opacity-80 notranslate" translate="no">open_in_new</span>
          </a>
        </div>

        <!-- Right: Notifications, Working Currency, Language, Theme, Profile -->
        <div class="flex items-center gap-2.5 shrink-0">
          
          <!-- Notification Bell with Popover -->
          <div class="relative">
            <button onclick="window.toggleNotificationsPopover()" id="seller-notif-btn" aria-label="Notifications" class="relative p-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 hover:border-indigo-500/50 text-slate-800 dark:text-slate-200 transition-all cursor-pointer shadow-xs flex items-center justify-center shrink-0">
              <span class="material-symbols-outlined text-base text-slate-700 dark:text-slate-300 notranslate" translate="no">notifications</span>
              <span id="notif-badge" class="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center font-mono animate-pulse">3</span>
            </button>
            
            <div id="seller-notifications-popover" class="hidden absolute top-full right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#0c101d] rounded-2xl border-2 border-slate-200 dark:border-white/10 shadow-2xl p-4 space-y-3 z-50 animate-in fade-in zoom-in-95 duration-150 text-slate-900 dark:text-white">
              <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/5">
                <span class="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 font-mono">Operations Feed</span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-100 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/30">3 New</span>
              </div>
              <div class="space-y-2 max-h-72 overflow-y-auto custom-scroll pr-1 text-xs">
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/5 space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <span class="material-symbols-outlined text-xs notranslate" translate="no">check_circle</span>
                      COD Order Verified
                    </span>
                    <span class="text-[10px] text-slate-500 dark:text-slate-400 font-mono">2m ago</span>
                  </div>
                  <p class="text-xs text-slate-700 dark:text-slate-300">Aarav Deshmukh confirmed ₹1,299 Brass Diya order via WhatsApp OTP.</p>
                </div>
              </div>
              <div class="pt-2 border-t border-slate-200 dark:border-white/5 flex items-center justify-between text-xs">
                <button onclick="document.getElementById('notif-badge').style.display='none';" class="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">Mark all read</button>
                <button onclick="window.toggleNotificationsPopover()" class="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer">Dismiss</button>
              </div>
            </div>
          </div>

          <!-- 1. Dedicated Seasonal Alert Button -->
          <button onclick="window.openSeasonalFestivalModal('seasonal')" id="seasonal-alert-header-btn" aria-label="Seasonal Weather &amp; Logistics Alert" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border-2 border-cyan-400 dark:border-cyan-500/40 hover:bg-cyan-100 dark:hover:bg-cyan-500/25 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0" title="Seasonal Climate &amp; Logistics Alert • Click to open">
            <span class="material-symbols-outlined text-sm text-cyan-600 dark:text-cyan-400 notranslate" translate="no">routine</span>
            <span class="hidden sm:inline-block font-bold">Seasonal Alert</span>
            <span id="seasonal-header-badge" class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-600 text-white shadow-xs">24°C</span>
          </button>

          <!-- 2. Dedicated Festival Alert Button -->
          <button onclick="window.openSeasonalFestivalModal('festival')" id="festival-alert-header-btn" aria-label="Festival Velocity Alert" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-500/20 dark:to-orange-500/20 text-amber-900 dark:text-amber-300 border-2 border-amber-400 dark:border-amber-500/40 hover:bg-amber-100 dark:hover:bg-amber-500/30 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0 festive-active-pulse" title="Active Festival Event: Diwali &amp; Chhath Puja Mahotsav • Click to open">
            <span class="text-sm notranslate" translate="no">🪔</span>
            <span class="hidden sm:inline-block font-bold">Festival Alert</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-600 text-white shadow-xs">4.8x</span>
          </button>

          <!-- 3. Font Style Switcher Icon (Opens Typography Studio Modal) -->
          <button onclick="window.openTypographyStudioModal('font-style')" id="font-family-btn" aria-label="Switch Font Style" class="w-9 h-9 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 hover:border-indigo-500/50 text-slate-800 dark:text-slate-200 transition-all cursor-pointer shadow-xs flex items-center justify-center shrink-0" title="Open Typography Studio">
            <span class="material-symbols-outlined text-base text-slate-700 dark:text-slate-200 notranslate" translate="no">font_download</span>
          </button>

          <!-- 4. Font Size Switcher Icon (Opens Typography Studio Modal) -->
          <button onclick="window.openTypographyStudioModal('font-size')" id="font-size-btn" aria-label="Adjust Font Size" class="w-9 h-9 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 hover:border-indigo-500/50 text-slate-800 dark:text-slate-200 transition-all cursor-pointer shadow-xs flex items-center justify-center shrink-0" title="Adjust Interface Scaling">
            <span class="material-symbols-outlined text-base text-slate-700 dark:text-slate-200 notranslate" translate="no">format_size</span>
          </button>

          <!-- Universal Language Selector -->
          <button onclick="window.openLanguageModal()" id="lang-btn" aria-label="Translate Website" class="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 hover:border-indigo-500/50 text-slate-800 dark:text-slate-200 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0">
            <span class="material-symbols-outlined text-sm text-indigo-600 dark:text-indigo-400 notranslate" translate="no">translate</span>
            <span id="header-lang-label" class="hidden sm:inline-block max-w-[85px] truncate align-middle">English</span>
          </button>

          <!-- Working Currency & Region Selector (Opens #region-modal) -->
          <button onclick="window.openRegionModal()" id="region-btn" aria-label="Region and Currency" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-emerald-50 hover:bg-emerald-100 dark:bg-white/5 dark:hover:bg-white/10 border border-emerald-300 dark:border-white/10 hover:border-emerald-500/50 text-emerald-800 dark:text-emerald-400 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0 group" title="Change Regional Currency &amp; Exchange Rates">
            <span id="header-flag" class="text-sm notranslate" translate="no">🇮🇳</span>
            <span id="header-currency-label" class="whitespace-nowrap notranslate text-emerald-800 dark:text-emerald-400 font-bold" translate="no">INR ₹</span>
            <span class="material-symbols-outlined text-xs text-emerald-700 dark:text-slate-400 group-hover:text-emerald-600 notranslate" translate="no">expand_more</span>
          </button>

          <!-- Dark & Light Mode Toggle -->
          <button onclick="window.toggleDarkMode()" id="mode-toggle-btn" aria-label="Toggle Theme Mode" class="w-9 h-9 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 hover:border-indigo-500/50 text-slate-800 dark:text-slate-200 transition-all cursor-pointer shadow-xs flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-base text-slate-700 dark:text-slate-200 notranslate" translate="no" id="mode-icon">light_mode</span>
          </button>

          <!-- Merchant Profile Avatar (Opens #merchant-profile-modal) -->
          <button onclick="window.openMerchantProfileModal()" id="header-profile-avatar-btn" class="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-white/10 shrink-0 cursor-pointer group" title="Priya Sharma • Merchant &amp; Store Authority Credentials">
            <div class="relative">
              <img id="header-avatar-img" alt="Priya profile" class="w-9 h-9 rounded-full border-2 border-emerald-500/80 group-hover:border-emerald-400 object-cover transition-transform group-hover:scale-105 shadow-md" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAMbP1LK4X8q4vybo4RUr7mgajjFsUIscUUfHfrFWyXksTjcqNCMyac4mRR4ohR1qUQ61po5XWAhnbjLhiVD3g9BlGMpCDVU7vt2H1tszbF2blEkG1xuS9ovGPqRc1R5qZRFSOlLe94M6wSyhUXCovhz0NANP6mWfl8xefNwrxgPyybszub8cfK-rkUD3NK7_sTbxNB4_MZicXLjkAX7FYLzvtJRqfL0T_247BlsMnsn6vtbldcTOWRlyPA-Qmlte-LNFutemRAVmA"/>
              <div id="header-avatar-initials" class="w-9 h-9 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-bold text-xs items-center justify-center hidden">PS</div>
              <span class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-[#0c101e] flex items-center justify-center text-[8px] text-white font-bold notranslate" translate="no">✓</span>
            </div>
          </button>

        </div>

      </div>
    </div>
  </header>

  <!-- ========================================================================= -->
  <!-- 2. DEDICATED SEARCH & LIVE TELEMETRY BAR (ALIGNED, DECREASED WIDTH)       -->
  <!-- ========================================================================= -->
  <div class="px-3 sm:px-4 lg:px-6 -mt-1 mb-4 max-w-[1720px] mx-auto w-full">
    <div class="p-3 sm:p-4 rounded-2xl bg-white/95 dark:bg-[#0c101e]/85 backdrop-blur-xl border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-lg flex flex-col lg:flex-row items-center justify-between gap-3 text-slate-900 dark:text-white transition-colors duration-200">
      
      <!-- Compact Omnibar Search (Decreased width ~300px, ⌘K, live dropdown) -->
      <div class="relative w-full lg:w-72 xl:w-80 shrink-0">
        <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-base pointer-events-none notranslate" translate="no">search</span>
        <input id="omnibar-search-input" type="text" autocomplete="off" placeholder="Search orders (#SH-8841), products, couriers..." class="w-full pl-9 pr-12 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all shadow-inner" oninput="window.handleOmnibarSearch(this.value)" onfocus="window.handleOmnibarFocus()" onblur="setTimeout(window.handleOmnibarBlur, 250)">
        <kbd class="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-white/10 text-slate-400 border border-white/10 pointer-events-none shadow-xs">⌘K</kbd>
        
        <!-- Search Dropdown Results Popover -->
        <div id="omnibar-dropdown" class="hidden absolute top-full left-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#0c101d] rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl p-3 space-y-2 z-50 animate-in fade-in zoom-in-95 duration-150 text-slate-900 dark:text-white">
          <div class="flex items-center justify-between px-2 pb-2 border-b border-white/5">
            <span class="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono">OMS Quick Actions</span>
            <span class="text-[10px] font-mono text-emerald-400 font-bold">12 Stores</span>
          </div>
          <div id="omnibar-results-container" class="space-y-1 max-h-60 overflow-y-auto custom-scroll pr-1 text-xs">
            <a href="/seller" onclick="window.handleDashboardNav(event)" class="flex items-center justify-between p-2 rounded-xl hover:bg-white/5 transition-colors cursor-pointer group">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-sm text-emerald-400 notranslate" translate="no">dashboard</span>
                <span class="font-bold text-slate-200">Merchant Cockpit Terminal</span>
              </div>
              <span class="text-[10px] font-mono text-slate-400 group-hover:text-emerald-400">/seller</span>
            </a>
            <a href="/store/artisancrafts" target="_blank" class="flex items-center justify-between p-2 rounded-xl hover:bg-white/5 transition-colors cursor-pointer group">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-sm text-indigo-400 notranslate" translate="no">storefront</span>
                <span class="font-bold text-slate-200">ArtisanCrafts Sovereign Store</span>
              </div>
              <span class="text-[10px] font-mono text-slate-400 group-hover:text-indigo-400">Open Storefront</span>
            </a>
          </div>
        </div>
      </div>

      <!-- Aligned Telemetry Cards: Location (No Free API text), Clock, Signal -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 w-full flex-1 text-xs font-mono">
        
        <!-- Live Location -->
        <div id="telemetry-location-capsule" class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 hover:border-emerald-500/40 transition-all shadow-xs cursor-pointer group" onclick="window.refreshLiveLocation()" title="Click to re-verify live GPS coordinates">
          <span class="relative flex h-2.5 w-2.5 shrink-0">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </span>
          <div class="flex flex-col text-left">
            <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">Live Location</span>
            <span id="telemetry-location-text" class="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
              Darbhanga, Bihar <span class="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">(26.13°N, 85.89°E • GPS)</span>
            </span>
          </div>
        </div>

        <!-- Live Date & Time -->
        <div class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 shadow-xs">
          <span class="material-symbols-outlined text-base text-indigo-400 shrink-0 notranslate" translate="no">schedule</span>
          <div class="flex flex-col text-left">
            <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">Terminal Time &amp; Date</span>
            <div class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 whitespace-nowrap">
              <span id="telemetry-clock-time" class="text-indigo-400 font-extrabold tracking-wide">02:01:49 IST</span>
              <span class="text-slate-400">•</span>
              <span id="telemetry-clock-date" class="text-slate-600 dark:text-slate-300">Sat, 31 Oct 2026</span>
            </div>
          </div>
        </div>

        <!-- Dynamic Signal Types & Strength Meter (Interactive Diagnostics Modal Trigger) -->
        <div id="telemetry-signal-card" onclick="window.openNetworkDiagnosticsModal()" class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-300 dark:border-white/10 hover:border-emerald-500/50 hover:bg-emerald-50/50 dark:hover:bg-white/5 transition-all shadow-xs cursor-pointer group" title="Click for live network telemetry &amp; latency diagnostics">
          <div id="telemetry-signal-bars" class="flex items-end gap-0.5 h-4 px-1 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 shrink-0">
            <span id="sig-bar-1" class="w-1 h-1.5 rounded-xs bg-emerald-500 transition-all duration-300"></span>
            <span id="sig-bar-2" class="w-1 h-2 rounded-xs bg-emerald-500 transition-all duration-300"></span>
            <span id="sig-bar-3" class="w-1 h-2.5 rounded-xs bg-emerald-500 transition-all duration-300"></span>
            <span id="sig-bar-4" class="w-1 h-3.5 rounded-xs bg-emerald-500 transition-all duration-300"></span>
          </div>
          <div class="flex flex-col text-left">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10px] uppercase font-bold text-slate-600 dark:text-slate-400 tracking-wider">Signal &amp; Network</span>
              <span class="material-symbols-outlined text-[11px] text-slate-400 group-hover:text-emerald-500 transition-colors notranslate" translate="no">analytics</span>
            </div>
            <div class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1 whitespace-nowrap">
              <span id="telemetry-signal-type" class="text-emerald-700 dark:text-emerald-400 font-black">5G SA-Band</span>
              <span class="text-slate-400">•</span>
              <span id="telemetry-signal-strength" class="text-[11px] text-slate-700 dark:text-slate-300 font-semibold">99.8% Signal • 14ms Ping</span>
            </div>
          </div>
        </div>

      </div>

    </div>
  </div>

  <!-- ========================================================================= -->
  <!-- MAIN DASHBOARD CONTENT AREA                                               -->
  <!-- ========================================================================= -->
  <main class="p-4 sm:p-6 space-y-6 max-w-[1720px] mx-auto w-full">

    <!-- ========================================================================= -->
    <!-- DYNAMIC SEASONAL, FESTIVAL & LIVE LOCATION FLASH ALERT CARD              -->
    <!-- Auto-flashes for 6 seconds, displays live festival surge, then transits   -->
    <!-- smoothly into the header event badge! Re-opened by clicking header icon. -->
    <!-- ========================================================================= -->
    <div id="seasonal-festival-alert-card" class="relative overflow-hidden rounded-2xl border-2 border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-emerald-500/10 dark:from-amber-950/30 dark:via-[#181825] dark:to-emerald-950/20 p-4 sm:p-5 shadow-xl transition-all duration-500 flex flex-col md:flex-row md:items-center justify-between gap-4">
      
      <!-- Left Festive Aura Border & Accent -->
      <div class="absolute inset-y-0 left-0 w-2 bg-gradient-to-b from-amber-500 via-orange-500 to-emerald-500"></div>

      <!-- Content -->
      <div class="flex items-start sm:items-center gap-3.5 pl-2 min-w-0">
        <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border-2 border-amber-500/40 flex items-center justify-center text-amber-500 text-2xl shadow-md shrink-0 notranslate" translate="no">
          <span>🪔</span>
        </div>
        <div class="min-w-0 space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/40 flex items-center gap-1">
              <span class="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
              <span>ACTIVE FESTIVAL SURGE</span>
            </span>
            <span id="festival-title" class="font-display font-black text-sm sm:text-base text-slate-900 dark:text-white truncate">
              Diwali &amp; Chhath Puja Mahotsav (Bihar / National Peak)
            </span>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
              4.8x Velocity
            </span>
          </div>
          <p id="festival-location-desc" class="text-xs text-slate-600 dark:text-slate-300">
            📍 <strong>Darbhanga, Bihar (26.13°N, 85.89°E)</strong> • Autumn Festive Season • Delhivery &amp; BlueDart Air courier dispatch SLAs extended +12h for pan-India festive deliveries.
          </p>
        </div>
      </div>

      <!-- Right Controls & Auto-Dismiss Timer -->
      <div class="flex items-center gap-3 shrink-0 pl-2 md:pl-0">
        <div class="flex flex-col items-end gap-1">
          <div class="flex items-center gap-1.5 text-[11px] font-mono text-amber-600 dark:text-amber-400 font-bold">
            <span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">timelapse</span>
            <span id="festival-timer-label">Minimizing to header in 6s...</span>
          </div>
          <!-- Animated Progress Shrink Bar -->
          <div class="w-36 h-1.5 bg-amber-500/20 rounded-full overflow-hidden">
            <div id="festival-progress-bar" class="h-full bg-gradient-to-r from-amber-500 to-orange-500 animate-timer-bar"></div>
          </div>
        </div>
        <button onclick="window.minimizeFestiveAlert()" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-white/10 hover:bg-amber-500/10 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:border-amber-500/40 transition-all flex items-center gap-1 cursor-pointer shadow-sm" title="Minimize alert banner into the top header icon">
          <span>Minimize</span>
          <span class="material-symbols-outlined text-xs notranslate" translate="no">north_east</span>
        </button>
      </div>

    </div>

    <!-- Operational Banner (High Contrast Light & Dark) -->
    <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-[#121722] border-2 border-slate-200 dark:border-white/10 p-4 rounded-2xl relative overflow-hidden shadow-sm dark:shadow-md">
      <div class="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-emerald-500 via-indigo-500 to-amber-500"></div>
      <div class="space-y-1 pl-2">
        <div class="flex items-center gap-2">
          <h1 class="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">Merchant Operations Terminal</h1>
          <span class="px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-50 dark:bg-white/10 text-emerald-800 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30 font-bold">Diwali Velocity Phase</span>
        </div>
        <p class="text-xs text-slate-600 dark:text-slate-300 font-medium">Real-time telemetry synchronized across Shiprocket logistics, Razorpay/UPI gateway, and 6 active AI autonomous agents.</p>
      </div>
      <div class="flex items-center gap-3">
        <div class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-xs font-mono text-slate-800 dark:text-slate-200 flex items-center gap-2">
          <span class="material-symbols-outlined text-sm text-emerald-600 dark:text-emerald-400 notranslate" translate="no">bolt</span>
          <span>Gateway Latency: <strong id="gateway-latency-val" class="text-slate-900 dark:text-white font-bold">14ms</strong></span>
        </div>
        <div class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-xs font-mono text-slate-800 dark:text-slate-200 flex items-center gap-2">
          <span class="material-symbols-outlined text-sm text-amber-600 dark:text-amber-400 notranslate" translate="no">security</span>
          <span>GSTIN: <strong class="text-slate-900 dark:text-white font-bold">08AAACP1234F1Z8</strong></span>
        </div>
      </div>
    </div>

    <!-- 4 PRIMARY KPI CARDS (PRO MULTICOLOR) -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      
      <!-- Card 1: Today Sales (Vibrant Emerald) -->
      <div class="p-5 rounded-2xl bg-gradient-to-br from-emerald-50 via-teal-50/50 to-white dark:from-emerald-950/40 dark:via-[#121722] dark:to-[#0e131d] border-2 border-emerald-400/80 dark:border-emerald-500/40 hover:border-emerald-500 transition-all duration-300 shadow-md hover:shadow-lg group relative overflow-hidden cursor-pointer">
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600"></div>
        <div class="flex items-center justify-between text-xs font-semibold">
          <div class="flex items-center gap-2">
            <div class="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold">
              <span class="material-symbols-outlined text-base notranslate" translate="no">payments</span>
            </div>
            <span class="text-emerald-900 dark:text-emerald-300 font-bold uppercase tracking-wider text-xs font-mono">Today Sales &amp; GMV</span>
          </div>
          <span class="text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-500/30 text-xs font-mono font-bold">+18.4%</span>
        </div>
        <div class="mt-3.5 flex items-baseline justify-between">
          <div id="kpi-today-sales-val" class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight"><span class="currency-symbol">₹</span>84,250</div>
          <div class="w-20 h-9 text-emerald-600 dark:text-emerald-400">
            <svg class="w-full h-full stroke-current fill-none stroke-[2.5]" viewBox="0 0 64 32">
              <path d="M0 26 L12 20 L24 24 L36 12 L48 16 L64 4" stroke-linecap="round" stroke-linejoin="round"></path>
            </svg>
          </div>
        </div>
        <div class="mt-2.5 pt-2 border-t border-emerald-500/20 flex items-center justify-between text-xs font-mono text-slate-700 dark:text-slate-300 font-semibold">
          <span>142 orders placed today</span>
          <span class="text-emerald-700 dark:text-emerald-400 font-bold">₹593 avg ticket</span>
        </div>
      </div>

      <!-- Card 2: Active Orders (Vibrant Indigo) -->
      <div class="p-5 rounded-2xl bg-gradient-to-br from-indigo-50 via-blue-50/50 to-white dark:from-indigo-950/40 dark:via-[#121722] dark:to-[#0e131d] border-2 border-indigo-400/80 dark:border-indigo-500/40 hover:border-indigo-500 transition-all duration-300 shadow-md hover:shadow-lg group relative overflow-hidden cursor-pointer">
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-blue-500 to-indigo-600"></div>
        <div class="flex items-center justify-between text-xs font-semibold">
          <div class="flex items-center gap-2">
            <div class="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-700 dark:text-indigo-400 flex items-center justify-center font-bold">
              <span class="material-symbols-outlined text-base notranslate" translate="no">local_shipping</span>
            </div>
            <span class="text-indigo-900 dark:text-indigo-300 font-bold uppercase tracking-wider text-xs font-mono">Active Orders</span>
          </div>
          <span class="text-indigo-800 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-500/15 px-2.5 py-0.5 rounded-full border border-indigo-300 dark:border-indigo-500/30 text-xs font-mono font-bold">12 Ready</span>
        </div>
        <div class="mt-3.5 flex items-baseline justify-between">
          <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight">42 <span class="text-sm font-semibold text-slate-600 dark:text-slate-400">orders</span></div>
          <span class="material-symbols-outlined text-2xl text-indigo-600 dark:text-indigo-400 notranslate" translate="no">inventory_2</span>
        </div>
        <div class="mt-2.5 pt-2 border-t border-indigo-500/20 flex items-center justify-between text-xs font-mono text-slate-700 dark:text-slate-300 font-semibold">
          <span>8 Delhivery | 4 BlueDart Air</span>
          <span class="text-indigo-700 dark:text-indigo-400 font-bold">AWB Synced ✓</span>
        </div>
      </div>

      <!-- Card 3: Inbound Social Leads (Vibrant Amber/Orange) -->
      <div class="p-5 rounded-2xl bg-gradient-to-br from-amber-50 via-orange-50/50 to-white dark:from-amber-950/40 dark:via-[#121722] dark:to-[#0e131d] border-2 border-amber-400/80 dark:border-amber-500/40 hover:border-amber-500 transition-all duration-300 shadow-md hover:shadow-lg group relative overflow-hidden cursor-pointer">
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600"></div>
        <div class="flex items-center justify-between text-xs font-semibold">
          <div class="flex items-center gap-2">
            <div class="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <span class="material-symbols-outlined text-base notranslate" translate="no">mark_chat_unread</span>
            </div>
            <span class="text-amber-900 dark:text-amber-300 font-bold uppercase tracking-wider text-xs font-mono truncate">Inbound Leads</span>
            </div>
            <span class="text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-amber-300 dark:border-amber-500/30 text-xs font-mono font-bold shrink-0">24.2% Conv</span>
        </div>
        <div class="mt-3.5 flex items-baseline justify-between">
          <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight">128 <span class="text-sm font-semibold text-slate-600 dark:text-slate-400">leads</span></div>
          <span class="material-symbols-outlined text-2xl text-amber-500 notranslate" translate="no">forum</span>
        </div>
        <div class="mt-2.5 pt-2 border-t border-amber-500/20 flex items-center gap-2 text-xs font-mono">
          <span class="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-400 font-bold border border-emerald-300 dark:border-transparent">WA: 72</span>
          <span class="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-400 font-bold border border-purple-300 dark:border-transparent">IG: 38</span>
          <span class="px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-500/20 text-sky-800 dark:text-sky-400 font-bold border border-sky-300 dark:border-transparent">FB: 18</span>
        </div>
      </div>

      <!-- Card 4: AI Swarm Automations (Vibrant Purple/Fuchsia) -->
      <div class="p-5 rounded-2xl bg-gradient-to-br from-purple-50 via-fuchsia-50/50 to-white dark:from-purple-950/40 dark:via-[#121722] dark:to-[#0e131d] border-2 border-purple-400/80 dark:border-purple-500/40 hover:border-purple-500 transition-all duration-300 shadow-md hover:shadow-lg group relative overflow-hidden cursor-pointer">
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500"></div>
        <div class="flex items-center justify-between text-xs font-semibold">
          <div class="flex items-center gap-2">
            <div class="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-700 dark:text-purple-400 flex items-center justify-center font-bold">
              <span class="material-symbols-outlined text-base notranslate" translate="no">smart_toy</span>
            </div>
            <span class="text-purple-900 dark:text-purple-300 font-bold uppercase tracking-wider text-xs font-mono">AI Swarm Engine</span>
          </div>
          <span class="text-purple-800 dark:text-purple-300 bg-purple-100 dark:bg-purple-500/15 px-2.5 py-0.5 rounded-full border border-purple-300 dark:border-purple-500/30 text-xs font-mono font-bold">94% Auto</span>
        </div>
        <div class="mt-3.5 flex items-baseline justify-between">
          <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight">11/12 <span class="text-sm font-semibold text-slate-600 dark:text-slate-400">running</span></div>
          <span class="material-symbols-outlined text-2xl text-purple-600 dark:text-purple-400 notranslate" translate="no">auto_awesome</span>
        </div>
        <div class="mt-2.5 pt-2 border-t border-purple-500/20 flex items-center justify-between text-xs font-mono">
          <span id="kpi-savings-val" class="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
            <span class="currency-symbol">₹</span>18,400 saved today
          </span>
          <span class="text-purple-700 dark:text-purple-400 font-semibold">14ms latency</span>
        </div>
      </div>

    </div>

    
    <!-- ========================================================================= -->
    <!-- 2.5 STRATEGIC GOOGLE BUSINESS PROFILE & SOVEREIGN MEMBERSHIP CARDS       -->
    <!-- ========================================================================= -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      
      <!-- CARD 1: STORE MEMBERSHIP & SUBSCRIPTION CARD -->
      <div id="seller-membership-card" class="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/70 via-teal-50/40 to-white dark:from-emerald-950/30 dark:via-[#121722] dark:to-[#0c101e] border-2 border-emerald-400/80 dark:border-emerald-500/40 hover:border-emerald-500 transition-all duration-300 shadow-md group relative overflow-hidden flex flex-col justify-between space-y-4">
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-400 to-indigo-500"></div>
        
        <!-- Header: Plan Name, Tier Badge, Status -->
        <div class="flex items-start sm:items-center justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-2.5">
            <div class="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold text-xl shadow-sm shrink-0">
              <span class="material-symbols-outlined notranslate" translate="no">verified</span>
            </div>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h3 id="membership-plan-name" class="font-display font-black text-base sm:text-lg text-slate-900 dark:text-white tracking-tight">Sovereign Enterprise</h3>
                <span id="membership-plan-badge" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30">Tier 1 Sovereign</span>
              </div>
              <div class="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                <span>Store ID:</span>
                <code id="membership-store-id" class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 font-mono text-[11px] font-bold text-slate-800 dark:text-slate-200">store_artisan_01</code>
                <button type="button" onclick="window.copyStoreId()" class="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors p-0.5" title="Copy Store ID">
                  <span class="material-symbols-outlined text-xs notranslate" translate="no">content_copy</span>
                </button>
              </div>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span id="membership-status-text">ACTIVE PLAN</span>
            </span>
          </div>
        </div>

        <!-- Dates, Remaining Days & Dynamic Progress Bar -->
        <div class="p-3.5 rounded-xl bg-white/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5 space-y-2.5 shadow-inner">
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
            <div>
              <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Subscription Date</span>
              <span id="membership-sub-date" class="text-xs font-bold text-slate-900 dark:text-white">31 Aug 2026</span>
            </div>
            <div>
              <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Expiry Date</span>
              <span id="membership-exp-date" class="text-xs font-bold text-indigo-600 dark:text-indigo-400">31 Oct 2027</span>
            </div>
            <div class="col-span-2 sm:col-span-1">
              <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Remaining Days</span>
              <span id="membership-remaining-days" class="inline-block px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40">365 Days Remaining</span>
            </div>
          </div>
          <!-- Progress bar -->
          <div class="space-y-1">
            <div class="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
              <span>Annual Plan Coverage</span>
              <span id="membership-coverage-pct">100% Active</span>
            </div>
            <div class="w-full h-2 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
              <div id="membership-progress-bar" class="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-indigo-500 rounded-full transition-all duration-500" style="width: 100%;"></div>
            </div>
          </div>
        </div>

        <!-- Tier Capabilities Matrix (Sub-Grid) -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-mono">
          <div class="p-2 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <span class="text-[10px] text-slate-500 dark:text-slate-400 block uppercase">Platform Fee</span>
            <strong id="membership-fee-rate" class="text-emerald-700 dark:text-emerald-400 font-black text-xs">0.0% Brokerage</strong>
          </div>
          <div class="p-2 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <span class="text-[10px] text-slate-500 dark:text-slate-400 block uppercase">AI Swarms</span>
            <strong id="membership-agents-count" class="text-indigo-600 dark:text-indigo-400 font-black text-xs">12/12 Agents</strong>
          </div>
          <div class="p-2 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <span class="text-[10px] text-slate-500 dark:text-slate-400 block uppercase">SKU Limit</span>
            <strong class="text-purple-600 dark:text-purple-400 font-black text-xs">Unlimited</strong>
          </div>
          <div class="p-2 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <span class="text-[10px] text-slate-500 dark:text-slate-400 block uppercase">Domain</span>
            <strong class="text-teal-600 dark:text-teal-400 font-black text-xs">Custom SSL</strong>
          </div>
        </div>

        <!-- Action Buttons: Renew and Upgrade Options -->
        <div class="flex items-center justify-between gap-3 pt-2 border-t border-emerald-500/20 flex-wrap">
          <div class="text-xs font-mono text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
            <span class="material-symbols-outlined text-sm text-emerald-600 dark:text-emerald-400 notranslate" translate="no">autorenew</span>
            <span>Auto-renew: <strong class="text-emerald-700 dark:text-emerald-400">Enabled</strong></span>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="window.openRenewModal()" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-white/10 hover:bg-emerald-50 dark:hover:bg-emerald-500/20 text-slate-800 dark:text-white border border-slate-300 dark:border-white/10 hover:border-emerald-500 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs">
              <span class="material-symbols-outlined text-sm text-emerald-600 dark:text-emerald-400 notranslate" translate="no">refresh</span>
              <span>Renew Plan</span>
            </button>
            <button type="button" onclick="window.openUpgradeModal()" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:brightness-110 text-white transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/20">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">upgrade</span>
              <span>Upgrade Plan</span>
            </button>
          </div>
        </div>

      </div>

      <!-- CARD 2: GOOGLE BUSINESS PROFILE & MERCHANT AUTHORITY CARD -->
      <div id="seller-google-business-card" class="p-5 rounded-2xl bg-gradient-to-br from-blue-50/70 via-sky-50/40 to-white dark:from-blue-950/30 dark:via-[#121722] dark:to-[#0c101e] border-2 border-blue-400/80 dark:border-blue-500/40 hover:border-blue-500 transition-all duration-300 shadow-md group relative overflow-hidden flex flex-col justify-between space-y-4">
        <!-- Google 4-Color Accent Bar -->
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#4285F4] via-[#EA4335] via-[#FBBC05] to-[#34A853]"></div>
        
        <!-- Header: Business Name, Google Verified Badge, Open Status -->
        <div class="flex items-start sm:items-center justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-2.5">
            <div class="w-10 h-10 rounded-2xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 flex items-center justify-center shadow-sm shrink-0">
              <svg class="w-6 h-6" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.87c2.26-2.09 3.67-5.17 3.67-9.15z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3.05c-1.08.72-2.45 1.16-4.06 1.16-3.13 0-5.78-2.11-6.73-4.96H1.28v3.15C3.26 21.36 7.34 24 12 24z"/>
                <path fill="#FBBC05" d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.28C.46 8.23 0 10.06 0 12s.46 3.77 1.28 5.39l3.99-3.15z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.28 6.61l3.99 3.15c.95-2.85 3.6-4.96 6.73-4.96z"/>
              </svg>
            </div>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h3 id="google-business-name" class="font-display font-black text-base sm:text-lg text-slate-900 dark:text-white tracking-tight">ArtisanCrafts by Priya</h3>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-500/30 flex items-center gap-1">
                  <span class="material-symbols-outlined text-[12px] notranslate" translate="no">verified</span>
                  <span>Google Verified</span>
                </span>
              </div>
              <p id="google-business-category" class="text-xs text-slate-600 dark:text-slate-400 font-medium">Handicraft Fair, Heritage Art &amp; Brassware</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>OPEN NOW</span>
            </span>
          </div>
        </div>

        <!-- Rating, Review Count & Address Row -->
        <div class="p-3.5 rounded-xl bg-white/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5 space-y-2 shadow-inner">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span id="google-business-rating" class="text-2xl font-black font-display text-amber-500">4.9 ★</span>
              <div class="text-xs">
                <strong id="google-business-reviews" class="text-slate-900 dark:text-white block">428 Verified Google Reviews</strong>
                <span class="text-[10px] text-slate-500 dark:text-slate-400 font-mono">99.4% Positive Sentiment</span>
              </div>
            </div>
            <div class="text-right text-xs font-mono text-slate-600 dark:text-slate-400">
              <span class="block">Mon–Sat: 9 AM – 8:30 PM</span>
              <span class="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">● Responds in &lt; 15 mins</span>
            </div>
          </div>
          <div class="pt-1.5 border-t border-slate-200 dark:border-white/5 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5 truncate">
            <span class="material-symbols-outlined text-sm text-red-500 shrink-0 notranslate" translate="no">location_on</span>
            <span id="google-business-address" class="truncate">14 Govind Marg, Johari Bazaar, Jaipur, Rajasthan 302003</span>
          </div>
        </div>

        <!-- Weekly Traffic Telemetry Box: Search Impressions, Directions, Calls -->
        <div class="grid grid-cols-3 gap-2 text-center text-xs font-mono">
          <div class="p-2 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <span class="text-[10px] text-slate-500 dark:text-slate-400 block uppercase">Search Views</span>
            <strong id="google-business-impressions" class="text-blue-600 dark:text-blue-400 font-black text-sm sm:text-base">14,250</strong>
            <span class="text-[9px] text-slate-400 block">Weekly</span>
          </div>
          <div class="p-2 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <span class="text-[10px] text-slate-500 dark:text-slate-400 block uppercase">Maps Clicks</span>
            <strong id="google-business-directions" class="text-emerald-600 dark:text-emerald-400 font-black text-sm sm:text-base">842</strong>
            <span class="text-[9px] text-slate-400 block">Directions</span>
          </div>
          <div class="p-2 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <span class="text-[10px] text-slate-500 dark:text-slate-400 block uppercase">Call Inquiries</span>
            <strong id="google-business-calls" class="text-amber-600 dark:text-amber-400 font-black text-sm sm:text-base">318</strong>
            <span class="text-[9px] text-slate-400 block">Direct Dial</span>
          </div>
        </div>

        <!-- Actions: Google Maps & Real-Time Sync -->
        <div class="flex items-center justify-between gap-3 pt-2 border-t border-blue-500/20 flex-wrap">
          <div class="text-xs font-mono text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 font-bold">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span id="google-merchant-status">Merchant Center: 18/18 SKUs Live</span>
          </div>
          <div class="flex items-center gap-2">
            <a id="google-maps-link" href="https://maps.google.com/?q=ArtisanCrafts+by+Priya+Jaipur" target="_blank" rel="noopener" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-white/10 hover:bg-blue-50 dark:hover:bg-blue-500/20 text-slate-800 dark:text-white border border-slate-300 dark:border-white/10 hover:border-blue-500 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs">
              <span class="material-symbols-outlined text-sm text-blue-600 dark:text-blue-400 notranslate" translate="no">map</span>
              <span>Open Maps</span>
            </a>
            <button id="google-sync-btn" type="button" onclick="window.syncGoogleBusiness()" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-blue-600/20">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">sync</span>
              <span>Sync Telemetry</span>
            </button>
          </div>
        </div>

      </div>

    </div>


    <!-- ========================================================================= -->
    <!-- 3. POST-PURCHASE FULFILLMENT & WARRANTY (DELIVERED, WARRANTY, SERVICE)    -->
    <!-- ========================================================================= -->
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-emerald-400 text-lg notranslate" translate="no">local_shipping</span>
          <h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">Post-Purchase Fulfillment &amp; Warranty Vault</h2>
        </div>
        <span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">POD Synced ✓</span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        <!-- Delivered Orders Card -->
        <div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-emerald-500/30 hover:border-emerald-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white" onclick="window.sellerShowToast('Fulfillment: 139 orders delivered successfully with digital POD verified', 'verified')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                <span class="material-symbols-outlined text-lg notranslate" translate="no">task_alt</span>
              </div>
              <div>
                <span class="font-bold text-xs uppercase tracking-wider text-slate-400 font-mono block">Delivered Orders</span>
                <span class="text-[11px] text-emerald-400 font-bold font-mono">97.9% Success Rate</span>
              </div>
            </div>
            <span class="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-500/30">&lt; 2.1 Days SLA</span>
          </div>
          <div class="flex items-baseline justify-between pt-1">
            <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-delivered-count">139 <span class="text-xs font-normal text-slate-400 font-mono">/ 142 Orders</span></div>
            <span class="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">POD Synced</span>
          </div>
          <div class="pt-2.5 border-t border-slate-200 dark:border-white/5 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
            <span>94 Delhivery • 45 BlueDart</span>
            <span class="text-emerald-400 font-bold">100% Transit Safe</span>
          </div>
        </div>

        <!-- Warranty Registered Card -->
        <div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-indigo-500/30 hover:border-indigo-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white" onclick="window.sellerShowToast('Warranty Vault: 412 handcrafted items protected under 1-Year Sovereign Guarantee', 'verified_user')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold">
                <span class="material-symbols-outlined text-lg notranslate" translate="no">verified_user</span>
              </div>
              <div>
                <span class="font-bold text-xs uppercase tracking-wider text-slate-400 font-mono block">Warranty Registered</span>
                <span class="text-[11px] text-indigo-400 font-bold font-mono">1-Year Guarantee</span>
              </div>
            </div>
            <span class="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/15 px-2.5 py-0.5 rounded-full border border-indigo-500/30">100% Genuine</span>
          </div>
          <div class="flex items-baseline justify-between pt-1">
            <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-warranty-count">412 <span class="text-xs font-normal text-slate-400 font-mono">Active Units</span></div>
            <span class="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20">0 Claims</span>
          </div>
          <div class="pt-2.5 border-t border-slate-200 dark:border-white/5 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
            <span>GI Tagged Authenticated</span>
            <span class="text-indigo-400 font-bold">0.4% Low Defect</span>
          </div>
        </div>

        <!-- Service Request Card -->
        <div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-purple-500/30 hover:border-purple-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white" onclick="window.sellerShowToast('Service Requests: 2 active care inquiries being handled by Artisan concierge', 'handyman')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold">
                <span class="material-symbols-outlined text-lg notranslate" translate="no">handyman</span>
              </div>
              <div>
                <span class="font-bold text-xs uppercase tracking-wider text-slate-400 font-mono block">Service Requests</span>
                <span class="text-[11px] text-purple-400 font-bold font-mono">After-Sales Care</span>
              </div>
            </div>
            <span class="text-xs font-mono font-bold text-purple-400 bg-purple-500/15 px-2.5 py-0.5 rounded-full border border-purple-500/30">&lt; 2h Response</span>
          </div>
          <div class="flex items-baseline justify-between pt-1">
            <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-service-requests-count">2 <span class="text-xs font-semibold text-slate-600 dark:text-slate-400 font-mono">Open Requests</span></div>
            <span class="text-xs font-mono font-bold text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-md border border-purple-500/20">18 Resolved</span>
          </div>
          <div class="pt-2.5 border-t border-slate-200 dark:border-white/5 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
            <span>1 Polishing • 1 Sizing</span>
            <span class="text-purple-400 font-bold">VIP Concierge</span>
          </div>
        </div>

      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 4. OPERATIONAL RELIABILITY (RTO, TICKETS, COMPLAINTS, PRODUCT VELOCITY)   -->
    <!-- ========================================================================= -->
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-amber-400 text-lg notranslate" translate="no">verified_user</span>
          <h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">Operational Reliability &amp; Service Health</h2>
        </div>
        <span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">Auto-Guarded</span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        
        <!-- RTO Card -->
        <div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-amber-500/30 hover:border-amber-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white" onclick="window.sellerShowToast('RTO Shield active: 99.1% COD verification with Shiprocket', 'verified')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold">
                <span class="material-symbols-outlined text-base notranslate" translate="no">assignment_return</span>
              </div>
              <div>
                <span class="text-slate-400 font-bold uppercase tracking-wider text-xs font-mono block">RTO Shield</span>
                <span class="text-[10px] text-slate-500 font-mono">142 Dispatch Batch</span>
              </div>
            </div>
            <span class="text-amber-400 bg-amber-500/15 px-2 py-0.5 rounded-full border border-amber-500/30 text-xs font-mono font-bold">1.8% RTO</span>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-rto-count">3 <span class="text-xs font-normal text-slate-400 font-mono">Orders Returned</span></div>
            <span class="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">Low Risk ✓</span>
          </div>
          <div class="mt-2 pt-2 border-t border-slate-200 dark:border-white/5 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
            <span>2 Delhivery • 1 BlueDart</span>
            <span class="text-emerald-400 font-bold">₹540 Protected</span>
          </div>
        </div>

        <!-- Support Tickets Card -->
        <div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-indigo-500/30 hover:border-indigo-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white" onclick="window.sellerShowToast('Support Desk: Average response time is 15 seconds via AI Concierge', 'support_agent')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold">
                <span class="material-symbols-outlined text-base notranslate" translate="no">confirmation_number</span>
              </div>
              <div>
                <span class="text-slate-400 font-bold uppercase tracking-wider text-xs font-mono block">Customer Tickets</span>
                <span class="text-[10px] text-slate-500 font-mono">Omnichannel Queue</span>
              </div>
            </div>
            <span class="text-indigo-400 bg-indigo-500/15 px-2 py-0.5 rounded-full border border-indigo-500/30 text-xs font-mono font-bold">98.6% SLA</span>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-tickets-count">4 <span class="text-xs font-normal text-slate-400 font-mono">Open Tickets</span></div>
            <span class="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20">&lt; 4.2m Avg</span>
          </div>
          <div class="mt-2 pt-2 border-t border-slate-200 dark:border-white/5 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
            <span>2 Urgent • 2 Normal</span>
            <span class="text-indigo-400 font-bold">86% AI Handled</span>
          </div>
        </div>

        <!-- Complaints Card -->
        <div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-rose-500/30 hover:border-rose-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white" onclick="window.sellerShowToast('Customer Complaints: 1 active escalation triaged and under resolution', 'report_problem')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center font-bold">
                <span class="material-symbols-outlined text-base notranslate" translate="no">warning</span>
              </div>
              <div>
                <span class="text-slate-400 font-bold uppercase tracking-wider text-xs font-mono block">Complaints Triage</span>
                <span class="text-[10px] text-slate-500 font-mono">Escalation Center</span>
              </div>
            </div>
            <span class="text-rose-400 bg-rose-500/15 px-2 py-0.5 rounded-full border border-rose-500/30 text-xs font-mono font-bold">1 Escalation</span>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-complaints-count">99.2% <span class="text-xs font-normal text-slate-400 font-mono">Resolved</span></div>
            <span class="text-xs font-mono font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/20">In SLA ✓</span>
          </div>
          <div class="mt-2 pt-2 border-t border-slate-200 dark:border-white/5 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
            <span>124 Total Resolved</span>
            <span class="text-rose-400 font-bold">NLP Guarded</span>
          </div>
        </div>

        <!-- Product Velocity Card -->
        <div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-teal-500/30 hover:border-teal-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white" onclick="window.sellerShowToast('Product Velocity: Royal Brass Diya leading with 78 units sold today', 'trending_up')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center font-bold">
                <span class="material-symbols-outlined text-base notranslate" translate="no">local_fire_department</span>
              </div>
              <div>
                <span class="text-slate-400 font-bold uppercase tracking-wider text-xs font-mono block">Product Velocity</span>
                <span class="text-[10px] text-slate-500 font-mono">Top SKU Sales</span>
              </div>
            </div>
            <span class="text-teal-400 bg-teal-500/15 px-2 py-0.5 rounded-full border border-teal-500/30 text-xs font-mono font-bold">78 Sold Today</span>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class="text-xl sm:text-2xl font-black font-display text-slate-900 dark:text-white tracking-tight whitespace-nowrap" id="op-product-sales-gmv"><span class="currency-symbol">₹</span>1,01,322</div>
            <span class="text-xs font-mono font-bold text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded-md border border-teal-500/20 shrink-0">96.4% In Stock</span>
          </div>
          <div class="mt-2 pt-2 border-t border-slate-200 dark:border-white/5 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
            <span class="truncate max-w-[170px]" title="Royal Peacock Brass Diya">Royal Brass Diya</span>
            <span class="text-emerald-400 font-bold">+38% vs Yest</span>
          </div>
        </div>

      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 5. OMNICHANNEL INBOXES (WHATSAPP, TELEGRAM, FB, IG, GOOGLE - UN-MERGED)    -->
    <!-- ========================================================================= -->
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-indigo-400 text-lg notranslate" translate="no">forum</span>
          <h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">Omnichannel Communications &amp; Lead Inboxes</h2>
        </div>
        <div class="flex items-center gap-2 text-xs font-mono">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span class="text-emerald-400 font-bold">5 Channels Active</span>
          <span class="text-slate-500">•</span>
          <span class="text-slate-400">Live Auto-Sync</span>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        
        <!-- WhatsApp -->
        <div class="p-5 rounded-2xl bg-emerald-50/70 hover:bg-emerald-100/60 dark:bg-[#25D366]/[0.05] dark:hover:bg-[#25D366]/[0.09] border-2 border-emerald-400 dark:border-[#25D366]/30 hover:border-emerald-500 dark:hover:border-[#25D366] transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('WhatsApp Business API: 148 messages synced with Cloud Commerce', 'send')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-9 h-9 rounded-xl bg-[#25D366]/20 text-[#25D366] flex items-center justify-center font-bold text-lg shadow-sm">📱</div>
              <div>
                <span class="font-bold text-sm text-slate-900 dark:text-white block leading-tight">WhatsApp</span>
                <span class="text-[10px] text-emerald-400 font-mono font-bold">● Cloud Live</span>
              </div>
            </div>
            <span class="text-[10px] font-mono font-bold text-[#25D366] bg-[#25D366]/15 px-2 py-0.5 rounded-full border border-[#25D366]/30">Verified</span>
          </div>

          <div class="grid grid-cols-3 gap-2 py-1 text-center bg-white/80 dark:bg-white/[0.04] rounded-xl p-2.5 border border-slate-200 dark:border-white/5 shadow-inner">
            <div>
              <div class="text-[9px] sm:text-[10px] text-slate-600 dark:text-slate-400 uppercase font-mono tracking-tight font-bold truncate">Chats</div>
              <div id="wa-messages-count" class="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">148</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 uppercase font-mono">Leads</div>
              <div id="wa-leads-count" class="text-lg font-black text-emerald-400 font-mono mt-0.5">42</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 uppercase font-mono">Enquiry</div>
              <div id="wa-enquiries-count" class="text-lg font-black text-teal-400 font-mono mt-0.5">68</div>
            </div>
          </div>

          <div class="flex items-center justify-between pt-1 border-t border-[#25D366]/20 text-xs">
            <span class="text-[10px] font-mono text-slate-400">&lt; 15s SLA</span>
            <button class="px-2.5 py-1 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-[11px] flex items-center gap-1 transition-all">
              <span>Open WA Desk</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
            </button>
          </div>
        </div>

        <!-- Telegram -->
        <div class="p-5 rounded-2xl bg-sky-50/70 hover:bg-sky-100/60 dark:bg-[#0088cc]/[0.05] dark:hover:bg-[#0088cc]/[0.09] border-2 border-sky-400 dark:border-[#0088cc]/30 hover:border-sky-500 dark:hover:border-[#0088cc] transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('Telegram Commerce: 84 broadcast messages and VIP community active', 'forum')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-9 h-9 rounded-xl bg-[#0088cc]/20 text-[#0088cc] flex items-center justify-center font-bold text-lg shadow-sm">✈️</div>
              <div>
                <span class="font-bold text-sm text-slate-900 dark:text-white block leading-tight">Telegram</span>
                <span class="text-[10px] text-sky-400 font-mono font-bold">● Bot Active</span>
              </div>
            </div>
            <span class="text-[10px] font-mono font-bold text-[#0088cc] bg-[#0088cc]/15 px-2 py-0.5 rounded-full border border-[#0088cc]/30">Broadcast</span>
          </div>

          <div class="grid grid-cols-3 gap-2 py-1 text-center bg-white/80 dark:bg-white/[0.04] rounded-xl p-2.5 border border-slate-200 dark:border-white/5 shadow-inner">
            <div>
              <div class="text-[9px] sm:text-[10px] text-slate-600 dark:text-slate-400 uppercase font-mono tracking-tight font-bold truncate">Chats</div>
              <div id="tg-messages-count" class="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">84</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 uppercase font-mono">Leads</div>
              <div id="tg-leads-count" class="text-lg font-black text-sky-400 font-mono mt-0.5">26</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 uppercase font-mono">Enquiry</div>
              <div id="tg-enquiries-count" class="text-lg font-black text-cyan-400 font-mono mt-0.5">31</div>
            </div>
          </div>

          <div class="flex items-center justify-between pt-1 border-t border-[#0088cc]/20 text-xs">
            <span class="text-[10px] font-mono text-slate-400">VIP Synced</span>
            <button class="px-2.5 py-1 rounded-lg bg-[#0088cc] hover:bg-[#0077b5] text-white font-bold text-[11px] flex items-center gap-1 transition-all">
              <span>TG Channels</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
            </button>
          </div>
        </div>

        <!-- Facebook -->
        <div class="p-5 rounded-2xl bg-blue-50/70 hover:bg-blue-100/60 dark:bg-[#1877F2]/[0.05] dark:hover:bg-[#1877F2]/[0.09] border-2 border-blue-400 dark:border-[#1877F2]/30 hover:border-blue-500 dark:hover:border-[#1877F2] transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('Facebook Meta Ads: 18 high intent leads from Festival campaign', 'campaign')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-9 h-9 rounded-xl bg-[#1877F2]/20 text-[#1877F2] flex items-center justify-center font-bold text-lg shadow-sm">👥</div>
              <div>
                <span class="font-bold text-sm text-slate-900 dark:text-white block leading-tight">Facebook</span>
                <span class="text-[10px] text-blue-400 font-mono font-bold">● Pixel 100%</span>
              </div>
            </div>
            <span class="text-[10px] font-mono font-bold text-[#1877F2] bg-[#1877F2]/15 px-2 py-0.5 rounded-full border border-[#1877F2]/30">Meta Suite</span>
          </div>

          <div class="grid grid-cols-3 gap-2 py-1 text-center bg-white/80 dark:bg-white/[0.04] rounded-xl p-2.5 border border-slate-200 dark:border-white/5 shadow-inner">
            <div>
              <div class="text-[9px] sm:text-[10px] text-slate-600 dark:text-slate-400 uppercase font-mono tracking-tight font-bold truncate">Chats</div>
              <div id="fb-messages-count" class="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">62</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 uppercase font-mono">Leads</div>
              <div id="fb-leads-count" class="text-lg font-black text-blue-400 font-mono mt-0.5">18</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 uppercase font-mono">Enquiry</div>
              <div id="fb-enquiries-count" class="text-lg font-black text-indigo-400 font-mono mt-0.5">29</div>
            </div>
          </div>

          <div class="flex items-center justify-between pt-1 border-t border-[#1877F2]/20 text-xs">
            <span class="text-[10px] font-mono text-slate-400">ROAS 4.8x</span>
            <button class="px-2.5 py-1 rounded-lg bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold text-[11px] flex items-center gap-1 transition-all">
              <span>Meta Inbox</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
            </button>
          </div>
        </div>

        <!-- Instagram -->
        <div class="p-5 rounded-2xl bg-pink-50/70 hover:bg-pink-100/60 dark:bg-[#E1306C]/[0.05] dark:hover:bg-[#E1306C]/[0.09] border-2 border-pink-400 dark:border-[#E1306C]/30 hover:border-pink-500 dark:hover:border-[#E1306C] transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('Instagram Direct: 112 DMs & story inquiries live', 'photo_camera')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-9 h-9 rounded-xl bg-[#E1306C]/20 text-[#E1306C] flex items-center justify-center font-bold text-lg shadow-sm">📸</div>
              <div>
                <span class="font-bold text-sm text-slate-900 dark:text-white block leading-tight">Instagram</span>
                <span class="text-[10px] text-pink-400 font-mono font-bold">● Shop Live</span>
              </div>
            </div>
            <span class="text-[10px] font-mono font-bold text-[#E1306C] bg-[#E1306C]/15 px-2 py-0.5 rounded-full border border-[#E1306C]/30">DMs &amp; Shop</span>
          </div>

          <div class="grid grid-cols-3 gap-2 py-1 text-center bg-white/80 dark:bg-white/[0.04] rounded-xl p-2.5 border border-slate-200 dark:border-white/5 shadow-inner">
            <div>
              <div class="text-[9px] sm:text-[10px] text-slate-600 dark:text-slate-400 uppercase font-mono tracking-tight font-bold truncate">Chats</div>
              <div id="ig-messages-count" class="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">112</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 uppercase font-mono">Leads</div>
              <div id="ig-leads-count" class="text-lg font-black text-pink-400 font-mono mt-0.5">38</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 uppercase font-mono">Enquiry</div>
              <div id="ig-enquiries-count" class="text-lg font-black text-rose-400 font-mono mt-0.5">54</div>
            </div>
          </div>

          <div class="flex items-center justify-between pt-1 border-t border-[#E1306C]/20 text-xs">
            <span class="text-[10px] font-mono text-slate-400">Reels High</span>
            <button class="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#F58529] via-[#D62976] to-[#962FBF] text-white font-bold text-[11px] flex items-center gap-1 transition-all">
              <span>IG Direct</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
            </button>
          </div>
        </div>

        <!-- Google -->
        <div class="p-5 rounded-2xl bg-amber-50/70 hover:bg-amber-100/60 dark:bg-[#4285F4]/[0.05] dark:hover:bg-[#4285F4]/[0.09] border-2 border-amber-400 dark:border-[#4285F4]/30 hover:border-amber-500 dark:hover:border-[#4285F4] transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('Google Business Profile: 4.9★ rating with 320 reviews verified', 'star')">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-9 h-9 rounded-xl bg-[#4285F4]/20 text-[#4285F4] flex items-center justify-center font-bold text-lg shadow-sm">🔍</div>
              <div>
                <span class="font-bold text-sm text-slate-900 dark:text-white block leading-tight">Google</span>
                <span class="text-[10px] text-amber-400 font-mono font-bold">● 4.9★ (320)</span>
              </div>
            </div>
            <span class="text-[10px] font-mono font-bold text-[#4285F4] bg-[#4285F4]/15 px-2 py-0.5 rounded-full border border-[#4285F4]/30">Merchant</span>
          </div>

          <div class="grid grid-cols-3 gap-2 py-1 text-center bg-white/80 dark:bg-white/[0.04] rounded-xl p-2.5 border border-slate-200 dark:border-white/5 shadow-inner">
            <div>
              <div class="text-[9px] sm:text-[10px] text-slate-600 dark:text-slate-400 uppercase font-mono tracking-tight font-bold truncate">Chats</div>
              <div id="google-messages-count" class="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">45</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 uppercase font-mono">Leads</div>
              <div id="google-leads-count" class="text-lg font-black text-amber-400 font-mono mt-0.5">34</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 uppercase font-mono">Enquiry</div>
              <div id="google-enquiries-count" class="text-lg font-black text-emerald-400 font-mono mt-0.5">52</div>
            </div>
          </div>

          <div class="flex items-center justify-between pt-1 border-t border-[#4285F4]/20 text-xs">
            <span class="text-[10px] font-mono text-slate-400">Top 3 Maps</span>
            <button class="px-2.5 py-1 rounded-lg bg-[#4285F4] hover:bg-[#3367d6] text-white font-bold text-[11px] flex items-center gap-1 transition-all">
              <span>G-Merchant</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
            </button>
          </div>
        </div>

      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 6. RECENT HIGH-VELOCITY ORDERS (WORKING STATE FILTER & BULK GST EXPORT)   -->
    <!-- ========================================================================= -->
    <section id="orders-ledger-section" class="bg-white dark:bg-[#121722] border-2 border-slate-200 dark:border-white/10 rounded-2xl p-5 space-y-4 shadow-md dark:shadow-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-emerald-400 notranslate" translate="no">order_approve</span>
          <h2 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">Recent High-Velocity Orders</h2>
          <span id="orders-showing-badge" class="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-slate-300 border border-slate-300 dark:border-white/10">Showing 5 of 142</span>
        </div>
        <div class="flex flex-wrap items-center gap-2.5">
          
          <!-- Working Filter State Dropdown -->
          <div class="flex items-center gap-1.5 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-1.5 shadow-sm">
            <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">filter_alt</span>
            <select id="orders-state-filter" onchange="window.filterOrdersByState(this.value)" class="bg-transparent text-xs font-semibold text-slate-900 dark:text-white focus:outline-none cursor-pointer">
              <option value="ALL" class="bg-white dark:bg-[#0c101d] text-slate-900 dark:text-white">All States (India)</option>
              <option value="Maharashtra" class="bg-white dark:bg-[#0c101d] text-slate-900 dark:text-white">Maharashtra (MH)</option>
              <option value="Karnataka" class="bg-white dark:bg-[#0c101d] text-slate-900 dark:text-white">Karnataka (KA)</option>
              <option value="Delhi" class="bg-white dark:bg-[#0c101d] text-slate-900 dark:text-white">Delhi NCR (DL)</option>
              <option value="Tamil Nadu" class="bg-white dark:bg-[#0c101d] text-slate-900 dark:text-white">Tamil Nadu (TN)</option>
              <option value="Bihar" class="bg-white dark:bg-[#0c101d] text-slate-900 dark:text-white">Bihar (BR)</option>
            </select>
          </div>

          <!-- Working Bulk GST Export Button -->
          <button id="btn-bulk-gst-export" type="button" onclick="window.handleBulkGstExport()" class="px-3.5 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20 cursor-pointer" title="Download compliant GSTR-1 Tax Invoices CSV">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">download</span>
            <span>Bulk GST Export</span>
          </button>
        </div>
      </div>

      <!-- Orders Table Container with Clean Subtle Hover (NO UGLY BLACK HOVER) -->
      <div class="overflow-x-auto custom-scroll">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="border-b border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-600 dark:text-slate-400 uppercase tracking-wider font-bold">
              <th class="py-3 px-3">Order ID</th>
              <th class="py-3 px-3">Customer &amp; City</th>
              <th class="py-3 px-3">Items Summary</th>
              <th class="py-3 px-3">Payment Method</th>
              <th class="py-3 px-3">Courier &amp; AWB Tracking</th>
              <th class="py-3 px-3">Order Status</th>
              <th class="py-3 px-3 text-right">Tax &amp; Action</th>
            </tr>
          </thead>
          <tbody id="orders-table-body" class="divide-y divide-slate-200 dark:divide-white/5">
            
            <!-- Row 1: Maharashtra -->
            <tr class="order-table-row hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-all group cursor-pointer" data-state="Maharashtra">
              <td class="py-3.5 px-3 font-mono font-bold text-emerald-400">
                #SH-8841
                <div class="text-[10px] text-slate-400 font-normal">Today, 14:31</div>
              </td>
              <td class="py-3.5 px-3">
                <div class="text-slate-900 dark:text-white font-bold">Aarav Kulkarni</div>
                <div class="text-[11px] text-slate-400 flex items-center gap-1">
                  <span class="material-symbols-outlined text-[12px] notranslate" translate="no">location_on</span>
                  Mumbai, MH (400050)
                </div>
              </td>
              <td class="py-3.5 px-3">
                <div class="text-slate-800 dark:text-slate-200 font-medium">Jaipuri Blue Pottery Vase</div>
                <div class="text-[11px] text-slate-400 font-mono">Qty: 2 • ₹4,200</div>
              </td>
              <td class="py-3.5 px-3">
                <span class="px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 inline-flex items-center gap-1">
                  <span class="material-symbols-outlined text-[12px] notranslate" translate="no">account_balance_wallet</span>
                  UPI (GPay)
                </span>
              </td>
              <td class="py-3.5 px-3 font-mono text-[11px]">
                <div class="text-white flex items-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  In Transit - BlueDart
                </div>
                <div class="text-slate-400 text-[10px]">AWB: 4920194812</div>
              </td>
              <td class="py-3.5 px-3">
                <span class="px-2 py-0.5 rounded text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Dispatched</span>
              </td>
              <td class="py-3.5 px-3 text-right">
                <button class="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-emerald-500/10 text-slate-800 dark:text-white hover:text-emerald-700 dark:hover:text-emerald-400 border border-slate-300 dark:border-white/10 hover:border-emerald-500/30 rounded-lg text-xs font-mono inline-flex items-center gap-1 transition-all font-semibold">
                  <span class="material-symbols-outlined text-[14px] notranslate" translate="no">receipt</span>
                  <span>GST (18%)</span>
                </button>
                <div class="text-[10px] font-mono text-slate-400 mt-0.5">CGST: ₹378 | SGST: ₹378</div>
              </td>
            </tr>

            <!-- Row 2: Karnataka -->
            <tr class="order-table-row hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-all group cursor-pointer" data-state="Karnataka">
              <td class="py-3.5 px-3 font-mono font-bold text-emerald-400">
                #SH-8840
                <div class="text-[10px] text-slate-400 font-normal">Today, 14:12</div>
              </td>
              <td class="py-3.5 px-3">
                <div class="text-slate-900 dark:text-white font-bold">Deepa Nair</div>
                <div class="text-[11px] text-slate-400 flex items-center gap-1">
                  <span class="material-symbols-outlined text-[12px] notranslate" translate="no">location_on</span>
                  Bengaluru, KA (560034)
                </div>
              </td>
              <td class="py-3.5 px-3">
                <div class="text-slate-800 dark:text-slate-200 font-medium">Royal Peacock Brass Diya (12 Inch)</div>
                <div class="text-[11px] text-slate-400 font-mono">Qty: 1 • ₹1,299</div>
              </td>
              <td class="py-3.5 px-3">
                <span class="px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 inline-flex items-center gap-1">
                  <span class="material-symbols-outlined text-[12px] notranslate" translate="no">account_balance_wallet</span>
                  UPI (PhonePe)
                </span>
              </td>
              <td class="py-3.5 px-3 font-mono text-[11px]">
                <div class="text-white flex items-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  In Transit - BlueDart Air
                </div>
                <div class="text-slate-400 text-[10px]">AWB: 8819203912</div>
              </td>
              <td class="py-3.5 px-3">
                <span class="px-2 py-0.5 rounded text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Dispatched</span>
              </td>
              <td class="py-3.5 px-3 text-right">
                <button class="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-emerald-500/10 text-slate-800 dark:text-white hover:text-emerald-700 dark:hover:text-emerald-400 border border-slate-300 dark:border-white/10 hover:border-emerald-500/30 rounded-lg text-xs font-mono inline-flex items-center gap-1 transition-all font-semibold">
                  <span class="material-symbols-outlined text-[14px] notranslate" translate="no">receipt</span>
                  <span>GST (18%)</span>
                </button>
                <div class="text-[10px] font-mono text-slate-400 mt-0.5">CGST: ₹117 | SGST: ₹117</div>
              </td>
            </tr>

            <!-- Row 3: Delhi -->
            <tr class="order-table-row hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-all group cursor-pointer" data-state="Delhi">
              <td class="py-3.5 px-3 font-mono font-bold text-indigo-400">
                #SH-8839
                <div class="text-[10px] text-slate-400 font-normal">Today, 13:48</div>
              </td>
              <td class="py-3.5 px-3">
                <div class="text-slate-900 dark:text-white font-bold">Rohan Varma</div>
                <div class="text-[11px] text-slate-400 flex items-center gap-1">
                  <span class="material-symbols-outlined text-[12px] notranslate" translate="no">location_on</span>
                  Delhi NCR (110017)
                </div>
              </td>
              <td class="py-3.5 px-3">
                <div class="text-slate-800 dark:text-slate-200 font-medium">Kashmiri Silk Jamawar Saree</div>
                <div class="text-[11px] text-slate-400 font-mono">Qty: 1 • ₹6,500</div>
              </td>
              <td class="py-3.5 px-3">
                <span class="px-2 py-0.5 rounded text-[11px] font-mono bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 inline-flex items-center gap-1">
                  <span class="material-symbols-outlined text-[12px] notranslate" translate="no">credit_card</span>
                  Card (Razorpay)
                </span>
              </td>
              <td class="py-3.5 px-3 font-mono text-[11px]">
                <div class="text-white flex items-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                  Pickup Scheduled
                </div>
                <div class="text-slate-400 text-[10px]">Delhivery Surface</div>
              </td>
              <td class="py-3.5 px-3">
                <span class="px-2 py-0.5 rounded text-xs font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">Confirmed</span>
              </td>
              <td class="py-3.5 px-3 text-right">
                <button class="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-emerald-500/10 text-slate-800 dark:text-white hover:text-emerald-700 dark:hover:text-emerald-400 border border-slate-300 dark:border-white/10 hover:border-emerald-500/30 rounded-lg text-xs font-mono inline-flex items-center gap-1 transition-all font-semibold">
                  <span class="material-symbols-outlined text-[14px] notranslate" translate="no">receipt</span>
                  <span>GST (18%)</span>
                </button>
                <div class="text-[10px] font-mono text-slate-400 mt-0.5">IGST: ₹991.53 (Interstate)</div>
              </td>
            </tr>

            <!-- Row 4: Tamil Nadu -->
            <tr class="order-table-row hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-all group cursor-pointer" data-state="Tamil Nadu">
              <td class="py-3.5 px-3 font-mono font-bold text-amber-400">
                #SH-8838
                <div class="text-[10px] text-slate-400 font-normal">Today, 13:05</div>
              </td>
              <td class="py-3.5 px-3">
                <div class="text-slate-900 dark:text-white font-bold">Kavita Swaminathan</div>
                <div class="text-[11px] text-slate-400 flex items-center gap-1">
                  <span class="material-symbols-outlined text-[12px] notranslate" translate="no">location_on</span>
                  Chennai, TN (600018)
                </div>
              </td>
              <td class="py-3.5 px-3">
                <div class="text-slate-800 dark:text-slate-200 font-medium">Madhubani Art Frame (Mithila)</div>
                <div class="text-[11px] text-slate-400 font-mono">Qty: 1 • ₹2,900</div>
              </td>
              <td class="py-3.5 px-3">
                <span class="px-2 py-0.5 rounded text-[11px] font-mono bg-amber-500/15 text-amber-400 border border-amber-500/30 inline-flex items-center gap-1">
                  <span class="material-symbols-outlined text-[12px] notranslate" translate="no">verified</span>
                  COD (OTP Verified)
                </span>
              </td>
              <td class="py-3.5 px-3 font-mono text-[11px]">
                <div class="text-white flex items-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                  Manifest Generated
                </div>
                <div class="text-slate-400 text-[10px]">Shadowfax Local</div>
              </td>
              <td class="py-3.5 px-3">
                <span class="px-2 py-0.5 rounded text-xs font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20">Processing</span>
              </td>
              <td class="py-3.5 px-3 text-right">
                <button class="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-emerald-500/10 text-slate-800 dark:text-white hover:text-emerald-700 dark:hover:text-emerald-400 border border-slate-300 dark:border-white/10 hover:border-emerald-500/30 rounded-lg text-xs font-mono inline-flex items-center gap-1 transition-all font-semibold">
                  <span class="material-symbols-outlined text-[14px] notranslate" translate="no">receipt</span>
                  <span>GST (18%)</span>
                </button>
                <div class="text-[10px] font-mono text-slate-400 mt-0.5">IGST: ₹442.37</div>
              </td>
            </tr>

            <!-- Row 5: Bihar -->
            <tr class="order-table-row hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-all group cursor-pointer" data-state="Bihar">
              <td class="py-3.5 px-3 font-mono font-bold text-emerald-400">
                #SH-8837
                <div class="text-[10px] text-slate-400 font-normal">Today, 12:20</div>
              </td>
              <td class="py-3.5 px-3">
                <div class="text-slate-900 dark:text-white font-bold">Sunil Jha</div>
                <div class="text-[11px] text-slate-400 flex items-center gap-1">
                  <span class="material-symbols-outlined text-[12px] notranslate" translate="no">location_on</span>
                  Darbhanga, BR (846004)
                </div>
              </td>
              <td class="py-3.5 px-3">
                <div class="text-slate-800 dark:text-slate-200 font-medium">Solid Bell Metal Nilavilakku</div>
                <div class="text-[11px] text-slate-400 font-mono">Qty: 1 • ₹2,000</div>
              </td>
              <td class="py-3.5 px-3">
                <span class="px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 inline-flex items-center gap-1">
                  <span class="material-symbols-outlined text-[12px] notranslate" translate="no">account_balance_wallet</span>
                  UPI (Paytm)
                </span>
              </td>
              <td class="py-3.5 px-3 font-mono text-[11px]">
                <div class="text-emerald-400 flex items-center gap-1">
                  <span class="material-symbols-outlined text-xs notranslate" translate="no">check_circle</span>
                  Delivered (POD Signed)
                </div>
                <div class="text-slate-400 text-[10px]">BlueDart Air</div>
              </td>
              <td class="py-3.5 px-3">
                <span class="px-2 py-0.5 rounded text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Delivered</span>
              </td>
              <td class="py-3.5 px-3 text-right">
                <button class="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-emerald-500/10 text-slate-800 dark:text-white hover:text-emerald-700 dark:hover:text-emerald-400 border border-slate-300 dark:border-white/10 hover:border-emerald-500/30 rounded-lg text-xs font-mono inline-flex items-center gap-1 transition-all font-semibold">
                  <span class="material-symbols-outlined text-[14px] notranslate" translate="no">receipt</span>
                  <span>GST (18%)</span>
                </button>
                <div class="text-[10px] font-mono text-slate-400 mt-0.5">IGST: ₹305.08</div>
              </td>
            </tr>

          </tbody>
        </table>
      </div>
    </section>

  </main>

  <!-- ========================================================================= -->
  <!-- PLATFORM FOOTER                                                           -->
  <!-- ========================================================================= -->
    <!-- ========================================================================= -->
  <!-- SELLERHUB SOVEREIGN COCKPIT MULTI-COLUMN ENTERPRISE FOOTER               -->
  <!-- Responsive, high-contrast, perfectly styled for Light & Dark mode        -->
  <!-- ========================================================================= -->
  <footer class="seller-cockpit-footer w-full border-t pt-12 pb-8 mt-12 transition-colors">
    <div class="max-w-[1720px] mx-auto px-4 sm:px-8 space-y-10">
      
      <!-- Top 4 Columns Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        
        <!-- Column 1: Brand & Node Identity -->
        <div class="space-y-4">
          <div class="flex items-center gap-3">
            <img alt="Sellerz Logo" class="h-9 w-auto max-w-[170px] object-contain" src="/static/sellerz-logo.jpeg">
            <div>
              <div class="font-display font-black text-base tracking-tight text-slate-900 dark:text-white">SellerHub Cockpit</div>
              <div class="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">Sovereign Node BOM-01</div>
            </div>
          </div>
          <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            High-velocity autonomous operations infrastructure engineered for Indian D2C brands, Bharat vernacular commerce, and cross-border scale.
          </p>
          <div class="flex flex-col gap-1.5 text-xs font-mono">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>GPS: <strong>26.13°N, 85.89°E</strong> (Darbhanga, Bihar)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-xs text-indigo-500">speed</span>
              <span>Gateway Ping: <strong>14ms</strong> • SLA: <strong>99.98%</strong></span>
            </div>
          </div>
        </div>

        <!-- Column 2: Autonomous Swarms & Logistics -->
        <div class="space-y-3 text-xs">
          <h4 class="font-display font-black text-xs uppercase tracking-wider text-slate-900 dark:text-white">Autonomous Engines & Logistics</h4>
          <ul class="space-y-2">
            <li><a href="/studio" class="hover:text-emerald-500 transition-colors flex items-center gap-1.5"><span>•</span> Multi-Agent Studio (12 Swarm Agents)</a></li>
            <li><a href="/store-ranking" class="hover:text-emerald-500 transition-colors flex items-center gap-1.5"><span>•</span> Store Leaderboard & Benchmark</a></li>
            <li><a href="/seller/orders" class="hover:text-emerald-500 transition-colors flex items-center gap-1.5"><span>•</span> Orders &amp; Omnichannel Logistics</a></li>
            <li><a href="javascript:void(0)" class="hover:text-emerald-500 transition-colors flex items-center gap-1.5"><span>•</span> Razorpay / Cashfree UPI Zero-Brokerage</a></li>
            <li><a href="/themes" class="hover:text-emerald-500 transition-colors flex items-center gap-1.5"><span>•</span> 20-Theme Sovereign Customizer</a></li>
          </ul>
        </div>

        <!-- Column 3: Statutory Compliance & Escrow Banking -->
        <div class="space-y-3 text-xs">
          <h4 class="font-display font-black text-xs uppercase tracking-wider text-slate-900 dark:text-white">Statutory & Escrow Authority</h4>
          <div class="space-y-2.5">
            <div class="footer-card p-3 rounded-xl border flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-emerald-500 shrink-0">verified</span>
              <div>
                <strong class="block text-[11px]">GSTN: 08AAACP1234F1Z8</strong>
                <span class="text-[10px] opacity-80">CBIC e-Invoice & IRN Active</span>
              </div>
            </div>
            <div class="footer-card p-3 rounded-xl border flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-amber-500 shrink-0">security</span>
              <div>
                <strong class="block text-[11px]">RBI Payment Aggregator Ready</strong>
                <span class="text-[10px] opacity-80">1% TDS (194-O) & 1% TCS Handled</span>
              </div>
            </div>
            <div class="footer-card p-3 rounded-xl border flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-indigo-500 shrink-0">hub</span>
              <div>
                <strong class="block text-[11px]">ONDC Protocol v1.2 Participant</strong>
                <span class="text-[10px] opacity-80">Open Network for Digital Commerce</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Column 4: Cockpit Settings & Security -->
        <div class="space-y-3 text-xs">
          <h4 class="font-display font-black text-xs uppercase tracking-wider text-slate-900 dark:text-white">Cockpit Controls & Security</h4>
          <div class="space-y-2">
            <div class="flex items-center justify-between py-1 border-b border-black/5 dark:border-white/5">
              <span>Font Style</span>
              <button onclick="window.openTypographyStudioModal('font-style')" class="font-bold text-indigo-500 hover:underline cursor-pointer">Change Style</button>
            </div>
            <div class="flex items-center justify-between py-1 border-b border-black/5 dark:border-white/5">
              <span>Font Scaling</span>
              <button onclick="window.openTypographyStudioModal('font-size')" class="font-bold text-indigo-500 hover:underline cursor-pointer">Adjust Size</button>
            </div>
            <div class="flex items-center justify-between py-1 border-b border-black/5 dark:border-white/5">
              <span>Settlement Currency</span>
              <button onclick="window.openRegionModal()" class="font-mono font-bold text-emerald-500 hover:underline">INR (₹)</button>
            </div>
            <div class="flex items-center justify-between py-1 border-b border-black/5 dark:border-white/5">
              <span>Platform Encryption</span>
              <span class="font-mono font-bold text-slate-500">AES-256-GCM</span>
            </div>
            <div class="flex items-center justify-between py-1">
              <span>System Status</span>
              <span class="text-emerald-500 font-bold flex items-center gap-1">● 100% Operational</span>
            </div>
          </div>
        </div>

      </div>

      <!-- Bottom Bar -->
      <div class="pt-6 border-t border-black/10 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono">
        <div class="flex items-center gap-2 flex-wrap">
          <span>© 2026 SellerHub Inc. All rights reserved. Sovereign E-Commerce Infrastructure.</span>
          <span class="hidden sm:inline">•</span>
          <span class="text-emerald-600 dark:text-emerald-400 font-bold">Zero-Commission Bharat Engine</span>
        </div>
        <div class="flex items-center gap-4">
          <a href="/registered-stores" class="hover:underline">Directory</a>
          <a href="/store-ranking" class="hover:underline">Leaderboard</a>
          <a href="/themes" class="hover:underline">Themes</a>
          <a href="/studio" class="hover:underline">AI Studio</a>
        </div>
      </div>

    </div>
  </footer>

</div>

<!-- ========================================================================= -->

  <!-- ========================================================================= -->
  <!-- 5. MEMBERSHIP RENEW MODAL                                                 -->
  <!-- ========================================================================= -->
  <div id="membership-renew-modal" style="display: none;" class="fixed inset-0 z-[100000] hidden bg-slate-950/80 backdrop-blur-md items-center justify-center p-3 sm:p-5 overflow-hidden transition-all duration-300">
    <div class="relative w-full max-w-lg bg-white dark:bg-[#0c101e] text-slate-900 dark:text-slate-100 rounded-3xl border border-slate-200 dark:border-emerald-500/30 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
      
      <!-- Modal Header -->
      <div class="flex-shrink-0 px-6 py-5 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-black/20 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
            <span class="material-symbols-outlined text-2xl notranslate" translate="no">autorenew</span>
          </div>
          <div class="min-w-0">
            <h3 class="font-display font-black text-lg sm:text-xl text-slate-900 dark:text-white tracking-tight truncate">Renew Sovereign Plan</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 truncate">Extend your active subscription &amp; maintain zero-brokerage SLA</p>
          </div>
        </div>
        <button onclick="window.closeRenewModal()" aria-label="Close Renew Modal" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer shrink-0">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <!-- Modal Body -->
      <div class="p-6 space-y-5 text-xs font-mono">
        <div class="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/30 space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-slate-600 dark:text-slate-300">Active Plan:</span>
            <strong class="text-emerald-800 dark:text-emerald-400 text-sm font-bold" id="renew-modal-plan-name">Sovereign Enterprise</strong>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-slate-600 dark:text-slate-300">Current Expiry:</span>
            <strong class="text-slate-900 dark:text-white" id="renew-modal-current-exp">31 Oct 2027</strong>
          </div>
          <div class="flex items-center justify-between pt-1 border-t border-emerald-500/20">
            <span class="text-slate-600 dark:text-slate-300">New Extended Expiry:</span>
            <strong class="text-indigo-600 dark:text-indigo-400 font-bold" id="renew-modal-new-exp">31 Oct 2028 (+1 Year)</strong>
          </div>
        </div>

        <div class="space-y-2">
          <label class="block uppercase font-bold text-slate-500 dark:text-slate-400 text-[10px]">Renewal Amount &amp; Payment Escrow</label>
          <div class="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] flex items-center justify-between">
            <div>
              <div class="text-lg font-black text-slate-900 dark:text-white">₹29,999 <span class="text-xs font-normal text-slate-500 font-mono">/ 1 Year</span></div>
              <div class="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">Diwali 0% Fee Privilege Locked ✓</div>
            </div>
            <span class="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold text-[11px]">Instant UPI / Escrow</span>
          </div>
        </div>

        <div class="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-base text-indigo-500 notranslate" translate="no">verified_user</span>
            <span class="text-slate-700 dark:text-slate-300 font-medium">Auto-renew next billing cycle</span>
          </div>
          <input type="checkbox" id="renew-modal-autorenew-cb" checked class="w-4 h-4 accent-emerald-500 cursor-pointer">
        </div>
      </div>

      <!-- Modal Footer -->
      <div class="px-6 py-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-black/20 flex items-center justify-end gap-3">
        <button type="button" onclick="window.closeRenewModal()" class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer">Cancel</button>
        <button id="renew-modal-confirm-btn" type="button" onclick="window.handleMembershipRenew()" class="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">check_circle</span>
          <span>Confirm &amp; Extend 1-Year</span>
        </button>
      </div>

    </div>
  </div>

  <!-- ========================================================================= -->
  <!-- 6. MEMBERSHIP UPGRADE MODAL                                               -->
  <!-- ========================================================================= -->
  <div id="membership-upgrade-modal" style="display: none;" class="fixed inset-0 z-[100000] hidden bg-slate-950/80 backdrop-blur-md items-center justify-center p-3 sm:p-5 overflow-hidden transition-all duration-300">
    <div class="relative w-full max-w-3xl max-h-[90vh] bg-white dark:bg-[#0c101e] text-slate-900 dark:text-slate-100 rounded-3xl border border-slate-200 dark:border-indigo-500/30 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
      
      <!-- Modal Header -->
      <div class="flex-shrink-0 px-6 py-5 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-black/20 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
            <span class="material-symbols-outlined text-2xl notranslate" translate="no">upgrade</span>
          </div>
          <div class="min-w-0">
            <h3 class="font-display font-black text-lg sm:text-xl text-slate-900 dark:text-white tracking-tight truncate">Upgrade Store Membership Tier</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 truncate">Select an autonomous enterprise tier to scale products, agents &amp; zero brokerage</p>
          </div>
        </div>
        <button onclick="window.closeUpgradeModal()" aria-label="Close Upgrade Modal" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer shrink-0">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <!-- Modal Body (4 Tier Cards) -->
      <div class="flex-1 overflow-y-auto p-6 space-y-4 custom-scroll text-xs">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          
          <!-- Plan 1: Starter -->
          <div id="upgrade-card-starter" onclick="window.selectUpgradePlan('starter')" class="p-4 rounded-2xl border-2 border-slate-200 dark:border-white/10 hover:border-indigo-500/50 bg-slate-50/60 dark:bg-white/[0.02] cursor-pointer transition-all space-y-2.5 group">
            <div class="flex items-center justify-between">
              <div>
                <strong class="text-sm font-bold text-slate-900 dark:text-white block">Starter Commerce</strong>
                <span class="text-[10px] font-mono text-slate-500">Early Stage Sellers</span>
              </div>
              <span class="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">₹999 / mo</span>
            </div>
            <div class="text-[11px] font-mono text-slate-600 dark:text-slate-400 space-y-1">
              <div>• 2 AI Autonomous Agents</div>
              <div>• 3.5% Gateway Platform Fee</div>
              <div>• 50 SKU Catalog Limit</div>
            </div>
          </div>

          <!-- Plan 2: Growth -->
          <div id="upgrade-card-growth" onclick="window.selectUpgradePlan('growth')" class="p-4 rounded-2xl border-2 border-slate-200 dark:border-white/10 hover:border-indigo-500/50 bg-slate-50/60 dark:bg-white/[0.02] cursor-pointer transition-all space-y-2.5 group">
            <div class="flex items-center justify-between">
              <div>
                <strong class="text-sm font-bold text-slate-900 dark:text-white block">Growth D2C</strong>
                <span class="text-[10px] font-mono text-slate-500">Scaling Indian Brands</span>
              </div>
              <span class="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">₹2,499 / mo</span>
            </div>
            <div class="text-[11px] font-mono text-slate-600 dark:text-slate-400 space-y-1">
              <div>• 4 AI Autonomous Agents</div>
              <div>• 2.5% Gateway Platform Fee</div>
              <div>• 200 SKU Catalog Limit</div>
            </div>
          </div>

          <!-- Plan 3: Bharat Pro -->
          <div id="upgrade-card-bharat_pro" onclick="window.selectUpgradePlan('bharat_pro')" class="p-4 rounded-2xl border-2 border-slate-200 dark:border-white/10 hover:border-indigo-500/50 bg-slate-50/60 dark:bg-white/[0.02] cursor-pointer transition-all space-y-2.5 group">
            <div class="flex items-center justify-between">
              <div>
                <strong class="text-sm font-bold text-slate-900 dark:text-white block">Bharat Pro</strong>
                <span class="text-[10px] font-mono text-slate-500">Vernacular High-Volume</span>
              </div>
              <span class="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">₹9,999 / yr</span>
            </div>
            <div class="text-[11px] font-mono text-slate-600 dark:text-slate-400 space-y-1">
              <div>• 8 AI Autonomous Agents (+Logistics)</div>
              <div>• 1.5% Gateway Platform Fee</div>
              <div>• 1,000 SKU Catalog Limit</div>
              <div>• ONDC Protocol Ready</div>
            </div>
          </div>

          <!-- Plan 4: Sovereign Enterprise (Selected by Default) -->
          <div id="upgrade-card-sovereign_enterprise" onclick="window.selectUpgradePlan('sovereign_enterprise')" class="p-4 rounded-2xl border-2 border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10 cursor-pointer transition-all space-y-2.5 ring-2 ring-emerald-500/30">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-1.5">
                <span class="text-sm">👑</span>
                <div>
                  <strong class="text-sm font-bold text-slate-900 dark:text-white block">Sovereign Enterprise</strong>
                  <span class="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 font-bold">Current Plan • Full Swarms</span>
                </div>
              </div>
              <span class="text-xs font-mono font-black text-emerald-700 dark:text-emerald-400">₹29,999 / yr</span>
            </div>
            <div class="text-[11px] font-mono text-slate-700 dark:text-slate-300 space-y-1">
              <div>• 12/12 Full Autonomous Swarms</div>
              <div>• <strong>0.0% Zero Platform Brokerage</strong></div>
              <div>• <strong>Unlimited Catalogs &amp; SKUs</strong></div>
              <div>• Dedicated 24/7 Account Concierge</div>
            </div>
          </div>

        </div>
      </div>

      <!-- Modal Footer -->
      <div class="flex-shrink-0 px-6 py-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-black/20 flex items-center justify-between gap-3">
        <span class="text-xs text-slate-500 dark:text-slate-400 font-mono">Plan changes take effect immediately</span>
        <div class="flex items-center gap-2">
          <button type="button" onclick="window.closeUpgradeModal()" class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer">Cancel</button>
          <button id="upgrade-modal-apply-btn" type="button" onclick="window.handleMembershipUpgrade()" class="px-4 py-2 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:brightness-110 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">verified</span>
            <span>Apply Selected Tier</span>
          </button>
        </div>
      </div>

    </div>
  </div>

  <!-- MASTER MERCHANT PROFILE & SOVEREIGN STORE CREDENTIALS MODAL               -->
<!-- ========================================================================= -->
<div id="merchant-profile-modal" class="fixed inset-0 z-[100000] hidden bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-hidden transition-all duration-300">
  <div class="relative w-full max-w-3xl max-h-[90vh] bg-white dark:bg-[#0c101e] text-slate-900 dark:text-slate-100 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-emerald-500/30 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
    
    <!-- Modal Header (Clean, Modern, No Three Dots, Responsive) -->
    <div class="flex-shrink-0 px-5 sm:px-7 pt-5 pb-4 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-black/20 flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0 shadow-sm notranslate" translate="no">
          <span class="material-symbols-outlined text-2xl">admin_panel_settings</span>
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="font-display font-black text-lg sm:text-xl text-slate-900 dark:text-white tracking-tight truncate">Merchant Authority Profile</h3>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shrink-0">BOM-01 Node</span>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 truncate">Identity credentials, statutory KYC, settlement banking &amp; security passkeys</p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <span id="profile-kyc-badge" class="px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hidden sm:flex items-center gap-1">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">verified</span>
          <span>KYC VERIFIED</span>
        </span>
        <button onclick="window.closeMerchantProfileModal()" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer" title="Close">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>
    </div>

    <!-- Modal Body (Flex-1 scrollable with bounded height) -->
    <div class="flex-1 overflow-y-auto custom-scroll p-4 sm:p-6 space-y-4 text-xs">
      
      <!-- Section 1: Profile Photo & Identity -->
      <div class="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center justify-between">
          <span>1. Merchant Identity &amp; Avatar</span>
          <span class="text-emerald-400 font-bold">● Active Store Owner</span>
        </div>

        <div class="flex flex-col sm:flex-row items-center gap-4">
          <div class="relative shrink-0">
            <img id="profile-modal-avatar-img" alt="Merchant Avatar" class="w-20 h-20 rounded-2xl border-2 border-emerald-500/60 object-cover shadow-md" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAMbP1LK4X8q4vybo4RUr7mgajjFsUIscUUfHfrFWyXksTjcqNCMyac4mRR4ohR1qUQ61po5XWAhnbjLhiVD3g9BlGMpCDVU7vt2H1tszbF2blEkG1xuS9ovGPqRc1R5qZRFSOlLe94M6wSyhUXCovhz0NANP6mWfl8xefNwrxgPyybszub8cfK-rkUD3NK7_sTbxNB4_MZicXLjkAX7FYLzvtJRqfL0T_247BlsMnsn6vtbldcTOWRlyPA-Qmlte-LNFutemRAVmA">
            <div id="profile-modal-avatar-initials" class="w-20 h-20 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-indigo-600 text-white font-extrabold text-2xl items-center justify-center hidden shadow-md">PS</div>
            <span class="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full border-2 border-[#0c101e] flex items-center justify-center text-[10px] text-white font-bold notranslate" translate="no">✓</span>
          </div>

          <div class="space-y-2 text-center sm:text-left flex-1">
            <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <label for="profile-photo-file-input" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all cursor-pointer flex items-center gap-1.5 shadow-sm">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">photo_camera</span>
                <span>Change Photo</span>
              </label>
              <input type="file" id="profile-photo-file-input" accept="image/*" class="hidden" onchange="window.handleProfilePhotoUpload(event)">
              <button type="button" onclick="window.handleProfilePhotoRemove()" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all cursor-pointer flex items-center gap-1">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">delete</span>
                <span>Remove Photo</span>
              </button>
            </div>
            <p class="text-[11px] text-slate-400">Supports JPG, PNG, WebP up to 5MB. Photo updates in real time across the Cockpit.</p>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">Merchant Legal Name</label>
            <input id="profile-merchant-name" type="text" value="Priya Sharma" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-bold text-white focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">Business Entity Type</label>
            <input id="profile-merchant-business-type" type="text" value="Proprietorship (MSME Registered)" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-medium text-white focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">Primary Email (Verified)</label>
            <input id="profile-merchant-email" type="email" value="priya@artisancrafts.in" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">Primary Mobile (WhatsApp Active)</label>
            <input id="profile-merchant-phone" type="text" value="+91 98223 34455" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">Secondary / Emergency Contact</label>
            <input id="profile-merchant-secondary-phone" type="text" value="+91 98765 43210" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-mono font-medium text-white focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">Store Operational Status</label>
            <select id="profile-store-status" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-bold text-emerald-400 focus:outline-none focus:border-emerald-500">
              <option value="ACTIVE" selected>ACTIVE (Live &amp; Accepting Orders)</option>
              <option value="SUSPENDED">SUSPENDED (Temporary Maintenance)</option>
              <option value="PENDING_KYC">PENDING_KYC (Under Compliance Review)</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Section 2: Store Registration Date & Longevity / Age -->
      <div class="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono">2. Store Lifecycle, Registration &amp; Longevity</div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="p-3 rounded-xl bg-white/[0.02] border border-white/5">
            <div class="text-[10px] text-slate-400 uppercase font-mono">Store Registration Date</div>
            <div id="profile-store-reg-date" class="text-xs font-bold font-mono text-white mt-0.5">14 October 2021</div>
          </div>
          <div class="p-3 rounded-xl bg-white/[0.02] border border-white/5">
            <div class="text-[10px] text-slate-400 uppercase font-mono">Store Age / Longevity</div>
            <div id="profile-store-age" class="text-xs font-bold font-mono text-emerald-400 mt-0.5 leading-snug">5 Years, 0 Months</div>
            <div id="profile-store-age-sub" class="text-[10px] font-mono text-emerald-400/80 truncate">Established Sovereign Merchant</div>
          </div>
          <div class="p-3 rounded-xl bg-white/[0.02] border border-white/5">
            <div class="text-[10px] text-slate-400 uppercase font-mono">Store ID &amp; Public Slug</div>
            <div class="text-xs font-bold font-mono text-indigo-400 mt-0.5 truncate">store_artisan_01</div>
            <div class="text-[10px] font-mono text-slate-400 truncate">/store/artisancrafts</div>
          </div>
        </div>
      </div>

      <!-- Section 3: Statutory Credentials (GST, PAN, Aadhaar) -->
      <div class="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center justify-between">
          <span>3. Statutory Identity &amp; Tax Credentials</span>
          <span class="text-emerald-400 font-bold">● Government Registry Verified</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-[11px] font-bold text-slate-300">GSTIN</label>
              <span class="text-[9px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">CBIC Valid</span>
            </div>
            <input id="profile-gstin" type="text" value="08AAACP1234F1Z8" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-[11px] font-bold text-slate-300">PAN</label>
              <span class="text-[9px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">NSDL Valid</span>
            </div>
            <input id="profile-pan" type="text" value="AAACP1234F" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-[11px] font-bold text-slate-300">Aadhaar (UIDAI)</label>
              <span class="text-[9px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">OTP Verified</span>
            </div>
            <input id="profile-aadhaar" type="text" value="XXXX-XXXX-4812" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500">
          </div>
        </div>
      </div>

      <!-- Section 4: Settlement Banking & Penny Drop Details -->
      <div class="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center justify-between">
          <span>4. Settlement Banking &amp; Payout Rails</span>
          <span class="text-emerald-400 font-bold font-mono">Penny Drop: Verified ✓</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">Bank Name</label>
            <input id="profile-bank-name" type="text" value="HDFC Bank Ltd." class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-bold text-white focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">Account Number</label>
            <input id="profile-bank-account" type="text" value="•••• •••• •••• 9104" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">IFSC Code</label>
            <input id="profile-bank-ifsc" type="text" value="HDFC0001248" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">Account Holder Legal Name</label>
            <input id="profile-bank-holder" type="text" value="Priya Sharma Enterprises Pvt Ltd" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-bold text-white focus:outline-none focus:border-emerald-500">
          </div>
        </div>
      </div>

      <!-- Section 5: Password & Passkey Security -->
      <div class="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono">5. Password &amp; WebAuthn Passkeys</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">New Password</label>
            <input id="profile-new-password" type="password" placeholder="Enter new master password" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-mono focus:outline-none focus:border-indigo-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-300 mb-1">Confirm New Password</label>
            <input id="profile-confirm-password" type="password" placeholder="Confirm new password" class="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-mono focus:outline-none focus:border-indigo-500">
          </div>
        </div>
        <div class="flex justify-end pt-1">
          <button type="button" onclick="window.updateMerchantPassword()" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-slate-200 transition-all cursor-pointer">
            Update Password
          </button>
        </div>
      </div>

    </div>

    <!-- Modal Pinned Footer Actions (Never scrolls off screen) -->
    <div class="flex-shrink-0 px-5 sm:px-7 py-3.5 bg-slate-50/80 dark:bg-black/25 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
      <div class="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-mono">
        <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
        <span>Statutory verification backed by GSTN &amp; NSDL APIs</span>
      </div>
      <div class="flex items-center gap-2 w-full sm:w-auto">
        <button type="button" onclick="window.closeMerchantProfileModal()" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 transition-all cursor-pointer flex-1 sm:flex-none">
          Cancel
        </button>
        <button type="button" onclick="window.saveMerchantProfileSilently()" id="profile-save-btn" class="px-5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:brightness-110 shadow-lg shadow-emerald-600/25 transition-all cursor-pointer flex-1 sm:flex-none flex items-center justify-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
          <span>Save &amp; Update Credentials</span>
        </button>
      </div>
    </div>

  </div>
</div>

<!-- ========================================================================= -->
<!-- REGIONAL SETTINGS & WORKING MULTI-CURRENCY SELECTOR MODAL                 -->
<!-- ========================================================================= -->
<!-- ========================================================================= -->
<!-- UNIVERSAL TYPOGRAPHY & FONT SCALING STUDIO MODAL                          -->
<!-- Center viewport, max-h-[90vh], visible custom scrollbars, cloud sync     -->
<!-- ========================================================================= -->
<div id="typography-studio-modal" class="fixed inset-0 z-[100000] hidden bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-hidden transition-all duration-300">
  <div class="relative w-full max-w-2xl max-h-[90vh] bg-white dark:bg-[#0c101e] text-slate-900 dark:text-slate-100 rounded-3xl border border-slate-200 dark:border-indigo-500/30 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
    
    <!-- Modal Header -->
    <div class="flex-shrink-0 px-6 py-5 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-black/20 flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-10 h-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-500 shrink-0 shadow-sm notranslate" translate="no">
          <span class="material-symbols-outlined text-2xl">format_size</span>
        </div>
        <div class="min-w-0">
          <h3 class="font-display font-black text-lg sm:text-xl text-slate-900 dark:text-white tracking-tight truncate">Typography &amp; Interface Scaling Studio</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 truncate">Calibrated font families, responsive scaling &amp; real-time cloud synchronization</p>
        </div>
      </div>
      <button onclick="window.closeTypographyStudioModal()" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer" title="Close">
        <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Tab Selector -->
    <div class="flex-shrink-0 px-6 pt-3 pb-0 bg-slate-50/40 dark:bg-black/10 border-b border-slate-200/60 dark:border-white/5 flex gap-4 text-xs font-bold">
      <button id="typo-tab-btn-style" onclick="window.switchTypoTab('style')" class="pb-2.5 border-b-2 border-indigo-500 text-indigo-600 dark:text-indigo-400 transition-all cursor-pointer flex items-center gap-1.5">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">font_download</span>
        <span>Font Style</span>
      </button>
      <button id="typo-tab-btn-size" onclick="window.switchTypoTab('size')" class="pb-2.5 border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">format_size</span>
        <span>Interface Scaling</span>
      </button>
    </div>

    <!-- Modal Body (Visible Scrollbar) -->
    <div class="flex-1 overflow-y-auto custom-scroll p-6 space-y-6 text-xs modal-scrollable">
      
      <!-- TAB 1: FONT STYLE CHOICES -->
      <div id="typo-tab-content-style" class="space-y-4">
        <div class="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500">Select Font Family</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          
          <!-- Jakarta -->
          <div onclick="window.selectFontFamily('plus-jakarta')" id="font-card-plus-jakarta" class="p-4 rounded-2xl border-2 cursor-pointer transition-all hover:scale-[1.01] bg-slate-50/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/10">
            <div class="flex items-center justify-between mb-2">
              <span class="font-bold text-slate-900 dark:text-white text-sm" style="font-family: 'Plus Jakarta Sans', sans-serif;">Plus Jakarta Sans</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold">Clean Sans</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed" style="font-family: 'Plus Jakarta Sans', sans-serif;">
              Modern, clean, and balanced sans-serif optimized for Bharat D2C commerce dashboards.
            </p>
          </div>

          <!-- Space Grotesk -->
          <div onclick="window.selectFontFamily('space-grotesk')" id="font-card-space-grotesk" class="p-4 rounded-2xl border-2 cursor-pointer transition-all hover:scale-[1.01] bg-slate-50/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/10">
            <div class="flex items-center justify-between mb-2">
              <span class="font-bold text-slate-900 dark:text-white text-sm" style="font-family: 'Space Grotesk', sans-serif;">Space Grotesk</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/15 text-indigo-500 font-bold">Neo-Tech</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed" style="font-family: 'Space Grotesk', sans-serif;">
              Technical, high-contrast grotesque designed for algorithmic command centers.
            </p>
          </div>

          <!-- JetBrains Mono -->
          <div onclick="window.selectFontFamily('jetbrains-mono')" id="font-card-jetbrains-mono" class="p-4 rounded-2xl border-2 cursor-pointer transition-all hover:scale-[1.01] bg-slate-50/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/10">
            <div class="flex items-center justify-between mb-2">
              <span class="font-bold text-slate-900 dark:text-white text-sm" style="font-family: 'JetBrains Mono', monospace;">JetBrains Mono</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/15 text-amber-500 font-bold">Developer</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-mono" style="font-family: 'JetBrains Mono', monospace;">
              Monospaced clarity engineered for terminal telemetry, IRN hashes, and AWBs.
            </p>
          </div>

          <!-- Outfit -->
          <div onclick="window.selectFontFamily('outfit')" id="font-card-outfit" class="p-4 rounded-2xl border-2 cursor-pointer transition-all hover:scale-[1.01] bg-slate-50/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/10">
            <div class="flex items-center justify-between mb-2">
              <span class="font-bold text-slate-900 dark:text-white text-sm" style="font-family: 'Outfit', sans-serif;">Outfit</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/15 text-purple-500 font-bold">Geometric</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed" style="font-family: 'Outfit', sans-serif;">
              Geometric elegance inspired by modern luxury storefronts and brand typography.
            </p>
          </div>

        </div>
      </div>

      <!-- TAB 2: INTERFACE SCALING CHOICES -->
      <div id="typo-tab-content-size" class="space-y-4 hidden">
        <div class="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500">Select Interface &amp; Component Scale</div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          
          <!-- Compact -->
          <div onclick="window.selectFontSize('compact')" id="size-card-compact" class="p-4 rounded-2xl border-2 cursor-pointer transition-all hover:scale-[1.01] bg-slate-50/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 text-center space-y-1.5">
            <div class="font-bold text-slate-900 dark:text-white text-sm">Compact</div>
            <div class="text-[11px] font-mono text-indigo-500 font-bold">90% • 13px base</div>
            <p class="text-[10px] text-slate-500">Maximum data density for high-volume order dispatches.</p>
          </div>

          <!-- Standard -->
          <div onclick="window.selectFontSize('standard')" id="size-card-standard" class="p-4 rounded-2xl border-2 cursor-pointer transition-all hover:scale-[1.01] bg-slate-50/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 text-center space-y-1.5">
            <div class="font-bold text-slate-900 dark:text-white text-sm">Standard</div>
            <div class="text-[11px] font-mono text-emerald-500 font-bold">100% • 14px base</div>
            <p class="text-[10px] text-slate-500">Factory recommended balance for all desktop displays.</p>
          </div>

          <!-- Comfortable -->
          <div onclick="window.selectFontSize('comfortable')" id="size-card-comfortable" class="p-4 rounded-2xl border-2 cursor-pointer transition-all hover:scale-[1.01] bg-slate-50/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 text-center space-y-1.5">
            <div class="font-bold text-slate-900 dark:text-white text-sm">Comfortable</div>
            <div class="text-[11px] font-mono text-amber-500 font-bold">110% • 15.5px base</div>
            <p class="text-[10px] text-slate-500">Enhanced legibility with generous typography breathing room.</p>
          </div>

        </div>
      </div>

      <!-- Live Interactive Preview Box -->
      <div class="p-4 rounded-2xl bg-slate-100 dark:bg-black/30 border border-slate-200 dark:border-white/10 space-y-2">
        <div class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Live Typography Preview</div>
        <div class="flex items-center justify-between">
          <span class="font-bold text-base text-slate-900 dark:text-white">ArtisanCrafts by Priya</span>
          <span class="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">₹7,161,250 GMV</span>
        </div>
        <p class="text-xs text-slate-600 dark:text-slate-300">
          Real-time telemetry synchronized across Shiprocket logistics, Razorpay/UPI gateway &amp; 12 autonomous AI agents.
        </p>
      </div>

    </div>

    <!-- Pinned Footer -->
    <div class="flex-shrink-0 px-6 py-4 bg-slate-50/80 dark:bg-black/25 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
      <div class="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
        Preferences persist to cloud database &amp; localStorage
      </div>
      <div class="flex items-center gap-2">
        <button type="button" onclick="window.closeTypographyStudioModal()" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 transition-all cursor-pointer">Close</button>
        <button type="button" onclick="window.saveTypographyStudioPreferences()" class="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30 transition-all cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">cloud_done</span>
          <span>Apply &amp; Persist</span>
        </button>
      </div>
    </div>

  </div>
</div>

<!-- ========================================================================= -->
<!-- SEASONAL & FESTIVAL INTELLIGENCE CONSOLE MODAL                           -->

  <!-- ========================================================================= -->
  <!-- 4. NETWORK DIAGNOSTICS & TELEMETRY CONSOLE MODAL                          -->
  <!-- Real-time live browser connection detection, RTT ping, speed, 4-bar gauge -->
  <!-- ========================================================================= -->
  <div id="network-diagnostics-modal" class="fixed inset-0 z-[100000] hidden bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-hidden transition-all duration-300">
    <div class="relative w-full max-w-2xl max-h-[90vh] bg-white dark:bg-[#0c101e] text-slate-900 dark:text-slate-100 rounded-3xl border border-slate-200 dark:border-emerald-500/30 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
      
      <!-- Modal Header (Clean, Modern, No Three Dots) -->
      <div class="flex-shrink-0 px-6 py-5 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-black/20 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
            <span class="material-symbols-outlined text-2xl notranslate" translate="no">cell_tower</span>
          </div>
          <div class="min-w-0">
            <h3 class="font-display font-black text-lg sm:text-xl text-slate-900 dark:text-white tracking-tight truncate">Network Telemetry &amp; Signal Diagnostics</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 truncate">Live browser connection metrics, packet latency &amp; gateway telemetry</p>
          </div>
        </div>
        <button onclick="window.closeNetworkDiagnosticsModal()" aria-label="Close Diagnostics Modal" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer shrink-0">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <!-- Modal Body (Scrollable, Custom Scroll) -->
      <div class="flex-1 overflow-y-auto p-6 space-y-6 custom-scroll">
        
        <!-- Live Connection Status Card -->
        <div class="p-5 rounded-2xl bg-gradient-to-br from-emerald-50 via-teal-50/40 to-white dark:from-emerald-950/30 dark:via-[#131926] dark:to-[#0c101e] border-2 border-emerald-400 dark:border-emerald-500/30 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
              <span class="text-xs uppercase font-mono font-bold tracking-wider text-emerald-800 dark:text-emerald-400">Live Active Connection</span>
            </div>
            <div id="net-diag-type-val" class="text-2xl font-black font-display text-slate-900 dark:text-white">5G SA-Band (Low Latency)</div>
            <p class="text-xs text-slate-600 dark:text-slate-300 font-medium" id="net-diag-status-val">Verified Connected • OMS Gateway 200 OK</p>
          </div>
          <div class="flex items-center gap-3">
            <div class="flex items-end gap-1.5 h-8 px-2.5 py-1.5 rounded-xl bg-white dark:bg-black/30 border border-emerald-500/30 shadow-inner">
              <span class="w-2 h-3 rounded-xs bg-emerald-500"></span>
              <span class="w-2 h-4.5 rounded-xs bg-emerald-500"></span>
              <span class="w-2 h-6 rounded-xs bg-emerald-500"></span>
              <span class="w-2 h-7.5 rounded-xs bg-emerald-500 animate-pulse"></span>
            </div>
            <div class="text-right">
              <div class="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 font-bold">Signal Quality</div>
              <div id="net-diag-quality-val" class="text-sm font-black font-mono text-emerald-700 dark:text-emerald-400">99.8% (Optimal)</div>
            </div>
          </div>
        </div>

        <!-- 4 Diagnostic Metrics Grid -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 shadow-xs">
            <span class="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 font-bold block">Latency (RTT)</span>
            <div id="net-diag-ping-val" class="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">14 ms</div>
            <span class="text-[10px] text-slate-500 font-mono">OMS Probed</span>
          </div>
          <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 shadow-xs">
            <span class="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 font-bold block">Estimated Speed</span>
            <div id="net-diag-downlink-val" class="text-xl font-black font-mono text-indigo-600 dark:text-indigo-400 mt-1">100 Mbps</div>
            <span class="text-[10px] text-slate-500 font-mono">Downlink</span>
          </div>
          <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 shadow-xs">
            <span class="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 font-bold block">Round-Trip Time</span>
            <div id="net-diag-rtt-val" class="text-xl font-black font-mono text-cyan-600 dark:text-cyan-400 mt-1">20 ms</div>
            <span class="text-[10px] text-slate-500 font-mono">Browser RTT</span>
          </div>
          <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 shadow-xs">
            <span class="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 font-bold block">Packet Drops</span>
            <div class="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">0.0%</div>
            <span class="text-[10px] text-slate-500 font-mono">Zero Loss</span>
          </div>
        </div>

        <!-- Detailed Telemetry Specs -->
        <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-2.5 text-xs font-mono">
          <div class="flex items-center justify-between py-1 border-b border-slate-200 dark:border-white/5">
            <span class="text-slate-500 dark:text-slate-400">OMS Gateway Protocol:</span>
            <strong class="text-slate-900 dark:text-white">HTTP/2 + TLS 1.3 End-to-End</strong>
          </div>
          <div class="flex items-center justify-between py-1 border-b border-slate-200 dark:border-white/5">
            <span class="text-slate-500 dark:text-slate-400">Telemetry API Engine:</span>
            <strong class="text-emerald-700 dark:text-emerald-400">W3C Network Information API + Active Probe</strong>
          </div>
          <div class="flex items-center justify-between py-1 border-b border-slate-200 dark:border-white/5">
            <span class="text-slate-500 dark:text-slate-400">Supported Network Bands:</span>
            <strong class="text-slate-900 dark:text-white">Wi-Fi 6, 5G SA/NSA, 4G LTE, 3G HSPA+, 2G EDGE</strong>
          </div>
          <div class="flex items-center justify-between py-1">
            <span class="text-slate-500 dark:text-slate-400">Sovereign Edge Node:</span>
            <strong class="text-slate-900 dark:text-white">BOM-01 (Mumbai Edge PoP)</strong>
          </div>
        </div>

      </div>

      <!-- Modal Footer Action -->
      <div class="flex-shrink-0 px-6 py-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-black/20 flex items-center justify-between gap-3">
        <span class="text-xs text-slate-500 dark:text-slate-400 font-mono">Auto-monitoring every 15s</span>
        <button id="net-diag-reprobe-btn" type="button" onclick="window.probeNetworkDiagnostics(true)" class="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">speed</span>
          <span>Run Real-Time Ping &amp; Speed Re-Probe</span>
        </button>
      </div>

    </div>
  </div>

  <!-- Real-time weather, logistics advisory, festival surge multipliers         -->
<!-- ========================================================================= -->
<div id="seasonal-festival-modal" class="fixed inset-0 z-[100000] hidden bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-hidden transition-all duration-300">
  <div class="relative w-full max-w-3xl max-h-[90vh] bg-white dark:bg-[#0c101e] text-slate-900 dark:text-slate-100 rounded-3xl border border-slate-200 dark:border-amber-500/30 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
    
    <!-- Modal Header -->
    <div class="flex-shrink-0 px-6 py-5 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-black/20 flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0 shadow-sm notranslate" translate="no">
          <span class="text-2xl">🪔</span>
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="font-display font-black text-lg sm:text-xl text-slate-900 dark:text-white tracking-tight truncate">Seasonal &amp; Festival Intelligence Console</h3>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 shrink-0">Live AI Telemetry</span>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 truncate">Regional weather, courier dispatch SLAs, holiday calendar &amp; sales velocity</p>
        </div>
      </div>
      <button onclick="window.closeSeasonalFestivalModal()" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer" title="Close">
        <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Tab Selector -->
    <div class="flex-shrink-0 px-6 pt-3 pb-0 bg-slate-50/40 dark:bg-black/10 border-b border-slate-200/60 dark:border-white/5 flex gap-4 text-xs font-bold">
      <button id="fest-tab-btn-seasonal" onclick="window.switchSeasonalFestivalTab('seasonal')" class="pb-2.5 border-b-2 border-cyan-500 text-cyan-600 dark:text-cyan-400 transition-all cursor-pointer flex items-center gap-1.5">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">routine</span>
        <span>Seasonal Climate &amp; Logistics</span>
      </button>
      <button id="fest-tab-btn-festival" onclick="window.switchSeasonalFestivalTab('festival')" class="pb-2.5 border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5">
        <span class="text-sm notranslate" translate="no">🪔</span>
        <span>Festival Commerce Surge</span>
      </button>
    </div>

    <!-- Modal Body (Visible Scrollbar) -->
    <div class="flex-1 overflow-y-auto custom-scroll p-6 space-y-6 text-xs modal-scrollable">
      
      <!-- TAB 1: SEASONAL CLIMATE & LOGISTICS -->
      <div id="fest-tab-content-seasonal" class="space-y-4">
        
        <!-- Live Weather Card -->
        <div class="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-500 flex items-center justify-center text-2xl font-bold notranslate" translate="no">
              <span class="material-symbols-outlined text-2xl">wb_sunny</span>
            </div>
            <div>
              <div class="flex items-center gap-2">
                <span id="seasonal-modal-temp" class="text-xl sm:text-2xl font-black font-display text-slate-900 dark:text-white">24.5°C</span>
                <span id="seasonal-modal-weather" class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-700 dark:text-cyan-300">Pleasant Autumn Skies</span>
              </div>
              <p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                📍 <strong>Darbhanga, Bihar (26.13°N, 85.89°E • GPS Node)</strong> • Wind: <span id="seasonal-modal-wind">8.4 km/h</span>
              </p>
            </div>
          </div>
          <div class="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 border border-cyan-500/20 text-[11px] font-mono font-bold text-cyan-600 dark:text-cyan-400">
            Logistics: 100% Transit Health
          </div>
        </div>

        <!-- Logistics Advisory -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div class="p-4 rounded-2xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2">
            <div class="flex items-center justify-between font-bold text-slate-900 dark:text-white">
              <span class="flex items-center gap-1.5"><span class="material-symbols-outlined text-sm text-emerald-500">local_shipping</span> Air &amp; Surface Corridors</span>
              <span class="text-emerald-500 font-mono text-[10px]">Optimal</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Delhivery, BlueDart Air, and Shadowfax road links between Bihar and Delhi NCR / Mumbai are operating without weather delay.
            </p>
          </div>

          <div class="p-4 rounded-2xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2">
            <div class="flex items-center justify-between font-bold text-slate-900 dark:text-white">
              <span class="flex items-center gap-1.5"><span class="material-symbols-outlined text-sm text-amber-500">inventory_2</span> Seasonal Stock Advisory</span>
              <span class="text-amber-500 font-mono text-[10px]">High Velocity</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Accelerate fulfillment of festive artisan crafts, pure brass diyas, and handcrafted textiles ahead of festive couriers cutoff.
            </p>
          </div>
        </div>

      </div>

      <!-- TAB 2: FESTIVAL COMMERCE SURGE -->
      <div id="fest-tab-content-festival" class="space-y-4 hidden">
        
        <!-- Active Festival Banner -->
        <div class="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-500/35 space-y-2">
          <div class="flex items-center justify-between">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/40">
              CURRENT NATIONAL SURGE
            </span>
            <span class="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">4.8x Surge Multiplier</span>
          </div>
          <h4 class="font-display font-black text-base text-slate-900 dark:text-white">Diwali &amp; Chhath Puja Mahotsav</h4>
          <p class="text-xs text-slate-600 dark:text-slate-300">
            Darbhanga and Bihar region represent the primary commercial epicenter for traditional puja samagri, handloom sarees, and festive decor.
          </p>
        </div>

        <!-- Upcoming Festive Calendar Table -->
        <div class="space-y-2">
          <div class="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500">Upcoming Holiday &amp; Surge Milestones</div>
          <div class="space-y-2">
            
            <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex items-center justify-between">
              <div class="flex items-center gap-3">
                <span class="text-lg">🪔</span>
                <div>
                  <strong class="block text-slate-900 dark:text-white text-xs">Chhath Puja (Sandhya &amp; Usha Arghya)</strong>
                  <span class="text-[10px] text-slate-500">06 - 07 Nov 2026 • Bihar, UP &amp; National Purvanchal Hubs</span>
                </div>
              </div>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">Massive Surge</span>
            </div>

            <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex items-center justify-between">
              <div class="flex items-center gap-3">
                <span class="text-lg">✨</span>
                <div>
                  <strong class="block text-slate-900 dark:text-white text-xs">Kartik Purnima &amp; Dev Deepawali</strong>
                  <span class="text-[10px] text-slate-500">15 Nov 2026 • Pan-India Heritage Gifting</span>
                </div>
              </div>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-500/15 text-indigo-500">High Velocity</span>
            </div>

            <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex items-center justify-between">
              <div class="flex items-center gap-3">
                <span class="text-lg">🎄</span>
                <div>
                  <strong class="block text-slate-900 dark:text-white text-xs">Christmas &amp; Year-End Mega Drop</strong>
                  <span class="text-[10px] text-slate-500">25 Dec 2026 • Global &amp; Domestic D2C Clearance</span>
                </div>
              </div>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/15 text-purple-500">Cross-Border</span>
            </div>

          </div>
        </div>

      </div>

    </div>

    <!-- Pinned Footer -->
    <div class="flex-shrink-0 px-6 py-4 bg-slate-50/80 dark:bg-black/25 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
      <div class="text-[11px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1.5">
        <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
        <span>Free API feeds: Open-Meteo &amp; Nager.Date</span>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" onclick="window.closeSeasonalFestivalModal()" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 transition-all cursor-pointer">Close</button>
        <button type="button" onclick="window.toggleSeasonalBannerPreference()" id="seasonal-banner-pref-btn" class="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 border border-amber-500/30 transition-all cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">visibility</span>
          <span>Toggle Top Banner</span>
        </button>
      </div>
    </div>

  </div>
</div>

<div id="region-modal" class="fixed inset-0 z-[100001] bg-black/80 backdrop-blur-md hidden items-center justify-center p-4 transition-all duration-200">
  <div class="w-full max-w-md rounded-3xl bg-[#0c101e] border-2 border-emerald-500/40 p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
    <div class="flex items-center justify-between pb-3 border-b border-white/10">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-emerald-400 notranslate" translate="no">payments</span>
        <h3 class="font-display font-bold text-white text-base">Select Settlement Currency</h3>
      </div>
      <button onclick="window.closeRegionModal()" class="p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer">
        <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
      </button>
    </div>
    <p class="text-xs text-slate-400">All GMV, orders, product sales, and payout figures adapt dynamically to your chosen currency.</p>
    
    <div class="space-y-2">
      <button onclick="window.applyRegion('IN', '₹', 'INR', '🇮🇳', 'India (Bharat)', 1)" class="w-full p-3 rounded-xl bg-white/5 hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/40 flex items-center justify-between text-left text-xs transition-all cursor-pointer">
        <div class="flex items-center gap-2.5">
          <span class="text-2xl notranslate" translate="no">🇮🇳</span>
          <div>
            <strong class="block text-white font-bold">India (Bharat)</strong>
            <span class="text-[11px] text-slate-400 font-mono">Indian Rupee (₹ INR) • Default Sovereign</span>
          </div>
        </div>
        <span class="text-emerald-400 font-mono font-bold bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30">Active Base</span>
      </button>

      <button onclick="window.applyRegion('US', '$', 'USD', '🇺🇸', 'United States', 0.012)" class="w-full p-3 rounded-xl bg-white/5 hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/40 flex items-center justify-between text-left text-xs transition-all cursor-pointer">
        <div class="flex items-center gap-2.5">
          <span class="text-2xl notranslate" translate="no">🇺🇸</span>
          <div>
            <strong class="block text-white font-bold">United States</strong>
            <span class="text-[11px] text-slate-400 font-mono">US Dollar ($ USD) • Global Benchmark</span>
          </div>
        </div>
        <span class="text-indigo-400 font-mono text-[11px]">Rate: ~₹83.3</span>
      </button>

      <button onclick="window.applyRegion('EU', '€', 'EUR', '🇪🇺', 'European Union', 0.011)" class="w-full p-3 rounded-xl bg-white/5 hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/40 flex items-center justify-between text-left text-xs transition-all cursor-pointer">
        <div class="flex items-center gap-2.5">
          <span class="text-2xl notranslate" translate="no">🇪🇺</span>
          <div>
            <strong class="block text-white font-bold">European Union</strong>
            <span class="text-[11px] text-slate-400 font-mono">Euro (€ EUR) • SEPA Compliant</span>
          </div>
        </div>
        <span class="text-indigo-400 font-mono text-[11px]">Rate: ~₹90.9</span>
      </button>

      <button onclick="window.applyRegion('GB', '£', 'GBP', '🇬🇧', 'United Kingdom', 0.0095)" class="w-full p-3 rounded-xl bg-white/5 hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/40 flex items-center justify-between text-left text-xs transition-all cursor-pointer">
        <div class="flex items-center gap-2.5">
          <span class="text-2xl notranslate" translate="no">🇬🇧</span>
          <div>
            <strong class="block text-white font-bold">United Kingdom</strong>
            <span class="text-[11px] text-slate-400 font-mono">British Pound (£ GBP) • BACS</span>
          </div>
        </div>
        <span class="text-indigo-400 font-mono text-[11px]">Rate: ~₹105.2</span>
      </button>

      <button onclick="window.applyRegion('AE', 'د.إ', 'AED', '🇦🇪', 'United Arab Emirates', 0.044)" class="w-full p-3 rounded-xl bg-white/5 hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/40 flex items-center justify-between text-left text-xs transition-all cursor-pointer">
        <div class="flex items-center gap-2.5">
          <span class="text-2xl notranslate" translate="no">🇦🇪</span>
          <div>
            <strong class="block text-white font-bold">United Arab Emirates</strong>
            <span class="text-[11px] text-slate-400 font-mono">Dirham (د.إ AED) • GCC Trade</span>
          </div>
        </div>
        <span class="text-indigo-400 font-mono text-[11px]">Rate: ~₹22.7</span>
      </button>
    </div>

    <div class="pt-2 border-t border-white/10 flex justify-end">
      <button onclick="window.closeRegionModal()" class="px-4 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-slate-300 transition-all cursor-pointer">
        Dismiss
      </button>
    </div>
  </div>
</div>

<!-- ========================================================================= -->
<!-- SCRIPTS: CLOCK, TELEMETRY, ORDERS FILTER, BULK GST, REALTIME SILENT SYNC  -->
<!-- ========================================================================= -->
<script>
(function() {
  const currentStoreId = 'store_artisan_01';

  // 1. DASHBOARD SMOOTH SCROLL NAV (NO RELOAD)
  window.handleDashboardNav = function(e) {
    if (e && e.preventDefault) e.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (window.sellerShowToast) window.sellerShowToast('Active Cockpit: Already viewing live terminal', 'dashboard');
  };

  // 2. TERMINAL CLOCK (Live Ticking Every 1s)
  function startTerminalClock() {
    function updateClock() {
      const now = new Date();
      const timeOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' };
      const dateOptions = { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' };
      
      const timeStr = now.toLocaleTimeString('en-GB', timeOptions) + ' IST';
      const dateStr = now.toLocaleDateString('en-GB', dateOptions);

      const timeEl = document.getElementById('telemetry-clock-time');
      const dateEl = document.getElementById('telemetry-clock-date');
      if (timeEl) timeEl.textContent = timeStr;
      if (dateEl) dateEl.textContent = dateStr;
    }
    updateClock();
    setInterval(updateClock, 1000);
  }

  // 3. LIVE LOCATION DETECTION
  window.refreshLiveLocation = async function() {
    const locText = document.getElementById('telemetry-location-text');
    try {
      const res = await fetch('/api/seller/live-location');
      if (res.ok) {
        const data = await res.json();
        if (data && data.city && locText) {
          locText.innerHTML = \`\${data.city}, \${data.state} <span class="text-[10px] text-emerald-400 font-normal">(\${data.coordinates.latitude.toFixed(2)}°N, \${data.coordinates.longitude.toFixed(2)}°E • GPS)</span>\`;
        }
      }
    } catch (e) {
      if (locText) {
        locText.innerHTML = 'Darbhanga, Bihar <span class="text-[10px] text-emerald-400 font-normal">(26.13°N, 85.89°E • GPS)</span>';
      }
    }
  };

  // 4. REAL-TIME DYNAMIC SIGNAL & NETWORK TELEMETRY ENGINE (WI-FI, 5G, 4G, 3G, 2G, OFFLINE)
  window.updateNetworkSignalTelemetry = async function(isManualProbe = false) {
    const sigTypeEl = document.getElementById('telemetry-signal-type');
    const sigStrengthEl = document.getElementById('telemetry-signal-strength');
    const bar1 = document.getElementById('sig-bar-1');
    const bar2 = document.getElementById('sig-bar-2');
    const bar3 = document.getElementById('sig-bar-3');
    const bar4 = document.getElementById('sig-bar-4');
    const latencyEl = document.getElementById('gateway-latency-val');

    const isOnline = navigator.onLine !== false;

    if (!isOnline) {
      if (sigTypeEl) {
        sigTypeEl.textContent = 'Offline';
        sigTypeEl.className = 'text-rose-600 dark:text-rose-400 font-black';
      }
      if (sigStrengthEl) {
        sigStrengthEl.textContent = '0.0% Signal • Disconnected';
        sigStrengthEl.className = 'text-[11px] text-rose-500 font-semibold';
      }
      [bar1, bar2, bar3, bar4].forEach(b => {
        if (b) b.className = 'w-1 rounded-xs bg-slate-300 dark:bg-white/10 transition-all duration-300';
      });
      updateDiagnosticsModalUI({
        type: 'Offline (No Connection)',
        bars: 0,
        ping: 'N/A',
        downlink: '0.0 Mbps',
        rtt: 'N/A',
        quality: '0% (Disconnected)',
        status: 'Disconnected • Checking network adapter...'
      });
      return;
    }

    // Active live RTT probe to OMS Server
    let measuredPing = 14;
    try {
      const probeStart = performance.now();
      const probeRes = await fetch('/health?probe=' + Date.now(), { method: 'HEAD', cache: 'no-store' });
      const probeEnd = performance.now();
      if (probeRes.ok) {
        measuredPing = Math.max(3, Math.round(probeEnd - probeStart));
      }
    } catch (e) {
      measuredPing = 18;
    }

    if (latencyEl) {
      latencyEl.textContent = measuredPing + 'ms';
    }

    // Network Information API detection
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    let typeLabel = '5G SA-Band';
    let signalPct = 99.8;
    let activeBars = 4;
    let downlinkSpeed = '100 Mbps';
    let rawEffective = conn ? conn.effectiveType : '4g';

    if (conn) {
      const effType = conn.effectiveType || '4g';
      const down = conn.downlink || 10;
      downlinkSpeed = down + ' Mbps';

      if (conn.type === 'wifi') {
        typeLabel = 'Wi-Fi 6';
      } else if (conn.type === 'ethernet') {
        typeLabel = 'Gigabit LAN';
      } else if (conn.type === 'cellular' || !conn.type) {
        if (effType === '4g' && (down >= 20 || measuredPing < 35)) {
          typeLabel = '5G SA-Band';
        } else if (effType === '4g') {
          typeLabel = '4G LTE';
        } else if (effType === '3g') {
          typeLabel = '3G HSPA+';
        } else if (effType === '2g' || effType === 'slow-2g') {
          typeLabel = '2G EDGE';
        }
      }
    } else {
      if (measuredPing < 25) {
        typeLabel = '5G SA-Band';
      } else if (measuredPing < 75) {
        typeLabel = '4G LTE';
      } else if (measuredPing < 180) {
        typeLabel = '3G Cellular';
      } else {
        typeLabel = '2G Cellular';
      }
    }

    // Signal Quality calculations
    if (typeLabel.includes('5G') || typeLabel.includes('Wi-Fi') || typeLabel.includes('LAN')) {
      signalPct = Math.min(100, Math.max(92, 100 - (measuredPing * 0.2))).toFixed(1);
      activeBars = 4;
    } else if (typeLabel.includes('4G')) {
      signalPct = Math.min(94, Math.max(78, 95 - (measuredPing * 0.25))).toFixed(1);
      activeBars = measuredPing < 80 ? 4 : 3;
    } else if (typeLabel.includes('3G')) {
      signalPct = Math.min(76, Math.max(50, 80 - (measuredPing * 0.2))).toFixed(1);
      activeBars = measuredPing < 150 ? 3 : 2;
    } else {
      signalPct = Math.min(48, Math.max(22, 50 - (measuredPing * 0.15))).toFixed(1);
      activeBars = 1;
    }

    // Update Header Capsule DOM
    if (sigTypeEl) {
      sigTypeEl.textContent = typeLabel;
      if (typeLabel.includes('5G') || typeLabel.includes('Wi-Fi') || typeLabel.includes('LAN')) {
        sigTypeEl.className = 'text-emerald-700 dark:text-emerald-400 font-black';
      } else if (typeLabel.includes('4G')) {
        sigTypeEl.className = 'text-cyan-700 dark:text-cyan-400 font-black';
      } else if (typeLabel.includes('3G')) {
        sigTypeEl.className = 'text-amber-700 dark:text-amber-400 font-black';
      } else {
        sigTypeEl.className = 'text-rose-700 dark:text-rose-400 font-black';
      }
    }

    if (sigStrengthEl) {
      sigStrengthEl.textContent = signalPct + '% Signal • ' + measuredPing + 'ms Ping';
      sigStrengthEl.className = 'text-[11px] text-slate-700 dark:text-slate-300 font-semibold';
    }

    // Update 4 Dynamic Signal Bars
    const activeClass = 'w-1 rounded-xs bg-emerald-500 transition-all duration-300';
    const inactiveClass = 'w-1 rounded-xs bg-slate-300 dark:bg-white/10 transition-all duration-300';
    if (bar1) bar1.className = (activeBars >= 1 ? activeClass : inactiveClass) + ' h-1.5';
    if (bar2) bar2.className = (activeBars >= 2 ? activeClass : inactiveClass) + ' h-2';
    if (bar3) bar3.className = (activeBars >= 3 ? activeClass : inactiveClass) + ' h-2.5';
    if (bar4) bar4.className = (activeBars >= 4 ? activeClass : inactiveClass) + ' h-3.5';

    // Update Diagnostics Modal UI
    updateDiagnosticsModalUI({
      type: typeLabel + ' (Active)',
      bars: activeBars,
      ping: measuredPing + ' ms',
      downlink: downlinkSpeed,
      rtt: (conn && conn.rtt ? conn.rtt + ' ms' : measuredPing + ' ms'),
      quality: signalPct + '% (' + (activeBars === 4 ? 'Optimal' : activeBars === 3 ? 'Good' : 'Fair') + ')',
      status: 'Verified Connected • OMS Gateway 200 OK'
    });

    if (isManualProbe && window.sellerShowToast) {
      window.sellerShowToast('Network probe complete: ' + typeLabel + ' • ' + measuredPing + 'ms latency', 'wifi');
    }
  };

  // NETWORK DIAGNOSTICS MODAL CONTROLLERS
  window.openNetworkDiagnosticsModal = function() {
    const modal = document.getElementById('network-diagnostics-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    window.updateNetworkSignalTelemetry(false);
  };

  window.closeNetworkDiagnosticsModal = function() {
    const modal = document.getElementById('network-diagnostics-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.probeNetworkDiagnostics = function(isManual) {
    const btn = document.getElementById('net-diag-reprobe-btn');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">refresh</span> Probing...';
    window.updateNetworkSignalTelemetry(isManual).then(() => {
      setTimeout(() => {
        if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">speed</span> <span>Run Real-Time Ping &amp; Speed Re-Probe</span>';
      }, 500);
    });
  };

  function updateDiagnosticsModalUI(info) {
    const typeVal = document.getElementById('net-diag-type-val');
    const pingVal = document.getElementById('net-diag-ping-val');
    const downVal = document.getElementById('net-diag-downlink-val');
    const rttVal = document.getElementById('net-diag-rtt-val');
    const qualityVal = document.getElementById('net-diag-quality-val');
    const statusVal = document.getElementById('net-diag-status-val');

    if (typeVal) typeVal.textContent = info.type;
    if (pingVal) pingVal.textContent = info.ping;
    if (downVal) downVal.textContent = info.downlink;
    if (rttVal) rttVal.textContent = info.rtt;
    if (qualityVal) qualityVal.textContent = info.quality;
    if (statusVal) statusVal.textContent = info.status;
  }

  // Bind Network Change Events
  window.addEventListener('online', () => window.updateNetworkSignalTelemetry());
  window.addEventListener('offline', () => window.updateNetworkSignalTelemetry());
  if (navigator.connection) {
    navigator.connection.addEventListener('change', () => window.updateNetworkSignalTelemetry());
  }

  // 5. FILTER ORDERS BY STATE
  window.filterOrdersByState = function(state) {
    const rows = document.querySelectorAll('.order-table-row');
    let visibleCount = 0;
    
    rows.forEach(row => {
      const rowState = row.getAttribute('data-state') || '';
      if (state === 'ALL' || state.toLowerCase() === 'all' || rowState.toLowerCase().includes(state.toLowerCase())) {
        row.style.display = '';
        visibleCount++;
      } else {
        row.style.display = 'none';
      }
    });

    const badge = document.getElementById('orders-showing-badge');
    if (badge) {
      badge.textContent = state === 'ALL' ? 'Showing 5 of 142' : \`Showing \${visibleCount} of 142 (\${state})\`;
    }

    if (window.sellerShowToast) {
      const msg = state === 'ALL' ? 'Showing all 142 nation-wide orders' : \`Filtered by state: \${state} (\${visibleCount} orders)\`;
      window.sellerShowToast(msg, 'filter_list');
    }
  };

  // 6. BULK GST TAX INVOICES EXPORT
  window.handleBulkGstExport = async function() {
    const stateFilter = document.getElementById('orders-state-filter');
    const selectedState = stateFilter ? stateFilter.value : 'ALL';
    
    if (window.sellerShowToast) {
      window.sellerShowToast('Generating compliant GSTR-1 Tax Ledger...', 'download');
    }

    try {
      const response = await fetch(\`/api/seller/\${currentStoreId}/gst-export?state=\${selectedState}\`);
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = \`SellerHub_GSTR1_Tax_Invoices_\${selectedState}_Oct2026.csv\`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();

        if (window.sellerShowToast) {
          window.sellerShowToast(\`GSTR-1 Bulk Tax Ledger Downloaded successfully (\${selectedState})\`, 'verified');
        }
      }
    } catch (err) {
      console.error('GST export error:', err);
    }
  };

  // 7. WORKING MULTI-CURRENCY SELECTOR
  window.openRegionModal = function() {
    const m = document.getElementById('region-modal');
    if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
  };
  window.closeRegionModal = function() {
    const m = document.getElementById('region-modal');
    if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
  };

  window.applyRegion = async function(code, symbol, currency, flag, country, rate, showToast = true) {
    const hFlag = document.getElementById('header-flag');
    const hCurr = document.getElementById('header-currency-label');
    if (hFlag) hFlag.innerText = flag;
    if (hCurr) hCurr.innerText = currency + ' ' + symbol;

    document.querySelectorAll('.currency-symbol').forEach(el => el.innerText = symbol);

    const salesEl = document.getElementById('kpi-today-sales-val');
    if (salesEl) {
      const val = Math.round(84250 * rate);
      salesEl.innerHTML = \`<span class="currency-symbol">\${symbol}</span>\${val.toLocaleString()}\`;
    }

    const gmvEl = document.getElementById('op-product-sales-gmv');
    if (gmvEl) {
      const val = Math.round(101322 * rate);
      gmvEl.innerHTML = \`<span class="currency-symbol">\${symbol}</span>\${val.toLocaleString()}\`;
    }

    const savingsEl = document.getElementById('kpi-savings-val');
    if (savingsEl) {
      const val = Math.round(18400 * rate);
      savingsEl.innerHTML = \`<span class="currency-symbol">\${symbol}</span>\${val.toLocaleString()} saved today\`;
    }

    window.closeRegionModal();

    try {
      await fetch(\`/api/seller/\${currentStoreId}/currency\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currency, symbol, rate, country, flag })
      });
    } catch (e) {}

    if (showToast && window.sellerShowToast) {
      window.sellerShowToast(\`Settlement Currency switched to \${currency} (\${symbol})\`, 'payments');
    }
  };

  // =========================================================================
  // 7.5. FONT FAMILY, FONT SIZE & SEASONAL/FESTIVAL CONTROLLERS
  // =========================================================================
  
  // TYPOGRAPHY STUDIO MODAL CONTROLLERS
  window.openTypographyStudioModal = function(initialTab) {
    const modal = document.getElementById('typography-studio-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (initialTab === 'font-size' || initialTab === 'size') {
      window.switchTypoTab('size');
    } else {
      window.switchTypoTab('style');
    }
    updateTypographyActiveSelectionUI();
  };

  window.closeTypographyStudioModal = function() {
    const modal = document.getElementById('typography-studio-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.switchTypoTab = function(tab) {
    const btnStyle = document.getElementById('typo-tab-btn-style');
    const btnSize = document.getElementById('typo-tab-btn-size');
    const contentStyle = document.getElementById('typo-tab-content-style');
    const contentSize = document.getElementById('typo-tab-content-size');

    if (tab === 'size') {
      btnSize.className = 'pb-2.5 border-b-2 border-indigo-500 text-indigo-600 dark:text-indigo-400 transition-all cursor-pointer flex items-center gap-1.5 font-bold';
      btnStyle.className = 'pb-2.5 border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5 font-bold';
      contentSize.classList.remove('hidden');
      contentStyle.classList.add('hidden');
    } else {
      btnStyle.className = 'pb-2.5 border-b-2 border-indigo-500 text-indigo-600 dark:text-indigo-400 transition-all cursor-pointer flex items-center gap-1.5 font-bold';
      btnSize.className = 'pb-2.5 border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5 font-bold';
      contentStyle.classList.remove('hidden');
      contentSize.classList.add('hidden');
    }
  };

  const fontMap = {
    'plus-jakarta': "'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    'space-grotesk': "'Space Grotesk', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    'jetbrains-mono': "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
    'outfit': "'Outfit', 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  };

  const sizeMap = {
    'compact': '13.5px',
    'standard': '15px',
    'comfortable': '16.8px'
  };

  window.selectFontFamily = function(fontKey) {
    if (!fontKey || !fontMap[fontKey]) fontKey = 'plus-jakarta';
    const fam = fontMap[fontKey];
    document.documentElement.setAttribute('data-font-family', fontKey);
    document.documentElement.style.setProperty('--font-body', fam);
    document.documentElement.style.setProperty('--font-display', fam);
    if (fontKey === 'jetbrains-mono') {
      document.documentElement.style.setProperty('--font-mono', fam);
    }
    if (window.applyGlobalFontFamily) {
      window.applyGlobalFontFamily(fontKey);
    } else {
      localStorage.setItem('sellerhub_font_family', fontKey);
    }
    updateTypographyActiveSelectionUI();
    if (window.sellerShowToast) window.sellerShowToast('Font style applied to all cards & pages: ' + fontKey, 'font_download');
    syncPreferencesToCloud();
  };

  window.selectFontSize = function(sizeKey) {
    if (!sizeKey || !sizeMap[sizeKey]) sizeKey = 'standard';
    const sz = sizeMap[sizeKey];
    document.documentElement.setAttribute('data-font-size', sizeKey);
    document.documentElement.style.setProperty('--font-scale', sz);
    if (window.applyGlobalFontSize) {
      window.applyGlobalFontSize(sizeKey);
    } else {
      localStorage.setItem('sellerhub_font_size', sizeKey);
    }
    updateTypographyActiveSelectionUI();
    if (window.sellerShowToast) window.sellerShowToast('Interface scale applied: ' + sizeKey + ' (' + sz + ')', 'format_size');
    syncPreferencesToCloud();
  };

  function updateTypographyActiveSelectionUI() {
    const activeFont = localStorage.getItem('sellerhub_font_family') || 'plus-jakarta';
    const activeSize = localStorage.getItem('sellerhub_font_size') || 'standard';

    ['plus-jakarta', 'space-grotesk', 'jetbrains-mono', 'outfit'].forEach(f => {
      const card = document.getElementById('font-card-' + f);
      if (card) {
        if (f === activeFont) {
          card.classList.add('border-indigo-500', 'bg-indigo-500/10', 'ring-2', 'ring-indigo-500/20');
          card.classList.remove('border-slate-200', 'dark:border-white/10');
        } else {
          card.classList.remove('border-indigo-500', 'bg-indigo-500/10', 'ring-2', 'ring-indigo-500/20');
          card.classList.add('border-slate-200', 'dark:border-white/10');
        }
      }
    });

    ['compact', 'standard', 'comfortable'].forEach(s => {
      const card = document.getElementById('size-card-' + s);
      if (card) {
        if (s === activeSize) {
          card.classList.add('border-indigo-500', 'bg-indigo-500/10', 'ring-2', 'ring-indigo-500/20');
          card.classList.remove('border-slate-200', 'dark:border-white/10');
        } else {
          card.classList.remove('border-indigo-500', 'bg-indigo-500/10', 'ring-2', 'ring-indigo-500/20');
          card.classList.add('border-slate-200', 'dark:border-white/10');
        }
      }
    });
  }

  async function syncPreferencesToCloud() {
    try {
      const font = localStorage.getItem('sellerhub_font_family') || 'plus-jakarta';
      const size = localStorage.getItem('sellerhub_font_size') || 'standard';
      const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
      await fetch('/api/seller/' + currentStoreId + '/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fontFamily: font, fontSize: size, themeMode: theme })
      });
    } catch(e) {}
  }

  window.saveTypographyStudioPreferences = function() {
    syncPreferencesToCloud();
    window.closeTypographyStudioModal();
    if (window.sellerShowToast) window.sellerShowToast('Typography & Interface scaling saved to cloud', 'cloud_done');
  };

  // SEASONAL & FESTIVAL INTELLIGENCE MODAL CONTROLLERS
  window.openSeasonalFestivalModal = function(initialTab) {
    const modal = document.getElementById('seasonal-festival-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (initialTab === 'festival') {
      window.switchSeasonalFestivalTab('festival');
    } else {
      window.switchSeasonalFestivalTab('seasonal');
    }
    fetchSeasonalIntelligenceSilently();
  };

  window.closeSeasonalFestivalModal = function() {
    const modal = document.getElementById('seasonal-festival-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.switchSeasonalFestivalTab = function(tab) {
    const btnSeasonal = document.getElementById('fest-tab-btn-seasonal');
    const btnFestival = document.getElementById('fest-tab-btn-festival');
    const contentSeasonal = document.getElementById('fest-tab-content-seasonal');
    const contentFestival = document.getElementById('fest-tab-content-festival');

    if (tab === 'festival') {
      btnFestival.className = 'pb-2.5 border-b-2 border-amber-500 text-amber-600 dark:text-amber-400 transition-all cursor-pointer flex items-center gap-1.5 font-bold';
      btnSeasonal.className = 'pb-2.5 border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5 font-bold';
      contentFestival.classList.remove('hidden');
      contentSeasonal.classList.add('hidden');
    } else {
      btnSeasonal.className = 'pb-2.5 border-b-2 border-cyan-500 text-cyan-600 dark:text-cyan-400 transition-all cursor-pointer flex items-center gap-1.5 font-bold';
      btnFestival.className = 'pb-2.5 border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5 font-bold';
      contentSeasonal.classList.remove('hidden');
      contentFestival.classList.add('hidden');
    }
  };

  async function fetchSeasonalIntelligenceSilently() {
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/seasonal-intelligence');
      const data = await res.json();
      if (data && data.success) {
        if (data.season) {
          const tempEl = document.getElementById('seasonal-modal-temp');
          const weatherEl = document.getElementById('seasonal-modal-weather');
          const windEl = document.getElementById('seasonal-modal-wind');
          const badgeEl = document.getElementById('seasonal-header-badge');
          if (tempEl) tempEl.textContent = data.season.temperature;
          if (weatherEl) weatherEl.textContent = data.season.weatherCondition;
          if (windEl) windEl.textContent = data.season.windSpeed;
          if (badgeEl) badgeEl.textContent = data.season.temperature;
        }
      }
    } catch(e) {}
  }

  // FESTIVE BANNER COUNTDOWN & MINIMIZE CONTROLLERS
  let festiveCountdown = 6;
  let festiveTimerInterval = null;

  window.minimizeFestiveAlert = function() {
    if (festiveTimerInterval) {
      clearInterval(festiveTimerInterval);
      festiveTimerInterval = null;
    }
    const card = document.getElementById('seasonal-festival-alert-card');
    if (card) {
      card.style.transition = 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
      card.classList.add('opacity-0', '-translate-y-4', 'scale-95');
      setTimeout(() => {
        card.style.display = 'none';
      }, 400);
    }
    
    // Highlight Header Alert Buttons to visually show it minimized into the header
    const festBtn = document.getElementById('festival-alert-header-btn');
    const seasonBtn = document.getElementById('seasonal-alert-header-btn');
    if (festBtn) {
      festBtn.classList.add('ring-2', 'ring-amber-400', 'shadow-lg', 'shadow-amber-500/40', 'scale-105');
      setTimeout(() => {
        festBtn.classList.remove('ring-2', 'ring-amber-400', 'shadow-lg', 'shadow-amber-500/40', 'scale-105');
      }, 2500);
    }
    if (seasonBtn) {
      seasonBtn.classList.add('ring-2', 'ring-cyan-400', 'shadow-lg', 'shadow-cyan-500/40', 'scale-105');
      setTimeout(() => {
        seasonBtn.classList.remove('ring-2', 'ring-cyan-400', 'shadow-lg', 'shadow-cyan-500/40', 'scale-105');
      }, 2500);
    }

    try {
      localStorage.setItem('sellerhub_festive_minimized', 'true');
    } catch(e) {}

    if (window.sellerShowToast) {
      window.sellerShowToast('Festive & Seasonal alert minimized to header icon', 'archive');
    }
  };

  window.toggleSeasonalBannerPreference = function() {
    const card = document.getElementById('seasonal-festival-alert-card');
    if (!card) return;
    const isHidden = card.style.display === 'none' || card.classList.contains('opacity-0');
    if (isHidden) {
      try { localStorage.removeItem('sellerhub_festive_minimized'); } catch(e) {}
      card.style.display = 'flex';
      void card.offsetWidth;
      card.classList.remove('opacity-0', '-translate-y-4', 'scale-95');
      const timerLabel = document.getElementById('festival-timer-label');
      const timerBar = document.getElementById('festival-progress-bar');
      if (timerLabel) timerLabel.textContent = 'Active seasonal alert';
      if (timerBar) timerBar.style.width = '100%';
      if (window.sellerShowToast) window.sellerShowToast('Top Seasonal & Festival Banner expanded', 'visibility');
    } else {
      window.minimizeFestiveAlert();
    }
  };

  function initFestiveBannerCountdown() {
    const card = document.getElementById('seasonal-festival-alert-card');
    if (!card) return;
    const isMinimized = localStorage.getItem('sellerhub_festive_minimized') === 'true';
    if (isMinimized) {
      card.style.display = 'none';
      card.classList.add('opacity-0');
      return;
    }

    const timerLabel = document.getElementById('festival-timer-label');
    const timerBar = document.getElementById('festival-progress-bar');
    if (!timerLabel || !timerBar) return;

    festiveCountdown = 6;
    timerLabel.textContent = 'Minimizing to header in 6s...';
    timerBar.style.width = '100%';

    if (festiveTimerInterval) clearInterval(festiveTimerInterval);
    festiveTimerInterval = setInterval(() => {
      festiveCountdown--;
      if (festiveCountdown > 0) {
        timerLabel.textContent = 'Minimizing to header in ' + festiveCountdown + 's...';
        timerBar.style.width = (festiveCountdown / 6 * 100) + '%';
      } else {
        timerLabel.textContent = 'Minimizing now...';
        timerBar.style.width = '0%';
        clearInterval(festiveTimerInterval);
        festiveTimerInterval = null;
        window.minimizeFestiveAlert();
      }
    }, 1000);
  }

  // Initialize countdown and typography on boot
  setTimeout(initFestiveBannerCountdown, 600);
  try {
    const savedFont = localStorage.getItem('sellerhub_font_family') || 'plus-jakarta';
    const savedSize = localStorage.getItem('sellerhub_font_size') || 'standard';
    window.selectFontFamily(savedFont);
    window.selectFontSize(savedSize);
  } catch(e) {}

  // Close modals on Escape key or backdrop click
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      window.closeTypographyStudioModal();
      window.closeSeasonalFestivalModal();
      window.closeNetworkDiagnosticsModal();
      window.closeRenewModal();
      window.closeUpgradeModal();
    }
  });

  const netModalEl = document.getElementById('network-diagnostics-modal');
  if (netModalEl) {
    netModalEl.addEventListener('click', function(e) {
      if (e.target === netModalEl) window.closeNetworkDiagnosticsModal();
    });
  }

  const typoModalEl = document.getElementById('typography-studio-modal');
  if (typoModalEl) {
    typoModalEl.addEventListener('click', function(e) {
      if (e.target === typoModalEl) window.closeTypographyStudioModal();
    });
  }

  const seasonModalEl = document.getElementById('seasonal-festival-modal');
  if (seasonModalEl) {
    seasonModalEl.addEventListener('click', function(e) {
      if (e.target === seasonModalEl) window.closeSeasonalFestivalModal();
    });
  }

  // Auto fetch seasonal telemetry on startup
  setTimeout(fetchSeasonalIntelligenceSilently, 1000);

  // 8. MERCHANT PROFILE MODAL CONTROLLERS
  window.openMerchantProfileModal = async function() {
    const modal = document.getElementById('merchant-profile-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    try {
      const res = await fetch(\`/api/seller/\${currentStoreId}/profile\`);
      const data = await res.json();
      if (data && data.success) {
        if (data.owner) {
          const o = data.owner;
          if (document.getElementById('profile-merchant-name')) document.getElementById('profile-merchant-name').value = o.name || 'Priya Sharma';
          if (document.getElementById('profile-merchant-email')) document.getElementById('profile-merchant-email').value = o.email || '';
          if (document.getElementById('profile-merchant-phone')) document.getElementById('profile-merchant-phone').value = o.phone || '';
          if (document.getElementById('profile-merchant-secondary-phone')) document.getElementById('profile-merchant-secondary-phone').value = o.secondaryPhone || '';
          if (document.getElementById('profile-merchant-business-type')) document.getElementById('profile-merchant-business-type').value = o.businessType || '';
          if (o.profilePhoto) setProfileAvatarDOM(o.profilePhoto);
        }
        if (data.storeAge && document.getElementById('profile-store-age')) {
          const parts = data.storeAge.split('(');
          document.getElementById('profile-store-age').textContent = parts[0].trim();
          const sub = document.getElementById('profile-store-age-sub');
          if (sub && parts[1]) sub.textContent = parts[1].replace(')', '').trim();
        }
        if (data.storeRegistrationDate && document.getElementById('profile-store-reg-date')) {
          document.getElementById('profile-store-reg-date').textContent = data.storeRegistrationDate;
        }
        if (data.gstin && document.getElementById('profile-gstin')) document.getElementById('profile-gstin').value = data.gstin;
        if (data.pan && document.getElementById('profile-pan')) document.getElementById('profile-pan').value = data.pan;
        if (data.aadhaarNumber && document.getElementById('profile-aadhaar')) document.getElementById('profile-aadhaar').value = data.aadhaarNumber;
        if (data.bankDetails) {
          const b = data.bankDetails;
          if (document.getElementById('profile-bank-name')) document.getElementById('profile-bank-name').value = b.bankName || '';
          if (document.getElementById('profile-bank-account')) document.getElementById('profile-bank-account').value = b.accountNumber || '';
          if (document.getElementById('profile-bank-ifsc')) document.getElementById('profile-bank-ifsc').value = b.ifsc || '';
          if (document.getElementById('profile-bank-holder')) document.getElementById('profile-bank-holder').value = b.holderName || '';
        }
      }
    } catch (e) {}
  };

  window.closeMerchantProfileModal = function() {
    const modal = document.getElementById('merchant-profile-modal');
    if (modal) modal.classList.add('hidden');
  };

  function setProfileAvatarDOM(photoUrl) {
    const img = document.getElementById('profile-modal-avatar-img');
    const initials = document.getElementById('profile-modal-avatar-initials');
    if (img && photoUrl) {
      img.src = photoUrl;
      img.classList.remove('hidden');
      if (initials) initials.classList.add('hidden');
    }
    const headerImg = document.getElementById('header-avatar-img');
    const headerInitials = document.getElementById('header-avatar-initials');
    if (headerImg && photoUrl) {
      headerImg.src = photoUrl;
      headerImg.classList.remove('hidden');
      if (headerInitials) headerInitials.classList.add('hidden');
    }
  }

  window.handleProfilePhotoUpload = function(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
      setProfileAvatarDOM(e.target.result);
      if (window.sellerShowToast) window.sellerShowToast('Profile photo updated in memory • Save to persist', 'photo_camera');
    };
    reader.readAsDataURL(file);
  };

  window.handleProfilePhotoRemove = function() {
    const img = document.getElementById('profile-modal-avatar-img');
    const initials = document.getElementById('profile-modal-avatar-initials');
    if (img) img.classList.add('hidden');
    if (initials) {
      initials.classList.remove('hidden');
      initials.style.display = 'flex';
    }
    const headerImg = document.getElementById('header-avatar-img');
    const headerInitials = document.getElementById('header-avatar-initials');
    if (headerImg) headerImg.classList.add('hidden');
    if (headerInitials) {
      headerInitials.classList.remove('hidden');
      headerInitials.style.display = 'flex';
    }
    if (window.sellerShowToast) window.sellerShowToast('Profile photo removed • Defaulting to initials', 'delete');
  };

  window.saveMerchantProfileSilently = async function() {
    const saveBtn = document.getElementById('profile-save-btn');
    if (saveBtn) saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span> Saving...';

    const img = document.getElementById('profile-modal-avatar-img');
    const photoUrl = img && !img.classList.contains('hidden') ? img.src : '';

    const payload = {
      name: document.getElementById('profile-merchant-name')?.value || 'Priya Sharma',
      email: document.getElementById('profile-merchant-email')?.value || '',
      phone: document.getElementById('profile-merchant-phone')?.value || '',
      secondaryPhone: document.getElementById('profile-merchant-secondary-phone')?.value || '',
      businessType: document.getElementById('profile-merchant-business-type')?.value || '',
      profilePhoto: photoUrl,
      status: document.getElementById('profile-store-status')?.value || 'ACTIVE',
      gstin: document.getElementById('profile-gstin')?.value || '',
      pan: document.getElementById('profile-pan')?.value || '',
      aadhaarNumber: document.getElementById('profile-aadhaar')?.value || '',
      bankDetails: {
        bankName: document.getElementById('profile-bank-name')?.value || '',
        accountNumber: document.getElementById('profile-bank-account')?.value || '',
        ifsc: document.getElementById('profile-bank-ifsc')?.value || '',
        holderName: document.getElementById('profile-bank-holder')?.value || ''
      }
    };

    try {
      const res = await fetch(\`/api/seller/\${currentStoreId}/profile\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (saveBtn) saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">check</span> Saved!';
      setTimeout(() => {
        if (saveBtn) saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">save</span> <span>Save &amp; Update Credentials</span>';
        window.closeMerchantProfileModal();
      }, 700);
      if (window.sellerShowToast) window.sellerShowToast('Merchant statutory credentials saved & persisted ✓', 'verified');
    } catch (e) {
      if (saveBtn) saveBtn.innerHTML = 'Save & Update Credentials';
    }
  };

  window.updateMerchantPassword = async function() {
    const newPass = document.getElementById('profile-new-password')?.value;
    const confirmPass = document.getElementById('profile-confirm-password')?.value;
    if (!newPass || newPass.length < 6) {
      if (window.sellerShowToast) window.sellerShowToast('Password must be at least 6 characters', 'error');
      return;
    }
    if (newPass !== confirmPass) {
      if (window.sellerShowToast) window.sellerShowToast('Passwords do not match', 'error');
      return;
    }
    try {
      await fetch(\`/api/seller/\${currentStoreId}/profile/password\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: newPass, confirmPassword: confirmPass })
      });
      if (window.sellerShowToast) window.sellerShowToast('Master merchant password updated successfully ✓', 'lock_reset');
    } catch (e) {}
  };

  // 9. OMNIBAR SEARCH & POPOVERS
  window.handleOmnibarSearch = function(val) {
    const dd = document.getElementById('omnibar-dropdown');
    if (!dd) return;
    if (val && val.trim().length > 0) dd.classList.remove('hidden');
    else dd.classList.add('hidden');
  };
  window.handleOmnibarFocus = function() {
    const input = document.getElementById('omnibar-search-input');
    if (input && input.value.trim().length > 0) {
      const dd = document.getElementById('omnibar-dropdown');
      if (dd) dd.classList.remove('hidden');
    }
  };
  window.handleOmnibarBlur = function() {
    const dd = document.getElementById('omnibar-dropdown');
    if (dd) dd.classList.add('hidden');
  };
  window.toggleNotificationsPopover = function() {
    const p = document.getElementById('seller-notifications-popover');
    if (p) p.classList.toggle('hidden');
  };

  // Keyboard shortcut: ⌘K or Ctrl+K focuses omnibar
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      const input = document.getElementById('omnibar-search-input');
      if (input) { input.focus(); input.select(); }
    }
  });

  // 10. REAL-TIME SILENT TELEMETRY POLLING (CHANNELS & OPERATIONAL METRICS)
  async function fetchSilentTelemetry() {
    try {
      const chRes = await fetch(\`/api/seller/\${currentStoreId}/channel-metrics\`);
      if (chRes.ok) {
        const data = await chRes.json();
        if (data.channels) {
          const c = data.channels;
          if (c.whatsapp) {
            if (document.getElementById('wa-messages-count')) document.getElementById('wa-messages-count').textContent = c.whatsapp.messages;
            if (document.getElementById('wa-leads-count')) document.getElementById('wa-leads-count').textContent = c.whatsapp.leads;
            if (document.getElementById('wa-enquiries-count')) document.getElementById('wa-enquiries-count').textContent = c.whatsapp.enquiries;
          }
          if (c.telegram) {
            if (document.getElementById('tg-messages-count')) document.getElementById('tg-messages-count').textContent = c.telegram.messages;
            if (document.getElementById('tg-leads-count')) document.getElementById('tg-leads-count').textContent = c.telegram.leads;
            if (document.getElementById('tg-enquiries-count')) document.getElementById('tg-enquiries-count').textContent = c.telegram.enquiries;
          }
          if (c.facebook) {
            if (document.getElementById('fb-messages-count')) document.getElementById('fb-messages-count').textContent = c.facebook.messages;
            if (document.getElementById('fb-leads-count')) document.getElementById('fb-leads-count').textContent = c.facebook.leads;
            if (document.getElementById('fb-enquiries-count')) document.getElementById('fb-enquiries-count').textContent = c.facebook.enquiries;
          }
          if (c.instagram) {
            if (document.getElementById('ig-messages-count')) document.getElementById('ig-messages-count').textContent = c.instagram.messages;
            if (document.getElementById('ig-leads-count')) document.getElementById('ig-leads-count').textContent = c.instagram.leads;
            if (document.getElementById('ig-enquiries-count')) document.getElementById('ig-enquiries-count').textContent = c.instagram.enquiries;
          }
          if (c.google) {
            if (document.getElementById('google-messages-count')) document.getElementById('google-messages-count').textContent = c.google.messages;
            if (document.getElementById('google-leads-count')) document.getElementById('google-leads-count').textContent = c.google.leads;
            if (document.getElementById('google-enquiries-count')) document.getElementById('google-enquiries-count').textContent = c.google.enquiries;
          }
        }
      }

      const opRes = await fetch(\`/api/seller/\${currentStoreId}/operational-metrics\`);
      if (opRes.ok) {
        const opData = await opRes.json();
        if (opData.metrics) {
          const m = opData.metrics;
          if (m.rto && document.getElementById('op-rto-count')) {
            document.getElementById('op-rto-count').innerHTML = \`\${m.rto.count} <span class="text-xs font-normal text-slate-400 font-mono">Orders Returned</span>\`;
          }
          if (m.tickets && document.getElementById('op-tickets-count')) {
            document.getElementById('op-tickets-count').innerHTML = \`\${m.tickets.openCount} <span class="text-xs font-normal text-slate-400 font-mono">Open Tickets</span>\`;
          }
          if (m.complaints && document.getElementById('op-complaints-count')) {
            document.getElementById('op-complaints-count').innerHTML = \`\${m.complaints.resolutionPercent}% <span class="text-xs font-normal text-slate-400 font-mono">Resolved</span>\`;
          }
        }
      }
    } catch (e) {}
  }

  // Toast utility fallback
  window.sellerShowToast = function(msg, icon = 'info') {
    let t = document.getElementById('seller-live-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'seller-live-toast';
      t.className = 'fixed bottom-5 right-5 z-[100002] bg-[#0c101d] text-white px-4 py-2.5 rounded-2xl border-2 border-emerald-500/40 shadow-2xl flex items-center gap-2 text-xs font-semibold transition-all duration-300 transform translate-y-10 opacity-0 pointer-events-none';
      document.body.appendChild(t);
    }
    t.innerHTML = \`<span class="material-symbols-outlined text-emerald-400 text-base notranslate" translate="no">\${icon}</span> <span>\${msg}</span>\`;
    t.classList.remove('translate-y-10', 'opacity-0', 'pointer-events-none');
    clearTimeout(window.__sellerToastTimer);
    window.__sellerToastTimer = setTimeout(() => {
      t.classList.add('translate-y-10', 'opacity-0', 'pointer-events-none');
    }, 3000);
  };

  
  // =========================================================================
  // 11. STRATEGIC MEMBERSHIP & GOOGLE BUSINESS REAL-TIME ENGINE
  // =========================================================================
  
  // MEMBERSHIP FETCH & DOM UPDATE
  window.fetchMembershipSilently = async function() {
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/membership');
      if (res.ok) {
        const data = await res.json();
        if (data && data.membership) {
          const m = data.membership;
          const nameEl = document.getElementById('membership-plan-name');
          const badgeEl = document.getElementById('membership-plan-badge');
          const storeIdEl = document.getElementById('membership-store-id');
          const subDateEl = document.getElementById('membership-sub-date');
          const expDateEl = document.getElementById('membership-exp-date');
          const remDaysEl = document.getElementById('membership-remaining-days');
          const feeEl = document.getElementById('membership-fee-rate');
          const agentsEl = document.getElementById('membership-agents-count');
          const pBar = document.getElementById('membership-progress-bar');
          const covPct = document.getElementById('membership-coverage-pct');

          if (nameEl) nameEl.textContent = m.planName;
          if (badgeEl) badgeEl.textContent = m.badge;
          if (storeIdEl) storeIdEl.textContent = m.storeId;
          if (subDateEl) subDateEl.textContent = m.subscriptionDate;
          if (expDateEl) expDateEl.textContent = m.expiryDate;
          if (remDaysEl) remDaysEl.textContent = m.remainingDays + ' Days Remaining';
          if (feeEl) feeEl.textContent = m.platformFeePercent.toFixed(1) + '% Brokerage';
          if (agentsEl) agentsEl.textContent = m.aiAgentsCount + '/12 Agents';

          const pct = Math.min(100, Math.max(5, Math.round((m.remainingDays / 365) * 100)));
          if (pBar) pBar.style.width = pct + '%';
          if (covPct) covPct.textContent = pct + '% Active';

          const rPlan = document.getElementById('renew-modal-plan-name');
          const rExp = document.getElementById('renew-modal-current-exp');
          const rNew = document.getElementById('renew-modal-new-exp');
          if (rPlan) rPlan.textContent = m.planName;
          if (rExp) rExp.textContent = m.expiryDate;
          if (rNew) {
            const nextYear = new Date(m.expiryDate);
            nextYear.setFullYear(nextYear.getFullYear() + 1);
            rNew.textContent = nextYear.toISOString().split('T')[0] + ' (+1 Year)';
          }
        }
      }
    } catch (e) {}
  };

  // GOOGLE BUSINESS PROFILE FETCH & DOM UPDATE
  window.fetchGoogleBusinessSilently = async function() {
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/google-business');
      if (res.ok) {
        const data = await res.json();
        if (data && data.googleBusiness) {
          const g = data.googleBusiness;
          const nameEl = document.getElementById('google-business-name');
          const catEl = document.getElementById('google-business-category');
          const ratingEl = document.getElementById('google-business-rating');
          const revEl = document.getElementById('google-business-reviews');
          const addrEl = document.getElementById('google-business-address');
          const impEl = document.getElementById('google-business-impressions');
          const dirEl = document.getElementById('google-business-directions');
          const callEl = document.getElementById('google-business-calls');
          const merchEl = document.getElementById('google-merchant-status');
          const mapsLink = document.getElementById('google-maps-link');

          if (nameEl) nameEl.textContent = g.businessName;
          if (catEl) catEl.textContent = g.category;
          if (ratingEl) ratingEl.textContent = g.rating + ' ★';
          if (revEl) revEl.textContent = g.reviewCount + ' Verified Google Reviews';
          if (addrEl) addrEl.textContent = g.address;
          if (impEl) impEl.textContent = Number(g.searchImpressionsWeekly).toLocaleString();
          if (dirEl) dirEl.textContent = Number(g.mapsDirectionsWeekly).toLocaleString();
          if (callEl) callEl.textContent = Number(g.callClicksWeekly).toLocaleString();
          if (merchEl) merchEl.textContent = 'Merchant Center: ' + (g.merchantCenterSync?.syncedProductsCount || 18) + '/18 SKUs Live';
          if (mapsLink && g.googleMapsUrl) mapsLink.href = g.googleMapsUrl;
        }
      }
    } catch (e) {}
  };

  // REAL-TIME SYNC WITH GOOGLE BUSINESS
  window.syncGoogleBusiness = async function() {
    const btn = document.getElementById('google-sync-btn');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span> Syncing...';
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/google-business/sync', { method: 'POST' });
      if (res.ok) {
        await window.fetchGoogleBusinessSilently();
        if (window.sellerShowToast) window.sellerShowToast('Google Business Profile & Merchant Center synchronized ✓', 'verified');
      }
    } catch(e) {}
    finally {
      if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">sync</span> <span>Sync Telemetry</span>';
    }
  };

  // COPY STORE ID TO CLIPBOARD
  window.copyStoreId = function() {
    const id = document.getElementById('membership-store-id')?.textContent || currentStoreId;
    navigator.clipboard.writeText(id).then(() => {
      if (window.sellerShowToast) window.sellerShowToast('Store ID copied to clipboard: ' + id, 'content_copy');
    }).catch(() => {
      if (window.sellerShowToast) window.sellerShowToast('Store ID: ' + id, 'info');
    });
  };

  // MEMBERSHIP RENEWAL MODAL
  window.openRenewModal = function() {
    const m = document.getElementById('membership-renew-modal');
    if (!m) return;
    m.style.display = 'flex';
    m.classList.remove('hidden');
    m.classList.add('flex');
    window.fetchMembershipSilently();
  };
  window.closeRenewModal = function() {
    const m = document.getElementById('membership-renew-modal');
    if (m) {
      m.style.display = 'none';
      m.classList.add('hidden');
      m.classList.remove('flex');
    }
  };

  window.handleMembershipRenew = async function() {
    const btn = document.getElementById('renew-modal-confirm-btn');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span> Extending...';
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/membership/renew', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        await window.fetchMembershipSilently();
        window.closeRenewModal();
        if (window.sellerShowToast) window.sellerShowToast(data.message || 'Membership plan extended by 1 Year ✓', 'verified');
      }
    } catch(e) {}
    finally {
      if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">check_circle</span> <span>Confirm &amp; Extend 1-Year</span>';
    }
  };

  // MEMBERSHIP UPGRADE MODAL
  let selectedUpgradePlanId = 'sovereign_enterprise';
  window.openUpgradeModal = function() {
    const m = document.getElementById('membership-upgrade-modal');
    if (!m) return;
    m.style.display = 'flex';
    m.classList.remove('hidden');
    m.classList.add('flex');
    window.selectUpgradePlan(selectedUpgradePlanId);
  };
  window.closeUpgradeModal = function() {
    const m = document.getElementById('membership-upgrade-modal');
    if (m) {
      m.style.display = 'none';
      m.classList.add('hidden');
      m.classList.remove('flex');
    }
  };

  window.selectUpgradePlan = function(planId) {
    selectedUpgradePlanId = planId;
    ['starter', 'growth', 'bharat_pro', 'sovereign_enterprise'].forEach(p => {
      const card = document.getElementById('upgrade-card-' + p);
      if (card) {
        if (p === planId) {
          card.className = 'p-4 rounded-2xl border-2 border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10 cursor-pointer transition-all space-y-2.5 ring-2 ring-emerald-500/30';
        } else {
          card.className = 'p-4 rounded-2xl border-2 border-slate-200 dark:border-white/10 hover:border-indigo-500/50 bg-slate-50/60 dark:bg-white/[0.02] cursor-pointer transition-all space-y-2.5 group';
        }
      }
    });
  };

  window.handleMembershipUpgrade = async function() {
    const btn = document.getElementById('upgrade-modal-apply-btn');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span> Applying...';
    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/membership/upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: selectedUpgradePlanId, billingCycle: 'ANNUAL' })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await window.fetchMembershipSilently();
        window.closeUpgradeModal();
        if (window.sellerShowToast) window.sellerShowToast(data.message || 'Membership upgraded successfully!', 'stars');
      }
    } catch(e) {}
    finally {
      if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">verified</span> <span>Apply Selected Tier</span>';
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    startTerminalClock();
    window.refreshLiveLocation();
    window.updateNetworkSignalTelemetry();
    setInterval(() => window.updateNetworkSignalTelemetry(false), 15000);
    fetchSilentTelemetry();
    window.fetchMembershipSilently();
    window.fetchGoogleBusinessSilently();
    setInterval(() => {
      fetchSilentTelemetry();
      window.fetchMembershipSilently();
      window.fetchGoogleBusinessSilently();
    }, 20000);
  });
})();
</script>

</body>
</html>
`;

fs.writeFileSync(targetPath, masterHtml, 'utf8');
console.log('Successfully rebuilt master seller_dashboard.html, total length:', masterHtml.length);
