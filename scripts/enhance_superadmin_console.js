import fs from 'fs';
import path from 'path';

const filePath = path.join(process.cwd(), 'stitch-designs', 'superadmin_console.html');
let html = fs.readFileSync(filePath, 'utf8');

// 1. Add Store Ranking link in sidebar navigation
const targetSidebarNav = `<!-- Tab 1: Platform Overview (Active) -->
<a class="flex items-center justify-between px-space-md py-space-sm rounded bg-surface-container-high text-primary border-l-2 border-primary font-label-md text-label-md" href="#">
<div class="flex items-center gap-space-sm">
<span class="material-symbols-outlined notranslate" translate="no" data-icon="dashboard">dashboard</span>
<span>Platform Overview</span>
</div>
<span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
</a>`;

const replacementSidebarNav = `<!-- Tab 1: Platform Overview (Active) -->
<a id="nav-tab-overview" class="flex items-center justify-between px-space-md py-space-sm rounded bg-surface-container-high text-primary border-l-2 border-primary font-label-md text-label-md cursor-pointer transition-colors" onclick="switchAdminTab('overview')">
<div class="flex items-center gap-space-sm">
<span class="material-symbols-outlined notranslate" translate="no" data-icon="dashboard">dashboard</span>
<span>Platform Overview</span>
</div>
<span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
</a>
<!-- Tab 1b: Store Ranking & Merchant Oversight -->
<a id="nav-tab-ranking" class="flex items-center justify-between px-space-md py-space-sm rounded text-on-surface-variant font-label-md text-label-md hover:bg-surface-container hover:text-on-surface cursor-pointer transition-colors" onclick="switchAdminTab('ranking')" title="Pan-India Store Ranking & Merchant Oversight">
<div class="flex items-center gap-space-sm">
<span class="material-symbols-outlined text-amber-400 notranslate" translate="no" data-icon="leaderboard">leaderboard</span>
<span>Store Ranking</span>
</div>
<span class="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-label-sm font-label-sm border border-amber-500/30 font-bold">12 Live</span>
</a>`;

if (html.includes(targetSidebarNav)) {
  html = html.replace(targetSidebarNav, replacementSidebarNav);
  console.log('✓ Added Store Ranking link to Admin Sidebar Nav');
} else {
  console.log('⚠ targetSidebarNav not found');
}

// 2. Add Store Ranking to Header Nav
const targetHeaderNav = `<a href="/registered-stores" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg transition-all whitespace-nowrap">
        <span>Registered Store</span>
      </a>`;

const replacementHeaderNav = `<a href="/registered-stores" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg transition-all whitespace-nowrap">
        <span>Registered Store</span>
      </a>
      <a href="/store-ranking" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">
        <span class="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no">leaderboard</span>
        <span>Store Ranking</span>
      </a>`;

if (html.includes(targetHeaderNav)) {
  html = html.replace(targetHeaderNav, replacementHeaderNav);
  console.log('✓ Added Store Ranking link to Admin Header Nav');
}

// 3. Wrap existing <main> content in #admin-view-overview and add #admin-view-ranking
const targetMainStart = `<main class="p-gutter-desktop space-y-space-lg">
<!-- SECTION 1: 4 EXECUTIVE KPI CARDS -->`;

const replacementMainStart = `<main class="p-gutter-desktop space-y-space-lg">
<!-- TAB VIEW 1: PLATFORM OVERVIEW -->
<div id="admin-view-overview" class="space-y-space-lg">
<!-- SECTION 1: 4 EXECUTIVE KPI CARDS -->`;

if (html.includes(targetMainStart)) {
  html = html.replace(targetMainStart, replacementMainStart);
  console.log('✓ Started #admin-view-overview wrapper in <main>');
}

// Find end of main
const targetMainEnd = `</main>`;

const rankingViewAndModalHtml = `
</div>
<!-- END TAB VIEW 1: PLATFORM OVERVIEW -->

<!-- TAB VIEW 2: STORE RANKING & MERCHANT OVERSIGHT (MANDATED DEEP ADMIN DASHBOARD) -->
<div id="admin-view-ranking" class="space-y-space-lg hidden">
  
  <!-- Header Title & Action Toolbar -->
  <div class="p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
    <div>
      <div class="flex items-center gap-2 mb-1.5">
        <span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1">
          <span class="material-symbols-outlined text-xs notranslate" translate="no">leaderboard</span>
          <span>Sovereign Merchant Oversight</span>
        </span>
        <span class="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          ● 12 Stores Registered
        </span>
        <span id="admin-active-count-badge" class="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
          11 Active • 1 Suspended
        </span>
      </div>
      <h2 class="text-2xl sm:text-3xl font-black font-display text-on-surface tracking-tight">
        Store Ranking &amp; Merchant Oversight
      </h2>
      <p class="text-xs sm:text-sm text-on-surface-variant mt-1">
        Pan-India merchant dossiers, real-time activation switches, KYC compliance validation, SLA telemetry, and operational insights.
      </p>
    </div>

    <!-- Export & Tools Toolbar (PDF, Excel, Print, Share, Public View) -->
    <div class="flex items-center flex-wrap gap-2 shrink-0">
      <button onclick="window.exportAdminStoresCsv()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-surface-container-high hover:bg-surface-container-highest text-emerald-400 border border-emerald-500/30 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm" title="Export Full Merchant Roster to CSV/Excel">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">table_chart</span>
        <span>Export Excel</span>
      </button>
      
      <button onclick="window.exportAdminStoresPdf()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-surface-container-high hover:bg-surface-container-highest text-rose-400 border border-rose-500/30 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm" title="Generate Formatted PDF Report">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">picture_as_pdf</span>
        <span>Export PDF</span>
      </button>

      <button onclick="window.printStoreRankingReport()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-surface-container-high hover:bg-surface-container-highest text-cyan-400 border border-cyan-500/30 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm" title="Print Store Ranking Report">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>
        <span>Print</span>
      </button>

      <button onclick="window.shareAdminRankingView()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-surface-container-high hover:bg-surface-container-highest text-primary border border-outline-variant transition-all flex items-center gap-1.5 cursor-pointer shadow-sm" title="Share Leaderboard View">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">share</span>
        <span>Share</span>
      </button>

      <a href="/store-ranking" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-600/30 transition-all flex items-center gap-1.5 cursor-pointer">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">open_in_new</span>
        <span>Public Leaderboard</span>
      </a>
    </div>
  </div>

  <!-- Search, Category, Status & Sort Filter Console -->
  <div class="p-4 sm:p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant space-y-4 shadow-sm">
    <div class="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
      
      <!-- Live Search Bar -->
      <div class="relative flex-1 min-w-[280px]">
        <span class="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-base notranslate" translate="no">search</span>
        <input 
          id="admin-store-search" 
          type="text" 
          placeholder="Search by Store Name, ID (STORE-IN-001), Owner, City, State, GSTIN..." 
          oninput="handleAdminStoreSearch(this.value)"
          class="w-full pl-10 pr-10 py-2.5 rounded-xl bg-surface-container border border-outline-variant text-on-surface placeholder:text-outline text-xs sm:text-sm focus:outline-none focus:border-primary transition-all font-sans"
        />
        <button id="admin-search-clear" onclick="clearAdminStoreSearch()" class="hidden absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface">
          <span class="material-symbols-outlined text-base notranslate" translate="no">close</span>
        </button>
      </div>

      <!-- Category Select & Sort Select -->
      <div class="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
        <select id="admin-cat-select" onchange="handleAdminCatSelect(this.value)" class="px-3 py-2.5 rounded-xl bg-surface-container border border-outline-variant text-xs text-on-surface font-semibold focus:outline-none focus:border-primary cursor-pointer">
          <option value="all">All 6 Categories</option>
          <option value="heritage">🏺 Heritage Crafts</option>
          <option value="footwear">⚡ Streetwear</option>
          <option value="tech">🎧 Spatial Tech</option>
          <option value="wellness">🌿 Ayurveda &amp; Wellness</option>
          <option value="gourmet">☕ Artisan Spices &amp; Coffee</option>
          <option value="jewelry">💎 Fine Jewelry</option>
        </select>

        <select id="admin-sort-select" onchange="handleAdminSortSelect(this.value)" class="px-3 py-2.5 rounded-xl bg-surface-container border border-outline-variant text-xs text-on-surface font-semibold focus:outline-none focus:border-primary cursor-pointer">
          <option value="rank">Sort: Composite Rank</option>
          <option value="sales">Sort: Highest Sales GMV</option>
          <option value="growth">Sort: Fastest Growth (%)</option>
          <option value="rating">Sort: Top Rating (★)</option>
          <option value="delivery">Sort: Fastest SLA (Days)</option>
          <option value="popularity">Sort: Popularity Index</option>
        </select>
      </div>

    </div>

    <!-- Status Filter Pills Bar -->
    <div class="flex items-center gap-2 overflow-x-auto pb-1 pt-1 border-t border-outline-variant/60 custom-scrollbar">
      <span class="text-xs font-bold text-outline uppercase tracking-wider shrink-0 mr-1">Status Filter:</span>
      <button id="pill-status-all" onclick="filterAdminByStatus('all')" class="admin-status-pill active px-3 py-1 rounded-xl text-xs font-bold bg-primary text-on-primary border border-primary transition-all shrink-0">
        All (12)
      </button>
      <button id="pill-status-active" onclick="filterAdminByStatus('active')" class="admin-status-pill px-3 py-1 rounded-xl text-xs font-medium bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant transition-all shrink-0">
        🟢 Active Ops (11)
      </button>
      <button id="pill-status-suspended" onclick="filterAdminByStatus('suspended')" class="admin-status-pill px-3 py-1 rounded-xl text-xs font-medium bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant transition-all shrink-0">
        🔴 Disabled / Suspended (1)
      </button>
      <button id="pill-status-kyc-verified" onclick="filterAdminByStatus('kyc_verified')" class="admin-status-pill px-3 py-1 rounded-xl text-xs font-medium bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant transition-all shrink-0">
        ✓ KYC Verified (11)
      </button>
      <button id="pill-status-kyc-pending" onclick="filterAdminByStatus('kyc_pending')" class="admin-status-pill px-3 py-1 rounded-xl text-xs font-medium bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant transition-all shrink-0">
        ⏳ KYC Pending (1)
      </button>
    </div>
  </div>

  <!-- Merchant Oversight Leaderboard Table (Interactive Row Click Opens Admin Insights Modal) -->
  <div class="rounded-2xl bg-surface-container-lowest border border-outline-variant overflow-hidden shadow-sm">
    <div class="overflow-x-auto custom-scrollbar">
      <table class="w-full text-left border-collapse min-w-[1100px]">
        <thead>
          <tr class="border-b border-outline-variant bg-surface-container-low text-[11px] font-bold text-outline uppercase tracking-wider">
            <th class="py-3.5 px-4 text-center w-14">Rank</th>
            <th class="py-3.5 px-4 min-w-[220px]">Store &amp; Category</th>
            <th class="py-3.5 px-4 min-w-[180px]">Owner &amp; Geolocation</th>
            <th class="py-3.5 px-4">Sales &amp; Growth</th>
            <th class="py-3.5 px-4">SLA Telemetry</th>
            <th class="py-3.5 px-4">KYC Compliance</th>
            <th class="py-3.5 px-4 text-center min-w-[140px]">Realtime Action</th>
            <th class="py-3.5 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody id="admin-stores-table-body" class="divide-y divide-outline-variant text-xs">
          <!-- Dynamically populated via loadAdminStoreRankings() -->
        </tbody>
      </table>
    </div>

    <!-- Empty State -->
    <div id="admin-no-stores-found" class="hidden py-16 text-center space-y-3">
      <span class="material-symbols-outlined text-4xl text-outline notranslate" translate="no">search_off</span>
      <h3 class="text-base font-bold text-on-surface">No stores match your search or filter</h3>
      <p class="text-xs text-on-surface-variant">Try resetting filters or searching with a different keyword.</p>
      <button onclick="resetAdminFilters()" class="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 transition-colors">
        Reset All Filters
      </button>
    </div>
  </div>

</div>
<!-- END TAB VIEW 2: STORE RANKING & MERCHANT OVERSIGHT -->

<!-- ========================================================================= -->
<!-- DYNAMIC ADMINISTRATIVE STORE INSIGHTS POP-UP WINDOW (ADMIN MODAL)         -->
<!-- ========================================================================= -->
<div id="admin-store-insights-modal" class="fixed inset-0 z-[100000] hidden overflow-y-auto bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 transition-all duration-300">
  <div class="relative w-full max-w-5xl bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
    
    <!-- Modal Header with Store Identity, Enable/Disable Switch & Close Button -->
    <div class="p-6 sm:p-8 bg-surface-container-low border-b border-outline-variant">
      <div class="flex items-start justify-between gap-4">
        
        <div class="flex items-center gap-4">
          <div id="admin-modal-cat-icon" class="w-14 h-14 rounded-2xl bg-surface-container-high text-primary border border-outline-variant flex items-center justify-center text-3xl shrink-0 notranslate" translate="no">
            🏺
          </div>
          <div>
            <div class="flex items-center gap-2 flex-wrap mb-1">
              <span id="admin-modal-id-badge" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-primary/10 text-primary border border-primary/20">
                STORE-IN-001
              </span>
              <span id="admin-modal-cat-badge" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-surface-container text-on-surface-variant border border-outline-variant">
                Heritage Crafts
              </span>
              <span id="admin-modal-since-badge" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-surface-container text-on-surface-variant">
                Since Oct 2021
              </span>
              <span id="admin-modal-kyc-badge" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                ✓ KYC Verified
              </span>
            </div>
            
            <h3 id="admin-modal-title" class="text-2xl sm:text-3xl font-black font-display text-on-surface tracking-tight flex items-center gap-2">
              Store: ArtisanCrafts by Priya
            </h3>
            <p id="admin-modal-slug-line" class="text-xs sm:text-sm text-on-surface-variant mt-0.5">
              Slug: /store/artisancrafts • Domain: direct.artisancrafts.in • Theme: Royal Jaipur Luxe
            </p>
          </div>
        </div>

        <!-- Realtime Store Activation Switch & Close -->
        <div class="flex items-center gap-3 shrink-0">
          <!-- Toggle Button inside Modal Header -->
          <button id="admin-modal-toggle-btn" onclick="toggleActiveFromModal()" class="px-4 py-2 rounded-xl text-xs font-bold text-white transition-all flex items-center gap-1.5 cursor-pointer shadow-md">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">power_settings_new</span>
            <span id="admin-modal-toggle-label">Active (Enabled)</span>
          </button>

          <button onclick="window.closeAdminStoreInsightsModal()" class="w-10 h-10 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface flex items-center justify-center transition-colors cursor-pointer" title="Close Modal (Esc)">
            <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
          </button>
        </div>

      </div>
    </div>

    <!-- Modal Scrollable Content: 4 Administrative Dimension Dossiers -->
    <div class="p-6 sm:p-8 space-y-6 max-h-[calc(85vh-160px)] overflow-y-auto custom-scrollbar">
      
      <!-- GRID 1: OWNER PII & GEOLOCATION ADDRESS CARDS -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        <!-- Owner Details Card -->
        <div class="p-5 rounded-2xl bg-surface-container-low border border-outline-variant space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-outline-variant/60">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary text-base notranslate" translate="no">person</span>
              <h4 class="font-display font-black text-xs uppercase tracking-wider text-on-surface">Merchant Owner &amp; Personal Details</h4>
            </div>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-primary/10 text-primary border border-primary/20">Aadhaar/PAN Linked</span>
          </div>

          <div class="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <span class="text-outline text-[11px] block">Full Name:</span>
              <span id="admin-modal-owner-name" class="font-bold text-on-surface">Priya Sharma</span>
            </div>
            <div>
              <span class="text-outline text-[11px] block">Phone (Verified):</span>
              <span id="admin-modal-owner-phone" class="font-mono font-bold text-primary">+91 98290 14820</span>
            </div>
            <div>
              <span class="text-outline text-[11px] block">Email:</span>
              <span id="admin-modal-owner-email" class="font-mono text-on-surface truncate block">priya@artisancrafts.in</span>
            </div>
            <div>
              <span class="text-outline text-[11px] block">PAN Number:</span>
              <span id="admin-modal-owner-pan" class="font-mono font-bold text-amber-400">ABCPS1289K</span>
            </div>
            <div>
              <span class="text-outline text-[11px] block">GSTIN:</span>
              <span id="admin-modal-gstin" class="font-mono font-bold text-emerald-400">08AAACA1122D1ZP</span>
            </div>
            <div>
              <span class="text-outline text-[11px] block">Aadhaar (Masked):</span>
              <span id="admin-modal-aadhaar" class="font-mono text-on-surface">XXXX-XXXX-8921</span>
            </div>
          </div>
        </div>

        <!-- Address & Geolocation Card -->
        <div class="p-5 rounded-2xl bg-surface-container-low border border-outline-variant space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-outline-variant/60">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-400 text-base notranslate" translate="no">location_on</span>
              <h4 class="font-display font-black text-xs uppercase tracking-wider text-on-surface">Address &amp; Geolocation</h4>
            </div>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">GPS Verified</span>
          </div>

          <div class="space-y-2 text-xs">
            <div>
              <span class="text-outline text-[11px] block">Street Address:</span>
              <span id="admin-modal-street" class="font-medium text-on-surface">42 Johari Bazaar, Pink City Heritage Quarter</span>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <span class="text-outline text-[11px] block">City &amp; State:</span>
                <span id="admin-modal-city-state" class="font-bold text-on-surface">Jaipur, Rajasthan</span>
              </div>
              <div>
                <span class="text-outline text-[11px] block">Pincode:</span>
                <span id="admin-modal-pincode" class="font-mono font-bold text-on-surface">302003</span>
              </div>
            </div>
            <div class="pt-2 border-t border-outline-variant/40 flex items-center justify-between">
              <div>
                <span class="text-outline text-[11px] block">Coordinates (Lat, Lng):</span>
                <span id="admin-modal-coords" class="font-mono text-[11px] text-cyan-400">26.9124° N, 75.7873° E</span>
              </div>
              <a id="admin-modal-map-link" href="https://maps.google.com/?q=26.9124,75.7873" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-surface-container text-primary hover:bg-surface-container-high border border-outline-variant text-[11px] font-bold flex items-center gap-1">
                <span>View Map</span>
                <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
              </a>
            </div>
          </div>
        </div>

      </div>

      <!-- GRID 2: OPERATIONAL INSIGHTS (REVENUE, ORDERS, RETURNS, TICKETS, COMPLAINTS) -->
      <div class="p-5 rounded-2xl bg-surface-container-low border border-outline-variant space-y-4">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-base notranslate" translate="no">monitoring</span>
            <h4 class="font-display font-black text-xs uppercase tracking-wider text-on-surface">
              Operational Insights &amp; Escalation Telemetry
            </h4>
          </div>
          <span class="text-xs font-mono font-bold text-emerald-400">DB Live Sync: 0ms</span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          
          <!-- Gross Revenue -->
          <div class="p-3.5 rounded-xl bg-surface-container border border-outline-variant">
            <span class="text-[10px] font-bold text-outline uppercase tracking-wider block">Total Revenue</span>
            <div id="admin-modal-revenue" class="text-base font-black font-display text-on-surface mt-0.5">₹48.25L</div>
            <span id="admin-modal-growth" class="text-[10px] font-bold text-emerald-400 block">+34.6% QoQ</span>
          </div>

          <!-- Total Orders -->
          <div class="p-3.5 rounded-xl bg-surface-container border border-outline-variant">
            <span class="text-[10px] font-bold text-outline uppercase tracking-wider block">Total Orders</span>
            <div id="admin-modal-orders" class="text-base font-black font-display text-on-surface mt-0.5">1,870</div>
            <span class="text-[10px] font-mono text-outline block">99.2% Fulfilled</span>
          </div>

          <!-- Total Returns (RTO) -->
          <div class="p-3.5 rounded-xl bg-surface-container border border-outline-variant">
            <span class="text-[10px] font-bold text-outline uppercase tracking-wider block">Returns / RTO</span>
            <div id="admin-modal-returns" class="text-base font-black font-display text-rose-400 mt-0.5">12 (0.6%)</div>
            <span class="text-[10px] font-mono text-emerald-400 block">Lowest in Class</span>
          </div>

          <!-- Pending Orders -->
          <div class="p-3.5 rounded-xl bg-surface-container border border-outline-variant">
            <span class="text-[10px] font-bold text-outline uppercase tracking-wider block">Pending Orders</span>
            <div id="admin-modal-pending" class="text-base font-black font-display text-amber-400 mt-0.5">8 In-Transit</div>
            <span class="text-[10px] font-mono text-outline block">&lt; 24h SLA Dispatch</span>
          </div>

          <!-- Support Tickets -->
          <div class="p-3.5 rounded-xl bg-surface-container border border-outline-variant">
            <span class="text-[10px] font-bold text-outline uppercase tracking-wider block">Support Tickets</span>
            <div id="admin-modal-tickets" class="text-base font-black font-display text-cyan-400 mt-0.5">14 (100% Solved)</div>
            <span class="text-[10px] font-mono text-emerald-400 block">&lt; 15s Avg SLA</span>
          </div>

          <!-- Total Complaints -->
          <div class="p-3.5 rounded-xl bg-surface-container border border-outline-variant">
            <span class="text-[10px] font-bold text-outline uppercase tracking-wider block">Complaints</span>
            <div id="admin-modal-complaints" class="text-base font-black font-display text-emerald-400 mt-0.5">0 Active</div>
            <span class="text-[10px] font-mono text-outline block">100% Resolved</span>
          </div>

        </div>
      </div>

      <!-- GRID 3: SLA & FEEDBACK TELEMETRY METRICS -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        
        <div class="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant">
          <span class="text-[10px] font-bold text-outline uppercase tracking-wider block">Product Quality</span>
          <div id="admin-modal-quality" class="text-lg font-black font-display text-amber-400 mt-0.5">4.96 ★</div>
          <span class="text-[10px] font-mono text-emerald-400 block">100% Quality Score</span>
        </div>

        <div class="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant">
          <span class="text-[10px] font-bold text-outline uppercase tracking-wider block">Delivery SLA</span>
          <div id="admin-modal-delivery" class="text-lg font-black font-display text-cyan-400 mt-0.5">1.8 Days</div>
          <span class="text-[10px] font-mono text-emerald-400 block">99.4% On-Time SLA</span>
        </div>

        <div class="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant">
          <span class="text-[10px] font-bold text-outline uppercase tracking-wider block">Customer Support</span>
          <div id="admin-modal-support" class="text-lg font-black font-display text-primary mt-0.5">&lt; 12s</div>
          <span class="text-[10px] font-mono text-emerald-400 block">Instant SLA Resolution</span>
        </div>

        <div class="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant">
          <span class="text-[10px] font-bold text-outline uppercase tracking-wider block">Value Rating</span>
          <div id="admin-modal-value" class="text-lg font-black font-display text-emerald-400 mt-0.5">4.94 ★</div>
          <span class="text-[10px] font-mono text-outline block">99% Price/Value Index</span>
        </div>

      </div>

    </div>

    <!-- Modal Footer Actions -->
    <div class="p-4 sm:px-8 border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-3 shrink-0">
      <div class="flex items-center gap-2 text-xs text-outline">
        <span class="material-symbols-outlined text-sm text-primary notranslate" translate="no">verified_user</span>
        <span>Administrative SuperAdmin Dossier • Direct DB Execution</span>
      </div>

      <div class="flex items-center gap-2.5">
        <button onclick="window.printStoreDossier()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-surface-container hover:bg-surface-container-high text-on-surface border border-outline-variant transition-all flex items-center gap-1.5 cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>
          <span>Print Dossier</span>
        </button>

        <button onclick="window.shareCurrentStoreDossier()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-surface-container hover:bg-surface-container-high text-on-surface border border-outline-variant transition-all flex items-center gap-1.5 cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">share</span>
          <span>Share</span>
        </button>

        <a id="admin-modal-visit-link" href="#" target="_blank" rel="noopener noreferrer" class="px-5 py-2 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-600/30 transition-all flex items-center gap-1.5 cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
          <span>Visit Storefront</span>
          <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
        </a>
      </div>
    </div>

  </div>
</div>
`;

if (html.includes(targetMainEnd)) {
  html = html.replace(targetMainEnd, rankingViewAndModalHtml + '\n' + targetMainEnd);
  console.log('✓ Injected #admin-view-ranking and #admin-store-insights-modal into <main>');
} else {
  console.error('Could not find </main>');
}

// 4. Inject Admin Controller Script for Store Ranking
const adminControllerScript = `
<!-- ========================================================================= -->
<!-- SUPERADMIN STORE RANKING & OVERSIGHT CONTROLLER                           -->
<!-- ========================================================================= -->
<script>
  let ADMIN_STORES = [];
  let adminCategory = 'all';
  let adminStatus = 'all';
  let adminSearch = '';
  let adminSort = 'rank';
  let activeAdminStore = null;

  // Tab switcher (Overview vs Ranking)
  window.switchAdminTab = function(tabName) {
    const overviewView = document.getElementById('admin-view-overview');
    const rankingView = document.getElementById('admin-view-ranking');
    const navOverview = document.getElementById('nav-tab-overview');
    const navRanking = document.getElementById('nav-tab-ranking');

    if (tabName === 'ranking') {
      if (overviewView) overviewView.classList.add('hidden');
      if (rankingView) rankingView.classList.remove('hidden');
      
      if (navOverview) {
        navOverview.className = 'flex items-center justify-between px-space-md py-space-sm rounded text-on-surface-variant font-label-md text-label-md hover:bg-surface-container hover:text-on-surface cursor-pointer transition-colors';
        const pulse = navOverview.querySelector('.animate-pulse');
        if (pulse) pulse.classList.add('hidden');
      }
      if (navRanking) {
        navRanking.className = 'flex items-center justify-between px-space-md py-space-sm rounded bg-surface-container-high text-primary border-l-2 border-primary font-label-md text-label-md cursor-pointer transition-colors';
      }

      window.location.hash = '#ranking';
      if (ADMIN_STORES.length === 0) {
        loadAdminStoreRankings();
      }
    } else {
      if (rankingView) rankingView.classList.add('hidden');
      if (overviewView) overviewView.classList.remove('hidden');

      if (navRanking) {
        navRanking.className = 'flex items-center justify-between px-space-md py-space-sm rounded text-on-surface-variant font-label-md text-label-md hover:bg-surface-container hover:text-on-surface cursor-pointer transition-colors';
      }
      if (navOverview) {
        navOverview.className = 'flex items-center justify-between px-space-md py-space-sm rounded bg-surface-container-high text-primary border-l-2 border-primary font-label-md text-label-md cursor-pointer transition-colors';
        const pulse = navOverview.querySelector('.animate-pulse');
        if (pulse) pulse.classList.remove('hidden');
      }

      window.location.hash = '';
    }
  };

  // Fetch Store Rankings from Backend API
  async function loadAdminStoreRankings() {
    try {
      const res = await fetch('/api/stores/rankings');
      const data = await res.json();
      if (data && data.rankings && data.rankings.length > 0) {
        ADMIN_STORES = data.rankings;
      } else {
        fallbackAdminStores();
      }
    } catch (e) {
      console.warn('API error, using fallback data:', e);
      fallbackAdminStores();
    }
    renderAdminStoresTable();
    updateStatusCountBadges();
  }

  function fallbackAdminStores() {
    if (window.LIVE_STORES_DATA) {
      ADMIN_STORES = window.LIVE_STORES_DATA.map((s, idx) => ({
        ...s,
        isActive: idx !== 4, // 1 suspended for demonstration
        status: idx === 4 ? 'SUSPENDED' : 'ACTIVE',
        kyc: {
          status: idx === 11 ? 'PENDING_KYC' : 'VERIFIED',
          pan: s.pan || 'ABCPS1289K',
          gstin: s.gstin || '08AAACA1122D1ZP',
          verifiedAt: '2023-11-15'
        },
        owner: s.owner || {
          name: 'Priya Sharma',
          phone: '+91 98290 14820',
          email: s.slug + '@sellerhub.in'
        },
        address: s.address || {
          street: '42 Heritage Quarter',
          city: 'Jaipur',
          state: 'Rajasthan',
          pincode: '302003',
          lat: 26.9124,
          lng: 75.7873
        },
        stats: {
          rankingPosition: idx + 1,
          totalRevenue: 4825000 - (idx * 220000),
          revenueGrowthPercent: 34.6 - (idx * 1.5),
          popularityScore: 99 - idx,
          likes: 14800 - (idx * 500),
          dislikes: 95 + (idx * 10),
          totalPurchased: 5420 - (idx * 200),
          totalOrders: 1870 - (idx * 80),
          totalReturns: 12 + idx,
          totalPending: 8 + (idx % 4),
          totalTickets: 14 + idx,
          totalComplaints: idx === 4 ? 3 : 0
        }
      }));
    }
  }

  function updateStatusCountBadges() {
    const activeCount = ADMIN_STORES.filter(s => s.isActive !== false).length;
    const suspendedCount = ADMIN_STORES.length - activeCount;
    const badge = document.getElementById('admin-active-count-badge');
    if (badge) {
      badge.textContent = \`\${activeCount} Active • \${suspendedCount} Suspended\`;
    }

    const pillAll = document.getElementById('pill-status-all');
    if (pillAll) pillAll.textContent = \`All (\${ADMIN_STORES.length})\`;
    const pillActive = document.getElementById('pill-status-active');
    if (pillActive) pillActive.textContent = \`🟢 Active Ops (\${activeCount})\`;
    const pillSusp = document.getElementById('pill-status-suspended');
    if (pillSusp) pillSusp.textContent = \`🔴 Disabled / Suspended (\${suspendedCount})\`;
  }

  // Filter Handlers
  window.filterAdminByStatus = function(st) {
    adminStatus = st;
    document.querySelectorAll('.admin-status-pill').forEach(btn => {
      btn.className = 'admin-status-pill px-3 py-1 rounded-xl text-xs font-medium bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant transition-all shrink-0';
    });
    const activeBtn = document.getElementById('pill-status-' + st.replace('_', '-'));
    if (activeBtn) {
      activeBtn.className = 'admin-status-pill active px-3 py-1 rounded-xl text-xs font-bold bg-primary text-on-primary border border-primary transition-all shrink-0';
    }
    renderAdminStoresTable();
  };

  window.handleAdminCatSelect = function(val) {
    adminCategory = val;
    renderAdminStoresTable();
  };

  window.handleAdminSortSelect = function(val) {
    adminSort = val;
    renderAdminStoresTable();
  };

  window.handleAdminStoreSearch = function(val) {
    adminSearch = (val || '').trim().toLowerCase();
    const clearBtn = document.getElementById('admin-search-clear');
    if (clearBtn) {
      if (adminSearch) clearBtn.classList.remove('hidden');
      else clearBtn.classList.add('hidden');
    }
    renderAdminStoresTable();
  };

  window.clearAdminStoreSearch = function() {
    const input = document.getElementById('admin-store-search');
    if (input) input.value = '';
    adminSearch = '';
    const clearBtn = document.getElementById('admin-search-clear');
    if (clearBtn) clearBtn.classList.add('hidden');
    renderAdminStoresTable();
  };

  window.resetAdminFilters = function() {
    adminCategory = 'all';
    adminStatus = 'all';
    adminSearch = '';
    adminSort = 'rank';
    const input = document.getElementById('admin-store-search');
    if (input) input.value = '';
    const catSelect = document.getElementById('admin-cat-select');
    if (catSelect) catSelect.value = 'all';
    const sortSelect = document.getElementById('admin-sort-select');
    if (sortSelect) sortSelect.value = 'rank';
    filterAdminByStatus('all');
  };

  // Render Table Rows
  function renderAdminStoresTable() {
    const tbody = document.getElementById('admin-stores-table-body');
    const noResults = document.getElementById('admin-no-stores-found');
    if (!tbody) return;

    let filtered = [...ADMIN_STORES];

    // Category filter
    if (adminCategory !== 'all') {
      filtered = filtered.filter(s => s.category === adminCategory || s.categorySlug === adminCategory);
    }

    // Status filter
    if (adminStatus === 'active') {
      filtered = filtered.filter(s => s.isActive !== false);
    } else if (adminStatus === 'suspended') {
      filtered = filtered.filter(s => s.isActive === false);
    } else if (adminStatus === 'kyc_verified') {
      filtered = filtered.filter(s => (s.kyc?.status || s.status) === 'VERIFIED');
    } else if (adminStatus === 'kyc_pending') {
      filtered = filtered.filter(s => (s.kyc?.status || s.status) === 'PENDING_KYC');
    }

    // Search query filter
    if (adminSearch) {
      filtered = filtered.filter(s => {
        const name = (s.name || '').toLowerCase();
        const id = (s.id || '').toLowerCase();
        const owner = (s.owner?.name || '').toLowerCase();
        const city = (s.address?.city || '').toLowerCase();
        const state = (s.address?.state || '').toLowerCase();
        const gstin = (s.kyc?.gstin || s.gstin || '').toLowerCase();
        const pan = (s.kyc?.pan || s.pan || '').toLowerCase();
        return name.includes(adminSearch) || id.includes(adminSearch) || owner.includes(adminSearch) || city.includes(adminSearch) || state.includes(adminSearch) || gstin.includes(adminSearch) || pan.includes(adminSearch);
      });
    }

    // Sorting
    filtered.sort((a, b) => {
      if (adminSort === 'sales') {
        return (b.stats?.totalRevenue || 0) - (a.stats?.totalRevenue || 0);
      } else if (adminSort === 'growth') {
        return (b.stats?.revenueGrowthPercent || 0) - (a.stats?.revenueGrowthPercent || 0);
      } else if (adminSort === 'rating') {
        return (b.feedback?.overallScore || 0) - (a.feedback?.overallScore || 0);
      } else if (adminSort === 'delivery') {
        return parseFloat(a.feedback?.avgDeliveryDays || '99') - parseFloat(b.feedback?.avgDeliveryDays || '99');
      } else if (adminSort === 'popularity') {
        return (b.stats?.popularityScore || 0) - (a.stats?.popularityScore || 0);
      } else {
        return (a.stats?.rankingPosition || 99) - (b.stats?.rankingPosition || 99);
      }
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      if (noResults) noResults.classList.remove('hidden');
      return;
    }

    if (noResults) noResults.classList.add('hidden');

    tbody.innerHTML = filtered.map((store, idx) => {
      const rank = store.stats?.rankingPosition || (idx + 1);
      const isActive = store.isActive !== false;
      const kycStatus = store.kyc?.status || store.status || 'VERIFIED';
      const revenueLakhs = (store.stats?.totalRevenue ? (store.stats.totalRevenue / 100000).toFixed(2) : '48.25') + 'L';
      const growth = store.stats?.revenueGrowthPercent || '34.6';
      const fb = store.feedback || {};
      const ow = store.owner || {};
      const ad = store.address || {};

      let rankBadge = \`<span class="font-mono font-bold text-xs text-outline">#\${rank}</span>\`;
      if (rank === 1) rankBadge = \`<span class="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 font-black text-xs inline-flex items-center justify-center shadow-sm">1</span>\`;
      else if (rank === 2) rankBadge = \`<span class="w-7 h-7 rounded-lg bg-slate-300 text-slate-950 font-black text-xs inline-flex items-center justify-center shadow-sm">2</span>\`;
      else if (rank === 3) rankBadge = \`<span class="w-7 h-7 rounded-lg bg-amber-700 text-white font-black text-xs inline-flex items-center justify-center shadow-sm">3</span>\`;

      const statusBtn = isActive 
        ? \`<button onclick="toggleStoreStatus('\${store.id}', true, event)" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/20 text-emerald-400 hover:bg-rose-500/20 hover:text-rose-400 border border-emerald-500/30 hover:border-rose-500/30 transition-all flex items-center justify-center gap-1 group/btn w-full">
            <span class="w-2 h-2 rounded-full bg-emerald-400 group-hover/btn:bg-rose-400"></span>
            <span class="group-hover/btn:hidden">Active</span>
            <span class="hidden group-hover/btn:inline">Disable</span>
          </button>\`
        : \`<button onclick="toggleStoreStatus('\${store.id}', false, event)" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/20 text-rose-400 hover:bg-emerald-500/20 hover:text-emerald-400 border border-rose-500/30 hover:border-emerald-500/30 transition-all flex items-center justify-center gap-1 group/btn w-full">
            <span class="w-2 h-2 rounded-full bg-rose-400 group-hover/btn:bg-emerald-400"></span>
            <span class="group-hover/btn:hidden">Suspended</span>
            <span class="hidden group-hover/btn:inline">Enable</span>
          </button>\`;

      return \`
        <tr onclick="openAdminStoreInsightsModal('\${store.id}')" class="hover:bg-surface-container-high transition-colors cursor-pointer group">
          <td class="py-4 px-4 text-center">\${rankBadge}</td>
          
          <!-- Store & Category -->
          <td class="py-4 px-4">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-center text-lg shrink-0 notranslate" translate="no">
                \${getCategoryEmoji(store.category || store.categorySlug)}
              </div>
              <div class="min-w-0">
                <h4 class="font-display font-extrabold text-sm text-on-surface group-hover:text-primary transition-colors truncate flex items-center gap-1">
                  <span>\${store.name}</span>
                  \${kycStatus === 'VERIFIED' ? '<span class="material-symbols-outlined text-emerald-400 text-sm notranslate" translate="no">verified</span>' : ''}
                </h4>
                <div class="flex items-center gap-2 text-[11px] text-outline mt-0.5">
                  <span class="font-mono text-primary font-semibold">\${store.id}</span>
                  <span>•</span>
                  <span>\${store.categoryDisplayName || store.category}</span>
                </div>
              </div>
            </div>
          </td>

          <!-- Owner & Geolocation -->
          <td class="py-4 px-4">
            <div class="font-bold text-on-surface truncate">\${ow.name || 'Priya Sharma'}</div>
            <div class="text-[11px] text-outline flex items-center gap-1 mt-0.5">
              <span class="material-symbols-outlined text-[13px] text-emerald-400 notranslate" translate="no">location_on</span>
              <span>\${ad.city || 'Jaipur'}, \${ad.state || 'Rajasthan'}</span>
            </div>
            <div class="font-mono text-[10px] text-outline">\${ow.phone || '+91 98290 14820'}</div>
          </td>

          <!-- Sales & Growth -->
          <td class="py-4 px-4">
            <div class="font-display font-black text-sm text-on-surface">₹\${revenueLakhs}</div>
            <div class="text-[11px] font-bold text-emerald-400 flex items-center gap-0.5">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">trending_up</span>
              <span>+\${growth}% QoQ</span>
            </div>
          </td>

          <!-- SLA Telemetry -->
          <td class="py-4 px-4">
            <div class="flex items-center gap-1 font-bold text-amber-400 text-xs">
              <span>\${fb.productQuality || 4.96} ★</span>
              <span class="text-outline text-[10px] font-normal">Quality</span>
            </div>
            <div class="text-[11px] font-mono text-cyan-400 font-semibold">\${fb.avgDeliveryDays || '1.8d'} SLA</div>
            <div class="text-[10px] text-outline font-mono">\${fb.supportResolutionSecs || '< 12s'} support</div>
          </td>

          <!-- KYC Compliance -->
          <td class="py-4 px-4">
            \${kycStatus === 'VERIFIED'
              ? \`<span class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 w-fit">
                  <span class="material-symbols-outlined text-xs notranslate" translate="no">check_circle</span>
                  <span>GSTIN Verified</span>
                </span>\`
              : \`<span class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 w-fit">
                  <span class="material-symbols-outlined text-xs notranslate" translate="no">pending</span>
                  <span>KYC Pending</span>
                </span>\`
            }
          </td>

          <!-- Realtime Toggle Button -->
          <td class="py-4 px-4 text-center">
            \${statusBtn}
          </td>

          <!-- Actions -->
          <td class="py-4 px-4 text-right">
            <div class="inline-flex items-center gap-1.5" onclick="event.stopPropagation()">
              <button onclick="openAdminStoreInsightsModal('\${store.id}')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold text-primary bg-surface-container hover:bg-surface-container-high border border-outline-variant transition-colors" title="View Full Administrative Insights Dossier">
                Insights
              </button>
              <a href="/store/\${store.slug}" target="_blank" rel="noopener noreferrer" class="p-1.5 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container transition-colors" title="Open Storefront in New Tab">
                <span class="material-symbols-outlined text-base notranslate" translate="no">open_in_new</span>
              </a>
            </div>
          </td>
        </tr>
      \`;
    }).join('');
  }

  function getCategoryEmoji(cat) {
    const map = {
      heritage: '🏺',
      footwear: '⚡',
      tech: '🎧',
      wellness: '🌿',
      gourmet: '☕',
      jewelry: '💎'
    };
    return map[cat] || '🛍️';
  }

  // Realtime Store Enable / Disable Toggle Action
  window.toggleStoreStatus = async function(storeId, currentActive, event) {
    if (event) event.stopPropagation();

    const newActive = !currentActive;
    const store = ADMIN_STORES.find(s => s.id === storeId || s.slug === storeId);
    if (store) {
      store.isActive = newActive;
      store.status = newActive ? 'ACTIVE' : 'SUSPENDED';
    }

    renderAdminStoresTable();
    updateStatusCountBadges();

    // Update modal if currently opened
    if (activeAdminStore && (activeAdminStore.id === storeId || activeAdminStore.slug === storeId)) {
      activeAdminStore.isActive = newActive;
      activeAdminStore.status = newActive ? 'ACTIVE' : 'SUSPENDED';
      updateAdminModalActiveState(newActive);
    }

    try {
      const res = await fetch(\`/api/admin/stores/\${storeId}/status\`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: newActive })
      });
      const data = await res.json();
      if (data && data.success) {
        if (window.showSovereignToast) {
          window.showSovereignToast(
            newActive ? 'Store Activated ✓' : 'Store Suspended',
            data.message || \`Store has been \${newActive ? 'enabled' : 'disabled'}.\`,
            newActive ? 'success' : 'warning'
          );
        }
      }
    } catch (err) {
      console.error('Error persisting store status:', err);
    }
  };

  // Toggle active from inside the Administrative Modal
  window.toggleActiveFromModal = function() {
    if (!activeAdminStore) return;
    const currentActive = activeAdminStore.isActive !== false;
    window.toggleStoreStatus(activeAdminStore.id, currentActive, null);
  };

  function updateAdminModalActiveState(isActive) {
    const btn = document.getElementById('admin-modal-toggle-btn');
    const label = document.getElementById('admin-modal-toggle-label');
    if (isActive) {
      btn.className = 'px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-rose-600 transition-all flex items-center gap-1.5 cursor-pointer shadow-md';
      label.textContent = 'Active (Enabled)';
    } else {
      btn.className = 'px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-emerald-600 transition-all flex items-center gap-1.5 cursor-pointer shadow-md';
      label.textContent = 'Suspended (Disabled)';
    }
  }

  // Open Administrative Store Insights Modal
  window.openAdminStoreInsightsModal = async function(storeId) {
    const modal = document.getElementById('admin-store-insights-modal');
    if (!modal) return;

    let store = ADMIN_STORES.find(s => s.id === storeId || s.slug === storeId);
    
    // Silently fetch deep backend administrative dossier
    try {
      const res = await fetch(\`/api/admin/stores/\${storeId}/insights\`);
      const data = await res.json();
      if (data && data.store) {
        store = { ...store, ...data.store };
      }
    } catch (e) {
      // Use in-memory store
    }

    if (!store) return;
    activeAdminStore = store;

    const isActive = store.isActive !== false;
    const kyc = store.kyc || {};
    const ow = store.owner || {};
    const ad = store.address || {};
    const st = store.stats || {};
    const fb = store.feedback || {};

    // Header Info
    document.getElementById('admin-modal-title').textContent = \`Store: \${store.name}\`;
    document.getElementById('admin-modal-id-badge').textContent = store.id || 'STORE-IN-001';
    document.getElementById('admin-modal-cat-badge').textContent = store.categoryDisplayName || store.category || 'D2C Merchant';
    document.getElementById('admin-modal-cat-icon').textContent = getCategoryEmoji(store.category || store.categorySlug);
    document.getElementById('admin-modal-since-badge').textContent = \`Since \${store.storeSince || 'Oct 2021'}\`;
    document.getElementById('admin-modal-slug-line').textContent = \`Slug: /store/\${store.slug} • Domain: direct.\${store.slug}.in • Theme: \${store.themeName || 'Sovereign D2C'}\`;

    const kycBadge = document.getElementById('admin-modal-kyc-badge');
    if (kyc.status === 'VERIFIED' || store.status === 'VERIFIED') {
      kycBadge.className = 'px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30';
      kycBadge.textContent = '✓ KYC Verified';
    } else {
      kycBadge.className = 'px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30';
      kycBadge.textContent = '⏳ KYC Pending';
    }

    updateAdminModalActiveState(isActive);

    // Owner PII
    document.getElementById('admin-modal-owner-name').textContent = ow.name || 'Priya Sharma';
    document.getElementById('admin-modal-owner-phone').textContent = ow.phone || '+91 98290 14820';
    document.getElementById('admin-modal-owner-email').textContent = ow.email || (store.slug + '@sellerhub.in');
    document.getElementById('admin-modal-owner-pan').textContent = ow.pan || kyc.pan || store.pan || 'ABCPS1289K';
    document.getElementById('admin-modal-gstin').textContent = kyc.gstin || store.gstin || '08AAACA1122D1ZP';
    document.getElementById('admin-modal-aadhaar').textContent = ow.aadhaarMasked || 'XXXX-XXXX-8921';

    // Address & Geolocation
    document.getElementById('admin-modal-street').textContent = ad.street || '42 Heritage Quarter';
    document.getElementById('admin-modal-city-state').textContent = \`\${ad.city || 'Jaipur'}, \${ad.state || 'Rajasthan'}\`;
    document.getElementById('admin-modal-pincode').textContent = ad.pincode || '302003';
    
    const lat = ad.lat || 26.9124;
    const lng = ad.lng || 75.7873;
    document.getElementById('admin-modal-coords').textContent = \`\${lat}° N, \${lng}° E\`;
    document.getElementById('admin-modal-map-link').href = \`https://maps.google.com/?q=\${lat},\${lng}\`;

    // Operational Metrics
    const revLakhs = (st.totalRevenue ? (st.totalRevenue / 100000).toFixed(2) : '48.25') + 'L';
    document.getElementById('admin-modal-revenue').textContent = \`₹\${revLakhs}\`;
    document.getElementById('admin-modal-growth').textContent = \`+\${st.revenueGrowthPercent || 34.6}% QoQ\`;
    document.getElementById('admin-modal-orders').textContent = (st.totalOrders || 1870).toLocaleString();
    document.getElementById('admin-modal-returns').textContent = \`\${st.totalReturns || 12} (\${fb.rtoRate || '0.6%'})\`;
    document.getElementById('admin-modal-pending').textContent = \`\${st.totalPending || 8} Pending\`;
    document.getElementById('admin-modal-tickets').textContent = \`\${st.totalTickets || 14} Tickets\`;
    document.getElementById('admin-modal-complaints').textContent = \`\${st.totalComplaints || 0} Active\`;

    // SLA Dimensions
    document.getElementById('admin-modal-quality').textContent = \`\${fb.productQuality || 4.96} ★\`;
    document.getElementById('admin-modal-delivery').textContent = \`\${fb.avgDeliveryDays || '1.8 Days'}\`;
    document.getElementById('admin-modal-support').textContent = \`\${fb.supportResolutionSecs || '< 12s'}\`;
    document.getElementById('admin-modal-value').textContent = \`\${fb.valueForMoney || 4.94} ★\`;

    // Action Links
    document.getElementById('admin-modal-visit-link').href = \`/store/\${store.slug}\`;

    modal.classList.remove('hidden');
  };

  window.closeAdminStoreInsightsModal = function() {
    const modal = document.getElementById('admin-store-insights-modal');
    if (modal) modal.classList.add('hidden');
  };

  // Close modal on Escape or backdrop click
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      window.closeAdminStoreInsightsModal();
    }
  });

  const adminModalEl = document.getElementById('admin-store-insights-modal');
  if (adminModalEl) {
    adminModalEl.addEventListener('click', function(e) {
      if (e.target === adminModalEl) {
        window.closeAdminStoreInsightsModal();
      }
    });
  }

  // Export Tools
  window.exportAdminStoresCsv = function() {
    window.location.href = '/api/admin/stores/export/csv';
  };

  window.exportAdminStoresPdf = function() {
    window.print();
  };

  window.printStoreRankingReport = function() {
    window.print();
  };

  window.printStoreDossier = function() {
    window.print();
  };

  window.shareAdminRankingView = function() {
    const shareUrl = window.location.origin + '/store-ranking';
    if (navigator.share) {
      navigator.share({
        title: 'SellerHub Sovereign Store Leaderboard',
        text: 'Pan-India Sovereign Merchant Directory & Real-time SLAs.',
        url: shareUrl
      }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).then(() => {
        if (window.showSovereignToast) {
          window.showSovereignToast('Link Copied', 'Store Leaderboard link copied to clipboard.');
        }
      });
    }
  };

  window.shareCurrentStoreDossier = function() {
    if (!activeAdminStore) return;
    const shareUrl = window.location.origin + '/store/' + activeAdminStore.slug;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).then(() => {
        if (window.showSovereignToast) {
          window.showSovereignToast('Store Link Copied', \`Link for \${activeAdminStore.name} copied to clipboard.\`);
        }
      });
    }
  };

  // Check URL hash on page load (#ranking)
  document.addEventListener('DOMContentLoaded', () => {
    if (window.location.hash === '#ranking' || window.location.search.includes('tab=ranking')) {
      switchAdminTab('ranking');
    }
  });
</script>
`;

// Insert the controller script right before </body>
const bodyCloseIdx = html.lastIndexOf('</body>');
if (bodyCloseIdx !== -1) {
  html = html.slice(0, bodyCloseIdx) + adminControllerScript + '\n</body>' + html.slice(bodyCloseIdx + 7);
  console.log('✓ Injected admin controller script into superadmin_console.html');
}

fs.writeFileSync(filePath, html, 'utf8');
console.log('superadmin_console.html enhancement finished successfully.');

