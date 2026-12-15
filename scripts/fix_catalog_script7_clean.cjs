const fs = require('fs');

let code = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');

// 1. Clean row restock button with clean string concatenation
const rowSearch = `\${isLowStock ?`;
const rowIdx = code.indexOf(rowSearch);
if (rowIdx !== -1) {
  const rowEnd = code.indexOf(`: ''}`, rowIdx);
  if (rowEnd !== -1) {
    const cleanButton = `\${(p.stockQuantity <= (p.lowStockThreshold || 5)) ? '<button onclick="window.quickRestockProduct(&quot;' + p.id + '&quot;, 10)" title="Quick Restock +10 Units" class="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 font-bold text-[11px] border border-amber-500/30 transition-all flex items-center gap-1 cursor-pointer"><span class="material-symbols-outlined text-xs notranslate" translate="no">add</span><span>+10</span></button>' : ''}`;
    code = code.substring(0, rowIdx) + cleanButton + code.substring(rowEnd + 5);
  }
}

// 2. Clean window.renderLowStockRadar using string concatenation (no inner backticks)
const radarStart = code.indexOf('window.renderLowStockRadar = function()');
if (radarStart !== -1) {
  const radarEnd = code.indexOf('setInterval(() => {', radarStart);
  if (radarEnd !== -1) {
    const fullEnd = code.indexOf('}, 20000);', radarEnd) + 10;
    
    const cleanRadarCode = `window.renderLowStockRadar = function() {
        const container = document.getElementById('low-stock-items-container');
        if (!container) return;

        const lowStock = (window.catalogState.products || []).filter(function(p) {
          return (p.stockQuantity || 0) <= (p.lowStockThreshold || 5) || p.status === 'OUT_OF_STOCK';
        });
        const badgeCount = document.getElementById('low-stock-badge-count');
        const valAtRiskEl = document.getElementById('radar-value-at-risk');
        const daysLeftEl = document.getElementById('radar-avg-days-left');
        const tabCountEl = document.getElementById('tab-count-lowstock');

        if (badgeCount) badgeCount.textContent = lowStock.length + ' SKUs Critical';
        if (tabCountEl) tabCountEl.textContent = lowStock.length;

        const totalRisk = lowStock.reduce(function(acc, p) {
          return acc + (p.basePrice * (p.suggestedReorderQuantity || 20));
        }, 0);
        if (valAtRiskEl) valAtRiskEl.textContent = '₹' + totalRisk.toLocaleString('en-IN');

        const avgDays = lowStock.length > 0 
          ? (lowStock.reduce(function(acc, p) { return acc + (p.daysOfStockRemaining || 2); }, 0) / lowStock.length).toFixed(1)
          : '0';
        if (daysLeftEl) daysLeftEl.textContent = avgDays + ' Days';

        if (lowStock.length === 0) {
          container.innerHTML = '<div class="col-span-3 p-4 rounded-xl bg-emerald-500/10 text-emerald-500 text-center font-bold text-xs flex items-center justify-center gap-2"><span class="material-symbols-outlined text-sm notranslate" translate="no">check_circle</span><span>All catalog SKUs are optimally stocked above critical thresholds!</span></div>';
          return;
        }

        container.innerHTML = lowStock.slice(0, 3).map(function(p) {
          const img = (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=400&q=80';
          const supplier = p.supplierInfo ? p.supplierInfo.name : 'Artisan Guild';
          const leadTime = p.supplierInfo ? p.supplierInfo.leadTimeDays + 'd SLA' : '4d SLA';
          const burnRate = p.burnRatePerDay || 1.2;
          const daysLeft = p.daysOfStockRemaining || Math.max(1, Math.round((p.stockQuantity || 1) / burnRate));
          const poMsg = encodeURIComponent('Hi ' + supplier + ', ArtisanCrafts urgent PO for ' + p.title + ' (SKU: ' + p.sku + ') - 25 units. Please confirm dispatch SLA.');

          return '<div class="p-3.5 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 hover:border-amber-400 dark:hover:border-amber-500/50 transition-all shadow-xs flex flex-col justify-between space-y-3">' +
            '<div class="flex items-start gap-2.5">' +
              '<img src="' + img + '" alt="' + p.title + '" class="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-white/10 shrink-0"/>' +
              '<div class="min-w-0 flex-1">' +
                '<div class="font-bold text-slate-900 dark:text-white text-xs truncate" title="' + p.title + '">' + p.title + '</div>' +
                '<div class="text-[10px] font-mono text-slate-400 mt-0.5 flex items-center gap-1.5">' +
                  '<span>' + (p.sku || p.id) + '</span>' +
                  '<span>•</span>' +
                  '<span class="text-amber-500 font-bold">' + p.stockQuantity + ' Left (Min: ' + p.lowStockThreshold + ')</span>' +
                '</div>' +
                '<div class="text-[10px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">' +
                  '<span>Burn: <strong>' + burnRate + ' units/d</strong></span>' +
                  '<span class="font-mono text-rose-500 font-bold">' + daysLeft + 'd to Stockout</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="pt-2 border-t border-slate-100 dark:border-white/5 flex items-center justify-between gap-1.5">' +
              '<div class="flex items-center gap-1">' +
                '<button type="button" onclick="window.quickRestockProduct(\\'' + p.id + '\\', 10)" class="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold border border-emerald-500/20 transition-all cursor-pointer" title="Add +10 units to inventory">+10</button>' +
                '<button type="button" onclick="window.quickRestockProduct(\\'' + p.id + '\\', 25)" class="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold border border-emerald-500/20 transition-all cursor-pointer" title="Add +25 units to inventory">+25</button>' +
                '<button type="button" onclick="window.quickRestockProduct(\\'' + p.id + '\\', 50)" class="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold border border-emerald-500/20 transition-all cursor-pointer" title="Add +50 units to inventory">+50</button>' +
              '</div>' +
              '<a href="https://wa.me/919829012345?text=' + poMsg + '" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 text-[11px] font-bold border border-amber-500/30 transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap" title="Draft Supplier Purchase Order on WhatsApp">' +
                '<span class="material-symbols-outlined text-xs notranslate" translate="no">chat</span>' +
                '<span>PO (' + leadTime + ')</span>' +
              '</a>' +
            '</div>' +
          '</div>';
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
            const idx = window.catalogState.products.findIndex(function(p) { return p.id === productId; });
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

      setTimeout(function() {
        if (typeof window.renderLowStockRadar === 'function') {
          window.renderLowStockRadar();
        }
      }, 300);
      setInterval(function() {
        if (typeof window.renderLowStockRadar === 'function') {
          window.renderLowStockRadar();
        }
      }, 20000);`;

    code = code.substring(0, radarStart) + cleanRadarCode + code.substring(fullEnd);
  }
}

fs.writeFileSync('scripts/build_seller_catalog.cjs', code, 'utf8');
console.log('Successfully updated build_seller_catalog.cjs with safe string concatenation!');

