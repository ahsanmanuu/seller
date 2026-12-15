// Script to enhance platform_theme.js with universal Store Analytics Modal and card click handlers
import fs from 'fs';
import path from 'path';

const filePath = path.join(process.cwd(), 'stitch-designs', 'platform_theme.js');
let code = fs.readFileSync(filePath, 'utf8');

// 1. Update card creation in renderLiveStoresCards to add cursor-pointer, onclick, and event.stopPropagation()
const targetCardCreation = `      const card = document.createElement('div');
      card.id = \`store-card-\${store.id}\`;
      card.className = 'group rounded-2xl theme-card border-2 border-slate-200 dark:border-slate-700/80 hover:border-indigo-500 dark:hover:border-indigo-400 bg-white dark:bg-[#111726] shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden shrink-0 w-full';`;

const replacementCardCreation = `      const card = document.createElement('div');
      card.id = \`store-card-\${store.id}\`;
      card.className = 'group rounded-2xl theme-card border-2 border-slate-200 dark:border-slate-700/80 hover:border-indigo-500 dark:hover:border-indigo-400 bg-white dark:bg-[#111726] shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden shrink-0 w-full cursor-pointer';
      card.onclick = () => window.openStoreAnalyticsModal(store.id);`;

if (code.includes(targetCardCreation)) {
  code = code.replace(targetCardCreation, replacementCardCreation);
  console.log('✓ Updated card creation in renderLiveStoresCards');
} else {
  console.log('⚠ Card creation target not found or already updated');
}

// 2. Add event.stopPropagation() to top and bottom Visit Store buttons
const targetTopBtn = `<!-- PROMINENT TOP-SIDE VISIT STORE BUTTON (OPENS IN NEW TAB) -->
            <a href="/store/\${store.slug}" target="_blank" rel="noopener noreferrer" class="visit-store-btn-top inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 shadow-xl shadow-indigo-600/40 border border-indigo-400/50 backdrop-blur-md transition-all cursor-pointer group/btn shrink-0" title="Open \${store.name} in a new tab">`;

const replacementTopBtn = `<!-- PROMINENT TOP-SIDE VISIT STORE BUTTON (OPENS IN NEW TAB) -->
            <a href="/store/\${store.slug}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="visit-store-btn-top inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 shadow-xl shadow-indigo-600/40 border border-indigo-400/50 backdrop-blur-md transition-all cursor-pointer group/btn shrink-0" title="Open \${store.name} in a new tab">`;

if (code.includes(targetTopBtn)) {
  code = code.replace(targetTopBtn, replacementTopBtn);
  console.log('✓ Added onclick="event.stopPropagation()" to top Visit Store button');
}

const targetBottomBtn = `<a href="/store/\${store.slug}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold text-white bg-indigo-600 hover:bg-indigo-500 hover:shadow-lg hover:shadow-indigo-600/30 active:scale-95 transition-all flex items-center gap-1.5 shrink-0" title="Open \${store.name} in a new tab">`;

const replacementBottomBtn = `<a href="/store/\${store.slug}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold text-white bg-indigo-600 hover:bg-indigo-500 hover:shadow-lg hover:shadow-indigo-600/30 active:scale-95 transition-all flex items-center gap-1.5 shrink-0" title="Open \${store.name} in a new tab">`;

if (code.includes(targetBottomBtn)) {
  code = code.replace(targetBottomBtn, replacementBottomBtn);
  console.log('✓ Added onclick="event.stopPropagation()" to bottom Visit Store button');
}

// 3. Add Universal Store Analytics Modal implementation
const modalImplementation = `
  // =========================================================================
  // UNIVERSAL STORE ANALYTICS POP-UP MODAL (ACCESSIBLE ACROSS ALL PLATFORM VIEWS)
  // =========================================================================
  function getCategoryEmojiIcon(cat) {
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

  function ensureStoreAnalyticsModalInDOM() {
    if (document.getElementById('store-analytics-modal')) return;

    const modalDiv = document.createElement('div');
    modalDiv.id = 'store-analytics-modal';
    modalDiv.className = 'fixed inset-0 z-[100000] hidden overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 transition-all duration-300';
    modalDiv.innerHTML = \`
      <div class="relative w-full max-w-4xl bg-white dark:bg-[#0d1322] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        
        <!-- Modal Top Bar / Header with Category, Store Since & Close Button -->
        <div class="relative p-6 sm:p-8 bg-gradient-to-r from-indigo-50 via-purple-50/50 to-transparent dark:from-indigo-950/40 dark:via-purple-950/20 dark:to-transparent border-b border-slate-200/80 dark:border-slate-800/80">
          <div class="flex items-start justify-between gap-4">
            <div class="flex items-center gap-3.5">
              <div id="analytics-modal-icon" class="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 flex items-center justify-center text-3xl shrink-0 shadow-sm notranslate" translate="no">
                🏺
              </div>
              <div>
                <div class="flex items-center gap-2 flex-wrap mb-1">
                  <span id="analytics-modal-cat-badge" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
                    Heritage Crafts
                  </span>
                  <span id="analytics-modal-since-badge" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-slate-200/60 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    Store Since: Oct 2021
                  </span>
                  <span class="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Verified Merchant
                  </span>
                </div>
                <h3 id="analytics-modal-title" class="font-display font-black text-2xl sm:text-3xl theme-heading tracking-tight flex items-center gap-2">
                  Store: ArtisanCrafts by Priya
                </h3>
                <p id="analytics-modal-tagline" class="text-xs sm:text-sm theme-muted mt-0.5 line-clamp-1">
                  Heirloom Brassware & Lost-Wax Art • Moradabad Artisans
                </p>
              </div>
            </div>

            <!-- Top Actions: Visit Store & Close Modal -->
            <div class="flex items-center gap-2 shrink-0">
              <a id="analytics-modal-visit-link" href="#" target="_blank" rel="noopener noreferrer" class="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-600/30 transition-all cursor-pointer">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
                <span>Visit Store</span>
                <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
              </a>
              <button onclick="window.closeStoreAnalyticsModal()" class="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer" title="Close Modal (Esc)">
                <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Modal Body Content -->
        <div class="p-6 sm:p-8 space-y-6 max-h-[calc(85vh-160px)] overflow-y-auto">
          
          <!-- Key Executive Performance Tiles Grid (Sales, Popularity, Likes/Dislikes, Purchased) -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            
            <!-- Total Sales & Revenue Growth -->
            <div class="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800">
              <div class="flex items-center justify-between text-xs theme-muted mb-1.5">
                <span class="font-bold uppercase tracking-wider">Gross Sales</span>
                <span class="material-symbols-outlined text-indigo-500 text-sm notranslate" translate="no">payments</span>
              </div>
              <div id="analytics-stat-sales" class="text-xl sm:text-2xl font-black font-display theme-heading">₹48.25L</div>
              <div class="flex items-center gap-1 text-[11px] font-bold text-emerald-500 mt-1">
                <span class="material-symbols-outlined text-xs notranslate" translate="no">trending_up</span>
                <span id="analytics-stat-growth">+34.6% QoQ Growth</span>
              </div>
            </div>

            <!-- Popularity & Leaderboard Rank -->
            <div class="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800">
              <div class="flex items-center justify-between text-xs theme-muted mb-1.5">
                <span class="font-bold uppercase tracking-wider">Popularity</span>
                <span class="material-symbols-outlined text-amber-500 text-sm notranslate" translate="no">stars</span>
              </div>
              <div id="analytics-stat-popularity" class="text-xl sm:text-2xl font-black font-display theme-heading">#1 Ranked</div>
              <div class="text-[11px] font-mono font-bold text-indigo-500 mt-1">
                <span id="analytics-stat-pop-index">99/100 Index</span> (Top 1%)
              </div>
            </div>

            <!-- Likes & Dislikes Sentiment -->
            <div class="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800">
              <div class="flex items-center justify-between text-xs theme-muted mb-1.5">
                <span class="font-bold uppercase tracking-wider">Likes / Dislikes</span>
                <span class="material-symbols-outlined text-rose-500 text-sm notranslate" translate="no">favorite</span>
              </div>
              <div class="flex items-center gap-2">
                <span id="analytics-stat-likes" class="text-lg sm:text-xl font-black font-display text-emerald-500">14.8k 👍</span>
                <span class="text-slate-300 dark:text-slate-700">|</span>
                <span id="analytics-stat-dislikes" class="text-xs font-bold text-rose-500">95 👎</span>
              </div>
              <div class="text-[11px] font-mono font-bold text-emerald-500 mt-1">
                <span id="analytics-stat-sentiment">99.4% Positive</span>
              </div>
            </div>

            <!-- Total Purchased & Orders -->
            <div class="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800">
              <div class="flex items-center justify-between text-xs theme-muted mb-1.5">
                <span class="font-bold uppercase tracking-wider">Total Purchased</span>
                <span class="material-symbols-outlined text-cyan-500 text-sm notranslate" translate="no">shopping_cart_checkout</span>
              </div>
              <div id="analytics-stat-purchased" class="text-xl sm:text-2xl font-black font-display theme-heading">5,420 Items</div>
              <div class="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 mt-1">
                <span id="analytics-stat-orders">1,870 Orders</span> Fulfilled
              </div>
            </div>

          </div>

          <!-- Realtime Feedback Dimensions Grid (Product Quality, Delivery Time, Support, Value, After Sales) -->
          <div class="p-5 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800 space-y-3">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <h4 class="font-display font-black text-sm uppercase tracking-wider theme-heading">
                  Sovereign SLA &amp; Telemetry Dimensions
                </h4>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-xs font-mono font-bold text-indigo-500">Overall Rating:</span>
                <span id="analytics-stat-overall-rating" class="px-2.5 py-0.5 rounded-lg text-xs font-black bg-indigo-500 text-white">4.94 ★</span>
              </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
              
              <!-- Quality -->
              <div class="p-3 rounded-xl bg-white dark:bg-[#0c101c] border border-slate-200/70 dark:border-slate-800">
                <span class="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1">Product Quality</span>
                <div id="analytics-telemetry-quality" class="text-lg font-black font-display theme-heading">4.96 ★</div>
                <div class="text-[10px] font-mono font-bold text-emerald-500">100% Score</div>
              </div>

              <!-- Delivery -->
              <div class="p-3 rounded-xl bg-white dark:bg-[#0c101c] border border-slate-200/70 dark:border-slate-800">
                <span class="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1">Delivery Time</span>
                <div id="analytics-telemetry-delivery" class="text-lg font-black font-display theme-heading">1.8 Days</div>
                <div class="text-[10px] font-mono font-bold text-emerald-500">99.4% SLA Adherence</div>
              </div>

              <!-- Support -->
              <div class="p-3 rounded-xl bg-white dark:bg-[#0c101c] border border-slate-200/70 dark:border-slate-800">
                <span class="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1">Customer Support</span>
                <div id="analytics-telemetry-support" class="text-lg font-black font-display theme-heading">&lt; 12s</div>
                <div class="text-[10px] font-mono font-bold text-emerald-500">Instant SLA</div>
              </div>

              <!-- Value for Money -->
              <div class="p-3 rounded-xl bg-white dark:bg-[#0c101c] border border-slate-200/70 dark:border-slate-800">
                <span class="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1">Value for Money</span>
                <div id="analytics-telemetry-value" class="text-lg font-black font-display theme-heading">4.94 ★</div>
                <div class="text-[10px] font-mono font-bold text-emerald-500">99% Rating</div>
              </div>

              <!-- After Sales -->
              <div class="p-3 rounded-xl bg-white dark:bg-[#0c101c] border border-slate-200/70 dark:border-slate-800 col-span-2 sm:col-span-1">
                <span class="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1">After Sales</span>
                <div id="analytics-telemetry-aftersales" class="text-lg font-black font-display theme-heading">4.92 ★</div>
                <div class="text-[10px] font-mono font-bold text-emerald-500">0.3% RTO Rate</div>
              </div>

            </div>
          </div>

          <!-- Charts & Graphs Section: 12-Month Revenue Growth Velocity & Monthly Orders -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            
            <!-- Interactive Revenue Growth Curve (SVG) -->
            <div class="p-5 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between">
              <div class="flex items-center justify-between mb-2">
                <div>
                  <h5 class="font-display font-black text-sm theme-heading">12-Month Revenue Growth Trajectory</h5>
                  <p class="text-xs theme-muted">Monthly trajectory in ₹ Lakhs (Nov '25 – Oct '26)</p>
                </div>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-indigo-500/15 text-indigo-500 border border-indigo-500/30">
                  Interactive Curve
                </span>
              </div>
              <div id="analytics-revenue-svg-container" class="h-44 w-full flex items-center justify-center"></div>
            </div>

            <!-- Monthly Order Volume & SLA Performance Bar Chart (SVG) -->
            <div class="p-5 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between">
              <div class="flex items-center justify-between mb-2">
                <div>
                  <h5 class="font-display font-black text-sm theme-heading">Monthly Order Volume &amp; SLA Fulfillment</h5>
                  <p class="text-xs theme-muted">Fulfilled orders per month with 99%+ on-time rate</p>
                </div>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                  Orders Fulfilled
                </span>
              </div>
              <div id="analytics-orders-svg-container" class="h-44 w-full flex items-center justify-center"></div>
            </div>

          </div>

        </div>

        <!-- Modal Footer Actions -->
        <div class="p-4 sm:px-8 border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#080d17] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div class="flex items-center gap-2 text-xs theme-muted">
            <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">verified</span>
            <span>Real-time DB Telemetry Sync Active (Sub-400ms Bharat UPI Checkout)</span>
          </div>
          <div class="flex items-center gap-2.5">
            <button onclick="window.shareStoreAnalytics()" class="px-3.5 py-2 rounded-xl text-xs font-bold theme-card theme-body border border-slate-300 dark:border-slate-700 hover:border-indigo-500 transition-all flex items-center gap-1.5 cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">share</span>
              <span>Share Stats</span>
            </button>
            <a id="analytics-modal-footer-visit-btn" href="#" target="_blank" rel="noopener noreferrer" class="px-5 py-2 rounded-xl text-xs font-black text-white bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 shadow-md shadow-indigo-600/30 transition-all flex items-center gap-1.5 cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
              <span>Visit Store</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
            </a>
          </div>
        </div>

      </div>
    \`;
    document.body.appendChild(modalDiv);

    // Modal background click to close
    modalDiv.addEventListener('click', function(e) {
      if (e.target === modalDiv) {
        window.closeStoreAnalyticsModal();
      }
    });
  }

  // Render SVG Revenue Curve Chart
  function renderUniversalRevenueChart(series) {
    const container = document.getElementById('analytics-revenue-svg-container');
    if (!container) return;

    const max = Math.max(...series) * 1.15;
    const min = Math.min(...series) * 0.85;
    const width = 380;
    const height = 140;
    const pad = 20;

    const points = series.map((val, idx) => {
      const x = pad + (idx / (series.length - 1)) * (width - 2 * pad);
      const y = height - pad - ((val - min) / (max - min)) * (height - 2 * pad);
      return { x, y, val };
    });

    let d = \`M \${points[0].x} \${points[0].y}\`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      d += \` C \${cpX} \${p0.y}, \${cpX} \${p1.y}, \${p1.x} \${p1.y}\`;
    }

    const areaD = \`\${d} L \${points[points.length - 1].x} \${height - pad} L \${points[0].x} \${height - pad} Z\`;

    container.innerHTML = \`
      <svg viewBox="0 0 \${width} \${height}" class="w-full h-full overflow-visible">
        <defs>
          <linearGradient id="universalRevenueAura" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#6366f1" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#6366f1" stop-opacity="0.0"/>
          </linearGradient>
        </defs>
        <line x1="\${pad}" y1="\${height - pad}" x2="\${width - pad}" y2="\${height - pad}" stroke="#334155" stroke-dasharray="3 3" stroke-width="1"/>
        <path d="\${areaD}" fill="url(#universalRevenueAura)" />
        <path d="\${d}" fill="none" stroke="#6366f1" stroke-width="3" stroke-linecap="round" />
        \${points.map((p, idx) => \`
          <circle cx="\${p.x}" cy="\${p.y}" r="3.5" fill="#ffffff" stroke="#6366f1" stroke-width="2" class="cursor-pointer hover:r-5 transition-all">
            <title>Month \${idx + 1}: ₹\${(p.val / 100000).toFixed(2)} Lakhs</title>
          </circle>
        \`).join('')}
        <text x="\${pad}" y="\${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono">Nov 25</text>
        <text x="\${width / 2}" y="\${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono" text-anchor="middle">Apr 26</text>
        <text x="\${width - pad}" y="\${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono" text-anchor="end">Oct 26</text>
      </svg>
    \`;
  }

  // Render SVG Orders Bar Chart
  function renderUniversalOrdersChart(series) {
    const container = document.getElementById('analytics-orders-svg-container');
    if (!container) return;

    const max = Math.max(...series) * 1.15;
    const width = 380;
    const height = 140;
    const pad = 20;
    const barWidth = 18;
    const availableW = width - 2 * pad;
    const step = availableW / series.length;

    container.innerHTML = \`
      <svg viewBox="0 0 \${width} \${height}" class="w-full h-full overflow-visible">
        <defs>
          <linearGradient id="universalOrderBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#10b981" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#059669" stop-opacity="0.4"/>
          </linearGradient>
        </defs>
        <line x1="\${pad}" y1="\${height - pad}" x2="\${width - pad}" y2="\${height - pad}" stroke="#334155" stroke-dasharray="3 3" stroke-width="1"/>
        \${series.map((val, idx) => {
          const h = (val / max) * (height - 2 * pad);
          const x = pad + idx * step + (step - barWidth) / 2;
          const y = height - pad - h;
          return \`
            <rect x="\${x}" y="\${y}" width="\${barWidth}" height="\${h}" rx="3" fill="url(#universalOrderBarGrad)" class="cursor-pointer hover:opacity-80 transition-all">
              <title>Month \${idx + 1}: \${val} Orders</title>
            </rect>
          \`;
        }).join('')}
        <text x="\${pad}" y="\${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono">Nov 25</text>
        <text x="\${width / 2}" y="\${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono" text-anchor="middle">Apr 26</text>
        <text x="\${width - pad}" y="\${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono" text-anchor="end">Oct 26</text>
      </svg>
    \`;
  }

  // Open Store Analytics Modal
  window.openStoreAnalyticsModal = function(storeId) {
    ensureStoreAnalyticsModalInDOM();
    const modal = document.getElementById('store-analytics-modal');
    if (!modal) return;

    // Search in LIVE_STORES_DATA or window.STORES_CATALOG or window.STORES_DATA
    let store = null;
    if (typeof LIVE_STORES_DATA !== 'undefined') {
      store = LIVE_STORES_DATA.find(s => s.id === storeId || s.slug === storeId);
    }
    if (!store && window.STORES_CATALOG) {
      store = window.STORES_CATALOG.find(s => s.id === storeId || s.slug === storeId);
    }
    if (!store && window.STORES_DATA) {
      store = window.STORES_DATA.find(s => s.id === storeId || s.slug === storeId);
    }

    if (!store) {
      // Async fetch fallback from API
      fetch('/api/stores/' + storeId + '/analytics')
        .then(r => r.json())
        .then(data => {
          if (data && data.store) populateAndShowStoreAnalytics(data.store);
        })
        .catch(() => {});
      return;
    }

    populateAndShowStoreAnalytics(store);

    // Silently fetch deeper telemetry if endpoint is available
    fetch('/api/stores/' + storeId + '/analytics')
      .then(r => r.json())
      .then(data => {
        if (data && data.store) {
          populateAndShowStoreAnalytics({ ...store, ...data.store, stats: data.stats || data.store.stats, feedback: data.feedback || data.store.feedback });
        }
      })
      .catch(() => {});
  };

  function populateAndShowStoreAnalytics(store) {
    ensureStoreAnalyticsModalInDOM();
    const modal = document.getElementById('store-analytics-modal');
    if (!modal) return;

    const fb = store.feedback || {
      productQuality: 4.96,
      deliveryTime: 4.92,
      valueForMoney: 4.94,
      customerSupport: 4.98,
      afterSalesService: 4.92,
      overallScore: 4.94,
      avgDeliveryDays: '1.8 Days',
      supportResolutionSecs: '< 12s'
    };

    const st = store.stats || {
      rankingPosition: 1,
      totalRevenue: 4825000,
      revenueGrowthPercent: 34.6,
      popularityScore: 99,
      likes: 14850,
      dislikes: 95,
      totalPurchased: 5420,
      totalOrders: 1870,
      positiveSentimentPercent: 99.4,
      monthlySales: [280000, 310000, 340000, 390000, 420000, 450000, 410000, 470000, 520000, 560000, 610000, 680000],
      monthlyOrders: [95, 105, 115, 130, 140, 150, 135, 160, 175, 190, 205, 230]
    };

    const revenueLakhs = (st.totalRevenue ? (st.totalRevenue / 100000).toFixed(2) : '48.25') + ' Lakhs';

    // Title & Header
    const titleEl = document.getElementById('analytics-modal-title');
    if (titleEl) titleEl.textContent = \`Store: \${store.name}\`;
    const tagEl = document.getElementById('analytics-modal-tagline');
    if (tagEl) tagEl.textContent = store.tagline || store.desc || 'Verified Sovereign Merchant Direct-to-Consumer Storefront';
    const iconEl = document.getElementById('analytics-modal-icon');
    if (iconEl) iconEl.textContent = getCategoryEmojiIcon(store.category || store.categorySlug);
    const catBadge = document.getElementById('analytics-modal-cat-badge');
    if (catBadge) catBadge.textContent = store.categoryDisplayName || store.category || 'D2C Merchant';
    const sinceBadge = document.getElementById('analytics-modal-since-badge');
    if (sinceBadge) sinceBadge.textContent = \`Store Since: \${store.storeSince || 'Oct 2021'}\`;

    const visitLink = document.getElementById('analytics-modal-visit-link');
    if (visitLink) visitLink.href = \`/store/\${store.slug}\`;
    const footerVisitBtn = document.getElementById('analytics-modal-footer-visit-btn');
    if (footerVisitBtn) footerVisitBtn.href = \`/store/\${store.slug}\`;

    // Top Stats
    const salesEl = document.getElementById('analytics-stat-sales');
    if (salesEl) salesEl.textContent = \`₹\${revenueLakhs}\`;
    const growthEl = document.getElementById('analytics-stat-growth');
    if (growthEl) growthEl.textContent = \`+\${st.revenueGrowthPercent || 34.6}% QoQ Growth\`;
    const popEl = document.getElementById('analytics-stat-popularity');
    if (popEl) popEl.textContent = \`#\${st.rankingPosition || 1} Ranked\`;
    const popIdxEl = document.getElementById('analytics-stat-pop-index');
    if (popIdxEl) popIdxEl.textContent = \`\${st.popularityScore || 99}/100 Index\`;
    const likesEl = document.getElementById('analytics-stat-likes');
    if (likesEl) likesEl.textContent = \`\${(st.likes ? (st.likes/1000).toFixed(1) : '14.8')}k 👍\`;
    const dislikesEl = document.getElementById('analytics-stat-dislikes');
    if (dislikesEl) dislikesEl.textContent = \`\${st.dislikes || 95} 👎\`;
    const sentEl = document.getElementById('analytics-stat-sentiment');
    if (sentEl) sentEl.textContent = \`\${st.positiveSentimentPercent || 99.4}% Positive\`;
    const purchEl = document.getElementById('analytics-stat-purchased');
    if (purchEl) purchEl.textContent = \`\${(st.totalPurchased || 5420).toLocaleString()} Items\`;
    const ordersEl = document.getElementById('analytics-stat-orders');
    if (ordersEl) ordersEl.textContent = \`\${(st.totalOrders || 1870).toLocaleString()} Orders\`;

    // Telemetry Dimensions
    const overallEl = document.getElementById('analytics-stat-overall-rating');
    if (overallEl) overallEl.textContent = \`\${fb.overallScore || 4.94} ★\`;
    const qualEl = document.getElementById('analytics-telemetry-quality');
    if (qualEl) qualEl.textContent = \`\${fb.productQuality || 4.96} ★\`;
    const delEl = document.getElementById('analytics-telemetry-delivery');
    if (delEl) delEl.textContent = \`\${fb.avgDeliveryDays || '1.8 Days'}\`;
    const supEl = document.getElementById('analytics-telemetry-support');
    if (supEl) supEl.textContent = \`\${fb.supportResolutionSecs || '< 12s'}\`;
    const valEl = document.getElementById('analytics-telemetry-value');
    if (valEl) valEl.textContent = \`\${fb.valueForMoney || 4.94} ★\`;
    const aftEl = document.getElementById('analytics-telemetry-aftersales');
    if (aftEl) aftEl.textContent = \`\${fb.afterSalesService || 4.92} ★\`;

    // Render Charts
    renderUniversalRevenueChart(st.monthlySales || [280000, 310000, 340000, 390000, 420000, 450000, 410000, 470000, 520000, 560000, 610000, 680000]);
    renderUniversalOrdersChart(st.monthlyOrders || [95, 105, 115, 130, 140, 150, 135, 160, 175, 190, 205, 230]);

    modal.classList.remove('hidden');
  }

  window.closeStoreAnalyticsModal = function() {
    const modal = document.getElementById('store-analytics-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.shareStoreAnalytics = function() {
    const titleEl = document.getElementById('analytics-modal-title');
    const storeTitle = titleEl ? titleEl.textContent : 'Store Analytics';
    const shareUrl = window.location.origin + '/store-ranking';
    if (navigator.share) {
      navigator.share({
        title: storeTitle + ' • SellerHub Leaderboard',
        text: 'Check out verified performance metrics for ' + storeTitle + ' on SellerHub Sovereign Leaderboard.',
        url: shareUrl
      }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).then(() => {
        if (window.sellerShowToast) window.sellerShowToast('Store Ranking link copied to clipboard!');
      });
    }
  };

  // Close modal on Escape key
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      window.closeStoreAnalyticsModal();
    }
  });
`;

if (!code.includes('window.openStoreAnalyticsModal = function')) {
  // Inject before the closing })();
  const lastIndex = code.lastIndexOf('})();');
  if (lastIndex !== -1) {
    code = code.slice(0, lastIndex) + modalImplementation + '\n})();\n';
    console.log('✓ Injected universal Store Analytics Modal into platform_theme.js');
  } else {
    console.error('Could not find })(); to inject modal logic');
  }
} else {
  console.log('⚠ window.openStoreAnalyticsModal already present in platform_theme.js');
}

fs.writeFileSync(filePath, code, 'utf8');
console.log('Platform theme update finished.');

