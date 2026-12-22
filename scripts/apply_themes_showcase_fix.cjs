const fs = require('fs');

let content = fs.readFileSync('stitch-designs/themes_showcase.html', 'utf8');

// 1. Update Center Navigation in Header
const oldNavRegex = /<nav class="hidden lg:flex items-center gap-0\.5 xl:gap-1 bg-black\/\[0\.03\][\s\S]*?<\/nav>/;

const newNav = `<nav class="hidden lg:flex items-center gap-1 xl:gap-2 bg-black/[0.03] dark:bg-white/[0.04] p-1.5 rounded-xl border border-black/[0.06] dark:border-white/[0.06] flex-nowrap shrink min-w-0">
          <a href="/" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Home Overview">
            <span>Home Overview</span>
          </a>
          <a href="/features" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Exclusive Features Matrix">
            <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">verified</span>
            <span>Exclusive Features</span>
          </a>
          <a href="/themes" class="px-2 xl:px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 rounded-lg shadow-sm flex items-center gap-1.5 whitespace-nowrap" title="Themes Gallery (20 Free Production Themes)">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">palette</span>
            <span>Themes Gallery</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-white/20 text-white notranslate" translate="no">20 Free</span>
          </a>
          <a href="/registered-stores" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="12 Live Registered Merchant Stores">
            <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">storefront</span>
            <span>Registered Stores</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 notranslate" translate="no">12 Active</span>
          </a>
          <a href="/#calculator" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Zero-Commission Fee Calculator">
            <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">calculate</span>
            <span>Fee Calculator</span>
          </a>
          <a href="/#pricing" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Transparent Pricing Plans">
            <span class="material-symbols-outlined text-sm text-purple-400 notranslate" translate="no">payments</span>
            <span>Pricing Plans</span>
          </a>
          <a href="/#faq" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Frequently Asked Questions & Guides">
            <span class="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no">help</span>
            <span>FAQ &amp; Guides</span>
          </a>
        </nav>`;

if (oldNavRegex.test(content)) {
  content = content.replace(oldNavRegex, newNav);
} else {
  console.log('WARNING: themes oldNavRegex did not match directly');
}

// 2. Update Mobile Drawer
const oldMobileRegex = /<div id="mobile-nav-drawer"[\s\S]*?<\/div>[\s]*<\/div>[\s]*<\/header>/;
const newMobile = `<div id="mobile-nav-drawer" class="hidden lg:hidden mt-2 p-4 rounded-2xl bg-white dark:bg-[#0e121e] border border-black/10 dark:border-white/10 space-y-2 shadow-2xl">
        <a href="/" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg">Home Overview</a>
        <a href="/features" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">verified</span>
          <span>Exclusive Features</span>
        </a>
        <a href="/themes" class="block px-3 py-2 text-xs font-bold text-white bg-indigo-600 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">palette</span>
          <span>Themes Gallery (20 Free)</span>
        </a>
        <a href="/registered-stores" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-emerald-400 notranslate" translate="no">storefront</span>
          <span>Registered Stores (12 Active)</span>
        </a>
        <a href="/#calculator" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg">Fee Calculator</a>
        <a href="/#pricing" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg">Pricing Plans</a>
        <a href="/#faq" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg">FAQ &amp; Guides</a>
      </div>
    </div>
  </header>`;

if (oldMobileRegex.test(content)) {
  content = content.replace(oldMobileRegex, newMobile);
}

// 3. Update Footer (Remove Operations & Admin, replace with Trust & Governance)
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
            <li><a href="/#faq" class="theme-body hover:text-indigo-600 dark:hover:text-white transition-colors">FAQ &amp; Guides</a></li>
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

fs.writeFileSync('stitch-designs/themes_showcase.html', content, 'utf8');
console.log('Successfully updated stitch-designs/themes_showcase.html!');

