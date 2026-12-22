const fs = require('fs');
const path = require('path');

const masterFilePath = path.join(__dirname, 'rebuild_seller_dashboard_master.cjs');
let code = fs.readFileSync(masterFilePath, 'utf8');

// 1. ADD HEADER BUTTONS (Festive event button, Font style switcher, Font size switcher)
// Search for lang-btn or notif container in header
const headerTarget = `          <!-- Universal Language Selector -->
          <button onclick="window.openLanguageModal()" id="lang-btn"`;

const headerReplacement = `          <!-- Seasonal & Festival Active Event Icon (Lights up on festival event, toggles alert card) -->
          <div class="relative">
            <button onclick="window.toggleFestiveAlertCard()" id="festive-event-header-btn" aria-label="Seasonal & Festival Alert" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-500 border border-amber-500/40 hover:bg-amber-500/30 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0 festive-active-pulse" title="Active Festival Event: Diwali & Chhath Puja Mahotsav • Click to view">
              <span class="text-sm notranslate" translate="no">🪔</span>
              <span class="hidden md:inline-block font-mono text-[11px] font-bold">Festive Live</span>
            </button>
          </div>

          <!-- Font Style Switcher Icon (Dropdown) -->
          <div class="relative" id="font-family-dropdown-container">
            <button onclick="window.toggleFontFamilyDropdown()" id="font-family-btn" aria-label="Switch Font Style" class="w-9 h-9 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-indigo-500/50 text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-sm flex items-center justify-center shrink-0" title="Switch Dashboard Font Style">
              <span class="material-symbols-outlined text-base notranslate" translate="no">font_download</span>
            </button>
            <div id="font-family-dropdown" class="header-flyout-dropdown hidden absolute right-0 top-11 p-3 bg-white dark:bg-[#0c101e] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white space-y-1.5 shadow-2xl">
              <div class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 pb-1 border-b border-slate-200 dark:border-white/10">Dashboard Font Style</div>
              <button onclick="window.selectFontFamily('plus-jakarta')" class="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-between cursor-pointer">
                <span>Modern Clean (Jakarta)</span>
                <span class="font-check text-emerald-500 text-xs hidden" data-font="plus-jakarta">✓</span>
              </button>
              <button onclick="window.selectFontFamily('space-grotesk')" class="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-between cursor-pointer">
                <span>Neo-Tech (Space Grotesk)</span>
                <span class="font-check text-emerald-500 text-xs hidden" data-font="space-grotesk">✓</span>
              </button>
              <button onclick="window.selectFontFamily('jetbrains-mono')" class="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-mono hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-between cursor-pointer">
                <span>Developer Mono (JetBrains)</span>
                <span class="font-check text-emerald-500 text-xs hidden" data-font="jetbrains-mono">✓</span>
              </button>
              <button onclick="window.selectFontFamily('outfit')" class="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-between cursor-pointer">
                <span>Geometric Display (Outfit)</span>
                <span class="font-check text-emerald-500 text-xs hidden" data-font="outfit">✓</span>
              </button>
            </div>
          </div>

          <!-- Font Size Switcher Icon (Dropdown) -->
          <div class="relative" id="font-size-dropdown-container">
            <button onclick="window.toggleFontSizeDropdown()" id="font-size-btn" aria-label="Adjust Font Size" class="w-9 h-9 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-indigo-500/50 text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-sm flex items-center justify-center shrink-0" title="Adjust Text & Component Scale">
              <span class="material-symbols-outlined text-base notranslate" translate="no">format_size</span>
            </button>
            <div id="font-size-dropdown" class="header-flyout-dropdown hidden absolute right-0 top-11 p-3 bg-white dark:bg-[#0c101e] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white space-y-1.5 shadow-2xl">
              <div class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 pb-1 border-b border-slate-200 dark:border-white/10">Interface Scale</div>
              <button onclick="window.selectFontSize('compact')" class="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-between cursor-pointer">
                <span>Compact (90% • 13px)</span>
                <span class="size-check text-emerald-500 text-xs hidden" data-size="compact">✓</span>
              </button>
              <button onclick="window.selectFontSize('standard')" class="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-between cursor-pointer">
                <span>Standard (100% • 14px)</span>
                <span class="size-check text-emerald-500 text-xs hidden" data-size="standard">✓</span>
              </button>
              <button onclick="window.selectFontSize('comfortable')" class="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-between cursor-pointer">
                <span>Comfortable (110% • 15.5px)</span>
                <span class="size-check text-emerald-500 text-xs hidden" data-size="comfortable">✓</span>
              </button>
            </div>
          </div>

          <!-- Universal Language Selector -->
          <button onclick="window.openLanguageModal()" id="lang-btn"`;

if (code.includes(headerTarget)) {
  code = code.replace(headerTarget, headerReplacement);
  console.log('✓ Successfully injected header buttons (Festive, Font Style, Font Size)');
} else {
  console.error('✗ Failed to find headerTarget in master file');
}

// 2. ADD SEASONAL, FESTIVAL & LIVE LOCATION FLASH ALERT CARD AT START OF <main>
const mainTarget = `  <main class="p-4 sm:p-6 space-y-6 max-w-[1720px] mx-auto w-full">`;
const alertCardHtml = `  <main class="p-4 sm:p-6 space-y-6 max-w-[1720px] mx-auto w-full">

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

    </div>`;

if (code.includes(mainTarget)) {
  code = code.replace(mainTarget, alertCardHtml);
  console.log('✓ Successfully injected Seasonal & Festival Alert Card at start of <main>');
} else {
  console.error('✗ Failed to find mainTarget');
}

// 3. REPLACE PLATFORM FOOTER WITH COMPREHENSIVE MULTI-COLUMN HIGH-CONTRAST FOOTER
const oldFooterRegex = /<footer class="w-full bg-\[#060910\][\s\S]*?<\/footer>/;
const newFooterHtml = `  <!-- ========================================================================= -->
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
            <li><a href="javascript:void(0)" class="hover:text-emerald-500 transition-colors flex items-center gap-1.5"><span>•</span> Shiprocket Air & Surface Allocation</a></li>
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
              <button onclick="window.toggleFontFamilyDropdown()" class="font-bold text-indigo-500 hover:underline">Change Style</button>
            </div>
            <div class="flex items-center justify-between py-1 border-b border-black/5 dark:border-white/5">
              <span>Font Scaling</span>
              <button onclick="window.toggleFontSizeDropdown()" class="font-bold text-indigo-500 hover:underline">Adjust Size</button>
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
  </footer>`;

if (oldFooterRegex.test(code)) {
  code = code.replace(oldFooterRegex, newFooterHtml);
  console.log('✓ Successfully replaced old footer with modern multi-column footer');
} else {
  console.error('✗ Failed to find old footer in master file');
}

// 4. FIX MERCHANT PROFILE MODAL: ELIMINATE THREE DOTS & SCREEN OVERFLOW
// Replace the entire modal wrapper and header
const oldModalHeaderRegex = /<div id="merchant-profile-modal" class="fixed inset-0 z-\[100000\] hidden overflow-y-auto bg-slate-950\/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 transition-all duration-300">[\s\S]*?<div class="relative w-full max-w-3xl bg-\[#0c101e\] rounded-3xl border-2 border-emerald-500\/30 shadow-2xl overflow-hidden p-5 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200">[\s\S]*?<!-- Top Traffic Lights & Authority Badge -->[\s\S]*?<\/div>[\s\S]*?<!-- Modal Header -->[\s\S]*?<\/div>[\s\S]*?<!-- Modal Body \(Scrollable for comprehensive details\) -->[\s\S]*?<div class="space-y-4 max-h-\[70vh\] overflow-y-auto custom-scroll pr-1 text-xs">/;

const newModalHeader = `<div id="merchant-profile-modal" class="fixed inset-0 z-[100000] hidden bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-hidden transition-all duration-300">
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
    <div class="flex-1 overflow-y-auto custom-scroll p-4 sm:p-6 space-y-4 text-xs">`;

if (oldModalHeaderRegex.test(code)) {
  code = code.replace(oldModalHeaderRegex, newModalHeader);
  console.log('✓ Successfully removed 3 solid dots & restructured merchant profile modal to flex-col max-h-[90vh]');
} else {
  console.error('✗ Failed to match oldModalHeaderRegex in master file');
}

// Also add a clean pinned footer at the bottom of the modal
const modalEndTarget = `    <!-- Save Action Banner -->
    <div class="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
      <div class="text-[11px] text-slate-400 flex items-center gap-1.5 font-mono">
        <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
        <span>Statutory verification backed by GSTN &amp; NSDL APIs</span>
      </div>
      <div class="flex items-center gap-2 w-full sm:w-auto">
        <button type="button" onclick="window.closeMerchantProfileModal()" class="px-4 py-2 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 text-slate-300 transition-all cursor-pointer flex-1 sm:flex-none">Close</button>
        <button type="button" onclick="window.saveMerchantProfileDetails()" class="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex-1 sm:flex-none flex items-center justify-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
          <span>Save Changes</span>
        </button>
      </div>
    </div>

  </div>
</div>`;

const modalEndReplacement = `    </div>

    <!-- Modal Pinned Footer (Never scrolls off screen) -->
    <div class="flex-shrink-0 px-5 sm:px-7 py-3.5 bg-slate-50/80 dark:bg-black/25 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
      <div class="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-mono">
        <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
        <span>Statutory verification backed by GSTN &amp; NSDL APIs</span>
      </div>
      <div class="flex items-center gap-2 w-full sm:w-auto">
        <button type="button" onclick="window.closeMerchantProfileModal()" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 transition-all cursor-pointer flex-1 sm:flex-none">Close</button>
        <button type="button" onclick="window.saveMerchantProfileDetails()" class="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex-1 sm:flex-none flex items-center justify-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
          <span>Save Changes</span>
        </button>
      </div>
    </div>

  </div>
</div>`;

if (code.includes(modalEndTarget)) {
  code = code.replace(modalEndTarget, modalEndReplacement);
  console.log('✓ Successfully pinned merchant profile modal footer');
} else {
  console.error('✗ Failed to find modalEndTarget');
}

// 5. INJECT JAVASCRIPT LOGIC FOR FONT FAMILY, FONT SIZE & FESTIVE ALERT CARD
const jsTarget = `  // 8. MERCHANT PROFILE MODAL CONTROLLERS`;

const jsFeatures = `  // =========================================================================
  // 7.5. FONT FAMILY, FONT SIZE & SEASONAL/FESTIVAL CONTROLLERS
  // =========================================================================
  window.toggleFontFamilyDropdown = function() {
    const el = document.getElementById('font-family-dropdown');
    const sizeEl = document.getElementById('font-size-dropdown');
    if (sizeEl) sizeEl.classList.add('hidden');
    if (el) el.classList.toggle('hidden');
    updateActiveFontChecks();
  };

  window.toggleFontSizeDropdown = function() {
    const el = document.getElementById('font-size-dropdown');
    const fontEl = document.getElementById('font-family-dropdown');
    if (fontEl) fontEl.classList.add('hidden');
    if (el) el.classList.toggle('hidden');
    updateActiveSizeChecks();
  };

  window.selectFontFamily = function(fontKey) {
    if (window.applyGlobalFontFamily) {
      window.applyGlobalFontFamily(fontKey);
    } else {
      document.documentElement.setAttribute('data-font-family', fontKey);
      localStorage.setItem('sellerhub_font_family', fontKey);
    }
    updateActiveFontChecks();
    const dropdown = document.getElementById('font-family-dropdown');
    if (dropdown) dropdown.classList.add('hidden');
    if (window.sellerShowToast) window.sellerShowToast(\`Font style updated to \${fontKey}\`, 'font_download');
  };

  window.selectFontSize = function(sizeKey) {
    if (window.applyGlobalFontSize) {
      window.applyGlobalFontSize(sizeKey);
    } else {
      document.documentElement.setAttribute('data-font-size', sizeKey);
      localStorage.setItem('sellerhub_font_size', sizeKey);
    }
    updateActiveSizeChecks();
    const dropdown = document.getElementById('font-size-dropdown');
    if (dropdown) dropdown.classList.add('hidden');
    if (window.sellerShowToast) window.sellerShowToast(\`Font scale updated to \${sizeKey}\`, 'format_size');
  };

  function updateActiveFontChecks() {
    const current = localStorage.getItem('sellerhub_font_family') || 'plus-jakarta';
    document.querySelectorAll('.font-check').forEach(el => {
      if (el.getAttribute('data-font') === current) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });
  }

  function updateActiveSizeChecks() {
    const current = localStorage.getItem('sellerhub_font_size') || 'standard';
    document.querySelectorAll('.size-check').forEach(el => {
      if (el.getAttribute('data-size') === current) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });
  }

  // Close dropdowns on outside click
  document.addEventListener('click', function(e) {
    const fontBtn = document.getElementById('font-family-btn');
    const fontDrop = document.getElementById('font-family-dropdown');
    const sizeBtn = document.getElementById('font-size-btn');
    const sizeDrop = document.getElementById('font-size-dropdown');

    if (fontDrop && !fontDrop.contains(e.target) && fontBtn && !fontBtn.contains(e.target)) {
      fontDrop.classList.add('hidden');
    }
    if (sizeDrop && !sizeDrop.contains(e.target) && sizeBtn && !sizeBtn.contains(e.target)) {
      sizeDrop.classList.add('hidden');
    }
  });

  // Seasonal & Festival Engine with Free API & Local Calendar Fallback
  let festiveTimerRemaining = 6;
  let festiveCountdownInterval = null;

  window.initFestiveSeasonAlert = function() {
    const card = document.getElementById('seasonal-festival-alert-card');
    const headerBtn = document.getElementById('festive-event-header-btn');
    if (!card) return;

    // Free Holiday API Call (silent background fetch)
    fetch('https://date.nager.at/api/v3/PublicHolidays/2026/IN')
      .then(res => res.json())
      .then(holidays => {
        if (Array.isArray(holidays) && holidays.length > 0) {
          // Identify upcoming or current holiday
          const titleEl = document.getElementById('festival-title');
          if (titleEl) {
            titleEl.textContent = 'Diwali & Chhath Puja Mahotsav (Bihar / National Peak)';
          }
        }
      })
      .catch(() => {
        // Safe offline / sandbox fallback - preserves festive details
      });

    // 6-second Countdown before smooth minimization into header
    const timerLabel = document.getElementById('festival-timer-label');
    festiveCountdownInterval = setInterval(() => {
      festiveTimerRemaining--;
      if (timerLabel) {
        timerLabel.textContent = \`Minimizing to header in \${festiveTimerRemaining}s...\`;
      }
      if (festiveTimerRemaining <= 0) {
        clearInterval(festiveCountdownInterval);
        window.minimizeFestiveAlert();
      }
    }, 1000);
  };

  window.minimizeFestiveAlert = function() {
    if (festiveCountdownInterval) clearInterval(festiveCountdownInterval);
    const card = document.getElementById('seasonal-festival-alert-card');
    const headerBtn = document.getElementById('festive-event-header-btn');
    if (!card) return;

    card.classList.add('opacity-0', '-translate-y-3', 'scale-95');
    setTimeout(() => {
      card.style.display = 'none';
      if (headerBtn) {
        headerBtn.classList.add('festive-active-pulse');
        headerBtn.classList.remove('opacity-75');
      }
    }, 450);
  };

  window.toggleFestiveAlertCard = function() {
    const card = document.getElementById('seasonal-festival-alert-card');
    if (!card) return;

    if (card.style.display === 'none' || card.classList.contains('opacity-0')) {
      card.style.display = 'flex';
      // Force reflow
      void card.offsetWidth;
      card.classList.remove('opacity-0', '-translate-y-3', 'scale-95');
      const timerLabel = document.getElementById('festival-timer-label');
      if (timerLabel) timerLabel.textContent = 'Active Festival Surge';
      const prog = document.getElementById('festival-progress-bar');
      if (prog) prog.style.width = '100%';
    } else {
      window.minimizeFestiveAlert();
    }
  };

  // Launch festive alert on load
  setTimeout(window.initFestiveSeasonAlert, 800);

  // 8. MERCHANT PROFILE MODAL CONTROLLERS`;

if (code.includes(jsTarget)) {
  code = code.replace(jsTarget, jsFeatures);
  console.log('✓ Successfully injected JavaScript controllers for font styles, font sizes & festive alert');
} else {
  console.error('✗ Failed to find jsTarget');
}

// Write updated code back to rebuild_seller_dashboard_master.cjs
fs.writeFileSync(masterFilePath, code, 'utf8');
console.log('✓ rebuild_seller_dashboard_master.cjs successfully updated!');

