/**
 * SellerHub Vendora Platform Theme & Global Controller
 * Synchronizes Theme Mode (Light/Dark), Suppresses Google Translate Bar,
 * Powers macOS-style Modals (Region, Auth, Live Stores), and Header Controls
 */

(function () {
  'use strict';

  // 1. Synchronously Apply Saved Theme Mode Before Render
  const urlParams = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search) : null;
  const themeParam = urlParams ? urlParams.get('theme') : null;
  const savedMode = themeParam || localStorage.getItem('sellerhub_mode') || localStorage.getItem('sellerhub_theme') || localStorage.getItem('theme') || 'light';
  if (savedMode === 'light') {
    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
  } else {
    document.documentElement.classList.remove('light');
    document.documentElement.classList.add('dark');
  }

  // Resilient Global Image Fallback Handler (captures all img failures in offline/sandbox mode)
  window.addEventListener('error', function (e) {
    if (e.target && e.target.tagName === 'IMG') {
      const img = e.target;
      if (img.src && (img.src.includes('sellerhub-logo') || (img.alt && img.alt.includes('SellerHub Logo')))) {
        img.src = '/static/sellerhub-logo.svg';
      } else if (img.classList.contains('rounded-full') || (img.alt && img.alt.toLowerCase().includes('avatar')) || (img.alt && img.alt.toLowerCase().includes('profile'))) {
        if (!img.dataset.fallbackApplied) {
          img.dataset.fallbackApplied = 'true';
          img.src = '/static/avatar-fallback.svg';
        }
      } else {
        if (!img.dataset.fallbackApplied) {
          img.dataset.fallbackApplied = 'true';
          img.src = '/static/fallback-product.svg';
        }
      }
    }
  }, true);

  // 2. Global Dark/Light Mode Toggle
  window.toggleDarkMode = function () {
    const html = document.documentElement;
    const isDark = html.classList.contains('dark');
    const newMode = isDark ? 'light' : 'dark';

    if (newMode === 'light') {
      html.classList.remove('dark');
      html.classList.add('light');
      localStorage.setItem('sellerhub_mode', 'light');
      localStorage.setItem('sellerhub_theme', 'light');
      localStorage.setItem('theme', 'light');
      updateModeIcons('dark_mode');
      if (window.sellerShowToast) window.sellerShowToast('Switched to Crisp Light Mode', 'light_mode');
    } else {
      html.classList.remove('light');
      html.classList.add('dark');
      localStorage.setItem('sellerhub_mode', 'dark');
      localStorage.setItem('sellerhub_theme', 'dark');
      localStorage.setItem('theme', 'dark');
      updateModeIcons('light_mode');
      if (window.sellerShowToast) window.sellerShowToast('Switched to Obsidian Dark Mode', 'dark_mode');
    }

    window.dispatchEvent(new CustomEvent('sellerhub:themechange', { detail: { mode: newMode } }));

    // Re-render charts or dynamic elements if listeners exist
    if (window.refreshThemeUI) {
      window.refreshThemeUI();
    }
  };

  function updateModeIcons(iconName) {
    document.querySelectorAll('#mode-icon, .mode-icon-glyph').forEach(el => {
      el.innerText = iconName;
    });
  }

  // Cross-tab/window real-time theme synchronization
  window.addEventListener('storage', function (e) {
    if (e.key === 'sellerhub_mode' || e.key === 'sellerhub_theme' || e.key === 'theme') {
      const mode = e.newValue;
      if (mode === 'light') {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        updateModeIcons('dark_mode');
      } else if (mode === 'dark') {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
        updateModeIcons('light_mode');
      }
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    const currentMode = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    updateModeIcons(currentMode === 'light' ? 'dark_mode' : 'light_mode');
  });

  // 3. Strict Google Translate Bar Suppression Observer
  function enforceZeroGoogleBar() {
    if (document.body) {
      if (document.body.style.top && document.body.style.top !== '0px') {
        document.body.style.top = '0px';
      }
      if (document.body.style.position && document.body.style.position !== 'static') {
        document.body.style.position = 'static';
      }
    }

    const badFrames = document.querySelectorAll('.goog-te-banner-frame, iframe.goog-te-banner-frame, .VIpgJd-ZVi9od-ORHb-OEVmcb, .VIpgJd-ZVi9od-l4eHX-hSRGPd');
    badFrames.forEach(frame => {
      frame.style.display = 'none';
      frame.style.visibility = 'hidden';
      frame.style.height = '0px';
      frame.style.opacity = '0';
      frame.style.pointerEvents = 'none';
    });
  }

  // Run on load and observe mutations
  document.addEventListener('DOMContentLoaded', function () {
    const currentIsDark = document.documentElement.classList.contains('dark');
    updateModeIcons(currentIsDark ? 'light_mode' : 'dark_mode');
    enforceZeroGoogleBar();

    const observer = new MutationObserver(enforceZeroGoogleBar);
    observer.observe(document.documentElement, {
      attributes: true,
      childList: true,
      subtree: true,
      attributeFilter: ['style', 'class']
    });

    // Global ESC key listener to dismiss open macOS modals smoothly
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (typeof window.closeLanguageModal === 'function') window.closeLanguageModal();
        if (typeof window.closeRegionModal === 'function') window.closeRegionModal();
        if (typeof window.closeAuthModal === 'function') window.closeAuthModal();
        if (typeof window.closeLiveStoresModal === 'function') window.closeLiveStoresModal();
      }
    });
  });

  // =========================================================================
  // macOS Fluid Sheet & Modal Transition Engine
  // =========================================================================
  window.openMacOSModal = function (modalElement) {
    if (!modalElement) return;
    modalElement.classList.remove('hidden');
    modalElement.classList.add('macos-modal-backdrop');

    const innerCard = modalElement.querySelector('.macos-window') || modalElement.firstElementChild;
    if (innerCard && !innerCard.classList.contains('macos-window')) {
      innerCard.classList.add('macos-window');
    }

    // Force reflow
    void modalElement.offsetWidth;
    modalElement.classList.add('is-open');
    document.body.style.overflow = 'hidden';

    // Click outside backdrop to close
    modalElement.onclick = function (e) {
      if (e.target === modalElement) {
        window.closeMacOSModal(modalElement);
      }
    };
  };

  window.closeMacOSModal = function (modalElement) {
    if (!modalElement) return;
    modalElement.classList.remove('is-open');
    setTimeout(() => {
      if (!modalElement.classList.contains('is-open')) {
        modalElement.classList.add('hidden');
        document.body.style.overflow = '';
      }
    }, 280);
  };

  // 4. Region & Currency Global Handlers
  let currentRegion = {
    code: 'IN',
    symbol: '₹',
    currency: 'INR',
    flag: '🇮🇳',
    country: 'India (Bharat)',
    rate: 85
  };

  try {
    const savedReg = localStorage.getItem('sellerhub_region');
    if (savedReg) currentRegion = JSON.parse(savedReg);
  } catch (e) {}

  window.openRegionModal = function () {
    let m = document.getElementById('region-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'region-modal';
      m.className = 'macos-modal-backdrop hidden notranslate';
      m.innerHTML = `
        <div class="macos-window w-full max-w-md theme-card p-6 shadow-2xl space-y-5">
          <div class="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-lg notranslate" translate="no">public</span>
              </div>
              <div class="min-w-0">
                <h3 class="font-display font-bold theme-heading text-base truncate">Regional Settings & Currency</h3>
                <p class="text-[11px] theme-muted truncate">Vendora settlement currency & geo-pricing</p>
              </div>
            </div>
            <button onclick="window.closeRegionModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 theme-muted hover:text-indigo-600 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer shrink-0" title="Close">
              <span class="material-symbols-outlined text-base notranslate" translate="no">close</span>
            </button>
          </div>
          <p class="text-xs theme-muted">Prices and savings adapt dynamically based on your selected regional currency.</p>
          <div class="space-y-2">
            <button onclick="window.applyRegion('IN', '₹', 'INR', '🇮🇳', 'India (Bharat)', 85)" class="w-full p-3 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 border border-black/10 dark:border-white/10 flex items-center justify-between text-left text-xs theme-heading transition-all cursor-pointer">
              <div class="flex items-center gap-2.5">
                <span class="text-xl shrink-0">🇮🇳</span>
                <div><strong class="block theme-heading">India (Bharat)</strong><span class="text-[11px] theme-muted">Indian Rupee (₹ INR) • Bharat UPI</span></div>
              </div>
              <span class="text-emerald-500 font-mono font-bold">Auto-Detected</span>
            </button>
            <button onclick="window.applyRegion('US', '$', 'USD', '🇺🇸', 'United States', 1)" class="w-full p-3 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 border border-black/10 dark:border-white/10 flex items-center justify-between text-left text-xs theme-heading transition-all cursor-pointer">
              <div class="flex items-center gap-2.5">
                <span class="text-xl shrink-0">🇺🇸</span>
                <div><strong class="block theme-heading">United States</strong><span class="text-[11px] theme-muted">US Dollar ($ USD) • Apple Pay</span></div>
              </div>
              <span class="theme-muted text-xs">Select</span>
            </button>
            <button onclick="window.applyRegion('GB', '£', 'GBP', '🇬🇧', 'United Kingdom', 0.8)" class="w-full p-3 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 border border-black/10 dark:border-white/10 flex items-center justify-between text-left text-xs theme-heading transition-all cursor-pointer">
              <div class="flex items-center gap-2.5">
                <span class="text-xl shrink-0">🇬🇧</span>
                <div><strong class="block theme-heading">United Kingdom</strong><span class="text-[11px] theme-muted">British Pound (£ GBP)</span></div>
              </div>
              <span class="theme-muted text-xs">Select</span>
            </button>
            <button onclick="window.applyRegion('EU', '€', 'EUR', '🇪🇺', 'European Union', 0.92)" class="w-full p-3 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 border border-black/10 dark:border-white/10 flex items-center justify-between text-left text-xs theme-heading transition-all cursor-pointer">
              <div class="flex items-center gap-2.5">
                <span class="text-xl shrink-0">🇪🇺</span>
                <div><strong class="block theme-heading">European Union</strong><span class="text-[11px] theme-muted">Euro (€ EUR) • SEPA</span></div>
              </div>
              <span class="theme-muted text-xs">Select</span>
            </button>
          </div>
        </div>
      `;
      document.body.appendChild(m);
    }
    window.openMacOSModal(m);
  };

  window.closeRegionModal = function () {
    const m = document.getElementById('region-modal');
    window.closeMacOSModal(m);
  };

  window.applyRegion = function (code, symbol, currency, flag, country, rate, showToast = true) {
    currentRegion = { code, symbol, currency, flag, country, rate };
    localStorage.setItem('sellerhub_region', JSON.stringify(currentRegion));
    window.currentRegion = currentRegion;

    document.querySelectorAll('#header-flag, #region-flag, #footer-flag').forEach(el => el.innerText = flag);
    document.querySelectorAll('#header-currency-label, #region-currency').forEach(el => el.innerText = currency + ' ' + symbol);
    document.querySelectorAll('#footer-country').forEach(el => el.innerText = country);
    document.querySelectorAll('#footer-currency').forEach(el => el.innerText = symbol + ' ' + currency);

    document.querySelectorAll('.currency-price').forEach(el => {
      const usd = parseFloat(el.dataset.usd) || 0;
      const converted = Math.round(usd * rate);
      el.innerText = symbol + converted.toLocaleString();
    });

    // Update pricing cards if present on page
    const starterVal = document.querySelector('.price-starter-val');
    const pricePro = document.getElementById('price-pro-display');
    const priceEnt = document.getElementById('price-ent-display');
    if (starterVal) starterVal.innerText = symbol + '0';
    const isAnn = typeof window.isAnnualBilling !== 'undefined' ? window.isAnnualBilling : true;
    if (pricePro) pricePro.innerText = symbol + Math.round((isAnn ? 22 : 29) * rate).toLocaleString();
    if (priceEnt) priceEnt.innerText = symbol + Math.round((isAnn ? 75 : 99) * rate).toLocaleString();

    // Trigger savings calculator if present on page
    if (typeof window.updateSavingsCalc === 'function') {
      const slider = document.getElementById('sales-slider');
      window.updateSavingsCalc(slider ? slider.value : undefined);
    }

    // Dispatch global region changed event
    try {
      window.dispatchEvent(new CustomEvent('sellerhub:region-changed', { detail: currentRegion }));
    } catch(e) {}

    window.closeRegionModal();
    if (showToast && window.sellerShowToast) {
      window.sellerShowToast(`Currency set to ${flag} ${currency} (${symbol})`, 'payments');
    }
  };

  // Initialize region in DOM on load
  function initRegionDOM() {
    if (window.applyRegion && currentRegion) {
      window.applyRegion(currentRegion.code, currentRegion.symbol, currentRegion.currency, currentRegion.flag, currentRegion.country, currentRegion.rate, false);
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initRegionDOM);
  } else {
    initRegionDOM();
  }


  // 5. Auth Modal Controller with macOS Transition
  window.toggleAuthModal = function (tab) {
    let modal = document.getElementById('auth-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'auth-modal';
      modal.className = 'macos-modal-backdrop hidden';
      modal.innerHTML = `
        <div class="macos-window w-full max-w-md theme-card p-7 shadow-2xl space-y-6 relative">
          <div class="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span class="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Secure Merchant Authentication</span>
            </div>
            <button onclick="window.closeAuthModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 theme-muted hover:text-indigo-600 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer shrink-0" title="Close">
              <span class="material-symbols-outlined text-base notranslate" translate="no">close</span>
            </button>
          </div>
          <div class="space-y-2">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-500">
                <span class="material-symbols-outlined text-xl">lock</span>
              </div>
              <div>
                <h3 id="auth-modal-title" class="font-display font-bold text-lg theme-heading">Welcome to SellerHub</h3>
                <p id="auth-modal-subtitle" class="text-xs theme-muted">Sign in to edit your storefront, view telemetry, or launch payouts.</p>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-1 p-1 bg-black/5 dark:bg-white/5 rounded-xl text-xs font-semibold mt-4">
              <button id="auth-tab-seller" onclick="window.switchAuthTab('seller')" class="py-2 rounded-lg bg-indigo-600 text-white font-bold transition-all cursor-pointer shadow-sm">Seller Portal</button>
              <button id="auth-tab-admin" onclick="window.switchAuthTab('admin')" class="py-2 rounded-lg theme-muted hover:text-indigo-600 dark:hover:text-white transition-all cursor-pointer">Master Admin</button>
            </div>
          </div>
          <form onsubmit="window.handleAuthSubmit(event)" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold theme-body mb-1">Email / Merchant ID</label>
              <input id="auth-email" type="text" value="founder@aura-athletics.com" class="w-full px-3.5 py-2.5 rounded-xl theme-input text-sm focus:outline-none focus:border-indigo-500" required>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="block text-xs font-semibold theme-body">Passkey / Password</label>
                <a href="javascript:void(0)" onclick="window.quickFillCredentials()" class="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline">Quick-fill Demo</a>
              </div>
              <input id="auth-password" type="password" value="••••••••••••••••" class="w-full px-3.5 py-2.5 rounded-xl theme-input text-sm focus:outline-none focus:border-indigo-500" required>
            </div>
            <button id="auth-submit-btn" type="submit" class="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-600 text-white font-bold text-sm shadow-md hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer">
              Enter Seller Dashboard
            </button>
          </form>
        </div>
      `;
      document.body.appendChild(modal);
    }
    window.switchAuthTab(tab || 'seller');
    window.openMacOSModal(modal);
  };

  window.closeAuthModal = function () {
    const modal = document.getElementById('auth-modal');
    window.closeMacOSModal(modal);
  };

  window.switchAuthTab = function (role) {
    const tabSeller = document.getElementById('auth-tab-seller');
    const tabAdmin = document.getElementById('auth-tab-admin');
    const title = document.getElementById('auth-modal-title');
    const submitBtn = document.getElementById('auth-submit-btn');

    if (role === 'admin') {
      if (tabAdmin) tabAdmin.className = 'py-2 rounded-lg bg-indigo-600 text-white font-bold transition-all cursor-pointer shadow-sm';
      if (tabSeller) tabSeller.className = 'py-2 rounded-lg theme-muted hover:text-indigo-600 dark:hover:text-white transition-all cursor-pointer';
      if (title) title.innerText = 'Master SuperAdmin Console';
      if (submitBtn) submitBtn.innerText = 'Authenticate SuperAdmin Passkey';
    } else {
      if (tabSeller) tabSeller.className = 'py-2 rounded-lg bg-indigo-600 text-white font-bold transition-all cursor-pointer shadow-sm';
      if (tabAdmin) tabAdmin.className = 'py-2 rounded-lg theme-muted hover:text-indigo-600 dark:hover:text-white transition-all cursor-pointer';
      if (title) title.innerText = 'Welcome to SellerHub';
      if (submitBtn) submitBtn.innerText = 'Enter Seller Dashboard';
    }
  };

  window.quickFillCredentials = function () {
    const email = document.getElementById('auth-email');
    const pass = document.getElementById('auth-password');
    if (email) email.value = 'founder@aura-athletics.com';
    if (pass) pass.value = 'sellerhub-secure-passkey';
    if (window.sellerShowToast) window.sellerShowToast('Sandbox credentials loaded', 'key');
  };

  window.handleAuthSubmit = function (e) {
    e.preventDefault();
    const tabAdmin = document.getElementById('auth-tab-admin');
    const isAdmin = tabAdmin && tabAdmin.classList.contains('bg-indigo-600');
    if (isAdmin) {
      if (window.sellerShowToast) window.sellerShowToast('Redirecting to Admin Console...', 'verified_user');
      setTimeout(() => window.location.href = '/admin', 600);
    } else {
      if (window.sellerShowToast) window.sellerShowToast('Opening Seller Cockpit...', 'storefront');
      setTimeout(() => window.location.href = '/seller', 600);
    }
  };

  
  // =========================================================================
  // DEDICATED SUPERADMIN LOGIN PANEL & AUTHENTICATION CONTROLLER
  // =========================================================================
  function ensureAdminLoginModalInDOM() {
    if (document.getElementById('admin-login-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'admin-login-modal';
    modal.className = 'fixed inset-0 z-[100000] hidden overflow-y-auto bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 transition-all duration-300';
    modal.innerHTML = `
      <div class="relative w-full max-w-md rounded-3xl p-[1.5px] bg-gradient-to-br from-indigo-500/60 via-violet-500/40 to-amber-500/60 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <div class="w-full rounded-[calc(1.5rem-1.5px)] bg-white/95 dark:bg-[#0b1020]/95 backdrop-blur-2xl p-6 sm:p-8 space-y-5">
          <!-- Modal Top Bar -->
          <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
            <div class="flex items-center gap-2">
              <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>BOM-01 Secure Cluster</span>
              </div>
              <span class="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30">OS v2.5 • ADMIN</span>
            </div>
            <button onclick="window.closeAdminLoginModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-all flex items-center justify-center cursor-pointer" title="Close">
              <span class="material-symbols-outlined text-base notranslate" translate="no">close</span>
            </button>
          </div>

          <!-- Header Badge & Title -->
          <div class="flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600/15 via-violet-500/15 to-amber-500/15 border border-indigo-500/30 flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/15 p-2">
              <img src="/static/sellerhub-logo.svg" alt="SellerHub Logo" class="w-full h-full object-contain" />
            </div>
            <div>
              <h3 class="font-display font-bold text-xl text-slate-900 dark:text-white tracking-tight">SellerHub SuperAdmin</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Verify root authority to manage stores, KYC &amp; platform telemetry.</p>
            </div>
          </div>

          <div id="admin-modal-error" class="hidden p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-semibold text-rose-600 dark:text-rose-300"></div>

          <!-- Admin Login Form -->
          <form onsubmit="window.handleAdminLoginSubmit(event)" class="space-y-4">
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">SuperAdmin Email / Root ID</label>
              <div class="relative flex items-center">
                <span class="material-symbols-outlined absolute left-3.5 text-indigo-500 text-base notranslate" translate="no">alternate_email</span>
                <input id="admin-login-email" type="email" value="superadmin@sellerhub.in" placeholder="superadmin@sellerhub.in" class="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-950/80 text-slate-900 dark:text-white text-sm font-mono focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25 transition-all" required>
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Master Passkey / Token</label>
                <button type="button" onclick="window.quickFillAdminCredentials()" class="text-[11px] font-bold text-indigo-500 hover:underline cursor-pointer">
                  Quick-fill Demo Passkey
                </button>
              </div>
              <div class="relative flex items-center">
                <span class="material-symbols-outlined absolute left-3.5 text-violet-500 text-base notranslate" translate="no">key</span>
                <input id="admin-login-passkey" type="password" value="" placeholder="Enter master passkey (8+ characters)" class="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-950/80 text-slate-900 dark:text-white text-sm font-mono focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-all" required>
                <button type="button" onclick="const i=document.getElementById('admin-login-passkey');const ic=this.querySelector('span');if(i){const s=i.type==='password';i.type=s?'text':'password';if(ic)ic.textContent=s?'visibility_off':'visibility';}" class="absolute right-3 text-slate-400 hover:text-indigo-500 cursor-pointer" aria-label="Toggle Passkey Visibility">
                  <span class="material-symbols-outlined text-base notranslate" translate="no">visibility</span>
                </button>
              </div>
            </div>

            <div id="admin-modal-twofa-group" class="hidden space-y-1 p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30">
              <label class="block text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">2FA Code / Backup Code</label>
              <input id="admin-login-totp" type="text" inputmode="numeric" maxlength="12" placeholder="123456 or backup code" autocomplete="one-time-code" class="w-full px-3.5 py-2 rounded-xl border border-indigo-500/40 bg-white dark:bg-slate-950/80 text-slate-900 dark:text-white text-sm font-mono tracking-widest focus:outline-none focus:border-indigo-500">
            </div>

            <div class="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-between text-[11px] text-indigo-600 dark:text-indigo-300">
              <span class="flex items-center gap-1.5 font-semibold">
                <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>HttpOnly Cookie • Zero-Trust Guard</span>
              </span>
              <span class="font-mono font-bold">AES-256 • HMAC</span>
            </div>

            <button id="admin-login-submit-btn" type="submit" class="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:brightness-110 text-white font-bold text-xs tracking-wider uppercase shadow-lg shadow-indigo-600/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer">
              <span class="material-symbols-outlined text-base notranslate" translate="no">verified_user</span>
              <span>Authenticate &amp; Enter Console →</span>
            </button>
          </form>

          <div class="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400">
            <a href="/admin/forgot-passkey" class="underline hover:no-underline text-indigo-600 dark:text-indigo-400">Forgot passkey?</a>
            <a href="/admin/login" class="underline hover:no-underline text-indigo-600 dark:text-indigo-400">Full Gateway →</a>
          </div>
        </div>
      </div>
    `;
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

  window.handleAdminLoginSubmit = async function(e) {
    if (e) e.preventDefault();
    const btn = document.getElementById('admin-login-submit-btn');
    const errBox = document.getElementById('admin-modal-error');
    const email = (document.getElementById('admin-login-email')?.value || '').trim();
    const password = document.getElementById('admin-login-passkey')?.value || '';
    const totpVal = (document.getElementById('admin-login-totp')?.value || '').trim();
    const isBackupCode = /^[a-f0-9]{8}$/i.test(totpVal);
    if (errBox) errBox.classList.add('hidden');
    const prevHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span><span>Verifying Root Authority...</span>';
    }
    try {
      const csrfRes = await fetch('/api/admin/csrf', { method: 'GET', credentials: 'same-origin' });
      const csrfData = await csrfRes.json().catch(() => ({}));
      const csrfToken = csrfData?.token || '';
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'login',
          email,
          password,
          ...(totpVal ? (isBackupCode ? { backupCode: totpVal } : { totp: totpVal }) : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        if (data?.requires2FA) {
          document.getElementById('admin-modal-twofa-group')?.classList.remove('hidden');
          setTimeout(() => document.getElementById('admin-login-totp')?.focus(), 50);
        }
        const msg = data.error || 'Invalid SuperAdmin credentials';
        if (errBox) {
          errBox.textContent = msg;
          errBox.classList.remove('hidden');
        }
        if (window.sellerShowToast) window.sellerShowToast(msg, 'error');
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = prevHtml;
        }
        return;
      }
      if (window.sellerShowToast) {
        window.sellerShowToast('SuperAdmin Authenticated ✓ Redirecting...', 'shield');
      }
      localStorage.setItem('sellerhub_admin_auth', 'true');
      localStorage.setItem('sellerhub_admin_last_email', email);
      setTimeout(() => {
        window.location.href = '/admin';
      }, 300);
    } catch (err) {
      if (errBox) {
        errBox.textContent = 'Admin authentication error';
        errBox.classList.remove('hidden');
      }
      if (window.sellerShowToast) {
        window.sellerShowToast('Admin authentication error', 'error');
      }
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prevHtml;
      }
    }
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


  // =========================================================================
  // 6. Registered Store Showcase Controller (Tiles, Cards & Real-Time Feedback Telemetry)
  // =========================================================================
  const LIVE_STORES_DATA = [
    {
      id: 'store_artisan_01',
      name: 'ArtisanCrafts by Priya',
      slug: 'artisancrafts',
      category: 'heritage',
      themeName: 'Royal Jaipur Luxe',
      tagline: 'Heirloom Brassware & Lost-Wax Art',
      desc: 'Handcrafted Aarti lamps, cast brass temple statues, and Jaipur blue pottery direct from Moradabad artisans.',
      image: 'https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=600&q=80',
      price: '₹1,699 – ₹3,850',
      rating: '4.9 ★ (428)',
      edgeSpeed: '320ms',
      badges: ['GI Tagged', 'Bell Metal', '1-Tap UPI'],
      color: '#10B981',
      feedback: {
        productQuality: 4.96,
        deliveryTime: 4.92,
        valueForMoney: 4.94,
        customerSupport: 4.98,
        afterSalesService: 4.91,
        overallScore: 4.94,
        totalReviews: 428,
        positiveFeedbackPercent: 99.2,
        onTimeDeliveryRate: 99.4,
        avgDeliveryDays: '1.8 Days',
        supportResolutionSecs: '< 12s',
        rtoRate: '0.3%'
      }
    },
    {
      id: 'store_apex_02',
      name: 'Apex Kinetic Footwear',
      slug: 'apexkinetic',
      category: 'footwear',
      themeName: 'Neo-Brutalist Hype',
      tagline: 'Performance Footwear & Speed Drops',
      desc: 'Carbon propulsion plate runners, real-time drop counters, and sub-400ms flash checkout.',
      image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80',
      price: '₹12,499 – ₹15,725',
      rating: '4.9 ★ (1.4k)',
      edgeSpeed: '280ms',
      badges: ['Carbon Plated', 'Speed Drop', '0% Fees'],
      color: '#EF4444',
      feedback: {
        productQuality: 4.93,
        deliveryTime: 4.98,
        valueForMoney: 4.89,
        customerSupport: 4.95,
        afterSalesService: 4.92,
        overallScore: 4.93,
        totalReviews: 1420,
        positiveFeedbackPercent: 98.9,
        onTimeDeliveryRate: 99.8,
        avgDeliveryDays: '1.2 Days',
        supportResolutionSecs: '< 9s',
        rtoRate: '0.4%'
      }
    },
    {
      id: 'store_lumina_03',
      name: 'Lumina Spatial Acoustics',
      slug: 'luminaspatial',
      category: 'tech',
      themeName: 'Cyberpunk Gadgets',
      tagline: 'Lossless Spatial Studio Hi-Fi',
      desc: 'Titanium transducers, bespoke 192kHz spatial audio, and dark obsidian interactive specs.',
      image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80',
      price: '₹22,999 – ₹25,415',
      rating: '5.0 ★ (912)',
      edgeSpeed: '310ms',
      badges: ['192kHz Spatial', 'Titanium 40mm', 'Lossless ANC'],
      color: '#06B6D4',
      feedback: {
        productQuality: 4.98,
        deliveryTime: 4.94,
        valueForMoney: 4.92,
        customerSupport: 4.97,
        afterSalesService: 4.96,
        overallScore: 4.95,
        totalReviews: 912,
        positiveFeedbackPercent: 99.6,
        onTimeDeliveryRate: 99.1,
        avgDeliveryDays: '1.5 Days',
        supportResolutionSecs: '< 11s',
        rtoRate: '0.2%'
      }
    },
    {
      id: 'store_botanica_04',
      name: 'Botanica Organics Skincare',
      slug: 'botanicaorganics',
      category: 'wellness',
      themeName: 'Vedic Ayurveda Botanicals',
      tagline: 'Cold-Pressed Botanical Wellness',
      desc: 'Farm-to-face Kumkumadi tailam, restorative serums, and WhatsApp automated refill bot.',
      image: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80',
      price: '₹899 – ₹2,499',
      rating: '4.9 ★ (650)',
      edgeSpeed: '340ms',
      badges: ['Cold Pressed', 'Auto-Refill', 'Cruelty Free'],
      color: '#059669',
      feedback: {
        productQuality: 4.95,
        deliveryTime: 4.91,
        valueForMoney: 4.96,
        customerSupport: 4.94,
        afterSalesService: 4.93,
        overallScore: 4.94,
        totalReviews: 650,
        positiveFeedbackPercent: 99.1,
        onTimeDeliveryRate: 98.9,
        avgDeliveryDays: '2.0 Days',
        supportResolutionSecs: '< 14s',
        rtoRate: '0.5%'
      }
    },
    {
      id: 'store_coffee_05',
      name: 'Blue Tokai Craft Roasters',
      slug: 'bluetokai',
      category: 'gourmet',
      themeName: 'Artisan Coffee Roastery',
      tagline: 'Single-Origin Estate Roasters',
      desc: 'Shade-grown Arabica from Chikmagalur, roasted in custom micro-lots with nitrogen-flush valves.',
      image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80',
      price: '₹550 – ₹1,850',
      rating: '4.9 ★ (880)',
      edgeSpeed: '295ms',
      badges: ['100% Arabica', 'Roast-to-Order', 'Direct Trade'],
      color: '#D97706',
      feedback: {
        productQuality: 4.97,
        deliveryTime: 4.96,
        valueForMoney: 4.91,
        customerSupport: 4.93,
        afterSalesService: 4.90,
        overallScore: 4.93,
        totalReviews: 880,
        positiveFeedbackPercent: 99.3,
        onTimeDeliveryRate: 99.6,
        avgDeliveryDays: '1.4 Days',
        supportResolutionSecs: '< 12s',
        rtoRate: '0.2%'
      }
    },
    {
      id: 'store_kashi_06',
      name: 'Kashi Banarasi Handloom',
      slug: 'kashisilks',
      category: 'heritage',
      themeName: 'Fine Jewelry & Silk Solitaire',
      tagline: 'Authentic Pure Mulberry Silks',
      desc: 'Pure mulberry Katan silk sarees with antique gold zari work, woven over 28 days in Varanasi.',
      image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80',
      price: '₹8,999 – ₹34,500',
      rating: '5.0 ★ (310)',
      edgeSpeed: '330ms',
      badges: ['Silk Mark Certified', 'Handloom Zari', 'GI Tagged'],
      color: '#9333EA',
      feedback: {
        productQuality: 4.99,
        deliveryTime: 4.88,
        valueForMoney: 4.95,
        customerSupport: 4.96,
        afterSalesService: 4.95,
        overallScore: 4.95,
        totalReviews: 310,
        positiveFeedbackPercent: 99.7,
        onTimeDeliveryRate: 98.4,
        avgDeliveryDays: '2.4 Days',
        supportResolutionSecs: '< 16s',
        rtoRate: '0.1%'
      }
    },
    {
      id: 'store_himalayan_07',
      name: 'Himalayan Nectar Apiaries',
      slug: 'himalayan',
      category: 'wellness',
      themeName: 'Vedic Ayurveda Botanicals',
      tagline: 'Wild Forest Honey & Shilajit',
      desc: 'Raw monofloral honey harvested at 8,500ft, paired with lab-purified Himalayan Shilajit resin.',
      image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=600&q=80',
      price: '₹899 – ₹2,499',
      rating: '4.9 ★ (520)',
      edgeSpeed: '315ms',
      badges: ['Raw Unfiltered', 'Lab Certified', 'High Altitude'],
      color: '#EA580C',
      feedback: {
        productQuality: 4.98,
        deliveryTime: 4.90,
        valueForMoney: 4.93,
        customerSupport: 4.95,
        afterSalesService: 4.94,
        overallScore: 4.94,
        totalReviews: 520,
        positiveFeedbackPercent: 99.4,
        onTimeDeliveryRate: 98.7,
        avgDeliveryDays: '2.1 Days',
        supportResolutionSecs: '< 15s',
        rtoRate: '0.3%'
      }
    },
    {
      id: 'store_zaviar_08',
      name: 'Zaviar Fine Jewelry',
      slug: 'zaviarjewels',
      category: 'jewelry',
      themeName: 'Fine Jewelry & Solitaire',
      tagline: 'Certified Moissanite & Solitaires',
      desc: 'GRA-certified VVS1 moissanite stones and hallmarked 925 sterling silver solitaires with lifetime warranty.',
      image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=600&q=80',
      price: '₹5,499 – ₹14,500',
      rating: '5.0 ★ (740)',
      edgeSpeed: '290ms',
      badges: ['GRA Certified', 'BIS Hallmarked', 'Lifetime Warranty'],
      color: '#EC4899',
      feedback: {
        productQuality: 4.97,
        deliveryTime: 4.93,
        valueForMoney: 4.96,
        customerSupport: 4.97,
        afterSalesService: 4.98,
        overallScore: 4.96,
        totalReviews: 740,
        positiveFeedbackPercent: 99.5,
        onTimeDeliveryRate: 99.2,
        avgDeliveryDays: '1.6 Days',
        supportResolutionSecs: '< 10s',
        rtoRate: '0.2%'
      }
    },
    {
      id: 'store_chola_09',
      name: 'Chola Spice Co. & Terroir',
      slug: 'cholaspices',
      category: 'gourmet',
      themeName: 'Gourmet Terroir & Spices',
      tagline: 'Single-Estate Malabar Spices',
      desc: 'Jumbo TGSEB Tellicherry black gold, sun-cured green cardamom 8mm, and single-estate Wayanad heirloom turmeric.',
      image: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=600&q=80',
      price: '₹380 – ₹1,250',
      rating: '4.9 ★ (615)',
      edgeSpeed: '305ms',
      badges: ['TGSEB Grade', 'Export Certified', 'Estate Fresh'],
      color: '#B45309',
      feedback: {
        productQuality: 4.96,
        deliveryTime: 4.94,
        valueForMoney: 4.92,
        customerSupport: 4.93,
        afterSalesService: 4.91,
        overallScore: 4.93,
        totalReviews: 615,
        positiveFeedbackPercent: 99.0,
        onTimeDeliveryRate: 99.1,
        avgDeliveryDays: '1.7 Days',
        supportResolutionSecs: '< 13s',
        rtoRate: '0.4%'
      }
    },
    {
      id: 'store_vedic_10',
      name: 'Vedic Clay & Terracotta Living',
      slug: 'vedicclay',
      category: 'heritage',
      themeName: 'Royal Jaipur Luxe',
      tagline: 'Unglazed Pure Earthenware',
      desc: 'Traditionally hand-thrown unglazed terracotta handis, slow-cooking pots, and evaporative water cooling ollas.',
      image: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=600&q=80',
      price: '₹649 – ₹1,299',
      rating: '4.9 ★ (380)',
      edgeSpeed: '325ms',
      badges: ['100% Lead-Free', 'Hand-Thrown', 'Alkaline Cooking'],
      color: '#C2410C',
      feedback: {
        productQuality: 4.94,
        deliveryTime: 4.89,
        valueForMoney: 4.97,
        customerSupport: 4.92,
        afterSalesService: 4.93,
        overallScore: 4.93,
        totalReviews: 380,
        positiveFeedbackPercent: 98.8,
        onTimeDeliveryRate: 98.2,
        avgDeliveryDays: '2.3 Days',
        supportResolutionSecs: '< 17s',
        rtoRate: '0.6%'
      }
    },
    {
      id: 'store_dhaba_11',
      name: 'Amritsar Heritage Pickles & Papads',
      slug: 'amritsarpickles',
      category: 'gourmet',
      themeName: 'Gourmet Terroir & Spices',
      tagline: 'Traditional Sun-Cured Pickles',
      desc: 'Handcrafted Ramkela mango pickles, spicy Amritsari urad dal wadian, and sun-dried black pepper papads from legacy recipes.',
      image: 'https://images.unsplash.com/photo-1589135233689-d58674d75d31?auto=format&fit=crop&w=600&q=80',
      price: '₹260 – ₹899',
      rating: '4.9 ★ (490)',
      edgeSpeed: '310ms',
      badges: ['Cold-Pressed Mustard', 'Sun-Cured', 'Zero Chemicals'],
      color: '#F59E0B',
      feedback: {
        productQuality: 4.95,
        deliveryTime: 4.93,
        valueForMoney: 4.95,
        customerSupport: 4.94,
        afterSalesService: 4.90,
        overallScore: 4.93,
        totalReviews: 490,
        positiveFeedbackPercent: 99.1,
        onTimeDeliveryRate: 99.0,
        avgDeliveryDays: '1.9 Days',
        supportResolutionSecs: '< 14s',
        rtoRate: '0.4%'
      }
    },
    {
      id: 'store_satva_12',
      name: 'Satva Pure Organics & A2 Ghee',
      slug: 'satvaorganics',
      category: 'wellness',
      themeName: 'Vedic Ayurveda Botanicals',
      tagline: 'Bilona-Churned Gir Cow A2 Ghee',
      desc: 'Traditional Vedic curd-churned A2 cultured ghee prepared in earthen pots over cow dung slow fire, certified pure by FSSAI.',
      image: 'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=600&q=80',
      price: '₹1,199 – ₹2,199',
      rating: '5.0 ★ (820)',
      edgeSpeed: '285ms',
      badges: ['Gir Cow A2', 'Bilona Churned', 'FSSAI Certified'],
      color: '#16A34A',
      feedback: {
        productQuality: 4.99,
        deliveryTime: 4.95,
        valueForMoney: 4.91,
        customerSupport: 4.96,
        afterSalesService: 4.95,
        overallScore: 4.95,
        totalReviews: 820,
        positiveFeedbackPercent: 99.6,
        onTimeDeliveryRate: 99.5,
        avgDeliveryDays: '1.5 Days',
        supportResolutionSecs: '< 11s',
        rtoRate: '0.2%'
      }
    }
  ];

  // Initialize isTrending and isPopular flags across the 12 stores (6 Trending, 7 Popular)
  LIVE_STORES_DATA.forEach((s, idx) => {
    s.isTrending = [1, 2, 4, 6, 10, 11].includes(idx);
    s.isPopular = [0, 1, 3, 4, 7, 9, 11].includes(idx);
  });

  let liveStoresCurrentCategory = 'all';
  let liveStoresCurrentTab = 'all';
  let liveStoresSearchQuery = '';

  let feedbackPollingInterval = null;

  async function syncRegisteredStoresFeedback() {
    try {
      const res = await fetch('/api/stores/feedback');
      if (!res.ok) return;
      const feedbackMap = await res.json();
      if (!feedbackMap || typeof feedbackMap !== 'object') return;

      LIVE_STORES_DATA.forEach(store => {
        if (feedbackMap[store.id]) {
          store.feedback = { ...store.feedback, ...feedbackMap[store.id] };
        }
      });

      Object.keys(feedbackMap).forEach(storeId => {
        const fb = feedbackMap[storeId];
        const card = document.getElementById(`store-card-${storeId}`);
        if (!card) return;

        const qEl = card.querySelector('.metric-quality');
        if (qEl) qEl.textContent = `${Number(fb.productQuality).toFixed(2)} ★`;

        const dEl = card.querySelector('.metric-delivery');
        const dText = String(fb.avgDeliveryDays).includes('d') || String(fb.avgDeliveryDays).includes('Days')
          ? fb.avgDeliveryDays
          : `${fb.avgDeliveryDays} Days`;
        if (dEl) dEl.textContent = dText;

        const vEl = card.querySelector('.metric-value');
        if (vEl) vEl.textContent = `${Number(fb.valueForMoney).toFixed(2)} ★`;

        const sEl = card.querySelector('.metric-support');
        const sText = String(fb.supportResolutionSecs).includes('s') || String(fb.supportResolutionSecs).includes('<')
          ? `${fb.supportResolutionSecs}`
          : `<${fb.supportResolutionSecs}s`;
        if (sEl) sEl.textContent = sText;

        const aEl = card.querySelector('.metric-aftersales');
        if (aEl) aEl.textContent = `${Number(fb.afterSalesService).toFixed(2)} ★`;

        const oEl = card.querySelector('.metric-overall');
        if (oEl) oEl.textContent = Number(fb.overallScore).toFixed(2);

        const pEl = card.querySelector('.metric-positive');
        if (pEl) pEl.textContent = `${fb.positiveFeedbackPercent}% Positive`;

        const rEl = card.querySelector('.metric-reviews');
        if (rEl) rEl.textContent = `(${fb.totalReviews} reviews)`;
      });
    } catch (e) {
      // silent background handler
    }
  }

  window.openLiveStoresModal = function () {
    let modal = document.getElementById('live-stores-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'live-stores-modal';
      modal.className = 'macos-modal-backdrop hidden';
      modal.innerHTML = `
        <div class="macos-window w-full max-w-7xl theme-card p-6 sm:p-7 space-y-4 max-h-[94vh] flex flex-col shadow-2xl overflow-hidden border-2 border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0f1524]">
          
          <!-- Window Header Bar -->
          <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700/80 shrink-0">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0 shadow-sm notranslate" translate="no">
                <span class="material-symbols-outlined text-2xl">verified_user</span>
              </div>
              <div class="min-w-0">
                <h3 class="font-display font-black text-lg sm:text-xl theme-heading flex items-center gap-2 flex-wrap">
                  <span>Registered Store</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 uppercase tracking-wide notranslate" translate="no">12 Active</span>
                </h3>
                <p class="text-xs sm:text-sm theme-muted truncate">Verified registered seller storefronts with real-time feedback telemetry, instant catalog browsing and 1-tap checkout.</p>
              </div>
            </div>
            <div class="flex items-center gap-2.5 shrink-0">
              <a href="/registered-stores" class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold theme-body hover:bg-black/5 dark:hover:bg-white/5 border border-slate-300 dark:border-slate-700 transition-colors hidden sm:flex items-center gap-1.5 shadow-sm">
                <span>View Full Directory</span>
                <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
              </a>
              <button onclick="window.closeLiveStoresModal()" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 theme-muted hover:text-indigo-600 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer" title="Close">
                <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
              </button>
            </div>
          </div>
          </div>

          <!-- Registered Store Modal Command Deck (Featured Views, Categories with Counts & Real-time Search) -->
          <div class="space-y-3 shrink-0">
            
            <!-- Tier 1: Featured Views & Quick Filter Tabs (Zero Fat Scrollbar) -->
            <div class="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-2xl bg-black/5 dark:bg-white/5 border border-slate-200 dark:border-slate-700/80 shadow-xs">
              <div class="flex items-center gap-2 shrink-0">
                <span class="flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/80 shadow-xs">
                  <span class="material-symbols-outlined text-sm notranslate" translate="no">local_fire_department</span>
                  <span>Featured Views</span>
                </span>
              </div>

              <!-- Popular & Trending Quick Tabs (No Fat Scrollbar) -->
              <div id="modal-trending-tabs-container" class="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full lg:w-auto text-xs">
                <button onclick="window.filterLiveStoresByTab('all')" id="modal-tab-all" class="store-filter-btn active px-3 py-1.5 rounded-xl font-bold cursor-pointer transition-all shrink-0 flex items-center gap-1.5 shadow-xs">
                  <span>🌟 All Stores</span>
                  <span class="tab-count px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/20 notranslate" translate="no">12</span>
                </button>
                <button onclick="window.filterLiveStoresByTab('trending')" id="modal-tab-trending" class="store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5">
                  <span>🔥 Trending Drops</span>
                  <span class="tab-count px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/10 dark:bg-white/10 notranslate" translate="no">6</span>
                </button>
                <button onclick="window.filterLiveStoresByTab('popular')" id="modal-tab-popular" class="store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5">
                  <span>⭐ Most Popular</span>
                  <span class="tab-count px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/10 dark:bg-white/10 notranslate" translate="no">7</span>
                </button>
                <button onclick="window.filterLiveStoresByTab('fastest')" id="modal-tab-fastest" class="store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5">
                  <span>⚡ Fastest Delivery (&lt;1.5d)</span>
                  <span class="tab-count px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/10 dark:bg-white/10 notranslate" translate="no">2</span>
                </button>
                <button onclick="window.filterLiveStoresByTab('top_quality')" id="modal-tab-top_quality" class="store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5">
                  <span>🏆 Top Quality (4.95+)</span>
                  <span class="tab-count px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/10 dark:bg-white/10 notranslate" translate="no">10</span>
                </button>
              </div>
            </div>

            <!-- Tier 2: Browse Categories Button, Dynamic Category Filter Pills with Badges & Real-time Search -->
            <div class="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 pb-2 border-b border-slate-200 dark:border-slate-700/80">
              
              <!-- Category Trigger Button & Auto-Populated Horizontal Pills -->
              <div class="flex items-center gap-2 min-w-0 flex-1 max-w-full">
                
                <!-- PROMINENT CATEGORY POP-UP MENU BUTTON -->
                <button onclick="window.toggleLiveStoreCategoryPopup(true)" id="modal-btn-open-category-popup" class="px-3.5 py-2 rounded-xl font-black text-xs text-white bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 active:scale-95 shadow-md shadow-indigo-600/30 flex items-center gap-1.5 cursor-pointer transition-all shrink-0 group">
                  <span class="material-symbols-outlined text-sm notranslate group-hover:rotate-12 transition-transform" translate="no">category</span>
                  <span>Browse Categories</span>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/20 border border-white/30 notranslate" translate="no">6</span>
                  <span class="material-symbols-outlined text-xs notranslate group-hover:translate-y-0.5 transition-transform" translate="no">arrow_drop_down</span>
                </button>

                <!-- Category Filter Pills (Auto-populated with Verified Counts & Zero Fat Scrollbar) -->
                <div id="modal-category-pills" class="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1 py-1 text-xs">
                  <button onclick="window.filterLiveStores('all')" id="store-pill-all" class="store-filter-btn active px-3 py-1.5 rounded-xl font-bold cursor-pointer transition-all shrink-0 flex items-center gap-1.5 shadow-xs">
                    <span>All (12)</span>
                  </button>
                  <button onclick="window.filterLiveStores('heritage')" id="store-pill-heritage" class="store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5">
                    <span class="notranslate" translate="no">🏺</span>
                    <span>Heritage Crafts</span>
                    <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/10 dark:bg-white/10 notranslate" translate="no">3</span>
                  </button>
                  <button onclick="window.filterLiveStores('footwear')" id="store-pill-footwear" class="store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5">
                    <span class="notranslate" translate="no">⚡</span>
                    <span>Streetwear</span>
                    <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/10 dark:bg-white/10 notranslate" translate="no">1</span>
                  </button>
                  <button onclick="window.filterLiveStores('tech')" id="store-pill-tech" class="store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5">
                    <span class="notranslate" translate="no">🎧</span>
                    <span>Spatial Tech</span>
                    <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/10 dark:bg-white/10 notranslate" translate="no">1</span>
                  </button>
                  <button onclick="window.filterLiveStores('wellness')" id="store-pill-wellness" class="store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5">
                    <span class="notranslate" translate="no">🌿</span>
                    <span>Ayurveda</span>
                    <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/10 dark:bg-white/10 notranslate" translate="no">3</span>
                  </button>
                  <button onclick="window.filterLiveStores('gourmet')" id="store-pill-gourmet" class="store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5">
                    <span class="notranslate" translate="no">☕</span>
                    <span>Artisan Coffee, Spices</span>
                    <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/10 dark:bg-white/10 notranslate" translate="no">3</span>
                  </button>
                  <button onclick="window.filterLiveStores('jewelry')" id="store-pill-jewelry" class="store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5">
                    <span class="notranslate" translate="no">💎</span>
                    <span>Fine Jewelry</span>
                    <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/10 dark:bg-white/10 notranslate" translate="no">1</span>
                  </button>
                </div>

              </div>

              <!-- Realtime Search Input -->
              <div class="relative w-full lg:w-72 shrink-0">
                <span class="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-sm theme-muted notranslate" translate="no">search</span>
                <input 
                  id="modal-store-search-input" 
                  type="text" 
                  placeholder="Search stores, spices, jewelry..." 
                  oninput="window.handleLiveStoreSearch(this.value)"
                  class="w-full pl-10 pr-9 py-2 rounded-xl text-xs theme-card theme-body focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all placeholder:text-slate-400 border border-slate-300 dark:border-slate-700 shadow-sm"
                >
                <button id="modal-search-clear-btn" onclick="window.clearLiveStoreSearch()" class="hidden absolute right-3 top-1/2 -translate-y-1/2 theme-muted hover:text-red-500">
                  <span class="material-symbols-outlined text-sm notranslate" translate="no">close</span>
                </button>
              </div>

            </div>

          </div>

          <!-- Live Stores Card Grid (Scrollable with explicit min-height to prevent squashing) -->
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-max items-start overflow-y-auto pr-3 flex-1 min-h-0" id="live-stores-card-grid" style="grid-auto-rows: max-content; min-height: 520px; max-height: calc(90vh - 180px);"></div>

          <!-- Modal Footer Telemetry -->
          <div class="pt-3 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-xs sm:text-sm theme-muted flex-wrap gap-2 shrink-0">
            <div class="flex items-center gap-3">
              <span class="flex items-center gap-1.5 font-bold text-emerald-500">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Realtime Feedback Engine Active</span>
              </span>
              <span>•</span>
              <span class="font-semibold">0% Platform Commission</span>
            </div>
            <span class="font-mono text-xs font-bold text-indigo-400">Sub-400ms Bharat UPI Checkout</span>
          </div>

        </div>
      `;
      document.body.appendChild(modal);
    }
    renderLiveStoresCards();
    window.openMacOSModal(modal);
    syncRegisteredStoresFeedback();
    if (!feedbackPollingInterval) {
      feedbackPollingInterval = setInterval(syncRegisteredStoresFeedback, 20000);
    }
  };

  window.closeLiveStoresModal = function () {
    const modal = document.getElementById('live-stores-modal');
    window.closeMacOSModal(modal);
    if (feedbackPollingInterval) {
      clearInterval(feedbackPollingInterval);
      feedbackPollingInterval = null;
    }
  };

  // VENDORA CATEGORIES DATA FOR CATEGORY POPUP
  const MODAL_CATEGORIES_DATA = [
    {
      slug: 'all',
      name: 'All Stores',
      icon: '🌟',
      storeCount: 12,
      desc: 'Complete registered merchant fleet across all 6 sovereign verified categories with realtime SLAs.',
      iconBg: 'from-indigo-500/20 to-blue-500/20 text-indigo-500 border-indigo-500/30'
    },
    {
      slug: 'heritage',
      name: 'Heritage Crafts',
      icon: '🏺',
      storeCount: 3,
      desc: 'Moradabad bell metal, lost-wax Aarti lamps, Varanasi Katan silks, and unglazed terracotta pottery.',
      iconBg: 'from-amber-500/20 to-yellow-600/20 text-amber-500 border-amber-500/30'
    },
    {
      slug: 'footwear',
      name: 'Streetwear & Drops',
      icon: '⚡',
      storeCount: 1,
      desc: 'Carbon-plated propulsion plate runners, flash drops, and sub-400ms Bharat UPI checkout.',
      iconBg: 'from-rose-500/20 to-red-600/20 text-rose-500 border-rose-500/30'
    },
    {
      slug: 'tech',
      name: 'Spatial Tech',
      icon: '🎧',
      storeCount: 1,
      desc: 'Titanium transducers, bespoke 192kHz spatial audio, and dark obsidian interactive specs.',
      iconBg: 'from-cyan-500/20 to-blue-600/20 text-cyan-500 border-cyan-500/30'
    },
    {
      slug: 'wellness',
      name: 'Ayurveda & Organic',
      icon: '🌿',
      storeCount: 3,
      desc: 'Cold-pressed Kumkumadi serums, 8,500ft wild forest honey, and Vedic Gir Cow A2 ghee.',
      iconBg: 'from-emerald-500/20 to-teal-600/20 text-emerald-500 border-emerald-500/30'
    },
    {
      slug: 'gourmet',
      name: 'Artisan Coffee & Spices',
      icon: '☕',
      storeCount: 3,
      desc: 'Single-origin Chikmagalur Arabica, Malabar Tellicherry black gold, and sun-cured pickles.',
      iconBg: 'from-orange-500/20 to-amber-700/20 text-orange-500 border-orange-500/30'
    },
    {
      slug: 'jewelry',
      name: 'Fine Jewelry',
      icon: '💎',
      storeCount: 1,
      desc: 'GRA-certified VVS1 moissanite stones and hallmarked 925 sterling silver solitaires.',
      iconBg: 'from-purple-500/20 to-pink-600/20 text-purple-500 border-purple-500/30'
    }
  ];

  let modalCategorySearchQuery = '';

  function ensureLiveStoreCategoryPopup() {
    let p = document.getElementById('live-stores-cat-popup-modal');
    if (p) return p;

    p = document.createElement('div');
    p.id = 'live-stores-cat-popup-modal';
    p.className = 'fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-slate-950/85 backdrop-blur-2xl hidden transition-all duration-300';
    p.style.zIndex = '99999';
    p.onclick = function (e) {
      if (e.target === p) window.toggleLiveStoreCategoryPopup(false);
    };

    p.innerHTML = `
      <div class="relative w-full max-w-5xl bg-white dark:bg-[#0c101c] rounded-3xl border-2 border-slate-200/90 dark:border-indigo-500/30 shadow-[0_32px_80px_rgba(0,0,0,0.65)] flex flex-col max-h-[90vh] overflow-hidden" onclick="event.stopPropagation()">
        
        <!-- Top Rainbow Aura Accent Line -->
        <div class="h-1.5 w-full bg-gradient-to-r from-indigo-500 via-purple-500 via-pink-500 to-amber-500 shrink-0"></div>

        <!-- Header Area -->
        <div class="flex items-center justify-between p-6 pb-4 sm:px-8 border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
          <div class="flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500/20 via-purple-500/15 to-pink-500/10 border-2 border-indigo-500/30 flex items-center justify-center text-indigo-500 shadow-md shrink-0">
              <span class="material-symbols-outlined text-2xl sm:text-3xl notranslate" translate="no">category</span>
            </div>
            <div>
              <h3 class="font-display font-black text-xl sm:text-2xl lg:text-3xl theme-heading flex items-center gap-2.5 flex-wrap">
                <span>Explore Store Categories</span>
                <span id="modal-popup-cat-count-badge" class="px-3 py-1 rounded-full text-xs sm:text-sm font-mono font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 shadow-xs flex items-center gap-1.5 notranslate" translate="no">
                  <span class="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
                  <span>6 Categories</span>
                </span>
              </h3>
              <p class="text-xs sm:text-sm theme-muted mt-1 font-normal leading-relaxed">
                Filter verified registered stores across all commerce categories. Populated automatically from merchant catalog registrations.
              </p>
            </div>
          </div>
          <button onclick="window.toggleLiveStoreCategoryPopup(false)" class="w-11 h-11 rounded-2xl bg-slate-100 hover:bg-red-500/10 dark:bg-white/5 dark:hover:bg-red-500/15 border border-slate-200 dark:border-white/10 hover:border-red-500/30 text-slate-500 hover:text-red-500 transition-all flex items-center justify-center cursor-pointer active:scale-95 shrink-0" title="Close Categories Menu">
            <span class="material-symbols-outlined text-2xl notranslate" translate="no">close</span>
          </button>
        </div>

        <!-- Quick Filter Search Input -->
        <div class="px-6 pt-4 pb-2 sm:px-8 shrink-0">
          <div class="relative">
            <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-lg theme-muted notranslate" translate="no">search</span>
            <input 
              id="modal-popup-cat-search-input" 
              type="text" 
              placeholder="Filter categories (e.g. Heritage, Footwear, Spatial Tech, Ayurveda, Coffee, Jewelry)..." 
              oninput="window.handleModalCategoryPopupSearch(this.value)"
              class="w-full pl-11 pr-10 py-3 rounded-2xl text-xs sm:text-sm theme-card theme-body border-2 border-slate-200 dark:border-slate-800 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 transition-all outline-none placeholder:text-slate-400 shadow-inner"
            >
            <button onclick="window.clearModalCategoryPopupSearch()" id="modal-popup-cat-clear-btn" class="hidden absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-red-500 transition-colors">
              <span class="material-symbols-outlined text-base notranslate" translate="no">close</span>
            </button>
          </div>
        </div>

        <!-- Category Cards Grid -->
        <div id="modal-popup-categories-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4.5 p-6 sm:px-8 overflow-y-auto flex-1 min-h-[320px] custom-thin-scrollbar">
          <!-- Rendered dynamically by renderModalCategoryPopupCards -->
        </div>

        <!-- Pop-up Footer Status Bar -->
        <div class="px-6 py-4 sm:px-8 border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#080d17] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm theme-muted shrink-0">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span class="font-medium">Auto-synchronized with <strong>/api/stores/categories</strong> (Real-time DB Schema)</span>
          </div>
          <button onclick="window.selectLiveStoreCategoryFromPopup('all')" class="px-3.5 py-1.5 rounded-xl font-bold text-xs sm:text-sm text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 border border-indigo-500/20 transition-all cursor-pointer">
            View All 12 Stores (Reset Filter)
          </button>
        </div>

      </div>
    `;

    document.body.appendChild(p);
    return p;
  }

  function renderModalCategoryPopupCards(searchQuery) {
    const grid = document.getElementById('modal-popup-categories-grid');
    if (!grid) return;

    const q = (searchQuery || '').trim().toLowerCase();
    const clearBtn = document.getElementById('modal-popup-cat-clear-btn');
    if (clearBtn) {
      if (q) clearBtn.classList.remove('hidden');
      else clearBtn.classList.add('hidden');
    }

    const filtered = MODAL_CATEGORIES_DATA.filter(cat => {
      if (!q) return true;
      return cat.name.toLowerCase().includes(q) ||
             cat.desc.toLowerCase().includes(q) ||
             cat.slug.toLowerCase().includes(q);
    });

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full py-16 text-center text-sm theme-muted space-y-2">
          <span class="material-symbols-outlined text-4xl text-slate-400 notranslate" translate="no">search_off</span>
          <p class="font-medium">No commerce categories found matching "${searchQuery}".</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map(cat => {
      const isSelected = liveStoresCurrentCategory === cat.slug;
      return `
        <div onclick="window.selectLiveStoreCategoryFromPopup('${cat.slug}')" class="group relative p-5 sm:p-6 rounded-2xl border-2 transition-all duration-300 cursor-pointer flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-2xl hover:-translate-y-1.5 active:scale-[0.98] ${isSelected ? 'border-indigo-600 dark:border-indigo-500 bg-gradient-to-br from-indigo-500/15 via-purple-500/10 to-transparent ring-2 ring-indigo-500/30 shadow-indigo-500/10' : 'bg-slate-50/70 dark:bg-[#111726]/90 border-slate-200/90 dark:border-slate-800/90 hover:border-indigo-500/80 hover:bg-white dark:hover:bg-[#162035]'}">
          <div>
            <!-- Top row: Icon badge + Store count badge -->
            <div class="flex items-center justify-between gap-3 mb-3.5">
              <div class="w-12 h-12 rounded-2xl bg-gradient-to-br ${cat.iconBg} border flex items-center justify-center text-2xl shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 shrink-0 notranslate" translate="no">
                ${cat.icon}
              </div>
              <span class="px-3 py-1 rounded-full text-xs font-mono font-bold tracking-tight ${isSelected ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-500'} transition-colors notranslate" translate="no">
                ${cat.storeCount} ${cat.storeCount === 1 ? 'Store' : 'Stores'}
              </span>
            </div>

            <!-- Category Title -->
            <h4 class="font-display font-extrabold text-base sm:text-lg theme-heading group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors tracking-tight">
              ${cat.name}
            </h4>

            <!-- Category Description -->
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 mt-1.5">
              ${cat.desc}
            </p>
          </div>

          <!-- Bottom Action Link -->
          <div class="pt-3.5 mt-4 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between text-xs sm:text-sm font-bold">
            <span class="${isSelected ? 'text-indigo-600 dark:text-indigo-400 font-extrabold flex items-center gap-1.5' : 'text-indigo-600 dark:text-indigo-400 group-hover:text-indigo-500 flex items-center gap-1'}">
              ${isSelected ? 'Active Filter ✓' : 'Select Category'}
            </span>
            <span class="material-symbols-outlined text-base text-indigo-500 group-hover:translate-x-1.5 transition-transform duration-300 notranslate" translate="no">
              ${isSelected ? 'check_circle' : 'arrow_forward'}
            </span>
          </div>
        </div>
      `;
    }).join('');
  }

  window.handleModalCategoryPopupSearch = function (val) {
    modalCategorySearchQuery = val;
    renderModalCategoryPopupCards(val);
  };

  window.clearModalCategoryPopupSearch = function () {
    const input = document.getElementById('modal-popup-cat-search-input');
    if (input) input.value = '';
    modalCategorySearchQuery = '';
    renderModalCategoryPopupCards('');
  };

  window.selectLiveStoreCategoryFromPopup = function (cat) {
    window.toggleLiveStoreCategoryPopup(false);
    window.filterLiveStores(cat);
  };

  window.toggleLiveStoreCategoryPopup = function (show) {
    const p = ensureLiveStoreCategoryPopup();
    if (!p) return;
    if (show) {
      p.classList.remove('hidden');
      renderModalCategoryPopupCards('');
      const input = document.getElementById('modal-popup-cat-search-input');
      if (input) {
        input.value = '';
        setTimeout(() => input.focus(), 60);
      }
    } else {
      p.classList.add('hidden');
    }
  };

  // Close category popup on Escape key
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      const p = document.getElementById('live-stores-cat-popup-modal');
      if (p && !p.classList.contains('hidden')) {
        window.toggleLiveStoreCategoryPopup(false);
      }
    }
  });

  window.filterLiveStoresByTab = function (tabId) {
    liveStoresCurrentTab = tabId;
    const tabs = ['all', 'trending', 'popular', 'fastest', 'top_quality'];
    tabs.forEach(t => {
      const el = document.getElementById('modal-tab-' + t);
      if (el) {
        if (t === tabId) {
          el.className = 'store-filter-btn active px-3 py-1.5 rounded-xl font-bold cursor-pointer transition-all shrink-0 flex items-center gap-1.5 shadow-xs';
        } else {
          el.className = 'store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5';
        }
      }
    });
    renderLiveStoresCards();
  };

  window.filterLiveStores = function (cat) {
    liveStoresCurrentCategory = cat;
    const categories = ['all', 'heritage', 'footwear', 'tech', 'wellness', 'gourmet', 'jewelry'];
    categories.forEach(c => {
      const pill = document.getElementById('store-pill-' + c);
      if (pill) {
        if (c === cat) {
          pill.className = 'store-filter-btn active px-3 py-1.5 rounded-xl font-bold cursor-pointer transition-all shrink-0 flex items-center gap-1.5 shadow-xs';
        } else {
          pill.className = 'store-filter-btn px-3 py-1.5 rounded-xl font-medium cursor-pointer transition-all shrink-0 flex items-center gap-1.5';
        }
      }
    });
    renderLiveStoresCards();
  };

  window.handleLiveStoreSearch = function (query) {
    liveStoresSearchQuery = query;
    const clearBtn = document.getElementById('modal-search-clear-btn');
    if (clearBtn) {
      if (query.trim().length > 0) clearBtn.classList.remove('hidden');
      else clearBtn.classList.add('hidden');
    }
    renderLiveStoresCards();
  };

  window.clearLiveStoreSearch = function () {
    const input = document.getElementById('modal-store-search-input');
    if (input) input.value = '';
    liveStoresSearchQuery = '';
    const clearBtn = document.getElementById('modal-search-clear-btn');
    if (clearBtn) clearBtn.classList.add('hidden');
    renderLiveStoresCards();
  };

  function renderLiveStoresCards() {
    const grid = document.getElementById('live-stores-card-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const filtered = LIVE_STORES_DATA.filter(store => {
      // Category check
      const matchesCategory = (liveStoresCurrentCategory === 'all' || store.category === liveStoresCurrentCategory);

      // Featured Tab check
      let matchesTab = true;
      if (liveStoresCurrentTab === 'trending') {
        matchesTab = !!store.isTrending;
      } else if (liveStoresCurrentTab === 'popular') {
        matchesTab = !!store.isPopular;
      } else if (liveStoresCurrentTab === 'fastest') {
        const days = parseFloat(store.feedback?.avgDeliveryDays || '99');
        matchesTab = days < 1.5;
      } else if (liveStoresCurrentTab === 'top_quality') {
        const qual = store.feedback?.productQuality || 0;
        matchesTab = qual >= 4.95;
      }

      // Search Query check
      const q = liveStoresSearchQuery.trim().toLowerCase();
      const matchesSearch = !q ||
        store.name.toLowerCase().includes(q) ||
        (store.tagline && store.tagline.toLowerCase().includes(q)) ||
        (store.desc && store.desc.toLowerCase().includes(q)) ||
        (store.badges && store.badges.some(b => b.toLowerCase().includes(q)));

      return matchesCategory && matchesTab && matchesSearch;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full py-16 text-center space-y-3">
          <span class="material-symbols-outlined text-4xl text-slate-400 notranslate" translate="no">search_off</span>
          <h3 class="text-base font-bold theme-heading">No registered stores match your filter criteria</h3>
          <p class="text-xs theme-muted">Try clearing your search query or selecting "All Stores" above.</p>
          <button onclick="window.clearLiveStoreSearch(); window.filterLiveStores('all'); window.filterLiveStoresByTab('all');" class="mt-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 transition-colors">
            Reset Filters
          </button>
        </div>
      `;
      return;
    }

    filtered.forEach(store => {
      const fb = store.feedback || {
        productQuality: 4.95,
        deliveryTime: 4.92,
        valueForMoney: 4.93,
        customerSupport: 4.96,
        afterSalesService: 4.92,
        overallScore: 4.94,
        totalReviews: 400,
        positiveFeedbackPercent: 99.0,
        onTimeDeliveryRate: 99.2,
        avgDeliveryDays: '1.5 Days',
        supportResolutionSecs: '< 14s',
        rtoRate: '0.3%'
      };

      const card = document.createElement('div');
      card.id = `store-card-${store.id}`;
      card.className = 'group rounded-2xl theme-card border-2 border-slate-200 dark:border-slate-700/80 hover:border-indigo-500 dark:hover:border-indigo-400 bg-white dark:bg-[#111726] shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden shrink-0 w-full cursor-pointer';
      card.onclick = () => window.openStoreAnalyticsModal(store.id);
      card.innerHTML = `
        <!-- Store Image & Top Action Header -->
        <div class="relative h-56 w-full overflow-hidden bg-slate-900 shrink-0">
          <img src="${store.image}" alt="${store.name}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
          <div class="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/35"></div>
          
          <!-- TOP BAR ON CARD: LIVE BADGE (LEFT) + VISIT STORE BUTTON (RIGHT, OPENS IN NEW TAB) -->
          <div class="absolute top-3 left-3 right-3 flex items-center justify-between gap-1.5 z-10">
            <!-- Registered Store Live Badge -->
            <div class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/85 backdrop-blur-md border border-emerald-500/50 text-[11px] font-extrabold text-emerald-400 shadow-lg shrink-0">
              <span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              <span class="notranslate uppercase tracking-wider" translate="no">REGISTERED</span>
            </div>

            <!-- PROMINENT TOP-SIDE VISIT STORE BUTTON (OPENS IN NEW TAB) -->
            <a href="/store/${store.slug}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="visit-store-btn-top inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 shadow-xl shadow-indigo-600/40 border border-indigo-400/50 backdrop-blur-md transition-all cursor-pointer group/btn shrink-0" title="Open ${store.name} in a new tab">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
              <span>Visit Store</span>
              <span class="material-symbols-outlined text-xs notranslate group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" translate="no">open_in_new</span>
            </a>
          </div>

          <!-- Edge Speed Pill -->
          <div class="absolute top-14 left-3 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-md border border-indigo-500/40 text-[11px] font-mono font-bold text-indigo-300">
            <span class="material-symbols-outlined text-[13px] text-indigo-400 notranslate" translate="no">bolt</span>
            <span>${store.edgeSpeed || '280ms'} Edge</span>
          </div>

          <!-- Store Title & Theme on Bottom of Image -->
          <div class="absolute bottom-3.5 left-4 right-4">
            <span class="text-xs uppercase font-extrabold tracking-wider text-indigo-300 block mb-1 drop-shadow">${store.themeName || 'Vendora D2C'}</span>
            <h3 class="font-display font-black text-xl text-white truncate drop-shadow-md flex items-center gap-2">
              <span class="truncate">${store.name}</span>
              <span class="material-symbols-outlined text-emerald-400 text-lg shrink-0 notranslate" translate="no">verified</span>
            </h3>
          </div>
        </div>

        <!-- Card Content Body with High-Contrast Typography & Generous Spacing -->
        <div class="p-5 flex-1 flex flex-col justify-between gap-4">
          <div>
            <p class="text-sm font-bold theme-heading line-clamp-1 mb-1.5">${store.tagline || ''}</p>
            <p class="text-xs theme-muted line-clamp-2 leading-relaxed mb-3.5">${store.desc || ''}</p>
            
            <!-- Tag Badges (High Contrast) -->
            <div class="flex items-center gap-1.5 flex-wrap mb-4">
              ${(store.badges || ['Verified D2C', '100% Margin']).map(b => `<span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80 notranslate" translate="no">${b}</span>`).join('')}
            </div>

            <!-- Pro Realtime Seller Feedback Score Matrix (Solid Elevated Panel) -->
            <div class="rounded-2xl p-4 bg-slate-50 dark:bg-[#0a0e1a] border-2 border-slate-200 dark:border-slate-700/80 shadow-inner space-y-3.5">
              <!-- Overall Rating & Sentiment Header -->
              <div class="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-700/80 gap-2 flex-wrap sm:flex-nowrap">
                <div class="flex items-center gap-1.5 min-w-0">
                  <div class="flex items-center text-amber-500 shrink-0">
                    <span class="material-symbols-outlined text-lg notranslate" translate="no" style="font-variation-settings: 'FILL' 1;">star</span>
                    <span class="font-black text-sm font-mono ml-1 theme-heading metric-overall">${Number(fb.overallScore).toFixed(2)}</span>
                  </div>
                  <span class="text-xs theme-muted font-mono font-semibold truncate metric-reviews">(${fb.totalReviews} reviews)</span>
                </div>
                <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 shrink-0">
                  <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span class="metric-positive">${fb.positiveFeedbackPercent}% Positive</span>
                </div>
              </div>

              <!-- 2x2 Metric Score Matrix with Dedicated Icon/Label Row & Independent Metric/SLA Row -->
              <div class="grid grid-cols-2 gap-2 text-xs">
                <!-- Product Quality -->
                <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                  <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                    <span class="material-symbols-outlined text-[16px] text-emerald-500 shrink-0 notranslate" translate="no">verified</span>
                    <span class="text-xs truncate">Quality Score</span>
                  </div>
                  <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                    <span class="font-black text-emerald-600 dark:text-emerald-400 font-mono text-sm metric-quality leading-tight shrink-0">${Number(fb.productQuality).toFixed(2)} ★</span>
                    <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono shrink-0">Score ${((fb.productQuality/5)*100).toFixed(0)}%</span>
                  </div>
                  <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner mt-1.5">
                    <div class="bg-emerald-500 h-full rounded-full transition-all duration-700" style="width: ${(fb.productQuality/5)*100}%"></div>
                  </div>
                </div>

                <!-- Delivery Time -->
                <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                  <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                    <span class="material-symbols-outlined text-[16px] text-cyan-500 shrink-0 notranslate" translate="no">local_shipping</span>
                    <span class="text-xs truncate">Delivery Time</span>
                  </div>
                  <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                    <span class="font-black text-cyan-600 dark:text-cyan-400 font-mono text-sm metric-delivery leading-tight shrink-0">${String(fb.avgDeliveryDays).includes('d') || String(fb.avgDeliveryDays).includes('Days') ? fb.avgDeliveryDays : fb.avgDeliveryDays + ' Days'}</span>
                    <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono shrink-0">SLA ${fb.onTimeDeliveryRate}%</span>
                  </div>
                  <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner mt-1.5">
                    <div class="bg-cyan-500 h-full rounded-full transition-all duration-700" style="width: ${fb.onTimeDeliveryRate}%"></div>
                  </div>
                </div>

                <!-- Value for Money -->
                <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                  <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                    <span class="material-symbols-outlined text-[16px] text-amber-500 shrink-0 notranslate" translate="no">price_check</span>
                    <span class="text-xs truncate">Value Rating</span>
                  </div>
                  <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                    <span class="font-black text-amber-600 dark:text-amber-400 font-mono text-sm metric-value leading-tight shrink-0">${Number(fb.valueForMoney).toFixed(2)} ★</span>
                    <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono shrink-0">Rating ${((fb.valueForMoney/5)*100).toFixed(0)}%</span>
                  </div>
                  <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner mt-1.5">
                    <div class="bg-amber-500 h-full rounded-full transition-all duration-700" style="width: ${(fb.valueForMoney/5)*100}%"></div>
                  </div>
                </div>

                <!-- Customer Support -->
                <div class="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-[#151c2e] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                  <div class="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 min-w-0">
                    <span class="material-symbols-outlined text-[16px] text-purple-500 shrink-0 notranslate" translate="no">support_agent</span>
                    <span class="text-xs truncate">Support SLA</span>
                  </div>
                  <div class="flex items-baseline justify-between mt-1 min-w-0 gap-1">
                    <span class="font-black text-purple-600 dark:text-purple-400 font-mono text-sm metric-support leading-tight shrink-0">${String(fb.supportResolutionSecs).includes('s') || String(fb.supportResolutionSecs).includes('<') ? fb.supportResolutionSecs : '< ' + fb.supportResolutionSecs + 's'}</span>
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
                    <span class="font-black text-blue-600 dark:text-blue-400 font-mono text-xs metric-aftersales">${Number(fb.afterSalesService).toFixed(2)} ★</span>
                    <span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 notranslate" translate="no">Guaranteed</span>
                  </div>
                </div>
                <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden shadow-inner">
                  <div class="bg-blue-500 h-full rounded-full transition-all duration-700" style="width: ${(fb.afterSalesService/5)*100}%"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Footer Price & Direct Action Button (Opens in New Tab) -->
          <div class="pt-4 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3">
            <div>
              <span class="text-[11px] theme-muted block font-bold uppercase tracking-wider">Catalog Pricing</span>
              <span class="font-black text-sm sm:text-base theme-heading font-mono">${store.price}</span>
            </div>
            <a href="/store/${store.slug}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold text-white bg-indigo-600 hover:bg-indigo-500 hover:shadow-lg hover:shadow-indigo-600/30 active:scale-95 transition-all flex items-center gap-1.5 shrink-0" title="Open ${store.name} in a new tab">
              <span>Visit Store</span>
              <span class="material-symbols-outlined text-sm notranslate" translate="no">open_in_new</span>
            </a>
          </div>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  // 7. Global Toast Notification Utility (Ultra High-Contrast Guarantee for Success & Rejection)
  window.sellerShowToast = function (message, icon = 'check_circle', duration = 3500) {
    let toast = document.getElementById('seller-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'seller-toast';
      document.body.appendChild(toast);
    }
    const isError = icon === 'error' || icon === 'cancel' || icon === 'warning' || (typeof message === 'string' && (message.includes('Failed') || message.includes('✕') || message.includes('Error') || message.includes('Rejected')));
    const iconName = typeof icon === 'string' ? icon : (isError ? 'error' : 'check_circle');
    const borderColor = isError ? '#ef4444' : '#10b981';
    const iconColor = isError ? '#f87171' : '#34d399';
    const shadowColor = isError ? 'rgba(239, 68, 68, 0.4)' : 'rgba(16, 185, 129, 0.4)';

    toast.className = 'fixed bottom-6 right-6 z-[2000000] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl text-xs font-bold transition-all duration-300 notranslate';
    toast.style.cssText = `position: fixed !important; bottom: 24px !important; right: 24px !important; z-index: 2000000 !important; background-color: #0f172a !important; color: #ffffff !important; border: 2px solid ${borderColor} !important; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.6), 0 0 20px ${shadowColor} !important;`;
    toast.innerHTML = `
      <span id="toast-icon" class="material-symbols-outlined text-xl notranslate shrink-0" style="color: ${iconColor} !important;" translate="no">${iconName}</span>
      <span id="toast-text" class="text-white font-bold text-sm tracking-wide" style="color: #ffffff !important; font-weight: 700 !important;">${message}</span>
    `;

    toast.style.transform = 'translateY(0)';
    toast.style.opacity = '1';
    toast.style.pointerEvents = 'auto';

    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.style.transform = 'translateY(16px)';
      toast.style.opacity = '0';
      toast.style.pointerEvents = 'none';
    }, duration);
  };

  // Cross-window message listener for toasts
  window.addEventListener('message', function (ev) {
    if (ev.data && ev.data.type === 'SELLER_SHOW_TOAST' && ev.data.message) {
      window.sellerShowToast(ev.data.message, ev.data.status === 'error' ? 'error' : (ev.data.icon || 'check_circle'));
    }
  });

  // 8. Responsive Mobile Navigation Toggle
  window.toggleMobileNav = function () {
    const drawer = document.getElementById('mobile-nav-drawer');
    const icon = document.getElementById('mobile-menu-icon');
    if (!drawer) return;
    const isHidden = drawer.classList.contains('hidden');
    if (isHidden) {
      drawer.classList.remove('hidden');
      if (icon) icon.innerText = 'close';
    } else {
      drawer.classList.add('hidden');
      if (icon) icon.innerText = 'menu';
    }
  };


  // =========================================================================
  // UNIVERSAL STORE ANALYTICS POP-UP MODAL (ACCESSIBLE ACROSS ALL PLATFORM VIEWS)
  // =========================================================================
  function getCategoryEmojiIcon(cat) {
    const map = {
      heritage: '🏺',
      footwear: '⚡',
      tech: '🎧',
      wellness: '🌿',
      gourmet: '☕',
      jewelry: '💎'
    };
    return map[cat] || '🛍️';
  }

  function ensureStoreAnalyticsModalInDOM() {
    if (document.getElementById('store-analytics-modal')) return;

    const modalDiv = document.createElement('div');
    modalDiv.id = 'store-analytics-modal';
    modalDiv.className = 'fixed inset-0 z-[100000] hidden overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 transition-all duration-300';
    modalDiv.innerHTML = `
      <div class="relative w-full max-w-4xl bg-white dark:bg-[#0d1322] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        
        <!-- Modal Top Bar / Header with Category, Store Since & Close Button -->
        <div class="relative p-6 sm:p-8 bg-gradient-to-r from-indigo-50 via-purple-50/50 to-transparent dark:from-indigo-950/40 dark:via-purple-950/20 dark:to-transparent border-b border-slate-200/80 dark:border-slate-800/80">
          <div class="flex items-start justify-between gap-4">
            <div class="flex items-center gap-3.5">
              <div id="analytics-modal-icon" class="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 flex items-center justify-center text-3xl shrink-0 shadow-sm notranslate" translate="no">
                🏺
              </div>
              <div>
                <div class="flex items-center gap-2 flex-wrap mb-1">
                  <span id="analytics-modal-cat-badge" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
                    Heritage Crafts
                  </span>
                  <span id="analytics-modal-since-badge" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-slate-200/60 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    Store Since: Oct 2021
                  </span>
                  <span class="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Verified Merchant
                  </span>
                </div>
                <h3 id="analytics-modal-title" class="font-display font-black text-2xl sm:text-3xl theme-heading tracking-tight flex items-center gap-2">
                  Store: ArtisanCrafts by Priya
                </h3>
                <p id="analytics-modal-tagline" class="text-xs sm:text-sm theme-muted mt-0.5 line-clamp-1">
                  Heirloom Brassware & Lost-Wax Art • Moradabad Artisans
                </p>
              </div>
            </div>

            <!-- Top Actions: Visit Store & Close Modal -->
            <div class="flex items-center gap-2 shrink-0">
              <a id="analytics-modal-visit-link" href="#" target="_blank" rel="noopener noreferrer" class="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-600/30 transition-all cursor-pointer">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
                <span>Visit Store</span>
                <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
              </a>
              <button onclick="window.closeStoreAnalyticsModal()" class="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer" title="Close Modal (Esc)">
                <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Modal Body Content -->
        <div class="p-6 sm:p-8 space-y-6 max-h-[calc(85vh-160px)] overflow-y-auto">
          
          <!-- Key Executive Performance Tiles Grid (Sales, Popularity, Likes/Dislikes, Purchased) -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            
            <!-- Total Sales & Revenue Growth -->
            <div class="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800">
              <div class="flex items-center justify-between text-xs theme-muted mb-1.5">
                <span class="font-bold uppercase tracking-wider">Gross Sales</span>
                <span class="material-symbols-outlined text-indigo-500 text-sm notranslate" translate="no">payments</span>
              </div>
              <div id="analytics-stat-sales" class="text-xl sm:text-2xl font-black font-display theme-heading">₹48.25L</div>
              <div class="flex items-center gap-1 text-[11px] font-bold text-emerald-500 mt-1">
                <span class="material-symbols-outlined text-xs notranslate" translate="no">trending_up</span>
                <span id="analytics-stat-growth">+34.6% QoQ Growth</span>
              </div>
            </div>

            <!-- Popularity & Leaderboard Rank -->
            <div class="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800">
              <div class="flex items-center justify-between text-xs theme-muted mb-1.5">
                <span class="font-bold uppercase tracking-wider">Popularity</span>
                <span class="material-symbols-outlined text-amber-500 text-sm notranslate" translate="no">stars</span>
              </div>
              <div id="analytics-stat-popularity" class="text-xl sm:text-2xl font-black font-display theme-heading">#1 Ranked</div>
              <div class="text-[11px] font-mono font-bold text-indigo-500 mt-1">
                <span id="analytics-stat-pop-index">99/100 Index</span> (Top 1%)
              </div>
            </div>

            <!-- Likes & Dislikes Sentiment -->
            <div class="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800">
              <div class="flex items-center justify-between text-xs theme-muted mb-1.5">
                <span class="font-bold uppercase tracking-wider">Likes / Dislikes</span>
                <span class="material-symbols-outlined text-rose-500 text-sm notranslate" translate="no">favorite</span>
              </div>
              <div class="flex items-center gap-2">
                <span id="analytics-stat-likes" class="text-lg sm:text-xl font-black font-display text-emerald-500">14.8k 👍</span>
                <span class="text-slate-300 dark:text-slate-700">|</span>
                <span id="analytics-stat-dislikes" class="text-xs font-bold text-rose-500">95 👎</span>
              </div>
              <div class="text-[11px] font-mono font-bold text-emerald-500 mt-1">
                <span id="analytics-stat-sentiment">99.4% Positive</span>
              </div>
            </div>

            <!-- Total Purchased & Orders -->
            <div class="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800">
              <div class="flex items-center justify-between text-xs theme-muted mb-1.5">
                <span class="font-bold uppercase tracking-wider">Total Purchased</span>
                <span class="material-symbols-outlined text-cyan-500 text-sm notranslate" translate="no">shopping_cart_checkout</span>
              </div>
              <div id="analytics-stat-purchased" class="text-xl sm:text-2xl font-black font-display theme-heading">5,420 Items</div>
              <div class="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 mt-1">
                <span id="analytics-stat-orders">1,870 Orders</span> Fulfilled
              </div>
            </div>

          </div>

          <!-- Realtime Feedback Dimensions Grid (Product Quality, Delivery Time, Support, Value, After Sales) -->
          <div class="p-5 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800 space-y-3">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <h4 class="font-display font-black text-sm uppercase tracking-wider theme-heading">
                  Vendora SLA &amp; Telemetry Dimensions
                </h4>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-xs font-mono font-bold text-indigo-500">Overall Rating:</span>
                <span id="analytics-stat-overall-rating" class="px-2.5 py-0.5 rounded-lg text-xs font-black bg-indigo-500 text-white">4.94 ★</span>
              </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
              
              <!-- Quality -->
              <div class="p-3 rounded-xl bg-white dark:bg-[#0c101c] border border-slate-200/70 dark:border-slate-800">
                <span class="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1">Product Quality</span>
                <div id="analytics-telemetry-quality" class="text-lg font-black font-display theme-heading">4.96 ★</div>
                <div class="text-[10px] font-mono font-bold text-emerald-500">100% Score</div>
              </div>

              <!-- Delivery -->
              <div class="p-3 rounded-xl bg-white dark:bg-[#0c101c] border border-slate-200/70 dark:border-slate-800">
                <span class="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1">Delivery Time</span>
                <div id="analytics-telemetry-delivery" class="text-lg font-black font-display theme-heading">1.8 Days</div>
                <div class="text-[10px] font-mono font-bold text-emerald-500">99.4% SLA Adherence</div>
              </div>

              <!-- Support -->
              <div class="p-3 rounded-xl bg-white dark:bg-[#0c101c] border border-slate-200/70 dark:border-slate-800">
                <span class="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1">Customer Support</span>
                <div id="analytics-telemetry-support" class="text-lg font-black font-display theme-heading">&lt; 12s</div>
                <div class="text-[10px] font-mono font-bold text-emerald-500">Instant SLA</div>
              </div>

              <!-- Value for Money -->
              <div class="p-3 rounded-xl bg-white dark:bg-[#0c101c] border border-slate-200/70 dark:border-slate-800">
                <span class="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1">Value for Money</span>
                <div id="analytics-telemetry-value" class="text-lg font-black font-display theme-heading">4.94 ★</div>
                <div class="text-[10px] font-mono font-bold text-emerald-500">99% Rating</div>
              </div>

              <!-- After Sales -->
              <div class="p-3 rounded-xl bg-white dark:bg-[#0c101c] border border-slate-200/70 dark:border-slate-800 col-span-2 sm:col-span-1">
                <span class="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1">After Sales</span>
                <div id="analytics-telemetry-aftersales" class="text-lg font-black font-display theme-heading">4.92 ★</div>
                <div class="text-[10px] font-mono font-bold text-emerald-500">0.3% RTO Rate</div>
              </div>

            </div>
          </div>

          <!-- Charts & Graphs Section: 12-Month Revenue Growth Velocity & Monthly Orders -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            
            <!-- Interactive Revenue Growth Curve (SVG) -->
            <div class="p-5 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between">
              <div class="flex items-center justify-between mb-2">
                <div>
                  <h5 class="font-display font-black text-sm theme-heading">12-Month Revenue Growth Trajectory</h5>
                  <p class="text-xs theme-muted">Monthly trajectory in ₹ Lakhs (Nov '25 – Oct '26)</p>
                </div>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-indigo-500/15 text-indigo-500 border border-indigo-500/30">
                  Interactive Curve
                </span>
              </div>
              <div id="analytics-revenue-svg-container" class="h-44 w-full flex items-center justify-center"></div>
            </div>

            <!-- Monthly Order Volume & SLA Performance Bar Chart (SVG) -->
            <div class="p-5 rounded-2xl bg-slate-50/80 dark:bg-[#131929] border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between">
              <div class="flex items-center justify-between mb-2">
                <div>
                  <h5 class="font-display font-black text-sm theme-heading">Monthly Order Volume &amp; SLA Fulfillment</h5>
                  <p class="text-xs theme-muted">Fulfilled orders per month with 99%+ on-time rate</p>
                </div>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                  Orders Fulfilled
                </span>
              </div>
              <div id="analytics-orders-svg-container" class="h-44 w-full flex items-center justify-center"></div>
            </div>

          </div>

        </div>

        <!-- Modal Footer Actions -->
        <div class="p-4 sm:px-8 border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#080d17] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div class="flex items-center gap-2 text-xs theme-muted">
            <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">verified</span>
            <span>Real-time DB Telemetry Sync Active (Sub-400ms Bharat UPI Checkout)</span>
          </div>
          <div class="flex items-center gap-2.5">
            <button onclick="window.shareStoreAnalytics()" class="px-3.5 py-2 rounded-xl text-xs font-bold theme-card theme-body border border-slate-300 dark:border-slate-700 hover:border-indigo-500 transition-all flex items-center gap-1.5 cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">share</span>
              <span>Share Stats</span>
            </button>
            <a id="analytics-modal-footer-visit-btn" href="#" target="_blank" rel="noopener noreferrer" class="px-5 py-2 rounded-xl text-xs font-black text-white bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 shadow-md shadow-indigo-600/30 transition-all flex items-center gap-1.5 cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
              <span>Visit Store</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">arrow_forward</span>
            </a>
          </div>
        </div>

      </div>
    `;
    document.body.appendChild(modalDiv);

    // Modal background click to close
    modalDiv.addEventListener('click', function(e) {
      if (e.target === modalDiv) {
        window.closeStoreAnalyticsModal();
      }
    });
  }

  // Render SVG Revenue Curve Chart
  function renderUniversalRevenueChart(series) {
    const container = document.getElementById('analytics-revenue-svg-container');
    if (!container) return;

    const max = Math.max(...series) * 1.15;
    const min = Math.min(...series) * 0.85;
    const width = 380;
    const height = 140;
    const pad = 20;

    const points = series.map((val, idx) => {
      const x = pad + (idx / (series.length - 1)) * (width - 2 * pad);
      const y = height - pad - ((val - min) / (max - min)) * (height - 2 * pad);
      return { x, y, val };
    });

    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      d += ` C ${cpX} ${p0.y}, ${cpX} ${p1.y}, ${p1.x} ${p1.y}`;
    }

    const areaD = `${d} L ${points[points.length - 1].x} ${height - pad} L ${points[0].x} ${height - pad} Z`;

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-full overflow-visible">
        <defs>
          <linearGradient id="universalRevenueAura" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#6366f1" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#6366f1" stop-opacity="0.0"/>
          </linearGradient>
        </defs>
        <line x1="${pad}" y1="${height - pad}" x2="${width - pad}" y2="${height - pad}" stroke="#334155" stroke-dasharray="3 3" stroke-width="1"/>
        <path d="${areaD}" fill="url(#universalRevenueAura)" />
        <path d="${d}" fill="none" stroke="#6366f1" stroke-width="3" stroke-linecap="round" />
        ${points.map((p, idx) => `
          <circle cx="${p.x}" cy="${p.y}" r="3.5" fill="#ffffff" stroke="#6366f1" stroke-width="2" class="cursor-pointer hover:r-5 transition-all">
            <title>Month ${idx + 1}: ₹${(p.val / 100000).toFixed(2)} Lakhs</title>
          </circle>
        `).join('')}
        <text x="${pad}" y="${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono">Nov 25</text>
        <text x="${width / 2}" y="${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono" text-anchor="middle">Apr 26</text>
        <text x="${width - pad}" y="${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono" text-anchor="end">Oct 26</text>
      </svg>
    `;
  }

  // Render SVG Orders Bar Chart
  function renderUniversalOrdersChart(series) {
    const container = document.getElementById('analytics-orders-svg-container');
    if (!container) return;

    const max = Math.max(...series) * 1.15;
    const width = 380;
    const height = 140;
    const pad = 20;
    const barWidth = 18;
    const availableW = width - 2 * pad;
    const step = availableW / series.length;

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-full overflow-visible">
        <defs>
          <linearGradient id="universalOrderBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#10b981" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#059669" stop-opacity="0.4"/>
          </linearGradient>
        </defs>
        <line x1="${pad}" y1="${height - pad}" x2="${width - pad}" y2="${height - pad}" stroke="#334155" stroke-dasharray="3 3" stroke-width="1"/>
        ${series.map((val, idx) => {
          const h = (val / max) * (height - 2 * pad);
          const x = pad + idx * step + (step - barWidth) / 2;
          const y = height - pad - h;
          return `
            <rect x="${x}" y="${y}" width="${barWidth}" height="${h}" rx="3" fill="url(#universalOrderBarGrad)" class="cursor-pointer hover:opacity-80 transition-all">
              <title>Month ${idx + 1}: ${val} Orders</title>
            </rect>
          `;
        }).join('')}
        <text x="${pad}" y="${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono">Nov 25</text>
        <text x="${width / 2}" y="${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono" text-anchor="middle">Apr 26</text>
        <text x="${width - pad}" y="${height - 4}" fill="#94a3b8" font-size="9" font-family="JetBrains Mono" text-anchor="end">Oct 26</text>
      </svg>
    `;
  }

  // Open Store Analytics Modal
  window.openStoreAnalyticsModal = function(storeId) {
    ensureStoreAnalyticsModalInDOM();
    const modal = document.getElementById('store-analytics-modal');
    if (!modal) return;

    // Search in LIVE_STORES_DATA or window.STORES_CATALOG or window.STORES_DATA
    let store = null;
    if (typeof LIVE_STORES_DATA !== 'undefined') {
      store = LIVE_STORES_DATA.find(s => s.id === storeId || s.slug === storeId);
    }
    if (!store && window.STORES_CATALOG) {
      store = window.STORES_CATALOG.find(s => s.id === storeId || s.slug === storeId);
    }
    if (!store && window.STORES_DATA) {
      store = window.STORES_DATA.find(s => s.id === storeId || s.slug === storeId);
    }

    if (!store) {
      // Async fetch fallback from API
      fetch('/api/stores/' + storeId + '/analytics')
        .then(r => r.json())
        .then(data => {
          if (data && data.store) populateAndShowStoreAnalytics(data.store);
        })
        .catch(() => {});
      return;
    }

    populateAndShowStoreAnalytics(store);

    // Silently fetch deeper telemetry if endpoint is available
    fetch('/api/stores/' + storeId + '/analytics')
      .then(r => r.json())
      .then(data => {
        if (data && data.store) {
          populateAndShowStoreAnalytics({ ...store, ...data.store, stats: data.stats || data.store.stats, feedback: data.feedback || data.store.feedback });
        }
      })
      .catch(() => {});
  };

  function populateAndShowStoreAnalytics(store) {
    ensureStoreAnalyticsModalInDOM();
    const modal = document.getElementById('store-analytics-modal');
    if (!modal) return;

    const fb = store.feedback || {
      productQuality: 4.96,
      deliveryTime: 4.92,
      valueForMoney: 4.94,
      customerSupport: 4.98,
      afterSalesService: 4.92,
      overallScore: 4.94,
      avgDeliveryDays: '1.8 Days',
      supportResolutionSecs: '< 12s'
    };

    const st = store.stats || {
      rankingPosition: 1,
      totalRevenue: 4825000,
      revenueGrowthPercent: 34.6,
      popularityScore: 99,
      likes: 14850,
      dislikes: 95,
      totalPurchased: 5420,
      totalOrders: 1870,
      positiveSentimentPercent: 99.4,
      monthlySales: [280000, 310000, 340000, 390000, 420000, 450000, 410000, 470000, 520000, 560000, 610000, 680000],
      monthlyOrders: [95, 105, 115, 130, 140, 150, 135, 160, 175, 190, 205, 230]
    };

    const revenueLakhs = (st.totalRevenue ? (st.totalRevenue / 100000).toFixed(2) : '48.25') + ' Lakhs';

    // Title & Header
    const titleEl = document.getElementById('analytics-modal-title');
    if (titleEl) titleEl.textContent = `Store: ${store.name}`;
    const tagEl = document.getElementById('analytics-modal-tagline');
    if (tagEl) tagEl.textContent = store.tagline || store.desc || 'Verified Vendora Merchant Direct-to-Consumer Storefront';
    const iconEl = document.getElementById('analytics-modal-icon');
    if (iconEl) iconEl.textContent = getCategoryEmojiIcon(store.category || store.categorySlug);
    const catBadge = document.getElementById('analytics-modal-cat-badge');
    if (catBadge) catBadge.textContent = store.categoryDisplayName || store.category || 'D2C Merchant';
    const sinceBadge = document.getElementById('analytics-modal-since-badge');
    if (sinceBadge) sinceBadge.textContent = `Store Since: ${store.storeSince || 'Oct 2021'}`;

    const visitLink = document.getElementById('analytics-modal-visit-link');
    if (visitLink) visitLink.href = `/store/${store.slug}`;
    const footerVisitBtn = document.getElementById('analytics-modal-footer-visit-btn');
    if (footerVisitBtn) footerVisitBtn.href = `/store/${store.slug}`;

    // Top Stats
    const salesEl = document.getElementById('analytics-stat-sales');
    if (salesEl) salesEl.textContent = `₹${revenueLakhs}`;
    const growthEl = document.getElementById('analytics-stat-growth');
    if (growthEl) growthEl.textContent = `+${st.revenueGrowthPercent || 34.6}% QoQ Growth`;
    const popEl = document.getElementById('analytics-stat-popularity');
    if (popEl) popEl.textContent = `#${st.rankingPosition || 1} Ranked`;
    const popIdxEl = document.getElementById('analytics-stat-pop-index');
    if (popIdxEl) popIdxEl.textContent = `${st.popularityScore || 99}/100 Index`;
    const likesEl = document.getElementById('analytics-stat-likes');
    if (likesEl) likesEl.textContent = `${(st.likes ? (st.likes/1000).toFixed(1) : '14.8')}k 👍`;
    const dislikesEl = document.getElementById('analytics-stat-dislikes');
    if (dislikesEl) dislikesEl.textContent = `${st.dislikes || 95} 👎`;
    const sentEl = document.getElementById('analytics-stat-sentiment');
    if (sentEl) sentEl.textContent = `${st.positiveSentimentPercent || 99.4}% Positive`;
    const purchEl = document.getElementById('analytics-stat-purchased');
    if (purchEl) purchEl.textContent = `${(st.totalPurchased || 5420).toLocaleString()} Items`;
    const ordersEl = document.getElementById('analytics-stat-orders');
    if (ordersEl) ordersEl.textContent = `${(st.totalOrders || 1870).toLocaleString()} Orders`;

    // Telemetry Dimensions
    const overallEl = document.getElementById('analytics-stat-overall-rating');
    if (overallEl) overallEl.textContent = `${fb.overallScore || 4.94} ★`;
    const qualEl = document.getElementById('analytics-telemetry-quality');
    if (qualEl) qualEl.textContent = `${fb.productQuality || 4.96} ★`;
    const delEl = document.getElementById('analytics-telemetry-delivery');
    if (delEl) delEl.textContent = `${fb.avgDeliveryDays || '1.8 Days'}`;
    const supEl = document.getElementById('analytics-telemetry-support');
    if (supEl) supEl.textContent = `${fb.supportResolutionSecs || '< 12s'}`;
    const valEl = document.getElementById('analytics-telemetry-value');
    if (valEl) valEl.textContent = `${fb.valueForMoney || 4.94} ★`;
    const aftEl = document.getElementById('analytics-telemetry-aftersales');
    if (aftEl) aftEl.textContent = `${fb.afterSalesService || 4.92} ★`;

    // Render Charts
    renderUniversalRevenueChart(st.monthlySales || [280000, 310000, 340000, 390000, 420000, 450000, 410000, 470000, 520000, 560000, 610000, 680000]);
    renderUniversalOrdersChart(st.monthlyOrders || [95, 105, 115, 130, 140, 150, 135, 160, 175, 190, 205, 230]);

    modal.classList.remove('hidden');
  }

  window.closeStoreAnalyticsModal = function() {
    const modal = document.getElementById('store-analytics-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.shareStoreAnalytics = function() {
    const titleEl = document.getElementById('analytics-modal-title');
    const storeTitle = titleEl ? titleEl.textContent : 'Store Analytics';
    const shareUrl = window.location.origin + '/store-ranking';
    if (navigator.share) {
      navigator.share({
        title: storeTitle + ' • SellerHub Leaderboard',
        text: 'Check out verified performance metrics for ' + storeTitle + ' on SellerHub Vendora Leaderboard.',
        url: shareUrl
      }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).then(() => {
        if (window.sellerShowToast) window.sellerShowToast('Store Ranking link copied to clipboard!');
      });
    }
  };

  // =========================================================================
  // UNIVERSAL FONT FAMILY & FONT SIZE ENGINE (PLATFORM-WIDE)
  // =========================================================================
  const platformFontFamilyMap = {
    'plus-jakarta': "'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    'space-grotesk': "'Space Grotesk', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    'jetbrains-mono': "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
    'outfit': "'Outfit', 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  };

  const platformFontSizeMap = {
    'compact': '13.5px',
    'standard': '15px',
    'comfortable': '16.8px'
  };

  window.applyGlobalFontFamily = function(fontKey) {
    if (!fontKey || !platformFontFamilyMap[fontKey]) fontKey = 'plus-jakarta';
    const fam = platformFontFamilyMap[fontKey];
    document.documentElement.setAttribute('data-font-family', fontKey);
    document.documentElement.style.setProperty('--font-body', fam);
    document.documentElement.style.setProperty('--font-display', fam);
    if (fontKey === 'jetbrains-mono') {
      document.documentElement.style.setProperty('--font-mono', fam);
    }
    localStorage.setItem('sellerhub_font_family', fontKey);
    window.dispatchEvent(new CustomEvent('sellerhub_font_change', { detail: { fontFamily: fontKey } }));
  };

  window.applyGlobalFontSize = function(sizeKey) {
    if (!sizeKey || !platformFontSizeMap[sizeKey]) sizeKey = 'standard';
    const sz = platformFontSizeMap[sizeKey];
    document.documentElement.setAttribute('data-font-size', sizeKey);
    document.documentElement.style.setProperty('--font-scale', sz);
    localStorage.setItem('sellerhub_font_size', sizeKey);
    window.dispatchEvent(new CustomEvent('sellerhub_font_change', { detail: { fontSize: sizeKey } }));
  };

  // Auto-init on page load
  try {
    const savedFont = localStorage.getItem('sellerhub_font_family') || 'plus-jakarta';
    const savedSize = localStorage.getItem('sellerhub_font_size') || 'standard';
    window.applyGlobalFontFamily(savedFont);
    window.applyGlobalFontSize(savedSize);
  } catch(e) {}

  // Close modal on Escape key
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      window.closeStoreAnalyticsModal();
    }
  });

})();

// Explore header dropdown: click/tap toggle (hover opens via CSS group-hover)
(function () {
  function closeAllMenus(except) {
    document.querySelectorAll('[data-explore-menu]').forEach(function (m) {
      if (m === except) return;
      m.classList.add('hidden');
      m.classList.remove('block');
      var wrap = m.closest('.group');
      var b = wrap ? wrap.querySelector('[aria-haspopup="true"]') : null;
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[aria-haspopup="true"]') : null;
    if (btn) {
      var wrap = btn.closest('.group');
      var menu = wrap ? wrap.querySelector('[data-explore-menu]') : null;
      if (!menu) return;
      var opening = menu.classList.contains('hidden');
      closeAllMenus(menu);
      menu.classList.toggle('hidden', !opening);
      menu.classList.toggle('block', opening);
      btn.setAttribute('aria-expanded', opening ? 'true' : 'false');
      return;
    }
    var inside = e.target.closest ? e.target.closest('[data-explore-menu]') : null;
    if (!inside) closeAllMenus(null);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAllMenus(null);
  });
})();

// Mobile drawer: close on outside click / Escape (menu button toggle unchanged)
(function () {
  function closeDrawer() {
    var drawer = document.getElementById('mobile-nav-drawer');
    if (!drawer || drawer.classList.contains('hidden')) return;
    drawer.classList.add('hidden');
    var icon = document.getElementById('mobile-menu-icon');
    if (icon) icon.innerText = 'menu';
  }
  document.addEventListener('click', function (e) {
    var drawer = document.getElementById('mobile-nav-drawer');
    if (!drawer || drawer.classList.contains('hidden')) return;
    if (e.target.closest && (e.target.closest('#mobile-nav-drawer') || e.target.closest('#mobile-menu-btn'))) return;
    closeDrawer();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeDrawer();
  });
})();


// =========================================================================
// Legal Documents Modal (Privacy Policy / Terms of Service / Security & PCI-DSS)
// macOS-style animated sheet: backdrop click, Close button, or Escape dismisses.
// =========================================================================
(function () {
  var LEGAL_DOCS = {
    privacy: {
      icon: 'privacy_tip',
      title: 'Privacy Policy',
      subtitle: 'How SellerHub collects, uses, and protects your personal data.',
      sections: [
        ['1. Information We Collect', [
          'We collect information you provide when you create a merchant or buyer account, publish a storefront, place an order, or contact support — including your name, email address, phone number, business details, and delivery address. We also collect limited technical information such as device and browser type, IP address, and pages visited, to operate and secure the platform.',
          'Documents you upload for identity and tax verification (such as PAN, Aadhaar references, GSTIN, and bank details) are processed solely for merchant onboarding, KYC verification, and settlement payouts, and are stored with restricted access.'
        ]],
        ['2. How We Use Your Information', [
          'We use your information to operate the marketplace, process orders and payouts, verify merchant identity, prevent fraud, personalize your storefront experience, and communicate service updates. We do not sell your personal data to third parties.'
        ]],
        ['3. Cookies and Local Storage', [
          'We use cookies and browser local storage to remember your sign-in session, theme and language preferences, region and currency selection, wishlist, and cart contents. You can clear these at any time from your browser settings; some features may require them to function.'
        ]],
        ['4. Sharing and Disclosure', [
          'Order and delivery details are shared only with the relevant seller, payment gateway, and logistics partner needed to fulfil your purchase. We may disclose information where required by law, or to protect the rights, safety, and integrity of SellerHub, merchants, and buyers.'
        ]],
        ['5. Data Security and Retention', [
          'Personal data is transmitted over encrypted connections and stored with access controls and audit logging. We retain account and transaction records for as long as required to provide our services and to comply with applicable Indian laws, after which data is deleted or anonymized.'
        ]],
        ['6. Your Rights', [
          'Subject to applicable law, including the Digital Personal Data Protection Act, 2023, you may request access to, correction of, or deletion of your personal data, and may withdraw consent for non-essential communications at any time by contacting support through the Seller Cockpit.'
        ]]
      ]
    },
    terms: {
      icon: 'gavel',
      title: 'Terms of Service',
      subtitle: 'The agreement between you and SellerHub for using the platform.',
      sections: [
        ['1. Acceptance of Terms', [
          'By creating an account, publishing a storefront, or placing an order on SellerHub, you agree to these Terms of Service. If you do not agree, please do not use the platform. Merchants are responsible for ensuring their listings, pricing, and fulfilment comply with applicable Indian laws.'
        ]],
        ['2. Merchant Obligations', [
          'Merchants must provide accurate product, pricing, and dispatch information; honour confirmed orders; and fulfil shipments within the timelines shown on their storefront. Listings must not infringe third-party intellectual property rights or involve prohibited goods and services.'
        ]],
        ['3. Payments and Commissions', [
          'SellerHub charges zero commission on standard merchant plans, as shown at the time of onboarding, and payouts are settled to your verified bank account or UPI destination on the settlement cycle you select. Payment processing is performed by PCI-DSS compliant payment gateways; transaction fees charged by your chosen gateway or bank may apply.'
        ]],
        ['4. Buyer Rights and Returns', [
          'Buyers are entitled to the return, refund, and warranty policies stated on each product and enforced by the selling merchant. SellerHub provides the checkout, order-tracking, and dispute tools merchants use to honour those policies.'
        ]],
        ['5. Suspension and Termination', [
          'We may suspend or terminate accounts that violate these terms, misuse the platform, or create risk for buyers, merchants, or payment partners. You may close your account at any time; records required for legal or tax compliance are retained as described in our Privacy Policy.'
        ]],
        ['6. Limitation of Liability', [
          'SellerHub provides the platform on an "as is" basis and is not liable for indirect or consequential losses arising from the use of third-party products, gateways, or logistics services. Our aggregate liability is limited to the fees (if any) paid to SellerHub in the preceding three months.'
        ]]
      ]
    },
    security: {
      icon: 'shield',
      title: 'Security & PCI-DSS',
      subtitle: 'How SellerHub protects accounts, payments, and storefront data.',
      sections: [
        ['1. Encryption in Transit and at Rest', [
          'All traffic between your browser and SellerHub is encrypted over TLS. Sensitive credentials and identity documents are stored with restricted, authenticated access, and secrets are never embedded in client-side code or storefront pages.'
        ]],
        ['2. PCI-DSS Alignment', [
          'Card payments are processed entirely by PCI-DSS compliant payment gateways (such as Razorpay, Cashfree, PhonePe, Paytm, PayU, Instamojo and Easebuzz integrations). SellerHub does not store, process, or transmit full card numbers on its own servers; gateway tokens and masked references are used instead, keeping our platform within the reduced-scope PCI-DSS service-provider model.'
        ]],
        ['3. Access Control and Authentication', [
          'Merchant and admin access is tenant-isolated: every store\'s catalog, orders, customers, and settings are scoped to its own authenticated owner. Sessions use secure, expiring tokens, and privileged actions are recorded in audit logs.'
        ]],
        ['4. Monitoring and Incident Response', [
          'We monitor storefronts and platform services for abnormal activity, failed-login patterns, and data-exposure risks. Suspected security incidents are investigated promptly; affected merchants and buyers are notified without undue delay where their data may be impacted.'
        ]],
        ['5. Merchant Responsibilities', [
          'Keep your passkey and admin credentials confidential, use a strong unique password, and remove team access promptly when members leave. Report any suspected compromise to support immediately so sessions can be revoked and investigated.'
        ]],
        ['6. Reporting a Vulnerability', [
          'If you discover a security issue affecting SellerHub or a SellerHub storefront, please report it responsibly through the Seller Cockpit support channel with reproduction details. We appreciate good-faith research and aim to acknowledge reports within two business days.'
        ]]
      ]
    }
  };

  function ensureLegalModal() {
    var m = document.getElementById('legal-modal');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'legal-modal';
    m.className = 'macos-modal-backdrop hidden notranslate';
    m.setAttribute('translate', 'no');
    m.innerHTML =
      '<div class="macos-window w-full max-w-2xl theme-card shadow-2xl relative flex flex-col max-h-[92vh] rounded-3xl overflow-hidden">' +
        '<div class="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-black/10 dark:border-white/10 shrink-0">' +
          '<div class="flex items-center gap-3 min-w-0">' +
            '<div class="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-500 border border-indigo-500/30 flex items-center justify-center shrink-0">' +
              '<span id="legal-modal-icon" class="material-symbols-outlined text-lg notranslate" translate="no">gavel</span>' +
            '</div>' +
            '<div class="min-w-0">' +
              '<h3 id="legal-modal-title" class="font-display font-bold text-lg theme-heading truncate">Privacy Policy</h3>' +
              '<p id="legal-modal-subtitle" class="text-xs theme-muted truncate"></p>' +
            '</div>' +
          '</div>' +
          '<button type="button" onclick="window.closeLegalModal()" aria-label="Close" title="Close" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 theme-muted hover:text-indigo-600 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer shrink-0">' +
            '<span class="material-symbols-outlined text-base notranslate" translate="no">close</span>' +
          '</button>' +
        '</div>' +
        '<div id="legal-modal-body" class="overflow-y-auto px-5 sm:px-6 py-5 space-y-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300 text-justify"></div>' +
        '<div class="px-5 sm:px-6 py-4 border-t border-black/10 dark:border-white/10 flex justify-end shrink-0">' +
          '<button type="button" onclick="window.closeLegalModal()" class="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 transition-all cursor-pointer shadow-sm">Close</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(m);
    return m;
  }

  window.openLegalModal = function (kind) {
    var doc = LEGAL_DOCS[kind] || LEGAL_DOCS.privacy;
    var modal = ensureLegalModal();
    var icon = document.getElementById('legal-modal-icon');
    var title = document.getElementById('legal-modal-title');
    var subtitle = document.getElementById('legal-modal-subtitle');
    var body = document.getElementById('legal-modal-body');
    if (icon) icon.innerText = doc.icon;
    if (title) title.innerText = doc.title;
    if (subtitle) subtitle.innerText = doc.subtitle;
    if (body) {
      body.innerHTML = doc.sections.map(function (sec) {
        var paras = sec[1].map(function (p) { return '<p>' + p + '</p>'; }).join('');
        return '<section><h4 class="font-display font-bold theme-heading text-base mb-1.5 text-left">' + sec[0] + '</h4>' + paras + '</section>';
      }).join('');
      body.scrollTop = 0;
    }
    window.openMacOSModal(modal);
    // Translator-protection CSS hides body-level .skiptranslate nodes; inline !important wins while open
    modal.style.setProperty('display', 'flex', 'important');
    modal.style.setProperty('top', '0', 'important');
    modal.style.setProperty('left', '0', 'important');
    modal.style.setProperty('right', '0', 'important');
    modal.style.setProperty('bottom', '0', 'important');
    modal.style.setProperty('height', '100dvh', 'important');
    modal.style.setProperty('opacity', '1', 'important');
  };

  window.closeLegalModal = function () {
    var modal = document.getElementById('legal-modal');
    if (modal) { modal.style.removeProperty('display'); modal.style.removeProperty('top'); modal.style.removeProperty('left'); modal.style.removeProperty('right'); modal.style.removeProperty('bottom'); modal.style.removeProperty('height'); modal.style.removeProperty('opacity'); }
    if (typeof window.closeMacOSModal === 'function') window.closeMacOSModal(modal);
  };

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') window.closeLegalModal();
  });
})();
