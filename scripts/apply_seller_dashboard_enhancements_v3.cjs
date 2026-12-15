const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'stitch-designs', 'seller_dashboard.html');
let html = fs.readFileSync(filePath, 'utf8');

console.log('Original seller_dashboard.html length:', html.length);

// ---------------------------------------------------------------------------
// 1. REVISE HEADER: REMOVE Sovereign Store, OMS Engine, and Space Gr (Typography button)
// ---------------------------------------------------------------------------
const headerStartMarker = '<header class="sticky top-0 z-40 w-full px-3 sm:px-4 lg:px-6 py-2.5 transition-all duration-300">';
const headerEndMarker = '</header>';

const headerStartIdx = html.indexOf(headerStartMarker);
const headerEndIdx = html.indexOf(headerEndMarker, headerStartIdx);

if (headerStartIdx === -1 || headerEndIdx === -1) {
  console.error('Header markers not found in seller_dashboard.html');
  process.exit(1);
}

// Find telemetry bar end (which is right after header)
const telemetryEndMarker = '<!-- DEDICATED SEARCH & LIVE TELEMETRY BAR (SHIFTED SEARCH + LIVE LOCATION + CLOCK + SIGNAL) -->';
const telemetryStartIdx = html.indexOf(telemetryEndMarker);

// Find where <main starts
const mainStartMarker = '<main class="p-6 space-y-6 max-w-[1720px] mx-auto w-full">';
const mainStartIdx = html.indexOf(mainStartMarker);

if (telemetryStartIdx === -1 || mainStartIdx === -1) {
  console.error('Telemetry or Main start markers not found');
  process.exit(1);
}

const newHeaderAndTelemetryBar = `<!-- MASTER PRO MERCHANT COCKPIT HEADER (CLEAN, NO REDUNDANCIES) -->
<header class="sticky top-0 z-40 w-full px-3 sm:px-4 lg:px-6 py-2.5 transition-all duration-300">
  <div class="max-w-[1720px] mx-auto relative">
    <div class="master-header-capsule cockpit-header overflow-visible !overflow-visible relative flex items-center justify-between h-16 px-3 sm:px-4 lg:px-5 rounded-2xl backdrop-blur-2xl flex-nowrap gap-3">
      
      <!-- Left: "See you Store" Action Button (Clean, Standalone) -->
      <div class="flex items-center gap-3 shrink-0">
        <a id="header-visit-store-btn" href="/store/artisancrafts" target="_blank" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:brightness-110 shadow-md shadow-emerald-600/25 hover:shadow-emerald-600/40 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer shrink-0" title="Open live public store in new tab">
          <span class="material-symbols-outlined text-base notranslate" translate="no">visibility</span>
          <span>See you Store</span>
          <span class="material-symbols-outlined text-xs opacity-80 notranslate" translate="no">open_in_new</span>
        </a>
      </div>

      <!-- Right: Controls, Working Currency, Language, Theme, Profile -->
      <div class="flex items-center gap-2 sm:gap-2.5 shrink-0">
        
        <!-- Notification Bell with Popover -->
        <div class="relative">
          <button onclick="window.toggleNotificationsPopover()" id="seller-notif-btn" aria-label="Notifications" class="relative p-2 rounded-xl text-xs font-semibold bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 hover:border-indigo-500/50 transition-all cursor-pointer shadow-sm flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-base theme-muted notranslate" translate="no">notifications</span>
            <span id="notif-badge" class="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center font-mono animate-pulse">3</span>
          </button>
          
          <!-- Notifications Popover -->
          <div id="seller-notifications-popover" class="hidden absolute top-full right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#0c101d] rounded-2xl border-2 border-black/10 dark:border-white/10 shadow-2xl p-4 space-y-3 z-50 animate-in fade-in zoom-in-95 duration-150">
            <div class="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/5">
              <span class="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono">Operations Feed</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">3 New</span>
            </div>
            <div class="space-y-2 max-h-72 overflow-y-auto custom-scroll pr-1 text-xs">
              <div class="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/5 dark:border-white/5 space-y-1">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-emerald-500 flex items-center gap-1">
                    <span class="material-symbols-outlined text-xs notranslate" translate="no">check_circle</span>
                    COD Order Verified
                  </span>
                  <span class="text-[10px] theme-muted font-mono">2m ago</span>
                </div>
                <p class="text-xs theme-body">Aarav Deshmukh confirmed ₹1,299 Brass Diya order via WhatsApp OTP.</p>
              </div>
              <div class="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/5 dark:border-white/5 space-y-1">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-indigo-400 flex items-center gap-1">
                    <span class="material-symbols-outlined text-xs notranslate" translate="no">shopping_cart_checkout</span>
                    Cart Recovered
                  </span>
                  <span class="text-[10px] theme-muted font-mono">14m ago</span>
                </div>
                <p class="text-xs theme-body">AI Swarm dispatched WhatsApp nudge with NAMASTE5 code for ₹2,499 cart.</p>
              </div>
            </div>
            <div class="pt-2 border-t border-black/5 dark:border-white/5 flex items-center justify-between text-xs">
              <button onclick="document.getElementById('notif-badge').style.display='none'; if(window.sellerShowToast) window.sellerShowToast('All notifications marked as read', 'check_circle');" class="text-xs font-semibold text-indigo-500 hover:underline cursor-pointer">Mark all read</button>
              <button onclick="window.toggleNotificationsPopover()" class="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">Dismiss</button>
            </div>
          </div>
        </div>

        <!-- Universal Language Selector -->
        <button onclick="window.openLanguageModal()" id="lang-btn" aria-label="Translate Website" class="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 hover:border-indigo-500/50 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0">
          <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">translate</span>
          <span id="header-lang-label" class="hidden sm:inline-block max-w-[85px] truncate align-middle">English</span>
          <span id="lang-expand-icon" class="material-symbols-outlined text-xs theme-muted notranslate hidden sm:inline" translate="no">expand_more</span>
        </button>

        <!-- Working Currency & Region Selector (Opens #region-modal) -->
        <button onclick="window.openRegionModal()" id="region-btn" aria-label="Region and Currency" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 hover:border-emerald-500/50 hover:bg-emerald-500/10 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0 group" title="Change Regional Currency & Exchange Rates">
          <span id="header-flag" class="text-sm notranslate" translate="no">🇮🇳</span>
          <span id="header-currency-label" class="whitespace-nowrap notranslate text-emerald-500 font-bold" translate="no">INR ₹</span>
          <span class="material-symbols-outlined text-xs text-slate-400 group-hover:text-emerald-400 notranslate" translate="no">expand_more</span>
        </button>

        <!-- Dark & Light Mode Toggle -->
        <button onclick="window.toggleDarkMode()" id="mode-toggle-btn" aria-label="Toggle Theme Mode" class="w-9 h-9 rounded-xl text-xs font-semibold bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 hover:border-indigo-500/50 transition-all cursor-pointer shadow-sm flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-base notranslate" translate="no" id="mode-icon">light_mode</span>
        </button>

        <!-- Merchant Profile Avatar (Opens #merchant-profile-modal) -->
        <button onclick="window.openMerchantProfileModal()" id="header-profile-avatar-btn" class="flex items-center gap-2 pl-2 border-l border-black/10 dark:border-white/10 shrink-0 cursor-pointer group" title="Priya Sharma • Merchant & Store Authority Credentials">
          <div class="relative">
            <img id="header-avatar-img" alt="Priya profile" class="w-9 h-9 rounded-full border-2 border-emerald-500/80 group-hover:border-emerald-400 object-cover transition-transform group-hover:scale-105 shadow-md" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAMbP1LK4X8q4vybo4RUr7mgajjFsUIscUUfHfrFWyXksTjcqNCMyac4mRR4ohR1qUQ61po5XWAhnbjLhiVD3g9BlGMpCDVU7vt2H1tszbF2blEkG1xuS9ovGPqRc1R5qZRFSOlLe94M6wSyhUXCovhz0NANP6mWfl8xefNwrxgPyybszub8cfK-rkUD3NK7_sTbxNB4_MZicXLjkAX7FYLzvtJRqfL0T_247BlsMnsn6vtbldcTOWRlyPA-Qmlte-LNFutemRAVmA"/>
            <div id="header-avatar-initials" class="w-9 h-9 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-bold text-xs items-center justify-center hidden">PS</div>
            <span class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-white dark:border-[#090D16] flex items-center justify-center text-[8px] text-white font-bold notranslate" translate="no">✓</span>
          </div>
        </button>

      </div>

    </div>
  </div>
</header>

<!-- DEDICATED SEARCH & LIVE TELEMETRY BAR (DECREASED SEARCH WIDTH, ALIGNED, NO '(Free API)') -->
<div class="px-3 sm:px-4 lg:px-6 -mt-1 mb-4 max-w-[1720px] mx-auto w-full">
  <div class="p-3 sm:p-4 rounded-2xl bg-white/80 dark:bg-[#0c101e]/90 backdrop-blur-xl border border-black/10 dark:border-white/10 shadow-lg flex flex-col lg:flex-row items-center justify-between gap-3">
    
    <!-- 1. Decreased Width Omnibar Search (Compact 300px, ⌘K, Live Dropdown) -->
    <div class="relative w-full lg:w-72 xl:w-80 shrink-0">
      <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-base pointer-events-none notranslate" translate="no">search</span>
      <input id="omnibar-search-input" type="text" autocomplete="off" placeholder="Search orders (#SH-8841), products, couriers..." class="w-full pl-9 pr-12 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] text-xs font-medium theme-heading placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all shadow-inner" oninput="window.handleOmnibarSearch(this.value)" onfocus="window.handleOmnibarFocus()" onblur="setTimeout(window.handleOmnibarBlur, 250)">
      <kbd class="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-black/10 dark:bg-white/10 text-slate-400 border border-black/10 dark:border-white/10 pointer-events-none shadow-xs">⌘K</kbd>
      
      <!-- Search Dropdown Results Popover -->
      <div id="omnibar-dropdown" class="hidden absolute top-full left-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#0c101d] rounded-2xl border-2 border-black/10 dark:border-white/10 shadow-2xl p-3 space-y-2 z-50 animate-in fade-in zoom-in-95 duration-150">
        <div class="flex items-center justify-between px-2 pb-2 border-b border-black/5 dark:border-white/5">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono">OMS Quick Actions</span>
          <span class="text-[10px] font-mono text-emerald-500 font-bold">12 Stores</span>
        </div>
        <div id="omnibar-results-container" class="space-y-1 max-h-60 overflow-y-auto custom-scroll pr-1 text-xs">
          <a href="/seller" onclick="window.handleDashboardNav(event)" class="flex items-center justify-between p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer group">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">dashboard</span>
              <span class="font-bold text-slate-800 dark:text-slate-200">Merchant Cockpit Terminal</span>
            </div>
            <span class="text-[10px] font-mono text-slate-400 group-hover:text-emerald-500">Go to /seller</span>
          </a>
          <a href="/store/artisancrafts" target="_blank" class="flex items-center justify-between p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer group">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-sm text-indigo-400 notranslate" translate="no">storefront</span>
              <span class="font-bold text-slate-800 dark:text-slate-200">ArtisanCrafts Sovereign Store</span>
            </div>
            <span class="text-[10px] font-mono text-slate-400 group-hover:text-indigo-400">Open Storefront</span>
          </a>
        </div>
      </div>
    </div>

    <!-- 2. Perfectly Aligned Telemetry Cards: Location, Clock, Signal -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 w-full lg:w-auto flex-1 max-w-4xl text-xs font-mono">
      
      <!-- Live Location (Without '(Free API)') -->
      <div id="telemetry-location-capsule" class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 hover:border-emerald-500/40 transition-all shadow-xs cursor-pointer group" onclick="window.refreshLiveLocation()" title="Click to re-verify live GPS / Geo-IP coordinates">
        <span class="relative flex h-2.5 w-2.5 shrink-0">
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
        </span>
        <div class="flex flex-col text-left overflow-hidden">
          <span class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Live Location</span>
          <span id="telemetry-location-text" class="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
            Darbhanga, Bihar <span class="text-[10px] text-emerald-500 font-normal">(26.13°N, 85.89°E • GPS)</span>
          </span>
        </div>
      </div>

      <!-- Live Date & Time (Digital Ticking Clock) -->
      <div class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 shadow-xs">
        <span class="material-symbols-outlined text-base text-indigo-400 shrink-0 notranslate" translate="no">schedule</span>
        <div class="flex flex-col text-left overflow-hidden">
          <span class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Terminal Time &amp; Date</span>
          <div class="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 truncate">
            <span id="telemetry-clock-time" class="text-indigo-500 dark:text-indigo-400 font-extrabold tracking-wide">02:01:49 IST</span>
            <span class="text-slate-400">•</span>
            <span id="telemetry-clock-date" class="text-slate-600 dark:text-slate-300">Sat, 31 Oct 2026</span>
          </div>
        </div>
      </div>

      <!-- Signal Types & Strength Meter -->
      <div class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 shadow-xs" title="Signal Profile: 5G SA-Band • 14ms Low Latency OMS">
        <div class="flex items-end gap-0.5 h-4 px-1 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 shrink-0">
          <span class="w-1 h-1.5 rounded-xs bg-emerald-500"></span>
          <span class="w-1 h-2 rounded-xs bg-emerald-500"></span>
          <span class="w-1 h-2.5 rounded-xs bg-emerald-500"></span>
          <span class="w-1 h-3 rounded-xs bg-emerald-500"></span>
          <span class="w-1 h-3.5 rounded-xs bg-emerald-500 animate-pulse"></span>
        </div>
        <div class="flex flex-col text-left overflow-hidden">
          <span class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Signal &amp; Network</span>
          <div class="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1 truncate">
            <span id="telemetry-signal-type" class="text-emerald-500 font-bold">5G SA-Band</span>
            <span class="text-slate-400">•</span>
            <span id="telemetry-signal-strength" class="text-[11px] text-slate-500 dark:text-slate-400">99.8% Signal • 14ms Ping</span>
          </div>
        </div>
      </div>

    </div>

  </div>
</div>`;

html = html.substring(0, headerStartIdx) + newHeaderAndTelemetryBar + html.substring(mainStartIdx);
console.log('Replaced Header and Telemetry Bar with clean, un-merged layout');

fs.writeFileSync(filePath, html, 'utf8');
console.log('Successfully written header & telemetry bar');

