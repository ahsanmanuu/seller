const fs = require('fs');

let content = fs.readFileSync('stitch-designs/exclusive_features.html', 'utf8');

// 1. Update Center Navigation in Header
const oldNavRegex = /<nav class="hidden lg:flex items-center gap-0\.5 xl:gap-1 bg-black\/\[0\.03\][\s\S]*?<\/nav>/;

const newNav = `<nav class="hidden lg:flex items-center gap-1 xl:gap-2 bg-black/[0.03] dark:bg-white/[0.04] p-1.5 rounded-xl border border-black/[0.06] dark:border-white/[0.06] flex-nowrap shrink min-w-0">
          <a href="/" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Home Overview">
            <span>Home Overview</span>
          </a>
          <a href="/features" class="px-2 xl:px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 rounded-lg shadow-sm flex items-center gap-1.5 whitespace-nowrap" title="Exclusive Features Matrix">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">verified</span>
            <span>Exclusive Features</span>
          </a>
          <a href="/themes" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap" title="Themes Gallery (20 Free Production Themes)">
            <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">palette</span>
            <span>Themes Gallery</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 notranslate" translate="no">20 Free</span>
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
}

// 2. Update Mobile Drawer
const oldMobileRegex = /<div id="mobile-nav-drawer"[\s\S]*?<\/div>[\s]*<\/div>[\s]*<\/header>/;
const newMobile = `<div id="mobile-nav-drawer" class="hidden lg:hidden mt-2 p-4 rounded-2xl bg-white dark:bg-[#0e121e] border border-black/10 dark:border-white/10 space-y-2 shadow-2xl">
        <a href="/" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg">Home Overview</a>
        <a href="/features" class="block px-3 py-2 text-xs font-bold text-white bg-indigo-600 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">verified</span>
          <span>Exclusive Features</span>
        </a>
        <a href="/themes" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">palette</span>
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

fs.writeFileSync('stitch-designs/exclusive_features.html', content, 'utf8');
console.log('Successfully updated stitch-designs/exclusive_features.html!');

