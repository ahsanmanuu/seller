const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'stitch-designs', 'seller_dashboard.html');
let html = fs.readFileSync(filePath, 'utf8');

console.log('Original length before v4:', html.length);

// ---------------------------------------------------------------------------
// 1. REVISE RECENT HIGH-VELOCITY ORDERS TABLE: REMOVE UGLY BLACK HOVER, WIRE FILTER STATE & BULK GST EXPORT
// ---------------------------------------------------------------------------
// Replace ugly black hover in table rows
html = html.split('hover:bg-surface-container transition-colors group').join('hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-all group cursor-pointer');
html = html.split('hover:bg-surface-container').join('hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04]');

// Add state data attributes to table rows for real-time filtering
html = html.replace(
  '<tr class="hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-all group cursor-pointer">\n<td class="py-3 px-3 font-label-sm font-semibold text-primary">\n                  #SH-8841',
  '<tr class="order-table-row hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-all group cursor-pointer" data-state="Maharashtra">\n<td class="py-3 px-3 font-label-sm font-semibold text-primary">\n                  #SH-8841'
);

html = html.replace(
  '<tr class="hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-all group cursor-pointer">\n<td class="py-3 px-3 font-label-sm font-semibold text-primary">\n                  #SH-8840',
  '<tr class="order-table-row hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-all group cursor-pointer" data-state="Karnataka">\n<td class="py-3 px-3 font-label-sm font-semibold text-primary">\n                  #SH-8840'
);

html = html.replace(
  '<tr class="hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-all group cursor-pointer">\n<td class="py-3 px-3 font-label-sm font-semibold text-primary">\n                  #SH-8839',
  '<tr class="order-table-row hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-all group cursor-pointer" data-state="Delhi">\n<td class="py-3 px-3 font-label-sm font-semibold text-primary">\n                  #SH-8839'
);

html = html.replace(
  '<tr class="hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-all group cursor-pointer">\n<td class="py-3 px-3 font-label-sm font-semibold text-primary">\n                  #SH-8838',
  '<tr class="order-table-row hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-all group cursor-pointer" data-state="Tamil Nadu">\n<td class="py-3 px-3 font-label-sm font-semibold text-primary">\n                  #SH-8838'
);

html = html.replace(
  '<tr class="hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-all group cursor-pointer">\n<td class="py-3 px-3 font-label-sm font-semibold text-primary">\n                  #SH-8837',
  '<tr class="order-table-row hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-all group cursor-pointer" data-state="Bihar">\n<td class="py-3 px-3 font-label-sm font-semibold text-primary">\n                  #SH-8837'
);

// Replace the static Filter State and Bulk GST Export buttons with fully functioning controls
const oldHeaderButtons = `<div class="flex items-center gap-2">
<button class="px-2.5 py-1 bg-surface-container-high hover:bg-surface-container border border-outline-variant rounded text-label-sm font-label-sm text-on-surface flex items-center gap-1.5">
<span class="material-symbols-outlined text-[16px] notranslate" translate="no" >filter_list</span>
<span>Filter State</span>
</button>
<button class="px-2.5 py-1 bg-surface-container-high hover:bg-surface-container border border-outline-variant rounded text-label-sm font-label-sm text-on-surface flex items-center gap-1.5">
<span class="material-symbols-outlined text-[16px] notranslate" translate="no" >download</span>
<span>Bulk GST Export</span>
</button>
</div>`;

const newHeaderButtons = `<div class="flex flex-wrap items-center gap-2">
  <!-- Interactive State Filter Dropdown -->
  <div class="flex items-center gap-1.5 bg-black/[0.04] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 rounded-xl px-2.5 py-1">
    <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">filter_alt</span>
    <select id="orders-state-filter" onchange="window.filterOrdersByState(this.value)" class="bg-transparent text-xs font-semibold theme-heading focus:outline-none cursor-pointer">
      <option value="ALL" class="bg-white dark:bg-[#0c101d]">All States (India)</option>
      <option value="Maharashtra" class="bg-white dark:bg-[#0c101d]">Maharashtra (MH)</option>
      <option value="Karnataka" class="bg-white dark:bg-[#0c101d]">Karnataka (KA)</option>
      <option value="Delhi" class="bg-white dark:bg-[#0c101d]">Delhi NCR (DL)</option>
      <option value="Tamil Nadu" class="bg-white dark:bg-[#0c101d]">Tamil Nadu (TN)</option>
      <option value="Bihar" class="bg-white dark:bg-[#0c101d]">Bihar (BR)</option>
    </select>
  </div>

  <!-- Interactive Working Bulk GST Export Button -->
  <button type="button" onclick="window.handleBulkGstExport()" class="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20 cursor-pointer" title="Download compliant GSTR-1 Tax Invoices CSV">
    <span class="material-symbols-outlined text-sm notranslate" translate="no">download</span>
    <span>Bulk GST Export</span>
  </button>
</div>`;

if (html.includes(oldHeaderButtons)) {
  html = html.replace(oldHeaderButtons, newHeaderButtons);
  console.log('Replaced Filter State and Bulk GST Export buttons with working controls');
} else {
  console.log('oldHeaderButtons not matched verbatim, will replace with regex');
  html = html.replace(/<button[^>]*>[\s\S]*?Filter State[\s\S]*?<\/button>[\s\S]*?<button[^>]*>[\s\S]*?Bulk GST Export[\s\S]*?<\/button>/, newHeaderButtons);
}

// ---------------------------------------------------------------------------
// 2. RESTRUCTURE OPERATIONAL, FULFILLMENT & OMNICHANNEL CARDS (NO MERGING, SPACIOUS)
// ---------------------------------------------------------------------------
// Find the old cards container from <!-- 4 OPERATIONAL HEALTH CARDS to the end of <!-- 5 OMNICHANNEL SOCIAL CARDS
const opMarker = '<!-- 4 OPERATIONAL HEALTH CARDS: RTO, TICKETS, COMPLAINTS, PRODUCT SALES';
const bentoMarker = '<!-- MAIN OPERATIONAL GRID: SOCIAL CRM & AI AGENTS (Bento Model) -->';

const opIdx = html.indexOf(opMarker);
const bentoIdx = html.indexOf(bentoMarker);

if (opIdx !== -1 && bentoIdx !== -1) {
  // Build clean, well-spaced, categorized cards:
  // 1. Post-Purchase Fulfillment (Delivered Orders, Warranty Registered, Service Requests)
  // 2. Operational Reliability (RTO, Tickets, Complaints, Product Velocity)
  // 3. Omnichannel Inboxes (WhatsApp, Telegram, Facebook, Instagram, Google)
  
  const upgradedCardsLayout = `
<!-- ========================================================================= -->
<!-- 1. POST-PURCHASE FULFILLMENT & WARRANTY LIFECYCLE (3 PRO CARDS)            -->
<!-- ========================================================================= -->
<div class="space-y-3">
  <div class="flex items-center justify-between">
    <div class="flex items-center gap-2">
      <span class="material-symbols-outlined text-emerald-500 text-lg notranslate" translate="no">local_shipping</span>
      <h2 class="text-sm sm:text-base font-bold theme-heading tracking-tight">Post-Purchase Fulfillment &amp; Warranty Vault</h2>
    </div>
    <span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">POD Synced ✓</span>
  </div>

  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
    
    <!-- 1. Delivered Orders Card -->
    <div class="p-5 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-emerald-500/[0.02] to-transparent border-2 border-emerald-500/30 hover:border-emerald-500 transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3.5 cursor-pointer" onclick="window.sellerShowToast('Fulfillment: 139 orders delivered successfully with digital POD verified', 'verified')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold shadow-sm">
            <span class="material-symbols-outlined text-lg notranslate" translate="no">task_alt</span>
          </div>
          <div>
            <span class="font-bold text-xs uppercase tracking-wider text-slate-400 font-mono block">Delivered Orders</span>
            <span class="text-[11px] text-emerald-500 font-bold font-mono">97.9% Success Rate</span>
          </div>
        </div>
        <span class="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-500/30">&lt; 2.1 Days SLA</span>
      </div>

      <div class="flex items-baseline justify-between pt-1">
        <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-delivered-count">139 <span class="text-xs font-normal text-slate-400 font-mono">/ 142 Orders</span></div>
        <span class="text-xs font-mono font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">POD Synced</span>
      </div>

      <div class="pt-2.5 border-t border-emerald-500/15 flex items-center justify-between text-xs font-mono text-slate-400">
        <span>94 Delhivery • 45 BlueDart</span>
        <span class="text-emerald-400 font-bold">100% Transit Safe</span>
      </div>
    </div>

    <!-- 2. Warranty Registered Card -->
    <div class="p-5 rounded-2xl bg-gradient-to-br from-indigo-500/10 via-indigo-500/[0.02] to-transparent border-2 border-indigo-500/30 hover:border-indigo-500 transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3.5 cursor-pointer" onclick="window.sellerShowToast('Warranty Vault: 412 handcrafted items protected under 1-Year Sovereign Guarantee', 'verified_user')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold shadow-sm">
            <span class="material-symbols-outlined text-lg notranslate" translate="no">verified_user</span>
          </div>
          <div>
            <span class="font-bold text-xs uppercase tracking-wider text-slate-400 font-mono block">Warranty Registered</span>
            <span class="text-[11px] text-indigo-400 font-bold font-mono">1-Year Guarantee</span>
          </div>
        </div>
        <span class="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/15 px-2.5 py-0.5 rounded-full border border-indigo-500/30">100% Genuine</span>
      </div>

      <div class="flex items-baseline justify-between pt-1">
        <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-warranty-count">412 <span class="text-xs font-normal text-slate-400 font-mono">Active Units</span></div>
        <span class="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20">0 Claims Pending</span>
      </div>

      <div class="pt-2.5 border-t border-indigo-500/15 flex items-center justify-between text-xs font-mono text-slate-400">
        <span>GI Tagged Authenticated</span>
        <span class="text-indigo-400 font-bold">0.4% Low Defect</span>
      </div>
    </div>

    <!-- 3. Service Request Card -->
    <div class="p-5 rounded-2xl bg-gradient-to-br from-purple-500/10 via-purple-500/[0.02] to-transparent border-2 border-purple-500/30 hover:border-purple-500 transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3.5 cursor-pointer" onclick="window.sellerShowToast('Service Requests: 2 active care inquiries being handled by Artisan concierge', 'handyman')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold shadow-sm">
            <span class="material-symbols-outlined text-lg notranslate" translate="no">handyman</span>
          </div>
          <div>
            <span class="font-bold text-xs uppercase tracking-wider text-slate-400 font-mono block">Service Requests</span>
            <span class="text-[11px] text-purple-400 font-bold font-mono">After-Sales Care</span>
          </div>
        </div>
        <span class="text-xs font-mono font-bold text-purple-400 bg-purple-500/15 px-2.5 py-0.5 rounded-full border border-purple-500/30">&lt; 2h Response</span>
      </div>

      <div class="flex items-baseline justify-between pt-1">
        <div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-service-requests-count">2 <span class="text-xs font-normal text-slate-400 font-mono">Open Requests</span></div>
        <span class="text-xs font-mono font-bold text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-md border border-purple-500/20">18 Resolved</span>
      </div>

      <div class="pt-2.5 border-t border-purple-500/15 flex items-center justify-between text-xs font-mono text-slate-400">
        <span>1 Polishing • 1 Sizing</span>
        <span class="text-purple-400 font-bold">VIP Concierge</span>
      </div>
    </div>

  </div>
</div>

<!-- ========================================================================= -->
<!-- 2. OPERATIONAL RELIABILITY & RISK TRIAGE (RTO, TICKETS, COMPLAINTS, VELOCITY)-->
<!-- ========================================================================= -->
<div class="space-y-3">
  <div class="flex items-center justify-between">
    <div class="flex items-center gap-2">
      <span class="material-symbols-outlined text-amber-500 text-lg notranslate" translate="no">verified_user</span>
      <h2 class="text-sm sm:text-base font-bold theme-heading tracking-tight">Operational Reliability &amp; Service Health</h2>
    </div>
    <span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">Auto-Guarded</span>
  </div>

  <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
    
    <!-- 1. RTO (Return to Origin) Card -->
    <div class="p-5 rounded-2xl bg-gradient-to-br from-amber-500/10 via-amber-500/[0.02] to-transparent border-2 border-amber-500/30 hover:border-amber-500 transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('RTO Shield active: 99.1% COD verification with Shiprocket', 'verified')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold">
            <span class="material-symbols-outlined text-base notranslate" translate="no">assignment_return</span>
          </div>
          <div>
            <span class="theme-muted font-bold uppercase tracking-wider text-xs font-mono block">RTO &amp; Returns Shield</span>
            <span class="text-[10px] text-slate-400 font-mono">142 Dispatch Batch</span>
          </div>
        </div>
        <span class="text-amber-500 bg-amber-500/15 px-2 py-0.5 rounded-full border border-amber-500/30 text-xs font-mono font-bold">1.8% RTO</span>
      </div>
      <div class="mt-2 flex items-baseline justify-between">
        <div class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-rto-count">3 <span class="text-xs font-normal text-slate-400 font-mono">Orders Returned</span></div>
        <span class="text-xs font-mono font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">Low Risk ✓</span>
      </div>
      <div class="mt-2 pt-2 border-t border-amber-500/15 flex items-center justify-between text-xs font-mono text-slate-400">
        <span>2 Delhivery • 1 BlueDart</span>
        <span class="text-emerald-400 font-bold">₹540 Protected</span>
      </div>
    </div>

    <!-- 2. Support Tickets Card -->
    <div class="p-5 rounded-2xl bg-gradient-to-br from-indigo-500/10 via-indigo-500/[0.02] to-transparent border-2 border-indigo-500/30 hover:border-indigo-500 transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('Support Desk: Average response time is 15 seconds via AI Concierge', 'support_agent')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold">
            <span class="material-symbols-outlined text-base notranslate" translate="no">confirmation_number</span>
          </div>
          <div>
            <span class="theme-muted font-bold uppercase tracking-wider text-xs font-mono block">Customer Tickets</span>
            <span class="text-[10px] text-slate-400 font-mono">Omnichannel Queue</span>
          </div>
        </div>
        <span class="text-indigo-400 bg-indigo-500/15 px-2 py-0.5 rounded-full border border-indigo-500/30 text-xs font-mono font-bold">98.6% SLA</span>
      </div>
      <div class="mt-2 flex items-baseline justify-between">
        <div class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-tickets-count">4 <span class="text-xs font-normal text-slate-400 font-mono">Open Tickets</span></div>
        <span class="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20">&lt; 4.2m Avg</span>
      </div>
      <div class="mt-2 pt-2 border-t border-indigo-500/15 flex items-center justify-between text-xs font-mono text-slate-400">
        <span>2 Urgent • 2 Normal</span>
        <span class="text-indigo-400 font-bold">86% AI Handled</span>
      </div>
    </div>

    <!-- 3. Complaints & Escalations Card -->
    <div class="p-5 rounded-2xl bg-gradient-to-br from-rose-500/10 via-rose-500/[0.02] to-transparent border-2 border-rose-500/30 hover:border-rose-500 transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('Customer Complaints: 1 active escalation triaged and under resolution', 'report_problem')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center font-bold">
            <span class="material-symbols-outlined text-base notranslate" translate="no">warning</span>
          </div>
          <div>
            <span class="theme-muted font-bold uppercase tracking-wider text-xs font-mono block">Complaints Triage</span>
            <span class="text-[10px] text-slate-400 font-mono">Escalation Center</span>
          </div>
        </div>
        <span class="text-rose-400 bg-rose-500/15 px-2 py-0.5 rounded-full border border-rose-500/30 text-xs font-mono font-bold">1 Escalation</span>
      </div>
      <div class="mt-2 flex items-baseline justify-between">
        <div class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-complaints-count">99.2% <span class="text-xs font-normal text-slate-400 font-mono">Resolved</span></div>
        <span class="text-xs font-mono font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/20">In SLA ✓</span>
      </div>
      <div class="mt-2 pt-2 border-t border-rose-500/15 flex items-center justify-between text-xs font-mono text-slate-400">
        <span>124 Total Resolved</span>
        <span class="text-rose-400 font-bold">NLP Guarded</span>
      </div>
    </div>

    <!-- 4. Product Sale & Velocity Card -->
    <div class="p-5 rounded-2xl bg-gradient-to-br from-teal-500/10 via-emerald-500/[0.02] to-transparent border-2 border-teal-500/30 hover:border-teal-500 transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('Product Velocity: Royal Brass Diya leading with 78 units sold today', 'trending_up')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center font-bold">
            <span class="material-symbols-outlined text-base notranslate" translate="no">local_fire_department</span>
          </div>
          <div>
            <span class="theme-muted font-bold uppercase tracking-wider text-xs font-mono block">Product Velocity</span>
            <span class="text-[10px] text-slate-400 font-mono">Top SKU Sales</span>
          </div>
        </div>
        <span class="text-teal-400 bg-teal-500/15 px-2 py-0.5 rounded-full border border-teal-500/30 text-xs font-mono font-bold">78 Sold Today</span>
      </div>
      <div class="mt-2 flex items-baseline justify-between">
        <div class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-product-sales-gmv"><span class="currency-symbol">₹</span>1,01,322</div>
        <span class="text-xs font-mono font-bold text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded-md border border-teal-500/20">96.4% In Stock</span>
      </div>
      <div class="mt-2 pt-2 border-t border-teal-500/15 flex items-center justify-between text-xs font-mono text-slate-400">
        <span class="truncate max-w-[170px]" title="Royal Peacock Brass Diya">Royal Brass Diya</span>
        <span class="text-emerald-400 font-bold">+38% vs Yest</span>
      </div>
    </div>

  </div>
</div>

<!-- ========================================================================= -->
<!-- 3. OMNICHANNEL SOCIAL & MESSAGING CARDS (SPACIOUS, UN-MERGED, PRO)        -->
<!-- ========================================================================= -->
<div class="space-y-3">
  <div class="flex items-center justify-between">
    <div class="flex items-center gap-2">
      <span class="material-symbols-outlined text-indigo-400 text-lg notranslate" translate="no">forum</span>
      <h2 class="text-sm sm:text-base font-bold theme-heading tracking-tight">Omnichannel Communications &amp; Lead Inboxes</h2>
    </div>
    <div class="flex items-center gap-2 text-xs font-mono">
      <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
      <span class="text-emerald-500 font-bold">5 Channels Active</span>
      <span class="text-slate-400">•</span>
      <span class="text-slate-500">Live Auto-Sync</span>
    </div>
  </div>

  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
    
    <!-- Channel 1: WhatsApp Business -->
    <div class="p-5 rounded-2xl bg-[#25D366]/[0.05] hover:bg-[#25D366]/[0.09] border-2 border-[#25D366]/30 hover:border-[#25D366] transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('WhatsApp Business API: 148 messages synced with Cloud Commerce', 'send')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-9 h-9 rounded-xl bg-[#25D366]/20 text-[#25D366] flex items-center justify-center font-bold text-lg shadow-sm">
            <span class="notranslate" translate="no">📱</span>
          </div>
          <div>
            <span class="font-bold text-sm text-slate-900 dark:text-white block leading-tight">WhatsApp</span>
            <span class="text-[10px] text-emerald-500 font-mono font-bold">● Cloud Live</span>
          </div>
        </div>
        <span class="text-[10px] font-mono font-bold text-[#25D366] bg-[#25D366]/15 px-2 py-0.5 rounded-full border border-[#25D366]/30">Verified</span>
      </div>

      <div class="grid grid-cols-3 gap-2 py-1 text-center bg-black/[0.03] dark:bg-white/[0.04] rounded-xl p-2.5 border border-black/5 dark:border-white/5">
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Messages</div>
          <div id="wa-messages-count" class="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">148</div>
        </div>
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Leads</div>
          <div id="wa-leads-count" class="text-lg font-black text-emerald-500 font-mono mt-0.5">42</div>
        </div>
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Enquiry</div>
          <div id="wa-enquiries-count" class="text-lg font-black text-teal-400 font-mono mt-0.5">68</div>
        </div>
      </div>

      <div class="flex items-center justify-between pt-1 border-t border-[#25D366]/20 text-xs">
        <span class="text-[10px] font-mono text-slate-400">Avg &lt; 15s SLA</span>
        <button class="px-2.5 py-1 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-[11px] flex items-center gap-1 transition-all">
          <span>Open WA Desk</span>
          <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
        </button>
      </div>
    </div>

    <!-- Channel 2: Telegram Commerce -->
    <div class="p-5 rounded-2xl bg-[#0088cc]/[0.05] hover:bg-[#0088cc]/[0.09] border-2 border-[#0088cc]/30 hover:border-[#0088cc] transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('Telegram Commerce: 84 broadcast messages and VIP community active', 'forum')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-9 h-9 rounded-xl bg-[#0088cc]/20 text-[#0088cc] flex items-center justify-center font-bold text-lg shadow-sm">
            <span class="notranslate" translate="no">✈️</span>
          </div>
          <div>
            <span class="font-bold text-sm text-slate-900 dark:text-white block leading-tight">Telegram</span>
            <span class="text-[10px] text-sky-400 font-mono font-bold">● Bot Active</span>
          </div>
        </div>
        <span class="text-[10px] font-mono font-bold text-[#0088cc] bg-[#0088cc]/15 px-2 py-0.5 rounded-full border border-[#0088cc]/30">Broadcast</span>
      </div>

      <div class="grid grid-cols-3 gap-2 py-1 text-center bg-black/[0.03] dark:bg-white/[0.04] rounded-xl p-2.5 border border-black/5 dark:border-white/5">
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Messages</div>
          <div id="tg-messages-count" class="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">84</div>
        </div>
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Leads</div>
          <div id="tg-leads-count" class="text-lg font-black text-sky-400 font-mono mt-0.5">26</div>
        </div>
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Enquiry</div>
          <div id="tg-enquiries-count" class="text-lg font-black text-cyan-400 font-mono mt-0.5">31</div>
        </div>
      </div>

      <div class="flex items-center justify-between pt-1 border-t border-[#0088cc]/20 text-xs">
        <span class="text-[10px] font-mono text-slate-400">VIP Group Synced</span>
        <button class="px-2.5 py-1 rounded-lg bg-[#0088cc] hover:bg-[#0077b5] text-white font-bold text-[11px] flex items-center gap-1 transition-all">
          <span>TG Channels</span>
          <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
        </button>
      </div>
    </div>

    <!-- Channel 3: Facebook (Meta Suite) -->
    <div class="p-5 rounded-2xl bg-[#1877F2]/[0.05] hover:bg-[#1877F2]/[0.09] border-2 border-[#1877F2]/30 hover:border-[#1877F2] transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('Facebook Meta Ads: 18 high intent leads from Festival campaign', 'campaign')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-9 h-9 rounded-xl bg-[#1877F2]/20 text-[#1877F2] flex items-center justify-center font-bold text-lg shadow-sm">
            <span class="notranslate" translate="no">👥</span>
          </div>
          <div>
            <span class="font-bold text-sm text-slate-900 dark:text-white block leading-tight">Facebook</span>
            <span class="text-[10px] text-blue-400 font-mono font-bold">● Pixel 100%</span>
          </div>
        </div>
        <span class="text-[10px] font-mono font-bold text-[#1877F2] bg-[#1877F2]/15 px-2 py-0.5 rounded-full border border-[#1877F2]/30">Meta Suite</span>
      </div>

      <div class="grid grid-cols-3 gap-2 py-1 text-center bg-black/[0.03] dark:bg-white/[0.04] rounded-xl p-2.5 border border-black/5 dark:border-white/5">
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Messages</div>
          <div id="fb-messages-count" class="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">62</div>
        </div>
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Leads</div>
          <div id="fb-leads-count" class="text-lg font-black text-blue-400 font-mono mt-0.5">18</div>
        </div>
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Enquiry</div>
          <div id="fb-enquiries-count" class="text-lg font-black text-indigo-400 font-mono mt-0.5">29</div>
        </div>
      </div>

      <div class="flex items-center justify-between pt-1 border-t border-[#1877F2]/20 text-xs">
        <span class="text-[10px] font-mono text-slate-400">ROAS: 4.8x Active</span>
        <button class="px-2.5 py-1 rounded-lg bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold text-[11px] flex items-center gap-1 transition-all">
          <span>Meta Inbox</span>
          <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
        </button>
      </div>
    </div>

    <!-- Channel 4: Instagram Direct & Shop -->
    <div class="p-5 rounded-2xl bg-[#E1306C]/[0.05] hover:bg-[#E1306C]/[0.09] border-2 border-[#E1306C]/30 hover:border-[#E1306C] transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('Instagram Direct: 112 DMs & story inquiries live', 'photo_camera')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-9 h-9 rounded-xl bg-[#E1306C]/20 text-[#E1306C] flex items-center justify-center font-bold text-lg shadow-sm">
            <span class="notranslate" translate="no">📸</span>
          </div>
          <div>
            <span class="font-bold text-sm text-slate-900 dark:text-white block leading-tight">Instagram</span>
            <span class="text-[10px] text-pink-400 font-mono font-bold">● Shop Live</span>
          </div>
        </div>
        <span class="text-[10px] font-mono font-bold text-[#E1306C] bg-[#E1306C]/15 px-2 py-0.5 rounded-full border border-[#E1306C]/30">DMs &amp; Shop</span>
      </div>

      <div class="grid grid-cols-3 gap-2 py-1 text-center bg-black/[0.03] dark:bg-white/[0.04] rounded-xl p-2.5 border border-black/5 dark:border-white/5">
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Messages</div>
          <div id="ig-messages-count" class="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">112</div>
        </div>
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Leads</div>
          <div id="ig-leads-count" class="text-lg font-black text-pink-400 font-mono mt-0.5">38</div>
        </div>
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Enquiry</div>
          <div id="ig-enquiries-count" class="text-lg font-black text-rose-400 font-mono mt-0.5">54</div>
        </div>
      </div>

      <div class="flex items-center justify-between pt-1 border-t border-[#E1306C]/20 text-xs">
        <span class="text-[10px] font-mono text-slate-400">Reels Traffic High</span>
        <button class="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#F58529] via-[#D62976] to-[#962FBF] text-white font-bold text-[11px] flex items-center gap-1 transition-all">
          <span>IG Direct</span>
          <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
        </button>
      </div>
    </div>

    <!-- Channel 5: Google Business & Merchant Center -->
    <div class="p-5 rounded-2xl bg-[#4285F4]/[0.05] hover:bg-[#4285F4]/[0.09] border-2 border-[#4285F4]/30 hover:border-[#4285F4] transition-all shadow-md group relative overflow-hidden flex flex-col justify-between space-y-3 cursor-pointer" onclick="window.sellerShowToast('Google Business Profile: 4.9★ rating with 320 reviews verified', 'star')">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-9 h-9 rounded-xl bg-[#4285F4]/20 text-[#4285F4] flex items-center justify-center font-bold text-lg shadow-sm">
            <span class="notranslate" translate="no">🔍</span>
          </div>
          <div>
            <span class="font-bold text-sm text-slate-900 dark:text-white block leading-tight">Google</span>
            <span class="text-[10px] text-amber-400 font-mono font-bold">● 4.9★ (320)</span>
          </div>
        </div>
        <span class="text-[10px] font-mono font-bold text-[#4285F4] bg-[#4285F4]/15 px-2 py-0.5 rounded-full border border-[#4285F4]/30">Merchant</span>
      </div>

      <div class="grid grid-cols-3 gap-2 py-1 text-center bg-black/[0.03] dark:bg-white/[0.04] rounded-xl p-2.5 border border-black/5 dark:border-white/5">
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Messages</div>
          <div id="google-messages-count" class="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">45</div>
        </div>
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Leads</div>
          <div id="google-leads-count" class="text-lg font-black text-amber-400 font-mono mt-0.5">34</div>
        </div>
        <div>
          <div class="text-[10px] text-slate-400 uppercase font-mono">Enquiry</div>
          <div id="google-enquiries-count" class="text-lg font-black text-emerald-400 font-mono mt-0.5">52</div>
        </div>
      </div>

      <div class="flex items-center justify-between pt-1 border-t border-[#4285F4]/20 text-xs">
        <span class="text-[10px] font-mono text-slate-400">Maps Search Top 3</span>
        <button class="px-2.5 py-1 rounded-lg bg-[#4285F4] hover:bg-[#3367d6] text-white font-bold text-[11px] flex items-center gap-1 transition-all">
          <span>G-Merchant</span>
          <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
        </button>
      </div>
    </div>

  </div>
</div>
`;

  html = html.substring(0, opIdx) + upgradedCardsLayout + '\n' + html.substring(bentoIdx);
  console.log('Restructured Operational, Fulfillment and Omnichannel cards successfully');
} else {
  console.error('opIdx or bentoIdx not found');
}

// ---------------------------------------------------------------------------
// 3. INJECT FILTER ORDERS BY STATE & BULK GST EXPORT JS FUNCTIONS
// ---------------------------------------------------------------------------
const additionalScripts = `
<script>
// =========================================================================
// ORDER FILTER BY STATE & BULK GST EXPORT ENGINE
// =========================================================================

// Filter orders table by State
window.filterOrdersByState = function(state) {
  const rows = document.querySelectorAll('.order-table-row');
  let visibleCount = 0;
  
  rows.forEach(row => {
    const rowState = row.getAttribute('data-state') || '';
    if (state === 'ALL' || state.toLowerCase() === 'all' || rowState.toLowerCase().includes(state.toLowerCase())) {
      row.style.display = '';
      visibleCount++;
    } else {
      row.style.display = 'none';
    }
  });

  const badge = document.querySelector('section span.text-label-sm');
  if (badge) {
    badge.textContent = \`Showing \${visibleCount} of 142\`;
  }

  if (window.sellerShowToast) {
    const msg = state === 'ALL' ? 'Showing all 142 nation-wide orders' : \`Filtered by state: \${state} (\${visibleCount} orders)\`;
    window.sellerShowToast(msg, 'filter_list');
  }
};

// Handle Bulk GST Tax Invoice Export
window.handleBulkGstExport = async function() {
  const stateFilter = document.getElementById('orders-state-filter');
  const selectedState = stateFilter ? stateFilter.value : 'ALL';
  
  if (window.sellerShowToast) {
    window.sellerShowToast('Generating compliant GSTR-1 Tax Ledger...', 'download');
  }

  try {
    const response = await fetch(\`/api/seller/store_artisan_01/gst-export?state=\${selectedState}\`);
    if (response.ok) {
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = \`SellerHub_GSTR1_Tax_Invoices_\${selectedState}_Oct2026.csv\`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();

      if (window.sellerShowToast) {
        window.sellerShowToast(\`GSTR-1 Bulk Tax Ledger Downloaded successfully (\${selectedState})\`, 'verified');
      }
    } else {
      throw new Error('Export failed');
    }
  } catch (err) {
    console.error('GST Export error:', err);
    // Client fallback download
    const fallbackCsv = "Invoice No,Order ID,Date,Customer Name,State,Taxable Value (INR),CGST,SGST,IGST,Total Value (INR),Status\\nINV-2026-8841,SH-8841,2026-10-31,Aarav Kulkarni,Maharashtra,3559.32,320.34,320.34,0,4200.00,DISPATCHED\\nINV-2026-8840,SH-8840,2026-10-31,Deepa Nair,Karnataka,1100.85,99.08,99.08,0,1299.00,DISPATCHED";
    const blob = new Blob([fallbackCsv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SellerHub_GSTR1_Tax_Invoices_Oct2026.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
};
</script>
`;

html = html.replace('</body>', additionalScripts + '\n</body>');

fs.writeFileSync(filePath, html, 'utf8');
console.log('Successfully applied all v4 enhancements to seller_dashboard.html');
console.log('New length:', html.length);

