const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, '../stitch-designs/seller_dashboard.html');
let html = fs.readFileSync(targetPath, 'utf8');

// 1. Update <head> to load all fonts and set up dynamic typography variables
const oldHeadFontsMarker = '<link href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700&amp;family=JetBrains+Mono:wght@400;500;600;700&amp;family=Space+Grotesk:wght@400;500;600;700&amp;display=swap" rel="stylesheet"/>';
const newHeadFonts = `<!-- Full Typography Suite -->
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin=""/>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700;800&family=Geist:wght@300;400;500;600;700&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Outfit:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet"/>`;

if (html.includes(oldHeadFontsMarker)) {
  html = html.replace(oldHeadFontsMarker, newHeadFonts);
}

// Update tailwind config to map fonts dynamically to CSS variables
const oldFontFamilyBlock = `"fontFamily": {
            "label-sm": ["JetBrains Mono"],
            "body-sm": ["Geist"],
            "label-lg": ["JetBrains Mono"],
            "display-lg-mobile": ["Space Grotesk"],
            "body-md": ["Geist"],
            "display-lg": ["Space Grotesk"],
            "headline-lg": ["Space Grotesk"],
            "headline-sm": ["Space Grotesk"],
            "data-metric": ["JetBrains Mono"],
            "body-lg": ["Geist"],
            "headline-md": ["Space Grotesk"],
            "label-md": ["JetBrains Mono"],
            "headline-lg-mobile": ["Space Grotesk"]
          },`;

const newFontFamilyBlock = `"fontFamily": {
            "sans": ["var(--font-body)", "system-ui", "sans-serif"],
            "display": ["var(--font-display)", "system-ui", "sans-serif"],
            "mono": ["var(--font-mono)", "monospace"],
            "label-sm": ["var(--font-mono)"],
            "body-sm": ["var(--font-body)"],
            "label-lg": ["var(--font-mono)"],
            "display-lg-mobile": ["var(--font-display)"],
            "body-md": ["var(--font-body)"],
            "display-lg": ["var(--font-display)"],
            "headline-lg": ["var(--font-display)"],
            "headline-sm": ["var(--font-display)"],
            "data-metric": ["var(--font-mono)"],
            "body-lg": ["var(--font-body)"],
            "headline-md": ["var(--font-display)"],
            "label-md": ["var(--font-mono)"],
            "headline-lg-mobile": ["var(--font-display)"]
          },`;

if (html.includes(oldFontFamilyBlock)) {
  html = html.replace(oldFontFamilyBlock, newFontFamilyBlock);
}

// Add CSS root typography rules inside <style>
const oldStyleMarker = '<style>';
const newStyleContent = `<style>
    :root {
      --font-display: 'Space Grotesk', system-ui, sans-serif;
      --font-body: 'Geist', system-ui, sans-serif;
      --font-mono: 'JetBrains Mono', monospace;
      --font-scale: 14px;
      --letter-spacing: -0.015em;
    }
    html, body {
      font-family: var(--font-body) !important;
      font-size: var(--font-scale);
      transition: font-size 0.15s ease;
    }
    h1, h2, h3, h4, .font-display, [class*="headline-"] {
      font-family: var(--font-display) !important;
      letter-spacing: var(--letter-spacing);
    }
    code, pre, .font-mono, [class*="label-"], [class*="data-metric"] {
      font-family: var(--font-mono) !important;
    }
    /* Sleek Pro Custom Scrollbar */
    .custom-scroll::-webkit-scrollbar {
      width: 5px;
      height: 5px;
    }
    .custom-scroll::-webkit-scrollbar-track {
      background: transparent;
    }
    .custom-scroll::-webkit-scrollbar-thumb {
      background: rgba(148, 163, 184, 0.2);
      border-radius: 9999px;
    }
    .custom-scroll::-webkit-scrollbar-thumb:hover {
      background: rgba(148, 163, 184, 0.4);
    }
`;

if (html.includes(oldStyleMarker)) {
  html = html.replace(oldStyleMarker, newStyleContent);
}

// 2. Replace the Sidebar (<aside>) with the Pro, Modern, Categorized Sidebar
const asideStart = html.indexOf('<aside class="fixed top-0 left-0');
const asideEnd = html.indexOf('</aside>', asideStart) + 8;

const proSidebar = `<!-- PRO MODERN COCKPIT SIDEBAR -->
<aside class="fixed top-0 left-0 h-screen w-64 xl:w-72 flex flex-col bg-[#080c14]/95 dark:bg-[#080c14]/95 bg-white/95 backdrop-blur-2xl border-r border-black/10 dark:border-white/[0.08] shadow-[4px_0_24px_rgba(0,0,0,0.15)] dark:shadow-[4px_0_32px_rgba(0,0,0,0.4)] z-40 transition-all duration-200">
  <div class="h-full flex flex-col justify-between p-3.5 z-40 custom-scroll overflow-y-auto">
    
    <!-- Top Brand & Active Merchant Card -->
    <div class="space-y-3">
      
      <!-- Brand Logo Bar -->
      <div class="flex items-center justify-between px-2 py-1.5 border-b border-black/5 dark:border-white/5 pb-3">
        <a href="/" class="flex items-center gap-2.5 group">
          <img alt="Sellerz Logo" class="h-9 w-auto max-w-[170px] object-contain transition-transform group-hover:scale-105" src="/static/sellerz-logo.jpeg">
          <div>
            <div class="flex items-center gap-1.5">
              <span class="font-display text-base font-bold theme-heading tracking-tight">SellerHub</span>
              <span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 font-mono">v2.5</span>
            </div>
            <div class="text-[10px] theme-muted font-medium">Merchant Cockpit</div>
          </div>
        </a>
        <div class="flex items-center gap-1">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="System Live"></span>
          <span class="text-[10px] font-mono text-emerald-500 font-bold">LIVE</span>
        </div>
      </div>

      <!-- Active Store Identity Card with Visit Store Link -->
      <div class="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] space-y-2">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30 flex items-center justify-center text-lg shrink-0 shadow-sm notranslate" translate="no">
              🏺
            </div>
            <div class="min-w-0">
              <div id="sidebar-store-name" class="text-xs font-bold theme-heading truncate">ArtisanCrafts by Priya</div>
              <div class="text-[10px] text-emerald-500 font-medium flex items-center gap-1">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                <span>Verified D2C Store</span>
              </div>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-1.5 pt-1">
          <button onclick="window.toggleStoreSwitcherDropdown()" class="px-2 py-1 rounded-lg text-[10px] font-semibold bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-black/5 dark:border-white/5 transition-all flex items-center justify-center gap-1 cursor-pointer">
            <span class="material-symbols-outlined text-[13px] text-amber-500 notranslate" translate="no">swap_horiz</span>
            <span>Switch Store</span>
          </button>
          <a href="/store/artisancrafts" target="_blank" class="px-2 py-1 rounded-lg text-[10px] font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 transition-all flex items-center justify-center gap-1">
            <span class="material-symbols-outlined text-[13px] notranslate" translate="no">open_in_new</span>
            <span>Visit Store</span>
          </a>
        </div>
      </div>

      <!-- Quick Action: Sync Marketplace -->
      <button id="sidebar-sync-btn" class="w-full flex items-center justify-center gap-2 py-2 px-3 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 rounded-xl transition-all duration-150 text-xs font-semibold cursor-pointer">
        <span class="material-symbols-outlined text-indigo-500 text-[16px] notranslate" translate="no">sync</span>
        <span>Sync Real-Time OMS</span>
      </button>

      <!-- Categorized Navigation -->
      <nav class="space-y-4 pt-1 text-xs">
        
        <!-- Group 1: CORE COMMERCE -->
        <div class="space-y-1">
          <div class="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 font-mono">
            Core Commerce
          </div>
          
          <!-- 1. Dashboard (Active) -->
          <a href="/seller" class="flex items-center justify-between px-2.5 py-2 text-white bg-gradient-to-r from-emerald-600 to-teal-600 rounded-xl font-semibold shadow-sm transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] notranslate" translate="no" style="font-variation-settings: 'FILL' 1;">dashboard</span>
              <span>Dashboard</span>
            </div>
            <span class="w-2 h-2 rounded-full bg-white animate-pulse"></span>
          </a>

          <!-- 2. Orders & Logistics -->
          <a href="#orders-section" class="flex items-center justify-between px-2.5 py-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl font-medium transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-slate-400 notranslate" translate="no">local_shipping</span>
              <span>Orders &amp; Shiprocket</span>
            </div>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">42 Live</span>
          </a>

          <!-- 3. Catalog & Products -->
          <a href="#catalog-section" class="flex items-center justify-between px-2.5 py-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl font-medium transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-slate-400 notranslate" translate="no">inventory_2</span>
              <span>Catalog &amp; Inventory</span>
            </div>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-mono text-slate-400 bg-black/5 dark:bg-white/5">18 SKU</span>
          </a>

          <!-- 4. Social CRM & Leads -->
          <a href="#social-crm-section" class="flex items-center justify-between px-2.5 py-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl font-medium transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-slate-400 notranslate" translate="no">forum</span>
              <span>Social CRM &amp; Leads</span>
            </div>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">4 Hot</span>
          </a>
        </div>

        <!-- Group 2: AI AUTONOMOUS SWARM -->
        <div class="space-y-1">
          <div class="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 font-mono">
            AI Autonomous Swarm
          </div>

          <a href="/studio" class="flex items-center justify-between px-2.5 py-1.5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10 rounded-xl font-semibold transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-purple-500 notranslate" translate="no">smart_toy</span>
              <span>Multi-Agent Studio</span>
            </div>
            <span class="w-2 h-2 rounded-full bg-purple-500 shadow-[0_0_8px_#a855f7]"></span>
          </a>

          <a href="#agent-grid" class="flex items-center justify-between px-2.5 py-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl font-medium transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-slate-400 notranslate" translate="no">remove_shopping_cart</span>
              <span>Cart Recovery</span>
            </div>
            <span class="text-[10px] text-emerald-500 font-mono font-bold">₹32.6k</span>
          </a>

          <a href="#agent-grid" class="flex items-center justify-between px-2.5 py-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl font-medium transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-slate-400 notranslate" translate="no">verified_user</span>
              <span>COD Fraud Shield</span>
            </div>
            <span class="text-[10px] text-slate-400 font-mono">99.1%</span>
          </a>
        </div>

        <!-- Group 3: STOREFRONT & DESIGN -->
        <div class="space-y-1">
          <div class="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 font-mono">
            Storefront &amp; Design
          </div>

          <a href="/seller/themes" class="flex items-center justify-between px-2.5 py-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl font-medium transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-violet-400 notranslate" translate="no">style</span>
              <span>20-Themes Studio</span>
            </div>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-violet-500/20 text-violet-400 border border-violet-500/30">20</span>
          </a>

          <a href="/seller/typography" class="flex items-center justify-between px-2.5 py-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl font-medium transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-emerald-500 notranslate" translate="no">palette</span>
              <span>Fonts Studio</span>
            </div>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Studio</span>
          </a>

          <button onclick="window.openTypographyQuickPanel()" class="w-full flex items-center justify-between px-2.5 py-1.5 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 rounded-xl font-semibold transition-all text-left cursor-pointer">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] notranslate" translate="no">format_size</span>
              <span>Font &amp; Scale Adjuster</span>
            </div>
            <span class="text-[10px] font-mono bg-indigo-500/20 px-1.5 py-0.5 rounded border border-indigo-500/30">Live Aa</span>
          </button>

          <a href="/store-ranking" class="flex items-center justify-between px-2.5 py-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl font-medium transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-amber-400 notranslate" translate="no">leaderboard</span>
              <span>Store Ranking</span>
            </div>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">Top 12</span>
          </a>
        </div>

        <!-- Group 4: FINANCIALS & TAX -->
        <div class="space-y-1">
          <div class="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 font-mono">
            Finance &amp; Tax
          </div>

          <a href="#orders-section" class="flex items-center justify-between px-2.5 py-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl font-medium transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-slate-400 notranslate" translate="no">receipt_long</span>
              <span>GST e-Invoices</span>
            </div>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-mono text-emerald-500 bg-emerald-500/10">IRN Synced</span>
          </a>

          <a href="/api/free-resources" target="_blank" class="flex items-center justify-between px-2.5 py-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl font-medium transition-all">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-cyan-400 notranslate" translate="no">cloud_done</span>
              <span>Free Cloud APIs</span>
            </div>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-mono text-cyan-400 bg-cyan-500/10">1.3k</span>
          </a>
        </div>

      </nav>
    </div>

    <!-- Quick Bottom Telemetry Card & Merchant Status -->
    <div class="space-y-3 pt-3 border-t border-black/10 dark:border-white/10 mt-2">
      
      <!-- Live Store Health Meter -->
      <div class="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] space-y-1.5">
        <div class="flex items-center justify-between text-[11px]">
          <span class="theme-muted font-medium">Store Health</span>
          <span class="text-emerald-500 font-bold font-mono">99.4% SLA</span>
        </div>
        <div class="w-full bg-black/10 dark:bg-white/10 h-1.5 rounded-full overflow-hidden">
          <div class="bg-gradient-to-r from-emerald-500 to-teal-400 h-full w-[99.4%] shadow-[0_0_8px_#10b981]"></div>
        </div>
        <div class="flex items-center justify-between text-[10px] theme-muted pt-0.5 font-mono">
          <span>Shiprocket Sync</span>
          <span class="text-emerald-500 flex items-center gap-1 font-bold">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            BlueDart Air
          </span>
        </div>
      </div>

      <!-- Merchant Profile Footer -->
      <div class="flex items-center justify-between px-1">
        <div class="flex items-center gap-2 min-w-0">
          <img alt="Priya" class="w-7 h-7 rounded-full border border-emerald-500/40 object-cover shrink-0" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAMbP1LK4X8q4vybo4RUr7mgajjFsUIscUUfHfrFWyXksTjcqNCMyac4mRR4ohR1qUQ61po5XWAhnbjLhiVD3g9BlGMpCDVU7vt2H1tszbF2blEkG1xuS9ovGPqRc1R5qZRFSOlLe94M6wSyhUXCovhz0NANP6mWfl8xefNwrxgPyybszub8cfK-rkUD3NK7_sTbxNB4_MZicXLjkAX7FYLzvtJRqfL0T_247BlsMnsn6vtbldcTOWRlyPA-Qmlte-LNFutemRAVmA">
          <div class="min-w-0">
            <div class="text-xs font-bold theme-heading truncate">Priya Sharma</div>
            <div class="text-[10px] theme-muted truncate">Store Admin</div>
          </div>
        </div>
        <div class="flex items-center gap-1">
          <button onclick="window.openTypographyQuickPanel()" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors" title="Adjust Fonts & Display Scale">
            <span class="material-symbols-outlined text-[16px] notranslate" translate="no">text_fields</span>
          </button>
          <a href="/" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors" title="Platform Portal">
            <span class="material-symbols-outlined text-[16px] notranslate" translate="no">logout</span>
          </a>
        </div>
      </div>

    </div>

  </div>
</aside>`;

html = html.slice(0, asideStart) + proSidebar + html.slice(asideEnd);

// 3. Replace the Header (<header>) with Pro Merchant Cockpit Navigation
const headerStart = html.indexOf('<!-- MASTER PARENT STICKY HEADER -->');
const headerEnd = html.indexOf('</header>', headerStart) + 9;

const proHeader = `<!-- MASTER PRO MERCHANT COCKPIT HEADER -->
<header class="sticky top-0 z-30 w-full px-3 sm:px-4 lg:px-6 py-2.5 transition-all duration-300">
  <div class="max-w-[1720px] mx-auto relative">
    <div class="master-header-capsule relative flex items-center justify-between h-16 px-3 sm:px-4 lg:px-5 rounded-2xl backdrop-blur-2xl flex-nowrap gap-2 sm:gap-3">
      
      <!-- Left: Active Store Identity & Switcher & Live Store Button -->
      <div class="flex items-center gap-2 sm:gap-3 shrink-0">
        
        <!-- Active Store Switcher Dropdown Button -->
        <div class="relative">
          <button onclick="window.toggleStoreSwitcherDropdown()" id="active-store-selector-btn" class="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/10 dark:border-white/10 transition-all cursor-pointer shadow-sm group">
            <span class="text-base notranslate" translate="no">🏺</span>
            <div class="text-left hidden sm:block">
              <div class="text-[11px] font-extrabold theme-heading leading-tight flex items-center gap-1.5">
                <span id="header-store-name">ArtisanCrafts by Priya</span>
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              </div>
              <div class="text-[9px] theme-muted font-mono leading-none">Heritage Crafts • #1 Ranked</div>
            </div>
            <span class="material-symbols-outlined text-sm text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-transform group-hover:rotate-180 notranslate" translate="no">expand_more</span>
          </button>

          <!-- Store Switcher Dropdown Popup -->
          <div id="store-switcher-dropdown" class="hidden absolute top-full left-0 mt-2 w-80 bg-white dark:bg-[#0c101d] rounded-2xl border-2 border-black/10 dark:border-white/10 shadow-2xl p-3 space-y-2 z-50 animate-in fade-in zoom-in-95 duration-150">
            <div class="flex items-center justify-between px-2 pb-2 border-b border-black/5 dark:border-white/5">
              <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono">12 Registered D2C Stores</span>
              <span class="text-[10px] font-mono text-emerald-500 font-bold">12 Operational</span>
            </div>
            <div id="store-switcher-list" class="max-h-72 overflow-y-auto custom-scroll space-y-1 pr-1">
              <!-- Dynamically populated with all 12 stores -->
            </div>
            <div class="pt-2 border-t border-black/5 dark:border-white/5 flex items-center justify-between">
              <a href="/store-ranking" class="text-[11px] font-semibold text-amber-500 hover:underline flex items-center gap-1">
                <span class="material-symbols-outlined text-xs notranslate" translate="no">leaderboard</span>
                <span>Full Leaderboard</span>
              </a>
              <button onclick="window.toggleStoreSwitcherDropdown()" class="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">Close</button>
            </div>
          </div>
        </div>

        <!-- Visit Live Store Action Button -->
        <a id="header-visit-store-btn" href="/store/artisancrafts" target="_blank" class="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 shadow-sm transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0" title="Open live public store in new tab">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
          <span class="hidden md:inline">Visit Store</span>
          <span class="material-symbols-outlined text-xs opacity-75 notranslate" translate="no">open_in_new</span>
        </a>

      </div>

      <!-- Center: Pro Omnibar Global Command Search (⌘K) -->
      <div class="relative flex-1 max-w-xl mx-2 hidden md:block">
        <div class="relative flex items-center">
          <span class="material-symbols-outlined absolute left-3.5 text-slate-400 text-lg pointer-events-none notranslate" translate="no">search</span>
          <input id="omnibar-input" type="text" placeholder="Search orders (#SH-8841), products, leads, agents... (⌘K)" class="w-full pl-10 pr-14 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] text-xs theme-heading placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-[#0c101d] transition-all" oninput="window.handleOmnibarSearch(this.value)" onfocus="window.handleOmnibarSearch(this.value)">
          <kbd class="absolute right-3 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-black/5 dark:bg-white/10 text-slate-400 border border-black/10 dark:border-white/10 pointer-events-none">⌘K</kbd>
        </div>

        <!-- Omnibar Live Results Dropdown -->
        <div id="omnibar-dropdown" class="hidden absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#0c101d] rounded-2xl border-2 border-black/10 dark:border-white/10 shadow-2xl p-3 space-y-2 z-50 max-h-96 overflow-y-auto custom-scroll animate-in fade-in zoom-in-95 duration-150">
          <div id="omnibar-results" class="space-y-1">
            <!-- Dynamically populated results -->
          </div>
        </div>
      </div>

      <!-- Right: Real-Time Telemetry, Typography Controller, Notifications, Locales, Theme, Profile -->
      <div class="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto">
        
        <!-- Live OMS / Swarm Latency Pill -->
        <div class="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-mono font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 whitespace-nowrap">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>12 Agents Active • 14ms OMS</span>
        </div>

        <!-- Interactive Font Type & Size Quick Controller Button -->
        <button onclick="window.openTypographyQuickPanel()" id="font-controller-btn" class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 transition-all cursor-pointer shadow-sm whitespace-nowrap" title="Customize Font Family & Display Scale">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">format_size</span>
          <span class="hidden lg:inline" id="active-font-badge">Space Grotesk (14px)</span>
          <span class="lg:hidden">Aa</span>
        </button>

        <!-- Live Notifications Popover Trigger -->
        <div class="relative">
          <button onclick="window.toggleNotificationsPopover()" id="seller-notifications-btn" class="relative w-8 h-8 rounded-xl text-xs font-semibold bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 hover:border-indigo-500/50 transition-all cursor-pointer shadow-sm flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-base notranslate" translate="no">notifications</span>
            <span id="notif-badge" class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[9px] font-bold text-white flex items-center justify-center">3</span>
          </button>

          <!-- Notifications Popover Menu -->
          <div id="seller-notifications-popover" class="hidden absolute top-full right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#0c101d] rounded-2xl border-2 border-black/10 dark:border-white/10 shadow-2xl p-4 space-y-3 z-50 animate-in fade-in zoom-in-95 duration-150">
            <div class="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/5">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-base text-indigo-500 notranslate" translate="no">bolt</span>
                <span class="text-xs font-bold theme-heading">Live Cockpit Alerts</span>
              </div>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-500/15 text-indigo-500">Real-Time Event Stream</span>
            </div>

            <div class="space-y-2 max-h-72 overflow-y-auto custom-scroll pr-1 text-xs">
              
              <div class="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/5 dark:border-white/5 space-y-1">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-emerald-500 flex items-center gap-1">
                    <span class="material-symbols-outlined text-xs notranslate" translate="no">check_circle</span>
                    COD Order #SH-8841 Verified
                  </span>
                  <span class="text-[10px] theme-muted font-mono">4m ago</span>
                </div>
                <p class="text-[11px] theme-body">Order Agent verified OTP for Aarav Kulkarni (Mumbai). BlueDart Air AWB generated.</p>
              </div>

              <div class="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/5 dark:border-white/5 space-y-1">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-indigo-500 flex items-center gap-1">
                    <span class="material-symbols-outlined text-xs notranslate" translate="no">mark_chat_read</span>
                    Cart Recovery Triggered
                  </span>
                  <span class="text-[10px] theme-muted font-mono">18m ago</span>
                </div>
                <p class="text-[11px] theme-body">Cart Recovery Agent dispatched WhatsApp nudge with NAMASTE5 code for ₹2,499 cart.</p>
              </div>

              <div class="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/5 dark:border-white/5 space-y-1">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-amber-500 flex items-center gap-1">
                    <span class="material-symbols-outlined text-xs notranslate" translate="no">local_shipping</span>
                    Shiprocket Courier Allocated
                  </span>
                  <span class="text-[10px] theme-muted font-mono">32m ago</span>
                </div>
                <p class="text-[11px] theme-body">Bengaluru Order #SH-8840 allocated to BlueDart Air • Scheduled pickup at 3:00 PM.</p>
              </div>

            </div>

            <div class="pt-2 border-t border-black/5 dark:border-white/5 flex items-center justify-between text-xs">
              <button onclick="document.getElementById('notif-badge').style.display='none'; window.sellerShowToast('All notifications marked as read', 'check_circle');" class="text-[11px] font-semibold text-indigo-500 hover:underline">Mark all read</button>
              <button onclick="window.toggleNotificationsPopover()" class="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">Dismiss</button>
            </div>
          </div>
        </div>

        <!-- Universal Language Selector -->
        <button onclick="window.openLanguageModal()" id="lang-btn" aria-label="Translate Website" class="flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-semibold bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 hover:border-indigo-500/50 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0">
          <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">translate</span>
          <span id="header-lang-label" class="inline-block max-w-[85px] sm:max-w-[100px] xl:max-w-[120px] truncate align-middle">English</span>
          <span id="lang-expand-icon" class="material-symbols-outlined text-xs theme-muted notranslate" translate="no">expand_more</span>
        </button>

        <!-- Auto-Detect Region & Currency -->
        <button onclick="window.openRegionModal()" id="region-btn" aria-label="Region and Currency" class="flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-mono font-semibold bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 hover:border-indigo-500/50 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0">
          <span id="header-flag" class="notranslate" translate="no">🇮🇳</span>
          <span id="header-currency-label" class="whitespace-nowrap notranslate" translate="no">INR ₹</span>
        </button>

        <!-- Working Theme Settings (Dark & Light Mode) -->
        <button onclick="window.toggleDarkMode()" id="mode-toggle-btn" aria-label="Toggle Theme Mode" class="w-8 h-8 rounded-xl text-xs font-semibold bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 hover:border-indigo-500/50 transition-all cursor-pointer shadow-sm flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-base notranslate" translate="no" id="mode-icon">light_mode</span>
        </button>

        <!-- Merchant Profile Avatar -->
        <div class="flex items-center gap-2 pl-2 border-l border-black/10 dark:border-white/10 shrink-0">
          <div class="relative cursor-pointer" onclick="window.openTypographyQuickPanel()" title="Priya Sharma (Store Owner)">
            <img alt="Priya profile" class="w-8 h-8 rounded-full border border-emerald-500/50 object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAMbP1LK4X8q4vybo4RUr7mgajjFsUIscUUfHfrFWyXksTjcqNCMyac4mRR4ohR1qUQ61po5XWAhnbjLhiVD3g9BlGMpCDVU7vt2H1tszbF2blEkG1xuS9ovGPqRc1R5qZRFSOlLe94M6wSyhUXCovhz0NANP6mWfl8xefNwrxgPyybszub8cfK-rkUD3NK7_sTbxNB4_MZicXLjkAX7FYLzvtJRqfL0T_247BlsMnsn6vtbldcTOWRlyPA-Qmlte-LNFutemRAVmA"/>
            <span class="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white dark:border-[#090D16] flex items-center justify-center text-[7px] text-white font-bold notranslate" translate="no">✓</span>
          </div>
        </div>

      </div>

    </div>
  </div>
</header>`;

html = html.slice(0, headerStart) + proHeader + html.slice(headerEnd);

// 4. Update Main Viewport margin to account for responsive sidebar
html = html.replace('class="ml-64 flex-1 flex flex-col min-w-0 bg-background"', 'class="ml-64 xl:ml-72 flex-1 flex flex-col min-w-0 bg-background transition-all"');

// 5. Inject the Pro Typography & Scale Modal / Popover + Auto Silent Sync Script at bottom
const typographyAndSyncScript = `
<!-- ========================================================================= -->
<!-- PRO TYPOGRAPHY & SCALE CONTROLLER MODAL (SILENT REALTIME SYNC)            -->
<!-- ========================================================================= -->
<div id="typography-quick-panel" class="fixed inset-0 z-[100000] hidden overflow-y-auto bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 transition-all duration-300">
  <div class="relative w-full max-w-2xl bg-white dark:bg-[#0c101d] rounded-3xl border-2 border-indigo-500/40 dark:border-indigo-500/30 shadow-2xl overflow-hidden p-6 sm:p-8 space-y-6 animate-in fade-in zoom-in-95 duration-200">
    
    <!-- Top Traffic Lights & Title -->
    <div class="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10">
      <div class="flex items-center gap-1.5 notranslate" translate="no">
        <span onclick="window.closeTypographyQuickPanel()" class="w-3 h-3 rounded-full bg-rose-500 cursor-pointer inline-block" title="Close"></span>
        <span class="w-3 h-3 rounded-full bg-amber-500 inline-block"></span>
        <span class="w-3 h-3 rounded-full bg-emerald-500 inline-block"></span>
      </div>
      <div class="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/15 text-indigo-500 border border-indigo-500/30">
        <span class="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
        <span>Real-Time Typography Engine</span>
      </div>
      <button onclick="window.closeTypographyQuickPanel()" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer">
        <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Header & Description -->
    <div class="flex items-center gap-3.5">
      <div class="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-500 text-2xl shrink-0 shadow-sm notranslate" translate="no">
        <span class="material-symbols-outlined text-2xl notranslate" translate="no">format_size</span>
      </div>
      <div>
        <h3 class="font-display font-black text-xl text-slate-900 dark:text-white tracking-tight">Storefront Typography &amp; Scale Studio</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Customize font families, display scaling, and letter spacing. Automatically saved to cloud in real time.</p>
      </div>
    </div>

    <!-- Dimension 1: Headline Font Family -->
    <div class="space-y-2">
      <label class="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider font-mono">1. Headline / Display Font</label>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        
        <button type="button" onclick="window.setStoreHeadlineFont('Space Grotesk')" class="font-headline-option p-2.5 rounded-xl border-2 border-indigo-500 bg-indigo-500/10 text-left transition-all cursor-pointer" data-font="Space Grotesk">
          <div class="text-xs font-bold text-slate-900 dark:text-white" style="font-family: 'Space Grotesk', sans-serif;">Space Grotesk</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Neo-Grotesque Tech</div>
        </button>

        <button type="button" onclick="window.setStoreHeadlineFont('Playfair Display')" class="font-headline-option p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:border-indigo-500/50 text-left transition-all cursor-pointer" data-font="Playfair Display">
          <div class="text-xs font-bold text-slate-900 dark:text-white" style="font-family: 'Playfair Display', serif;">Playfair Display</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Royal Heritage Luxe</div>
        </button>

        <button type="button" onclick="window.setStoreHeadlineFont('Plus Jakarta Sans')" class="font-headline-option p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:border-indigo-500/50 text-left transition-all cursor-pointer" data-font="Plus Jakarta Sans">
          <div class="text-xs font-bold text-slate-900 dark:text-white" style="font-family: 'Plus Jakarta Sans', sans-serif;">Plus Jakarta Sans</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Modern D2C Velocity</div>
        </button>

        <button type="button" onclick="window.setStoreHeadlineFont('Geist')" class="font-headline-option p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:border-indigo-500/50 text-left transition-all cursor-pointer" data-font="Geist">
          <div class="text-xs font-bold text-slate-900 dark:text-white" style="font-family: 'Geist', sans-serif;">Geist</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Clean Minimal Precision</div>
        </button>

        <button type="button" onclick="window.setStoreHeadlineFont('Outfit')" class="font-headline-option p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:border-indigo-500/50 text-left transition-all cursor-pointer" data-font="Outfit">
          <div class="text-xs font-bold text-slate-900 dark:text-white" style="font-family: 'Outfit', sans-serif;">Outfit</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Geometric Fresh</div>
        </button>

        <button type="button" onclick="window.setStoreHeadlineFont('Cinzel')" class="font-headline-option p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:border-indigo-500/50 text-left transition-all cursor-pointer" data-font="Cinzel">
          <div class="text-xs font-bold text-slate-900 dark:text-white" style="font-family: 'Cinzel', serif;">Cinzel</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Classical Artisan</div>
        </button>

        <button type="button" onclick="window.setStoreHeadlineFont('Inter')" class="font-headline-option p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:border-indigo-500/50 text-left transition-all cursor-pointer" data-font="Inter">
          <div class="text-xs font-bold text-slate-900 dark:text-white" style="font-family: 'Inter', sans-serif;">Inter</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Universal Crisp</div>
        </button>

        <button type="button" onclick="window.setStoreHeadlineFont('JetBrains Mono')" class="font-headline-option p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:border-indigo-500/50 text-left transition-all cursor-pointer" data-font="JetBrains Mono">
          <div class="text-xs font-bold text-slate-900 dark:text-white" style="font-family: 'JetBrains Mono', monospace;">JetBrains Mono</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Cyber Monospace</div>
        </button>

      </div>
    </div>

    <!-- Dimension 2: Body Font Family -->
    <div class="space-y-2">
      <label class="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider font-mono">2. Body / Content Font</label>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button type="button" onclick="window.setStoreBodyFont('Geist')" class="font-body-option p-2.5 rounded-xl border-2 border-indigo-500 bg-indigo-500/10 text-left transition-all cursor-pointer" data-font="Geist">
          <div class="text-xs font-bold text-slate-900 dark:text-white">Geist (Modern)</div>
        </button>
        <button type="button" onclick="window.setStoreBodyFont('Inter')" class="font-body-option p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:border-indigo-500/50 text-left transition-all cursor-pointer" data-font="Inter">
          <div class="text-xs font-bold text-slate-900 dark:text-white">Inter (Neutral)</div>
        </button>
        <button type="button" onclick="window.setStoreBodyFont('Plus Jakarta Sans')" class="font-body-option p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:border-indigo-500/50 text-left transition-all cursor-pointer" data-font="Plus Jakarta Sans">
          <div class="text-xs font-bold text-slate-900 dark:text-white">Plus Jakarta</div>
        </button>
        <button type="button" onclick="window.setStoreBodyFont('Outfit')" class="font-body-option p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:border-indigo-500/50 text-left transition-all cursor-pointer" data-font="Outfit">
          <div class="text-xs font-bold text-slate-900 dark:text-white">Outfit (Warm)</div>
        </button>
      </div>
    </div>

    <!-- Dimension 3: Display Scale & Font Size -->
    <div class="space-y-2">
      <div class="flex items-center justify-between">
        <label class="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider font-mono">3. Font Size &amp; Display Scale</label>
        <span id="current-scale-display" class="text-xs font-mono font-bold text-indigo-500">14px (Standard)</span>
      </div>
      <div class="grid grid-cols-5 gap-2">
        <button type="button" onclick="window.setStoreFontScale('13px', 'Compact')" class="font-scale-btn p-2 rounded-xl border border-black/10 dark:border-white/10 text-center text-xs font-mono font-bold hover:border-indigo-500 transition-all cursor-pointer" data-scale="13px">13px<br><span class="text-[9px] font-normal text-slate-400">Compact</span></button>
        <button type="button" onclick="window.setStoreFontScale('14px', 'Standard')" class="font-scale-btn p-2 rounded-xl border-2 border-indigo-500 bg-indigo-500/10 text-center text-xs font-mono font-bold transition-all cursor-pointer" data-scale="14px">14px<br><span class="text-[9px] font-normal text-indigo-400">Standard</span></button>
        <button type="button" onclick="window.setStoreFontScale('15px', 'Balanced')" class="font-scale-btn p-2 rounded-xl border border-black/10 dark:border-white/10 text-center text-xs font-mono font-bold hover:border-indigo-500 transition-all cursor-pointer" data-scale="15px">15px<br><span class="text-[9px] font-normal text-slate-400">Balanced</span></button>
        <button type="button" onclick="window.setStoreFontScale('16px', 'Comfortable')" class="font-scale-btn p-2 rounded-xl border border-black/10 dark:border-white/10 text-center text-xs font-mono font-bold hover:border-indigo-500 transition-all cursor-pointer" data-scale="16px">16px<br><span class="text-[9px] font-normal text-slate-400">Comfortable</span></button>
        <button type="button" onclick="window.setStoreFontScale('18px', 'Large')" class="font-scale-btn p-2 rounded-xl border border-black/10 dark:border-white/10 text-center text-xs font-mono font-bold hover:border-indigo-500 transition-all cursor-pointer" data-scale="18px">18px<br><span class="text-[9px] font-normal text-slate-400">Large</span></button>
      </div>
    </div>

    <!-- Live Specimen Card -->
    <div class="p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-2">
      <div class="flex items-center justify-between text-[10px] font-mono theme-muted">
        <span>LIVE SPECIMEN CANVAS</span>
        <span class="text-emerald-500 font-bold">Auto-Sync Active ✓</span>
      </div>
      <h4 id="preview-headline" class="text-lg sm:text-xl font-bold theme-heading leading-tight" style="font-family: var(--font-display);">Timeless Indian Craftsmanship</h4>
      <p id="preview-body" class="text-xs theme-body leading-relaxed" style="font-family: var(--font-body);">Handcrafted pure brass decor directly from multigenerational Varanasi smiths. Verified 4.96 ★ Quality SLA.</p>
      <div class="flex items-center gap-3 pt-1 text-xs font-mono">
        <span class="text-emerald-500 font-bold">₹4,200</span>
        <span class="text-slate-400">18.4% Net Margin</span>
      </div>
    </div>

    <!-- Footer Action Buttons -->
    <div class="flex items-center justify-between pt-2 border-t border-black/10 dark:border-white/10">
      <button type="button" onclick="window.resetStoreTypography()" class="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-all cursor-pointer">Reset Defaults</button>
      <button type="button" onclick="window.closeTypographyQuickPanel()" class="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer flex items-center gap-1.5">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">check</span>
        <span>Done &amp; Keep Synced</span>
      </button>
    </div>

  </div>
</div>

<!-- ========================================================================= -->
<!-- REAL-TIME COCKPIT CLIENT ENGINE (OMNIBAR, STORE SWITCHER, TYPOGRAPHY)     -->
<!-- ========================================================================= -->
<script>
(function() {
  let currentStoreId = 'store_artisan_01';
  let registeredStoresCatalog = [];

  let currentHeadlineFont = 'Space Grotesk';
  let currentBodyFont = 'Geist';
  let currentFontScale = '14px';
  let currentLetterSpacing = '-0.015em';

  // 1. Omnibar Search & Command Handler
  const sampleSearchItems = [
    { type: 'Order', title: 'Order #SH-8841 • Aarav Kulkarni', subtitle: 'Mumbai, MH (400050) • Jaipuri Blue Pottery Vase', link: '#orders-section' },
    { type: 'Order', title: 'Order #SH-8840 • Deepa Nair', subtitle: 'Bengaluru, KA (560034) • Handwoven Pashmina Shawl', link: '#orders-section' },
    { type: 'Lead', title: 'Priya Ananya • WhatsApp Business', subtitle: 'Wants customized Brass Diya set 10pcs for Diwali', link: '#social-crm-section' },
    { type: 'Lead', title: 'Vikram Mehta • Instagram Direct', subtitle: 'Inquired about Kashmiri Silk Saree bulk pricing', link: '#social-crm-section' },
    { type: 'Product', title: 'Royal Peacock Brass Diya (12 Inch)', subtitle: 'SKU: PROD_DIYA_01 • Price: ₹2,499 • Stock: 48', link: '/product/prod_diya_01' },
    { type: 'Agent', title: 'Product Agent • Vernacular SEO', subtitle: 'Output: 28 descriptions today • Ready', link: '#agent-grid' },
    { type: 'Agent', title: 'Cart Recovery Agent', subtitle: 'Recovered ₹32,600 this week via WhatsApp', link: '#agent-grid' },
    { type: 'Studio', title: '20-Themes Studio', subtitle: 'Switch to Neo-Brutalist, Cyberpunk, or Royal Jaipur Luxe', link: '/seller/themes' },
    { type: 'Studio', title: 'Typography Studio', subtitle: 'Custom headline, body, and monospace font scale', link: '/seller/typography' },
    { type: 'Ranking', title: 'Store Ranking Leaderboard', subtitle: 'Top 12 Pan-India performance leaderboard', link: '/store-ranking' }
  ];

  window.handleOmnibarSearch = function(val) {
    const dropdown = document.getElementById('omnibar-dropdown');
    const container = document.getElementById('omnibar-results');
    if (!dropdown || !container) return;

    const query = (val || '').trim().toLowerCase();
    if (!query) {
      // Show default suggestions
      renderOmnibarResults(sampleSearchItems.slice(0, 5));
      dropdown.classList.remove('hidden');
      return;
    }

    const filtered = sampleSearchItems.filter(item => 
      item.title.toLowerCase().includes(query) ||
      item.subtitle.toLowerCase().includes(query) ||
      item.type.toLowerCase().includes(query)
    );

    renderOmnibarResults(filtered);
    dropdown.classList.remove('hidden');
  };

  function renderOmnibarResults(items) {
    const container = document.getElementById('omnibar-results');
    if (!container) return;
    if (items.length === 0) {
      container.innerHTML = '<div class="p-3 text-center text-xs theme-muted">No matching orders, products, or leads found.</div>';
      return;
    }
    container.innerHTML = items.map(item => \`
      <a href="\${item.link}" onclick="document.getElementById('omnibar-dropdown').classList.add('hidden')" class="flex items-center justify-between p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors group">
        <div class="min-w-0 pr-2">
          <div class="text-xs font-bold theme-heading group-hover:text-indigo-500 truncate flex items-center gap-1.5">
            <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-black/5 dark:bg-white/10 text-slate-400">\${item.type}</span>
            <span>\${item.title}</span>
          </div>
          <div class="text-[11px] theme-muted truncate">\${item.subtitle}</div>
        </div>
        <span class="material-symbols-outlined text-xs text-slate-400 group-hover:text-indigo-500 shrink-0 notranslate" translate="no">arrow_forward</span>
      </a>
    \`).join('');
  }

  // Close omnibar on outside click
  document.addEventListener('click', function(e) {
    const omnibar = document.getElementById('omnibar-input');
    const dropdown = document.getElementById('omnibar-dropdown');
    if (dropdown && !dropdown.contains(e.target) && e.target !== omnibar) {
      dropdown.classList.add('hidden');
    }
  });

  // Global hotkey ⌘K / Ctrl+K
  document.addEventListener('keydown', function(e) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      const input = document.getElementById('omnibar-input');
      if (input) {
        input.focus();
        window.handleOmnibarSearch(input.value);
      }
    }
    if (e.key === 'Escape') {
      const dropdown = document.getElementById('omnibar-dropdown');
      if (dropdown) dropdown.classList.add('hidden');
      window.closeTypographyQuickPanel();
      const storeDropdown = document.getElementById('store-switcher-dropdown');
      if (storeDropdown) storeDropdown.classList.add('hidden');
      const notifPopover = document.getElementById('seller-notifications-popover');
      if (notifPopover) notifPopover.classList.add('hidden');
    }
  });

  // 2. Store Switcher Dropdown
  window.toggleStoreSwitcherDropdown = function() {
    const dd = document.getElementById('store-switcher-dropdown');
    if (dd) dd.classList.toggle('hidden');
  };

  window.toggleNotificationsPopover = function() {
    const pop = document.getElementById('seller-notifications-popover');
    if (pop) pop.classList.toggle('hidden');
  };

  // Silently fetch registered stores
  async function fetchStoresCatalog() {
    try {
      const res = await fetch('/api/seller/stores');
      const data = await res.json();
      if (data && data.stores && data.stores.length > 0) {
        registeredStoresCatalog = data.stores;
        populateStoreSwitcherList(registeredStoresCatalog);
      }
    } catch (e) {
      console.warn('Could not fetch /api/seller/stores, using fallback list');
      fallbackStoresCatalog();
    }
  }

  function fallbackStoresCatalog() {
    registeredStoresCatalog = [
      { id: 'store_artisan_01', name: 'ArtisanCrafts by Priya', slug: 'artisancrafts', category: 'Heritage Crafts', icon: '🏺', rating: 4.96 },
      { id: 'store_apex_02', name: 'Apex Kinetic Footwear', slug: 'apex-kinetic', category: 'Streetwear', icon: '⚡', rating: 4.92 },
      { id: 'store_lumina_03', name: 'Lumina Spatial Acoustics', slug: 'lumina-sound', category: 'Spatial Tech', icon: '🎧', rating: 4.95 },
      { id: 'store_botanica_04', name: 'Botanica Organics Skincare', slug: 'botanica-organics', category: 'Ayurveda & Botanicals', icon: '🌿', rating: 4.97 },
      { id: 'store_coffee_05', name: 'Blue Tokai Craft Roasters', slug: 'blue-tokai', category: 'Artisan Coffee', icon: '☕', rating: 4.94 },
      { id: 'store_kashi_06', name: 'Kashi Banarasi Handloom', slug: 'kashi-handloom', category: 'Heritage Textiles', icon: '🧵', rating: 4.98 },
      { id: 'store_himalayan_07', name: 'Himalayan Nectar Apiaries', slug: 'himalayan-nectar', category: 'Artisan Gourmet', icon: '🍯', rating: 4.91 },
      { id: 'store_zaviar_08', name: 'Zaviar Fine Jewelry', slug: 'zaviar-jewelry', category: 'Fine Jewelry', icon: '💎', rating: 4.99 },
      { id: 'store_chola_09', name: 'Chola Spice Co. & Terroir', slug: 'chola-spices', category: 'Artisan Spices', icon: '🌶️', rating: 4.93 },
      { id: 'store_vedic_10', name: 'Vedic Clay & Terracotta Living', slug: 'vedic-clay', category: 'Heritage Crafts', icon: '🪴', rating: 4.89 },
      { id: 'store_dhaba_11', name: 'Amritsar Heritage Pickles', slug: 'amritsar-pickles', category: 'Artisan Gourmet', icon: '🍲', rating: 4.92 },
      { id: 'store_satva_12', name: 'Satva Pure Organics & A2 Ghee', slug: 'satva-organics', category: 'Ayurveda & Wellness', icon: '🪔', rating: 4.96 }
    ];
    populateStoreSwitcherList(registeredStoresCatalog);
  }

  function populateStoreSwitcherList(stores) {
    const list = document.getElementById('store-switcher-list');
    if (!list) return;
    list.innerHTML = stores.map(s => \`
      <div class="flex items-center justify-between p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors \${s.id === currentStoreId ? 'bg-indigo-500/10 border border-indigo-500/30' : ''}">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="text-base shrink-0 notranslate" translate="no">\${s.icon || '🛍️'}</span>
          <div class="min-w-0">
            <div class="text-xs font-bold theme-heading truncate">\${s.name}</div>
            <div class="text-[10px] theme-muted truncate">\${s.category || 'General'} • ★ \${s.rating || (s.feedback ? s.feedback.overallScore : 4.95)}</div>
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button onclick="window.switchCockpitStore('\${s.id}', '\${s.name}', '\${s.slug}', '\${s.icon || '🛍️'}')" class="px-2 py-1 text-[10px] font-bold text-indigo-500 hover:bg-indigo-500/15 rounded-lg transition-colors cursor-pointer">
            Select
          </button>
          <a href="/store/\${s.slug}" target="_blank" class="p-1 text-slate-400 hover:text-emerald-500 transition-colors" title="Visit Live Storefront">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">open_in_new</span>
          </a>
        </div>
      </div>
    \`).join('');
  }

  window.switchCockpitStore = function(id, name, slug, icon) {
    currentStoreId = id;
    const headerName = document.getElementById('header-store-name');
    if (headerName) headerName.textContent = name;
    const sidebarName = document.getElementById('sidebar-store-name');
    if (sidebarName) sidebarName.textContent = name;
    const visitBtn = document.getElementById('header-visit-store-btn');
    if (visitBtn) visitBtn.href = '/store/' + slug;

    // Close switcher
    const dd = document.getElementById('store-switcher-dropdown');
    if (dd) dd.classList.add('hidden');

    if (window.sellerShowToast) {
      window.sellerShowToast(\`Switched cockpit context to \${name}\`, 'storefront');
    }

    // Silently fetch store typography
    fetchStoreTypography(id);
  };

  // 3. Real-Time Typography Engine (Silent Fetch & Persist)
  window.openTypographyQuickPanel = function() {
    const panel = document.getElementById('typography-quick-panel');
    if (panel) panel.classList.remove('hidden');
  };

  window.closeTypographyQuickPanel = function() {
    const panel = document.getElementById('typography-quick-panel');
    if (panel) panel.classList.add('hidden');
  };

  window.setStoreHeadlineFont = function(fontName) {
    currentHeadlineFont = fontName;
    applyTypographyToDOM();
    updateTypographyUISelection();
    saveTypographySilently();
  };

  window.setStoreBodyFont = function(fontName) {
    currentBodyFont = fontName;
    applyTypographyToDOM();
    updateTypographyUISelection();
    saveTypographySilently();
  };

  window.setStoreFontScale = function(scale, label) {
    currentFontScale = scale;
    applyTypographyToDOM();
    const display = document.getElementById('current-scale-display');
    if (display) display.textContent = \`\${scale} (\${label})\`;
    updateTypographyUISelection();
    saveTypographySilently();
  };

  window.resetStoreTypography = function() {
    currentHeadlineFont = 'Space Grotesk';
    currentBodyFont = 'Geist';
    currentFontScale = '14px';
    currentLetterSpacing = '-0.015em';
    applyTypographyToDOM();
    updateTypographyUISelection();
    saveTypographySilently();
  };

  function applyTypographyToDOM() {
    document.documentElement.style.setProperty('--font-display', \`"\${currentHeadlineFont}", sans-serif\`);
    document.documentElement.style.setProperty('--font-body', \`"\${currentBodyFont}", sans-serif\`);
    document.documentElement.style.setProperty('--font-scale', currentFontScale);
    document.documentElement.style.setProperty('--letter-spacing', currentLetterSpacing);
    document.body.style.fontFamily = \`"\${currentBodyFont}", sans-serif\`;
    document.body.style.fontSize = currentFontScale;

    // Update active font pill in header
    const fontBadge = document.getElementById('active-font-badge');
    if (fontBadge) fontBadge.textContent = \`\${currentHeadlineFont} (\${currentFontScale})\`;

    // Update preview canvas inside panel
    const prevH = document.getElementById('preview-headline');
    if (prevH) prevH.style.fontFamily = \`"\${currentHeadlineFont}", sans-serif\`;
    const prevB = document.getElementById('preview-body');
    if (prevB) prevB.style.fontFamily = \`"\${currentBodyFont}", sans-serif\`;
  }

  function updateTypographyUISelection() {
    document.querySelectorAll('.font-headline-option').forEach(btn => {
      const f = btn.getAttribute('data-font');
      if (f === currentHeadlineFont) {
        btn.classList.add('border-indigo-500', 'bg-indigo-500/10', 'border-2');
        btn.classList.remove('border-black/10', 'dark:border-white/10');
      } else {
        btn.classList.remove('border-indigo-500', 'bg-indigo-500/10', 'border-2');
        btn.classList.add('border-black/10', 'dark:border-white/10');
      }
    });

    document.querySelectorAll('.font-body-option').forEach(btn => {
      const f = btn.getAttribute('data-font');
      if (f === currentBodyFont) {
        btn.classList.add('border-indigo-500', 'bg-indigo-500/10', 'border-2');
        btn.classList.remove('border-black/10', 'dark:border-white/10');
      } else {
        btn.classList.remove('border-indigo-500', 'bg-indigo-500/10', 'border-2');
        btn.classList.add('border-black/10', 'dark:border-white/10');
      }
    });

    document.querySelectorAll('.font-scale-btn').forEach(btn => {
      const s = btn.getAttribute('data-scale');
      if (s === currentFontScale) {
        btn.classList.add('border-indigo-500', 'bg-indigo-500/10', 'border-2');
        btn.classList.remove('border-black/10', 'dark:border-white/10');
      } else {
        btn.classList.remove('border-indigo-500', 'bg-indigo-500/10', 'border-2');
        btn.classList.add('border-black/10', 'dark:border-white/10');
      }
    });
  }

  // Silent realtime persist to API and localStorage
  async function saveTypographySilently() {
    const payload = {
      headlineFont: currentHeadlineFont,
      bodyFont: currentBodyFont,
      fontScale: currentFontScale,
      letterSpacing: currentLetterSpacing
    };
    try {
      localStorage.setItem('sellerhub_typography', JSON.stringify(payload));
      await fetch(\`/api/seller/\${currentStoreId}/typography\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (window.sellerShowToast) {
        window.sellerShowToast(\`Typography Applied: \${currentHeadlineFont} • \${currentFontScale}\`, 'format_size');
      }
    } catch (e) {
      console.warn('Silent typography sync error (using local storage):', e);
    }
  }

  // Silent fetch on load
  async function fetchStoreTypography(storeId) {
    try {
      const res = await fetch(\`/api/seller/\${storeId}/typography\`);
      const data = await res.json();
      if (data && data.typography) {
        const t = data.typography;
        if (t.headlineFont) currentHeadlineFont = t.headlineFont;
        if (t.bodyFont) currentBodyFont = t.bodyFont;
        if (t.fontScale) currentFontScale = t.fontScale;
        if (t.letterSpacing) currentLetterSpacing = t.letterSpacing;
        applyTypographyToDOM();
        updateTypographyUISelection();
        return;
      }
    } catch (e) {
      console.warn('Could not fetch remote typography, reading localStorage');
    }

    const saved = localStorage.getItem('sellerhub_typography');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.headlineFont) currentHeadlineFont = parsed.headlineFont;
        if (parsed.bodyFont) currentBodyFont = parsed.bodyFont;
        if (parsed.fontScale) currentFontScale = parsed.fontScale;
        if (parsed.letterSpacing) currentLetterSpacing = parsed.letterSpacing;
      } catch (e) {}
    }
    applyTypographyToDOM();
    updateTypographyUISelection();
  }

  // DOM ready init
  document.addEventListener('DOMContentLoaded', function() {
    fetchStoresCatalog();
    fetchStoreTypography(currentStoreId);
  });

})();
</script>
`;

// Insert the script right before </body>
html = html.replace('</body></html>', typographyAndSyncScript + '\n</body></html>');

fs.writeFileSync(targetPath, html, 'utf8');
console.log('✓ Successfully enhanced stitch-designs/seller_dashboard.html with pro modern header, sidebar, omnibar, store switcher, and silent typography engine!');

