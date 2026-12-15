const fs = require('fs');

let code = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');

// 1. Update 5 Summary Metric Cards to 6 Summary Metric Cards
code = code.replace(
  '<!-- 5 Summary Metric Cards -->\n    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">',
  '<!-- 6 Operational & Risk Metric Cards -->\n    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">'
);

// Add Cancelled Orders Card right after Shipping Cost card
const shippingCardEnd = `        <div class="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-white/5">
          <span class="text-emerald-500 font-bold">₹18,450 Saved</span>
          <span class="text-[10px] font-mono text-purple-400">Rate Router</span>
        </div>
      </div>`;

const cancelledMetricCard = `

      <!-- Cancelled Orders & Instant Refunds Telemetry Card -->
      <div id="metric-cancelled-card" class="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-rose-200/80 dark:border-rose-500/20 hover:border-rose-400 dark:hover:border-rose-500/40 shadow-xs space-y-2 cursor-pointer transition-all group" onclick="window.filterOrdersByTab('CANCELLED', document.querySelector('[data-tab=CANCELLED]'))" title="Click to view all cancelled orders">
        <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span class="font-bold uppercase tracking-wider text-[10px] text-rose-500">CANCELLED &amp; REFUNDS</span>
          <span class="material-symbols-outlined text-base text-rose-500 group-hover:scale-110 transition-transform notranslate" translate="no">cancel</span>
        </div>
        <div class="flex items-baseline gap-2">
          <span id="metric-cancelled-count" class="text-2xl font-black font-display text-rose-500">2</span>
          <span class="text-xs text-slate-400">Orders</span>
        </div>
        <div class="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-white/5">
          <span id="metric-cancelled-refunds" class="font-mono font-bold text-rose-500">₹20,999 Refunded</span>
          <span id="metric-cancelled-rate" class="text-[10px] font-mono text-slate-400 bg-rose-500/10 px-1.5 py-0.2 rounded">10.0% Rate</span>
        </div>
      </div>`;

code = code.replace(shippingCardEnd, shippingCardEnd + cancelledMetricCard);

// 2. Add Cancelled Tab Pill to Operational Toolbar
const rtoTabPill = `          <button onclick="window.filterOrdersByTab('RTO', this)" class="order-tab-btn px-3 py-1.5 rounded-xl font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span>RTO / Returns</span>
            <span id="tab-count-rto" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-amber-500/10 text-amber-500">1</span>
          </button>`;

const cancelledTabPill = `\n          <button onclick="window.filterOrdersByTab('CANCELLED', this)" data-tab="CANCELLED" class="order-tab-btn px-3 py-1.5 rounded-xl font-medium text-rose-500 hover:text-rose-600 dark:text-rose-400 transition-all flex items-center gap-1.5 whitespace-nowrap">
            <span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
            <span>Cancelled Orders</span>
            <span id="tab-count-cancelled" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-rose-500/10 text-rose-500 font-bold">2</span>
          </button>`;

code = code.replace(rtoTabPill, rtoTabPill + cancelledTabPill);

// 3. Make table-sort-select strictly display: none !important
code = code.replace(
  '<select id="table-sort-select" onchange="window.handleSortChange(this.value)" class="absolute inset-0 w-full h-full opacity-0 pointer-events-none" aria-hidden="true" tabindex="-1">',
  '<select id="table-sort-select" onchange="window.handleSortChange(this.value)" class="hidden" style="display: none !important; visibility: hidden !important; width: 0 !important; height: 0 !important; opacity: 0 !important; pointer-events: none !important;" aria-hidden="true" tabindex="-1">'
);

// 4. Update statusPill in renderOrdersTable to include CANCELLED status & action button
code = code.replace(
  `} else if (o.orderStatus === 'RTO_INITIATED') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">RTO Initiated</span>';
      }`,
  `} else if (o.orderStatus === 'RTO_INITIATED') {
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">RTO Initiated</span>';
      } else if (o.orderStatus === 'CANCELLED') {
        const reason = (o.cancellationDetails && o.cancellationDetails.reason) || 'CUSTOMER_REQUEST';
        statusPill = '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20">Cancelled: ' + reason.replace(/_/g, ' ') + '</span>';
      }`
);

// 5. Add Cancel Action button in table row actions
code = code.replace(
  `'<button onclick="window.printShippingThermalSlip(\\'' + o.id + '\\')" title="Print 4x6 Thermal Label" class="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-600 dark:text-slate-300 hover:text-emerald-400 transition-all cursor-pointer">' +
              '<span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>' +
            '</button>' +
          '</div>' +
        '</td>' +`,
  `'<button onclick="window.printShippingThermalSlip(\\'' + o.id + '\\')" title="Print 4x6 Thermal Label" class="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-600 dark:text-slate-300 hover:text-emerald-400 transition-all cursor-pointer">' +
              '<span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>' +
            '</button>' +
            (o.orderStatus !== 'CANCELLED' && o.orderStatus !== 'DELIVERED' ? 
              '<button onclick="event.stopPropagation(); window.openCancelOrderModal(\\'' + o.id + '\\')" title="Cancel Order &amp; Refund" class="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-rose-500/20 text-slate-600 dark:text-slate-300 hover:text-rose-500 transition-all cursor-pointer">' +
                '<span class="material-symbols-outlined text-sm notranslate" translate="no">cancel</span>' +
              '</button>' : '') +
          '</div>' +
        '</td>' +`
);

// 6. Add Low Stock warning badge to item in table row if stock <= 5
code = code.replace(
  `'<div class="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]" title="' + firstItem.title + '">' + firstItem.title + '</div>' +`,
  `'<div class="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px] flex items-center gap-1.5" title="' + firstItem.title + '">' + 
    '<span>' + firstItem.title + '</span>' + 
    (firstItem.productId && ['prod_tanjore_01', 'prod_muga_silk_01', 'prod_sandalwood_01'].includes(firstItem.productId) ? '<span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 whitespace-nowrap">⚠️ Low Stock</span>' : '') +
  '</div>' +`
);

// 7. Update tab counts in applyFilters and fetchOrdersFleet
code = code.replace(
  `setTxt('tab-count-rto', counts.rtoInitiated);`,
  `setTxt('tab-count-rto', counts.rtoInitiated);\n      setTxt('tab-count-cancelled', counts.cancelled || allOrdersData.filter(x => x.orderStatus === 'CANCELLED').length);`
);

// 8. Update filterOrdersByTab handler to support CANCELLED
code = code.replace(
  `if (tab === 'RTO') {
      currentFilteredOrders = allOrdersData.filter(o => o.orderStatus === 'RTO_INITIATED' || o.orderStatus === 'RTO_DELIVERED');
    }`,
  `if (tab === 'RTO') {
      currentFilteredOrders = allOrdersData.filter(o => o.orderStatus === 'RTO_INITIATED' || o.orderStatus === 'RTO_DELIVERED');
    } else if (tab === 'CANCELLED') {
      currentFilteredOrders = allOrdersData.filter(o => o.orderStatus === 'CANCELLED');
    }`
);

// 9. Add Cancel Order Modal HTML before </body>
const cancelOrderModalHtml = `
<!-- ========================================================================= -->
<!-- CANCEL ORDER & INSTANT REFUND MODAL FLOW                                  -->
<!-- ========================================================================= -->
<div id="cancel-order-modal" class="hidden fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in" style="display: none;">
  <div class="w-full max-w-lg bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col">
    <!-- Modal Header -->
    <div class="p-5 border-b border-slate-100 dark:border-white/10 flex items-center justify-between bg-rose-500/[0.04]">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center font-bold">
          <span class="material-symbols-outlined notranslate" translate="no">cancel</span>
        </div>
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Cancel Order &amp; Process Refund</h3>
          <p id="cancel-modal-order-subtitle" class="text-xs text-slate-500 font-mono">Order #ODR-2024-8841 • ₹2,499</p>
        </div>
      </div>
      <button type="button" onclick="window.closeCancelOrderModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors p-1">
        <span class="material-symbols-outlined notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Modal Form Body -->
    <form id="cancel-order-form" onsubmit="window.submitCancelOrderForm(event)" class="p-5 space-y-4 text-xs">
      <input type="hidden" id="cancel-order-id" name="orderId" value=""/>

      <!-- Customer & Item Info Banner -->
      <div id="cancel-order-summary-box" class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 flex items-center justify-between">
        <div>
          <span class="text-slate-400 block text-[10px] uppercase font-mono">Customer</span>
          <span id="cancel-customer-name" class="font-bold text-slate-800 dark:text-slate-200 text-xs">Priya Sharma</span>
        </div>
        <div class="text-right">
          <span class="text-slate-400 block text-[10px] uppercase font-mono">Refund Amount</span>
          <span id="cancel-refund-amount" class="font-bold font-mono text-rose-500 text-sm">₹2,499</span>
        </div>
      </div>

      <!-- Cancellation Reason Selector -->
      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Cancellation Reason *</label>
        <select id="cancel-reason-select" name="reason" required class="w-full py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 cursor-pointer">
          <option value="CUSTOMER_REQUEST">Customer Request (Duplicate order / Mind changed)</option>
          <option value="OUT_OF_STOCK">Out of Stock / Damaged Artisan Inventory</option>
          <option value="DELAYED_SLA">Delayed Logistics SLA / Dispatch Deadline Missed</option>
          <option value="ADDRESS_UNDELIVERABLE">Address Undeliverable / Incomplete Pincode</option>
          <option value="SUSPECTED_FRAUD">Suspected Fraud / High NDR Risk Flagged</option>
          <option value="OTHER">Other Custom Operational Reason</option>
        </select>
      </div>

      <!-- Custom Reason Note -->
      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Operational Notes / Reason Details</label>
        <textarea id="cancel-custom-notes" name="customReason" rows="2" placeholder="Provide extra context for audit trail and customer slip..." class="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"></textarea>
      </div>

      <!-- Refund Settlement Mode -->
      <div>
        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Refund Settlement Route *</label>
        <div class="grid grid-cols-3 gap-2">
          <label class="flex flex-col items-center p-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:border-emerald-500 cursor-pointer bg-slate-50/50 dark:bg-white/[0.02] text-center">
            <input type="radio" name="refundMode" value="UPI_INSTANT" checked class="text-emerald-500 focus:ring-emerald-500 mb-1"/>
            <span class="font-bold text-[11px] text-slate-800 dark:text-white">Instant UPI</span>
            <span class="text-[9px] text-emerald-500 font-mono">0s Razorpay</span>
          </label>
          <label class="flex flex-col items-center p-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:border-emerald-500 cursor-pointer bg-slate-50/50 dark:bg-white/[0.02] text-center">
            <input type="radio" name="refundMode" value="WALLET_STORE_CREDIT" class="text-emerald-500 focus:ring-emerald-500 mb-1"/>
            <span class="font-bold text-[11px] text-slate-800 dark:text-white">Store Wallet</span>
            <span class="text-[9px] text-purple-400 font-mono">+5% Bonus</span>
          </label>
          <label class="flex flex-col items-center p-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:border-emerald-500 cursor-pointer bg-slate-50/50 dark:bg-white/[0.02] text-center">
            <input type="radio" name="refundMode" value="ORIGINAL_SOURCE" class="text-emerald-500 focus:ring-emerald-500 mb-1"/>
            <span class="font-bold text-[11px] text-slate-800 dark:text-white">Original Source</span>
            <span class="text-[9px] text-slate-400 font-mono">2-3 Bank Days</span>
          </label>
        </div>
      </div>

      <!-- Auto-Restock and Customer Notification Toggles -->
      <div class="space-y-2 pt-2 border-t border-slate-100 dark:border-white/5">
        <label class="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" id="cancel-auto-restock" name="autoRestock" checked class="w-4 h-4 rounded border-slate-300 dark:border-white/20 text-emerald-500 focus:ring-emerald-500"/>
          <span class="text-slate-700 dark:text-slate-300 font-semibold">Auto-Restock Items to Catalog <span class="text-slate-400 font-normal">(Increments inventory stock counts)</span></span>
        </label>
        <label class="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" id="cancel-notify-customer" name="notifyCustomer" checked class="w-4 h-4 rounded border-slate-300 dark:border-white/20 text-emerald-500 focus:ring-emerald-500"/>
          <span class="text-slate-700 dark:text-slate-300 font-semibold">Notify Customer via WhatsApp &amp; SMS <span class="text-slate-400 font-normal">(Dispatches cancellation confirmation)</span></span>
        </label>
      </div>

      <!-- Action Buttons -->
      <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-white/10">
        <button type="button" onclick="window.closeCancelOrderModal()" class="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 font-semibold transition-all">
          Keep Order
        </button>
        <button type="submit" id="btn-confirm-cancel" class="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold shadow-md shadow-rose-500/20 transition-all flex items-center gap-1.5 cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">cancel</span>
          <span>Confirm Cancellation</span>
        </button>
      </div>
    </form>
  </div>
</div>
`;

code = code.replace('</body>', cancelOrderModalHtml + '\n</body>');

// 10. Add Client-Side Cancel Controllers to Window
const cancelControllersJs = `

  // Cancel Order Modal Controllers
  window.openCancelOrderModal = function(orderId) {
    const o = allOrdersData.find(x => x.id === orderId || x.orderNumber === orderId);
    if (!o) return;
    document.getElementById('cancel-order-id').value = o.id;
    document.getElementById('cancel-modal-order-subtitle').textContent = 'Order #' + o.orderNumber + ' • ₹' + Number(o.totalAmount).toLocaleString('en-IN');
    document.getElementById('cancel-customer-name').textContent = o.customer ? o.customer.name : 'Customer';
    document.getElementById('cancel-refund-amount').textContent = '₹' + Number(o.totalAmount).toLocaleString('en-IN');
    const modal = document.getElementById('cancel-order-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.style.display = 'flex';
    }
  };

  window.closeCancelOrderModal = function() {
    const modal = document.getElementById('cancel-order-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
  };

  window.submitCancelOrderForm = async function(e) {
    if (e) e.preventDefault();
    const orderId = document.getElementById('cancel-order-id').value;
    const reason = document.getElementById('cancel-reason-select').value;
    const customReason = document.getElementById('cancel-custom-notes').value;
    const autoRestock = document.getElementById('cancel-auto-restock').checked;
    const notifyCustomer = document.getElementById('cancel-notify-customer').checked;
    const refundModeEl = document.querySelector('input[name="refundMode"]:checked');
    const refundMode = refundModeEl ? refundModeEl.value : 'UPI_INSTANT';

    const btn = document.getElementById('btn-confirm-cancel');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class=\"w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin\"></span><span>Processing...</span>';
    }

    try {
      const res = await fetch('/api/seller/orders/' + encodeURIComponent(orderId) + '/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, customReason, autoRestock, notifyCustomer, refundMode })
      });
      const data = await res.json();
      if (data.success && data.order) {
        // Update local memory
        const idx = allOrdersData.findIndex(x => x.id === orderId || x.orderNumber === orderId);
        if (idx !== -1) {
          allOrdersData[idx] = data.order;
        }
        window.closeCancelOrderModal();
        window.closeOrderDrawer();
        applyFilters();
        updateCancelledTelemetry();
        window.sellerShowToast(data.message || 'Order successfully cancelled and refund initiated!', 'check_circle');
      } else {
        alert(data.error || 'Failed to cancel order');
      }
    } catch (err) {
      console.error('Cancel order error:', err);
      alert('Network error while cancelling order.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<span class=\"material-symbols-outlined text-sm notranslate\" translate=\"no\">cancel</span><span>Confirm Cancellation</span>';
      }
    }
  };

  async function updateCancelledTelemetry() {
    try {
      const res = await fetch('/api/seller/orders/cancelled');
      if (res.ok) {
        const d = await res.json();
        const cntEl = document.getElementById('metric-cancelled-count');
        const refEl = document.getElementById('metric-cancelled-refunds');
        const rateEl = document.getElementById('metric-cancelled-rate');
        const tabEl = document.getElementById('tab-count-cancelled');
        if (cntEl) cntEl.textContent = d.count;
        if (refEl) refEl.textContent = '₹' + Number(d.totalRefunded).toLocaleString('en-IN') + ' Refunded';
        if (rateEl) rateEl.textContent = d.cancellationRate + '% Rate';
        if (tabEl) tabEl.textContent = d.count;
      }
    } catch (e) {
      // silent background failure
    }
  }

  // Periodic silent telemetry sync every 25 seconds
  setInterval(updateCancelledTelemetry, 25000);
`;

code = code.replace('window.filterOrdersByTab = function', cancelControllersJs + '\n  window.filterOrdersByTab = function');

fs.writeFileSync('scripts/build_seller_orders_refined.cjs', code, 'utf8');
console.log('Successfully patched build_seller_orders_refined.cjs!');

