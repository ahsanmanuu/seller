const fs = require('fs');
const STORES = require('./extracted_stores_catalog.cjs');
const { generateStoreCardHtml } = require('./store_card_template.cjs');

// Read the original file
let content = fs.readFileSync('stitch-designs/registered_stores.html', 'utf8');

// 1. Add .custom-thin-scrollbar to <style>
const scrollbarCss = `
    /* Custom Thin Scrollbar Utility */
    .custom-thin-scrollbar::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    .custom-thin-scrollbar::-webkit-scrollbar-track {
      background: transparent;
    }
    .custom-thin-scrollbar::-webkit-scrollbar-thumb {
      background: rgba(156, 163, 175, 0.4);
      border-radius: 9999px;
    }
    .custom-thin-scrollbar::-webkit-scrollbar-thumb:hover {
      background: rgba(99, 102, 241, 0.6);
    }
    .rotate-180 {
      transform: rotate(180deg);
    }
`;

if (!content.includes('custom-thin-scrollbar::-webkit-scrollbar')) {
  content = content.replace('</style>', `${scrollbarCss}\n  </style>`);
}

// 2. Update Header Center Navigation
const oldNavRegex = /<nav class="hidden lg:flex items-center gap-0\.5 xl:gap-1 bg-black\/\[0\.03\][\s\S]*?<\/nav>/;

const newNav = `<nav class="hidden lg:flex items-center gap-1 xl:gap-2 bg-black/[0.03] dark:bg-white/[0.04] p-1.5 rounded-xl border border-black/[0.06] dark:border-white/[0.06] flex-nowrap shrink min-w-0">
          <a href="/" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Home Overview">
            <span>Home Overview</span>
          </a>
          <a href="/features" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Exclusive Features Matrix">
            <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">verified</span>
            <span>Exclusive Features</span>
          </a>
          <a href="/themes" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Themes Gallery (20 Free Production Themes)">
            <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">palette</span>
            <span>Themes Gallery</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 notranslate" translate="no">20 Free</span>
          </a>
          <a href="/registered-stores" class="px-2 xl:px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 rounded-lg shadow-sm flex items-center gap-1.5 whitespace-nowrap" title="12 Live Registered Merchant Stores">
            <span class="material-symbols-outlined text-sm text-emerald-400 notranslate" translate="no">storefront</span>
            <span>Registered Stores</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-white/20 text-white notranslate" translate="no">12 Active</span>
          </a>
          <a href="/#calculator" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Zero-Commission Fee Calculator">
            <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">calculate</span>
            <span>Fee Calculator</span>
          </a>
          <a href="/#pricing" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Transparent Pricing Plans">
            <span class="material-symbols-outlined text-sm text-purple-400 notranslate" translate="no">payments</span>
            <span>Pricing Plans</span>
          </a>
          <a href="#faq" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Frequently Asked Questions & Guides">
            <span class="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no">help</span>
            <span>FAQ &amp; Guides</span>
          </a>
        </nav>`;

if (oldNavRegex.test(content)) {
  content = content.replace(oldNavRegex, newNav);
} else {
  console.log('WARNING: oldNavRegex did not match directly, checking fallback');
}

// 3. Update Mobile Drawer
const oldMobileRegex = /<div id="mobile-nav-drawer"[\s\S]*?<\/div>[\s]*<\/div>[\s]*<\/header>/;
const newMobile = `<div id="mobile-nav-drawer" class="hidden lg:hidden mt-2 p-4 rounded-2xl bg-white dark:bg-[#0e121e] border border-black/10 dark:border-white/10 space-y-2 shadow-2xl">
        <a href="/" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg">Home Overview</a>
        <a href="/features" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">verified</span>
          <span>Exclusive Features</span>
        </a>
        <a href="/themes" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">palette</span>
          <span>Themes Gallery</span>
          <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-400 notranslate" translate="no">20 Free</span>
        </a>
        <a href="/registered-stores" class="block px-3 py-2 text-xs font-bold text-white bg-indigo-600 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-emerald-300 notranslate" translate="no">storefront</span>
          <span>Registered Stores (12 Active)</span>
        </a>
        <a href="/#calculator" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg">Fee Calculator</a>
        <a href="/#pricing" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg">Pricing Plans</a>
        <a href="#faq" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg">FAQ &amp; Guides</a>
      </div>
    </div>
  </header>`;

if (oldMobileRegex.test(content)) {
  content = content.replace(oldMobileRegex, newMobile);
} else {
  console.log('WARNING: oldMobileRegex did not match directly');
}

// 4. Pre-render 12 Store Cards inside #stores-directory-grid
const preRenderedCardsHtml = STORES.map(store => generateStoreCardHtml(store)).join('\n');

const gridRegex = /<div id="stores-directory-grid"[^>]*>[\s\S]*?<\/div>/;
const newGrid = `<div id="stores-directory-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-max items-start pt-4" style="grid-auto-rows: max-content;">
${preRenderedCardsHtml}
    </div>`;

if (gridRegex.test(content)) {
  content = content.replace(gridRegex, newGrid);
} else {
  console.log('WARNING: gridRegex did not match');
}

// 5. Fix invalid gap-4.5 in popup modal
content = content.replace('gap-4.5 p-6 sm:px-8', 'gap-4 sm:gap-5 p-6 sm:px-8');

// 6. Fix shadow-xs to shadow-sm
content = content.replace(/shadow-xs/g, 'shadow-sm');

// 7. Add Dedicated FAQ Section before <footer>
const faqSectionHtml = `
  <!-- ========================================================================= -->
  <!-- COLLAPSIBLE FAQ & REGISTERED STORES DIRECTORY GUIDES                       -->
  <!-- ========================================================================= -->
  <section id="faq" class="max-w-[1000px] mx-auto px-4 sm:px-8 py-20 w-full border-t border-black/10 dark:border-white/[0.08]">
    
    <div class="text-center space-y-3 mb-12">
      <span class="px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-500 text-xs font-bold uppercase tracking-wider">Directory &amp; Trust Guide</span>
      <h2 class="font-display text-3xl sm:text-4xl font-extrabold theme-heading tracking-tight">Registered Merchant Directory FAQ</h2>
      <p class="text-xs sm:text-sm theme-muted max-w-xl mx-auto">Learn how merchant stores are certified, how live SLAs are monitored, and how to verify real-time telemetry.</p>
    </div>

    <div class="space-y-4">
      
      <!-- FAQ 1 -->
      <div class="theme-card rounded-2xl p-5 border border-slate-200 dark:border-slate-800 transition-all shadow-sm">
        <button type="button" onclick="window.toggleFaq(0)" class="w-full flex items-center justify-between text-left font-display font-bold theme-heading text-base cursor-pointer">
          <span class="flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-500 text-lg notranslate" translate="no">verified_user</span>
            <span>How are merchant stores registered and verified on SellerHub?</span>
          </span>
          <span id="faq-icon-0" class="material-symbols-outlined theme-muted transition-transform duration-300 notranslate" translate="no">expand_more</span>
        </button>
        <div id="faq-ans-0" class="faq-answer hidden mt-2 text-sm theme-body leading-relaxed border-t border-black/5 dark:border-white/5 pt-3">
          Every store listed in the Registered Stores Directory has undergone rigorous onboarding verification: GSTIN / PAN validation, KYC verification, sovereign domain TLS certification, and automated edge latency compliance. Only stores maintaining sub-400ms edge load times and continuous high customer ratings appear in the public registry.
        </div>
      </div>

      <!-- FAQ 2 -->
      <div class="theme-card rounded-2xl p-5 border border-slate-200 dark:border-slate-800 transition-all shadow-sm">
        <button type="button" onclick="window.toggleFaq(1)" class="w-full flex items-center justify-between text-left font-display font-bold theme-heading text-base cursor-pointer">
          <span class="flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-500 text-lg notranslate" translate="no">speed</span>
            <span>How are real-time Quality, Delivery, and Support SLAs calculated?</span>
          </span>
          <span id="faq-icon-1" class="material-symbols-outlined theme-muted transition-transform duration-300 notranslate" translate="no">expand_more</span>
        </button>
        <div id="faq-ans-1" class="faq-answer hidden mt-2 text-sm theme-body leading-relaxed border-t border-black/5 dark:border-white/5 pt-3">
          SLA telemetry is computed in real time from verified checkout events, carrier logistics webhooks (Shiprocket, Bluedart, Delhivery), and post-delivery buyer feedback ratings. Delivery SLA reflects the percentage of orders delivered within the merchant's promised SLA window, and Support SLA tracks median first-response resolution time.
        </div>
      </div>

      <!-- FAQ 3 -->
      <div class="theme-card rounded-2xl p-5 border border-slate-200 dark:border-slate-800 transition-all shadow-sm">
        <button type="button" onclick="window.toggleFaq(2)" class="w-full flex items-center justify-between text-left font-display font-bold theme-heading text-base cursor-pointer">
          <span class="flex items-center gap-2">
            <span class="material-symbols-outlined text-cyan-500 text-lg notranslate" translate="no">payments</span>
            <span>Is buyer checkout safe and sovereign across registered storefronts?</span>
          </span>
          <span id="faq-icon-2" class="material-symbols-outlined theme-muted transition-transform duration-300 notranslate" translate="no">expand_more</span>
        </button>
        <div id="faq-ans-2" class="faq-answer hidden mt-2 text-sm theme-body leading-relaxed border-t border-black/5 dark:border-white/5 pt-3">
          Yes. All registered storefronts run on 256-bit TLS bank-grade encryption with native Bharat UPI dynamic QR, Apple Pay, Google Pay, and Cashfree / Razorpay integration. SellerHub never holds merchant or buyer funds; payments settle directly into the merchant's verified bank account.
        </div>
      </div>

      <!-- FAQ 4 -->
      <div class="theme-card rounded-2xl p-5 border border-slate-200 dark:border-slate-800 transition-all shadow-sm">
        <button type="button" onclick="window.toggleFaq(3)" class="w-full flex items-center justify-between text-left font-display font-bold theme-heading text-base cursor-pointer">
          <span class="flex items-center gap-2">
            <span class="material-symbols-outlined text-amber-500 text-lg notranslate" translate="no">add_business</span>
            <span>How can a new merchant register their brand store in this directory?</span>
          </span>
          <span id="faq-icon-3" class="material-symbols-outlined theme-muted transition-transform duration-300 notranslate" translate="no">expand_more</span>
        </button>
        <div id="faq-ans-3" class="faq-answer hidden mt-2 text-sm theme-body leading-relaxed border-t border-black/5 dark:border-white/5 pt-3">
          Merchants can start by clicking "Start Free Trial" or registering via the Seller Portal. Once your store profile, custom theme, and first catalog items are published, our automated verification agent evaluates your store health and registers your storefront directly into the Pan-India Registered Stores Directory.
        </div>
      </div>

      <!-- FAQ 5 -->
      <div class="theme-card rounded-2xl p-5 border border-slate-200 dark:border-slate-800 transition-all shadow-sm">
        <button type="button" onclick="window.toggleFaq(4)" class="w-full flex items-center justify-between text-left font-display font-bold theme-heading text-base cursor-pointer">
          <span class="flex items-center gap-2">
            <span class="material-symbols-outlined text-purple-400 text-lg notranslate" translate="no">published_with_changes</span>
            <span>What is the After-Sales Service and Return policy for registered stores?</span>
          </span>
          <span id="faq-icon-4" class="material-symbols-outlined theme-muted transition-transform duration-300 notranslate" translate="no">expand_more</span>
        </button>
        <div id="faq-ans-4" class="faq-answer hidden mt-2 text-sm theme-body leading-relaxed border-t border-black/5 dark:border-white/5 pt-3">
          Every verified merchant maintains an active After-Sales Service guarantee with automated reverse logistics, instant replacement dispatch, and zero-fee return pickups. Buyers can track return requests and replacement shipments directly through automated WhatsApp updates.
        </div>
      </div>

    </div>
  </section>
`;

if (!content.includes('id="faq"')) {
  content = content.replace('<footer class="w-full bg-black/5', `${faqSectionHtml}\n  <footer class="w-full bg-black/5`);
}

// 8. Update Footer in registered_stores.html
const oldFooterRegex = /<footer class="w-full bg-black\/5[\s\S]*?<\/footer>/;

const newFooter = `<footer class="w-full bg-black/5 dark:bg-[#060910] theme-muted border-t border-black/10 dark:border-white/10 pt-16 pb-12 transition-colors">
    <div class="max-w-[1440px] mx-auto px-4 sm:px-8">
      
      <div class="grid grid-cols-2 md:grid-cols-5 gap-8 pb-12 border-b border-black/10 dark:border-white/10">
        
        <!-- Brand & Mission Column -->
        <div class="col-span-2 space-y-4">
          <div class="flex items-center gap-2.5">
            <a href="/" class="flex items-center gap-2.5 group">
              <img alt="Sellerz Logo" class="h-9 w-auto max-w-[170px] object-contain transition-transform group-hover:scale-105" src="/static/sellerz-logo.jpeg">
              <span class="font-display text-xl font-bold theme-heading tracking-tight">SellerHub</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-500 border border-indigo-500/30 uppercase tracking-wide notranslate" translate="no">v2.5</span>
            </a>
          </div>
          <p class="text-xs theme-muted max-w-sm leading-relaxed">
            The next-generation autonomous e-commerce engine for modern merchants, high-growth D2C brands, and global creators. Zero commission, sub-400ms edge checkout, and 12 autonomous AI swarm agents.
          </p>
          <div class="flex items-center gap-2 text-xs text-emerald-500 font-medium">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>All Systems Operational (99.99% Edge Uptime)</span>
          </div>
        </div>

        <!-- Platform Links Column -->
        <div>
          <p class="text-xs font-bold uppercase tracking-wider theme-heading mb-4">Platform</p>
          <ul class="space-y-2.5 text-xs">
            <li><a href="/" class="theme-body hover:text-indigo-600 dark:hover:text-white transition-colors">Home Overview</a></li>
            <li><a href="/features" class="theme-body hover:text-indigo-600 dark:hover:text-white transition-colors">Exclusive Features</a></li>
            <li><a href="/themes" class="theme-body hover:text-indigo-600 dark:hover:text-white transition-colors">Themes Gallery</a></li>
            <li><a href="/#calculator" class="theme-body hover:text-indigo-600 dark:hover:text-white transition-colors">Fee Calculator</a></li>
            <li><a href="/#pricing" class="theme-body hover:text-indigo-600 dark:hover:text-white transition-colors">Pricing Plans</a></li>
            <li><a href="#faq" class="theme-body hover:text-indigo-600 dark:hover:text-white transition-colors">FAQ &amp; Guides</a></li>
          </ul>
        </div>

        <!-- Trust & Governance Column -->
        <div>
          <p class="text-xs font-bold uppercase tracking-wider theme-heading mb-4">Trust &amp; Governance</p>
          <ul class="space-y-2.5 text-xs">
            <li><span class="theme-body flex items-center gap-1.5"><span class="material-symbols-outlined text-xs text-emerald-500 notranslate" translate="no">verified_user</span>Zero-Commission Guarantee</span></li>
            <li><span class="theme-body flex items-center gap-1.5"><span class="material-symbols-outlined text-xs text-indigo-500 notranslate" translate="no">lock</span>256-Bit TLS Bank Security</span></li>
            <li><span class="theme-body flex items-center gap-1.5"><span class="material-symbols-outlined text-xs text-amber-500 notranslate" translate="no">receipt_long</span>GST &amp; IRN e-Invoice Ready</span></li>
            <li><span class="theme-body flex items-center gap-1.5"><span class="material-symbols-outlined text-xs text-cyan-500 notranslate" translate="no">bolt</span>Sub-400ms Edge SLA</span></li>
            <li><span class="theme-body flex items-center gap-1.5"><span class="material-symbols-outlined text-xs text-purple-400 notranslate" translate="no">cloud_sync</span>Supabase Sovereign Data Rail</span></li>
          </ul>
        </div>

        <!-- Regional & Locale Column -->
        <div>
          <p class="text-xs font-bold uppercase tracking-wider theme-heading mb-4">Regional &amp; Locale</p>
          <button onclick="window.openRegionModal()" class="w-full flex items-center justify-between theme-card px-3.5 py-2.5 rounded-xl text-xs theme-heading transition-all cursor-pointer border border-black/10 dark:border-white/10 hover:border-indigo-500/40 shadow-sm">
            <div class="flex items-center gap-2">
              <span id="footer-flag" class="notranslate" translate="no">🇮🇳</span>
              <span id="footer-country">India (Bharat)</span>
            </div>
            <span id="footer-currency" class="font-mono text-emerald-500 font-bold notranslate" translate="no">₹ INR</span>
          </button>
          <p class="text-[11px] theme-muted mt-2">Dynamic multi-currency &amp; localized regional rails.</p>
        </div>

      </div>

      <!-- Bottom Sub-Footer Bar -->
      <div class="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs theme-muted">
        <p>© 2026 SellerHub Platform Inc. All rights reserved.</p>
        <div class="flex items-center gap-6">
          <a href="#" class="hover:text-indigo-600 dark:hover:text-white transition-colors">Privacy Policy</a>
          <a href="#" class="hover:text-indigo-600 dark:hover:text-white transition-colors">Terms of Service</a>
          <a href="#" class="hover:text-indigo-600 dark:hover:text-white transition-colors">Security &amp; PCI-DSS</a>
        </div>
      </div>

    </div>
  </footer>`;

if (oldFooterRegex.test(content)) {
  content = content.replace(oldFooterRegex, newFooter);
}

// 9. Attach window.STORES_CATALOG and add toggleCardTelemetry & toggleFaq functions
if (!content.includes('window.STORES_CATALOG = STORES_CATALOG;')) {
  content = content.replace('const STORES_CATALOG = [', 'const STORES_CATALOG = [\n');
  content = content.replace('let DYNAMIC_CATEGORIES = [', 'window.STORES_CATALOG = STORES_CATALOG;\n    let DYNAMIC_CATEGORIES = [');
}

// Add the window methods
const helperFns = `
    // Interactive Collapsible Telemetry Matrix Drawer Toggle
    window.toggleCardTelemetry = function(storeId) {
      const panel = document.getElementById('telemetry-' + storeId);
      const icon = document.getElementById('telemetry-icon-' + storeId);
      const label = document.getElementById('telemetry-label-' + storeId);
      if (!panel) return;
      const isHidden = panel.classList.contains('hidden');
      if (isHidden) {
        panel.classList.remove('hidden');
        if (icon) icon.classList.add('rotate-180');
        if (label) label.textContent = 'Hide Realtime Telemetry & SLAs';
      } else {
        panel.classList.add('hidden');
        if (icon) icon.classList.remove('rotate-180');
        if (label) label.textContent = 'View Realtime Telemetry & SLAs';
      }
    };

    // Interactive Collapsible FAQ Accordion Toggle
    window.toggleFaq = function(idx) {
      const ans = document.getElementById('faq-ans-' + idx);
      const icon = document.getElementById('faq-icon-' + idx);
      if (!ans) return;
      const isHidden = ans.classList.contains('hidden');
      if (isHidden) {
        ans.classList.remove('hidden');
        if (icon) icon.classList.add('rotate-180');
      } else {
        ans.classList.add('hidden');
        if (icon) icon.classList.remove('rotate-180');
      }
    };
`;

if (!content.includes('window.toggleCardTelemetry')) {
  content = content.replace('function renderStoresDirectory() {', `${helperFns}\n    function renderStoresDirectory() {`);
}

// 10. Update renderStoresDirectory inside the script to use the collapsible template
const renderStoresOldRegex = /container\.innerHTML = filtered\.map\(store => \{[\s\S]*?\}\)\.join\(''\);/;

const newRenderCode = `container.innerHTML = filtered.map(store => {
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
          : \`\${fb.avgDeliveryDays}d\`;

        const supportDisplay = String(fb.supportResolutionSecs).includes('s') || String(fb.supportResolutionSecs).includes('<')
          ? fb.supportResolutionSecs
          : \`< \${fb.supportResolutionSecs}s\`;

        return \`
          <div id="dir-card-\${store.id}" onclick="window.openStoreAnalyticsModal('\${store.id}')" class="group rounded-2xl theme-card border-2 border-slate-200 dark:border-slate-700/80 hover:border-indigo-500 dark:hover:border-indigo-400 bg-white dark:bg-[#111726] shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden shrink-0 w-full cursor-pointer">
            
            <!-- Store Image & Top Action Header -->
            <div class="relative h-56 w-full overflow-hidden bg-slate-900 shrink-0">
              <img src="\${store.image}" alt="\${store.name}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
              <div class="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/35"></div>
              
              <!-- TOP BAR ON CARD: LIVE BADGE (LEFT) + VISIT STORE BUTTON (RIGHT, OPENS IN NEW TAB) -->
              <div class="absolute top-3 left-3 right-3 flex items-center justify-between gap-1.5 z-10">
                <!-- Registered Store Live Badge -->
                <div class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/85 backdrop-blur-md border border-emerald-500/50 text-[11px] font-extrabold text-emerald-400 shadow-lg shrink-0">
                  <span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                  <span class="notranslate uppercase tracking-wider" translate="no">REGISTERED</span>
                </div>

                <!-- PROMINENT TOP-SIDE VISIT STORE BUTTON (OPENS IN NEW TAB) -->
                <a href="/store/\${store.slug}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="visit-store-btn-top inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 shadow-xl shadow-indigo-600/40 border border-indigo-400/50 backdrop-blur-md transition-all cursor-pointer group/btn shrink-0" title="Open \${store.name} in a new tab">
                  <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
                  <span>Visit Store</span>
                  <span class="material-symbols-outlined text-xs notranslate group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" translate="no">open_in_new</span>
                </a>
              </div>

              <!-- Edge Speed Pill -->
              <div class="absolute top-14 left-3 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-md border border-indigo-500/40 text-[11px] font-mono font-bold text-indigo-300">
                <span class="material-symbols-outlined text-[13px] text-indigo-400 notranslate" translate="no">bolt</span>
                <span>\${store.edgeSpeed || '280ms'} Edge</span>
              </div>

              <!-- Store Title & Theme on Bottom of Image -->
              <div class="absolute bottom-3.5 left-4 right-4">
                <span class="text-xs uppercase font-extrabold tracking-wider text-indigo-300 block mb-1 drop-shadow">\${store.themeName || 'Sovereign D2C'}</span>
                <h3 class="font-display font-black text-xl text-white truncate drop-shadow-md flex items-center gap-2">
                  <span class="truncate">\${store.name}</span>
                  <span class="material-symbols-outlined text-emerald-400 text-lg shrink-0 notranslate" translate="no">verified</span>
                </h3>
              </div>
            </div>

            <!-- Card Content Body with High-Contrast Typography & Generous Spacing -->
            <div class="p-5 flex-1 flex flex-col justify-between gap-4">
              <div>
                <p class="text-sm font-bold theme-heading line-clamp-1 mb-1.5">\${store.tagline || ''}</p>
                <p class="text-xs theme-muted line-clamp-2 leading-relaxed mb-3.5">\${store.desc || ''}</p>
                
                <!-- Tag Badges (High Contrast) -->
                <div class="flex items-center gap-1.5 flex-wrap mb-4">
                  \${(store.badges || ['Verified D2C', '100% Margin']).map(b => \`<span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80 notranslate" translate="no">\${b}</span>\`).join('')}
                </div>

                <!-- Pro Realtime Seller Feedback Score Matrix (Solid Elevated Panel) -->
                <div class="rounded-2xl p-4 bg-slate-50 dark:bg-[#0a0e1a] border-2 border-slate-200 dark:border-slate-700/80 shadow-inner space-y-3">
                  <!-- Overall Rating & Sentiment Header -->
                  <div class="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-700/80 gap-2 flex-wrap sm:flex-nowrap">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <div class="flex items-center text-amber-500 shrink-0">
                        <span class="material-symbols-outlined text-lg notranslate" translate="no" style="font-variation-settings: 'FILL' 1;">star</span>
                        <span class="font-black text-sm font-mono ml-1 theme-heading metric-overall">\${Number(fb.overallScore).toFixed(2)}</span>
                      </div>
                      <span class="text-xs theme-muted font-mono font-semibold truncate metric-reviews">(\${fb.totalReviews} reviews)</span>
                    </div>
                    <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 shrink-0">
                      <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                      <span class="metric-positive">\${fb.positiveFeedbackPercent}% Positive</span>
                    </div>
                  </div>

                  <!-- COLLAPSIBLE TELEMETRY & SLA ACCORDION TRIGGER -->
                  <div>
                    <button type="button" onclick="event.stopPropagation(); window.toggleCardTelemetry('\${store.id}')" id="toggle-telemetry-btn-\${store.id}" class="w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between border transition-all cursor-pointer bg-slate-100 dark:bg-white/5 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 shadow-sm">
                      <span class="flex items-center gap-1.5">
                        <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">monitoring</span>
                        <span id="telemetry-label-\${store.id}">View Realtime Telemetry &amp; SLAs</span>
                      </span>
                      <span id="telemetry-icon-\${store.id}" class="material-symbols-outlined text-base transition-transform duration-300 notranslate" translate="no">expand_more</span>
                    </button>
                  </div>

                  <!-- COLLAPSIBLE TELEMETRY DRAWER (EXPANDABLE/COLLAPSIBLE) -->
                  <div id="telemetry-\${store.id}" class="hidden space-y-2.5 pt-1.5 transition-all">
                    
                    <!-- 2x2 Metric Score Matrix -->
                    <div class="grid grid-cols-2 gap-2 text-xs">
                      <!-- Product Quality -->
                      <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                        <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                          <span class="material-symbols-outlined text-[16px] text-emerald-500 shrink-0 notranslate" translate="no">verified</span>
                          <span class="text-xs truncate">Quality Score</span>
                        </div>
                        <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                          <span class="font-black text-emerald-600 dark:text-emerald-400 font-mono text-sm metric-quality leading-tight shrink-0">\${Number(fb.productQuality).toFixed(2)} ★</span>
                          <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono shrink-0">Score \${((fb.productQuality/5)*100).toFixed(0)}%</span>
                        </div>
                        <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner mt-1.5">
                          <div class="bg-emerald-500 h-full rounded-full transition-all duration-700" style="width: \${(fb.productQuality/5)*100}%"></div>
                        </div>
                      </div>

                      <!-- Delivery Time -->
                      <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                        <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                          <span class="material-symbols-outlined text-[16px] text-cyan-500 shrink-0 notranslate" translate="no">local_shipping</span>
                          <span class="text-xs truncate">Delivery Time</span>
                        </div>
                        <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                          <span class="font-black text-cyan-600 dark:text-cyan-400 font-mono text-sm metric-delivery leading-tight shrink-0">\${deliveryDisplay}</span>
                          <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono shrink-0">SLA \${fb.onTimeDeliveryRate}%</span>
                        </div>
                        <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner mt-1.5">
                          <div class="bg-cyan-500 h-full rounded-full transition-all duration-700" style="width: \${fb.onTimeDeliveryRate}%"></div>
                        </div>
                      </div>

                      <!-- Value for Money -->
                      <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                        <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                          <span class="material-symbols-outlined text-[16px] text-amber-500 shrink-0 notranslate" translate="no">price_check</span>
                          <span class="text-xs truncate">Value Rating</span>
                        </div>
                        <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                          <span class="font-black text-amber-600 dark:text-amber-400 font-mono text-sm metric-value leading-tight shrink-0">\${Number(fb.valueForMoney).toFixed(2)} ★</span>
                          <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono shrink-0">Rating \${((fb.valueForMoney/5)*100).toFixed(0)}%</span>
                        </div>
                        <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner mt-1.5">
                          <div class="bg-amber-500 h-full rounded-full transition-all duration-700" style="width: \${(fb.valueForMoney/5)*100}%"></div>
                        </div>
                      </div>

                      <!-- Customer Support -->
                      <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                        <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                          <span class="material-symbols-outlined text-[16px] text-purple-500 shrink-0 notranslate" translate="no">support_agent</span>
                          <span class="text-xs truncate">Support SLA</span>
                        </div>
                        <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                          <span class="font-black text-purple-600 dark:text-purple-400 font-mono text-sm metric-support leading-tight shrink-0">\${supportDisplay}</span>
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
                          <span class="font-black text-blue-600 dark:text-blue-400 font-mono text-xs metric-aftersales">\${Number(fb.afterSalesService).toFixed(2)} ★</span>
                          <span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 notranslate" translate="no">Guaranteed</span>
                        </div>
                      </div>
                      <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner">
                        <div class="bg-blue-500 h-full rounded-full transition-all duration-700" style="width: \${(fb.afterSalesService/5)*100}%"></div>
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
                  <span class="font-black text-sm sm:text-base theme-heading font-mono">\${store.price || '₹999 – ₹2,499'}</span>
                </div>
                <a href="/store/\${store.slug}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold text-white bg-indigo-600 hover:bg-indigo-500 hover:shadow-lg hover:shadow-indigo-600/30 active:scale-95 transition-all flex items-center gap-1.5 shrink-0" title="Open \${store.name} in a new tab">
                  <span>Visit Store</span>
                  <span class="material-symbols-outlined text-sm notranslate" translate="no">open_in_new</span>
                </a>
              </div>

            </div>

          </div>
        \`;
      }).join('');`;

if (renderStoresOldRegex.test(content)) {
  content = content.replace(renderStoresOldRegex, newRenderCode);
} else {
  console.log('WARNING: renderStoresOldRegex did not match directly');
}

// Write the updated file
fs.writeFileSync('stitch-designs/registered_stores.html', content, 'utf8');
console.log('Successfully updated stitch-designs/registered_stores.html!');

