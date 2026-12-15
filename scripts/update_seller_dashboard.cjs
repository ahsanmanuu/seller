const fs = require('fs');

let code = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

// Insert Section 3.5 right after Section 3
const targetSection = '<!-- ========================================================================= -->\n    <!-- 4. OPERATIONAL RELIABILITY (RTO, TICKETS, COMPLAINTS, PRODUCT VELOCITY)   -->';

const section35Html = `<!-- ========================================================================= -->
    <!-- 3.5 ORDER CANCELLATION & INVENTORY LOW-STOCK RADAR SUITE                  -->
    <!-- ========================================================================= -->
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-rose-500 text-lg notranslate" translate="no">production_quantity_limits</span>
          <h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">Order Cancellations &amp; Critical Low Stock Radar</h2>
        </div>
        <span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 flex items-center gap-1">
          <span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
          <span>Live Sentinel</span>
        </span>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

        <!-- CARD 1: CANCELLED ORDERS & REFUND TELEMETRY CARD -->
        <div id="dash-cancelled-card" class="p-5 rounded-2xl bg-gradient-to-br from-rose-50/70 via-red-50/40 to-white dark:from-rose-950/30 dark:via-[#121722] dark:to-[#0c101e] border-2 border-rose-400/80 dark:border-rose-500/40 hover:border-rose-500 transition-all duration-300 shadow-md group relative overflow-hidden flex flex-col justify-between space-y-4">
          <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-rose-500 via-red-500 to-amber-500"></div>

          <!-- Header -->
          <div class="flex items-start sm:items-center justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-2.5">
              <div class="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold text-xl shadow-sm shrink-0">
                <span class="material-symbols-outlined notranslate" translate="no">cancel</span>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <h3 class="font-display font-black text-base sm:text-lg text-slate-900 dark:text-white tracking-tight">Cancelled Orders &amp; Refunds</h3>
                  <span id="dash-cancellation-rate" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-500/30">10.0% Rate</span>
                </div>
                <p class="text-xs text-slate-600 dark:text-slate-400 font-medium">Auto-restock synchronization, instant UPI refunds &amp; customer communication</p>
              </div>
            </div>
            <a href="/seller/orders?status=CANCELLED" class="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer">
              <span>View Ledger</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
            </a>
          </div>

          <!-- Metrics Row -->
          <div class="p-3.5 rounded-xl bg-white/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5 space-y-2.5 shadow-inner">
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Total Cancelled</span>
                <span id="dash-cancelled-count" class="text-lg font-black text-rose-600 dark:text-rose-400">2 Orders</span>
              </div>
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Refunds Settled</span>
                <span id="dash-cancelled-refunds" class="text-lg font-black text-slate-900 dark:text-white">₹20,999</span>
              </div>
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Auto-Restock Rate</span>
                <span class="text-lg font-black text-emerald-500">100% Synced</span>
              </div>
            </div>
            <div class="pt-2 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span id="dash-cancelled-reasons">Reasons: <strong>50% Customer Request • 50% Out of Stock</strong></span>
              <span class="text-emerald-500 font-bold font-mono">0 Pending Disputes</span>
            </div>
          </div>

          <!-- Footer Actions -->
          <div class="flex items-center justify-between gap-3 pt-2 border-t border-rose-500/20 flex-wrap text-xs">
            <span class="text-slate-500 dark:text-slate-400 font-mono">Refund Gateway: <strong>Razorpay Instant UPI &amp; Wallet</strong></span>
            <button onclick="window.sellerShowToast('All cancelled inventory units auto-replenished to catalog.', 'inventory_2')" class="text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer flex items-center gap-1">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">sync</span>
              <span>Verify Restock Ledger</span>
            </button>
          </div>
        </div>

        <!-- CARD 2: CRITICAL LOW STOCK & REORDER RADAR CARD -->
        <div id="dash-lowstock-card" class="p-5 rounded-2xl bg-gradient-to-br from-amber-50/70 via-yellow-50/40 to-white dark:from-amber-950/30 dark:via-[#121722] dark:to-[#0c101e] border-2 border-amber-400/80 dark:border-amber-500/40 hover:border-amber-500 transition-all duration-300 shadow-md group relative overflow-hidden flex flex-col justify-between space-y-4">
          <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-500"></div>

          <!-- Header -->
          <div class="flex items-start sm:items-center justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-2.5">
              <div class="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-xl shadow-sm shrink-0">
                <span class="material-symbols-outlined notranslate" translate="no">production_quantity_limits</span>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <h3 class="font-display font-black text-base sm:text-lg text-slate-900 dark:text-white tracking-tight">Critical Low Stock Radar</h3>
                  <span id="dash-lowstock-badge" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30">Action Needed</span>
                </div>
                <p class="text-xs text-slate-600 dark:text-slate-400 font-medium">Burn rate velocity, stockout horizon alert &amp; 1-click supplier replenishment</p>
              </div>
            </div>
            <a href="/seller/catalog?tab=low_stock" class="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer">
              <span>View Catalog</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
            </a>
          </div>

          <!-- Metrics Row -->
          <div class="p-3.5 rounded-xl bg-white/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5 space-y-2.5 shadow-inner">
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Critical SKUs</span>
                <span id="dash-lowstock-count" class="text-lg font-black text-amber-500">2 SKUs</span>
              </div>
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Value at Risk</span>
                <span id="dash-lowstock-risk" class="text-lg font-black text-rose-500">₹5,16,000</span>
              </div>
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Avg Stockout SLA</span>
                <span id="dash-lowstock-days" class="text-lg font-black text-slate-900 dark:text-white">2.0 Days</span>
              </div>
            </div>
            <div class="pt-2 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span id="dash-lowstock-items">Critical: <strong>Assam Muga Silk, Tanjore Art</strong></span>
              <span class="text-amber-500 font-bold font-mono">Lead Time: 4-6 Days</span>
            </div>
          </div>

          <!-- Footer Actions -->
          <div class="flex items-center justify-between gap-3 pt-2 border-t border-amber-500/20 flex-wrap text-xs">
            <span class="text-slate-500 dark:text-slate-400 font-mono">Auto-PO WhatsApp Engine: <strong>Connected</strong></span>
            <a href="/seller/catalog?tab=low_stock" class="text-amber-600 dark:text-amber-400 font-bold hover:underline cursor-pointer flex items-center gap-1">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">add_circle</span>
              <span>1-Click Bulk Restock in Catalog</span>
            </a>
          </div>
        </div>

      </div>
    </div>\n\n    ` + targetSection;

code = code.replace(targetSection, section35Html);

// Add Telemetry Sync Script before </body>
const dashTelemetryScript = `
  <script>
    // Live Dashboard Telemetry Fetch for Cancelled Orders & Low Stock
    async function syncDashboardRiskTelemetry() {
      try {
        const [cancRes, lowRes] = await Promise.all([
          fetch('/api/seller/orders/cancelled').then(r => r.json()).catch(() => null),
          fetch('/api/seller/catalog/low-stock').then(r => r.json()).catch(() => null)
        ]);

        if (cancRes && cancRes.success) {
          const cnt = document.getElementById('dash-cancelled-count');
          const ref = document.getElementById('dash-cancelled-refunds');
          const rate = document.getElementById('dash-cancellation-rate');
          const reasons = document.getElementById('dash-cancelled-reasons');
          if (cnt) cnt.textContent = cancRes.count + ' Orders';
          if (ref) ref.textContent = '₹' + Number(cancRes.totalRefunded).toLocaleString('en-IN');
          if (rate) rate.textContent = cancRes.cancellationRate + '% Rate';
          if (reasons && cancRes.reasonBreakdown) {
            const list = Object.keys(cancRes.reasonBreakdown).map(k => k.replace(/_/g, ' ')).join(' • ');
            if (list) reasons.innerHTML = 'Reasons: <strong>' + list + '</strong>';
          }
        }

        if (lowRes && lowRes.success) {
          const cnt = document.getElementById('dash-lowstock-count');
          const risk = document.getElementById('dash-lowstock-risk');
          const days = document.getElementById('dash-lowstock-days');
          const items = document.getElementById('dash-lowstock-items');
          if (cnt) cnt.textContent = lowRes.count + ' SKUs';
          if (risk) risk.textContent = '₹' + Number(lowRes.valueAtRisk).toLocaleString('en-IN');
          if (days) days.textContent = lowRes.avgDaysRemaining + ' Days';
          if (items && lowRes.products && lowRes.products.length > 0) {
            const sampleTitles = lowRes.products.slice(0, 2).map(p => p.title.substring(0, 20)).join(', ');
            items.innerHTML = 'Critical: <strong>' + sampleTitles + '</strong>';
          }
        }
      } catch (err) {
        // silent telemetry sync
      }
    }

    document.addEventListener('DOMContentLoaded', function() {
      syncDashboardRiskTelemetry();
      setInterval(syncDashboardRiskTelemetry, 20000);
    });
  </script>
`;

code = code.replace('</body>', dashTelemetryScript + '\n</body>');

fs.writeFileSync('stitch-designs/seller_dashboard.html', code, 'utf8');
console.log('Successfully updated seller_dashboard.html with Cancelled Orders and Low Stock cards!');

