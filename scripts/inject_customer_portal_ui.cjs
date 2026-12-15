const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../stitch-designs/storefront_home.html');
let html = fs.readFileSync(filePath, 'utf8');

// 1. Check if portal already injected
if (html.includes('id="store-customer-portal-view"')) {
  console.log('Customer portal already present in storefront_home.html');
  process.exit(0);
}

// 2. Prepare the Customer Portal HTML
const portalHTML = `
</div><!-- end #store-catalog-view -->

<!-- ========================================================================= -->
<!-- 2. SOVEREIGN LOGGED-IN CUSTOMER PORTAL VIEWS CONTAINER -->
<!-- (My Orders, Support & Tickets, Post-Sale & Warranty, Profile & Password, -->
<!--  Wallet & Transactions, Reviews & Feedback, Address Book with Save/Edit/Delete) -->
<!-- ========================================================================= -->
<div id="store-customer-portal-view" class="hidden flex-col gap-6 w-full max-w-7xl mx-auto">

  <!-- TOP BREADCRUMB & CONTEXT BANNER -->
  <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-surface-container-low border border-outline-variant/60 shadow-xl glow-emerald">
    <div class="flex items-center gap-3.5">
      <button onclick="window.switchCustomerView('catalog')" class="p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant text-primary hover:text-primary-fixed transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold shadow-sm" title="Return to Storefront Catalog">
        <span class="material-symbols-outlined text-base notranslate" translate="no">arrow_back</span>
        <span>Store Home</span>
      </button>
      <div class="h-8 w-px bg-outline-variant/60 hidden sm:block"></div>
      <div>
        <div class="flex items-center gap-2">
          <h2 id="portal-current-view-title" class="text-xl font-bold font-headline-md text-on-surface">My Orders &amp; Live Tracking</h2>
          <span id="portal-loyalty-pill" class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">Sovereign Gold VIP</span>
        </div>
        <p class="text-xs text-on-surface-variant text-justify-pro mt-0.5">
          Authenticated Sovereign Patron Experience • Direct encrypted telemetry with Jaipur artisan cluster, BlueDart air logistics &amp; Supabase database engine.
        </p>
      </div>
    </div>
    <div class="flex items-center gap-2 shrink-0">
      <button onclick="window.switchCustomerView('catalog')" class="px-4 py-2.5 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary-fixed transition-all shadow-md flex items-center gap-1.5 cursor-pointer">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
        <span>Return to Catalog</span>
      </button>
    </div>
  </div>

  <!-- 7 TABS NAVIGATION BAR -->
  <div class="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
    <button onclick="window.switchCustomerView('orders')" id="tab-btn-orders" class="portal-nav-tab flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-primary-container text-on-primary-container border-primary shadow-sm">
      <span class="material-symbols-outlined text-sm notranslate" translate="no">package_2</span>
      <span>Orders &amp; Tracking</span>
      <span id="orders-badge-count" class="px-2 py-0.5 rounded-full text-[10px] bg-black/20 text-white font-mono">3</span>
    </button>
    <button onclick="window.switchCustomerView('tickets')" id="tab-btn-tickets" class="portal-nav-tab flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-surface-container text-on-surface-variant hover:text-on-surface border-outline-variant/60">
      <span class="material-symbols-outlined text-sm notranslate" translate="no">support_agent</span>
      <span>Support &amp; Tickets</span>
      <span id="tickets-badge-count" class="px-2 py-0.5 rounded-full text-[10px] bg-indigo-500/20 text-indigo-300 font-mono">2</span>
    </button>
    <button onclick="window.switchCustomerView('warranty')" id="tab-btn-warranty" class="portal-nav-tab flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-surface-container text-on-surface-variant hover:text-on-surface border-outline-variant/60">
      <span class="material-symbols-outlined text-sm notranslate" translate="no">workspace_premium</span>
      <span>Post-Sale &amp; Warranty</span>
      <span id="warranty-badge-count" class="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 font-mono">2 Active</span>
    </button>
    <button onclick="window.switchCustomerView('profile')" id="tab-btn-profile" class="portal-nav-tab flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-surface-container text-on-surface-variant hover:text-on-surface border-outline-variant/60">
      <span class="material-symbols-outlined text-sm notranslate" translate="no">manage_accounts</span>
      <span>Profile &amp; Password</span>
    </button>
    <button onclick="window.switchCustomerView('wallet')" id="tab-btn-wallet" class="portal-nav-tab flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-surface-container text-on-surface-variant hover:text-on-surface border-outline-variant/60">
      <span class="material-symbols-outlined text-sm notranslate" translate="no">account_balance_wallet</span>
      <span>Wallet &amp; Transactions</span>
      <span id="wallet-badge-balance" class="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/20 text-amber-300 font-mono">₹1,450</span>
    </button>
    <button onclick="window.switchCustomerView('feedback')" id="tab-btn-feedback" class="portal-nav-tab flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-surface-container text-on-surface-variant hover:text-on-surface border-outline-variant/60">
      <span class="material-symbols-outlined text-sm notranslate" translate="no">rate_review</span>
      <span>Feedback &amp; Reviews</span>
      <span id="feedback-badge-rating" class="px-2 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-300 font-mono">4.9★</span>
    </button>
    <button onclick="window.switchCustomerView('addresses')" id="tab-btn-addresses" class="portal-nav-tab flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-surface-container text-on-surface-variant hover:text-on-surface border-outline-variant/60">
      <span class="material-symbols-outlined text-sm notranslate" translate="no">home_pin</span>
      <span class="font-bold">Address Book (Save/Edit/Del)</span>
      <span id="addresses-badge-count" class="px-2 py-0.5 rounded-full text-[10px] bg-teal-500/20 text-teal-300 font-mono">2 Saved</span>
    </button>
  </div>

  <!-- ========================================== -->
  <!-- TAB 1: MY ORDERS & LIVE TRACKING -->
  <!-- ========================================== -->
  <div id="portal-tab-orders" class="portal-tab-content space-y-6">
    <!-- Header with Quick Filter -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-surface-container border border-outline-variant/40">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-primary text-xl notranslate" translate="no">local_shipping</span>
        <h3 class="font-bold text-on-surface text-base">Order Fulfillment &amp; High-Priority Air Cargo Telemetry</h3>
      </div>
      <div class="flex items-center gap-1.5 text-xs font-medium">
        <span class="px-2.5 py-1 rounded-lg bg-primary/20 text-primary border border-primary/30 font-bold">All Orders (3)</span>
        <span class="px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface-variant">In-Transit (1)</span>
        <span class="px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface-variant">Delivered (2)</span>
      </div>
    </div>

    <!-- Active Orders List Container -->
    <div id="portal-orders-list" class="space-y-6">
      <!-- Order 1: In Transit with Live Stepper -->
      <div class="rounded-2xl bg-surface-container-low border border-outline-variant/80 p-5 shadow-lg space-y-5">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-outline-variant/40">
          <div>
            <div class="flex items-center gap-2">
              <span class="text-sm font-mono font-bold text-primary">#ORD-2026-8812</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                <span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping"></span>
                <span>OUT FOR DELIVERY</span>
              </span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">UPI VERIFIED</span>
            </div>
            <p class="text-xs text-on-surface-variant mt-1">Placed on Oct 28, 2026 at 10:10 AM • Estimated Delivery Today before 6:00 PM</p>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="window.openInvoiceModal('ORD-2026-8812')" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-surface-container hover:bg-surface-container-high border border-outline-variant text-on-surface flex items-center gap-1.5 cursor-pointer transition-all">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">receipt_long</span>
              <span>GST Tax Invoice</span>
            </button>
            <button onclick="window.switchCustomerView('warranty')" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 flex items-center gap-1.5 cursor-pointer transition-all">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">workspace_premium</span>
              <span>GI Warranty</span>
            </button>
            <button onclick="window.switchCustomerView('tickets')" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 flex items-center gap-1.5 cursor-pointer transition-all">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">contact_support</span>
              <span>Get Support</span>
            </button>
          </div>
        </div>

        <!-- Product Summary Item -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container p-4 rounded-xl border border-outline-variant/40">
          <div class="flex items-center gap-3.5">
            <div class="w-16 h-16 rounded-lg overflow-hidden bg-surface-container-high border border-outline-variant/60 shrink-0">
              <img src="https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=300&q=80" alt="Royal Peacock Brass Diya" class="w-full h-full object-cover">
            </div>
            <div>
              <div class="flex items-center gap-2">
                <span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">GI CERTIFIED</span>
                <span class="text-[10px] font-mono text-on-surface-variant">SKU: ART-DIA-PEA-01</span>
              </div>
              <h4 class="text-sm font-bold text-on-surface mt-0.5">Royal Peacock Brass Diya (12 Inch Handcrafted Aarti Vilakku)</h4>
              <p class="text-xs text-on-surface-variant">Qty: 1 • Master Artisan Narendra Kumar • Jaipur Heritage Workshop</p>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="text-sm font-mono font-bold text-on-surface">₹2,499</div>
            <div class="text-[10px] text-emerald-400 font-mono font-medium">Free Express Air Cargo</div>
          </div>
        </div>

        <!-- Justified Description -->
        <p class="text-xs text-on-surface-variant text-justify-pro leading-relaxed">
          Crafted from pure virgin bell metal brass using traditional lost-wax lost-core sand casting in Jaipur, Rajasthan. Sealed with an inert transparent nano-ceramic anti-tarnish coating. Every piece carries an authentic micro-engraved Govt GI Tag QR code verifiable on the National Intellectual Property Portal. White-glove transit protected by 100% loss/damage insurance.
        </p>

        <!-- Live BlueDart Stepper -->
        <div class="p-4 rounded-xl bg-surface-container/60 border border-outline-variant/40 space-y-3">
          <div class="flex items-center justify-between text-xs font-mono">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary text-base notranslate" translate="no">flight_takeoff</span>
              <span class="font-bold text-on-surface">BlueDart Sovereign Air Cargo</span>
              <span class="text-primary">AWB: #BLUEDART-882194</span>
            </div>
            <span class="text-on-surface-variant">Status: In Local Transit Hub</span>
          </div>

          <div class="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
            <div class="flex flex-col gap-1 border-l-2 border-primary pl-2.5">
              <span class="text-[10px] text-primary font-bold">1. ORDER CONFIRMED</span>
              <span class="text-xs text-on-surface font-semibold">Jaipur Karigar Guild</span>
              <span class="text-[10px] text-on-surface-variant">Oct 28 • 10:10 AM</span>
            </div>
            <div class="flex flex-col gap-1 border-l-2 border-primary pl-2.5">
              <span class="text-[10px] text-primary font-bold">2. GI QUALITY PASS</span>
              <span class="text-xs text-on-surface font-semibold">Hallmarked &amp; Waxed</span>
              <span class="text-[10px] text-on-surface-variant">Oct 28 • 04:30 PM</span>
            </div>
            <div class="flex flex-col gap-1 border-l-2 border-primary pl-2.5">
              <span class="text-[10px] text-primary font-bold">3. AIR CARGO DISPATCH</span>
              <span class="text-xs text-on-surface font-semibold">Jaipur Intl Airport (JAI)</span>
              <span class="text-[10px] text-on-surface-variant">Oct 29 • 09:15 AM</span>
            </div>
            <div class="flex flex-col gap-1 border-l-2 border-amber-400 pl-2.5">
              <span class="text-[10px] text-amber-400 font-bold">4. OUT FOR DELIVERY</span>
              <span class="text-xs text-on-surface font-semibold">Mumbai Courier Agent</span>
              <span class="text-[10px] text-on-surface-variant">Today • 08:30 AM</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Order 2: Delivered -->
      <div class="rounded-2xl bg-surface-container-low border border-outline-variant/80 p-5 shadow-lg space-y-4">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-outline-variant/40">
          <div>
            <div class="flex items-center gap-2">
              <span class="text-sm font-mono font-bold text-on-surface">#ORD-2026-7734</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">DELIVERED</span>
            </div>
            <p class="text-xs text-on-surface-variant mt-1">Delivered on Apr 18, 2026 at 02:45 PM • Handed over to Recipient</p>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="window.openInvoiceModal('ORD-2026-7734')" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-surface-container hover:bg-surface-container-high border border-outline-variant text-on-surface flex items-center gap-1.5 cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">receipt_long</span>
              <span>GST Invoice</span>
            </button>
            <button onclick="window.openReviewModal('prod_vase_02', 'Handcrafted Blue Pottery Ceramic Vase')" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 flex items-center gap-1.5 cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">rate_review</span>
              <span>Review Craft</span>
            </button>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container p-4 rounded-xl border border-outline-variant/40">
          <div class="flex items-center gap-3.5">
            <div class="w-16 h-16 rounded-lg overflow-hidden bg-surface-container-high border border-outline-variant/60 shrink-0">
              <img src="https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=300&q=80" alt="Jaipur Ceramic Vase" class="w-full h-full object-cover">
            </div>
            <div>
              <span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">GI BLUE POTTERY</span>
              <h4 class="text-sm font-bold text-on-surface mt-0.5">Handcrafted Blue Pottery Ceramic Vase (12-inch Indigo)</h4>
              <p class="text-xs text-on-surface-variant">Qty: 1 • Lead-Free Glazed Ceramic • Jaipur Guild Certified</p>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="text-sm font-mono font-bold text-on-surface">₹4,200</div>
            <div class="text-[10px] text-on-surface-variant">Settled via NetBanking</div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- TAB 2: SUPPORT & TICKETS HUB -->
  <!-- ========================================== -->
  <div id="portal-tab-tickets" class="portal-tab-content hidden space-y-6">
    <!-- Stat Cards Strip -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div class="p-4 rounded-xl bg-surface-container border border-outline-variant/50">
        <div class="text-xs text-on-surface-variant">Open Support Inquiries</div>
        <div class="text-2xl font-bold font-mono text-primary mt-1" id="tickets-stat-open">1</div>
        <div class="text-[10px] text-primary mt-0.5">Karigar Guild Assigned</div>
      </div>
      <div class="p-4 rounded-xl bg-surface-container border border-outline-variant/50">
        <div class="text-xs text-on-surface-variant">Resolved Inquiries</div>
        <div class="text-2xl font-bold font-mono text-emerald-400 mt-1" id="tickets-stat-resolved">1</div>
        <div class="text-[10px] text-emerald-400 mt-0.5">100% Satisfaction Rate</div>
      </div>
      <div class="p-4 rounded-xl bg-surface-container border border-outline-variant/50">
        <div class="text-xs text-on-surface-variant">Average SLA Resolution</div>
        <div class="text-2xl font-bold font-mono text-amber-400 mt-1">&lt; 14 Mins</div>
        <div class="text-[10px] text-amber-300 mt-0.5">White-Glove Support</div>
      </div>
      <div class="p-4 rounded-xl bg-surface-container border border-outline-variant/50">
        <div class="text-xs text-on-surface-variant">AI Concierge Fleet</div>
        <div class="text-2xl font-bold font-mono text-indigo-400 mt-1">24x7 Active</div>
        <div class="text-[10px] text-indigo-300 mt-0.5">Autonomous Bharat OS</div>
      </div>
    </div>

    <!-- Actions Bar -->
    <div class="flex items-center justify-between gap-4 p-4 rounded-xl bg-surface-container border border-outline-variant/50">
      <div>
        <h3 class="text-sm font-bold text-on-surface">Store Support Inquiries &amp; Live Karigar Guild Threads</h3>
        <p class="text-xs text-on-surface-variant text-justify-pro">All conversation threads are preserved on the sovereign ledger with verified timestamps.</p>
      </div>
      <button onclick="window.openTicketModal()" class="px-4 py-2 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary-fixed transition-all shadow-md flex items-center gap-1.5 cursor-pointer shrink-0">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">add_circle</span>
        <span>Raise New Ticket</span>
      </button>
    </div>

    <!-- Tickets List Table -->
    <div class="rounded-2xl bg-surface-container-low border border-outline-variant/80 overflow-hidden shadow-lg">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-surface-container border-b border-outline-variant/60 text-on-surface-variant uppercase text-[10px] tracking-wider font-mono">
            <tr>
              <th class="p-4">Ticket Ref</th>
              <th class="p-4">Subject &amp; Category</th>
              <th class="p-4">Priority</th>
              <th class="p-4">Status</th>
              <th class="p-4">Last Activity</th>
              <th class="p-4 text-right">Conversation</th>
            </tr>
          </thead>
          <tbody id="portal-tickets-tbody" class="divide-y divide-outline-variant/30 text-on-surface">
            <!-- Rendered dynamically -->
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- TAB 3: POST-SALE & WARRANTY VAULT -->
  <!-- ========================================== -->
  <div id="portal-tab-warranty" class="portal-tab-content hidden space-y-6">
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="p-5 rounded-xl bg-surface-container border border-outline-variant/50 flex items-center gap-4">
        <div class="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-2xl notranslate" translate="no">verified</span>
        </div>
        <div>
          <div class="text-xs text-on-surface-variant">Active GI Tag Warranties</div>
          <div class="text-2xl font-bold font-mono text-emerald-400" id="warranty-stat-active">2 Items</div>
          <div class="text-[10px] text-emerald-300">Govt Authenticated Provenance</div>
        </div>
      </div>
      <div class="p-5 rounded-xl bg-surface-container border border-outline-variant/50 flex items-center gap-4">
        <div class="w-12 h-12 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-2xl notranslate" translate="no">shield_with_heart</span>
        </div>
        <div>
          <div class="text-xs text-on-surface-variant">White-Glove Restoration</div>
          <div class="text-2xl font-bold font-mono text-amber-400">24 Months</div>
          <div class="text-[10px] text-amber-300">Free Artisan Lacquer &amp; Buffing</div>
        </div>
      </div>
      <div class="p-5 rounded-xl bg-surface-container border border-outline-variant/50 flex items-center gap-4">
        <div class="w-12 h-12 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-2xl notranslate" translate="no">workspace_premium</span>
        </div>
        <div>
          <div class="text-xs text-on-surface-variant">Anti-Tarnish Guarantee</div>
          <div class="text-2xl font-bold font-mono text-indigo-400">100% Guaranteed</div>
          <div class="text-[10px] text-indigo-300">Nano-Ceramic Protective Coat</div>
        </div>
      </div>
    </div>

    <!-- Warranty Cards Grid -->
    <div id="portal-warranties-grid" class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <!-- Dynamically filled with warranty cards -->
    </div>
  </div>

  <!-- ========================================== -->
  <!-- TAB 4: PROFILE SETTINGS & PASSWORD CHANGE -->
  <!-- ========================================== -->
  <div id="portal-tab-profile" class="portal-tab-content hidden space-y-6">
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <!-- Left Column: Personal Information -->
      <div class="lg:col-span-6 rounded-2xl bg-surface-container-low border border-outline-variant/80 p-6 shadow-lg space-y-4">
        <div class="flex items-center gap-3 pb-3 border-b border-outline-variant/40">
          <div class="w-10 h-10 rounded-xl bg-primary/20 text-primary border border-primary/30 flex items-center justify-center">
            <span class="material-symbols-outlined text-xl notranslate" translate="no">badge</span>
          </div>
          <div>
            <h3 class="text-base font-bold text-on-surface">Patron Identification &amp; Preferences</h3>
            <p class="text-xs text-on-surface-variant text-justify-pro">Your identity information across the sovereign artisan merchant network.</p>
          </div>
        </div>

        <form id="profile-details-form" onsubmit="window.saveProfileDetails(event)" class="space-y-4 text-xs">
          <div>
            <label class="block text-on-surface-variant font-semibold mb-1">Full Legal Name</label>
            <input type="text" id="profile-name-input" value="Ananya Deshmukh" class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-medium" required>
          </div>
          <div>
            <label class="block text-on-surface-variant font-semibold mb-1">Email Address (Supabase Auth ID)</label>
            <input type="email" id="profile-email-input" value="ananya.deshmukh@craftindia.in" class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container/50 border border-outline-variant/40 text-on-surface-variant font-mono cursor-not-allowed" readonly>
            <span class="text-[10px] text-emerald-400 mt-1 flex items-center gap-1 font-mono">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">verified</span> Verified Supabase Auth User
            </span>
          </div>
          <div>
            <label class="block text-on-surface-variant font-semibold mb-1">Mobile Phone (OTP &amp; WhatsApp Telemetry)</label>
            <input type="tel" id="profile-phone-input" value="+91 98290 12345" class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-mono" required>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-on-surface-variant font-semibold mb-1">Preferred Language</label>
              <select id="profile-lang-select" class="w-full px-3 py-2.5 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all">
                <option value="en">English (India)</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="raj">राजस्थानी (Rajasthani)</option>
                <option value="mr">मराठी (Marathi)</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </div>
            <div>
              <label class="block text-on-surface-variant font-semibold mb-1">B2B GSTIN (Optional)</label>
              <input type="text" id="profile-gstin-input" value="08AABCB1234F1Z9" class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-mono uppercase">
            </div>
          </div>

          <div class="pt-2">
            <button type="submit" class="w-full py-2.5 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary-fixed transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
              <span>Save Profile Details</span>
            </button>
          </div>
        </form>
      </div>

      <!-- Right Column: Real-Time Password Change & Supabase Sync -->
      <div class="lg:col-span-6 rounded-2xl bg-surface-container-low border border-outline-variant/80 p-6 shadow-lg space-y-4">
        <div class="flex items-center gap-3 pb-3 border-b border-outline-variant/40">
          <div class="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center">
            <span class="material-symbols-outlined text-xl notranslate" translate="no">lock_reset</span>
          </div>
          <div>
            <h3 class="text-base font-bold text-on-surface">Security &amp; Password Management</h3>
            <p class="text-xs text-on-surface-variant text-justify-pro">Real-time cryptographic hash update in Supabase Auth &amp; PostgreSQL.</p>
          </div>
        </div>

        <form id="profile-password-form" onsubmit="window.savePasswordChange(event)" class="space-y-4 text-xs">
          <div>
            <label class="block text-on-surface-variant font-semibold mb-1">Current Password</label>
            <input type="password" id="profile-current-password" placeholder="••••••••••••" class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all">
          </div>
          <div>
            <label class="block text-on-surface-variant font-semibold mb-1">New Password</label>
            <input type="password" id="profile-new-password" oninput="window.evaluatePasswordStrength(this.value)" placeholder="Enter new strong password" class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all" required>
            
            <!-- Live Password Strength Meter -->
            <div class="mt-2 space-y-1">
              <div class="flex items-center justify-between text-[10px]">
                <span class="text-on-surface-variant font-semibold">Password Entropy Strength:</span>
                <span id="password-strength-label" class="font-mono font-bold text-rose-400">Weak</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                <div id="password-strength-bar" class="h-full w-1/4 bg-rose-500 transition-all duration-300"></div>
              </div>
              <p class="text-[10px] text-on-surface-variant">Recommended: 8+ characters with uppercase, numbers &amp; special symbols.</p>
            </div>
          </div>
          <div>
            <label class="block text-on-surface-variant font-semibold mb-1">Confirm New Password</label>
            <input type="password" id="profile-confirm-password" placeholder="Re-type new password" class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all" required>
          </div>

          <div class="p-3 rounded-xl bg-surface-container border border-outline-variant/40 flex items-center gap-2.5">
            <span class="material-symbols-outlined text-primary text-base notranslate" translate="no">sync_saved_locally</span>
            <div class="text-[11px] text-on-surface-variant">
              Connected to <strong class="text-on-surface">Supabase Realtime Auth</strong>. Passwords will update in real time with end-to-end PBKDF2/Argon2 hashing.
            </div>
          </div>

          <div class="pt-2">
            <button type="submit" id="btn-update-password" class="w-full py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-black transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">key</span>
              <span>Update Password in Supabase</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- TAB 5: WALLET & TRANSACTIONS (WITH SVG CHART) -->
  <!-- ========================================== -->
  <div id="portal-tab-wallet" class="portal-tab-content hidden space-y-6">
    <!-- Top Wallet Balance Card & Actions -->
    <div class="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/80 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 glow-amber">
      <div class="flex items-center gap-4">
        <div class="w-16 h-16 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-3xl notranslate" translate="no">account_balance_wallet</span>
        </div>
        <div>
          <div class="flex items-center gap-2">
            <span class="text-xs text-on-surface-variant font-mono font-semibold">SOVEREIGN STORE WALLET</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">GOLD TIER (10% CASHBACK)</span>
          </div>
          <div class="text-3xl font-extrabold font-mono text-on-surface mt-1 flex items-baseline gap-2">
            <span id="wallet-balance-display">₹1,450.00</span>
            <span class="text-xs text-emerald-400 font-sans font-semibold">Available for 1-Click Checkout</span>
          </div>
          <p class="text-xs text-on-surface-variant mt-1 text-justify-pro">
            Lifetime Cashback Earned: <strong class="text-amber-400 font-mono" id="wallet-cashback-display">₹850.00</strong> • Instant auto-redemption applicable on all handcrafted products.
          </p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button onclick="window.openWalletTopupModal()" class="px-5 py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-amber-600 text-black hover:brightness-110 active:scale-95 transition-all shadow-md flex items-center gap-2 cursor-pointer">
          <span class="material-symbols-outlined text-base notranslate" translate="no">add_card</span>
          <span>Instant UPI Top-Up</span>
        </button>
      </div>
    </div>

    <!-- INTERACTIVE SVG SPENDING & CASHBACK METRIC CHART -->
    <div class="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/80 shadow-lg space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-outline-variant/40">
        <div>
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-xl notranslate" translate="no">analytics</span>
            <h3 class="text-base font-bold text-on-surface">Monthly Artisan Spending &amp; Sovereign Cashback Telemetry</h3>
          </div>
          <p class="text-xs text-on-surface-variant text-justify-pro mt-0.5">Interactive graphical breakdown of purchases and 10% sovereign reward accrual.</p>
        </div>
        <div class="flex items-center gap-4 text-xs font-mono">
          <div class="flex items-center gap-1.5">
            <span class="w-3 h-3 rounded bg-emerald-400 inline-block"></span>
            <span class="text-on-surface">Craft Spending (INR)</span>
          </div>
          <div class="flex items-center gap-1.5">
            <span class="w-3 h-3 rounded bg-amber-400 inline-block"></span>
            <span class="text-on-surface">Cashback Earned (INR)</span>
          </div>
        </div>
      </div>

      <!-- SVG Chart Canvas -->
      <div class="w-full overflow-x-auto py-2">
        <svg class="w-full min-w-[640px] h-60" viewBox="0 0 700 240" fill="none" xmlns="http://www.w3.org/2000/svg">
          <!-- Grid Lines -->
          <line x1="60" y1="30" x2="680" y2="30" stroke="#3c4a42" stroke-opacity="0.3" stroke-dasharray="4 4"/>
          <text x="50" y="34" fill="#bbcabf" font-size="10" font-family="JetBrains Mono" text-anchor="end">₹15k</text>

          <line x1="60" y1="80" x2="680" y2="80" stroke="#3c4a42" stroke-opacity="0.3" stroke-dasharray="4 4"/>
          <text x="50" y="84" fill="#bbcabf" font-size="10" font-family="JetBrains Mono" text-anchor="end">₹10k</text>

          <line x1="60" y1="130" x2="680" y2="130" stroke="#3c4a42" stroke-opacity="0.3" stroke-dasharray="4 4"/>
          <text x="50" y="134" fill="#bbcabf" font-size="10" font-family="JetBrains Mono" text-anchor="end">₹5k</text>

          <line x1="60" y1="180" x2="680" y2="180" stroke="#3c4a42" stroke-opacity="0.6"/>
          <text x="50" y="184" fill="#bbcabf" font-size="10" font-family="JetBrains Mono" text-anchor="end">₹0</text>

          <!-- Defs for Gradients -->
          <defs>
            <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#10b981" stop-opacity="0.9"/>
              <stop offset="100%" stop-color="#047857" stop-opacity="0.6"/>
            </linearGradient>
            <linearGradient id="cashGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.9"/>
              <stop offset="100%" stop-color="#b45309" stop-opacity="0.6"/>
            </linearGradient>
          </defs>

          <!-- Bars Group: May (4500, 450) -->
          <rect x="90" y="135" width="28" height="45" rx="4" fill="url(#spendGrad)" class="hover:opacity-80 transition-opacity"><title>May Spend: ₹4,500</title></rect>
          <rect x="122" y="166" width="16" height="14" rx="3" fill="url(#cashGrad)"><title>May Cashback: ₹450</title></rect>
          <text x="118" y="202" fill="#bbcabf" font-size="11" font-family="Geist" text-anchor="middle">May 26</text>

          <!-- Bars Group: Jun (3200, 320) -->
          <rect x="190" y="148" width="28" height="32" rx="4" fill="url(#spendGrad)" class="hover:opacity-80 transition-opacity"><title>Jun Spend: ₹3,200</title></rect>
          <rect x="222" y="170" width="16" height="10" rx="3" fill="url(#cashGrad)"><title>Jun Cashback: ₹320</title></rect>
          <text x="218" y="202" fill="#bbcabf" font-size="11" font-family="Geist" text-anchor="middle">Jun 26</text>

          <!-- Bars Group: Jul (6800, 680) -->
          <rect x="290" y="112" width="28" height="68" rx="4" fill="url(#spendGrad)" class="hover:opacity-80 transition-opacity"><title>Jul Spend: ₹6,800</title></rect>
          <rect x="322" y="160" width="16" height="20" rx="3" fill="url(#cashGrad)"><title>Jul Cashback: ₹680</title></rect>
          <text x="318" y="202" fill="#bbcabf" font-size="11" font-family="Geist" text-anchor="middle">Jul 26</text>

          <!-- Bars Group: Aug (5100, 510) -->
          <rect x="390" y="129" width="28" height="51" rx="4" fill="url(#spendGrad)" class="hover:opacity-80 transition-opacity"><title>Aug Spend: ₹5,100</title></rect>
          <rect x="422" y="164" width="16" height="16" rx="3" fill="url(#cashGrad)"><title>Aug Cashback: ₹510</title></rect>
          <text x="418" y="202" fill="#bbcabf" font-size="11" font-family="Geist" text-anchor="middle">Aug 26</text>

          <!-- Bars Group: Sep (8900, 890) -->
          <rect x="490" y="91" width="28" height="89" rx="4" fill="url(#spendGrad)" class="hover:opacity-80 transition-opacity"><title>Sep Spend: ₹8,900</title></rect>
          <rect x="522" y="153" width="16" height="27" rx="3" fill="url(#cashGrad)"><title>Sep Cashback: ₹890</title></rect>
          <text x="518" y="202" fill="#bbcabf" font-size="11" font-family="Geist" text-anchor="middle">Sep 26</text>

          <!-- Bars Group: Oct Festive Peak (12400, 1240) -->
          <rect x="590" y="56" width="28" height="124" rx="4" fill="url(#spendGrad)" class="hover:opacity-80 transition-opacity"><title>Oct Festive Spend: ₹12,400</title></rect>
          <rect x="622" y="142" width="16" height="38" rx="3" fill="url(#cashGrad)"><title>Oct Cashback: ₹1,240</title></rect>
          <text x="618" y="202" fill="#10b981" font-weight="bold" font-size="11" font-family="Geist" text-anchor="middle">Oct 26 ✨</text>
        </svg>
      </div>
    </div>

    <!-- Transaction Ledger Table -->
    <div class="rounded-2xl bg-surface-container-low border border-outline-variant/80 overflow-hidden shadow-lg space-y-2">
      <div class="p-4 bg-surface-container border-b border-outline-variant/40 flex items-center justify-between">
        <h4 class="text-sm font-bold text-on-surface">Immutable Sovereign Transaction Ledger</h4>
        <span class="text-xs font-mono text-on-surface-variant">Showing latest 4 settlements</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-surface-container/60 border-b border-outline-variant/40 text-on-surface-variant uppercase text-[10px] tracking-wider font-mono">
            <tr>
              <th class="p-4">Timestamp</th>
              <th class="p-4">Transaction Description</th>
              <th class="p-4">Reference UTR / Order</th>
              <th class="p-4 text-right">Amount</th>
              <th class="p-4 text-center">Status</th>
            </tr>
          </thead>
          <tbody id="portal-transactions-tbody" class="divide-y divide-outline-variant/30 text-on-surface">
            <!-- Dynamic transactions -->
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- TAB 6: FEEDBACK & STORE REVIEWS HUB -->
  <!-- ========================================== -->
  <div id="portal-tab-feedback" class="portal-tab-content hidden space-y-6">
    <!-- Store Feedback Metric Breakdown Card -->
    <div class="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/80 shadow-xl space-y-5">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-4 border-b border-outline-variant/40">
        <div class="flex items-center gap-4">
          <div class="w-20 h-20 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex flex-col items-center justify-center shrink-0">
            <span class="text-3xl font-extrabold font-mono" id="feedback-overall-score">4.94</span>
            <div class="flex text-amber-400 text-xs mt-0.5">★★★★★</div>
          </div>
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-base font-bold text-on-surface">Sovereign Buyer Satisfaction &amp; GI Integrity</h3>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">BAYESIAN VERIFIED</span>
            </div>
            <p class="text-xs text-on-surface-variant text-justify-pro mt-1">
              Based on <strong class="text-on-surface font-mono" id="feedback-total-reviews">428</strong> authenticated Indian consumer reviews. No sponsored, astroturfed, or unverified ratings are permitted on the SellerHub Bharat network.
            </p>
          </div>
        </div>
        <button onclick="window.openReviewModal()" class="px-4 py-2.5 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary-fixed transition-all shadow-md flex items-center gap-2 cursor-pointer shrink-0">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">rate_review</span>
          <span>Write a Review</span>
        </button>
      </div>

      <!-- 4-Dimension Bayesian Metrics Grid -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="p-3.5 rounded-xl bg-surface-container border border-outline-variant/40">
          <div class="flex items-center justify-between text-xs">
            <span class="text-on-surface-variant">Product Quality</span>
            <span class="font-mono font-bold text-primary" id="feedback-metric-quality">4.96 ★</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden mt-2">
            <div class="h-full bg-primary" style="width: 99.2%"></div>
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-surface-container border border-outline-variant/40">
          <div class="flex items-center justify-between text-xs">
            <span class="text-on-surface-variant">Delivery Velocity</span>
            <span class="font-mono font-bold text-amber-400" id="feedback-metric-delivery">4.92 ★</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden mt-2">
            <div class="h-full bg-amber-400" style="width: 98.4%"></div>
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-surface-container border border-outline-variant/40">
          <div class="flex items-center justify-between text-xs">
            <span class="text-on-surface-variant">Value for Money</span>
            <span class="font-mono font-bold text-emerald-400" id="feedback-metric-value">4.94 ★</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden mt-2">
            <div class="h-full bg-emerald-400" style="width: 98.8%"></div>
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-surface-container border border-outline-variant/40">
          <div class="flex items-center justify-between text-xs">
            <span class="text-on-surface-variant">Karigar Support</span>
            <span class="font-mono font-bold text-indigo-400" id="feedback-metric-support">4.98 ★</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden mt-2">
            <div class="h-full bg-indigo-400" style="width: 99.6%"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Verified Reviews Feed -->
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <h4 class="text-sm font-bold text-on-surface">Verified Patron Testimonials</h4>
        <span class="text-xs text-on-surface-variant font-mono">100% Verified Purchases</span>
      </div>
      <div id="portal-reviews-feed" class="space-y-4">
        <!-- Rendered dynamically -->
      </div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- TAB 7: ADDRESS BOOK (WITH SAVE, EDIT, AND DELETE) -->
  <!-- ========================================== -->
  <div id="portal-tab-addresses" class="portal-tab-content hidden space-y-6">
    <!-- Header with Action -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-surface-container-low border border-outline-variant/80 shadow-lg glow-emerald">
      <div>
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-primary text-xl notranslate" translate="no">home_pin</span>
          <h3 class="text-base font-bold text-on-surface">Delivery Addresses &amp; Tax Invoicing Registry</h3>
        </div>
        <p class="text-xs text-on-surface-variant text-justify-pro mt-1">
          Manage residential and corporate dispatch locations. Built-in instant pincode intelligence auto-resolves Indian city, state, and BlueDart air cargo hub routing.
        </p>
      </div>
      <button onclick="window.openAddressModal(null)" class="px-4 py-2.5 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary-fixed transition-all shadow-md flex items-center gap-2 cursor-pointer shrink-0">
        <span class="material-symbols-outlined text-sm notranslate" translate="no">add_location_alt</span>
        <span>Add New Address</span>
      </button>
    </div>

    <!-- Saved Addresses Cards Grid -->
    <div id="portal-addresses-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <!-- Address cards rendered dynamically with Save, Edit, and Delete options -->
    </div>
  </div>

</div>
`;

// Insert after </section> at the end of the catalog view
const targetMarker = '</section>\n</main>';
if (html.includes(targetMarker)) {
  html = html.replace(targetMarker, '</section>\n' + portalHTML + '\n</main>');
  console.log('Successfully inserted #store-customer-portal-view into storefront_home.html');
} else {
  // Try CRLF
  const targetCRLF = '</section>\r\n</main>';
  if (html.includes(targetCRLF)) {
    html = html.replace(targetCRLF, '</section>\r\n' + portalHTML + '\r\n</main>');
    console.log('Successfully inserted #store-customer-portal-view (CRLF) into storefront_home.html');
  } else {
    console.error('Could not find </section> before </main>');
    process.exit(1);
  }
}

fs.writeFileSync(filePath, html, 'utf8');
console.log('Saved storefront_home.html with customer portal layout!');

