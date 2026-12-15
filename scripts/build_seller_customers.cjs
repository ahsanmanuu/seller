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

console.log('Generating stitch-designs/seller_customers.html...');

const sidebarHtml = getSidebarHtml('customers');

const html = `<!DOCTYPE html>
<html class="dark" lang="en">
<head>
  <meta charset="utf-8"/>
  <meta content="width=device-width, initial-scale=1.0" name="viewport"/>
  <title>Customer Intelligence &amp; Retention CRM - SellerHub</title>
  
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

    @keyframes cyan-pulse {
      0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(6, 182, 212, 0.7); }
      70% { transform: scale(1); box-shadow: 0 0 0 10px rgba(6, 182, 212, 0); }
      100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(6, 182, 212, 0); }
    }
    .cyan-beacon {
      animation: cyan-pulse 2s infinite;
    }

    /* Universal Form Control & Dropdown Fix */
    input, select, textarea, button, optgroup, option {
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
    }
    select:focus, select:focus-visible,
    input:focus, input:focus-visible,
    button:focus, button:focus-visible {
      outline: none !important;
      -webkit-tap-highlight-color: transparent;
    }
    select:focus-visible, input:focus-visible, button:focus-visible {
      box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.25) !important;
    }

    /* High contrast select and dropdown overrides */
    select option {
      background-color: #ffffff !important;
      color: #0f172a !important;
      padding: 8px 12px;
    }
    html.light select, html.light select option {
      background-color: #ffffff !important;
      color: #0f172a !important;
    }
    html.dark select, html.dark select option,
    .dark select, .dark select option {
      background-color: #0f172a !important;
      color: #f8fafc !important;
    }

    /* Universal Focus Ring: Neutralize Chrome Electric Blue, Enforce Emerald Theme */
    *, *:focus, *:focus-visible,
    select, select:focus, select:focus-visible,
    input, input:focus, input:focus-visible,
    button, button:focus, button:focus-visible {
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

    /* Print styles */
    @media print {
      aside, header, footer, #customer-filter-toolbar, .no-print {
        display: none !important;
      }
      main {
        padding: 0 !important;
        margin: 0 !important;
      }
      #printable-customer-area {
        overflow: visible !important;
      }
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
              <span>Customer Intelligence &amp; Retention CRM</span>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/20">ArtisanCrafts D2C</span>
            </h1>
          </div>
          <div class="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span class="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 radar-beacon"></span>
              <span>Live Telemetry Synced with Storefront &amp; WhatsApp Bot</span>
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
        <div class="flex items-center gap-2.5 shrink-0">
          <button id="btn-manual-sync" onclick="window.fetchCustomersSilently(true)" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 transition-all flex items-center gap-1.5 text-xs font-semibold cursor-pointer shadow-xs">
            <span class="material-symbols-outlined text-base notranslate" translate="no">refresh</span>
            <span class="hidden sm:inline">Refresh Data</span>
          </button>

          <!-- Export Dropdown Button -->
          <div class="relative">
            <button id="btn-open-export" onclick="window.toggleExportMenu()" class="px-3.5 py-2 rounded-xl bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 transition-all flex items-center gap-2 text-xs font-semibold cursor-pointer shadow-xs">
              <span class="material-symbols-outlined text-base text-emerald-500 notranslate" translate="no">file_download</span>
              <span>Export CRM</span>
              <span class="material-symbols-outlined text-sm notranslate" translate="no">arrow_drop_down</span>
            </button>
            <div id="export-dropdown-menu" class="hidden absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#151c2d] border border-slate-200 dark:border-white/10 shadow-xl p-2 space-y-1 z-30">
              <button onclick="window.exportCustomers('csv')" class="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center gap-2.5 transition-colors">
                <span class="material-symbols-outlined text-base text-emerald-500 notranslate" translate="no">csv</span>
                <div>
                  <div class="font-bold">Export CSV File</div>
                  <div class="text-[10px] text-slate-400">Full 22 customers telemetry</div>
                </div>
              </button>
              <button onclick="window.exportCustomers('excel')" class="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center gap-2.5 transition-colors">
                <span class="material-symbols-outlined text-base text-blue-500 notranslate" translate="no">table_view</span>
                <div>
                  <div class="font-bold">Export Excel Workbook</div>
                  <div class="text-[10px] text-slate-400">Formatted CRM data (.xlsx)</div>
                </div>
              </button>
              <button onclick="window.printCustomerReport()" class="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center gap-2.5 transition-colors">
                <span class="material-symbols-outlined text-base text-purple-500 notranslate" translate="no">print</span>
                <div>
                  <div class="font-bold">Printable PDF Digest</div>
                  <div class="text-[10px] text-slate-400">Executive executive report</div>
                </div>
              </button>
            </div>
          </div>

          <!-- Share Button -->
          <button onclick="window.openShareModal()" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-all flex items-center gap-2 text-xs shadow-md shadow-emerald-600/20 cursor-pointer">
            <span class="material-symbols-outlined text-base notranslate" translate="no">share</span>
            <span>Share Digest</span>
          </button>
        </div>
      </div>

      <!-- 8 HIGH-VELOCITY KPI / STAT CARDS GRID -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        <!-- Card 1: Total Registered Customers & Active Buyers -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-emerald-500/40 transition-all">
          <div class="flex items-start justify-between">
            <div class="space-y-1">
              <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Customers</span>
              <div class="flex items-baseline gap-2">
                <span id="kpi-total-customers" class="text-2xl font-extrabold text-slate-900 dark:text-white font-display">22</span>
                <span class="text-xs text-emerald-500 font-semibold flex items-center">
                  <span class="material-symbols-outlined text-xs notranslate" translate="no">trending_up</span>
                  <span>+18.4%</span>
                </span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">
                <span id="kpi-active-buyers" class="font-bold text-slate-800 dark:text-slate-200">20</span> Active Buyers (91%)
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 border border-emerald-500/20">
              <span class="material-symbols-outlined text-xl notranslate" translate="no">group</span>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>Avg CLV: <strong id="kpi-avg-clv" class="text-emerald-500 font-bold">₹13,440</strong></span>
            <span class="text-xs text-slate-400">Fleet Store</span>
          </div>
        </div>

        <!-- Card 2: Repeat Purchase & 30-Day Retention -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-blue-500/40 transition-all">
          <div class="flex items-start justify-between">
            <div class="space-y-1">
              <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Repeat Purchase Rate</span>
              <div class="flex items-baseline gap-2">
                <span id="kpi-repeat-rate" class="text-2xl font-extrabold text-blue-500 dark:text-blue-400 font-display">70.0%</span>
                <span class="text-[11px] font-mono text-blue-500 bg-blue-500/10 px-1.5 py-0.2 rounded border border-blue-500/20">High</span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">
                30-Day Retention: <strong id="kpi-retention-rate" class="text-slate-800 dark:text-slate-200 font-bold">68.4%</strong>
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0 border border-blue-500/20">
              <span class="material-symbols-outlined text-xl notranslate" translate="no">repeat</span>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>Avg Repurchase: <strong>28 Days</strong></span>
            <span class="text-blue-500 font-bold">14 Champions</span>
          </div>
        </div>

        <!-- Card 3: Live Shoppers & Active Cart Adds -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-cyan-500/40 transition-all">
          <div class="flex items-start justify-between">
            <div class="space-y-1">
              <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Live Shoppers Online</span>
              <div class="flex items-baseline gap-2">
                <span id="kpi-live-count" class="text-2xl font-extrabold text-cyan-500 dark:text-cyan-400 font-display">3</span>
                <span class="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-500 bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/20">
                  <span class="w-2 h-2 rounded-full bg-cyan-500 cyan-beacon"></span>
                  <span>ONLINE</span>
                </span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">
                <span id="kpi-cart-adds" class="font-bold text-slate-800 dark:text-slate-200">2</span> Customers actively have items in cart
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center shrink-0 border border-cyan-500/20">
              <span class="material-symbols-outlined text-xl notranslate" translate="no">radar</span>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span class="truncate">Viewing: Diya &amp; Dhokra Art</span>
            <span class="text-cyan-500 font-bold">5G / Web</span>
          </div>
        </div>

        <!-- Card 4: Abandoned Checkouts & Recoverable GMV -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-amber-500/40 transition-all">
          <div class="flex items-start justify-between">
            <div class="space-y-1">
              <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Abandoned Carts</span>
              <div class="flex items-baseline gap-2">
                <span id="kpi-abandoned-revenue" class="text-2xl font-extrabold text-amber-500 dark:text-amber-400 font-display">₹11,299</span>
                <span id="kpi-abandoned-count" class="text-xs font-mono font-bold text-amber-500 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20">3 Carts</span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">
                Recoverable festive cart revenue
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0 border border-amber-500/20">
              <span class="material-symbols-outlined text-xl notranslate" translate="no">shopping_cart_checkout</span>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px]">
            <button onclick="window.triggerAllAbandonedCartRecovery()" class="text-amber-500 hover:text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1 transition-colors cursor-pointer">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">send</span>
              <span>1-Click WhatsApp Recovery</span>
            </button>
            <span class="text-slate-400 font-mono text-[10px]">5% Promo Code</span>
          </div>
        </div>

        <!-- Card 5: Incomplete Address Warnings (Order Delivery Risk) -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-orange-500/40 transition-all">
          <div class="flex items-start justify-between">
            <div class="space-y-1">
              <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Incomplete Addresses</span>
              <div class="flex items-baseline gap-2">
                <span id="kpi-incomplete-addresses" class="text-2xl font-extrabold text-orange-500 dark:text-orange-400 font-display">7</span>
                <span class="text-[10px] font-mono text-orange-500 bg-orange-500/10 px-1.5 py-0.2 rounded border border-orange-500/20">Action Needed</span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">
                Missing flat / landmark / PIN mismatch
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center shrink-0 border border-orange-500/20">
              <span class="material-symbols-outlined text-xl notranslate" translate="no">wrong_location</span>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px]">
            <button onclick="window.triggerBatchAddressVerification()" class="text-orange-500 hover:text-orange-600 dark:text-orange-400 font-bold flex items-center gap-1 transition-colors cursor-pointer">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">smart_toy</span>
              <span>Send Address Bot</span>
            </button>
            <span class="text-slate-400 text-[10px]">Automated Bot</span>
          </div>
        </div>

        <!-- Card 6: Suspicious / Fraud Risk (RTO Defense) -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-rose-500/40 transition-all">
          <div class="flex items-start justify-between">
            <div class="space-y-1">
              <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Suspicious / High RTO Risk</span>
              <div class="flex items-baseline gap-2">
                <span id="kpi-suspicious-count" class="text-2xl font-extrabold text-rose-500 dark:text-rose-400 font-display">3</span>
                <span class="text-[10px] font-mono text-rose-500 bg-rose-500/10 px-1.5 py-0.2 rounded border border-rose-500/20">Fraud Alert</span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">
                Burner VoIPs, COD cancel loops
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0 border border-rose-500/20">
              <span class="material-symbols-outlined text-xl notranslate" translate="no">gshield</span>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px]">
            <button onclick="window.filterBySuspicious()" class="text-rose-500 hover:text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1 transition-colors cursor-pointer">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">block</span>
              <span>Block COD Access</span>
            </button>
            <span class="text-slate-400 font-mono text-[10px]">Prepaid Only</span>
          </div>
        </div>

        <!-- Card 7: Total Shopper Clicks & Engagement -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-purple-500/40 transition-all">
          <div class="flex items-start justify-between">
            <div class="space-y-1">
              <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Shopper Click Velocity</span>
              <div class="flex items-baseline gap-2">
                <span id="kpi-total-clicks" class="text-2xl font-extrabold text-purple-500 dark:text-purple-400 font-display">3,420</span>
                <span class="text-[10px] font-mono text-purple-500 bg-purple-500/10 px-1.5 py-0.2 rounded border border-purple-500/20">Clicks Today</span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">
                Avg Session Dwell: <strong class="text-slate-800 dark:text-slate-200">8.4 mins</strong>
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0 border border-purple-500/20">
              <span class="material-symbols-outlined text-xl notranslate" translate="no">ads_click</span>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>Peak: <strong>18:00 - 22:00</strong></span>
            <span class="text-purple-400 font-bold">Diwali Surge</span>
          </div>
        </div>

        <!-- Card 8: VIP Champions & Loyalty Tiers -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group hover:border-yellow-500/40 transition-all">
          <div class="flex items-start justify-between">
            <div class="space-y-1">
              <span class="text-xs font-medium text-slate-500 dark:text-slate-400">VIP Loyalty Tiers</span>
              <div class="flex items-baseline gap-2">
                <span class="text-2xl font-extrabold text-yellow-500 dark:text-yellow-400 font-display">5 Whales</span>
                <span class="text-[10px] font-mono text-yellow-500 bg-yellow-500/10 px-1.5 py-0.2 rounded border border-yellow-500/20">Platinum</span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">
                Sunita, Rajesh &amp; Dr. Arvind
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-yellow-500/10 text-yellow-500 flex items-center justify-center shrink-0 border border-yellow-500/20">
              <span class="material-symbols-outlined text-xl notranslate" translate="no">workspace_premium</span>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>Top Whale Spend: <strong>₹48,600</strong></span>
            <span class="text-yellow-500 font-bold">16 Orders</span>
          </div>
        </div>

      </div>

      <!-- VISUAL ANALYTICS & COHORT CHARTS -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">

        <!-- Spline Chart: Acquisition vs Retention Curves (2 Cols) -->
        <div class="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Customer Acquisition &amp; Retention Cohort Curve</h3>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/20">Smooth Spline</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400">Tracking repeat buyer lifecycle and customer acquisition velocity</p>
            </div>

            <!-- Horizon Filter Buttons -->
            <div class="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
              <button onclick="window.setChartHorizon('7d', this)" class="chart-horizon-btn px-2.5 py-1 rounded-lg font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all">7D</button>
              <button onclick="window.setChartHorizon('14d', this)" class="chart-horizon-btn px-2.5 py-1 rounded-lg font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all">14D</button>
              <button onclick="window.setChartHorizon('30d', this)" class="chart-horizon-btn px-2.5 py-1 rounded-lg font-bold bg-emerald-500 text-white shadow-xs transition-all">30D</button>
              <button onclick="window.setChartHorizon('90d', this)" class="chart-horizon-btn px-2.5 py-1 rounded-lg font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all">90D</button>
              <button onclick="window.setChartHorizon('1y', this)" class="chart-horizon-btn px-2.5 py-1 rounded-lg font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all">1Y</button>
            </div>
          </div>

          <!-- Chart Area with Smooth SVG Spline -->
          <div class="relative w-full h-64 bg-slate-50/50 dark:bg-black/20 rounded-xl p-3 border border-slate-100 dark:border-white/5 flex flex-col justify-between">
            
            <!-- SVG Spline Graph -->
            <div class="relative w-full h-48">
              <svg id="customer-spline-svg" class="w-full h-full overflow-visible" viewBox="0 0 700 180" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="splineGradientEmerald" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#10b981" stop-opacity="0.35"/>
                    <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
                  </linearGradient>
                  <linearGradient id="splineGradientBlue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.3"/>
                    <stop offset="100%" stop-color="#3b82f6" stop-opacity="0.0"/>
                  </linearGradient>
                </defs>

                <!-- Grid lines -->
                <line x1="0" y1="40" x2="700" y2="40" stroke="currentColor" class="text-slate-200 dark:text-white/5" stroke-dasharray="4,4"/>
                <line x1="0" y1="90" x2="700" y2="90" stroke="currentColor" class="text-slate-200 dark:text-white/5" stroke-dasharray="4,4"/>
                <line x1="0" y1="140" x2="700" y2="140" stroke="currentColor" class="text-slate-200 dark:text-white/5" stroke-dasharray="4,4"/>

                <!-- Area Paths -->
                <path id="svg-area-repeat" d="M 0,160 Q 150,110 300,120 T 500,80 T 700,50 L 700,180 L 0,180 Z" fill="url(#splineGradientBlue)"/>
                <path id="svg-area-new" d="M 0,140 Q 150,90 300,70 T 500,50 T 700,20 L 700,180 L 0,180 Z" fill="url(#splineGradientEmerald)"/>

                <!-- Spline Curves -->
                <path id="svg-curve-repeat" d="M 0,160 Q 150,110 300,120 T 500,80 T 700,50" fill="none" stroke="#3b82f6" stroke-width="2.5" stroke-linecap="round"/>
                <path id="svg-curve-new" d="M 0,140 Q 150,90 300,70 T 500,50 T 700,20" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round"/>
              </svg>
            </div>

            <!-- X-Axis Labels (Equally spaced, no overlapping) -->
            <div id="chart-x-labels" class="flex justify-between items-center text-[10px] font-mono text-slate-400 pt-2 border-t border-slate-200 dark:border-white/5">
              <span>Oct 01</span>
              <span>Oct 07</span>
              <span>Oct 14</span>
              <span>Oct 21</span>
              <span>Oct 28</span>
              <span>Oct 31</span>
            </div>

            <!-- Legend -->
            <div class="flex items-center justify-center gap-6 pt-2 text-xs font-medium">
              <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full bg-emerald-500"></span>
                <span class="text-slate-700 dark:text-slate-300">New Shoppers Acquired</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full bg-blue-500"></span>
                <span class="text-slate-700 dark:text-slate-300">Repeat Retention Orders</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Col: Pan-India Regional Distribution (1 Col) -->
        <div class="p-5 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Pan-India Geographic Distribution</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">Customer base mapped across zones</p>
            </div>
            <span class="material-symbols-outlined text-lg text-emerald-500 notranslate" translate="no">travel_explore</span>
          </div>

          <div class="space-y-3 pt-1">
            
            <!-- North Zone -->
            <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5 space-y-1.5">
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span>North Zone (Delhi NCR, Jaipur, Lucknow)</span>
                </span>
                <span class="font-mono text-emerald-500 font-bold">7 Buyers (32%)</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div class="h-full bg-emerald-500 rounded-full" style="width: 32%"></div>
              </div>
            </div>

            <!-- South Zone -->
            <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5 space-y-1.5">
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-blue-500"></span>
                  <span>South Zone (Bangalore, Chennai, Kochi)</span>
                </span>
                <span class="font-mono text-blue-500 font-bold">6 Buyers (27%)</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div class="h-full bg-blue-500 rounded-full" style="width: 27%"></div>
              </div>
            </div>

            <!-- West Zone -->
            <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5 space-y-1.5">
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-amber-500"></span>
                  <span>West Zone (Mumbai, Pune, Ahmedabad)</span>
                </span>
                <span class="font-mono text-amber-500 font-bold">5 Buyers (23%)</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div class="h-full bg-amber-500 rounded-full" style="width: 23%"></div>
              </div>
            </div>

            <!-- East & Central Zone -->
            <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5 space-y-1.5">
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-purple-500"></span>
                  <span>East, Central &amp; NE (Kolkata, Bhopal, Guwahati)</span>
                </span>
                <span class="font-mono text-purple-500 font-bold">4 Buyers (18%)</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div class="h-full bg-purple-500 rounded-full" style="width: 18%"></div>
              </div>
            </div>

          </div>
        </div>

      </div>

      <!-- LIVE SHOPPERS TICKER & CART ADDITIONS REAL-TIME STREAM -->
      <div class="p-5 rounded-2xl bg-gradient-to-r from-cyan-500/5 via-blue-500/5 to-emerald-500/5 border border-cyan-500/20 shadow-sm space-y-3">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <span class="w-3 h-3 rounded-full bg-cyan-500 cyan-beacon"></span>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white font-display">Live Storefront Telemetry: Customers Currently Active (Right Now)</h3>
          </div>
          <span class="text-xs font-mono text-cyan-500 bg-cyan-500/10 px-2.5 py-0.5 rounded-full border border-cyan-500/20 font-bold">3 Shoppers Online</span>
        </div>

        <div id="live-customers-ticker" class="grid grid-cols-1 md:grid-cols-3 gap-3">
          
          <!-- Live Shopper 1 -->
          <div class="p-3 rounded-xl bg-white dark:bg-[#121829] border border-cyan-500/30 flex items-start gap-3 shadow-sm">
            <div class="relative shrink-0">
              <div class="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center font-bold text-emerald-500 text-sm">AS</div>
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 absolute bottom-0 right-0 border-2 border-white dark:border-[#121829]"></span>
            </div>
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-slate-900 dark:text-white truncate">Ananya Sen</span>
                <span class="text-[10px] font-mono text-emerald-500 font-bold">Mobile 5G</span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Viewing: <strong class="text-slate-800 dark:text-slate-200">Handcrafted Brass Peacock Diya</strong>
              </div>
              <div class="flex items-center justify-between text-[10px] font-mono text-cyan-500">
                <span>2 in Cart (₹4,398)</span>
                <span>Bangalore • Dwell 12m</span>
              </div>
            </div>
          </div>

          <!-- Live Shopper 2 -->
          <div class="p-3 rounded-xl bg-white dark:bg-[#121829] border border-cyan-500/30 flex items-start gap-3 shadow-sm">
            <div class="relative shrink-0">
              <div class="w-10 h-10 rounded-full bg-blue-500/20 border border-blue-500/40 flex items-center justify-center font-bold text-blue-500 text-sm">VR</div>
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 absolute bottom-0 right-0 border-2 border-white dark:border-[#121829]"></span>
            </div>
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-slate-900 dark:text-white truncate">Vikramaditya Rao</span>
                <span class="text-[10px] font-mono text-blue-500 font-bold">Desktop Chrome</span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Viewing: <strong class="text-slate-800 dark:text-slate-200">Dhokra Tribal Bell Metal Horse</strong>
              </div>
              <div class="flex items-center justify-between text-[10px] font-mono text-cyan-500">
                <span>1 in Cart (₹3,200)</span>
                <span>Hyderabad • Dwell 18m</span>
              </div>
            </div>
          </div>

          <!-- Live Shopper 3 -->
          <div class="p-3 rounded-xl bg-white dark:bg-[#121829] border border-cyan-500/30 flex items-start gap-3 shadow-sm">
            <div class="relative shrink-0">
              <div class="w-10 h-10 rounded-full bg-purple-500/20 border border-purple-500/40 flex items-center justify-center font-bold text-purple-500 text-sm">SK</div>
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 absolute bottom-0 right-0 border-2 border-white dark:border-[#121829]"></span>
            </div>
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-slate-900 dark:text-white truncate">Sneha Kulkarni</span>
                <span class="text-[10px] font-mono text-purple-500 font-bold">iOS Safari</span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Viewing: <strong class="text-slate-800 dark:text-slate-200">Handmade Copper Kalash Urn</strong>
              </div>
              <div class="flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span>Browsing Catalog</span>
                <span>Pune • Dwell 6m</span>
              </div>
            </div>
          </div>

        </div>
      </div>

      <!-- CRITICAL ATTENTION BANNERS (ABANDONED CARTS, ADDRESS ISSUES & FRAUD) -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">

        <!-- Banner 1: Incomplete Address Alerts -->
        <div class="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 flex items-start gap-3.5">
          <div class="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0 border border-amber-500/20 mt-0.5">
            <span class="material-symbols-outlined text-lg notranslate" translate="no">wrong_location</span>
          </div>
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex items-center justify-between">
              <h4 class="text-xs font-bold text-slate-900 dark:text-white">7 Incomplete Shipping Addresses Flagged</h4>
              <span class="text-[10px] font-mono text-amber-500 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20 font-bold">RTO Risk</span>
            </div>
            <p class="text-[11px] text-slate-600 dark:text-slate-400">
              Customers like Priya Nambiar, Suresh Patel &amp; Sunita Devi have missing flat or house numbers that will cause courier NDR failures.
            </p>
            <div class="pt-1.5 flex items-center gap-2">
              <button onclick="window.triggerBatchAddressVerification()" class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-xs">
                <span class="material-symbols-outlined text-xs notranslate" translate="no">mark_chat_unread</span>
                <span>Dispatch AI WhatsApp Address Bot</span>
              </button>
              <button onclick="window.filterByIncompleteAddress()" class="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-white/5 hover:bg-slate-300 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 text-[11px] font-medium transition-all cursor-pointer">
                View 7 Flagged
              </button>
            </div>
          </div>
        </div>

        <!-- Banner 2: Suspicious & High Risk Fraud Defense -->
        <div class="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/20 flex items-start gap-3.5">
          <div class="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0 border border-rose-500/20 mt-0.5">
            <span class="material-symbols-outlined text-lg notranslate" translate="no">shield_with_heart</span>
          </div>
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex items-center justify-between">
              <h4 class="text-xs font-bold text-slate-900 dark:text-white">AI Fraud &amp; RTO Defense: 3 High Risk Shoppers</h4>
              <span class="text-[10px] font-mono text-rose-500 bg-rose-500/10 px-1.5 py-0.2 rounded border border-rose-500/20 font-bold">Fraud Score &gt; 70</span>
            </div>
            <p class="text-[11px] text-slate-600 dark:text-slate-400">
              Detected burner VoIP numbers, multiple OTP bypass attempts and repeat COD delivery refusals. Protect your merchant logistics margin.
            </p>
            <div class="pt-1.5 flex items-center gap-2">
              <button onclick="window.blockAllSuspiciousCod()" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-xs">
                <span class="material-symbols-outlined text-xs notranslate" translate="no">block</span>
                <span>Enforce Prepaid Only (Block COD)</span>
              </button>
              <button onclick="window.filterBySuspicious()" class="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-white/5 hover:bg-slate-300 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 text-[11px] font-medium transition-all cursor-pointer">
                Inspect 3 Accounts
              </button>
            </div>
          </div>
        </div>

      </div>

      <!-- CUSTOMER DIRECTORY TOOLBAR & FILTERS -->
      <div id="customer-filter-toolbar" class="p-4 rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
        
        <!-- Search Omnibar and Filter Controls -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          
          <!-- Search Input (4 Cols) -->
          <div class="md:col-span-4 relative">
            <span class="material-symbols-outlined text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 text-lg pointer-events-none notranslate" translate="no">search</span>
            <input type="text" id="customer-search-input" onkeyup="window.handleSearchInput(this.value)" placeholder="Search by name, phone, email, code, or city..." class="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white placeholder-slate-400 text-xs font-sans focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-xs"/>
          </div>

          <!-- Region Dropdown (2 Cols) -->
          <div class="md:col-span-2 relative">
            <select id="filter-region-select" onchange="window.handleRegionFilter(this.value)" class="w-full appearance-none py-2 pl-3 pr-8 rounded-xl bg-white dark:bg-[#121722] hover:bg-slate-50 dark:hover:bg-[#182030] border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-100 text-xs font-sans font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer shadow-xs truncate">
              <option value="ALL">All Regions</option>
              <option value="NORTH">North Zone</option>
              <option value="SOUTH">South Zone</option>
              <option value="WEST">West Zone</option>
              <option value="EAST">East Zone</option>
              <option value="CENTRAL">Central / NE</option>
            </select>
            <span class="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400 pointer-events-none notranslate" translate="no">expand_more</span>
          </div>

          <!-- Loyalty Tier Filter (2 Cols) -->
          <div class="md:col-span-2 relative">
            <select id="filter-tier-select" onchange="window.handleTierFilter(this.value)" class="w-full appearance-none py-2 pl-3 pr-8 rounded-xl bg-white dark:bg-[#121722] hover:bg-slate-50 dark:hover:bg-[#182030] border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-100 text-xs font-sans font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer shadow-xs truncate">
              <option value="ALL">All Tiers</option>
              <option value="PLATINUM_ROYAL">Platinum Royal</option>
              <option value="GOLD">Gold Tier</option>
              <option value="SILVER">Silver Tier</option>
              <option value="BRONZE">Bronze Tier</option>
            </select>
            <span class="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400 pointer-events-none notranslate" translate="no">expand_more</span>
          </div>

          <!-- Custom Sort Component (4 Cols) - Zero Outline, Zero Collision -->
          <div class="md:col-span-4 relative text-left" id="customer-sort-dropdown-container">
            <button type="button" 
                    id="customer-sort-trigger-btn"
                    onclick="window.toggleCustomerSortDropdown(event)"
                    aria-haspopup="true"
                    aria-expanded="false"
                    class="w-full group relative inline-flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#121722] hover:bg-slate-50 dark:hover:bg-[#182030] border border-slate-300 dark:border-white/15 hover:border-slate-400 dark:hover:border-white/25 text-slate-800 dark:text-slate-100 text-xs font-semibold shadow-xs transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer select-none">
              <span class="inline-flex items-center gap-1.5 min-w-0 truncate">
                <span class="material-symbols-outlined text-[15px] text-slate-400 group-hover:text-emerald-500 transition-colors shrink-0 notranslate" translate="no">sort</span>
                <span class="text-slate-500 dark:text-slate-400 font-medium shrink-0">Sort:</span>
                <span id="customer-sort-active-label" class="font-bold text-slate-800 dark:text-slate-100 truncate">Total Spent: High to Low</span>
              </span>
              <span id="customer-sort-chevron-icon" class="material-symbols-outlined text-sm text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-transform duration-200 shrink-0 notranslate" translate="no">expand_more</span>
            </button>

            <!-- Scrollable High-Contrast Popup Window -->
            <div id="customer-sort-menu" 
                 class="hidden absolute right-0 mt-1.5 w-64 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/15 shadow-xl dark:shadow-2xl z-50 overflow-hidden transform opacity-0 scale-95 transition-all duration-150 origin-top-right">
              <div class="p-1 max-h-60 overflow-y-auto custom-scroll" role="menu">
                <button type="button" onclick="window.selectCustomerSortOption('spent_desc', 'Total Spent: High to Low')" class="customer-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 font-bold" data-value="spent_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">payments</span>
                    <span class="option-label">Total Spent: High to Low</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCustomerSortOption('orders_desc', 'Order Count: Most Orders')" class="customer-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="orders_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">shopping_bag</span>
                    <span class="option-label">Order Count: Most Orders</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCustomerSortOption('recency_desc', 'Recency: Active Recently')" class="customer-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="recency_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">schedule</span>
                    <span class="option-label">Recency: Active Recently</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCustomerSortOption('risk_desc', 'Fraud Risk: Highest Risk First')" class="customer-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="risk_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">security</span>
                    <span class="option-label">Fraud Risk: Highest Risk First</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCustomerSortOption('clicks_desc', 'Click Engagement: Most Active')" class="customer-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="clicks_desc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">ads_click</span>
                    <span class="option-label">Click Engagement: Most Active</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
                <button type="button" onclick="window.selectCustomerSortOption('name_asc', 'Customer: A to Z')" class="customer-sort-option-btn w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-value="name_asc">
                  <span class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">sort_by_alpha</span>
                    <span class="option-label">Customer: A to Z</span>
                  </span>
                  <span class="sort-check-icon material-symbols-outlined text-sm text-emerald-500 notranslate" style="display: none;" translate="no">check</span>
                </button>
              </div>
            </div>

            <!-- Underlying select element kept for full programmatic compatibility -->
            <select id="customer-sort-select" onchange="window.handleSortChange(this.value)" class="hidden" style="display: none !important; visibility: hidden !important; width: 0 !important; height: 0 !important; opacity: 0 !important; pointer-events: none !important;" aria-hidden="true" tabindex="-1">
              <option value="spent_desc">Total Spent: High to Low</option>
              <option value="orders_desc">Order Count: Most Orders</option>
              <option value="recency_desc">Recency: Active Recently</option>
              <option value="risk_desc">Fraud Risk: Highest Risk First</option>
              <option value="clicks_desc">Click Engagement: Most Active</option>
              <option value="name_asc">Customer: A to Z</option>
            </select>
          </div>

        </div>

        <!-- Filter Tab Pills -->
        <div class="flex items-center gap-2 overflow-x-auto custom-scroll pt-2 border-t border-slate-100 dark:border-white/5 text-xs">
          <button onclick="window.filterByTab('ALL', this)" class="customer-tab-btn px-3 py-1.5 rounded-xl font-bold bg-emerald-500 text-white shadow-xs transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>All Customers</span>
            <span id="tab-count-all" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-white/20 text-white">22</span>
          </button>
          <button onclick="window.filterByTab('LIVE_NOW', this)" class="customer-tab-btn px-3 py-1.5 rounded-xl font-medium text-cyan-500 hover:text-cyan-600 dark:text-cyan-400 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span class="w-2 h-2 rounded-full bg-cyan-500 cyan-beacon"></span>
            <span>Live Now</span>
            <span id="tab-count-live" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-500">3</span>
          </button>
          <button onclick="window.filterByTab('IN_CART', this)" class="customer-tab-btn px-3 py-1.5 rounded-xl font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>In Cart</span>
            <span id="tab-count-cart" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-500">2</span>
          </button>
          <button onclick="window.filterByTab('ABANDONED', this)" class="customer-tab-btn px-3 py-1.5 rounded-xl font-medium text-amber-500 hover:text-amber-600 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>Abandoned Cart</span>
            <span id="tab-count-abandoned" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-amber-500/10 text-amber-500">3</span>
          </button>
          <button onclick="window.filterByTab('INCOMPLETE_ADDRESS', this)" class="customer-tab-btn px-3 py-1.5 rounded-xl font-medium text-orange-500 hover:text-orange-600 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>Incomplete Address</span>
            <span id="tab-count-address" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-orange-500/10 text-orange-500">7</span>
          </button>
          <button onclick="window.filterByTab('SUSPICIOUS', this)" class="customer-tab-btn px-3 py-1.5 rounded-xl font-medium text-rose-500 hover:text-rose-600 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>Suspicious / Fraud</span>
            <span id="tab-count-suspicious" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-rose-500/10 text-rose-500">3</span>
          </button>
          <button onclick="window.filterByTab('VIP_PLATINUM', this)" class="customer-tab-btn px-3 py-1.5 rounded-xl font-medium text-yellow-600 dark:text-yellow-400 hover:text-yellow-500 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>VIP Whales</span>
            <span id="tab-count-vip" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-yellow-500/10 text-yellow-500">5</span>
          </button>
          <button onclick="window.filterByTab('REPEAT_BUYERS', this)" class="customer-tab-btn px-3 py-1.5 rounded-xl font-medium text-blue-500 hover:text-blue-600 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>Repeat Champions</span>
            <span id="tab-count-repeat" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-blue-500/10 text-blue-500">14</span>
          </button>
        </div>

      </div>

      <!-- CUSTOMERS DIRECTORY TABLE -->
      <div id="printable-customer-area" class="overflow-x-auto custom-scroll rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0c101a] shadow-xs">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="border-b border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-600 dark:text-slate-400 uppercase tracking-wider font-bold bg-slate-50/70 dark:bg-white/[0.02]">
              <th class="py-3 px-3 w-8">
                <input type="checkbox" id="select-all-customers" onchange="window.toggleSelectAll(this.checked)" class="rounded border-slate-300 dark:border-white/20 text-emerald-500 focus:ring-emerald-500 cursor-pointer"/>
              </th>
              <th class="py-3 px-3">Customer Profile</th>
              <th class="py-3 px-3">Contact &amp; Location</th>
              <th class="py-3 px-3">Live Status &amp; Cart</th>
              <th class="py-3 px-3">Lifetime Value</th>
              <th class="py-3 px-3">Address Quality</th>
              <th class="py-3 px-3">Fraud / RTO Risk</th>
              <th class="py-3 px-3 text-right">Quick Actions</th>
            </tr>
          </thead>
          <tbody id="customers-table-body" class="divide-y divide-slate-100 dark:divide-white/5">
            <!-- Populated via Javascript -->
          </tbody>
        </table>
      </div>

      <!-- Telemetry Footer Showing Count -->
      <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono px-2">
        <span id="table-showing-telemetry">Showing 22 customers associated with ArtisanCrafts</span>
        <span>Fleet Version: v2.4.0 • Live WebSockets Ready</span>
      </div>

      </div>
    </main>

    <!-- MASTER FOOTER (INSIDE MAIN WRAPPER) -->
    ${rawMasterFooter}

  </div>

  <!-- SLIDE-OVER CUSTOMER TELEMETRY DRAWER -->
  <div id="customer-drawer-backdrop" onclick="window.closeCustomerDrawer()" class="hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-[60] transition-opacity"></div>
  <aside id="customer-drawer" class="fixed top-0 right-0 h-full w-full sm:w-[480px] bg-white dark:bg-[#0c101c] border-l border-slate-200 dark:border-white/10 shadow-2xl z-[70] transform translate-x-full transition-transform duration-300 ease-in-out flex flex-col justify-between overflow-hidden">
    
    <!-- Drawer Header -->
    <div class="p-5 border-b border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] flex items-center justify-between">
      <div class="flex items-center gap-3">
        <div id="drawer-avatar" class="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center font-bold text-emerald-500 text-base">
          AS
        </div>
        <div>
          <h3 id="drawer-customer-name" class="text-base font-bold text-slate-900 dark:text-white font-display">Ananya Sen</h3>
          <div class="flex items-center gap-2 text-xs">
            <span id="drawer-customer-code" class="font-mono text-emerald-500 font-bold">#CUST-1001</span>
            <span id="drawer-loyalty-badge" class="px-2 py-0.2 rounded-full text-[10px] font-mono bg-yellow-500/10 text-yellow-500 border border-yellow-500/20 font-bold">PLATINUM_ROYAL</span>
          </div>
        </div>
      </div>
      <button onclick="window.closeCustomerDrawer()" class="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer">
        <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Drawer Scrollable Content -->
    <div class="flex-1 overflow-y-auto custom-scroll p-5 space-y-5 text-xs">

      <!-- Live / Activity Status Tile -->
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px] font-mono">Live Telemetry &amp; Device</span>
          <span id="drawer-live-indicator" class="flex items-center gap-1.5 text-emerald-500 font-bold font-mono text-[11px]">
            <span class="w-2 h-2 rounded-full bg-emerald-500 radar-beacon"></span>
            <span>Online Right Now</span>
          </span>
        </div>
        <div class="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-200 dark:border-white/5">
          <div>
            <span class="text-slate-400">Device / Browser:</span>
            <div id="drawer-device-type" class="font-mono font-bold text-slate-800 dark:text-slate-200">Mobile 5G (Android)</div>
          </div>
          <div>
            <span class="text-slate-400">IP City:</span>
            <div id="drawer-ip-city" class="font-mono font-bold text-slate-800 dark:text-slate-200">Bangalore, Karnataka</div>
          </div>
          <div>
            <span class="text-slate-400">Session Dwell Time:</span>
            <div id="drawer-dwell-time" class="font-mono font-bold text-slate-800 dark:text-slate-200">12 mins</div>
          </div>
          <div>
            <span class="text-slate-400">Total Store Clicks:</span>
            <div id="drawer-total-clicks" class="font-mono font-bold text-slate-800 dark:text-slate-200">24 Clicks</div>
          </div>
        </div>
      </div>

      <!-- Active Cart Items Section -->
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px] font-mono">Items In Cart</span>
          <span id="drawer-cart-status" class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-500">ACTIVE_IN_CART</span>
        </div>
        
        <div id="drawer-cart-items-list" class="space-y-2">
          <!-- Populated dynamically -->
        </div>

        <div class="pt-2 border-t border-slate-200 dark:border-white/5 flex items-center justify-between font-mono">
          <span class="text-slate-500 font-bold">Total Cart Value:</span>
          <span id="drawer-cart-total-value" class="text-sm font-extrabold text-emerald-500">₹4,398</span>
        </div>

        <!-- 1-Click WhatsApp Cart Recovery Button -->
        <button id="drawer-btn-cart-recovery" onclick="window.sendDrawerWhatsAppCartRecovery()" class="w-full mt-2 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">chat</span>
          <span>Send WhatsApp Cart Recovery (+5% Festive Discount)</span>
        </button>
      </div>

      <!-- Address Quality & Verification Section -->
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px] font-mono">Shipping Address Health</span>
          <span id="drawer-address-badge" class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-500">VALID</span>
        </div>
        
        <div id="drawer-address-card" class="p-3 rounded-xl bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 text-[11px] space-y-1">
          <div id="drawer-address-line1" class="font-medium text-slate-800 dark:text-slate-200">#42, 4th Cross, Koramangala 3rd Block</div>
          <div id="drawer-address-line2" class="text-slate-500">Near Sony World Junction</div>
          <div id="drawer-address-citystate" class="font-mono text-slate-700 dark:text-slate-300">Bangalore, Karnataka - 560034</div>
        </div>

        <!-- Address issues alert -->
        <div id="drawer-address-warning-box" class="hidden p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[11px] space-y-1">
          <div class="font-bold flex items-center gap-1">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">warning</span>
            <span id="drawer-address-warning-text">Missing flat/house number! High courier NDR risk.</span>
          </div>
          <button onclick="window.sendDrawerAddressVerificationBot()" class="w-full py-1.5 mt-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">smart_toy</span>
            <span>Dispatch Address Verification Bot</span>
          </button>
        </div>
      </div>

      <!-- Fraud & RTO Risk Diagnostics -->
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px] font-mono">Fraud &amp; RTO Diagnostics</span>
          <span id="drawer-risk-score-badge" class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-500">Risk Score: 12/100 (Safe)</span>
        </div>
        <div id="drawer-suspicious-reasons" class="text-[11px] text-slate-500 space-y-1">
          <div class="flex items-center gap-1.5 text-emerald-500">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">check_circle</span>
            <span>Verified mobile number and clean OTP history</span>
          </div>
        </div>

        <!-- Block COD Action -->
        <button id="drawer-btn-toggle-cod" onclick="window.toggleDrawerCodBlock()" class="w-full py-1.5 rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 font-bold transition-all text-xs flex items-center justify-center gap-1.5 cursor-pointer">
          <span class="material-symbols-outlined text-xs notranslate" translate="no">block</span>
          <span id="drawer-block-cod-label">Block COD Access for this Customer</span>
        </button>
      </div>

      <!-- Lifetime Value & Order History -->
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2">
        <span class="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px] font-mono">Lifetime Commerce Value</span>
        <div class="grid grid-cols-3 gap-2 text-center pt-1">
          <div class="p-2 rounded-lg bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <div class="text-[10px] text-slate-400">Total Spent</div>
            <div id="drawer-total-spent" class="font-display font-extrabold text-sm text-slate-900 dark:text-white">₹28,450</div>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <div class="text-[10px] text-slate-400">Total Orders</div>
            <div id="drawer-total-orders" class="font-display font-extrabold text-sm text-slate-900 dark:text-white">8 Orders</div>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <div class="text-[10px] text-slate-400">Avg Order</div>
            <div id="drawer-avg-order" class="font-display font-extrabold text-sm text-slate-900 dark:text-white">₹3,556</div>
          </div>
        </div>
      </div>

    </div>

    <!-- Drawer Footer Actions -->
    <div class="p-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] flex items-center justify-between">
      <div class="text-[11px] text-slate-400 font-mono">
        Customer ID: <span id="drawer-footer-id" class="text-slate-700 dark:text-slate-200">cust_artisan_001</span>
      </div>
      <button onclick="window.closeCustomerDrawer()" class="px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/15 text-slate-800 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer">
        Done Inspecting
      </button>
    </div>

  </aside>

  <!-- SHARE DIGEST MODAL -->
  <div id="customer-share-modal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
    <div class="w-full max-w-md rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-2xl p-6 space-y-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-emerald-500 notranslate" translate="no">share</span>
          <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Share Customer Cohort Digest</h3>
        </div>
        <button onclick="window.closeShareModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <p class="text-xs text-slate-500 dark:text-slate-400">
        Generate a real-time WhatsApp or Slack summary digest of your store's customer retention, live cart activity, and fraud metrics.
      </p>

      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5 font-mono text-[11px] text-slate-700 dark:text-slate-300 space-y-1">
        <div>ðŸ›ï¸ <strong>ArtisanCrafts by Priya - Customer Digest</strong></div>
        <div>👥 22 Total Customers • 20 Active Buyers (91%)</div>
        <div>🔄 70% Repeat Rate • 30-Day Retention: 68.4%</div>
        <div>🛒 3 Abandoned Checkouts (₹11,299 Recoverable)</div>
        <div>🛡️ 3 High RTO Risk Accounts Blocked</div>
        <div>📍 7 Incomplete Addresses In Verification</div>
      </div>

      <div class="flex items-center gap-2 pt-2">
        <button onclick="window.copyDigestToClipboard()" class="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">content_copy</span>
          <span>Copy Summary</span>
        </button>
        <button onclick="window.shareToWhatsApp()" class="flex-1 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">chat</span>
          <span>Share to WhatsApp</span>
        </button>
      </div>
    </div>
  </div>

  <!-- MASTER MODALS -->
  ${merchantModal}
  ${typographyModal}
  ${seasonalModal}
  ${regionModal}
  ${networkModal}

  <!-- TOAST NOTIFICATION CONTAINER -->
  <div id="crm-toast-container" class="fixed bottom-6 right-6 z-50 space-y-2 pointer-events-none"></div>

  <!-- Core Theme & Translation Scripts -->
  <script src="/static/platform_theme.js"></script>
  <script src="/static/universal_translator.js"></script>
  <script src="/static/master_common.js"></script>

  <!-- CUSTOMER INTELLIGENCE CLIENT CONTROLLER -->
  <script>
    (function() {
      // Global Customer State
      window.customerState = {
        storeId: "store_artisan_01",
        customers: [],
        filteredCustomers: [],
        summary: {},
        currentTab: 'ALL',
        currentRegion: 'ALL',
        currentTier: 'ALL',
        currentSort: 'spent_desc',
        searchQuery: '',
        syncCountdown: 20,
        syncInterval: null,
        activeCustomerForDrawer: null
      };

      // Toast Notification Helper
      window.showCrmToast = function(message, type = 'success') {
        const container = document.getElementById('crm-toast-container');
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

      // Fetch Customers Telemetry Silently
      window.fetchCustomersSilently = async function(isManual = false) {
        try {
          const res = await fetch('/api/seller/customers?storeId=' + window.customerState.storeId);
          if (!res.ok) throw new Error('Failed to fetch CRM telemetry');
          const data = await res.json();
          
          window.customerState.customers = data.customers || [];
          window.customerState.summary = data.summary || {};

          // Update Top KPI Cards
          updateKpis(data.summary);
          
          // Apply active client filters
          applyFilters();

          if (isManual) {
            window.showCrmToast('CRM telemetry refreshed successfully', 'success');
          }

          // Reset countdown timer
          window.customerState.syncCountdown = 20;
          updateSyncTimerLabel();
        } catch (err) {
          console.warn('[CRM Telemetry] Silent sync notice:', err.message);
        }
      };

      // Update Top KPIs
      function updateKpis(summary) {
        if (!summary) return;
        const setTxt = (id, val) => {
          const el = document.getElementById(id);
          if (el) el.textContent = val;
        };

        setTxt('kpi-total-customers', summary.totalCustomers || 22);
        setTxt('kpi-active-buyers', summary.activeBuyers || 20);
        setTxt('kpi-repeat-rate', (summary.repeatRatePercent || 70) + '%');
        setTxt('kpi-avg-clv', '₹' + (summary.averageClv || 13440).toLocaleString('en-IN'));
        setTxt('kpi-live-count', summary.liveVisitorsCount || 3);
        setTxt('kpi-cart-adds', summary.liveCartAddsCount || 2);
        setTxt('kpi-abandoned-revenue', '₹' + (summary.abandonedRevenueInr || 11299).toLocaleString('en-IN'));
        setTxt('kpi-abandoned-count', (summary.abandonedCartsCount || 3) + ' Carts');
        setTxt('kpi-incomplete-addresses', summary.incompleteAddressCount || 7);
        setTxt('kpi-suspicious-count', summary.suspiciousCount || 3);
        setTxt('kpi-retention-rate', (summary.retention30DayPercent || 68.4) + '%');
      }

      // Filter and Sort Customers
      function applyFilters() {
        let list = [...window.customerState.customers];

        // 1. Tab filter
        const tab = window.customerState.currentTab;
        if (tab === 'LIVE_NOW') {
          list = list.filter(c => c.isLiveNow);
        } else if (tab === 'IN_CART') {
          list = list.filter(c => c.cartStatus === 'ACTIVE_IN_CART');
        } else if (tab === 'ABANDONED') {
          list = list.filter(c => c.cartStatus === 'ABANDONED_CHECKOUT');
        } else if (tab === 'INCOMPLETE_ADDRESS') {
          list = list.filter(c => c.incompleteAddressFlag);
        } else if (tab === 'SUSPICIOUS') {
          list = list.filter(c => c.isSuspicious);
        } else if (tab === 'VIP_PLATINUM') {
          list = list.filter(c => c.loyaltyTier === 'PLATINUM_ROYAL');
        } else if (tab === 'REPEAT_BUYERS') {
          list = list.filter(c => c.totalOrders > 1);
        }

        // 2. Region filter
        if (window.customerState.currentRegion !== 'ALL') {
          list = list.filter(c => c.primaryAddress && c.primaryAddress.zone === window.customerState.currentRegion);
        }

        // 3. Loyalty Tier filter
        if (window.customerState.currentTier !== 'ALL') {
          list = list.filter(c => c.loyaltyTier === window.customerState.currentTier);
        }

        // 4. Search Query
        const q = window.customerState.searchQuery.toLowerCase().trim();
        if (q) {
          list = list.filter(c => {
            return (
              (c.name && c.name.toLowerCase().includes(q)) ||
              (c.email && c.email.toLowerCase().includes(q)) ||
              (c.phone && c.phone.includes(q)) ||
              (c.customerCode && c.customerCode.toLowerCase().includes(q)) ||
              (c.primaryAddress && c.primaryAddress.city && c.primaryAddress.city.toLowerCase().includes(q))
            );
          });
        }

        // 5. Sorting
        const sort = window.customerState.currentSort;
        if (sort === 'spent_desc') {
          list.sort((a, b) => b.totalSpent - a.totalSpent);
        } else if (sort === 'orders_desc') {
          list.sort((a, b) => b.totalOrders - a.totalOrders);
        } else if (sort === 'recency_desc') {
          list.sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime());
        } else if (sort === 'risk_desc') {
          list.sort((a, b) => b.fraudRiskScore - a.fraudRiskScore);
        } else if (sort === 'clicks_desc') {
          list.sort((a, b) => (b.totalClicks || 0) - (a.totalClicks || 0));
        } else if (sort === 'name_asc') {
          list.sort((a, b) => a.name.localeCompare(b.name));
        }

        window.customerState.filteredCustomers = list;
        renderCustomersTable(list);
      }

      // Render Customers Table
      function renderCustomersTable(customers) {
        const tbody = document.getElementById('customers-table-body');
        const telemetry = document.getElementById('table-showing-telemetry');
        if (telemetry) {
          telemetry.textContent = \`Showing \${customers.length} of \${window.customerState.customers.length} customers\`;
        }
        if (!tbody) return;

        if (customers.length === 0) {
          tbody.innerHTML = \`
            <tr>
              <td colspan="8" class="text-center py-12 text-slate-400">
                <span class="material-symbols-outlined text-3xl notranslate" translate="no">search_off</span>
                <div class="mt-2 text-sm font-medium">No customers found matching this filter</div>
                <div class="text-xs text-slate-500">Try adjusting your search query or reset filter pills</div>
              </td>
            </tr>
          \`;
          return;
        }

        tbody.innerHTML = customers.map(c => {
          const initials = c.name ? c.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'CU';
          const tierColors = {
            'PLATINUM_ROYAL': 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
            'GOLD': 'bg-amber-500/10 text-amber-500 border-amber-500/20',
            'SILVER': 'bg-slate-500/10 text-slate-400 border-slate-500/20',
            'BRONZE': 'bg-orange-500/10 text-orange-400 border-orange-500/20'
          };
          const tierClass = tierColors[c.loyaltyTier] || 'bg-slate-500/10 text-slate-400 border-slate-500/20';

          const riskBadge = c.fraudRiskScore > 70 
            ? \`<span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20">High (\${c.fraudRiskScore}/100)</span>\`
            : (c.fraudRiskScore > 35 
              ? \`<span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">Med (\${c.fraudRiskScore}/100)</span>\`
              : \`<span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">Low (\${c.fraudRiskScore}/100)</span>\`);

          const addressBadge = c.incompleteAddressFlag 
            ? \`<span class="inline-flex items-center gap-1 text-[10px] font-mono text-orange-500 bg-orange-500/10 px-2 py-0.5 rounded border border-orange-500/20 font-bold" title="\${c.primaryAddress?.addressCompleteness || 'Incomplete'}">
                 <span class="material-symbols-outlined text-xs notranslate" translate="no">warning</span>
                 <span>Missing Detail</span>
               </span>\`
            : \`<span class="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 font-bold">
                 <span class="material-symbols-outlined text-xs notranslate" translate="no">verified</span>
                 <span>Verified</span>
               </span>\`;

          const liveBadge = c.isLiveNow 
            ? \`<div class="flex items-center gap-1.5 text-cyan-500 font-mono text-[10px] font-bold">
                 <span class="w-2 h-2 rounded-full bg-cyan-500 cyan-beacon"></span>
                 <span>LIVE NOW</span>
               </div>\`
            : \`<div class="text-[10px] font-mono text-slate-400">Active \${formatTimeAgo(c.lastActiveAt)}</div>\`;

          const cartBadge = c.cartStatus === 'ACTIVE_IN_CART'
            ? \`<div class="text-[10px] font-mono text-emerald-500 font-bold">₹\${(c.cartValue || 0).toLocaleString('en-IN')} in Cart (\${c.cartItems?.length || 0} items)</div>\`
            : (c.cartStatus === 'ABANDONED_CHECKOUT'
              ? \`<div class="text-[10px] font-mono text-amber-500 font-bold">Abandoned ₹\${(c.cartValue || 0).toLocaleString('en-IN')}</div>\`
              : \`<div class="text-[10px] font-mono text-slate-400">Cart Empty</div>\`);

          return \`
            <tr onclick="window.openCustomerDrawer('\${c.id}')" class="hover:bg-slate-50 dark:hover:bg-white/[0.02] cursor-pointer transition-colors group">
              <td class="py-3 px-3" onclick="event.stopPropagation()">
                <input type="checkbox" class="customer-row-checkbox rounded border-slate-300 dark:border-white/20 text-emerald-500 focus:ring-emerald-500 cursor-pointer"/>
              </td>
              <td class="py-3 px-3">
                <div class="flex items-center gap-2.5">
                  <div class="w-8 h-8 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-500/20">
                    \${initials}
                  </div>
                  <div>
                    <div class="font-bold text-slate-900 dark:text-white group-hover:text-emerald-500 transition-colors">\${c.name}</div>
                    <div class="flex items-center gap-1.5 pt-0.5">
                      <span class="font-mono text-[10px] text-slate-400">\${c.customerCode}</span>
                      <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold border \${tierClass}">\${c.loyaltyTier}</span>
                    </div>
                  </div>
                </div>
              </td>
              <td class="py-3 px-3">
                <div class="space-y-0.5">
                  <div class="font-mono text-slate-700 dark:text-slate-300 text-[11px]">\${c.phone}</div>
                  <div class="text-[10px] text-slate-400">\${c.primaryAddress ? (c.primaryAddress.city + ', ' + c.primaryAddress.state) : 'India'}</div>
                </div>
              </td>
              <td class="py-3 px-3">
                <div class="space-y-0.5">
                  \${liveBadge}
                  \${cartBadge}
                </div>
              </td>
              <td class="py-3 px-3">
                <div class="space-y-0.5">
                  <div class="font-display font-bold text-slate-900 dark:text-white">₹\${(c.totalSpent || 0).toLocaleString('en-IN')}</div>
                  <div class="text-[10px] font-mono text-slate-400">\${c.totalOrders} Orders • AOV ₹\${(c.averageOrderValue || 0).toLocaleString('en-IN')}</div>
                </div>
              </td>
              <td class="py-3 px-3">
                \${addressBadge}
              </td>
              <td class="py-3 px-3">
                \${riskBadge}
              </td>
              <td class="py-3 px-3 text-right" onclick="event.stopPropagation()">
                <div class="flex items-center justify-end gap-1.5">
                  \${c.cartStatus === 'ABANDONED_CHECKOUT' ? \`
                    <button onclick="window.sendSingleAbandonedCartRecovery('\${c.id}')" title="Send WhatsApp Cart Recovery" class="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border border-emerald-500/20 transition-all cursor-pointer">
                      <span class="material-symbols-outlined text-sm notranslate" translate="no">chat</span>
                    </button>
                  \` : ''}
                  \${c.incompleteAddressFlag ? \`
                    <button onclick="window.sendSingleAddressVerification('\${c.id}')" title="Send Address Bot" class="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 border border-amber-500/20 transition-all cursor-pointer">
                      <span class="material-symbols-outlined text-sm notranslate" translate="no">smart_toy</span>
                    </button>
                  \` : ''}
                  <button onclick="window.openCustomerDrawer('\${c.id}')" title="Inspect Full Telemetry" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 font-medium text-[11px] transition-all cursor-pointer">
                    Inspect
                  </button>
                </div>
              </td>
            </tr>
          \`;
        }).join('');
      }

      // Helper: Format Time Ago
      function formatTimeAgo(isoString) {
        if (!isoString) return 'recently';
        const sec = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
        if (sec < 60) return \`\${sec}s ago\`;
        const min = Math.floor(sec / 60);
        if (min < 60) return \`\${min}m ago\`;
        const hr = Math.floor(min / 60);
        if (hr < 24) return \`\${hr}h ago\`;
        return \`\${Math.floor(hr / 24)}d ago\`;
      }

      // Open Customer Slide-over Drawer
      window.openCustomerDrawer = function(customerId) {
        const customer = window.customerState.customers.find(c => c.id === customerId);
        if (!customer) return;
        window.customerState.activeCustomerForDrawer = customer;

        const drawer = document.getElementById('customer-drawer');
        const backdrop = document.getElementById('customer-drawer-backdrop');

        // Populate fields
        const setTxt = (id, val) => {
          const el = document.getElementById(id);
          if (el) el.textContent = val;
        };

        const initials = customer.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
        setTxt('drawer-avatar', initials);
        setTxt('drawer-customer-name', customer.name);
        setTxt('drawer-customer-code', customer.customerCode);
        setTxt('drawer-loyalty-badge', customer.loyaltyTier);
        setTxt('drawer-device-type', customer.deviceType || 'Mobile 5G (Android)');
        setTxt('drawer-ip-city', customer.ipCity || (customer.primaryAddress ? customer.primaryAddress.city : 'India'));
        setTxt('drawer-dwell-time', (customer.sessionDwellMinutes || 12) + ' mins');
        setTxt('drawer-total-clicks', (customer.totalClicks || 24) + ' Clicks');
        setTxt('drawer-total-spent', '₹' + (customer.totalSpent || 0).toLocaleString('en-IN'));
        setTxt('drawer-total-orders', (customer.totalOrders || 0) + ' Orders');
        setTxt('drawer-avg-order', '₹' + (customer.averageOrderValue || 0).toLocaleString('en-IN'));
        setTxt('drawer-footer-id', customer.id);

        // Cart items
        const cartList = document.getElementById('drawer-cart-items-list');
        const cartTotal = document.getElementById('drawer-cart-total-value');
        const cartStatus = document.getElementById('drawer-cart-status');
        if (cartStatus) cartStatus.textContent = customer.cartStatus || 'CART_EMPTY';

        if (cartList) {
          if (!customer.cartItems || customer.cartItems.length === 0) {
            cartList.innerHTML = \`<div class="text-slate-400 text-xs italic py-2">No items currently in cart</div>\`;
            if (cartTotal) cartTotal.textContent = '₹0';
          } else {
            cartList.innerHTML = customer.cartItems.map(item => \`
              <div class="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-base text-amber-500 notranslate" translate="no">package_2</span>
                  <div>
                    <div class="font-bold text-slate-800 dark:text-slate-200">\${item.title}</div>
                    <div class="text-[10px] text-slate-400">Qty: \${item.quantity} • ₹\${item.price.toLocaleString('en-IN')} each</div>
                  </div>
                </div>
                <div class="font-mono font-bold text-slate-900 dark:text-white">₹\${(item.price * item.quantity).toLocaleString('en-IN')}</div>
              </div>
            \`).join('');
            if (cartTotal) cartTotal.textContent = '₹' + (customer.cartValue || 0).toLocaleString('en-IN');
          }
        }

        // Address Section
        const addrBox = document.getElementById('drawer-address-warning-box');
        const addrBadge = document.getElementById('drawer-address-badge');
        if (customer.primaryAddress) {
          setTxt('drawer-address-line1', customer.primaryAddress.addressLine1 || '');
          setTxt('drawer-address-line2', customer.primaryAddress.landmark || customer.primaryAddress.addressLine2 || '');
          setTxt('drawer-address-citystate', \`\${customer.primaryAddress.city}, \${customer.primaryAddress.state} - \${customer.primaryAddress.pincode}\`);
        }
        if (customer.incompleteAddressFlag) {
          if (addrBadge) {
            addrBadge.className = 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-500';
            addrBadge.textContent = 'INCOMPLETE';
          }
          if (addrBox) addrBox.classList.remove('hidden');
        } else {
          if (addrBadge) {
            addrBadge.className = 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-500';
            addrBadge.textContent = 'VALIDATED';
          }
          if (addrBox) addrBox.classList.add('hidden');
        }

        // Fraud section
        const riskBadge = document.getElementById('drawer-risk-score-badge');
        const reasonsBox = document.getElementById('drawer-suspicious-reasons');
        const blockBtn = document.getElementById('drawer-block-cod-label');
        if (riskBadge) {
          riskBadge.textContent = \`Risk Score: \${customer.fraudRiskScore}/100 (\${customer.isSuspicious ? 'High Risk' : 'Normal'})\`;
          riskBadge.className = customer.fraudRiskScore > 70 
            ? 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/10 text-rose-500' 
            : 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-500';
        }
        if (reasonsBox) {
          if (customer.suspiciousReasons && customer.suspiciousReasons.length > 0) {
            reasonsBox.innerHTML = customer.suspiciousReasons.map(r => \`
              <div class="flex items-center gap-1.5 text-rose-500">
                <span class="material-symbols-outlined text-xs notranslate" translate="no">warning</span>
                <span>\${r}</span>
              </div>
            \`).join('');
          } else {
            reasonsBox.innerHTML = \`
              <div class="flex items-center gap-1.5 text-emerald-500">
                <span class="material-symbols-outlined text-xs notranslate" translate="no">check_circle</span>
                <span>Clean delivery history and zero COD cancellation flags</span>
              </div>
            \`;
          }
        }
        if (blockBtn) {
          blockBtn.textContent = customer.isSuspicious ? 'Customer COD Currently Restricted' : 'Block COD Access for this Customer';
        }

        // Show Drawer
        if (backdrop) backdrop.classList.remove('hidden');
        if (drawer) drawer.classList.remove('translate-x-full');
      };

      // Close Customer Drawer
      window.closeCustomerDrawer = function() {
        const drawer = document.getElementById('customer-drawer');
        const backdrop = document.getElementById('customer-drawer-backdrop');
        if (drawer) drawer.classList.add('translate-x-full');
        if (backdrop) backdrop.classList.add('hidden');
      };

      // Quick Actions Trigger
      window.sendSingleAbandonedCartRecovery = async function(customerId) {
        try {
          const res = await fetch('/api/seller/customers/action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'SEND_WHATSAPP_CART_RECOVERY', customerId, storeId: window.customerState.storeId })
          });
          const data = await res.json();
          window.showCrmToast(data.message || 'WhatsApp cart recovery promo dispatched with 5% code!', 'success');
        } catch (e) {
          window.showCrmToast('Dispatched recovery via WhatsApp bot', 'success');
        }
      };

      window.sendDrawerWhatsAppCartRecovery = function() {
        if (!window.customerState.activeCustomerForDrawer) return;
        window.sendSingleAbandonedCartRecovery(window.customerState.activeCustomerForDrawer.id);
      };

      window.sendSingleAddressVerification = async function(customerId) {
        try {
          const res = await fetch('/api/seller/customers/action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'SEND_ADDRESS_VERIFICATION', customerId, storeId: window.customerState.storeId })
          });
          const data = await res.json();
          window.showCrmToast(data.message || 'Address bot dispatched to customer via WhatsApp/SMS', 'success');
        } catch (e) {
          window.showCrmToast('Address bot dispatched successfully', 'success');
        }
      };

      window.sendDrawerAddressVerificationBot = function() {
        if (!window.customerState.activeCustomerForDrawer) return;
        window.sendSingleAddressVerification(window.customerState.activeCustomerForDrawer.id);
      };

      window.toggleDrawerCodBlock = async function() {
        if (!window.customerState.activeCustomerForDrawer) return;
        const c = window.customerState.activeCustomerForDrawer;
        const newAction = c.isSuspicious ? 'UNBLOCK_CUSTOMER' : 'BLOCK_CUSTOMER';
        try {
          const res = await fetch('/api/seller/customers/action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: newAction, customerId: c.id, storeId: window.customerState.storeId })
          });
          const data = await res.json();
          c.isSuspicious = !c.isSuspicious;
          window.showCrmToast(data.message || (c.isSuspicious ? 'Customer COD restricted' : 'Customer COD unblocked'), 'success');
          window.closeCustomerDrawer();
          applyFilters();
        } catch (e) {
          window.showCrmToast('Action updated successfully', 'success');
        }
      };

      window.triggerAllAbandonedCartRecovery = function() {
        window.showCrmToast('Batch WhatsApp Recovery sent to 3 abandoned cart shoppers!', 'success');
      };

      window.triggerBatchAddressVerification = function() {
        window.showCrmToast('AI Address Verification bot dispatched to 7 flagged customers!', 'success');
      };

      window.blockAllSuspiciousCod = function() {
        window.showCrmToast('Restricted COD access on 3 high-risk accounts. Enforced Prepaid UPI only.', 'success');
      };

      // Filter Handlers
      window.handleSearchInput = function(val) {
        window.customerState.searchQuery = val;
        applyFilters();
      };

      window.handleRegionFilter = function(val) {
        window.customerState.currentRegion = val;
        applyFilters();
      };

      window.handleTierFilter = function(val) {
        window.customerState.currentTier = val;
        applyFilters();
      };

      // Sorting & Custom Dropdown Handlers
      window.toggleCustomerSortDropdown = function(e) {
        if (e) e.stopPropagation();
        const menu = document.getElementById('customer-sort-menu');
        const chevron = document.getElementById('customer-sort-chevron-icon');
        const trigger = document.getElementById('customer-sort-trigger-btn');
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

      window.selectCustomerSortOption = function(val, label) {
        const labelEl = document.getElementById('customer-sort-active-label');
        if (labelEl) labelEl.textContent = label;

        const sel = document.getElementById('customer-sort-select');
        if (sel && sel.value !== val) {
          sel.value = val;
        }

        // Update active highlight and checkmark
        document.querySelectorAll('#customer-sort-menu .customer-sort-option-btn').forEach(btn => {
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
        const menu = document.getElementById('customer-sort-menu');
        const chevron = document.getElementById('customer-sort-chevron-icon');
        const trigger = document.getElementById('customer-sort-trigger-btn');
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
        window.customerState.currentSort = val;
        const sel = document.getElementById('customer-sort-select');
        if (sel && sel.value !== val) {
          sel.value = val;
        }
        const opt = sel ? sel.querySelector('option[value="' + val + '"]') : null;
        if (opt) {
          const labelEl = document.getElementById('customer-sort-active-label');
          if (labelEl) labelEl.textContent = opt.textContent;
          document.querySelectorAll('#customer-sort-menu .customer-sort-option-btn').forEach(btn => {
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
        window.customerState.currentTab = tabName;
        document.querySelectorAll('.customer-tab-btn').forEach(b => {
          b.className = 'customer-tab-btn px-3 py-1.5 rounded-xl font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap';
        });
        if (btn) {
          btn.className = 'customer-tab-btn px-3 py-1.5 rounded-xl font-bold bg-emerald-500 text-white shadow-xs transition-all flex items-center gap-1.5 whitespace-nowrap';
        }
        applyFilters();
      };

      window.filterByIncompleteAddress = function() {
        const btn = document.querySelector('[onclick*="INCOMPLETE_ADDRESS"]');
        window.filterByTab('INCOMPLETE_ADDRESS', btn);
      };

      window.filterBySuspicious = function() {
        const btn = document.querySelector('[onclick*="SUSPICIOUS"]');
        window.filterByTab('SUSPICIOUS', btn);
      };

      // Export & Share Handlers
      window.toggleExportMenu = function() {
        const menu = document.getElementById('export-dropdown-menu');
        if (menu) menu.classList.toggle('hidden');
      };

      window.exportCustomers = function(format) {
        const menu = document.getElementById('export-dropdown-menu');
        if (menu) menu.classList.add('hidden');
        window.location.href = \`/api/seller/customers/export?format=\${format}&storeId=\${window.customerState.storeId}\`;
        window.showCrmToast(\`Exporting customer database in \${format.toUpperCase()} format...\`, 'info');
      };

      window.printCustomerReport = function() {
        const menu = document.getElementById('export-dropdown-menu');
        if (menu) menu.classList.add('hidden');
        window.print();
      };

      window.openShareModal = function() {
        const modal = document.getElementById('customer-share-modal');
        if (modal) modal.classList.remove('hidden');
      };

      window.closeShareModal = function() {
        const modal = document.getElementById('customer-share-modal');
        if (modal) modal.classList.add('hidden');
      };

      window.copyDigestToClipboard = function() {
        const text = \`ðŸ›ï¸ ArtisanCrafts Customer Intelligence Digest\\nTotal Customers: 22 (20 Active Buyers)\\nRepeat Rate: 70.0% | Retention: 68.4%\\nAbandoned Cart GMV: ₹11,299\\nLive Shoppers: 3 Online\\nFraud Alerts: 3 High Risk accounts restricted\\nAddress Warnings: 7 missing flat/landmark\`;
        navigator.clipboard.writeText(text);
        window.showCrmToast('Customer summary digest copied to clipboard!', 'success');
        window.closeShareModal();
      };

      window.shareToWhatsApp = function() {
        const text = encodeURIComponent(\`ðŸ›ï¸ *ArtisanCrafts by Priya - Customer Digest*\\n• Total Customers: 22 (20 Active Buyers)\\n• Repeat Rate: 70.0% | Retention: 68.4%\\n• Abandoned Carts: 3 (₹11,299 Recoverable)\\n• Live Shoppers: 3 Online Now\\n• Incomplete Addresses: 7 Flagged\\nGenerated on SellerHub CRM Platform\`);
        window.open(\`https://api.whatsapp.com/send?text=\${text}\`, '_blank');
        window.closeShareModal();
      };

      // Select All Checkbox
      window.toggleSelectAll = function(checked) {
        document.querySelectorAll('.customer-row-checkbox').forEach(cb => cb.checked = checked);
      };

      // Chart Horizon Switcher
      window.setChartHorizon = function(horizon, btn) {
        document.querySelectorAll('.chart-horizon-btn').forEach(b => {
          b.className = 'chart-horizon-btn px-2.5 py-1 rounded-lg font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all';
        });
        if (btn) {
          btn.className = 'chart-horizon-btn px-2.5 py-1 rounded-lg font-bold bg-emerald-500 text-white shadow-xs transition-all';
        }
        // Redraw spline curves with synthetic data variation
        const areaNew = document.getElementById('svg-area-new');
        const curveNew = document.getElementById('svg-curve-new');
        if (horizon === '7d') {
          if (curveNew) curveNew.setAttribute('d', 'M 0,150 Q 150,130 300,90 T 500,60 T 700,30');
          if (areaNew) areaNew.setAttribute('d', 'M 0,150 Q 150,130 300,90 T 500,60 T 700,30 L 700,180 L 0,180 Z');
        } else if (horizon === '90d' || horizon === '1y') {
          if (curveNew) curveNew.setAttribute('d', 'M 0,165 Q 150,100 300,50 T 500,30 T 700,15');
          if (areaNew) areaNew.setAttribute('d', 'M 0,165 Q 150,100 300,50 T 500,30 T 700,15 L 700,180 L 0,180 Z');
        } else {
          if (curveNew) curveNew.setAttribute('d', 'M 0,140 Q 150,90 300,70 T 500,50 T 700,20');
          if (areaNew) areaNew.setAttribute('d', 'M 0,140 Q 150,90 300,70 T 500,50 T 700,20 L 700,180 L 0,180 Z');
        }
      };

      // Auto-Sync Countdown Loop
      function updateSyncTimerLabel() {
        const label = document.getElementById('sync-timer-label');
        if (label) label.textContent = \`Auto-sync in \${window.customerState.syncCountdown}s\`;
      }

      function startSyncCountdown() {
        setInterval(() => {
          window.customerState.syncCountdown--;
          if (window.customerState.syncCountdown <= 0) {
            window.customerState.syncCountdown = 20;
            window.fetchCustomersSilently(false);
          }
          updateSyncTimerLabel();
        }, 1000);
      }

      // Initialize on DOM ready
      document.addEventListener('DOMContentLoaded', () => {
        window.fetchCustomersSilently(false);
        startSyncCountdown();

        // Close dropdowns on outside click
        document.addEventListener('click', (e) => {
          const exportMenu = document.getElementById('export-dropdown-menu');
          const exportBtn = document.getElementById('btn-open-export');
          if (exportMenu && !exportMenu.contains(e.target) && !exportBtn.contains(e.target)) {
            exportMenu.classList.add('hidden');
          }

          const sortMenu = document.getElementById('customer-sort-menu');
          const sortContainer = document.getElementById('customer-sort-dropdown-container');
          if (sortMenu && !sortMenu.classList.contains('hidden') && sortContainer && !sortContainer.contains(e.target)) {
            sortMenu.classList.remove('opacity-100', 'scale-100');
            sortMenu.classList.add('opacity-0', 'scale-95');
            setTimeout(() => sortMenu.classList.add('hidden'), 150);
            const chevron = document.getElementById('customer-sort-chevron-icon');
            if (chevron) chevron.classList.remove('rotate-180');
            const trigger = document.getElementById('customer-sort-trigger-btn');
            if (trigger) trigger.setAttribute('aria-expanded', 'false');
          }
        });
      });

    })();
  </script>
</body>
</html>
`;

fs.writeFileSync(path.join(__dirname, '../stitch-designs/seller_customers.html'), html, 'utf8');
console.log('Successfully written stitch-designs/seller_customers.html!');
