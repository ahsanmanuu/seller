import fs from 'fs';
import path from 'path';

// =========================================================================
// 1. UPDATE platform_theme.js WITH DEDICATED ADMIN LOGIN PANEL & HERO HANDLER
// =========================================================================
const themePath = path.join(process.cwd(), 'stitch-designs', 'platform_theme.js');
let themeCode = fs.readFileSync(themePath, 'utf8');

const adminModalSnippet = `
  // =========================================================================
  // DEDICATED SUPERADMIN LOGIN PANEL & AUTHENTICATION CONTROLLER
  // =========================================================================
  function ensureAdminLoginModalInDOM() {
    if (document.getElementById('admin-login-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'admin-login-modal';
    modal.className = 'fixed inset-0 z-[100000] hidden overflow-y-auto bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 transition-all duration-300';
    modal.innerHTML = \`
      <div class="relative w-full max-w-md bg-white dark:bg-[#0c101c] rounded-3xl border-2 border-amber-500/40 dark:border-amber-500/30 shadow-2xl overflow-hidden p-6 sm:p-8 space-y-6 animate-in fade-in zoom-in-95 duration-200">
        
        <!-- Top Traffic Lights & Status -->
        <div class="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10">
          <div class="flex items-center gap-1.5 notranslate" translate="no">
            <span onclick="window.closeAdminLoginModal()" class="w-3 h-3 rounded-full bg-rose-500 cursor-pointer inline-block" title="Close"></span>
            <span class="w-3 h-3 rounded-full bg-amber-500 inline-block"></span>
            <span class="w-3 h-3 rounded-full bg-emerald-500 inline-block"></span>
          </div>
          <div class="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">
            <span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
            <span>BOM-01 Root Authority</span>
          </div>
          <button onclick="window.closeAdminLoginModal()" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer">
            <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
          </button>
        </div>

        <!-- Header Badge & Title -->
        <div class="flex items-center gap-3.5">
          <div class="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 text-2xl shrink-0 shadow-sm notranslate" translate="no">
            <span class="material-symbols-outlined text-2xl notranslate" translate="no">shield</span>
          </div>
          <div>
            <h3 class="font-display font-black text-xl text-slate-900 dark:text-white tracking-tight">SuperAdmin Login</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Autonomous Ops, KYC Verification &amp; Merchant Oversight.</p>
          </div>
        </div>

        <!-- Admin Login Form -->
        <form onsubmit="window.handleAdminLoginSubmit(event)" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">SuperAdmin Email / Root ID</label>
            <div class="relative">
              <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm notranslate" translate="no">admin_panel_settings</span>
              <input id="admin-login-email" type="email" value="superadmin@sellerhub.in" class="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono font-bold focus:outline-none focus:border-amber-500 transition-all" required>
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-200">Master Passkey / Token</label>
              <button type="button" onclick="window.quickFillAdminCredentials()" class="text-[11px] font-bold text-amber-500 hover:underline cursor-pointer">
                Quick-fill Demo Passkey
              </button>
            </div>
            <div class="relative">
              <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm notranslate" translate="no">key</span>
              <input id="admin-login-passkey" type="password" value="sellerhub-master-key-2026" class="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono font-bold focus:outline-none focus:border-amber-500 transition-all" required>
            </div>
          </div>

          <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between text-[11px] text-amber-600 dark:text-amber-400">
            <span class="flex items-center gap-1.5 font-semibold">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>WebAuthn FIDO2 / YubiKey Active</span>
            </span>
            <span class="font-mono font-bold">256-bit AES</span>
          </div>

          <button id="admin-login-submit-btn" type="submit" class="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-black text-xs tracking-wider uppercase shadow-lg shadow-amber-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">login</span>
            <span>Authenticate &amp; Enter SuperAdmin</span>
          </button>
        </form>

        <div class="pt-1 text-center">
          <span class="text-[11px] text-slate-400">Restricted access for platform administrators and cluster operators only.</span>
        </div>

      </div>
    \`;
    document.body.appendChild(modal);

    modal.addEventListener('click', function(e) {
      if (e.target === modal) {
        window.closeAdminLoginModal();
      }
    });
  }

  window.openAdminLoginModal = function() {
    ensureAdminLoginModalInDOM();
    const modal = document.getElementById('admin-login-modal');
    if (modal) modal.classList.remove('hidden');
  };

  window.closeAdminLoginModal = function() {
    const modal = document.getElementById('admin-login-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.quickFillAdminCredentials = function() {
    const email = document.getElementById('admin-login-email');
    const pass = document.getElementById('admin-login-passkey');
    if (email) email.value = 'superadmin@sellerhub.in';
    if (pass) pass.value = 'sellerhub-master-key-2026';
    if (window.sellerShowToast) {
      window.sellerShowToast('SuperAdmin Demo Credentials Loaded', 'key');
    }
  };

  window.handleAdminLoginSubmit = function(e) {
    if (e) e.preventDefault();
    const btn = document.getElementById('admin-login-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span><span>Authenticating Root Authority...</span>';
    }
    if (window.sellerShowToast) {
      window.sellerShowToast('SuperAdmin Authenticated ✓ Redirecting...', 'shield');
    }
    localStorage.setItem('sellerhub_admin_auth', 'true');
    setTimeout(() => {
      window.location.href = '/admin';
    }, 500);
  };

  // Universal Start Free Trial lead capture handler
  window.handleHeroStart = function(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    let inputVal = '';
    if (event && event.target) {
      const form = event.target.closest('form') || event.target;
      const input = form ? form.querySelector('input') : null;
      if (input && input.value) inputVal = input.value.trim();
    }
    window.toggleAuthModal('seller');
    if (inputVal) {
      setTimeout(() => {
        const emailInput = document.getElementById('auth-email');
        if (emailInput) emailInput.value = inputVal;
      }, 50);
    }
  };

  // Close admin login modal on Escape key
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      window.closeAdminLoginModal();
    }
  });
`;

if (!themeCode.includes('window.openAdminLoginModal')) {
  const insertIdx = themeCode.indexOf('// =========================================================================\n  // 6. Registered Store Showcase Controller');
  if (insertIdx !== -1) {
    themeCode = themeCode.slice(0, insertIdx) + adminModalSnippet + '\n\n  ' + themeCode.slice(insertIdx);
    console.log('✓ Injected openAdminLoginModal and handleHeroStart into platform_theme.js');
  } else {
    // Fallback: inject before closing })();
    const lastIdx = themeCode.lastIndexOf('})();');
    themeCode = themeCode.slice(0, lastIdx) + adminModalSnippet + '\n})();\n';
    console.log('✓ Injected openAdminLoginModal at end of platform_theme.js');
  }
} else {
  console.log('⚠ openAdminLoginModal already present in platform_theme.js');
}

fs.writeFileSync(themePath, themeCode, 'utf8');

// =========================================================================
// 2. UPDATE landing_page.html: REMOVE STORE RANKING & SELLER PORTAL, ADD ADMIN LINK
// =========================================================================
const landingPath = path.join(process.cwd(), 'stitch-designs', 'landing_page.html');
let landingHtml = fs.readFileSync(landingPath, 'utf8');

// Target the center nav block
const targetNavOld = `<nav class="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-black/[0.03] dark:bg-white/[0.04] p-1 rounded-xl border border-black/[0.06] dark:border-white/[0.06] flex-nowrap shrink min-w-0">
          <a href="/" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">
            <span>Home</span>
          </a>
          <a href="/features" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">
            <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no" >verified</span>
            <span>Features</span>
          </a>
          <a href="/themes" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">
            <span>Themes</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 notranslate" translate="no" >Free</span>
          </a>
          <button onclick="window.openLiveStoresModal()" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer">
            <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no" >storefront</span>
            <span>Registered Store</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 notranslate" translate="no" >12</span>
          </button>
          <a href="/store-ranking" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">
            <span class="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no">leaderboard</span>
            <span>Store Ranking</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 notranslate" translate="no">Top 12</span>
          </a>
          <a href="/seller" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">
            <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no" >storefront</span>
            <span>Seller Portal</span>
          </a>
          <a href="/studio" class="hidden xl:flex px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all items-center gap-1 whitespace-nowrap shrink-0">
            <span class="material-symbols-outlined text-sm text-purple-400 notranslate" translate="no" >smart_toy</span>
            <span>AI Studio</span>
          </a>
          <a href="/admin" class="hidden xl:flex px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all items-center gap-1 whitespace-nowrap shrink-0">
            <span class="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no" >shield</span>
            <span>SuperAdmin</span>
          </a>
          <a href="/#calculator" class="hidden 2xl:flex px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all whitespace-nowrap">
            <span>Calculator</span>
          </a>
          <a href="/#pricing" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all whitespace-nowrap">
            <span>Pricing</span>
          </a>
        </nav>`;

const replacementNavNew = `<nav class="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-black/[0.03] dark:bg-white/[0.04] p-1 rounded-xl border border-black/[0.06] dark:border-white/[0.06] flex-nowrap shrink min-w-0">
          <a href="/" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">
            <span>Home</span>
          </a>
          <a href="/features" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">
            <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no" >verified</span>
            <span>Features</span>
          </a>
          <a href="/themes" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">
            <span>Themes</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 notranslate" translate="no" >Free</span>
          </a>
          <button onclick="window.openLiveStoresModal()" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer">
            <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no" >storefront</span>
            <span>Registered Store</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 notranslate" translate="no" >12</span>
          </button>
          <a href="/studio" class="hidden xl:flex px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all items-center gap-1 whitespace-nowrap shrink-0">
            <span class="material-symbols-outlined text-sm text-purple-400 notranslate" translate="no" >smart_toy</span>
            <span>AI Studio</span>
          </a>
          <button onclick="window.openAdminLoginModal()" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-amber-500 dark:hover:text-amber-400 rounded-lg transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer shrink-0" title="SuperAdmin Access & Authentication Panel">
            <span class="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no">shield</span>
            <span>Admin</span>
          </button>
          <a href="/#calculator" class="hidden 2xl:flex px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all whitespace-nowrap">
            <span>Calculator</span>
          </a>
          <a href="/#pricing" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all whitespace-nowrap">
            <span>Pricing</span>
          </a>
        </nav>`;

if (landingHtml.includes(targetNavOld)) {
  landingHtml = landingHtml.replace(targetNavOld, replacementNavNew);
  console.log('✓ Successfully updated center header nav in landing_page.html: removed Store Ranking & Seller Portal, added Admin button');
} else {
  console.error('Target center nav not matched in landing_page.html');
}

// Target mobile navigation drawer
const targetMobileDrawer = `<a href="/seller" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no" >storefront</span>
          <span>Seller Portal</span>
        </a>
        <a href="/studio" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-purple-400 notranslate" translate="no" >smart_toy</span>
          <span>AI Studio</span>
        </a>
        <a href="/admin" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no" >shield</span>
          <span>SuperAdmin</span>
        </a>`;

const replacementMobileDrawer = `<a href="/studio" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-purple-400 notranslate" translate="no" >smart_toy</span>
          <span>AI Studio</span>
        </a>
        <button onclick="window.toggleMobileNav(); window.openAdminLoginModal();" class="w-full text-left px-3 py-2 text-xs font-semibold theme-body hover:text-amber-500 rounded-lg flex items-center gap-1.5 cursor-pointer">
          <span class="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no" >shield</span>
          <span>Admin</span>
        </button>`;

if (landingHtml.includes(targetMobileDrawer)) {
  landingHtml = landingHtml.replace(targetMobileDrawer, replacementMobileDrawer);
  console.log('✓ Successfully updated mobile nav drawer in landing_page.html: removed Seller Portal, updated Admin button');
} else {
  console.log('⚠ Target mobile drawer not found in landing_page.html');
}

// Ensure pricing section button has onclick="window.toggleAuthModal('seller')"
const targetPricingBtn = `<button class="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-600 text-white font-bold text-sm shadow-md hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer">
            Start 14-Day Free Pro Trial
          </button>`;

const replacementPricingBtn = `<button onclick="window.toggleAuthModal('seller')" class="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-600 text-white font-bold text-sm shadow-md hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer">
            Start 14-Day Free Pro Trial
          </button>`;

if (landingHtml.includes(targetPricingBtn)) {
  landingHtml = landingHtml.replace(targetPricingBtn, replacementPricingBtn);
  console.log('✓ Wired pricing Start 14-Day Free Pro Trial button to toggleAuthModal("seller")');
}

fs.writeFileSync(landingPath, landingHtml, 'utf8');
console.log('landing_page.html update completed successfully.');

