const fs = require('fs');

let code = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');

// 1. Add Critical Low Stock & Replenishment Radar Card right before SEARCH OMNIBAR & FILTER CONTROLS TOOLBAR
const radarCardHtml = `
      <!-- CRITICAL LOW STOCK & INVENTORY REPLENISHMENT RADAR CARD -->
      <div id="low-stock-radar-card" class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0f1422] border border-amber-200/80 dark:border-amber-500/25 shadow-xs space-y-4 bg-gradient-to-r from-amber-500/[0.04] via-transparent to-rose-500/[0.02]">
        
        <!-- Header & Telemetry Badges -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/5">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
              <span class="material-symbols-outlined text-xl notranslate" translate="no">production_quantity_limits</span>
            </div>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-display">Critical Low Stock &amp; Replenishment Radar</h3>
                <span id="low-stock-alert-badge" class="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1">
                  <span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                  <span id="low-stock-badge-count">3 SKUs Critical</span>
                </span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400">Automated burn rate forecasting, stockout risk quantification &amp; 1-click supplier PO replenishment</p>
            </div>
          </div>

          <!-- Quick Metrics in Card Header -->
          <div class="flex items-center gap-3 sm:gap-4 text-xs font-mono shrink-0">
            <div class="text-right">
              <div class="text-[10px] text-slate-400 uppercase tracking-wider">VALUE AT RISK</div>
              <div id="radar-value-at-risk" class="font-bold text-rose-500">₹42,600</div>
            </div>
            <div class="h-6 w-px bg-slate-200 dark:border-white/10"></div>
            <div class="text-right">
              <div class="text-[10px] text-slate-400 uppercase tracking-wider">AVG DAYS LEFT</div>
              <div id="radar-avg-days-left" class="font-bold text-amber-500">2.4 Days</div>
            </div>
            <div class="h-6 w-px bg-slate-200 dark:border-white/10"></div>
            <button onclick="window.filterByTab('LOW_STOCK', document.querySelector('[data-tab=LOW_STOCK]'))" class="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer">
              <span>View In Table</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
            </button>
          </div>
        </div>

        <!-- Dynamic Low Stock Product Cards Carousel / Grid -->
        <div id="low-stock-items-container" class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <!-- Populated dynamically via window.renderLowStockRadar() -->
        </div>

      </div>
`;

code = code.replace(
  '<!-- SEARCH OMNIBAR & FILTER CONTROLS TOOLBAR -->',
  radarCardHtml + '\n      <!-- SEARCH OMNIBAR & FILTER CONTROLS TOOLBAR -->'
);

// 2. Fix catalog-sort-select with strict display:none
code = code.replace(
  '<select id="catalog-sort-select" onchange="window.handleSortChange(this.value)" class="absolute inset-0 w-full h-full opacity-0 pointer-events-none" aria-hidden="true" tabindex="-1">',
  '<select id="catalog-sort-select" onchange="window.handleSortChange(this.value)" class="hidden" style="display: none !important; visibility: hidden !important; width: 0 !important; height: 0 !important; opacity: 0 !important; pointer-events: none !important;" aria-hidden="true" tabindex="-1">'
);

// 3. Add data-tab="LOW_STOCK" to Low Stock tab button
code = code.replace(
  `<span>Low Stock Alerts</span>\n              <span id="tab-count-lowstock" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-purple-500/10 text-purple-500">3</span>`,
  `<span>Low Stock Alerts</span>\n              <span id="tab-count-lowstock" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-purple-500/10 text-purple-500">3</span>`
);
code = code.replace(
  `onclick="window.filterByTab('LOW_STOCK', this)" class="catalog-tab-btn`,
  `onclick="window.filterByTab('LOW_STOCK', this)" data-tab="LOW_STOCK" class="catalog-tab-btn`
);

// 4. In renderCatalogTable, add +10 Quick Restock button to low stock products in row actions
code = code.replace(
  `<td class="py-3 px-3 text-right" onclick="event.stopPropagation()">\n                <div class="flex items-center justify-end gap-1.5">`,
  `<td class="py-3 px-3 text-right" onclick="event.stopPropagation()">\n                <div class="flex items-center justify-end gap-1.5">\n                  \${isLowStock ? '<button onclick="window.quickRestockProduct(\\'' + p.id + '\\', 10)" title="Quick Restock +10 Units" class="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 font-bold text-[11px] border border-amber-500/30 transition-all flex items-center gap-1 cursor-pointer"><span class="material-symbols-outlined text-xs notranslate" translate="no">add</span><span>+10</span></button>' : ''}`
);

// 5. Add Quick Restock client controller and radar renderer to script
const quickRestockJs = `

      // =========================================================================
      // QUICK RESTOCK & LOW STOCK RADAR CONTROLLERS
      // =========================================================================
      window.renderLowStockRadar = function() {
        const container = document.getElementById('low-stock-items-container');
        if (!container) return;

        const lowStock = (window.catalogState.products || []).filter(p => (p.stockQuantity || 0) <= (p.lowStockThreshold || 5) || p.status === 'OUT_OF_STOCK');
        const badgeCount = document.getElementById('low-stock-badge-count');
        const valAtRiskEl = document.getElementById('radar-value-at-risk');
        const daysLeftEl = document.getElementById('radar-avg-days-left');
        const tabCountEl = document.getElementById('tab-count-lowstock');

        if (badgeCount) badgeCount.textContent = lowStock.length + ' SKUs Critical';
        if (tabCountEl) tabCountEl.textContent = lowStock.length;

        const totalRisk = lowStock.reduce((acc, p) => acc + (p.basePrice * (p.suggestedReorderQuantity || 20)), 0);
        if (valAtRiskEl) valAtRiskEl.textContent = '₹' + totalRisk.toLocaleString('en-IN');

        const avgDays = lowStock.length > 0 
          ? (lowStock.reduce((acc, p) => acc + (p.daysOfStockRemaining || 2), 0) / lowStock.length).toFixed(1)
          : '0';
        if (daysLeftEl) daysLeftEl.textContent = avgDays + ' Days';

        if (lowStock.length === 0) {
          container.innerHTML = '<div class="col-span-3 p-4 rounded-xl bg-emerald-500/10 text-emerald-500 text-center font-bold text-xs flex items-center justify-center gap-2"><span class="material-symbols-outlined text-sm">check_circle</span><span>All catalog SKUs are optimally stocked above critical thresholds!</span></div>';
          return;
        }

        container.innerHTML = lowStock.slice(0, 3).map(p => {
          const img = (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=400&q=80';
          const supplier = p.supplierInfo ? p.supplierInfo.name : 'Artisan Guild';
          const leadTime = p.supplierInfo ? p.supplierInfo.leadTimeDays + 'd SLA' : '4d SLA';
          const burnRate = p.burnRatePerDay || 1.2;
          const daysLeft = p.daysOfStockRemaining || Math.max(1, Math.round((p.stockQuantity || 1) / burnRate));
          const poMsg = encodeURIComponent('Hi ' + supplier + ', ArtisanCrafts urgent PO for ' + p.title + ' (SKU: ' + p.sku + ') - 25 units. Please confirm dispatch SLA.');

          return \`
            <div class="p-3.5 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 hover:border-amber-400 dark:hover:border-amber-500/50 transition-all shadow-xs flex flex-col justify-between space-y-3">
              <div class="flex items-start gap-2.5">
                <img src="\${img}" alt="\${p.title}" class="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-white/10 shrink-0"/>
                <div class="min-w-0 flex-1">
                  <div class="font-bold text-slate-900 dark:text-white text-xs truncate" title="\${p.title}">\${p.title}</div>
                  <div class="text-[10px] font-mono text-slate-400 mt-0.5 flex items-center gap-1.5">
                    <span>\${p.sku || p.id}</span>
                    <span>•</span>
                    <span class="text-amber-500 font-bold">\${p.stockQuantity} Left (Min: \${p.lowStockThreshold})</span>
                  </div>
                  <div class="text-[10px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
                    <span>Burn: <strong>\${burnRate} units/d</strong></span>
                    <span class="font-mono text-rose-500 font-bold">\${daysLeft}d to Stockout</span>
                  </div>
                </div>
              </div>

              <!-- Quick Restock 1-Click Buttons & Supplier PO -->
              <div class="pt-2 border-t border-slate-100 dark:border-white/5 flex items-center justify-between gap-1.5">
                <div class="flex items-center gap-1">
                  <button type="button" onclick="window.quickRestockProduct('\${p.id}', 10)" class="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold border border-emerald-500/20 transition-all cursor-pointer" title="Add +10 units to inventory">+10</button>
                  <button type="button" onclick="window.quickRestockProduct('\${p.id}', 25)" class="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold border border-emerald-500/20 transition-all cursor-pointer" title="Add +25 units to inventory">+25</button>
                  <button type="button" onclick="window.quickRestockProduct('\${p.id}', 50)" class="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold border border-emerald-500/20 transition-all cursor-pointer" title="Add +50 units to inventory">+50</button>
                </div>
                <a href="https://wa.me/919829012345?text=\${poMsg}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 text-[11px] font-bold border border-amber-500/30 transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap" title="Draft Supplier Purchase Order on WhatsApp">
                  <span class="material-symbols-outlined text-xs notranslate" translate="no">chat</span>
                  <span>PO (\${leadTime})</span>
                </a>
              </div>
            </div>
          \`;
        }).join('');
      };

      window.quickRestockProduct = async function(productId, quantity) {
        try {
          const res = await fetch('/api/seller/catalog/' + encodeURIComponent(productId) + '/restock', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ quantity: quantity, note: 'Quick replenishment from radar card' })
          });
          const data = await res.json();
          if (data.success && data.product) {
            const idx = window.catalogState.products.findIndex(p => p.id === productId);
            if (idx !== -1) {
              window.catalogState.products[idx] = data.product;
            }
            window.renderLowStockRadar();
            applyCatalogFilters();
            window.sellerShowToast(data.message || 'Product stock replenished successfully!', 'check_circle');
          } else {
            alert(data.error || 'Failed to restock product');
          }
        } catch (e) {
          console.error('Quick restock error:', e);
          alert('Network error while restocking product.');
        }
      };

      // Hook radar render on load & periodic silent sync
      setTimeout(() => {
        if (typeof window.renderLowStockRadar === 'function') {
          window.renderLowStockRadar();
        }
      }, 300);
      setInterval(() => {
        if (typeof window.renderLowStockRadar === 'function') {
          window.renderLowStockRadar();
        }
      }, 20000);
`;

code = code.replace(
  'window.applyCatalogFilters = applyCatalogFilters;',
  'window.applyCatalogFilters = applyCatalogFilters;\n' + quickRestockJs
);

fs.writeFileSync('scripts/build_seller_catalog.cjs', code, 'utf8');
console.log('Successfully patched build_seller_catalog.cjs!');

