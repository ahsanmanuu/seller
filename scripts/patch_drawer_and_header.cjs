const fs = require('fs');
const path = require('path');

const filePath = path.resolve('scripts/build_advanced_orders_page.cjs');
let code = fs.readFileSync(filePath, 'utf8');

// 1. Fix header width collision
code = code.replace(
  '<!-- Left: Breadcrumb & Title -->\n      <div class="flex items-center gap-3 min-w-0">',
  '<!-- Left: Breadcrumb & Title -->\n      <div class="flex items-center gap-3 min-w-0 max-w-sm lg:max-w-md">'
);

code = code.replace(
  '<!-- Live Location Widget -->\n        <div class="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">',
  '<!-- Live Location Widget -->\n        <div class="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">'
);

// 2. Make Order Number clickable to open drawer
code = code.replace(
  `<div class="font-mono font-bold text-slate-900 dark:text-white">#\${o.orderNumber}</div>`,
  `<div class="font-mono font-bold text-slate-900 dark:text-white cursor-pointer hover:text-emerald-400 flex items-center gap-1 group" onclick="window.openOrderDrawer('\${o.id}')" title="Click to view full order drawer"><span>#\${o.orderNumber}</span><span class="material-symbols-outlined text-xs text-slate-400 group-hover:text-emerald-400">open_in_new</span></div>`
);

// 3. Insert Drawer HTML right before Toast container
const drawerHtml = `
<!-- ========================================================================= -->
<!-- SLIDE-OVER DRAWER: ORDER QUICK-VIEW (#order-detail-drawer)                -->
<!-- ========================================================================= -->
<div id="order-detail-drawer" class="fixed inset-0 z-50 pointer-events-none transition-all duration-300">
  <!-- Backdrop -->
  <div id="order-detail-backdrop" onclick="window.closeOrderDrawer()" class="absolute inset-0 bg-black/60 backdrop-blur-sm opacity-0 transition-opacity duration-300 pointer-events-none"></div>
  
  <!-- Slide-over Panel -->
  <div id="order-detail-panel" class="absolute top-0 right-0 bottom-0 w-full max-w-xl bg-white dark:bg-[#0c101a] border-l border-slate-200 dark:border-white/10 shadow-2xl transform translate-x-full transition-transform duration-300 ease-out flex flex-col pointer-events-auto">
    <!-- Drawer Header -->
    <div class="p-5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-white/[0.02]">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
          <span class="material-symbols-outlined text-xl notranslate" translate="no">receipt_long</span>
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h3 id="drawer-order-number" class="text-base font-bold font-mono text-slate-900 dark:text-white">#SH-8841</h3>
            <span id="drawer-order-status" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Delivered</span>
          </div>
          <p id="drawer-order-date" class="text-xs text-slate-500 dark:text-slate-400">Placed on Sat, 31 Oct 2026 • 02:01 PM</p>
        </div>
      </div>
      <button onclick="window.closeOrderDrawer()" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer">
        <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Drawer Body (Scrollable) -->
    <div class="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
      <!-- Customer Information Card -->
      <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 space-y-3">
        <div class="flex items-center justify-between">
          <span class="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Customer & Destination</span>
          <span id="drawer-customer-region" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">WEST REGION</span>
        </div>
        <div class="grid grid-cols-2 gap-3 pt-1">
          <div>
            <div class="text-[10px] text-slate-400">Full Name</div>
            <div id="drawer-customer-name" class="font-bold text-slate-800 dark:text-slate-200 mt-0.5">Aarav Sharma</div>
          </div>
          <div>
            <div class="text-[10px] text-slate-400">Contact Number</div>
            <div id="drawer-customer-phone" class="font-mono text-slate-800 dark:text-slate-200 mt-0.5">+91 98201 11223</div>
          </div>
          <div class="col-span-2">
            <div class="text-[10px] text-slate-400">Delivery Address</div>
            <div id="drawer-customer-address" class="text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">Flat 402, Sea Green Apts, Worli Sea Face, Mumbai, Maharashtra - 400018</div>
          </div>
        </div>
      </div>

      <!-- Logistics & Delivery Status Card -->
      <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 space-y-3">
        <div class="flex items-center justify-between">
          <span class="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Logistics & SLA Fulfillment</span>
          <span id="drawer-sla-badge" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">ON TIME (99.8%)</span>
        </div>
        <div class="grid grid-cols-2 gap-3 pt-1">
          <div>
            <div class="text-[10px] text-slate-400">Allocated Courier</div>
            <div id="drawer-courier-name" class="font-bold text-slate-800 dark:text-slate-200 mt-0.5">BlueDart Air</div>
          </div>
          <div>
            <div class="text-[10px] text-slate-400">AWB Tracking #</div>
            <div id="drawer-awb-number" class="font-mono text-cyan-400 font-bold mt-0.5">BD-8841-9921</div>
          </div>
        </div>
      </div>

      <!-- Ordered Items -->
      <div class="space-y-3">
        <span class="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Order Items</span>
        <div id="drawer-items-list" class="space-y-2">
          <!-- Dynamically populated -->
        </div>
      </div>

      <!-- Financial Breakdown -->
      <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 space-y-2">
        <span class="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Payment Breakdown</span>
        <div class="space-y-1.5 pt-2 border-t border-slate-200 dark:border-white/10 text-xs">
          <div class="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Payment Method</span>
            <span id="drawer-payment-method" class="font-bold text-emerald-400">Prepaid UPI (Zero RTO)</span>
          </div>
          <div class="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Subtotal (Excl. Tax)</span>
            <span id="drawer-subtotal" class="font-mono text-slate-700 dark:text-slate-300">₹2,118.64</span>
          </div>
          <div class="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Applicable GST (18%)</span>
            <span id="drawer-gst" class="font-mono text-slate-700 dark:text-slate-300">₹381.36</span>
          </div>
          <div class="flex justify-between text-sm font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-white/10">
            <span>Total Collected</span>
            <span id="drawer-total-amount" class="font-mono text-emerald-400">₹2,500</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Drawer Footer Actions -->
    <div class="p-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] flex items-center justify-between gap-2 shrink-0">
      <button id="drawer-btn-label" onclick="window.openLabelModal(currentDrawerOrderId)" class="flex-1 py-2 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/15 text-slate-800 dark:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>
        <span>4x6 Label</span>
      </button>
      <button id="drawer-btn-track" onclick="window.openTrackingModal(currentDrawerOrderId)" class="flex-1 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 border border-cyan-500/30 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">near_me</span>
        <span>Live GPS</span>
      </button>
      <button id="drawer-btn-courier" onclick="window.openCourierModal(currentDrawerOrderId)" class="flex-1 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-400 border border-indigo-500/30 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">swap_horiz</span>
        <span>Re-assign</span>
      </button>
    </div>
  </div>
</div>
`;

code = code.replace(
  '<!-- ========================================================================= -->\n<!-- TOAST NOTIFICATION CONTAINER',
  drawerHtml + '\n<!-- ========================================================================= -->\n<!-- TOAST NOTIFICATION CONTAINER'
);

// 4. Add openOrderDrawer and closeOrderDrawer functions inside script
const drawerJs = `
  let currentDrawerOrderId = null;

  window.openOrderDrawer = function(orderId) {
    currentDrawerOrderId = orderId;
    const order = allOrdersData.find(o => o.id === orderId) || (calendarData && Object.values(calendarData).flatMap(d => d.ordersList || []).find(o => o.id === orderId));
    if (!order) return;

    const drawer = document.getElementById('order-detail-drawer');
    const backdrop = document.getElementById('order-detail-backdrop');
    const panel = document.getElementById('order-detail-panel');
    if (!drawer || !backdrop || !panel) return;

    // Populate data
    document.getElementById('drawer-order-number').textContent = '#' + (order.orderNumber || order.id);
    document.getElementById('drawer-order-date').textContent = 'Created ' + new Date(order.createdAt || Date.now()).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    
    const cust = order.customer || {};
    document.getElementById('drawer-customer-name').textContent = cust.name || order.customerName || 'Merchant Customer';
    document.getElementById('drawer-customer-phone').textContent = cust.phone || '+91 98201 11223';
    document.getElementById('drawer-customer-address').textContent = (cust.address || 'Standard Delivery Location') + ', ' + (cust.city || order.city || 'Mumbai') + ', ' + (cust.state || 'Maharashtra') + ' - ' + (cust.pincode || '400001');
    document.getElementById('drawer-customer-region').textContent = (order.region || cust.region || 'NORTH') + ' REGION';

    const log = order.logistics || {};
    document.getElementById('drawer-courier-name').textContent = log.carrier || order.carrier || 'BlueDart Air';
    document.getElementById('drawer-awb-number').textContent = log.awbNumber || 'BD-8841-9921';
    
    const isCod = order.paymentMethod === 'COD';
    document.getElementById('drawer-payment-method').textContent = isCod ? 'Cash on Delivery (Verified)' : 'Prepaid UPI (Zero RTO)';
    document.getElementById('drawer-payment-method').className = isCod ? 'font-bold text-amber-400' : 'font-bold text-emerald-400';
    
    const amt = Number(order.totalAmount || order.amount || 2500);
    const subtotal = Math.round(amt / 1.18 * 100) / 100;
    const gst = Math.round((amt - subtotal) * 100) / 100;
    document.getElementById('drawer-subtotal').textContent = '₹' + subtotal.toLocaleString('en-IN');
    document.getElementById('drawer-gst').textContent = '₹' + gst.toLocaleString('en-IN');
    document.getElementById('drawer-total-amount').textContent = '₹' + amt.toLocaleString('en-IN');

    // Populate items
    const itemsContainer = document.getElementById('drawer-items-list');
    if (itemsContainer) {
      const items = order.items && order.items.length > 0 ? order.items : [{ title: 'Handcrafted Heritage Brass Artifact', quantity: 1, price: amt }];
      itemsContainer.innerHTML = items.map(it => \`
        <div class="flex items-center justify-between p-3 rounded-xl bg-slate-100/60 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <span class="material-symbols-outlined text-base notranslate" translate="no">package_2</span>
            </div>
            <div>
              <div class="font-bold text-slate-800 dark:text-slate-200 text-xs">\${it.title}</div>
              <div class="text-[10px] text-slate-400">Qty: \${it.quantity} • SKU: SKU-AC-2026</div>
            </div>
          </div>
          <div class="text-right font-mono font-bold text-slate-900 dark:text-white text-xs">
            ₹\${Number(it.price * it.quantity).toLocaleString('en-IN')}
          </div>
        </div>
      \`).join('');
    }

    // Slide in
    drawer.classList.remove('pointer-events-none');
    backdrop.classList.remove('opacity-0', 'pointer-events-none');
    backdrop.classList.add('opacity-100', 'pointer-events-auto');
    panel.classList.remove('translate-x-full');
    panel.classList.add('translate-x-0');
  };

  window.closeOrderDrawer = function() {
    const drawer = document.getElementById('order-detail-drawer');
    const backdrop = document.getElementById('order-detail-backdrop');
    const panel = document.getElementById('order-detail-panel');
    if (!drawer || !backdrop || !panel) return;

    backdrop.classList.remove('opacity-100', 'pointer-events-auto');
    backdrop.classList.add('opacity-0', 'pointer-events-none');
    panel.classList.remove('translate-x-0');
    panel.classList.add('translate-x-full');
    setTimeout(() => {
      drawer.classList.add('pointer-events-none');
    }, 300);
  };
`;

code = code.replace(
  '  window.closeCourierModal = function() {',
  drawerJs + '\n  window.closeCourierModal = function() {'
);

fs.writeFileSync(filePath, code);
console.log('Successfully patched scripts/build_advanced_orders_page.cjs with Drawer and Header fix!');

