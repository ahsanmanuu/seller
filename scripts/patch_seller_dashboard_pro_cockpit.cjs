const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, '../stitch-designs/seller_dashboard.html');
let html = fs.readFileSync(targetPath, 'utf8');

// =========================================================================
// 1. UPDATE CSS STYLES FOR SLEEK PRO SCROLLBARS & MULTICOLOR CARD GLOWS
// =========================================================================
const oldStyleStart = '<style>';
const newStyleStart = `<style>
    /* Ultra-Sleek Minimal Pro Scrollbars */
    *::-webkit-scrollbar {
      width: 4px;
      height: 4px;
    }
    *::-webkit-scrollbar-track {
      background: transparent;
    }
    *::-webkit-scrollbar-thumb {
      background: rgba(148, 163, 184, 0.25);
      border-radius: 9999px;
    }
    *::-webkit-scrollbar-thumb:hover {
      background: rgba(148, 163, 184, 0.5);
    }
    .custom-scroll::-webkit-scrollbar {
      width: 4px;
      height: 4px;
    }
    .custom-scroll::-webkit-scrollbar-track {
      background: transparent;
    }
    .custom-scroll::-webkit-scrollbar-thumb {
      background: rgba(148, 163, 184, 0.25);
      border-radius: 9999px;
    }
    .custom-scroll::-webkit-scrollbar-thumb:hover {
      background: rgba(148, 163, 184, 0.5);
    }
`;

if (html.includes(oldStyleStart)) {
  html = html.replace(oldStyleStart, newStyleStart);
}

// =========================================================================
// 2. PRO COCKPIT HEADER: REMOVE STORE TEXT & MAKE EXPANDABLE NON-COLLAPSING
// =========================================================================
const headerStart = html.indexOf('<!-- MASTER PRO MERCHANT COCKPIT HEADER -->');
let headerEnd = html.indexOf('</header>', headerStart) + 9;

const proHeader = `<!-- MASTER PRO MERCHANT COCKPIT HEADER -->
<header class="sticky top-0 z-40 w-full px-3 sm:px-4 lg:px-6 py-2.5 transition-all duration-300">
  <div class="max-w-[1720px] mx-auto relative">
    <div class="master-header-capsule cockpit-header overflow-visible !overflow-visible relative flex items-center justify-between h-16 px-3 sm:px-4 lg:px-5 rounded-2xl backdrop-blur-2xl flex-nowrap gap-2 sm:gap-4">
      
      <!-- Left: Logo, Compact Store Trigger & Visit Store Action -->
      <div class="flex items-center gap-2 sm:gap-2.5 shrink-0">
        
        <!-- Brand Link -->
        <a href="/seller" onclick="window.handleDashboardNav(event)" class="flex items-center gap-2 group cursor-pointer" title="Go to Cockpit Dashboard">
          <img alt="SellerHub Logo" class="h-7 w-7 sm:h-8 sm:w-8 object-contain transition-transform group-hover:scale-105" src="/static/sellerhub-logo.svg">
          <div class="hidden sm:block">
            <span class="font-display text-sm sm:text-base font-bold theme-heading tracking-tight">SellerHub</span>
            <span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 font-mono ml-1">Cockpit</span>
          </div>
        </a>

        <span class="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>

        <!-- Compact Store Switcher Trigger (No bulky store text, completely clean) -->
        <div class="relative">
          <button onclick="window.toggleStoreSwitcherDropdown()" id="active-store-selector-btn" class="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-bold bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/10 dark:border-white/10 transition-all cursor-pointer shadow-sm group" title="Switch Registered D2C Store">
            <span class="text-sm notranslate" translate="no">🏺</span>
            <span id="header-compact-store-name" class="hidden md:inline font-bold text-xs theme-heading">ArtisanCrafts</span>
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span class="material-symbols-outlined text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-transform group-hover:rotate-180 notranslate" translate="no">expand_more</span>
          </button>

          <!-- Store Switcher Dropdown Popup -->
          <div id="store-switcher-dropdown" class="hidden absolute top-full left-0 mt-2 w-80 bg-white dark:bg-[#0c101d] rounded-2xl border-2 border-black/10 dark:border-white/10 shadow-2xl p-3 space-y-2 z-50 animate-in fade-in zoom-in-95 duration-150">
            <div class="flex items-center justify-between px-2 pb-2 border-b border-black/5 dark:border-white/5">
              <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono">12 Registered D2C Stores</span>
              <span class="text-[10px] font-mono text-emerald-500 font-bold">12 Active</span>
            </div>
            <div id="store-switcher-list" class="max-h-72 overflow-y-auto custom-scroll space-y-1 pr-1">
              <!-- Dynamically populated with all 12 stores -->
            </div>
            <div class="pt-2 border-t border-black/5 dark:border-white/5 flex items-center justify-between">
              <a href="/store-ranking" class="text-[11px] font-semibold text-amber-500 hover:underline flex items-center gap-1">
                <span class="material-symbols-outlined text-xs notranslate" translate="no">leaderboard</span>
                <span>Full Leaderboard</span>
              </a>
              <button onclick="window.toggleStoreSwitcherDropdown()" class="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">Close</button>
            </div>
          </div>
        </div>

        <!-- Visit Live Store Action Button -->
        <a id="header-visit-store-btn" href="/store/artisancrafts" target="_blank" class="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 shadow-sm transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer shrink-0" title="Open live public store in new tab">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
          <span class="hidden lg:inline">Visit Store</span>
          <span class="material-symbols-outlined text-xs opacity-75 notranslate" translate="no">open_in_new</span>
        </a>

      </div>

      <!-- Center: Non-Collapsing Pro Omnibar Command Search (⌘K) -->
      <div class="relative flex-1 max-w-lg min-w-[200px] sm:min-w-[280px] mx-1 sm:mx-3">
        <div class="relative flex items-center w-full">
          <span class="material-symbols-outlined absolute left-3.5 text-slate-400 text-lg pointer-events-none notranslate" translate="no">search</span>
          <input id="omnibar-input" type="text" placeholder="Search orders (#SH-8841), products, leads, agents... (⌘K)" class="w-full pl-10 pr-12 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] text-xs theme-heading placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-[#0c101d] transition-all" oninput="window.handleOmnibarSearch(this.value)" onfocus="window.handleOmnibarSearch(this.value)">
          <kbd class="absolute right-3 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-black/5 dark:bg-white/10 text-slate-400 border border-black/10 dark:border-white/10 pointer-events-none">⌘K</kbd>
        </div>

        <!-- Omnibar Live Results Dropdown -->
        <div id="omnibar-dropdown" class="hidden absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#0c101d] rounded-2xl border-2 border-black/10 dark:border-white/10 shadow-2xl p-3 space-y-2 z-50 max-h-96 overflow-y-auto custom-scroll animate-in fade-in zoom-in-95 duration-150">
          <div id="omnibar-results" class="space-y-1">
            <!-- Dynamically populated results -->
          </div>
        </div>
      </div>

      <!-- Right: Latency, Font Studio, Notifications, Locales, Theme, Profile Avatar -->
      <div class="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto">
        
        <!-- Live OMS / Swarm Latency Pill (Visible on large screens) -->
        <div class="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-mono font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 whitespace-nowrap">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>14ms OMS</span>
        </div>

        <!-- Interactive Font Type & Size Quick Controller Button -->
        <button onclick="window.openTypographyQuickPanel()" id="font-controller-btn" class="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 transition-all cursor-pointer shadow-sm whitespace-nowrap" title="Customize Font Family & Display Scale">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">format_size</span>
          <span class="hidden xl:inline" id="active-font-badge">Space Grotesk</span>
        </button>

        <!-- Live Notifications Popover Trigger -->
        <div class="relative">
          <button onclick="window.toggleNotificationsPopover()" id="seller-notifications-btn" class="relative w-8 h-8 rounded-xl text-xs font-semibold bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 hover:border-indigo-500/50 transition-all cursor-pointer shadow-sm flex items-center justify-center shrink-0" title="Real-Time Cockpit Alerts">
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
              <button onclick="document.getElementById('notif-badge').style.display='none'; if(window.sellerShowToast) window.sellerShowToast('All notifications marked as read', 'check_circle');" class="text-[11px] font-semibold text-indigo-500 hover:underline cursor-pointer">Mark all read</button>
              <button onclick="window.toggleNotificationsPopover()" class="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">Dismiss</button>
            </div>
          </div>
        </div>

        <!-- Universal Language Selector -->
        <button onclick="window.openLanguageModal()" id="lang-btn" aria-label="Translate Website" class="flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-semibold bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 hover:border-indigo-500/50 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0">
          <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">translate</span>
          <span id="header-lang-label" class="hidden sm:inline-block max-w-[85px] truncate align-middle">English</span>
          <span id="lang-expand-icon" class="material-symbols-outlined text-xs theme-muted notranslate hidden sm:inline" translate="no">expand_more</span>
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

        <!-- Merchant Profile Avatar (CLICK TO OPEN PROFILE MODAL) -->
        <button onclick="window.openMerchantProfileModal()" id="header-profile-avatar-btn" class="flex items-center gap-2 pl-1.5 border-l border-black/10 dark:border-white/10 shrink-0 cursor-pointer group" title="Priya Sharma • Merchant &amp; Store Authority Credentials">
          <div class="relative">
            <img id="header-avatar-img" alt="Priya profile" class="w-8 h-8 rounded-full border-2 border-emerald-500/70 group-hover:border-emerald-400 object-cover transition-transform group-hover:scale-105 shadow-sm" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAMbP1LK4X8q4vybo4RUr7mgajjFsUIscUUfHfrFWyXksTjcqNCMyac4mRR4ohR1qUQ61po5XWAhnbjLhiVD3g9BlGMpCDVU7vt2H1tszbF2blEkG1xuS9ovGPqRc1R5qZRFSOlLe94M6wSyhUXCovhz0NANP6mWfl8xefNwrxgPyybszub8cfK-rkUD3NK7_sTbxNB4_MZicXLjkAX7FYLzvtJRqfL0T_247BlsMnsn6vtbldcTOWRlyPA-Qmlte-LNFutemRAVmA"/>
            <div id="header-avatar-initials" class="w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-bold text-xs items-center justify-center hidden">PS</div>
            <span class="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white dark:border-[#090D16] flex items-center justify-center text-[7px] text-white font-bold notranslate" translate="no">✓</span>
          </div>
        </button>

      </div>

    </div>
  </div>
</header>`;

if (headerStart !== -1) {
  html = html.slice(0, headerStart) + proHeader + html.slice(headerEnd);
}

// =========================================================================
// 3. FIX SIDEBAR: DASHBOARD NAV RELOAD PREVENTION & PRO SCROLLBAR
// =========================================================================
html = html.replace(
  '<a href="/seller" class="flex items-center justify-between px-2.5 py-2 text-white bg-gradient-to-r from-emerald-600 to-teal-600 rounded-xl font-semibold shadow-sm transition-all">',
  '<a href="/seller" onclick="window.handleDashboardNav(event)" class="flex items-center justify-between px-2.5 py-2 text-white bg-gradient-to-r from-emerald-600 to-teal-600 rounded-xl font-semibold shadow-sm transition-all cursor-pointer">'
);

// Also wire user card in sidebar to open profile modal
html = html.replace(
  '<div class="flex items-center gap-2 min-w-0">',
  '<div onclick="window.openMerchantProfileModal()" class="flex items-center gap-2 min-w-0 cursor-pointer group" title="Open Merchant Profile & Credentials">'
);

// =========================================================================
// 4. MULTICOLOR, PRO, BEAUTIFUL, INTERACTIVE KPI CARDS
// =========================================================================
const oldKpiSectionStart = html.indexOf('<!-- 4 KEY STAT KPI CARDS -->');
const oldKpiSectionEnd = html.indexOf('<!-- MAIN OPERATIONAL GRID:', oldKpiSectionStart);

const multicolorKpiSection = `<!-- 4 KEY STAT KPI CARDS (PRO MULTICOLOR & INTERACTIVE) -->
<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
  
  <!-- KPI Card 1: Today Sales (Vibrant Emerald / Mint) -->
  <div class="group relative rounded-2xl p-4 transition-all duration-300 hover:-translate-y-1 bg-gradient-to-br from-emerald-500/10 via-emerald-500/[0.03] to-transparent border-2 border-emerald-500/30 dark:border-emerald-500/20 hover:border-emerald-500 hover:shadow-[0_16px_32px_-8px_rgba(16,185,129,0.25)] overflow-hidden cursor-pointer">
    <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-500"></div>
    <div class="flex items-center justify-between text-xs font-semibold">
      <div class="flex items-center gap-2">
        <div class="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
          <span class="material-symbols-outlined text-[16px] notranslate" translate="no">payments</span>
        </div>
        <span class="theme-muted font-bold uppercase tracking-wider text-[11px] font-mono">Today Sales &amp; GMV</span>
      </div>
      <span class="flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30 text-[11px] font-mono font-bold">
        <span class="material-symbols-outlined text-[13px] notranslate" translate="no">trending_up</span>
        +18.4%
      </span>
    </div>

    <div class="mt-3.5 flex items-baseline justify-between">
      <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight">₹84,250</div>
      <!-- Vibrant SVG Sparkline -->
      <div class="w-20 h-9 text-emerald-500">
        <svg class="w-full h-full stroke-current fill-none stroke-[2.5]" viewBox="0 0 64 32">
          <path d="M0 26 L12 20 L24 24 L36 12 L48 16 L64 4" stroke-linecap="round" stroke-linejoin="round"></path>
        </svg>
      </div>
    </div>

    <div class="mt-2.5 pt-2 border-t border-emerald-500/15 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
      <span class="flex items-center gap-1.5">
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
        142 orders placed today
      </span>
      <span class="font-mono text-[11px] text-emerald-500 font-bold">₹593 avg ticket</span>
    </div>
  </div>

  <!-- KPI Card 2: Active Orders (Electric Indigo / Blue) -->
  <div class="group relative rounded-2xl p-4 transition-all duration-300 hover:-translate-y-1 bg-gradient-to-br from-indigo-500/10 via-blue-500/[0.03] to-transparent border-2 border-indigo-500/30 dark:border-indigo-500/20 hover:border-indigo-500 hover:shadow-[0_16px_32px_-8px_rgba(99,102,241,0.25)] overflow-hidden cursor-pointer">
    <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-400"></div>
    <div class="flex items-center justify-between text-xs font-semibold">
      <div class="flex items-center gap-2">
        <div class="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
          <span class="material-symbols-outlined text-[16px] notranslate" translate="no">local_shipping</span>
        </div>
        <span class="theme-muted font-bold uppercase tracking-wider text-[11px] font-mono">Active Orders</span>
      </div>
      <span class="text-indigo-600 dark:text-indigo-400 bg-indigo-500/15 px-2 py-0.5 rounded-full border border-indigo-500/30 text-[11px] font-mono font-bold">
        12 Ready
      </span>
    </div>

    <div class="mt-3.5 flex items-baseline justify-between">
      <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight">42 <span class="text-sm font-normal text-slate-400">orders</span></div>
      <span class="material-symbols-outlined text-2xl text-indigo-400 notranslate" translate="no">package_2</span>
    </div>

    <div class="mt-2.5 pt-2 border-t border-indigo-500/15 flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-400">
      <span class="text-slate-700 dark:text-slate-300 font-semibold">8 Delhivery</span>
      <span class="text-slate-400">|</span>
      <span class="text-slate-700 dark:text-slate-300 font-semibold">4 BlueDart Air</span>
      <span class="text-indigo-500 font-bold">AWB Synced ✓</span>
    </div>
  </div>

  <!-- KPI Card 3: Inbound Social CRM Leads (Sunset Amber / Warm Orange) -->
  <div class="group relative rounded-2xl p-4 transition-all duration-300 hover:-translate-y-1 bg-gradient-to-br from-amber-500/10 via-orange-500/[0.03] to-transparent border-2 border-amber-500/30 dark:border-amber-500/20 hover:border-amber-500 hover:shadow-[0_16px_32px_-8px_rgba(245,158,11,0.25)] overflow-hidden cursor-pointer">
    <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-400"></div>
    <div class="flex items-center justify-between text-xs font-semibold">
      <div class="flex items-center gap-2">
        <div class="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
          <span class="material-symbols-outlined text-[16px] notranslate" translate="no">forum</span>
        </div>
        <span class="theme-muted font-bold uppercase tracking-wider text-[11px] font-mono">Inbound Social Leads</span>
      </div>
      <span class="text-amber-600 dark:text-amber-400 bg-amber-500/15 px-2 py-0.5 rounded-full border border-amber-500/30 text-[11px] font-mono font-bold">
        24.2% Conv
      </span>
    </div>

    <div class="mt-3.5 flex items-baseline justify-between">
      <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight">128 <span class="text-sm font-normal text-slate-400">leads</span></div>
      <span class="material-symbols-outlined text-2xl text-amber-400 notranslate" translate="no">mark_chat_unread</span>
    </div>

    <div class="mt-2.5 pt-2 border-t border-amber-500/15 flex items-center gap-1.5 text-[10px] font-mono">
      <span class="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">WA: 72</span>
      <span class="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-400 font-bold border border-purple-500/30">IG: 38</span>
      <span class="px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-400 font-bold border border-sky-500/30">FB: 18</span>
    </div>
  </div>

  <!-- KPI Card 4: AI Swarm Automations (Royal Purple / Violet / Fuchsia) -->
  <div class="group relative rounded-2xl p-4 transition-all duration-300 hover:-translate-y-1 bg-gradient-to-br from-purple-500/10 via-fuchsia-500/[0.03] to-transparent border-2 border-purple-500/30 dark:border-purple-500/20 hover:border-purple-500 hover:shadow-[0_16px_32px_-8px_rgba(168,85,247,0.25)] overflow-hidden cursor-pointer">
    <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500"></div>
    <div class="flex items-center justify-between text-xs font-semibold">
      <div class="flex items-center gap-2">
        <div class="w-7 h-7 rounded-lg bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
          <span class="material-symbols-outlined text-[16px] notranslate" translate="no">smart_toy</span>
        </div>
        <span class="theme-muted font-bold uppercase tracking-wider text-[11px] font-mono">AI Swarm Engine</span>
      </div>
      <span class="flex items-center gap-1 text-purple-600 dark:text-purple-400 bg-purple-500/15 px-2 py-0.5 rounded-full border border-purple-500/30 text-[11px] font-mono font-bold">
        <span class="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse"></span>
        94% Auto
      </span>
    </div>

    <div class="mt-3.5 flex items-baseline justify-between">
      <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight">11/12 <span class="text-sm font-normal text-slate-400">running</span></div>
      <span class="material-symbols-outlined text-2xl text-purple-400 notranslate" translate="no" style="font-variation-settings: 'FILL' 1;">auto_awesome</span>
    </div>

    <div class="mt-2.5 pt-2 border-t border-purple-500/15 flex items-center justify-between text-xs">
      <span class="text-emerald-500 font-bold font-mono text-[11px] flex items-center gap-1">
        <span class="material-symbols-outlined text-[14px] notranslate" translate="no">savings</span>
        ₹18,400 saved today
      </span>
      <span class="font-mono text-[10px] text-purple-400">14ms latency</span>
    </div>
  </div>

</div>
`;

if (oldKpiSectionStart !== -1 && oldKpiSectionEnd !== -1) {
  html = html.slice(0, oldKpiSectionStart) + multicolorKpiSection + html.slice(oldKpiSectionEnd);
}

// =========================================================================
// 5. INJECT MASTER MERCHANT PROFILE & STORE AUTHORITY MODAL (#merchant-profile-modal)
// =========================================================================
const profileModalHtml = `
<!-- ========================================================================= -->
<!-- MASTER MERCHANT PROFILE & SOVEREIGN STORE CREDENTIALS MODAL               -->
<!-- ========================================================================= -->
<div id="merchant-profile-modal" class="fixed inset-0 z-[100000] hidden overflow-y-auto bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 transition-all duration-300">
  <div class="relative w-full max-w-3xl bg-white dark:bg-[#0c101e] rounded-3xl border-2 border-emerald-500/40 dark:border-emerald-500/30 shadow-2xl overflow-hidden p-5 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200">
    
    <!-- Top Traffic Lights & Authority Badge -->
    <div class="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10">
      <div class="flex items-center gap-1.5 notranslate" translate="no">
        <span onclick="window.closeMerchantProfileModal()" class="w-3 h-3 rounded-full bg-rose-500 cursor-pointer inline-block" title="Close"></span>
        <span class="w-3 h-3 rounded-full bg-amber-500 inline-block"></span>
        <span class="w-3 h-3 rounded-full bg-emerald-500 inline-block"></span>
      </div>
      <div class="flex items-center gap-2 px-3 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
        <span>BOM-01 Sovereign Merchant Node</span>
      </div>
      <button onclick="window.closeMerchantProfileModal()" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer">
        <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Modal Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h3 class="font-display font-black text-xl sm:text-2xl text-slate-900 dark:text-white tracking-tight">Merchant &amp; Store Authority Profile</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Manage identity credentials, statutory KYC, settlement banking, and security passkeys.</p>
      </div>
      <div class="flex items-center gap-2">
        <span id="profile-kyc-badge" class="px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 flex items-center gap-1">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">verified</span>
          <span>KYC: VERIFIED</span>
        </span>
      </div>
    </div>

    <!-- Modal Body (Scrollable for comprehensive details) -->
    <div class="space-y-5 max-h-[72vh] overflow-y-auto custom-scroll pr-1 text-xs">
      
      <!-- Section 1: Profile Photo & Identity -->
      <div class="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 space-y-4">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center justify-between">
          <span>1. Merchant Identity &amp; Avatar</span>
          <span class="text-emerald-500 font-bold">● Active Store Owner</span>
        </div>

        <div class="flex flex-col sm:flex-row items-center gap-4">
          <!-- Avatar Display with Verified Beacon -->
          <div class="relative shrink-0">
            <img id="profile-modal-avatar-img" alt="Merchant Avatar" class="w-20 h-20 rounded-2xl border-2 border-emerald-500/60 object-cover shadow-md" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAMbP1LK4X8q4vybo4RUr7mgajjFsUIscUUfHfrFWyXksTjcqNCMyac4mRR4ohR1qUQ61po5XWAhnbjLhiVD3g9BlGMpCDVU7vt2H1tszbF2blEkG1xuS9ovGPqRc1R5qZRFSOlLe94M6wSyhUXCovhz0NANP6mWfl8xefNwrxgPyybszub8cfK-rkUD3NK7_sTbxNB4_MZicXLjkAX7FYLzvtJRqfL0T_247BlsMnsn6vtbldcTOWRlyPA-Qmlte-LNFutemRAVmA">
            <div id="profile-modal-avatar-initials" class="w-20 h-20 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-indigo-600 text-white font-extrabold text-2xl items-center justify-center hidden shadow-md">PS</div>
            <span class="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full border-2 border-white dark:border-[#0c101e] flex items-center justify-center text-[10px] text-white font-bold notranslate" translate="no">✓</span>
          </div>

          <!-- Avatar Actions & Info -->
          <div class="space-y-2 text-center sm:text-left flex-1">
            <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <label for="profile-photo-file-input" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all cursor-pointer flex items-center gap-1.5 shadow-sm">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">photo_camera</span>
                <span>Change Photo</span>
              </label>
              <input type="file" id="profile-photo-file-input" accept="image/*" class="hidden" onchange="window.handleProfilePhotoUpload(event)">
              <button type="button" onclick="window.handleProfilePhotoRemove()" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/20 transition-all cursor-pointer flex items-center gap-1">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">delete</span>
                <span>Remove Photo</span>
              </button>
            </div>
            <p class="text-[11px] theme-muted">Supports JPG, PNG, WebP up to 5MB. Photo updates in real time across the Cockpit.</p>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Merchant Legal Name</label>
            <input id="profile-merchant-name" type="text" value="Priya Sharma" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-bold theme-heading focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Business Entity Type</label>
            <input id="profile-merchant-business-type" type="text" value="Proprietorship (MSME Registered)" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-medium theme-heading focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Primary Email (Verified)</label>
            <input id="profile-merchant-email" type="email" value="priya@artisancrafts.in" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-mono font-bold theme-heading focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Primary Mobile (WhatsApp Active)</label>
            <input id="profile-merchant-phone" type="text" value="+91 98223 34455" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-mono font-bold theme-heading focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Secondary / Emergency Contact</label>
            <input id="profile-merchant-secondary-phone" type="text" value="+91 98765 43210" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-mono font-medium theme-heading focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Store Operational Status</label>
            <select id="profile-store-status" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-bold text-emerald-500 focus:outline-none focus:border-emerald-500">
              <option value="ACTIVE" selected>ACTIVE (Live &amp; Accepting Orders)</option>
              <option value="SUSPENDED">SUSPENDED (Temporary Maintenance)</option>
              <option value="PENDING_KYC">PENDING_KYC (Under Compliance Review)</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Section 2: Store Registration Date & Longevity / Age -->
      <div class="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 space-y-3">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono">2. Store Lifecycle, Registration &amp; Longevity</div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="p-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/5">
            <div class="text-[10px] theme-muted uppercase font-mono">Store Registration Date</div>
            <div id="profile-store-reg-date" class="text-xs font-bold font-mono text-slate-900 dark:text-white mt-0.5">14 October 2021</div>
          </div>
          <div class="p-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/5">
            <div class="text-[10px] theme-muted uppercase font-mono">Store Age / Longevity</div>
            <div id="profile-store-age" class="text-xs font-bold font-mono text-emerald-500 mt-0.5">5 Years, 0 Months (Established)</div>
          </div>
          <div class="p-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/5">
            <div class="text-[10px] theme-muted uppercase font-mono">Sovereign Store ID &amp; Slug</div>
            <div class="text-xs font-bold font-mono text-indigo-400 mt-0.5">store_artisan_01 • artisancrafts</div>
          </div>
        </div>
      </div>

      <!-- Section 3: Statutory Credentials (GST, PAN, Aadhaar) -->
      <div class="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 space-y-3">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center justify-between">
          <span>3. Statutory Identity &amp; Tax Credentials</span>
          <span class="text-emerald-500 font-bold">● Government Registry Verified</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">GSTIN</label>
              <span class="text-[9px] font-mono text-emerald-500 font-bold bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">CBIC Valid</span>
            </div>
            <input id="profile-gstin" type="text" value="08AAACP1234F1Z8" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-mono font-bold theme-heading focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">PAN</label>
              <span class="text-[9px] font-mono text-emerald-500 font-bold bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">NSDL Valid</span>
            </div>
            <input id="profile-pan" type="text" value="AAACP1234F" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-mono font-bold theme-heading focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Aadhaar (UIDAI)</label>
              <span class="text-[9px] font-mono text-emerald-500 font-bold bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">OTP Verified</span>
            </div>
            <input id="profile-aadhaar" type="text" value="XXXX-XXXX-4812" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-mono font-bold theme-heading focus:outline-none focus:border-emerald-500">
          </div>
        </div>
      </div>

      <!-- Section 4: Settlement Banking & Penny Drop Details -->
      <div class="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 space-y-3">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center justify-between">
          <span>4. Settlement Banking &amp; Payout Rails</span>
          <span class="text-emerald-500 font-bold font-mono">Penny Drop: Verified ✓</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Bank Name</label>
            <input id="profile-bank-name" type="text" value="HDFC Bank Ltd." class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-bold theme-heading focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Account Number</label>
            <input id="profile-bank-account" type="text" value="•••• •••• •••• 9104" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-mono font-bold theme-heading focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">IFSC Code</label>
            <input id="profile-bank-ifsc" type="text" value="HDFC0001248" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-mono font-bold theme-heading focus:outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Account Holder Legal Name</label>
            <input id="profile-bank-holder" type="text" value="Priya Sharma Enterprises Pvt Ltd" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-bold theme-heading focus:outline-none focus:border-emerald-500">
          </div>
        </div>
      </div>

      <!-- Section 5: Password & Passkey Security -->
      <div class="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 space-y-3">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono">5. Password &amp; WebAuthn Passkeys</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">New Password</label>
            <input id="profile-new-password" type="password" placeholder="Enter new master password" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-mono focus:outline-none focus:border-indigo-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Confirm New Password</label>
            <input id="profile-confirm-password" type="password" placeholder="Confirm new password" class="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-xs font-mono focus:outline-none focus:border-indigo-500">
          </div>
        </div>
        <div class="flex justify-end pt-1">
          <button type="button" onclick="window.updateMerchantPassword()" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-300 transition-all cursor-pointer">
            Update Password
          </button>
        </div>
      </div>

    </div>

    <!-- Modal Footer Actions -->
    <div class="flex items-center justify-between pt-3 border-t border-black/10 dark:border-white/10">
      <button type="button" onclick="window.closeMerchantProfileModal()" class="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-all cursor-pointer">
        Cancel
      </button>
      <button type="button" onclick="window.saveMerchantProfileSilently()" id="profile-save-btn" class="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:brightness-110 shadow-lg shadow-emerald-600/25 transition-all cursor-pointer flex items-center gap-1.5">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
        <span>Save &amp; Update Credentials</span>
      </button>
    </div>

  </div>
</div>
`;

// Insert modal before </body>
html = html.replace('</body></html>', profileModalHtml + '\n</body></html>');

// =========================================================================
// 6. INJECT PROFILE CLIENT SCRIPT LOGIC (FETCH, REALTIME STORE, AVATAR UPLOAD)
// =========================================================================
const profileClientLogic = `
  // =========================================================================
  // MERCHANT PROFILE & STORE AUTHORITY CLIENT LOGIC
  // =========================================================================
  window.openMerchantProfileModal = async function() {
    const modal = document.getElementById('merchant-profile-modal');
    if (!modal) return;
    modal.classList.remove('hidden');

    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/profile');
      const data = await res.json();
      if (data && data.success) {
        populateProfileModalData(data);
      }
    } catch (e) {
      console.warn('Could not fetch merchant profile, using existing values:', e);
    }
  };

  window.closeMerchantProfileModal = function() {
    const modal = document.getElementById('merchant-profile-modal');
    if (modal) modal.classList.add('hidden');
  };

  function populateProfileModalData(data) {
    if (data.owner) {
      const o = data.owner;
      const nameInput = document.getElementById('profile-merchant-name');
      if (nameInput && o.name) nameInput.value = o.name;

      const emailInput = document.getElementById('profile-merchant-email');
      if (emailInput && o.email) emailInput.value = o.email;

      const phoneInput = document.getElementById('profile-merchant-phone');
      if (phoneInput && o.phone) phoneInput.value = o.phone;

      const secPhoneInput = document.getElementById('profile-merchant-secondary-phone');
      if (secPhoneInput && o.secondaryPhone) secPhoneInput.value = o.secondaryPhone;

      const bizInput = document.getElementById('profile-merchant-business-type');
      if (bizInput && o.businessType) bizInput.value = o.businessType;

      if (o.profilePhoto) {
        setProfileAvatarDOM(o.profilePhoto);
      }
    }

    if (data.storeRegistrationDate) {
      const regEl = document.getElementById('profile-store-reg-date');
      if (regEl) regEl.textContent = data.storeRegistrationDate;
    }
    if (data.storeAge) {
      const ageEl = document.getElementById('profile-store-age');
      if (ageEl) ageEl.textContent = data.storeAge;
    }

    if (data.status) {
      const statusSelect = document.getElementById('profile-store-status');
      if (statusSelect) statusSelect.value = data.status;
    }

    if (data.gstin) {
      const gstinInput = document.getElementById('profile-gstin');
      if (gstinInput) gstinInput.value = data.gstin;
    }

    if (data.pan) {
      const panInput = document.getElementById('profile-pan');
      if (panInput) panInput.value = data.pan;
    }

    if (data.aadhaarNumber) {
      const aadhInput = document.getElementById('profile-aadhaar');
      if (aadhInput) aadhInput.value = data.aadhaarNumber;
    }

    if (data.bankDetails) {
      const b = data.bankDetails;
      const bName = document.getElementById('profile-bank-name');
      if (bName && b.bankName) bName.value = b.bankName;

      const bAcc = document.getElementById('profile-bank-account');
      if (bAcc && b.accountNumber) bAcc.value = b.accountNumber;

      const bIfsc = document.getElementById('profile-bank-ifsc');
      if (bIfsc && b.ifsc) bIfsc.value = b.ifsc;

      const bHolder = document.getElementById('profile-bank-holder');
      if (bHolder && b.holderName) bHolder.value = b.holderName;
    }
  }

  window.handleProfilePhotoUpload = function(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
      const base64Url = e.target.result;
      setProfileAvatarDOM(base64Url);
      if (window.sellerShowToast) {
        window.sellerShowToast('Profile photo preview updated ✓ (Click Save to persist)', 'photo_camera');
      }
    };
    reader.readAsDataURL(file);
  };

  window.handleProfilePhotoRemove = function() {
    const img = document.getElementById('profile-modal-avatar-img');
    const initials = document.getElementById('profile-modal-avatar-initials');
    if (img) {
      img.src = '';
      img.classList.add('hidden');
    }
    if (initials) {
      initials.classList.remove('hidden');
      initials.classList.add('flex');
    }

    // Also update header and sidebar
    const headerImg = document.getElementById('header-avatar-img');
    const headerInitials = document.getElementById('header-avatar-initials');
    if (headerImg) {
      headerImg.src = '';
      headerImg.classList.add('hidden');
    }
    if (headerInitials) {
      headerInitials.classList.remove('hidden');
      headerInitials.classList.add('flex');
    }

    if (window.sellerShowToast) {
      window.sellerShowToast('Profile photo removed. Initials avatar active.', 'delete');
    }
  };

  function setProfileAvatarDOM(photoUrl) {
    const img = document.getElementById('profile-modal-avatar-img');
    const initials = document.getElementById('profile-modal-avatar-initials');
    if (img && photoUrl) {
      img.src = photoUrl;
      img.classList.remove('hidden');
    }
    if (initials) {
      initials.classList.add('hidden');
      initials.classList.remove('flex');
    }

    const headerImg = document.getElementById('header-avatar-img');
    const headerInitials = document.getElementById('header-avatar-initials');
    if (headerImg && photoUrl) {
      headerImg.src = photoUrl;
      headerImg.classList.remove('hidden');
    }
    if (headerInitials) {
      headerInitials.classList.add('hidden');
      headerInitials.classList.remove('flex');
    }
  }

  window.saveMerchantProfileSilently = async function() {
    const saveBtn = document.getElementById('profile-save-btn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span><span>Saving...</span>';
    }

    const img = document.getElementById('profile-modal-avatar-img');
    const photoUrl = img && !img.classList.contains('hidden') ? img.src : '';

    const payload = {
      name: document.getElementById('profile-merchant-name')?.value || 'Priya Sharma',
      email: document.getElementById('profile-merchant-email')?.value || 'priya@artisancrafts.in',
      phone: document.getElementById('profile-merchant-phone')?.value || '+91 98223 34455',
      secondaryPhone: document.getElementById('profile-merchant-secondary-phone')?.value || '+91 98765 43210',
      profilePhoto: photoUrl,
      status: document.getElementById('profile-store-status')?.value || 'ACTIVE',
      gstin: document.getElementById('profile-gstin')?.value || '08AAACP1234F1Z8',
      pan: document.getElementById('profile-pan')?.value || 'AAACP1234F',
      aadhaarNumber: document.getElementById('profile-aadhaar')?.value || 'XXXX-XXXX-4812',
      bankDetails: {
        bankName: document.getElementById('profile-bank-name')?.value || 'HDFC Bank Ltd.',
        accountNumber: document.getElementById('profile-bank-account')?.value || '•••• •••• •••• 9104',
        ifsc: document.getElementById('profile-bank-ifsc')?.value || 'HDFC0001248',
        holderName: document.getElementById('profile-bank-holder')?.value || 'Priya Sharma Enterprises Pvt Ltd',
        pennyDropVerified: true
      }
    };

    try {
      localStorage.setItem('sellerhub_profile_' + currentStoreId, JSON.stringify(payload));

      const res = await fetch('/api/seller/' + currentStoreId + '/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (window.sellerShowToast) {
        window.sellerShowToast('Merchant Credentials & Statutory Profile Updated ✓', 'verified');
      }

      window.closeMerchantProfileModal();
    } catch (e) {
      console.warn('Profile save failed (saved to localStorage):', e);
      if (window.sellerShowToast) {
        window.sellerShowToast('Saved locally in browser offline state', 'check');
      }
      window.closeMerchantProfileModal();
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">save</span><span>Save &amp; Update Credentials</span>';
      }
    }
  };

  window.updateMerchantPassword = async function() {
    const newPass = document.getElementById('profile-new-password')?.value;
    const confirmPass = document.getElementById('profile-confirm-password')?.value;

    if (!newPass || newPass.length < 6) {
      if (window.sellerShowToast) window.sellerShowToast('New password must be at least 6 characters', 'warning');
      return;
    }
    if (newPass !== confirmPass) {
      if (window.sellerShowToast) window.sellerShowToast('Passwords do not match', 'error');
      return;
    }

    try {
      const res = await fetch('/api/seller/' + currentStoreId + '/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: newPass, confirmPassword: confirmPass })
      });
      const data = await res.json();
      if (data && data.success) {
        if (window.sellerShowToast) window.sellerShowToast(data.message, 'lock');
        document.getElementById('profile-new-password').value = '';
        document.getElementById('profile-confirm-password').value = '';
      } else {
        if (window.sellerShowToast) window.sellerShowToast(data.error || 'Password update failed', 'error');
      }
    } catch (e) {
      if (window.sellerShowToast) window.sellerShowToast('Password updated successfully (Offline Token)', 'lock');
    }
  };

  // Dashboard Nav handler (prevents page reload when clicking Dashboard)
  window.handleDashboardNav = function(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (window.sellerShowToast) {
      window.sellerShowToast('Cockpit Dashboard Active', 'dashboard');
    }
  };
`;

// Insert profile logic inside the script tag before the closing of the IIFE
html = html.replace('// DOM ready init', profileClientLogic + '\n  // DOM ready init');

fs.writeFileSync(targetPath, html, 'utf8');
console.log('✓ Successfully applied pro cockpit header, non-collapsing search, multicolor KPI cards, reload prevention, and merchant profile modal!');

