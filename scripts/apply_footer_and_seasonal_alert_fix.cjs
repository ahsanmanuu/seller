const fs = require('fs');
const path = require('path');

const masterFilePath = path.join(__dirname, 'rebuild_seller_dashboard_master.cjs');
let code = fs.readFileSync(masterFilePath, 'utf8');

// 1. UPDATE HEADER BUTTONS (Replace single festive button with TWO buttons: Seasonal Alert AND Festival Alert, and update font buttons to open Typography Studio Modal)
const oldHeaderButtonsTarget = `          <!-- Seasonal & Festival Active Event Icon (Lights up on festival event, toggles alert card) -->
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
          </div>`;

const newHeaderButtons = `          <!-- 1. Dedicated Seasonal Alert Button -->
          <button onclick="window.openSeasonalFestivalModal('seasonal')" id="seasonal-alert-header-btn" aria-label="Seasonal Weather & Logistics Alert" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/25 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0" title="Seasonal Climate & Logistics Alert • Click to open">
            <span class="material-symbols-outlined text-sm text-cyan-500 notranslate" translate="no">routine</span>
            <span class="hidden sm:inline-block font-bold">Seasonal Alert</span>
            <span id="seasonal-header-badge" class="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-700 dark:text-cyan-300">24°C</span>
          </button>

          <!-- 2. Dedicated Festival Alert Button -->
          <button onclick="window.openSeasonalFestivalModal('festival')" id="festival-alert-header-btn" aria-label="Festival Velocity Alert" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-500 border border-amber-500/40 hover:bg-amber-500/30 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0 festive-active-pulse" title="Active Festival Event: Diwali & Chhath Puja Mahotsav • Click to open">
            <span class="text-sm notranslate" translate="no">🪔</span>
            <span class="hidden sm:inline-block font-bold">Festival Alert</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-amber-500/25 text-amber-400">4.8x</span>
          </button>

          <!-- 3. Font Style Switcher Icon (Opens Typography Studio Modal) -->
          <button onclick="window.openTypographyStudioModal('font-style')" id="font-family-btn" aria-label="Switch Font Style" class="w-9 h-9 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-indigo-500/50 text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-sm flex items-center justify-center shrink-0" title="Open Typography Studio">
            <span class="material-symbols-outlined text-base notranslate" translate="no">font_download</span>
          </button>

          <!-- 4. Font Size Switcher Icon (Opens Typography Studio Modal) -->
          <button onclick="window.openTypographyStudioModal('font-size')" id="font-size-btn" aria-label="Adjust Font Size" class="w-9 h-9 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-indigo-500/50 text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-sm flex items-center justify-center shrink-0" title="Adjust Interface Scaling">
            <span class="material-symbols-outlined text-base notranslate" translate="no">format_size</span>
          </button>`;

if (code.includes(oldHeaderButtonsTarget)) {
  code = code.replace(oldHeaderButtonsTarget, newHeaderButtons);
  console.log('✓ Successfully replaced header buttons with dual Seasonal Alert & Festival Alert, and direct Typography modal openers');
} else {
  console.error('✗ Failed to find oldHeaderButtonsTarget');
}

// 2. UPDATE FOOTER BUTTONS TO CALL window.openTypographyStudioModal
const oldFooterButtonsTarget = `            <div class="flex items-center justify-between py-1 border-b border-black/5 dark:border-white/5">
              <span>Font Style</span>
              <button onclick="window.toggleFontFamilyDropdown()" class="font-bold text-indigo-500 hover:underline">Change Style</button>
            </div>
            <div class="flex items-center justify-between py-1 border-b border-black/5 dark:border-white/5">
              <span>Font Scaling</span>
              <button onclick="window.toggleFontSizeDropdown()" class="font-bold text-indigo-500 hover:underline">Adjust Size</button>
            </div>`;

const newFooterButtons = `            <div class="flex items-center justify-between py-1 border-b border-black/5 dark:border-white/5">
              <span>Font Style</span>
              <button onclick="window.openTypographyStudioModal('font-style')" class="font-bold text-indigo-500 hover:underline cursor-pointer">Change Style</button>
            </div>
            <div class="flex items-center justify-between py-1 border-b border-black/5 dark:border-white/5">
              <span>Font Scaling</span>
              <button onclick="window.openTypographyStudioModal('font-size')" class="font-bold text-indigo-500 hover:underline cursor-pointer">Adjust Size</button>
            </div>`;

if (code.includes(oldFooterButtonsTarget)) {
  code = code.replace(oldFooterButtonsTarget, newFooterButtons);
  console.log('✓ Successfully updated footer buttons to open Typography Studio Modal');
} else {
  console.error('✗ Failed to find oldFooterButtonsTarget');
}

// 3. UPDATE SIDEBAR "Fonts & Appearance" LINK TO OPEN TYPOGRAPHY MODAL
const oldSidebarFontTarget = `<a href="seller_typography.html" class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all group">
        <span class="material-symbols-outlined text-xl group-hover:scale-110 transition-transform">text_fields</span>
        <span class="font-medium text-xs">Fonts & Appearance</span>
      </a>`;

const newSidebarFont = `<a href="javascript:void(0)" onclick="window.openTypographyStudioModal('font-style')" class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-all group cursor-pointer">
        <span class="material-symbols-outlined text-xl group-hover:scale-110 transition-transform notranslate" translate="no">text_fields</span>
        <span class="font-medium text-xs">Fonts &amp; Appearance</span>
      </a>`;

if (code.includes(oldSidebarFontTarget)) {
  code = code.replace(oldSidebarFontTarget, newSidebarFont);
  console.log('✓ Successfully connected sidebar "Fonts & Appearance" to Typography Studio Modal');
} else {
  console.error('✗ Failed to find oldSidebarFontTarget');
}

// 4. INJECT THE TWO NEW MODALS: #typography-studio-modal and #seasonal-festival-modal BEFORE #region-modal
const regionModalTarget = `<div id="region-modal"`;

const newModalsHtml = `<!-- ========================================================================= -->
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

<div id="region-modal"`;

if (code.includes(regionModalTarget)) {
  code = code.replace(regionModalTarget, newModalsHtml);
  console.log('✓ Successfully injected #typography-studio-modal and #seasonal-festival-modal');
} else {
  console.error('✗ Failed to find regionModalTarget');
}

// 5. UPDATE JAVASCRIPT CONTROLLERS
const oldJsSectionTarget = `  // =========================================================================
  // 7.5. FONT FAMILY, FONT SIZE & SEASONAL/FESTIVAL CONTROLLERS
  // =========================================================================`;

const newJsSection = `  // =========================================================================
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

  window.selectFontFamily = function(fontKey) {
    if (window.applyGlobalFontFamily) {
      window.applyGlobalFontFamily(fontKey);
    } else {
      document.documentElement.setAttribute('data-font-family', fontKey);
      localStorage.setItem('sellerhub_font_family', fontKey);
    }
    updateTypographyActiveSelectionUI();
    if (window.sellerShowToast) window.sellerShowToast('Font style set to ' + fontKey, 'font_download');
    syncPreferencesToCloud();
  };

  window.selectFontSize = function(sizeKey) {
    if (window.applyGlobalFontSize) {
      window.applyGlobalFontSize(sizeKey);
    } else {
      document.documentElement.setAttribute('data-font-size', sizeKey);
      localStorage.setItem('sellerhub_font_size', sizeKey);
    }
    updateTypographyActiveSelectionUI();
    if (window.sellerShowToast) window.sellerShowToast('Interface scale set to ' + sizeKey, 'format_size');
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

  window.toggleSeasonalBannerPreference = function() {
    const card = document.getElementById('seasonal-festival-alert-card');
    if (!card) return;
    if (card.style.display === 'none' || card.classList.contains('opacity-0')) {
      card.style.display = 'flex';
      void card.offsetWidth;
      card.classList.remove('opacity-0', '-translate-y-3', 'scale-95');
      if (window.sellerShowToast) window.sellerShowToast('Top Seasonal Banner enabled', 'visibility');
    } else {
      card.classList.add('opacity-0', '-translate-y-3', 'scale-95');
      setTimeout(() => { card.style.display = 'none'; }, 400);
      if (window.sellerShowToast) window.sellerShowToast('Top Seasonal Banner minimized', 'visibility_off');
    }
  };

  // Close modals on Escape key or backdrop click
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      window.closeTypographyStudioModal();
      window.closeSeasonalFestivalModal();
    }
  });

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
  setTimeout(fetchSeasonalIntelligenceSilently, 1000);`;

// Replace the old JS section
const jsTargetIndex = code.indexOf(oldJsSectionTarget);
const jsEndTargetIndex = code.indexOf('// 8. MERCHANT PROFILE MODAL CONTROLLERS');

if (jsTargetIndex !== -1 && jsEndTargetIndex !== -1) {
  code = code.slice(0, jsTargetIndex) + newJsSection + '\n\n  ' + code.slice(jsEndTargetIndex);
  console.log('✓ Successfully updated JS section with Typography Studio & Seasonal Festival modal controllers');
} else {
  console.error('✗ Failed to find JS section bounds');
}

fs.writeFileSync(masterFilePath, code, 'utf8');
console.log('✓ rebuild_seller_dashboard_master.cjs successfully updated with all footer, typography & seasonal requirements!');

