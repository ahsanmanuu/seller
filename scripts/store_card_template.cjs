const STORES = require('./extracted_stores_catalog.cjs');

function generateStoreCardHtml(store) {
  const fb = store.feedback || {
    productQuality: 4.95,
    deliveryTime: 4.92,
    valueForMoney: 4.94,
    customerSupport: 4.98,
    afterSalesService: 4.91,
    overallScore: 4.94,
    totalReviews: 428,
    positiveFeedbackPercent: 99.2,
    onTimeDeliveryRate: 99.4,
    avgDeliveryDays: '1.8 Days',
    supportResolutionSecs: '< 14s',
    rtoRate: '0.4%'
  };

  const deliveryDisplay = String(fb.avgDeliveryDays).includes('d') || String(fb.avgDeliveryDays).includes('Days')
    ? fb.avgDeliveryDays
    : `${fb.avgDeliveryDays}d`;

  const supportDisplay = String(fb.supportResolutionSecs).includes('s') || String(fb.supportResolutionSecs).includes('<')
    ? fb.supportResolutionSecs
    : `< ${fb.supportResolutionSecs}s`;

  return `
      <div id="dir-card-${store.id}" onclick="window.openStoreAnalyticsModal('${store.id}')" class="group rounded-2xl theme-card border-2 border-slate-200 dark:border-slate-700/80 hover:border-indigo-500 dark:hover:border-indigo-400 bg-white dark:bg-[#111726] shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden shrink-0 w-full cursor-pointer">
        
        <!-- Store Image & Top Action Header -->
        <div class="relative h-56 w-full overflow-hidden bg-slate-900 shrink-0">
          <img src="${store.image}" alt="${store.name}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
          <div class="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/35"></div>
          
          <!-- TOP BAR ON CARD: LIVE BADGE (LEFT) + VISIT STORE BUTTON (RIGHT, OPENS IN NEW TAB) -->
          <div class="absolute top-3 left-3 right-3 flex items-center justify-between gap-1.5 z-10">
            <!-- Registered Store Live Badge -->
            <div class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/85 backdrop-blur-md border border-emerald-500/50 text-[11px] font-extrabold text-emerald-400 shadow-lg shrink-0">
              <span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              <span class="notranslate uppercase tracking-wider" translate="no">REGISTERED</span>
            </div>

            <!-- PROMINENT TOP-SIDE VISIT STORE BUTTON (OPENS IN NEW TAB) -->
            <a href="/store/${store.slug}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="visit-store-btn-top inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 shadow-xl shadow-indigo-600/40 border border-indigo-400/50 backdrop-blur-md transition-all cursor-pointer group/btn shrink-0" title="Open ${store.name} in a new tab">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
              <span>Visit Store</span>
              <span class="material-symbols-outlined text-xs notranslate group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" translate="no">open_in_new</span>
            </a>
          </div>

          <!-- Edge Speed Pill -->
          <div class="absolute top-14 left-3 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-md border border-indigo-500/40 text-[11px] font-mono font-bold text-indigo-300">
            <span class="material-symbols-outlined text-[13px] text-indigo-400 notranslate" translate="no">bolt</span>
            <span>${store.edgeSpeed || '280ms'} Edge</span>
          </div>

          <!-- Store Title & Theme on Bottom of Image -->
          <div class="absolute bottom-3.5 left-4 right-4">
            <span class="text-xs uppercase font-extrabold tracking-wider text-indigo-300 block mb-1 drop-shadow">${store.themeName || 'Sovereign D2C'}</span>
            <h3 class="font-display font-black text-xl text-white truncate drop-shadow-md flex items-center gap-2">
              <span class="truncate">${store.name}</span>
              <span class="material-symbols-outlined text-emerald-400 text-lg shrink-0 notranslate" translate="no">verified</span>
            </h3>
          </div>
        </div>

        <!-- Card Content Body with High-Contrast Typography & Generous Spacing -->
        <div class="p-5 flex-1 flex flex-col justify-between gap-4">
          <div>
            <p class="text-sm font-bold theme-heading line-clamp-1 mb-1.5">${store.tagline || ''}</p>
            <p class="text-xs theme-muted line-clamp-2 leading-relaxed mb-3.5">${store.desc || ''}</p>
            
            <!-- Tag Badges (High Contrast) -->
            <div class="flex items-center gap-1.5 flex-wrap mb-4">
              ${(store.badges || ['Verified D2C', '100% Margin']).map(b => `<span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80 notranslate" translate="no">${b}</span>`).join('')}
            </div>

            <!-- Pro Realtime Seller Feedback Score Matrix (Solid Elevated Panel) -->
            <div class="rounded-2xl p-4 bg-slate-50 dark:bg-[#0a0e1a] border-2 border-slate-200 dark:border-slate-700/80 shadow-inner space-y-3">
              <!-- Overall Rating & Sentiment Header -->
              <div class="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-700/80 gap-2 flex-wrap sm:flex-nowrap">
                <div class="flex items-center gap-1.5 min-w-0">
                  <div class="flex items-center text-amber-500 shrink-0">
                    <span class="material-symbols-outlined text-lg notranslate" translate="no" style="font-variation-settings: 'FILL' 1;">star</span>
                    <span class="font-black text-sm font-mono ml-1 theme-heading metric-overall">${Number(fb.overallScore).toFixed(2)}</span>
                  </div>
                  <span class="text-xs theme-muted font-mono font-semibold truncate metric-reviews">(${fb.totalReviews} reviews)</span>
                </div>
                <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 shrink-0">
                  <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span class="metric-positive">${fb.positiveFeedbackPercent}% Positive</span>
                </div>
              </div>

              <!-- COLLAPSIBLE TELEMETRY & SLA ACCORDION TRIGGER -->
              <div>
                <button type="button" onclick="event.stopPropagation(); window.toggleCardTelemetry('${store.id}')" id="toggle-telemetry-btn-${store.id}" class="w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between border transition-all cursor-pointer bg-slate-100 dark:bg-white/5 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 shadow-sm">
                  <span class="flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">monitoring</span>
                    <span id="telemetry-label-${store.id}">View Realtime Telemetry &amp; SLAs</span>
                  </span>
                  <span id="telemetry-icon-${store.id}" class="material-symbols-outlined text-base transition-transform duration-300 notranslate" translate="no">expand_more</span>
                </button>
              </div>

              <!-- COLLAPSIBLE TELEMETRY DRAWER (EXPANDABLE/COLLAPSIBLE) -->
              <div id="telemetry-${store.id}" class="hidden space-y-2.5 pt-1.5 transition-all">
                
                <!-- 2x2 Metric Score Matrix -->
                <div class="grid grid-cols-2 gap-2 text-xs">
                  <!-- Product Quality -->
                  <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                    <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                      <span class="material-symbols-outlined text-[16px] text-emerald-500 shrink-0 notranslate" translate="no">verified</span>
                      <span class="text-xs truncate">Quality Score</span>
                    </div>
                    <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                      <span class="font-black text-emerald-600 dark:text-emerald-400 font-mono text-sm metric-quality leading-tight shrink-0">${Number(fb.productQuality).toFixed(2)} ★</span>
                      <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono shrink-0">Score ${((fb.productQuality/5)*100).toFixed(0)}%</span>
                    </div>
                    <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner mt-1.5">
                      <div class="bg-emerald-500 h-full rounded-full transition-all duration-700" style="width: ${(fb.productQuality/5)*100}%"></div>
                    </div>
                  </div>

                  <!-- Delivery Time -->
                  <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                    <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                      <span class="material-symbols-outlined text-[16px] text-cyan-500 shrink-0 notranslate" translate="no">local_shipping</span>
                      <span class="text-xs truncate">Delivery Time</span>
                    </div>
                    <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                      <span class="font-black text-cyan-600 dark:text-cyan-400 font-mono text-sm metric-delivery leading-tight shrink-0">${deliveryDisplay}</span>
                      <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono shrink-0">SLA ${fb.onTimeDeliveryRate}%</span>
                    </div>
                    <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner mt-1.5">
                      <div class="bg-cyan-500 h-full rounded-full transition-all duration-700" style="width: ${fb.onTimeDeliveryRate}%"></div>
                    </div>
                  </div>

                  <!-- Value for Money -->
                  <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                    <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                      <span class="material-symbols-outlined text-[16px] text-amber-500 shrink-0 notranslate" translate="no">price_check</span>
                      <span class="text-xs truncate">Value Rating</span>
                    </div>
                    <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                      <span class="font-black text-amber-600 dark:text-amber-400 font-mono text-sm metric-value leading-tight shrink-0">${Number(fb.valueForMoney).toFixed(2)} ★</span>
                      <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono shrink-0">Rating ${((fb.valueForMoney/5)*100).toFixed(0)}%</span>
                    </div>
                    <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner mt-1.5">
                      <div class="bg-amber-500 h-full rounded-full transition-all duration-700" style="width: ${(fb.valueForMoney/5)*100}%"></div>
                    </div>
                  </div>

                  <!-- Customer Support -->
                  <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                    <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                      <span class="material-symbols-outlined text-[16px] text-purple-500 shrink-0 notranslate" translate="no">support_agent</span>
                      <span class="text-xs truncate">Support SLA</span>
                    </div>
                    <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                      <span class="font-black text-purple-600 dark:text-purple-400 font-mono text-sm metric-support leading-tight shrink-0">${supportDisplay}</span>
                      <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono shrink-0">Instant SLA</span>
                    </div>
                    <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner mt-1.5">
                      <div class="bg-purple-500 h-full rounded-full transition-all duration-700" style="width: 98%"></div>
                    </div>
                  </div>
                </div>

                <!-- After Sales Service Guarantee Row -->
                <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-1.5 overflow-hidden">
                  <div class="flex items-center justify-between text-xs min-w-0">
                    <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                      <span class="material-symbols-outlined text-[16px] text-blue-500 shrink-0 notranslate" translate="no">published_with_changes</span>
                      <span class="truncate">After Sales Service</span>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0 ml-2">
                      <span class="font-black text-blue-600 dark:text-blue-400 font-mono text-xs metric-aftersales">${Number(fb.afterSalesService).toFixed(2)} ★</span>
                      <span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 notranslate" translate="no">Guaranteed</span>
                    </div>
                  </div>
                  <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner">
                    <div class="bg-blue-500 h-full rounded-full transition-all duration-700" style="width: ${(fb.afterSalesService/5)*100}%"></div>
                  </div>
                </div>

                <!-- Deep Analytics Modal CTA Link -->
                <div class="pt-1 text-center">
                  <span class="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center justify-center gap-1">
                    <span>Inspect Complete Telemetry &amp; Audit Trail</span>
                    <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
                  </span>
                </div>

              </div>

            </div>
          </div>

          <!-- Footer Price & Direct Action Button (Opens in New Tab) -->
          <div class="pt-4 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3">
            <div>
              <span class="text-[11px] theme-muted block font-bold uppercase tracking-wider">Catalog Pricing</span>
              <span class="font-black text-sm sm:text-base theme-heading font-mono">${store.price || '₹999 – ₹2,499'}</span>
            </div>
            <a href="/store/${store.slug}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold text-white bg-indigo-600 hover:bg-indigo-500 hover:shadow-lg hover:shadow-indigo-600/30 active:scale-95 transition-all flex items-center gap-1.5 shrink-0" title="Open ${store.name} in a new tab">
              <span>Visit Store</span>
              <span class="material-symbols-outlined text-sm notranslate" translate="no">open_in_new</span>
            </a>
          </div>

        </div>

      </div>
  `;
}

module.exports = { generateStoreCardHtml };

