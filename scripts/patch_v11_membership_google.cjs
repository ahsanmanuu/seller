const fs = require('fs');
const path = require('path');

const targetScript = path.join(__dirname, 'rebuild_seller_dashboard_master.cjs');
let code = fs.readFileSync(targetScript, 'utf8');

console.log('Original rebuild script length:', code.length);

// 1. CARDS HTML: SOVEREIGN MEMBERSHIP CARD & GOOGLE BUSINESS PROFILE CARD
const cardsSectionHTML = `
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
`;

// Insert before POST-PURCHASE FULFILLMENT
const targetMarker = '<!-- ========================================================================= -->\n    <!-- 3. POST-PURCHASE FULFILLMENT & WARRANTY (DELIVERED, WARRANTY, SERVICE)    -->';
if (code.includes(targetMarker)) {
  code = code.replace(targetMarker, cardsSectionHTML + '\n\n    ' + targetMarker);
  console.log('✓ Injected Membership Card & Google Business Profile Card HTML');
} else {
  console.log('⚠ Could not find exact targetMarker for Cards');
}

// 2. MODALS HTML: MEMBERSHIP RENEW MODAL & MEMBERSHIP UPGRADE MODAL
const modalsHTML = `
  <!-- ========================================================================= -->
  <!-- 5. MEMBERSHIP RENEW MODAL                                                 -->
  <!-- ========================================================================= -->
  <div id="membership-renew-modal" class="fixed inset-0 z-[100000] hidden bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-hidden transition-all duration-300">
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
  <div id="membership-upgrade-modal" class="fixed inset-0 z-[100000] hidden bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-hidden transition-all duration-300">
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
`;

// Insert modals before MASTER MERCHANT PROFILE MODAL
const modalMarker = '<!-- MASTER MERCHANT PROFILE & SOVEREIGN STORE CREDENTIALS MODAL               -->';
if (code.includes(modalMarker)) {
  code = code.replace(modalMarker, modalsHTML + '\n  ' + modalMarker);
  console.log('✓ Injected Membership Renew & Upgrade Modals HTML');
} else {
  console.log('⚠ Could not find exact modalMarker');
}

// 3. JAVASCRIPT CONTROLLERS AND SILENT BACKGROUND FETCH LOGIC
const jsControllers = `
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
    m.classList.remove('hidden');
    m.classList.add('flex');
    window.fetchMembershipSilently();
  };
  window.closeRenewModal = function() {
    const m = document.getElementById('membership-renew-modal');
    if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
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
    m.classList.remove('hidden');
    m.classList.add('flex');
    window.selectUpgradePlan(selectedUpgradePlanId);
  };
  window.closeUpgradeModal = function() {
    const m = document.getElementById('membership-upgrade-modal');
    if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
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
`;

// Insert JS controllers before document.addEventListener('DOMContentLoaded'
const domMarker = "document.addEventListener('DOMContentLoaded', () => {";
if (code.includes(domMarker)) {
  code = code.replace(domMarker, jsControllers + '\n  ' + domMarker);
  console.log('✓ Injected Membership & Google Business JS controllers');
} else {
  console.log('⚠ Could not find exact domMarker');
}

// Update DOMContentLoaded to trigger silent fetch on boot
code = code.replace(
  'fetchSilentTelemetry();',
  'fetchSilentTelemetry();\n    window.fetchMembershipSilently();\n    window.fetchGoogleBusinessSilently();'
);

// Update periodic interval to refresh them every 20s
code = code.replace(
  'setInterval(fetchSilentTelemetry, 20000);',
  'setInterval(() => {\n      fetchSilentTelemetry();\n      window.fetchMembershipSilently();\n      window.fetchGoogleBusinessSilently();\n    }, 20000);'
);

// Hook Escape key for new modals
code = code.replace(
  'window.closeNetworkDiagnosticsModal();',
  'window.closeNetworkDiagnosticsModal();\n      window.closeRenewModal();\n      window.closeUpgradeModal();'
);

fs.writeFileSync(targetScript, code, 'utf8');
console.log('Updated rebuild script saved! New length:', code.length);

