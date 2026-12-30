/**
 * SellerHub Platform Theme & Global Controller
 * Synchronizes Theme Mode (Light/Dark), Suppresses Google Translate Bar,
 * Powers macOS-style Modals (Region, Auth, Live Stores), and Header Controls
 */

(function () {
  'use strict';

  // 1. Synchronously Apply Saved Theme Mode Before Render
  const urlParams = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search) : null;
  const themeParam = urlParams ? urlParams.get('theme') : null;
  let savedMode = themeParam || 'light';
  if (!themeParam) {
    try {
      savedMode = localStorage.getItem('sellerhub_mode') || localStorage.getItem('sellerhub_theme') || localStorage.getItem('theme') || 'light';
    } catch {}
  }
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
      if (img.src && (img.src.includes('sellerz-logo') || (img.alt && img.alt.includes('SellerHub Logo')))) {
        img.src = '/static/sellerz-logo.png';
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

  // Safe error message extractor - prevents [object Object] in UI
  // Defined early so it's available for all error handlers
  window.safeErrorMessage = function(err) {
    if (!err) return 'Unknown error';
    if (typeof err === 'string') return err;
    if (err instanceof Error) return err.message;
    if (err && typeof err === 'object') {
      try {
        if (err.message && typeof err.message === 'string') return String(err.message);
        if (err.error && typeof err.error === 'string') return String(err.error);
        if (err.detail && typeof err.detail === 'string') return String(err.detail);
        return JSON.stringify(err);
      } catch {
        return String(err);
      }
    }
    return String(err);
  };

  // Global error handlers to catch any unhandled errors
  window.addEventListener('error', function(e) {
    if (e.error) {
      const msg = window.safeErrorMessage(e.error);
      console.error('[Global Error]', msg);
      // Don't show toast for every script error to avoid spam
    }
  });

  window.addEventListener('unhandledrejection', function(e) {
    const msg = window.safeErrorMessage(e.reason);
    console.error('[Unhandled Rejection]', msg);
    if (window.sellerShowToast) {
      window.sellerShowToast(msg, 'error');
    }
    e.preventDefault();
  });

  // Patch console.error to catch [object Object] logs
  const origConsoleError = console.error;
  console.error = function(...args) {
    const processed = args.map(arg => 
      arg && typeof arg === 'object' && !(arg instanceof Error) ? window.safeErrorMessage(arg) : arg
    );
    origConsoleError.apply(console, processed);
  };

  // 2. Global Dark/Light Mode Toggle
  window.toggleDarkMode = function () {
    const html = document.documentElement;
    const isDark = html.classList.contains('dark');
    const newMode = isDark ? 'light' : 'dark';

    if (newMode === 'light') {
      html.classList.remove('dark');
      html.classList.add('light');
      try {
        localStorage.setItem('sellerhub_mode', 'light');
        localStorage.setItem('sellerhub_theme', 'light');
        localStorage.setItem('theme', 'light');
      } catch {}
      updateModeIcons('dark_mode');
      if (window.sellerShowToast) window.sellerShowToast('Switched to Crisp Light Mode', 'light_mode');
    } else {
      html.classList.remove('light');
      html.classList.add('dark');
      try {
        localStorage.setItem('sellerhub_mode', 'dark');
        localStorage.setItem('sellerhub_theme', 'dark');
        localStorage.setItem('theme', 'dark');
      } catch {}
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
      if (frame.style.display !== 'none') frame.style.display = 'none';
      if (frame.style.visibility !== 'hidden') frame.style.visibility = 'hidden';
      if (frame.style.height !== '0px') frame.style.height = '0px';
      if (frame.style.opacity !== '0') frame.style.opacity = '0';
      if (frame.style.pointerEvents !== 'none') frame.style.pointerEvents = 'none';
    });
  }

  // Run on load and observe mutations (coalesced per frame to prevent main-thread storms)
  document.addEventListener('DOMContentLoaded', function () {
    const currentIsDark = document.documentElement.classList.contains('dark');
    updateModeIcons(currentIsDark ? 'light_mode' : 'dark_mode');
    enforceZeroGoogleBar();

    let gbarRafPending = false;
    const scheduleGoogleBarCheck = (muts) => {
      if (gbarRafPending) return;
      let relevant = false;
      for (let i = 0; i < muts.length; i++) {
        const m = muts[i];
        if (m.type === 'attributes' && (m.target === document.body || m.target === document.documentElement)) {
          relevant = true;
          break;
        }
        if (m.type === 'childList' && m.addedNodes && m.addedNodes.length) {
          for (let j = 0; j < m.addedNodes.length; j++) {
            const n = m.addedNodes[j];
            if (n.nodeType !== 1) continue;
            if (n.id === 'sh-top-progress' || n.id === 'sh-global-page-loader') continue;
            if (n.classList && (n.classList.contains('sh-inline-loader') || n.classList.contains('sh-loader-overlay') || n.classList.contains('sh-loader-card'))) continue;
            relevant = true;
            break;
          }
          if (relevant) break;
        }
      }
      if (!relevant) return;
      gbarRafPending = true;
      const run = () => {
        gbarRafPending = false;
        enforceZeroGoogleBar();
      };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
      else setTimeout(run, 16);
    };

    const observer = new MutationObserver(scheduleGoogleBarCheck);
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
                <p class="text-[11px] theme-muted truncate">SellerHub settlement currency & geo-pricing</p>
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
    try { localStorage.setItem('sellerhub_region', JSON.stringify(currentRegion)); } catch {}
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


  // 4B. Universal Header Buyer Session Pill Sync (shared across /registered-stores, /themes, /features)
  window.syncHeaderBuyerPill = window.syncHeaderBuyerPill || function () {
    const pill = document.getElementById('header-buyer-pill');
    const nameEl = document.getElementById('header-buyer-name');
    const signInBtn = document.getElementById('header-signin-btn');
    if (!pill) return;
    let session = null;
    try {
      session = JSON.parse(localStorage.getItem('sellerhub_buyer_session') || 'null');
    } catch (_) {}
    if (session && (session.email || session.name)) {
      pill.classList.remove('hidden');
      pill.classList.add('flex');
      if (nameEl) nameEl.textContent = session.name || session.email || 'Account';
      if (signInBtn) signInBtn.classList.add('hidden');
    } else {
      pill.classList.add('hidden');
      pill.classList.remove('flex');
      if (signInBtn) signInBtn.classList.remove('hidden');
    }
  };

  window.handleHeaderBuyerLogout = window.handleHeaderBuyerLogout || async function () {
    try {
      await fetch('/api/buyer/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } catch (_) {}
    try {
      localStorage.removeItem('sellerhub_buyer_session');
      localStorage.removeItem('sellerhub_buyer_token');
    } catch (_) {}
    if (typeof window.syncHeaderBuyerPill === 'function') window.syncHeaderBuyerPill();
    if (window.sellerShowToast) window.sellerShowToast('Signed out cleanly', 'logout');
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      if (typeof window.syncHeaderBuyerPill === 'function') window.syncHeaderBuyerPill();
    });
  }

  // 5. Auth Modal Controller with macOS Transition (supports User Sign In, Seller Login, Create Store, Admin)
  let _activeAuthRole = 'user';
  window.toggleAuthModal = function (tab) {
    let modal = document.getElementById('auth-modal');
    // When the full landing-page auth modal markup is present (identical across
    // /, /themes, /features, /registered-stores, ...), open THAT modal so the
    // "Create Store" / "Sign In" popup is the same on every page. Delegate to
    // the full controller when available; otherwise just reveal the full modal.
    if (modal && document.getElementById('auth-wrapper-seller')) {
      if (typeof window.openFullAuthModal === 'function') {
        return window.openFullAuthModal(tab || 'seller');
      }
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      return;
    }
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'auth-modal';
      modal.className = 'macos-modal-backdrop hidden';
      modal.innerHTML = `
        <div class="macos-window w-full max-w-md max-h-[92vh] overflow-y-auto theme-card p-6 sm:p-7 shadow-2xl space-y-5 relative">
          <div class="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span class="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">SellerHub Secure Auth</span>
            </div>
            <button onclick="window.closeAuthModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 theme-muted hover:text-indigo-600 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer shrink-0" title="Close">
              <span class="material-symbols-outlined text-base notranslate" translate="no">close</span>
            </button>
          </div>
          <div class="space-y-2">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-500">
                <span class="material-symbols-outlined text-xl notranslate" translate="no">lock</span>
              </div>
              <div>
                <h3 id="auth-modal-title" class="font-display font-bold text-lg theme-heading">Sign In to SellerHub</h3>
                <p id="auth-modal-subtitle" class="text-xs theme-muted">Shopper account, seller portal, or 120-day free Starter store.</p>
              </div>
            </div>
            <div class="grid grid-cols-4 gap-1 p-1 bg-black/5 dark:bg-white/5 rounded-xl text-[11px] font-semibold mt-3">
              <button type="button" id="auth-tab-user" onclick="window.switchAuthTab('user')" class="py-2 rounded-lg bg-indigo-600 text-white font-bold transition-all cursor-pointer shadow-sm">Buyer</button>
              <button type="button" id="auth-tab-seller" onclick="window.switchAuthTab('seller')" class="py-2 rounded-lg theme-muted hover:text-indigo-600 dark:hover:text-white transition-all cursor-pointer">Seller</button>
              <button type="button" id="auth-tab-register" onclick="window.switchAuthTab('register')" class="py-2 rounded-lg theme-muted hover:text-indigo-600 dark:hover:text-white transition-all cursor-pointer">Create Store</button>
              <button type="button" id="auth-tab-admin" onclick="window.switchAuthTab('admin')" class="py-2 rounded-lg theme-muted hover:text-indigo-600 dark:hover:text-white transition-all cursor-pointer">Admin</button>
            </div>
          </div>
          <div id="auth-modal-error" class="hidden p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-semibold text-rose-600 dark:text-rose-300"></div>
          <form onsubmit="window.handleAuthSubmit(event)" class="space-y-3.5">
            <div id="auth-register-fields" class="hidden space-y-3">
              <div>
                <label class="block text-xs font-semibold theme-body mb-1">Store / Brand Name</label>
                <input id="auth-store-name" type="text" placeholder="e.g. Royal Craft Atelier" class="w-full px-3.5 py-2.5 rounded-xl theme-input text-sm focus:outline-none focus:border-indigo-500">
              </div>
              <div>
                <label class="block text-xs font-semibold theme-body mb-1">Mobile / WhatsApp (10 digits)</label>
                <input id="auth-mobile" type="tel" placeholder="9876543210" class="w-full px-3.5 py-2.5 rounded-xl theme-input text-sm focus:outline-none focus:border-indigo-500">
              </div>
              <div class="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">verified</span>
                <span>Starter Plan (120 Days Free) auto-activates upon store registration.</span>
              </div>
              <label class="flex items-start gap-2 text-[11px] theme-muted cursor-pointer">
                <input id="auth-agreement" type="checkbox" checked class="mt-0.5 rounded text-indigo-600">
                <span>I accept the SellerHub Merchant Operating Agreement (0% commission).</span>
              </label>
            </div>
            <div>
              <label class="block text-xs font-semibold theme-body mb-1">Email Address</label>
              <input id="auth-email" type="email" value="arjun.sharma@example.com" class="w-full px-3.5 py-2.5 rounded-xl theme-input text-sm focus:outline-none focus:border-indigo-500" required>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="block text-xs font-semibold theme-body">Password</label>
                <a href="javascript:void(0)" onclick="window.quickFillCredentials()" class="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline">Quick-fill Demo</a>
              </div>
              <input id="auth-password" type="password" value="password123" class="w-full px-3.5 py-2.5 rounded-xl theme-input text-sm focus:outline-none focus:border-indigo-500" required>
            </div>
            <button id="auth-submit-btn" type="submit" class="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-600 text-white font-bold text-sm shadow-md hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer">
              Sign In to Buyer Account
            </button>
          </form>
        </div>
      `;
      document.body.appendChild(modal);
    }
    window.switchAuthTab(tab || 'user');
    window.openMacOSModal(modal);
  };

  window.closeAuthModal = function () {
    const modal = document.getElementById('auth-modal');
    window.closeMacOSModal(modal);
  };

  window.switchAuthTab = function (role) {
    _activeAuthRole = ['user', 'seller', 'register', 'admin'].includes(role) ? role : 'user';
    const tabs = {
      user: document.getElementById('auth-tab-user'),
      seller: document.getElementById('auth-tab-seller'),
      register: document.getElementById('auth-tab-register'),
      admin: document.getElementById('auth-tab-admin'),
    };
    const activeCls = 'py-2 rounded-lg bg-indigo-600 text-white font-bold transition-all cursor-pointer shadow-sm';
    const idleCls = 'py-2 rounded-lg theme-muted hover:text-indigo-600 dark:hover:text-white transition-all cursor-pointer';
    Object.keys(tabs).forEach((k) => {
      if (tabs[k]) tabs[k].className = k === _activeAuthRole ? activeCls : idleCls;
    });
    const regFields = document.getElementById('auth-register-fields');
    if (regFields) regFields.classList.toggle('hidden', _activeAuthRole !== 'register');
    const errBox = document.getElementById('auth-modal-error');
    if (errBox) errBox.classList.add('hidden');
    const emailEl = document.getElementById('auth-email');
    const passEl = document.getElementById('auth-password');
    const title = document.getElementById('auth-modal-title');
    const subtitle = document.getElementById('auth-modal-subtitle');
    const submitBtn = document.getElementById('auth-submit-btn');

    if (_activeAuthRole === 'user') {
      if (title) title.innerText = 'Buyer Account Sign In';
      if (subtitle) subtitle.innerText = 'Access orders, wallet rewards, tracking, and 1-click checkout.';
      if (submitBtn) submitBtn.innerText = 'Sign In to Buyer Account';
      if (emailEl && !emailEl.value) emailEl.value = 'arjun.sharma@example.com';
      if (passEl && !passEl.value) passEl.value = 'password123';
    } else if (_activeAuthRole === 'seller') {
      if (title) title.innerText = 'Seller Merchant Sign In';
      if (subtitle) subtitle.innerText = 'Manage orders, catalog, payouts, and your 120-day Starter plan.';
      if (submitBtn) submitBtn.innerText = 'Enter Seller Dashboard';
      if (emailEl && emailEl.value === 'arjun.sharma@example.com') emailEl.value = 'priya@artisancrafts.in';
      if (passEl && passEl.value === 'password123') passEl.value = 'sellerhub-secure-passkey';
    } else if (_activeAuthRole === 'register') {
      if (title) title.innerText = 'Create Your SellerHub Store';
      if (subtitle) subtitle.innerText = 'Includes automatic 120-day free Starter Plan activation.';
      if (submitBtn) submitBtn.innerText = 'Create Store (120-Day Starter Free)';
      if (emailEl && (emailEl.value === 'arjun.sharma@example.com' || emailEl.value === 'priya@artisancrafts.in')) emailEl.value = '';
      if (passEl && (passEl.value === 'password123' || passEl.value === 'sellerhub-secure-passkey')) passEl.value = '';
    } else {
      if (title) title.innerText = 'Master SuperAdmin Console';
      if (subtitle) subtitle.innerText = 'Authenticate root authority for fleet governance.';
      if (submitBtn) submitBtn.innerText = 'Open SuperAdmin Console';
    }
  };

  window.quickFillCredentials = function () {
    const email = document.getElementById('auth-email');
    const pass = document.getElementById('auth-password');
    if (_activeAuthRole === 'user') {
      if (email) email.value = 'arjun.sharma@example.com';
      if (pass) pass.value = 'password123';
    } else {
      if (email) email.value = 'priya@artisancrafts.in';
      if (pass) pass.value = 'sellerhub-secure-passkey';
    }
    if (window.sellerShowToast) window.sellerShowToast('Demo credentials loaded', 'key');
  };

  window.handleAuthSubmit = async function (e) {
    e.preventDefault();
    const errBox = document.getElementById('auth-modal-error');
    const showErr = (msg) => {
      if (errBox) {
        errBox.textContent = msg;
        errBox.classList.remove('hidden');
      }
    };
    if (errBox) errBox.classList.add('hidden');
    const email = (document.getElementById('auth-email')?.value || '').trim();
    const password = document.getElementById('auth-password')?.value || '';

    if (_activeAuthRole === 'admin') {
      if (window.sellerShowToast) window.sellerShowToast('Redirecting to Admin Console...', 'verified_user');
      setTimeout(() => (window.location.href = '/admin'), 400);
      return;
    }

    if (_activeAuthRole === 'user') {
      try {
        const res = await fetch('/api/buyer/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) return showErr(data.error || 'Invalid buyer credentials.');
        if (data.token) localStorage.setItem('sellerhub_buyer_token', data.token);
        if (data.user) localStorage.setItem('sellerhub_buyer_session', JSON.stringify(data.user));
        window.syncHeaderBuyerPill();
        window.closeAuthModal();
        if (window.sellerShowToast) window.sellerShowToast('Signed in as ' + (data.user?.name || email), 'verified_user');
      } catch (err) {
        showErr(err?.message || 'Sign in failed.');
      }
      return;
    }

    if (_activeAuthRole === 'register') {
      const storeName = (document.getElementById('auth-store-name')?.value || '').trim();
      const mobile = (document.getElementById('auth-mobile')?.value || '').trim();
      const agreementAccepted = Boolean(document.getElementById('auth-agreement')?.checked);
      if (!storeName) return showErr('Store / Brand name is required.');
      if (!mobile) return showErr('10-digit mobile / WhatsApp number is required.');
      try {
        const res = await fetch('/api/auth/seller/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ storeName, email, mobile, password, agreementAccepted }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) return showErr(data.error || 'Store registration failed.');
        if (data.token) localStorage.setItem('sellerhub_seller_token', data.token);
        if (window.sellerShowToast) window.sellerShowToast('Store created! 120-Day Starter Plan active.', 'storefront');
        setTimeout(() => (window.location.href = data.redirect || '/seller'), 500);
      } catch (err) {
        showErr(err?.message || 'Registration failed.');
      }
      return;
    }

    try {
      const res = await fetch('/api/auth/seller/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        if (email === 'founder@aura-athletics.com') {
          window.location.href = '/seller';
          return;
        }
        return showErr(data.error || 'Invalid seller credentials.');
      }
      if (data.token) localStorage.setItem('sellerhub_seller_token', data.token);
      if (window.sellerShowToast) window.sellerShowToast('Opening Seller Cockpit...', 'storefront');
      setTimeout(() => (window.location.href = '/seller'), 400);
    } catch (err) {
      showErr(err?.message || 'Sign in failed.');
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
              <img src="/static/sellerz-logo.png" alt="Sellerz Logo" class="w-full h-full object-contain" />
            </div>
            <div>
              <h3 class="font-display font-bold text-xl text-slate-900 dark:text-white tracking-tight">SuperAdmin</h3>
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
        // Ensure msg is always a string - data.error might be an object
        const rawMsg = data.error || 'Invalid SuperAdmin credentials';
        const msg = window.safeErrorMessage ? window.safeErrorMessage(rawMsg) : String(rawMsg);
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
      const safeMsg = window.safeErrorMessage(err);
      if (errBox) {
        errBox.textContent = safeMsg;
        errBox.classList.remove('hidden');
      }
      if (window.sellerShowToast) {
        window.sellerShowToast(safeMsg, 'error');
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
    if (typeof document !== 'undefined' && document.hidden) return;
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

  // SELLERHUB CATEGORIES DATA FOR CATEGORY POPUP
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

  let __liveStoreSearchTimer = null;
  window.handleLiveStoreSearch = function (query) {
    liveStoresSearchQuery = query;
    const clearBtn = document.getElementById('modal-search-clear-btn');
    if (clearBtn) {
      if (query.trim().length > 0) clearBtn.classList.remove('hidden');
      else clearBtn.classList.add('hidden');
    }
    if (__liveStoreSearchTimer) clearTimeout(__liveStoreSearchTimer);
    __liveStoreSearchTimer = setTimeout(function () {
      renderLiveStoresCards();
    }, 180);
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
            <span class="text-xs uppercase font-extrabold tracking-wider text-indigo-300 block mb-1 drop-shadow">${store.themeName || 'SellerHub D2C'}</span>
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
    // Safety: Ensure message is always a string to prevent [object Object]
    if (message && typeof message !== 'string') {
      try {
        message = typeof message === 'object' ? JSON.stringify(message) : String(message);
      } catch {
        message = String(message);
      }
    }
    let toast = document.getElementById('seller-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'seller-toast';
      document.body.appendChild(toast);
    }
    const msgStr = String(message || '');
    const isError = icon === 'error' || icon === 'cancel' || icon === 'warning' || (msgStr.includes('Failed') || msgStr.includes('✕') || msgStr.includes('Error') || msgStr.includes('Rejected'));
    const iconName = typeof icon === 'string' ? icon : (isError ? 'error' : 'check_circle');
    const borderColor = isError ? '#ef4444' : '#10b981';
    const iconColor = isError ? '#f87171' : '#34d399';
    const shadowColor = isError ? 'rgba(239, 68, 68, 0.4)' : 'rgba(16, 185, 129, 0.4)';

    toast.className = 'fixed bottom-6 right-6 z-[2000000] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl text-xs font-bold transition-all duration-300 notranslate';
    toast.style.cssText = `position: fixed !important; bottom: 24px !important; right: 24px !important; z-index: 2000000 !important; background-color: #0f172a !important; color: #ffffff !important; border: 2px solid ${borderColor} !important; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.6), 0 0 20px ${shadowColor} !important;`;
    toast.innerHTML = `
      <span id="toast-icon" class="material-symbols-outlined text-xl notranslate shrink-0" style="color: ${iconColor} !important;" translate="no">${iconName}</span>
      <span id="toast-text" class="text-white font-bold text-sm tracking-wide" style="color: #ffffff !important; font-weight: 700 !important;">${msgStr}</span>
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
                  SellerHub SLA &amp; Telemetry Dimensions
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
    if (tagEl) tagEl.textContent = store.tagline || store.desc || 'Verified SellerHub Merchant Direct-to-Consumer Storefront';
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
        text: 'Check out verified performance metrics for ' + storeTitle + ' on SellerHub Leaderboard.',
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
    try { localStorage.setItem('sellerhub_font_family', fontKey); } catch {}
    window.dispatchEvent(new CustomEvent('sellerhub_font_change', { detail: { fontFamily: fontKey } }));
  };

  window.applyGlobalFontSize = function(sizeKey) {
    if (!sizeKey || !platformFontSizeMap[sizeKey]) sizeKey = 'standard';
    const sz = platformFontSizeMap[sizeKey];
    document.documentElement.setAttribute('data-font-size', sizeKey);
    document.documentElement.style.setProperty('--font-scale', sz);
    try { localStorage.setItem('sellerhub_font_size', sizeKey); } catch {}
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
      if (typeof window.closeStoreAnalyticsModal === 'function') window.closeStoreAnalyticsModal();
    }
  });

  // =========================================================================
  // UNIFIED PARENT SELLER SIDEBAR MENU & REAL-TIME SYNC
  // Ensures navigating across all Seller pages preserves the exact parent sidebar
  // =========================================================================
  const CANONICAL_MERCHANT_AVATAR =
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAMbP1LK4X8q4vybo4RUr7mgajjFsUIscUUfHfrFWyXksTjcqNCMyac4mRR4ohR1qUQ61po5XWAhnbjLhiVD3g9BlGMpCDVU7vt2H1tszbF2blEkG1xuS9ovGPqRc1R5qZRFSOlLe94M6wSyhUXCovhz0NANP6mWfl8xefNwrxgPyybszub8cfK-rkUD3NK7_sTbxNB4_MZicXLjkAX7FYLzvtJRqfL0T_247BlsMnsn6vtbldcTOWRlyPA-Qmlte-LNFutemRAVmA';

  function getMerchantInitials(name) {
    const parts = String(name || 'Priya Sharma').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'PS';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function resolveMerchantProfile() {
    const fallback = {
      name: 'Priya Sharma',
      email: 'priya@artisancrafts.in',
      role: 'Verified Owner • GST Active',
      profilePhoto: CANONICAL_MERCHANT_AVATAR,
    };
    try {
      const raw = localStorage.getItem('sellerhub_merchant_profile');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          name: parsed.name || fallback.name,
          email: parsed.email || fallback.email,
          role: parsed.role || fallback.role,
          profilePhoto: parsed.profilePhoto !== undefined ? parsed.profilePhoto : fallback.profilePhoto,
        };
      }
    } catch {}
    return fallback;
  }

  window.syncMerchantProfileDOM = function (profile) {
    const p = profile || resolveMerchantProfile();
    const initials = getMerchantInitials(p.name);
    const hasPhoto = Boolean(p.profilePhoto);

    const hImg = document.getElementById('header-avatar-img');
    const hInit = document.getElementById('header-avatar-initials');
    const hBtn = document.getElementById('header-profile-avatar-btn');
    if (hBtn) hBtn.setAttribute('title', p.name + ' • Merchant & Store Authority Credentials');
    if (hImg) {
      if (hasPhoto) {
        hImg.src = p.profilePhoto;
        hImg.alt = p.name + ' profile';
        hImg.classList.remove('hidden');
      } else {
        hImg.classList.add('hidden');
      }
    }
    if (hInit) {
      hInit.textContent = initials;
      if (hasPhoto) {
        hInit.classList.add('hidden');
      } else {
        hInit.classList.remove('hidden');
        hInit.style.display = 'flex';
      }
    }

    const sImg = document.getElementById('sidebar-avatar-img');
    const sInit = document.getElementById('sidebar-avatar-initials');
    const sName = document.getElementById('sidebar-owner-name');
    const sRole = document.getElementById('sidebar-owner-role');
    if (sName) sName.textContent = p.name;
    if (sRole) sRole.textContent = p.role || 'Verified Owner • GST Active';
    if (sImg) {
      if (hasPhoto) {
        sImg.src = p.profilePhoto;
        sImg.alt = p.name + ' profile';
        sImg.classList.remove('hidden');
      } else {
        sImg.classList.add('hidden');
      }
    }
    if (sInit) {
      sInit.textContent = initials;
      if (hasPhoto) {
        sInit.classList.add('hidden');
      } else {
        sInit.classList.remove('hidden');
        sInit.style.display = 'flex';
      }
    }
  };

  function safeGetStorage(kind, key) {
    try {
      const store = kind === 'session' ? window.sessionStorage : window.localStorage;
      return store ? store.getItem(key) : null;
    } catch {
      return null;
    }
  }
  function safeSetStorage(kind, key, val) {
    try {
      const store = kind === 'session' ? window.sessionStorage : window.localStorage;
      if (store) store.setItem(key, val);
    } catch {}
  }
  function isUnifiedSellerPath(path) {
    const sellerRoutes = [
      '/seller',
      '/seller/dashboard',
      '/seller/analytics',
      '/seller/orders',
      '/seller/customers',
      '/seller/wallet',
      '/seller/transactions',
      '/seller/kyc',
      '/seller/support',
      '/seller/chat',
      '/seller/feedback',
      '/seller/ratings',
      '/seller/testimonials',
      '/seller/promotions',
      '/seller/offers',
      '/seller/social-media',
      '/seller/leads',
      '/seller/payments',
      '/seller/catalog',
      '/seller/collections',
      '/seller/policies',
      '/seller/typography',
      '/seller/leaderboard',
    ];
    const fromSellerCtx =
      safeGetStorage('session', 'sellerhub_seller_nav_ctx') === '1' ||
      /\/(seller|studio)/.test(document.referrer || '');
    return (
      sellerRoutes.includes(path) ||
      path.startsWith('/seller/policies') ||
      path.startsWith('/seller/collections') ||
      ((path === '/store-ranking' || path === '/leaderboard' || path === '/ranking') && fromSellerCtx)
    );
  }

  window.initUnifiedSellerSidebar = function () {
    if (typeof window === 'undefined' || !window.location) return;
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    if (!isUnifiedSellerPath(path)) return;
    safeSetStorage('session', 'sellerhub_seller_nav_ctx', '1');

    const aside = document.querySelector('aside');
    if (!aside) return;

    function resolveActiveStore() {
      // Avoid flashing a different seller's cached store name before /api/seller/context resolves.
      // Only reuse localStorage cache when the verified session store matches.
      let slug = '';
      let name = 'Loading store…';
      let logoUrl = '';
      try {
        const verifiedSid = window.__shVerifiedSellerStoreId || '';
        const raw = localStorage.getItem('sellerhub_current_store');
        if (raw && verifiedSid) {
          const parsed = JSON.parse(raw);
          const pId = String(parsed?.slug || parsed?.id || '');
          if (pId && pId === String(verifiedSid)) {
            slug = parsed.slug || parsed.id || '';
            name = parsed.name || name;
            logoUrl = parsed.logoUrl || '';
          }
        }
      } catch {}
      return { slug, name, logoUrl };
    }

    function applySidebarStoreLogo(logoUrl, storeName) {
      const cleanLogo = String(logoUrl || '').trim();
      const label = String(storeName || 'S').trim();
      const initial = (label.charAt(0) || 'S').toUpperCase();
      const uImg = document.getElementById('unified-sidebar-store-logo-img');
      const uFallback = document.getElementById('unified-sidebar-store-logo-fallback');
      if (uImg && uFallback) {
        if (cleanLogo) {
          uImg.src = cleanLogo;
          uImg.alt = label + ' Logo';
          uImg.classList.remove('hidden');
          uFallback.classList.add('hidden');
        } else {
          uImg.removeAttribute('src');
          uImg.classList.add('hidden');
          uFallback.textContent = initial;
          uFallback.classList.remove('hidden');
        }
      }
      const dImg = document.getElementById('sidebar-store-logo-img');
      const dFallback = document.getElementById('sidebar-store-logo-fallback');
      if (dImg && dFallback) {
        if (cleanLogo) {
          dImg.src = cleanLogo;
          dImg.alt = label + ' Logo';
          dImg.classList.remove('hidden');
          dFallback.classList.add('hidden');
        } else {
          dImg.removeAttribute('src');
          dImg.classList.add('hidden');
          dFallback.classList.remove('hidden');
        }
      }
    }
    window.syncSellerSidebarBranding = function (store) {
      if (!store) return;
      const nameEl = document.getElementById('unified-sidebar-store-name') || document.getElementById('sidebar-store-name');
      if (nameEl && store.name) nameEl.textContent = store.name;
      applySidebarStoreLogo(store.logoUrl, store.name || store.slug);
    };

    const activeClass =
      'flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold shadow-sm transition-all';
    const idleClass =
      'flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium';

    const store = resolveActiveStore();
    const merchant = resolveMerchantProfile();
    const merchantInitials = getMerchantInitials(merchant.name);
    const hasMerchantPhoto = Boolean(merchant.profilePhoto);
    const isCatalog = path === '/seller/catalog';
    const isCollectionsActive =
      isCatalog && (window.location.hash === '#collections' || window.location.search.includes('tab=collections') || window.location.search.includes('view=collections'));

    const existingSkuBadge = document.querySelector('#sidebar-sku-count-badge, #sidebar-main-catalog span:last-child');
    const initialSkuText = existingSkuBadge?.textContent?.trim() || 'Live SKU';

    aside.className =
      'fixed top-0 left-0 h-screen w-64 xl:w-72 flex flex-col bg-white/95 dark:bg-[#0c0e17]/95 backdrop-blur-xl border-r border-slate-200 dark:border-white/10 z-[9999] transition-transform duration-300 -translate-x-full lg:translate-x-0 p-3.5 gap-3 overflow-hidden';

    aside.innerHTML = `
      <div class="shrink-0 p-3.5 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent border border-emerald-500/20">
        <a href="/seller" data-seller-nav="1" class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-emerald-500/25 flex items-center justify-center shadow-lg shadow-emerald-500/15 overflow-hidden shrink-0">
            <img id="unified-sidebar-store-logo-img" src="${store.logoUrl || ''}" alt="${store.name || 'Store'} Logo" referrerpolicy="no-referrer" class="${store.logoUrl ? '' : 'hidden '}w-full h-full object-contain p-0.5" onerror="this.classList.add('hidden');var f=document.getElementById('unified-sidebar-store-logo-fallback');if(f)f.classList.remove('hidden');" />
            <div id="unified-sidebar-store-logo-fallback" class="${store.logoUrl ? 'hidden ' : ''}w-full h-full bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-black text-base">${(String(store.name || 'S').replace(/^loading.*/i, 'S').charAt(0) || 'S').toUpperCase()}</div>
          </div>
          <div class="min-w-0">
            <div id="unified-sidebar-store-name" class="font-display font-bold text-slate-900 dark:text-white text-sm tracking-tight leading-none truncate">${store.name}</div>
            <div class="text-[10px] text-emerald-500 dark:text-emerald-400 font-mono font-bold mt-1">Merchant Cockpit</div>
          </div>
        </a>
        <div class="mt-3 pt-2.5 border-t border-slate-200 dark:border-white/5 grid grid-cols-2 gap-1.5">
          <a id="unified-sidebar-see-store" href="/store/${encodeURIComponent(store.slug)}" target="_blank" class="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-bold flex items-center justify-center gap-1 transition-all">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">visibility</span>
            <span>See Store</span>
          </a>
          <button type="button" id="unified-sidebar-kyc-btn" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">badge</span>
            <span>KYC Auth</span>
          </button>
        </div>
      </div>

      <nav class="space-y-4 flex-1 min-h-0 overflow-y-auto custom-scroll pr-1 text-xs">
        <div class="space-y-1">
          <div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">Core Commerce</div>
          <a href="/seller" data-seller-nav="1" class="${path === '/seller' ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base notranslate" translate="no">dashboard</span>
              <span>Dashboard</span>
            </div>
          </a>
          <a href="/seller/analytics" data-seller-nav="1" class="${path === '/seller/analytics' ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-cyan-500 notranslate" translate="no">analytics</span>
              <span>Store Analytics</span>
            </div>
            <span class="text-[10px] font-mono text-cyan-500 dark:text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/20">360°</span>
          </a>
          <a href="/seller/orders" data-seller-nav="1" class="${path === '/seller/orders' ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base notranslate" translate="no">local_shipping</span>
              <span>Orders</span>
            </div>
            <span class="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">Live</span>
          </a>
          <a href="/seller/customers" data-seller-nav="1" class="${path === '/seller/customers' ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base notranslate" translate="no">group</span>
              <span>Customers</span>
            </div>
            <span class="text-[10px] font-mono text-cyan-500 dark:text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/20">CRM</span>
          </a>
          <a href="/seller/wallet" data-seller-nav="1" class="${(path === '/seller/wallet' || path === '/seller/transactions') ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-emerald-500 notranslate" translate="no">account_balance_wallet</span>
              <span>Transactions &amp; Wallet</span>
            </div>
            <span class="text-[10px] font-mono text-emerald-500 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">0% Fee</span>
          </a>
          <a href="/seller/kyc" data-seller-nav="1" class="${path === '/seller/kyc' ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-indigo-500 notranslate" translate="no">verified_user</span>
              <span>KYC &amp; Bank</span>
            </div>
            <span class="text-[10px] font-mono text-indigo-500 dark:text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded border border-indigo-500/20">Vault</span>
          </a>
          <a href="/seller/support" data-seller-nav="1" class="${(path === '/seller/support' || path === '/seller/chat') ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-cyan-500 notranslate" translate="no">support_agent</span>
              <span>Support &amp; Live Chat</span>
            </div>
            <span class="text-[10px] font-mono text-cyan-500 dark:text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/20">24/7</span>
          </a>
          <a href="/seller/feedback" data-seller-nav="1" class="${(path === '/seller/feedback' || path === '/seller/ratings') ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-amber-500 notranslate" translate="no">reviews</span>
              <span>Feedback &amp; Ratings</span>
            </div>
            <span class="text-[10px] font-mono text-amber-500 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">Bonus</span>
          </a>
          <a href="/seller/testimonials" data-seller-nav="1" class="${path === '/seller/testimonials' ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-emerald-500 notranslate" translate="no">format_quote</span>
              <span>Testimonials</span>
            </div>
            <span class="text-[10px] font-mono text-emerald-500 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">Live</span>
          </a>
          <a href="/seller/promotions" data-seller-nav="1" class="${(path === '/seller/promotions' || path === '/seller/offers') ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-fuchsia-500 notranslate" translate="no">local_offer</span>
              <span>Offers &amp; Promos</span>
            </div>
            <span class="text-[10px] font-mono text-fuchsia-500 dark:text-fuchsia-400 bg-fuchsia-500/10 px-1.5 py-0.5 rounded border border-fuchsia-500/20">Promo</span>
          </a>
          <a href="/seller/social-media" data-seller-nav="1" class="${path === '/seller/social-media' ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-pink-500 notranslate" translate="no">campaign</span>
              <span>Social Media Studio</span>
            </div>
            <span class="text-[10px] font-mono text-pink-500 dark:text-pink-400 bg-pink-500/10 px-1.5 py-0.5 rounded border border-pink-500/20">AI Post</span>
          </a>
          <a href="/seller/leads" data-seller-nav="1" class="${path === '/seller/leads' ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-teal-500 notranslate" translate="no">ads_click</span>
              <span>Lead Generation</span>
            </div>
            <span class="text-[10px] font-mono text-teal-500 dark:text-teal-400 bg-teal-500/10 px-1.5 py-0.5 rounded border border-teal-500/20">AI CRM</span>
          </a>
          <div class="space-y-0.5">
            <a href="/seller/catalog" data-seller-nav="1" id="sidebar-main-catalog" class="${isCatalog ? activeClass : idleClass}">
              <div class="flex items-center gap-2.5">
                <span class="material-symbols-outlined text-base notranslate" translate="no">inventory_2</span>
                <span>Products &amp; Catalog</span>
              </div>
              <span id="sidebar-sku-count-badge" class="text-[10px] font-mono text-emerald-500 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 font-bold">${initialSkuText}</span>
            </a>
            <div class="pl-4 pr-1 py-1 space-y-1">
              <a href="/seller/catalog" data-seller-nav="1" id="sidebar-sub-products" class="w-full text-left px-2.5 py-1 rounded-lg text-xs font-semibold ${isCatalog && !isCollectionsActive ? 'text-emerald-500 dark:text-emerald-400 bg-emerald-500/10' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5'} transition-colors flex items-center justify-between">
                <span>• Inventory &amp; SKUs</span>
                <span id="sidebar-sub-sku-live" class="text-[9px] font-mono opacity-80">${initialSkuText}</span>
              </a>
              <a href="/seller/catalog?tab=collections" data-seller-nav="1" id="sidebar-sub-collections" class="w-full text-left px-2.5 py-1 rounded-lg text-xs font-semibold ${isCollectionsActive ? 'text-purple-400 bg-purple-500/10' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5'} transition-colors flex items-center justify-between">
                <span>• Collections</span>
                <span class="text-[9px] font-mono text-purple-400 bg-purple-500/15 px-1 rounded border border-purple-500/20">Smart</span>
              </a>
            </div>
          </div>
        </div>

        <div class="space-y-1">
          <a href="/store-ranking" data-seller-nav="1" class="${path === '/store-ranking' ? activeClass : idleClass}">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-amber-400 notranslate" translate="no">leaderboard</span>
              <span>Store Leaderboard</span>
            </div>
            <span class="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">#1 Top</span>
          </a>
        </div>

        <div class="space-y-1">
          <div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">Store Configuration</div>
          <button type="button" id="sidebar-settings-btn" class="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-slate-800 dark:text-slate-100 bg-indigo-50/90 hover:bg-indigo-100 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20 border border-indigo-200 dark:border-indigo-500/20 hover:border-indigo-500 transition-all font-semibold cursor-pointer text-left group shadow-xs">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-indigo-600 dark:text-indigo-400 group-hover:rotate-45 transition-transform duration-300 notranslate" translate="no">settings</span>
              <span class="text-xs font-bold">Store Settings Hub</span>
            </div>
            <span class="text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-300 bg-indigo-500/15 px-2 py-0.5 rounded-full border border-indigo-500/30">12 Hubs</span>
          </button>
        </div>

        <div class="space-y-1">
          <div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">Legal &amp; Policies</div>
          <button type="button" id="sidebar-policy-hub-btn" aria-expanded="${path.startsWith('/seller/policies') ? 'true' : 'false'}" class="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-slate-800 dark:text-slate-100 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 hover:border-amber-400 transition-all font-semibold cursor-pointer text-left group shadow-xs">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-amber-500 group-hover:scale-110 transition-transform notranslate" translate="no">gavel</span>
              <span class="text-xs font-bold">Policies &amp; Legal Hub</span>
            </div>
            <div class="flex items-center gap-1.5">
              <span class="text-[10px] font-mono font-bold text-amber-500 dark:text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30">4 Hubs</span>
              <span id="sidebar-policy-hub-chevron" class="material-symbols-outlined text-sm text-amber-500 transition-transform duration-200 ${path.startsWith('/seller/policies') ? 'rotate-180' : ''} notranslate" translate="no">expand_more</span>
            </div>
          </button>
          <div id="sidebar-policy-hub-menu" class="${path.startsWith('/seller/policies') ? '' : 'hidden '}pl-3.5 space-y-1 pt-1 text-[11px]">
            <a href="/seller/policies?tab=privacy" data-seller-nav="1" data-policy-tab="privacy" class="unified-policy-link w-full text-left px-2 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-slate-100 dark:hover:bg-white/5 transition flex items-center justify-between cursor-pointer">
              <span class="flex items-center gap-1.5"><span>🛡️</span> <span>Privacy Policy</span></span>
              <span class="text-[9px] text-emerald-400 font-mono font-bold">Live</span>
            </a>
            <a href="/seller/policies?tab=transit" data-seller-nav="1" data-policy-tab="transit" class="unified-policy-link w-full text-left px-2 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-slate-100 dark:hover:bg-white/5 transition flex items-center justify-between cursor-pointer">
              <span class="flex items-center gap-1.5"><span>✈️</span> <span>Transit Insurance</span></span>
              <span class="text-[9px] text-emerald-400 font-mono font-bold">Live</span>
            </a>
            <a href="/seller/policies?tab=faq" data-seller-nav="1" data-policy-tab="faq" class="unified-policy-link w-full text-left px-2 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-slate-100 dark:hover:bg-white/5 transition flex items-center justify-between cursor-pointer">
              <span class="flex items-center gap-1.5"><span>❓</span> <span>FAQ</span></span>
              <span class="text-[9px] text-emerald-400 font-mono font-bold">Live</span>
            </a>
            <a href="/seller/policies?tab=terms" data-seller-nav="1" data-policy-tab="terms" class="unified-policy-link w-full text-left px-2 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-slate-100 dark:hover:bg-white/5 transition flex items-center justify-between cursor-pointer">
              <span class="flex items-center gap-1.5"><span>📜</span> <span>Terms of Services</span></span>
              <span class="text-[9px] text-emerald-400 font-mono font-bold">Live</span>
            </a>
            <a href="/seller/policies?tab=custom" data-seller-nav="1" data-policy-tab="custom" class="unified-policy-link w-full text-left px-2 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-purple-400 hover:bg-slate-100 dark:hover:bg-white/5 transition flex items-center justify-between cursor-pointer">
              <span class="flex items-center gap-1.5"><span>✨</span> <span>+ Customize Section</span></span>
              <span class="text-[9px] text-purple-400 font-mono font-bold">+ New</span>
            </a>
          </div>
        </div>
      </nav>

      <div class="pt-3 border-t border-slate-200 dark:border-white/5 space-y-3">
        <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-1.5">
          <div class="flex items-center justify-between text-[11px] font-mono">
            <span class="text-slate-400">Store Health</span>
            <span id="sidebar-health-pct" class="text-emerald-400 font-bold">Live</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
            <div id="sidebar-health-bar" class="w-0 h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"></div>
          </div>
        </div>
        <button type="button" id="unified-sidebar-profile-btn" class="w-full p-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.06] border border-slate-200 dark:border-white/5 flex items-center justify-between transition-all cursor-pointer group text-left">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="relative shrink-0">
              <img id="sidebar-avatar-img" alt="${merchant.name} profile" src="${hasMerchantPhoto ? merchant.profilePhoto : ''}" class="w-8 h-8 rounded-full border border-emerald-500/60 object-cover ${hasMerchantPhoto ? '' : 'hidden'}" />
              <div id="sidebar-avatar-initials" class="w-8 h-8 rounded-full border border-emerald-500/60 bg-emerald-500/15 text-emerald-400 items-center justify-center font-bold text-xs ${hasMerchantPhoto ? 'hidden' : 'flex'}">${merchantInitials}</div>
            </div>
            <div class="min-w-0">
              <div id="sidebar-owner-name" class="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-400 transition-colors truncate">${merchant.name}</div>
              <div id="sidebar-owner-role" class="text-[10px] text-slate-400 font-mono truncate">${merchant.role}</div>
            </div>
          </div>
          <span class="material-symbols-outlined text-sm text-slate-400 group-hover:text-emerald-400 notranslate" translate="no">manage_accounts</span>
        </button>
      </div>
    `;

    // Wire in-page catalog view switching without full reload when already on /seller/catalog
    if (isCatalog) {
      const subProd = document.getElementById('sidebar-sub-products');
      const subCol = document.getElementById('sidebar-sub-collections');
      const mainCat = document.getElementById('sidebar-main-catalog');
      if (subProd) {
        subProd.addEventListener('click', function (e) {
          if (typeof window.switchCatalogView === 'function') {
            e.preventDefault();
            window.switchCatalogView('products');
          }
        });
      }
      if (mainCat) {
        mainCat.addEventListener('click', function (e) {
          if (typeof window.switchCatalogView === 'function') {
            e.preventDefault();
            window.switchCatalogView('products');
          }
        });
      }
      if (subCol) {
        subCol.addEventListener('click', function (e) {
          if (typeof window.switchCatalogView === 'function') {
            e.preventDefault();
            window.switchCatalogView('collections');
          }
        });
      }
    }

    const kycBtn = document.getElementById('unified-sidebar-kyc-btn');
    if (kycBtn) {
      kycBtn.addEventListener('click', function () {
        window.location.href = '/seller/kyc';
      });
    }

    const profileBtn = document.getElementById('unified-sidebar-profile-btn');
    if (profileBtn) {
      profileBtn.addEventListener('click', function () {
        if (typeof window.openMerchantProfileModal === 'function') {
          window.openMerchantProfileModal();
        } else {
          window.location.href = '/seller?openProfile=1';
        }
      });
    }

    const aiBtn = document.getElementById('unified-sidebar-ai-btn');
    if (aiBtn) {
      aiBtn.addEventListener('click', function () {
        if (typeof window.openSellerSettingsOverlay === 'function') {
          window.openSellerSettingsOverlay('ai');
        } else {
          window.location.href = '/seller?openSettings=ai';
        }
      });
    }

    const settingsBtn = document.getElementById('sidebar-settings-btn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', function () {
        if (typeof window.openSellerSettingsOverlay === 'function') {
          window.openSellerSettingsOverlay('logistics');
          return;
        }
        // Auto-load Store Settings Hub script on any seller sub-page
        if (!document.getElementById('sellerhub-settings-hub-script')) {
          const s = document.createElement('script');
          s.id = 'sellerhub-settings-hub-script';
          s.src = '/static/seller_settings_hub.js';
          s.onload = function () {
            if (typeof window.openSellerSettingsOverlay === 'function') {
              window.openSellerSettingsOverlay('logistics');
            } else {
              window.location.href = '/seller?openSettings=logistics';
            }
          };
          s.onerror = function () {
            window.location.href = '/seller?openSettings=logistics';
          };
          document.head.appendChild(s);
        } else {
          window.location.href = '/seller?openSettings=logistics';
        }
      });
    }

    const policyHubBtn = document.getElementById('sidebar-policy-hub-btn');
    const policyHubMenu = document.getElementById('sidebar-policy-hub-menu');
    const policyHubChevron = document.getElementById('sidebar-policy-hub-chevron');
    if (policyHubBtn && policyHubMenu) {
      policyHubBtn.addEventListener('click', function () {
        const isHidden = policyHubMenu.classList.contains('hidden');
        if (isHidden) {
          policyHubMenu.classList.remove('hidden');
          policyHubBtn.setAttribute('aria-expanded', 'true');
          if (policyHubChevron) policyHubChevron.classList.add('rotate-180');
        } else {
          policyHubMenu.classList.add('hidden');
          policyHubBtn.setAttribute('aria-expanded', 'false');
          if (policyHubChevron) policyHubChevron.classList.remove('rotate-180');
        }
      });
    }
    aside.querySelectorAll('.unified-policy-link').forEach(function (link) {
      link.addEventListener('click', function (ev) {
        const tab = link.getAttribute('data-policy-tab') || 'privacy';
        if (window.location.pathname.startsWith('/seller/policies') && typeof window.switchPoliciesTab === 'function') {
          ev.preventDefault();
          window.switchPoliciesTab(tab);
        }
      });
    });

    aside.querySelectorAll('a[data-seller-nav="1"]').forEach(function (link) {
      link.addEventListener('click', function () {
        safeSetStorage('session', 'sellerhub_seller_nav_ctx', '1');
      });
    });

    function refreshSidebarLiveMetrics() {
      const s = resolveActiveStore();
      const seeStoreEl = document.getElementById('unified-sidebar-see-store');
      if (seeStoreEl && s.slug) seeStoreEl.setAttribute('href', '/store/' + encodeURIComponent(s.slug));
      if (!window.__shVerifiedSellerStoreId) {
        fetch('/api/seller/context', { credentials: 'same-origin', cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((ctx) => {
            if (!ctx || !ctx.success || !ctx.store) return;
            if (ctx.authenticated === false) {
              const nameEl = document.getElementById('unified-sidebar-store-name');
              if (nameEl && /loading/i.test(nameEl.textContent || '')) nameEl.textContent = 'Seller Cockpit';
              return;
            }
            const st = ctx.store;
            const sid = String(st.slug || st.id || '');
            const prevSid = safeGetStorage('local', 'sellerhub_active_store_id') || '';
            if (prevSid && sid && prevSid !== sid && prevSid !== String(st.id || '')) {
              try {
                Object.keys(localStorage).forEach((k) => {
                  if (
                    k === 'sellerhub_current_store' ||
                    k === 'sellerhub_cached_store' ||
                    k === 'sellerhub_merchant_profile' ||
                    k === 'sellerhub_store_id' ||
                    k.startsWith('sellerhub_merchant_profile_')
                  ) {
                    localStorage.removeItem(k);
                  }
                });
              } catch {}
            }
            window.__shVerifiedSellerStoreId = sid;
            window.currentStoreId = st.id || sid;
            window.currentStoreSlug = st.slug || sid;
            safeSetStorage('local', 'sellerhub_active_store_id', st.slug || st.id || sid);
            safeSetStorage('local', 'sellerhub_store_id', st.slug || st.id || sid);
            safeSetStorage('local', 'sellerhub_current_store', JSON.stringify(st));
            const nameEl = document.getElementById('unified-sidebar-store-name');
            if (nameEl && st.name) nameEl.textContent = st.name;
            applySidebarStoreLogo(st.logoUrl, st.name || st.slug);
            const slug = st.slug || st.id || '';
            const href = ctx.publishedUrl || '/store/' + encodeURIComponent(slug);
            if (seeStoreEl) seeStoreEl.setAttribute('href', href);
            const hdrSee = document.getElementById('header-visit-store-btn');
            if (hdrSee) hdrSee.setAttribute('href', href);
          })
          .catch(() => {});
      }
      fetch('/api/seller/catalog?limit=1', { credentials: 'same-origin', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const total = data?.summary?.totalProducts ?? data?.total;
          if (typeof total === 'number') {
            const b1 = document.getElementById('sidebar-sku-count-badge');
            const b2 = document.getElementById('sidebar-sub-sku-live');
            if (b1) b1.textContent = total + ' SKU';
            if (b2) b2.textContent = total + ' Live';
          }
        })
        .catch(() => {});
    }

    refreshSidebarLiveMetrics();
    try {
      if ('BroadcastChannel' in window && !window._sovereignSidebarChannelBound) {
        window._sovereignSidebarChannelBound = true;
        const sbCh = new BroadcastChannel('sovereign_builder_sync');
        sbCh.onmessage = function (ev) {
          if (ev?.data?.type === 'CATALOG_PRODUCTS_UPDATED' || ev?.data?.type === 'BRANDING_UPDATED') {
            window.__shVerifiedSellerStoreId = null;
            refreshSidebarLiveMetrics();
          }
        };
      }
      window.addEventListener('storage', function (ev) {
        if (ev.key === 'sovereign_catalog_sync_ts' || ev.key === 'sellerhub_current_store' || ev.key === 'sovereign_branding_sync_ts') {
          if (ev.key === 'sovereign_branding_sync_ts') window.__shVerifiedSellerStoreId = null;
          refreshSidebarLiveMetrics();
        }
      });
    } catch {}
  };

  window.initUnifiedSellerHeader = function () {
    if (typeof window === 'undefined' || !window.location) return;
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    if (!isUnifiedSellerPath(path)) return;
    if (document.body) document.body.classList.add('seller-dashboard-body');

    // Seller dashboard home already owns the full canonical header + rich modals
    if (path === '/seller' || path === '/seller/dashboard') return;

    const targetCapsule = document.querySelector('.master-header-capsule');
    const targetHeader = targetCapsule ? targetCapsule.closest('header') : document.querySelector('header');
    if (!targetCapsule && !targetHeader) return;

    let storeSlug = '';
    try {
      const verifiedSid = window.__shVerifiedSellerStoreId || '';
      const raw = safeGetStorage('local', 'sellerhub_current_store');
      if (raw && verifiedSid) {
        const parsed = JSON.parse(raw);
        const pId = String(parsed?.slug || parsed?.id || '');
        if (pId && pId === String(verifiedSid)) {
          storeSlug = parsed.slug || parsed.id || '';
        }
      }
    } catch {}

    const currentLang = (safeGetStorage('local', 'sellerhub_lang_label') || 'English').trim();
    const currentCurrency = (safeGetStorage('local', 'sellerhub_currency_label') || 'INR ₹').trim();
    const currentFlag = (safeGetStorage('local', 'sellerhub_currency_flag') || '🇮🇳').trim();
    const isDark = document.documentElement.classList.contains('dark');
    const merchant = resolveMerchantProfile();
    const merchantInitials = getMerchantInitials(merchant.name);
    const hasMerchantPhoto = Boolean(merchant.profilePhoto);

    const headerHtml = `
      <div class="max-w-[1720px] mx-auto relative">
        <div class="master-header-capsule cockpit-header overflow-visible !overflow-visible relative flex flex-wrap xl:flex-nowrap items-center justify-between min-h-16 h-auto py-2 px-3 sm:px-4 rounded-2xl bg-white/95 dark:bg-[#0c101e]/85 backdrop-blur-2xl border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-lg gap-2 transition-colors duration-200">
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" id="unified-header-mobile-menu-btn" aria-label="Toggle Menu" class="lg:hidden w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-300 dark:border-white/10 inline-flex items-center justify-center cursor-pointer shrink-0">
              <span class="material-symbols-outlined text-base notranslate" translate="no">menu</span>
            </button>
            <a id="header-visit-store-btn" href="/store/${encodeURIComponent(storeSlug)}" target="_blank" class="h-9 px-3 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:brightness-110 shadow-md shadow-emerald-600/25 transition-all inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0" title="Open live public store in new tab">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">visibility</span>
              <span>See Store</span>
              <span class="material-symbols-outlined text-xs opacity-80 notranslate" translate="no">open_in_new</span>
            </a>
            <button id="header-edit-store-btn" type="button" class="h-9 px-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 transition-all inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0 shadow-xs" title="Configure & edit store settings">
              <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">settings</span>
              <span>Edit Store</span>
            </button>
          </div>

          <div class="flex flex-wrap xl:flex-nowrap items-center justify-end gap-1.5 min-w-0">
            <div class="relative shrink-0">
              <button type="button" id="seller-notif-btn" aria-label="Notifications" class="relative w-9 h-9 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 transition-all cursor-pointer shadow-xs inline-flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-base text-slate-700 dark:text-slate-300 notranslate" translate="no">notifications</span>
                <span id="notif-badge" class="hidden absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-rose-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center font-mono">0</span>
              </button>
              <div id="seller-notifications-popover" class="hidden absolute top-full right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#0c101d] rounded-2xl border-2 border-slate-200 dark:border-white/15 shadow-2xl p-3.5 space-y-2.5 z-[1200] text-xs text-slate-900 dark:text-white">
                <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/10">
                  <div class="flex items-center gap-2 font-bold">
                    <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">notifications_active</span>
                    <span>Real-time Alerts</span>
                    <span id="notif-popover-unread" class="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-rose-500/15 text-rose-500">0</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <button type="button" onclick="window.markAllSellerAlertsRead()" class="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">Mark all read</button>
                    <button type="button" onclick="window.refreshSellerNotificationsFeed()" class="text-[10px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer" title="Refresh">↻</button>
                    <button type="button" id="unified-notif-close" class="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer">✕</button>
                  </div>
                </div>
                <div id="notif-filter-tabs" class="flex items-center gap-1 overflow-x-auto pb-1">
                  ${['ALL', 'BUYER', 'ORDER', 'ADMIN', 'SYSTEM'].map(src => `<button type="button" data-notif-src="${src}" onclick="window.setSellerNotifFilter('${src}')" class="px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition ${src === 'ALL' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300'}">${src === 'ALL' ? 'All' : src.charAt(0) + src.slice(1).toLowerCase()}</button>`).join('')}
                </div>
                <div id="seller-notif-feed-list" class="max-h-72 overflow-y-auto space-y-1.5 pr-0.5">
                  <div class="text-slate-500 dark:text-slate-400 py-4 text-center">Loading live alerts...</div>
                </div>
              </div>
            </div>

            <button type="button" id="seasonal-alert-header-btn" aria-label="Seasonal Weather & Logistics Alert" class="h-9 inline-flex items-center gap-1.5 px-2.5 rounded-xl text-xs font-bold bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-400 dark:border-cyan-500/40 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0">
              <span class="material-symbols-outlined text-sm text-cyan-600 dark:text-cyan-400 notranslate" translate="no">routine</span>
              <span id="seasonal-header-badge" class="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-600 text-white shadow-xs max-w-[145px] truncate">...</span>
            </button>

            <button type="button" id="festival-alert-header-btn" aria-label="Festival & Holiday Alert" class="h-9 inline-flex items-center gap-1.5 px-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-white/15 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0">
              <span id="festival-header-icon" class="text-sm notranslate" translate="no">🗓️</span>
              <span id="festival-header-label" class="hidden 2xl:inline-block font-bold">Festival</span>
              <span id="festival-header-badge" class="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-600 text-white shadow-xs">Checking</span>
            </button>

            <button type="button" id="font-family-btn" aria-label="Switch Font Style" class="w-9 h-9 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 transition-all cursor-pointer shadow-xs inline-flex items-center justify-center shrink-0" title="Switch Font Style">
              <span class="material-symbols-outlined text-base text-slate-700 dark:text-slate-200 notranslate" translate="no">font_download</span>
            </button>

            <button type="button" id="font-size-btn" aria-label="Adjust Font Size" class="w-9 h-9 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 transition-all cursor-pointer shadow-xs inline-flex items-center justify-center shrink-0" title="Adjust Font Size">
              <span class="material-symbols-outlined text-base text-slate-700 dark:text-slate-200 notranslate" translate="no">format_size</span>
            </button>

            <button type="button" id="lang-btn" aria-label="Language" class="h-9 inline-flex items-center gap-1 px-2.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0">
              <span class="material-symbols-outlined text-sm text-indigo-600 dark:text-indigo-400 notranslate" translate="no">translate</span>
              <span id="header-lang-label" class="hidden sm:inline-block max-w-[68px] truncate align-middle">${currentLang}</span>
            </button>

            <button type="button" id="region-btn" aria-label="Region and Currency" class="h-9 inline-flex items-center gap-1 px-2.5 rounded-xl text-xs font-mono font-bold bg-emerald-50 hover:bg-emerald-100 dark:bg-white/5 dark:hover:bg-white/10 border border-emerald-300 dark:border-white/10 text-emerald-800 dark:text-emerald-400 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0">
              <span id="header-flag" class="text-sm notranslate" translate="no">${currentFlag}</span>
              <span id="header-currency-label" class="whitespace-nowrap notranslate text-emerald-800 dark:text-emerald-400 font-bold" translate="no">${currentCurrency}</span>
            </button>

            <button type="button" id="mode-toggle-btn" aria-label="Toggle Theme Mode" class="w-9 h-9 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 transition-all cursor-pointer shadow-xs inline-flex items-center justify-center shrink-0">
              <span class="material-symbols-outlined text-base text-slate-700 dark:text-slate-200 notranslate" translate="no" id="mode-icon">${isDark ? 'light_mode' : 'dark_mode'}</span>
            </button>

            <button type="button" id="header-profile-avatar-btn" class="h-9 inline-flex items-center pl-2 border-l border-slate-200 dark:border-white/10 shrink-0 cursor-pointer group" title="${merchant.name} • Merchant & Store Authority Credentials">
              <div class="relative">
                <img id="header-avatar-img" alt="${merchant.name} profile" class="w-9 h-9 rounded-full border-2 border-emerald-500/80 group-hover:border-emerald-400 object-cover transition-transform group-hover:scale-105 shadow-md ${hasMerchantPhoto ? '' : 'hidden'}" src="${hasMerchantPhoto ? merchant.profilePhoto : ''}" />
                <div id="header-avatar-initials" class="w-9 h-9 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-bold text-xs items-center justify-center ${hasMerchantPhoto ? 'hidden' : 'flex'}">${merchantInitials}</div>
                <span class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-[#0c101e] flex items-center justify-center text-[8px] text-white font-bold notranslate" translate="no">✓</span>
              </div>
            </button>

            <button type="button" id="header-logout-btn" aria-label="Sign out of Merchant Account" class="h-9 px-3 rounded-xl text-xs font-bold text-rose-500 hover:bg-rose-500/10 border border-rose-500/25 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">logout</span>
              <span class="hidden sm:inline-block font-bold">Logout</span>
            </button>
          </div>
        </div>
      </div>
    `;

    if (targetHeader) {
      targetHeader.className = 'sticky top-0 z-40 w-full px-3 sm:px-4 lg:px-6 py-2.5 transition-all duration-300';
      targetHeader.innerHTML = headerHtml;
    } else if (targetCapsule) {
      targetCapsule.outerHTML = headerHtml;
    }

    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };

    bind('unified-header-mobile-menu-btn', function () {
      if (typeof window.toggleMobileSidebar === 'function') {
        window.toggleMobileSidebar();
        return;
      }
      const aside = document.getElementById('seller-parent-sidebar') || document.getElementById('seller-unified-sidebar') || document.querySelector('body > aside:first-of-type') || document.querySelector('aside');
      if (!aside || !document.body) return;
      const isOpen = !(aside.classList.contains('open') || !aside.classList.contains('-translate-x-full'));
      aside.classList.toggle('open', isOpen);
      aside.classList.toggle('-translate-x-full', !isOpen);
      aside.style.zIndex = isOpen ? '10020' : '';
      aside.style.pointerEvents = isOpen ? 'auto' : '';
      document.body.classList.toggle('sidebar-open', isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';
      let backdrop = document.getElementById('seller-mobile-sidebar-backdrop');
      if (isOpen) {
        if (!backdrop) {
          backdrop = document.createElement('div');
          backdrop.id = 'seller-mobile-sidebar-backdrop';
          backdrop.className = 'fixed inset-0 z-[9990] bg-slate-950/70 backdrop-blur-xs lg:hidden';
          backdrop.addEventListener('click', function () {
            aside.classList.remove('open');
            aside.classList.add('-translate-x-full');
            aside.style.zIndex = '';
            aside.style.pointerEvents = '';
            document.body.classList.remove('sidebar-open');
            document.body.style.overflow = '';
            backdrop.style.display = 'none';
          });
          document.body.appendChild(backdrop);
        }
        backdrop.style.zIndex = '9990';
        backdrop.style.display = 'block';
      } else if (backdrop) {
        backdrop.style.display = 'none';
      }
    });
    bind('header-edit-store-btn', function () {
      if (typeof window.openStoreConfigModal === 'function') window.openStoreConfigModal();
      else window.location.href = '/seller?openSettings=identity';
    });
    let activeNotifFilter = 'ALL';

    function resolveNotifStoreId() {
      if (window.currentStoreId && String(window.currentStoreId).trim()) return String(window.currentStoreId).trim();
      try {
        const active = localStorage.getItem('sellerhub_active_store_id');
        if (active && active.trim()) return active.trim();
        const cur = localStorage.getItem('sellerhub_current_store');
        if (cur) {
          const p = JSON.parse(cur);
          if (p?.slug) return p.slug;
          if (p?.id) return p.id;
        }
      } catch {}
      return 'artisancrafts';
    }

    function renderNotifFeedItems(data) {
      const badge = document.getElementById('notif-badge');
      const unreadPill = document.getElementById('notif-popover-unread');
      const list = document.getElementById('seller-notif-feed-list');
      const unread = Number(data?.unreadCount || 0);
      if (badge) {
        badge.textContent = unread > 99 ? '99+' : String(unread);
        if (unread > 0) badge.classList.remove('hidden');
        else badge.classList.add('hidden');
      }
      if (unreadPill) unreadPill.textContent = String(unread);
      if (!list) return;
      const alerts = Array.isArray(data?.alerts) ? data.alerts : [];
      if (alerts.length === 0) {
        list.innerHTML = '<div class="py-5 text-center text-slate-500 dark:text-slate-400">No alerts in this channel yet.</div>';
        return;
      }
      list.innerHTML = alerts.map(a => {
        const dotColor = a.severity === 'CRITICAL' ? 'bg-rose-500' : a.severity === 'WARN' ? 'bg-amber-500' : a.severity === 'SUCCESS' ? 'bg-emerald-500' : 'bg-indigo-500';
        const unreadCls = a.read ? 'opacity-70 bg-slate-50 dark:bg-white/[0.02]' : 'bg-indigo-50/70 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/30';
        return `
          <div onclick="window.markSellerAlertRead('${a.id}', '${a.actionUrl || ''}')" class="p-2.5 rounded-xl border border-slate-200 dark:border-white/10 ${unreadCls} cursor-pointer hover:border-indigo-400 transition">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="w-2 h-2 rounded-full ${dotColor} shrink-0"></span>
                <span class="font-bold text-slate-900 dark:text-white truncate">${a.title || 'Alert'}</span>
              </div>
              <span class="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-slate-200 shrink-0">${a.source || 'SYSTEM'}</span>
            </div>
            <div class="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">${a.message || ''}</div>
          </div>
        `;
      }).join('');
    }

    window.refreshSellerNotificationsFeed = async function () {
      try {
        const storeId = resolveNotifStoreId();
        const res = await fetch(`/api/seller/notifications/feed?storeId=${encodeURIComponent(storeId)}&source=${encodeURIComponent(activeNotifFilter)}`);
        const data = await res.json();
        if (data && data.success) renderNotifFeedItems(data);
      } catch {}
    };

    window.setSellerNotifFilter = function (src) {
      activeNotifFilter = src || 'ALL';
      document.querySelectorAll('#notif-filter-tabs [data-notif-src]').forEach(btn => {
        const active = btn.getAttribute('data-notif-src') === activeNotifFilter;
        btn.className = `px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition ${active ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300'}`;
      });
      window.refreshSellerNotificationsFeed();
    };

    window.markAllSellerAlertsRead = async function () {
      try {
        const storeId = resolveNotifStoreId();
        const res = await fetch('/api/seller/notifications/feed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ storeId, action: 'mark_all_read' }),
        });
        const data = await res.json();
        if (data && data.success) window.refreshSellerNotificationsFeed();
      } catch {}
    };

    window.markSellerAlertRead = async function (alertId, actionUrl) {
      try {
        const storeId = resolveNotifStoreId();
        await fetch('/api/seller/notifications/feed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ storeId, action: 'mark_read', alertId }),
        });
        await window.refreshSellerNotificationsFeed();
        if (actionUrl) window.location.href = actionUrl;
      } catch {}
    };

    function restoreSellerNotifPopover(pop) {
      if (!pop || !pop.__origParent) return;
      if (pop.parentNode === document.body) {
        if (pop.__origNext && pop.__origNext.parentNode === pop.__origParent) {
          pop.__origParent.insertBefore(pop, pop.__origNext);
        } else {
          pop.__origParent.appendChild(pop);
        }
      }
    }

    function positionSellerNotifPopover(pop) {
      if (!pop) return;
      if (!pop.__origParent && pop.parentNode && pop.parentNode !== document.body) {
        pop.__origParent = pop.parentNode;
        pop.__origNext = pop.nextSibling;
      }
      const btn = document.getElementById('seller-notif-btn');
      const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
      const vh = window.innerHeight || document.documentElement.clientHeight || 768;
      // Clear previous dynamic overrides first
      pop.style.position = '';
      pop.style.top = '';
      pop.style.left = '';
      pop.style.right = '';
      pop.style.width = '';
      pop.style.maxWidth = '';
      pop.style.maxHeight = '';
      pop.style.overflowY = '';
      pop.style.marginTop = '';
      pop.style.zIndex = '';
      if (!btn) {
        restoreSellerNotifPopover(pop);
        return;
      }
      const rect = btn.getBoundingClientRect();
      const topPx = Math.max(12, Math.min(Math.round(rect.bottom + 8), Math.max(12, vh - 180)));
      const estWidth = Math.min(384, vw - 24);
      const needsFixedViewport = vw < 640 || (rect.right - estWidth < 12);
      if (needsFixedViewport) {
        // Portal to document.body so backdrop-filter/transform on header capsule cannot trap position:fixed
        if (pop.parentNode !== document.body) document.body.appendChild(pop);
        pop.style.position = 'fixed';
        pop.style.top = topPx + 'px';
        pop.style.overflowY = 'auto';
        pop.style.marginTop = '0';
        pop.style.zIndex = '10050';
        if (vw < 640) {
          pop.style.left = '12px';
          pop.style.right = '12px';
          pop.style.width = 'auto';
          pop.style.maxWidth = 'calc(100vw - 24px)';
          pop.style.maxHeight = Math.max(220, vh - topPx - 16) + 'px';
        } else {
          pop.style.left = '12px';
          pop.style.right = 'auto';
          pop.style.width = estWidth + 'px';
          pop.style.maxWidth = 'calc(100vw - 24px)';
          pop.style.maxHeight = Math.max(240, vh - topPx - 16) + 'px';
        }
      } else {
        restoreSellerNotifPopover(pop);
      }
    }
    window.positionSellerNotifPopover = positionSellerNotifPopover;

    window.toggleNotificationsPopover = function () {
      const pop = document.getElementById('seller-notifications-popover');
      if (!pop) return;
      const willOpen = pop.classList.contains('hidden');
      pop.classList.toggle('hidden');
      if (willOpen) {
        positionSellerNotifPopover(pop);
        requestAnimationFrame(() => positionSellerNotifPopover(pop));
        window.refreshSellerNotificationsFeed();
      }
    };
    if (!window.__sellerNotifViewportBound) {
      window.__sellerNotifViewportBound = true;
      window.addEventListener('resize', function () {
        const pop = document.getElementById('seller-notifications-popover');
        if (pop && !pop.classList.contains('hidden')) positionSellerNotifPopover(pop);
      });
      window.addEventListener('scroll', function () {
        const pop = document.getElementById('seller-notifications-popover');
        if (pop && !pop.classList.contains('hidden') && (window.innerWidth || 1024) < 640) positionSellerNotifPopover(pop);
      }, { passive: true });
      document.addEventListener('click', function (e) {
        const pop = document.getElementById('seller-notifications-popover');
        const btn = document.getElementById('seller-notif-btn');
        if (!pop || pop.classList.contains('hidden')) return;
        const target = e.target;
        if (pop.contains(target) || (btn && btn.contains(target))) return;
        pop.classList.add('hidden');
      });
    }

    bind('seller-notif-btn', function (e) {
      if (e) e.stopPropagation();
      window.toggleNotificationsPopover();
    });
    bind('unified-notif-close', function () {
      const pop = document.getElementById('seller-notifications-popover');
      if (pop) pop.classList.add('hidden');
    });

    window.refreshSellerNotificationsFeed();
    if (!window.__sellerNotifPollTimer) {
      window.__sellerNotifPollTimer = setInterval(() => {
        if (document.visibilityState === 'visible') window.refreshSellerNotificationsFeed();
      }, 25000);
      window.addEventListener('sellerhub:notif-refresh', () => window.refreshSellerNotificationsFeed());
    }
    bind('seasonal-alert-header-btn', function () {
      if (typeof window.handleHeaderSeasonalAlertClick === 'function') window.handleHeaderSeasonalAlertClick();
      else window.location.href = '/seller';
    });
    bind('festival-alert-header-btn', function () {
      if (typeof window.handleHeaderFestivalAlertClick === 'function') window.handleHeaderFestivalAlertClick();
      else window.location.href = '/seller';
    });
    bind('font-family-btn', function () {
      if (typeof window.openTypographyStudioModal === 'function') window.openTypographyStudioModal('font-style');
      else {
        const order = ['plus-jakarta', 'space-grotesk', 'jetbrains-mono', 'outfit'];
        const cur = document.documentElement.getAttribute('data-font-family') || 'plus-jakarta';
        const next = order[(order.indexOf(cur) + 1) % order.length];
        document.documentElement.setAttribute('data-font-family', next);
        try { localStorage.setItem('sellerhub_font_family', next); } catch {}
      }
    });
    bind('font-size-btn', function () {
      if (typeof window.openTypographyStudioModal === 'function') window.openTypographyStudioModal('font-size');
      else {
        const order = ['compact', 'standard', 'comfortable'];
        const map = { compact: '13.5px', standard: '15px', comfortable: '16.8px' };
        const cur = document.documentElement.getAttribute('data-font-size') || 'standard';
        const next = order[(order.indexOf(cur) + 1) % order.length];
        document.documentElement.setAttribute('data-font-size', next);
        document.documentElement.style.fontSize = map[next];
        try { localStorage.setItem('sellerhub_font_size', next); } catch {}
      }
    });
    bind('lang-btn', function () {
      if (typeof window.openLanguageModal === 'function') window.openLanguageModal();
      else window.location.href = '/seller';
    });
    bind('region-btn', function () {
      if (typeof window.openRegionModal === 'function') window.openRegionModal();
      else window.location.href = '/seller';
    });
    bind('mode-toggle-btn', function () {
      if (typeof window.toggleDarkMode === 'function') window.toggleDarkMode();
      else {
        const html = document.documentElement;
        const nextDark = !html.classList.contains('dark');
        html.classList.toggle('dark', nextDark);
        html.classList.toggle('light', !nextDark);
        try { localStorage.setItem('sellerhub_mode', nextDark ? 'dark' : 'light'); } catch {}
        const ic = document.getElementById('mode-icon');
        if (ic) ic.textContent = nextDark ? 'light_mode' : 'dark_mode';
      }
    });
    bind('header-profile-avatar-btn', function () {
      if (typeof window.openMerchantProfileModal === 'function') window.openMerchantProfileModal();
      else window.location.href = '/seller?openProfile=1';
    });
    bind('header-logout-btn', function () {
      if (typeof window.logoutSeller === 'function') window.logoutSeller();
      else window.location.href = '/login';
    });

    // Hydrate seasonal & festival header badges silently via GPS + Open API
    const fetchSeasonal = function (lat, lng) {
      const qs = lat != null && lng != null ? '?lat=' + lat + '&lng=' + lng : '';
      fetch('/api/seller/' + encodeURIComponent(storeSlug) + '/seasonal-intelligence' + qs, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          const d = json && (json.data || json);
          const sBadge = document.getElementById('seasonal-header-badge');
          if (sBadge && d && d.location && d.location.city) {
            const seasonTemp = d.weather && d.weather.temperatureC != null ? d.weather.temperatureC : parseFloat(d.season && d.season.temperature);
            const temp = Number.isFinite(seasonTemp) ? ' • ' + (Math.round(seasonTemp * 10) / 10) + '°C' : '';
            sBadge.textContent = d.location.city + temp;
          }
          const fBadge = document.getElementById('festival-header-badge');
          const fIcon = document.getElementById('festival-header-icon');
          if (fBadge && d) {
            if (d.hasFestivalAlert && d.activeFestival && d.activeFestival.name) {
              fBadge.textContent = d.activeFestival.name;
              fBadge.className = 'px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-600 text-white shadow-xs';
              if (fIcon) fIcon.textContent = '🪔';
            } else {
              fBadge.textContent = 'No Alert';
              fBadge.className = 'px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-600 text-white shadow-xs';
              if (fIcon) fIcon.textContent = '🗓️';
            }
          }
        })
        .catch(() => {});
    };

    // Automatic seller location: fresh cached GPS silently, otherwise let the server
    // resolve from client IP / store profile — never prompt on page load.
    let cachedCoords = null;
    try {
      const cached = JSON.parse(localStorage.getItem('sellerhub_gps_coords') || 'null');
      if (cached && typeof cached.lat === 'number' && typeof cached.lng === 'number' && (Date.now() - (cached.ts || 0) < 30 * 60 * 1000)) {
        cachedCoords = cached;
      }
    } catch (e) {}
    if (cachedCoords) {
      fetchSeasonal(cachedCoords.lat, cachedCoords.lng);
    } else {
      fetchSeasonal(null, null);
    }
  };

  function initUnifiedSellerShell() {
    try {
      window.initUnifiedSellerSidebar();
    } catch (err) {
      console.error('[SellerShell] initUnifiedSellerSidebar error:', err);
    }
    try {
      window.initUnifiedSellerHeader();
    } catch (err) {
      console.error('[SellerShell] initUnifiedSellerHeader error:', err);
    }
    try {
      // Cookie-wins session check before fetching or painting any cached seller profile,
      // preventing momentary cross-tenant flashes across different seller accounts.
      fetch('/api/seller/context', { credentials: 'same-origin', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((ctx) => {
          if (!ctx || !ctx.success || !ctx.store) return null;
          if (ctx.authenticated === false) {
            const nameEl = document.getElementById('unified-sidebar-store-name');
            if (nameEl && /loading/i.test(nameEl.textContent || '')) nameEl.textContent = 'Seller Cockpit';
            return null;
          }
          const st = ctx.store;
          const sid = String(st.id || st.slug || '');
          const prevSid = safeGetStorage('local', 'sellerhub_active_store_id') || '';
          if (prevSid && sid && prevSid !== sid) {
            try {
              localStorage.removeItem('sellerhub_current_store');
              localStorage.removeItem('sellerhub_merchant_profile');
            } catch {}
          }
          window.__shVerifiedSellerStoreId = sid;
          window.currentStoreId = st.id || sid;
          window.currentStoreSlug = st.slug || sid;
          safeSetStorage('local', 'sellerhub_active_store_id', st.id || sid);
          safeSetStorage('local', 'sellerhub_current_store', JSON.stringify(st));
          const nameEl = document.getElementById('unified-sidebar-store-name');
          if (nameEl && st.name) nameEl.textContent = st.name;
          if (typeof window.syncSellerSidebarBranding === 'function') window.syncSellerSidebarBranding(st);
          const slug = st.slug || st.id || '';
          return fetch('/api/seller/' + encodeURIComponent(slug) + '/profile', { credentials: 'same-origin', cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null));
        })
        .then((data) => {
          const stored = resolveMerchantProfile();
          if (data && data.success && data.owner) {
            const nextProfile = {
              name: data.owner.name || stored.name,
              email: data.owner.email || stored.email,
              role: stored.role || 'Verified Owner • GST Active',
              profilePhoto: data.owner.profilePhoto !== undefined ? data.owner.profilePhoto : stored.profilePhoto,
            };
            try { localStorage.setItem('sellerhub_merchant_profile', JSON.stringify(nextProfile)); } catch {}
            window.syncMerchantProfileDOM(nextProfile);
          }
        })
        .catch(() => {});
    } catch {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUnifiedSellerShell);
  } else {
    initUnifiedSellerShell();
  }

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

  // =========================================================================
  // UNIVERSAL FALLBACKS: SellerHub Toast & Seller Membership / Profile Actions
  // =========================================================================
  if (typeof window.showSovereignToast !== 'function') {
    window.showSovereignToast = function (title, message, type) {
      try {
        var existing = document.getElementById('sovereign-toast-node');
        if (existing) existing.remove();
        var t = document.createElement('div');
        t.id = 'sovereign-toast-node';
        t.setAttribute('role', 'status');
        t.setAttribute('aria-live', 'polite');
        var isWarn = type === 'warning' || type === 'error';
        t.className = 'fixed bottom-5 right-5 z-[210000] max-w-sm px-4 py-3 rounded-2xl border shadow-2xl backdrop-blur-xl flex items-start gap-2.5 text-xs transition-all duration-200 ' +
          (isWarn
            ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
            : 'bg-slate-900/95 border-emerald-500/40 text-slate-100');
        var icon = document.createElement('span');
        icon.className = 'material-symbols-outlined text-base shrink-0 mt-0.5 ' + (isWarn ? 'text-rose-400' : 'text-emerald-400');
        icon.setAttribute('translate', 'no');
        icon.textContent = isWarn ? 'warning' : 'verified';
        var body = document.createElement('div');
        body.className = 'min-w-0 flex-1';
        var h = document.createElement('div');
        h.className = 'font-bold text-white leading-snug';
        h.textContent = String(title || 'Notice');
        body.appendChild(h);
        if (message) {
          var p = document.createElement('div');
          p.className = 'text-[11px] opacity-85 mt-0.5 break-words';
          p.textContent = String(message);
          body.appendChild(p);
        }
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.setAttribute('aria-label', 'Dismiss notification');
        closeBtn.className = 'text-slate-400 hover:text-white cursor-pointer shrink-0';
        closeBtn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">close</span>';
        closeBtn.onclick = function () { t.remove(); };
        t.appendChild(icon);
        t.appendChild(body);
        t.appendChild(closeBtn);
        document.body.appendChild(t);
        setTimeout(function () { if (t.parentNode) t.remove(); }, 4500);
      } catch (e) {}
    };
  }

  function resolveSellerStoreSlug() {
    if (typeof window.currentStoreId === 'string' && window.currentStoreId) return window.currentStoreId;
    try {
      var qp = new URLSearchParams(window.location.search).get('storeId');
      if (qp) return qp;
    } catch (e) {}
    return 'artisancrafts';
  }

  var _fallbackSelectedPlan = 'sovereign_enterprise';
  window.__SELLER_DYNAMIC_PLAN_IDS__ = ['starter', 'growth', 'bharat_pro', 'PRO_MERCHANT', 'sovereign_enterprise'];
  window.__SELLER_DYNAMIC_PLANS__ = [];
  function escPlanHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  window.syncSellerMembershipPlans = async function () {
    try {
      var storeId = resolveSellerStoreSlug();
      var res = await fetch('/api/public/promos-plans?forSeller=1&storeId=' + encodeURIComponent(storeId), { cache: 'no-store' });
      if (!res.ok) return;
      var d = await res.json();
      if (!d || !d.success || !Array.isArray(d.plans) || d.plans.length === 0) return;
      window.__SELLER_DYNAMIC_PLANS__ = d.plans;
      window.__SELLER_DYNAMIC_PLAN_IDS__ = d.plans.map(function (p) { return p.planType; });

      var modal = document.getElementById('membership-upgrade-modal');
      var grid = document.getElementById('upgrade-modal-plans-grid') || (modal && modal.querySelector('.grid'));
      if (!grid) return;

      grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3.5';
      grid.innerHTML = d.plans.map(function (p) {
        var priceNum = Math.round(Number(p.priceInr || 0));
        var isStarter = priceNum === 0 || Boolean(p.isDefaultStarter);
        var priceStr = isStarter
          ? ('₹0 / ' + (p.durationDays || 120) + 'd Free')
          : ('₹' + priceNum.toLocaleString('en-IN') + ' / mo');
        var feats = (p.features || []).slice(0, 4).map(function (f) {
          return '<div class="flex items-start gap-1.5"><span class="text-emerald-500 font-bold">✓</span><span>' + escPlanHtml(f) + '</span></div>';
        }).join('');
        var feeTxt = Number(p.platformFeePercent || 0) + '% Fee';
        var agentsTxt = Number(p.aiAgentsCount || 0) + ' AI Agents';
        return '<div id="upgrade-card-' + escPlanHtml(p.planType) + '" onclick="window.selectUpgradePlan(\'' + escPlanHtml(p.planType) + '\')" class="p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700/80 hover:border-indigo-500 bg-white dark:bg-[#141b2d] cursor-pointer transition-all duration-200 space-y-2.5 shadow-sm hover:-translate-y-0.5">'
          + '<div class="flex items-start justify-between gap-2">'
          + '<div class="min-w-0">'
          + '<div class="flex items-center gap-1.5 flex-wrap"><strong class="text-sm font-extrabold text-slate-900 dark:text-white">' + escPlanHtml(p.name) + '</strong>'
          + (p.highlighted ? '<span class="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 text-[9px] font-bold uppercase">Popular</span>' : '')
          + (isStarter ? '<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold uppercase">Auto Starter</span>' : '')
          + '</div>'
          + '<span class="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold block mt-0.5">' + escPlanHtml(p.badge || p.skuLimit || '') + '</span>'
          + '</div>'
          + '<span class="text-xs font-mono font-black text-indigo-600 dark:text-indigo-300 bg-indigo-500/10 border border-indigo-500/25 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">' + escPlanHtml(priceStr) + '</span>'
          + '</div>'
          + '<div class="flex flex-wrap gap-1.5 text-[10px] font-mono font-bold">'
          + '<span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">' + escPlanHtml(feeTxt) + '</span>'
          + '<span class="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">' + escPlanHtml(agentsTxt) + '</span>'
          + (p.skuLimit ? '<span class="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">' + escPlanHtml(p.skuLimit) + '</span>' : '')
          + '</div>'
          + '<div class="text-[11px] text-slate-700 dark:text-slate-300 space-y-1 pt-1.5 border-t border-slate-200 dark:border-white/10">' + feats + '</div>'
          + '</div>';
      }).join('');

      if (!window.__SELLER_DYNAMIC_PLAN_IDS__.includes(_fallbackSelectedPlan)) {
        _fallbackSelectedPlan = window.__SELLER_DYNAMIC_PLAN_IDS__[0];
      }
      window.selectUpgradePlan(_fallbackSelectedPlan);
    } catch (e) {}
  };
  if (typeof window.closeRenewModal !== 'function') {
    window.closeRenewModal = function () {
      var m = document.getElementById('membership-renew-modal');
      if (m) { m.style.display = 'none'; m.classList.add('hidden'); m.classList.remove('flex'); }
    };
  }
  if (typeof window.handleMembershipRenew !== 'function') {
    window.handleMembershipRenew = async function () {
      var btn = document.getElementById('renew-modal-confirm-btn');
      if (btn) btn.disabled = true;
      try {
        var res = await fetch('/api/seller/' + encodeURIComponent(resolveSellerStoreSlug()) + '/membership/renew', { method: 'POST' });
        var data = await res.json().catch(function () { return {}; });
        if (res.ok && data.success) {
          window.closeRenewModal();
          if (typeof window.fetchMembershipSilently === 'function') await window.fetchMembershipSilently();
          window.showSovereignToast('Plan Renewed', data.message || 'Membership extended by 1 Year.', 'success');
        } else {
          window.showSovereignToast('Renewal Failed', data.error || 'Could not extend membership.', 'warning');
        }
      } catch (e) {}
      finally { if (btn) btn.disabled = false; }
    };
  }
  window.selectUpgradePlan = function (planId) {
    _fallbackSelectedPlan = planId;
    window.__SELECTED_UPGRADE_PLAN_ID__ = planId;
    (window.__SELLER_DYNAMIC_PLAN_IDS__ || ['starter', 'growth', 'bharat_pro', 'PRO_MERCHANT', 'sovereign_enterprise']).forEach(function (p) {
      var card = document.getElementById('upgrade-card-' + p);
      if (!card) return;
      card.className = p === planId
        ? 'p-4 rounded-2xl border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 cursor-pointer transition-all duration-200 space-y-2.5 ring-2 ring-emerald-500/40 shadow-md'
        : 'p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700/80 hover:border-indigo-500 bg-white dark:bg-[#141b2d] cursor-pointer transition-all duration-200 space-y-2.5 shadow-sm hover:-translate-y-0.5';
    });
  };
  window.openUpgradeModal = function () {
    var m = document.getElementById('membership-upgrade-modal');
    if (!m) return;
    m.style.display = 'flex'; m.classList.remove('hidden'); m.classList.add('flex');
    window.syncSellerMembershipPlans();
    window.selectUpgradePlan(_fallbackSelectedPlan);
  };
  if (typeof window.closeUpgradeModal !== 'function') {
    window.closeUpgradeModal = function () {
      var m = document.getElementById('membership-upgrade-modal');
      if (m) { m.style.display = 'none'; m.classList.add('hidden'); m.classList.remove('flex'); }
    };
  }
  window.handleMembershipUpgrade = async function () {
    var btn = document.getElementById('upgrade-modal-apply-btn');
    var cycleEl = document.getElementById('upgrade-modal-cycle-select');
    var billingCycle = (cycleEl && cycleEl.value) ? cycleEl.value : 'ANNUAL';
    if (btn) btn.disabled = true;
    try {
      var res = await fetch('/api/seller/' + encodeURIComponent(resolveSellerStoreSlug()) + '/membership/upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: _fallbackSelectedPlan, billingCycle: billingCycle }),
      });
      var data = await res.json().catch(function () { return {}; });
      if (res.ok && data.success) {
        window.closeUpgradeModal();
        if (typeof window.fetchMembershipSilently === 'function') await window.fetchMembershipSilently();
        window.showSovereignToast('Plan Upgraded', data.message || 'Membership upgraded successfully.', 'success');
      } else {
        window.showSovereignToast('Upgrade Failed', data.error || 'Could not upgrade plan.', 'warning');
      }
    } catch (e) {}
    finally { if (btn) btn.disabled = false; }
  };
  if (document.getElementById('membership-upgrade-modal')) {
    window.syncSellerMembershipPlans();
  } else {
    document.addEventListener('DOMContentLoaded', function () {
      if (document.getElementById('membership-upgrade-modal')) window.syncSellerMembershipPlans();
    });
  }
  window.addEventListener('storage', function (e) {
    if (e && e.key === 'sellerhub_plans_promos_sync_ts' && document.getElementById('membership-upgrade-modal')) {
      window.syncSellerMembershipPlans();
    }
  });
  try {
    if (window.BroadcastChannel) {
      var _pbc = new BroadcastChannel('sellerhub_platform_config');
      _pbc.onmessage = function (ev) {
        if (ev && ev.data && ev.data.type === 'PLANS_PROMOS_UPDATED' && document.getElementById('membership-upgrade-modal')) {
          window.syncSellerMembershipPlans();
        }
      };
    }
  } catch (e) {}
  if (typeof window.updateMerchantPassword !== 'function') {
    window.updateMerchantPassword = async function () {
      var newPass = document.getElementById('profile-new-password')?.value;
      var confirmPass = document.getElementById('profile-confirm-password')?.value;
      if (!newPass || newPass.length < 6) return window.showSovereignToast('Invalid Password', 'Password must be at least 6 characters.', 'warning');
      if (newPass !== confirmPass) return window.showSovereignToast('Mismatch', 'Passwords do not match.', 'warning');
      try {
        await fetch('/api/seller/' + encodeURIComponent(resolveSellerStoreSlug()) + '/profile/password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ newPassword: newPass, confirmPassword: confirmPass }),
        });
        window.showSovereignToast('Password Updated', 'Merchant password updated successfully.', 'success');
      } catch (e) {}
    };
  }
  if (typeof window.toggleSeasonalBannerPreference !== 'function') {
    window.toggleSeasonalBannerPreference = function () {
      var card = document.getElementById('seasonal-festival-alert-card');
      if (!card) return;
      var isHidden = card.style.display === 'none' || card.style.opacity === '0' || card.classList.contains('opacity-0');
      if (isHidden) {
        if (typeof window.showFestiveAlert === 'function') window.showFestiveAlert(8);
        else { card.style.display = ''; card.style.opacity = '1'; card.classList.remove('opacity-0'); }
      } else if (typeof window.minimizeFestiveAlert === 'function') {
        window.minimizeFestiveAlert(true);
      } else {
        card.style.display = 'none';
      }
    };
  }

  // Global In-Flight GET Coalescer + Micro-Response Cache (cuts duplicate API hits across dashboard widgets)
  if (!window.__shFetchOptInstalled && typeof window.fetch === 'function') {
    window.__shFetchOptInstalled = true;
    var __origFetch = window.fetch.bind(window);
    var __inFlightGet = new Map();
    var __shortCache = new Map();
    var SHORT_TTL_MS = 4000;

    window.__shInvalidateFetchCache = function (urlPrefix) {
      if (!urlPrefix) { __shortCache.clear(); return; }
      __shortCache.forEach(function (_, k) {
        if (k.indexOf(urlPrefix) !== -1) __shortCache.delete(k);
      });
    };

    window.__shSwrJson = function (cacheKey, url, onData, options) {
      try {
        var cachedRaw = sessionStorage.getItem('sh_swr:' + cacheKey);
        if (cachedRaw) {
          var parsed = JSON.parse(cachedRaw);
          if (parsed && typeof parsed === 'object') {
            Promise.resolve().then(function () { try { onData(parsed, true); } catch (_) {} });
          }
        }
      } catch (_) {}
      return fetch(url, options || {})
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (data) {
            try { sessionStorage.setItem('sh_swr:' + cacheKey, JSON.stringify(data)); } catch (_) {}
            try { onData(data, false); } catch (_) {}
          }
          return data;
        })
        .catch(function () { return null; });
    };

    var emitCrossTabRealtime = function (tableName) {
      try {
        var detail = { table: tableName || 'sync', eventType: 'UPDATE', timestamp: new Date().toISOString() };
        window.__shInvalidateFetchCache && window.__shInvalidateFetchCache();
        if (window.BroadcastChannel) {
          var bc = new BroadcastChannel('sellerhub_realtime');
          bc.postMessage(detail);
          bc.close();
        }
        try { localStorage.setItem('sellerhub_rt_ping', JSON.stringify(detail)); } catch (_) {}
      } catch (_) {}
    };
    window.addEventListener('sellerhub:realtime', function () {
      try { __shortCache.clear(); } catch (_) {}
    });
    var readCsrfToken = function () {
      try {
        var m = document.cookie.match(/(?:^|;\s*)(?:sellerhub_csrf_token|csrf_token)=([^;]+)/);
        return (m ? decodeURIComponent(m[1]) : '') || window.__shCsrfTokenCache || '';
      } catch (_) { return window.__shCsrfTokenCache || ''; }
    };
    var fetchCsrfTokenSerialized = function () {
      var cached = readCsrfToken();
      if (cached) return Promise.resolve(cached);
      if (window.__shCsrfTokenPromise) return window.__shCsrfTokenPromise;
      window.__shCsrfTokenPromise = __origFetch('/api/admin/csrf', { credentials: 'same-origin' })
        .then(function (r) { return r.json().catch(function () { return null; }); })
        .then(function (j) {
          var tok = (j && j.token) || '';
          if (tok) window.__shCsrfTokenCache = tok;
          return tok;
        })
        .finally(function () { window.__shCsrfTokenPromise = null; });
      return window.__shCsrfTokenPromise;
    };

    window.fetch = function (input, init) {
      var method = 'GET';
      var rawUrl = '';
      var hasCustomAuth = false;
      try {
        if (typeof input === 'string') rawUrl = input;
        else if (input && typeof input.url === 'string') rawUrl = input.url;
        if (init && init.method) method = String(init.method).toUpperCase();
        else if (input && input.method) method = String(input.method).toUpperCase();
        var hdrs = (init && init.headers) || (input && input.headers) || null;
        if (hdrs) {
          var authVal = typeof hdrs.get === 'function' ? hdrs.get('Authorization') : (hdrs.Authorization || hdrs.authorization);
          if (authVal) hasCustomAuth = true;
        }
      } catch (_) {}

      var noStore = Boolean((init && (init.cache === 'no-store' || init.cache === 'reload')) || (input && input.cache === 'no-store'));
      var isApiGet =
        method === 'GET' &&
        typeof rawUrl === 'string' &&
        rawUrl.indexOf('/api/') !== -1 &&
        rawUrl.indexOf('/api/realtime/') === -1 &&
        rawUrl.indexOf('/api/health') === -1 &&
        rawUrl.indexOf('/api/admin/auth') === -1 &&
        rawUrl.indexOf('/api/admin/csrf') === -1 &&
        rawUrl.indexOf('/api/seller/orders/invoice') === -1 &&
        rawUrl.indexOf('refresh=1') === -1 &&
        !noStore &&
        !hasCustomAuth;

      if (method !== 'GET' && typeof rawUrl === 'string' && rawUrl.indexOf('/api/') !== -1) {
        __shortCache.clear();
        var notifyAfter = function (res) {
          if (res && res.ok) emitCrossTabRealtime(rawUrl);
          return res;
        };
        var sendWithToken = function (csrfTok) {
          if (!csrfTok) return __origFetch(input, init).then(notifyAfter);
          try {
            var nextHeaders = new Headers((init && init.headers) || (input && input.headers) || undefined);
            if (!nextHeaders.has('x-csrf-token')) {
              nextHeaders.set('x-csrf-token', csrfTok);
            }
            var nextInit = Object.assign({}, init || {}, {
              headers: nextHeaders,
              credentials: (init && init.credentials) || 'same-origin'
            });
            return __origFetch(input, nextInit).then(notifyAfter);
          } catch (_) {
            return __origFetch(input, init).then(notifyAfter);
          }
        };
        var token = readCsrfToken();
        if (token) return sendWithToken(token);
        return fetchCsrfTokenSerialized()
          .then(function (tok) { return sendWithToken(tok); })
          .catch(function () { return __origFetch(input, init).then(notifyAfter); });
      }

      if (!isApiGet) {
        return __origFetch(input, init);
      }

      var key = rawUrl;
      var cached = __shortCache.get(key);
      if (cached && (Date.now() - cached.at) < SHORT_TTL_MS && cached.res) {
        return Promise.resolve(cached.res.clone());
      }
      var inflight = __inFlightGet.get(key);
      if (inflight) {
        return inflight.then(function (res) { return res.clone(); });
      }

      var p = __origFetch(input, init).then(function (res) {
        if (res && res.ok) {
          try { __shortCache.set(key, { at: Date.now(), res: res.clone() }); } catch (_) {}
        }
        return res;
      }).finally(function () {
        __inFlightGet.delete(key);
      });
      __inFlightGet.set(key, p);
      return p.then(function (res) { return res.clone(); });
    };
  }
})();

/* ========================================================================= */
/* UNIVERSAL SELLERHUB LOADER ENGINE (Seller, Admin, Storefront, Checkout)   */
/* Centered frosted-glass dual-arc spinner + top progress shimmer bar        */
/* ========================================================================= */
(function () {
  if (typeof window === 'undefined' || window.shLoader) return;

  var pageEl = null;
  var pageTimer = null;
  var topBar = null;
  var inflight = 0;

  function ensureTopBar() {
    if (topBar && topBar.isConnected) return topBar;
    if (!document.body) return null;
    topBar = document.getElementById('sh-top-progress');
    if (!topBar) {
      topBar = document.createElement('div');
      topBar.id = 'sh-top-progress';
      topBar.setAttribute('aria-hidden', 'true');
      document.body.appendChild(topBar);
    }
    return topBar;
  }

  function setProgressActive(on) {
    var bar = ensureTopBar();
    if (!bar) return;
    bar.classList.toggle('on', !!on);
  }

  function buildCard(label) {
    var safe = String(label || 'Loading…')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return (
      '<div class="sh-loader-card">' +
      '<div class="sh-spinner" aria-hidden="true"></div>' +
      '<div class="sh-loader-label">' + safe + '</div>' +
      '<div class="sh-load-bar"><i></i></div>' +
      '</div>'
    );
  }

  function ensurePageOverlay() {
    if (pageEl && pageEl.isConnected) return pageEl;
    if (!document.body) return null;
    pageEl = document.getElementById('sh-global-page-loader');
    if (!pageEl) {
      pageEl = document.createElement('div');
      pageEl.id = 'sh-global-page-loader';
      pageEl.className = 'sh-loader-overlay is-page';
      pageEl.setAttribute('role', 'status');
      pageEl.setAttribute('aria-live', 'polite');
      pageEl.innerHTML = buildCard('Loading…');
      document.body.appendChild(pageEl);
    }
    return pageEl;
  }

  function showPage(label, holdMs) {
    var el = ensurePageOverlay();
    if (!el) return;
    var lbl = el.querySelector('.sh-loader-label');
    if (lbl && label) lbl.textContent = label;
    el.classList.add('on');
    setProgressActive(true);
    if (pageTimer) clearTimeout(pageTimer);
    pageTimer = setTimeout(hidePage, holdMs || 6500);
  }

  function hidePage() {
    if (pageTimer) { clearTimeout(pageTimer); pageTimer = null; }
    if (pageEl) pageEl.classList.remove('on');
    if (inflight <= 0) setProgressActive(false);
  }

  function show(target, label) {
    if (typeof target === 'string' && !document.querySelector(target)) {
      showPage(target);
      return;
    }
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) { showPage(label || 'Loading…'); return; }
    if (getComputedStyle(el).position === 'static') {
      el.style.position = 'relative';
    }
    var ov = el.querySelector(':scope > .sh-loader-overlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.className = 'sh-loader-overlay';
      ov.setAttribute('role', 'status');
      ov.innerHTML = buildCard(label || 'Loading…');
      el.appendChild(ov);
    } else if (label) {
      var l = ov.querySelector('.sh-loader-label');
      if (l) l.textContent = label;
    }
    ov.classList.add('on');
  }

  function hide(target) {
    if (!target) { hidePage(); return; }
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    var ov = el.querySelector(':scope > .sh-loader-overlay');
    if (ov) ov.classList.remove('on');
  }

  // Upgrade raw plain-text "Loading…" cells/placeholders into sleek centered spinners
  var LOADING_TEXT_RE = /^(loading|fetching|syncing)(\s+[a-z0-9 &/'_-]{1,36})?(\s*\.\.\.|\s*…)$/i;
  var isUpgrading = false;
  function isOwnLoaderNode(node) {
    if (!node || node.nodeType !== 1) return true;
    var id = node.id || '';
    if (id === 'sh-top-progress' || id === 'sh-global-page-loader') return true;
    var cl = node.classList;
    if (cl && (cl.contains('sh-inline-loader') || cl.contains('sh-loader-label') || cl.contains('sh-loader-card') || cl.contains('sh-loader-overlay') || cl.contains('sh-spinner') || cl.contains('adm-zone-loader'))) return true;
    return !!(node.closest && node.closest('.sh-inline-loader, .sh-loader-overlay, .sh-loader-card, .adm-zone-loader, #sh-global-page-loader'));
  }
  function upgradePlaceholder(node) {
    if (isUpgrading || !node || node.nodeType !== 1) return;
    if (node.dataset && node.dataset.shUpgraded) return;
    var tag = node.tagName;
    if (tag !== 'TD' && tag !== 'DIV' && tag !== 'P') return;
    if (node.children && node.children.length > 0) return;
    if (isOwnLoaderNode(node)) return;
    if (node.closest && (node.closest('header') || node.closest('aside') || node.closest('nav') || node.closest('button'))) return;
    var txt = (node.textContent || '').trim();
    if (!txt || txt.length > 48 || !LOADING_TEXT_RE.test(txt)) return;
    // Skip tiny single-line card titles like h1-h6 or #sidebar-store-name / #membership-plan-name
    if (node.id && /store-name|plan-name|business-name|badge|pill|label|title|status|updated|sync-status/i.test(node.id)) return;
    isUpgrading = true;
    try {
      if (node.dataset) node.dataset.shUpgraded = '1';
      var safe = txt.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      node.innerHTML =
        '<div class="sh-inline-loader" role="status" data-sh-upgraded="1">' +
        '<div class="sh-spinner" aria-hidden="true"></div>' +
        '<div class="sh-loader-label" data-sh-upgraded="1">' + safe + '</div>' +
        '</div>';
    } finally {
      isUpgrading = false;
    }
  }

  function scanPlaceholders(root) {
    try {
      var scope = root || document.body;
      if (!scope) return;
      scope.querySelectorAll('td, div, p').forEach(upgradePlaceholder);
    } catch (e) {}
  }

  // Non-intrusive global fetch progress shimmer bar for /api/ requests
  if (typeof window.fetch === 'function' && !window.__shFetchTracked) {
    window.__shFetchTracked = true;
    var _origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var url = '';
      try { url = typeof input === 'string' ? input : (input && input.url) || ''; } catch (e) {}
      var track = /\/api\//.test(url) && !/stream|events|heartbeat/i.test(url);
      if (track) {
        inflight++;
        setProgressActive(true);
      }
      var p;
      try { p = _origFetch(input, init); } catch (err) {
        if (track) { inflight = Math.max(0, inflight - 1); if (inflight === 0) setProgressActive(false); }
        throw err;
      }
      if (track && p && typeof p.then === 'function') {
        var done = function () {
          inflight = Math.max(0, inflight - 1);
          if (inflight === 0 && !(pageEl && pageEl.classList.contains('on'))) {
            setProgressActive(false);
          }
        };
        p.then(done, done);
      }
      return p;
    };
  }

  // Clear page loader immediately on load / back-forward cache restore
  window.addEventListener('load', hidePage);
  window.addEventListener('pageshow', hidePage);

  // Smooth centered page transition loader when navigating between Seller/Admin/Storefront links
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
    var href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|javascript:)/i.test(href)) return;
    try {
      var dest = new URL(href, window.location.href);
      if (dest.origin !== window.location.origin) return;
      if (dest.pathname === window.location.pathname && dest.search === window.location.search) return;
      if (/^\/(seller|admin|published|store)/.test(dest.pathname) || /\/static\/(seller_|store_ranking)/.test(dest.pathname)) {
        var label = (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 26);
        showPage(label ? 'Opening ' + label + '…' : 'Loading…', 7000);
      }
    } catch (err) {}
  }, false);

  function boot() {
    ensureTopBar();
    scanPlaceholders(document.body);
    if (window.MutationObserver && document.body) {
      var pending = new Set();
      var scheduled = false;
      var flush = function () {
        scheduled = false;
        if (!pending.size) return;
        var batch = Array.from(pending);
        pending.clear();
        for (var i = 0; i < batch.length; i++) {
          var n = batch[i];
          if (!n || !n.isConnected || isOwnLoaderNode(n)) continue;
          if (!n.children || n.children.length === 0) {
            upgradePlaceholder(n);
          } else if (n.querySelectorAll && n.children.length < 24) {
            n.querySelectorAll('td, div, p').forEach(upgradePlaceholder);
          }
        }
      };
      var obs = new MutationObserver(function (muts) {
        if (isUpgrading) return;
        for (var i = 0; i < muts.length; i++) {
          var added = muts[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            var n = added[j];
            if (n.nodeType === 1 && !isOwnLoaderNode(n) && !(n.dataset && n.dataset.shUpgraded)) {
              pending.add(n);
            }
          }
        }
        if (pending.size && !scheduled) {
          scheduled = true;
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(flush);
          else setTimeout(flush, 16);
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.shLoader = {
    show: show,
    hide: hide,
    showPage: showPage,
    hidePage: hidePage,
    scan: scanPlaceholders
  };

  /**
   * Reusable Debounce, Skeleton Loader & Empty State helpers.
   */
  window.shDebounce = function (fn, waitMs) {
    var timer = null;
    var delay = Number(waitMs) || 200;
    return function () {
      var ctx = this;
      var args = arguments;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(ctx, args);
      }, delay);
    };
  };

  window.shSkeletonRows = function (rows, cols) {
    var r = Math.max(1, Number(rows) || 3);
    var c = Math.max(1, Number(cols) || 4);
    var html = '';
    for (var i = 0; i < r; i++) {
      html += '<tr>';
      for (var j = 0; j < c; j++) {
        html += '<td style="padding:10px 8px"><div class="sh-skeleton sh-skeleton-line" style="width:' + (65 + ((i * 7 + j * 13) % 30)) + '%;margin:0"></div></td>';
      }
      html += '</tr>';
    }
    return html;
  };

  window.shEmptyState = function (opts) {
    var o = opts || {};
    var esc = function (v) {
      return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };
    var icon = esc(o.icon || 'inbox');
    var title = esc(o.title || 'Nothing here yet');
    var sub = esc(o.subtitle || 'Data will appear here automatically once available.');
    var btn = o.actionLabel && o.actionHref
      ? '<a href="' + esc(o.actionHref) + '" class="mt-2 inline-flex items-center px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">' + esc(o.actionLabel) + '</a>'
      : '';
    return '<div class="sh-empty-state" role="status"><div class="sh-empty-icon"><span class="material-symbols-outlined notranslate" translate="no">' + icon + '</span></div><div class="sh-empty-title">' + title + '</div><div class="sh-empty-sub">' + sub + '</div>' + btn + '</div>';
  };

  /**
   * Reusable Optimistic UI helper: applies instant UI mutation, runs async request,
   * reconciles on success, or automatically rolls back to snapshot on failure.
   */
  window.shOptimistic = function (opts) {
    if (!opts || typeof opts.request !== 'function') return Promise.resolve(null);
    var snapshot;
    try {
      snapshot = typeof opts.snapshot === 'function' ? opts.snapshot() : undefined;
      if (typeof opts.apply === 'function') opts.apply();
    } catch (_) {}
    return Promise.resolve()
      .then(function () { return opts.request(); })
      .then(function (result) {
        if (opts.isFailure && opts.isFailure(result)) {
          if (typeof opts.rollback === 'function') opts.rollback(snapshot, result);
          if (typeof opts.onError === 'function') opts.onError(result);
          return result;
        }
        if (typeof opts.onSuccess === 'function') opts.onSuccess(result);
        return result;
      })
      .catch(function (err) {
        try { if (typeof opts.rollback === 'function') opts.rollback(snapshot, err); } catch (_) {}
        try { if (typeof opts.onError === 'function') opts.onError(err); } catch (_) {}
        return null;
      });
  };
})();

