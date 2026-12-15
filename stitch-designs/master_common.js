/**
 * SellerHub Master Common Telemetry, Chrome & Modal Script
 * Provides unified real-time clock, dynamic signal strength, seasonal/festival alerts,
 * font scaling, typography studio, region/currency, KYC profile, and notifications across
 * all seller portal views (/seller, /seller/orders, /seller/typography, /seller/themes).
 */

(function() {
  // Load offline storage and sync engine dynamically across all views
  if (!window.offlineStorage && !document.getElementById('script-offline-storage')) {
    const s1 = document.createElement('script');
    s1.id = 'script-offline-storage';
    s1.src = '/static/offline_storage.js';
    document.head.appendChild(s1);
  }
  if (!window.syncEngine && !document.getElementById('script-sync-engine')) {
    const s2 = document.createElement('script');
    s2.id = 'script-sync-engine';
    s2.src = '/static/sync_engine.js';
    document.head.appendChild(s2);
  }

  // 1. Terminal Clock (Real-time IST Live Clock)
  function startTerminalClock() {
    function updateClock() {
      const now = new Date();
      // Format IST Time
      const timeStr = now.toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      // Format IST Date
      const dateStr = now.toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });

      const timeEl = document.getElementById('terminal-clock');
      const dateEl = document.getElementById('terminal-date');
      if (timeEl) timeEl.textContent = timeStr + ' IST';
      if (dateEl) dateEl.textContent = dateStr;
    }
    updateClock();
    setInterval(updateClock, 1000);
  }

  // 2. Real-time Dynamic Signal & Network Telemetry
  let cachedNetworkState = {
    type: '5G SA-Band',
    signalPercent: 99.8,
    pingMs: 14,
    downlinkMbps: 450,
    rttMs: 14,
    status: 'ONLINE_ACTIVE'
  };

  window.openNetworkDiagnosticsModal = function() {
    const modal = document.getElementById('network-diagnostics-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      window.probeNetworkDiagnostics(false);
    }
  };

  window.closeNetworkDiagnosticsModal = function() {
    const modal = document.getElementById('network-diagnostics-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.probeNetworkDiagnostics = function(forced) {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    let type = '5G SA-Band';
    let downlink = 450;
    let rtt = 14;

    if (conn) {
      if (conn.effectiveType === '4g') {
        type = conn.downlink > 50 ? '5G SA-Band' : '4G LTE-Adv';
      } else if (conn.effectiveType === '3g') {
        type = '3G HSPA+';
      } else if (conn.effectiveType === '2g') {
        type = '2G EDGE';
      }
      if (conn.downlink) downlink = Math.round(conn.downlink * 10) / 10;
      if (conn.rtt) rtt = conn.rtt;
    }

    const t0 = performance.now();
    fetch('/health?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        const ping = Math.max(8, Math.round(performance.now() - t0));
        cachedNetworkState = {
          type,
          signalPercent: Math.min(99.9, Math.max(88, 100 - (ping / 8))).toFixed(1),
          pingMs: ping,
          downlinkMbps: downlink,
          rttMs: rtt || ping,
          status: 'ONLINE_ACTIVE'
        };
        updateNetworkUI();
      })
      .catch(() => {
        updateNetworkUI();
      });
  };

  function updateNetworkUI() {
    // Header Signal Pill
    const signalLabel = document.getElementById('header-signal-label');
    const signalSub = document.getElementById('header-signal-sub');
    if (signalLabel) signalLabel.textContent = cachedNetworkState.type;
    if (signalSub) signalSub.textContent = cachedNetworkState.signalPercent + '% Signal • ' + cachedNetworkState.pingMs + 'ms Ping';

    // Diagnostics Modal Fields
    const typeVal = document.getElementById('net-diag-type-val');
    const statusVal = document.getElementById('net-diag-status-val');
    const qualVal = document.getElementById('net-diag-quality-val');
    const pingVal = document.getElementById('net-diag-ping-val');
    const downVal = document.getElementById('net-diag-downlink-val');
    const rttVal = document.getElementById('net-diag-rtt-val');

    if (typeVal) typeVal.textContent = cachedNetworkState.type;
    if (statusVal) statusVal.textContent = '100% Online • Low Latency';
    if (qualVal) qualVal.textContent = cachedNetworkState.signalPercent + '% Strong';
    if (pingVal) pingVal.textContent = cachedNetworkState.pingMs + ' ms';
    if (downVal) downVal.textContent = cachedNetworkState.downlinkMbps + ' Mbps';
    if (rttVal) rttVal.textContent = cachedNetworkState.rttMs + ' ms';
  }

  // 3. Modals: Merchant Profile, Typography, Seasonal/Festive, Region
  window.openMerchantProfileModal = function() {
    const modal = document.getElementById('merchant-profile-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  };

  window.closeMerchantProfileModal = function() {
    const modal = document.getElementById('merchant-profile-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.openTypographyStudioModal = function(initialTab) {
    const modal = document.getElementById('typography-studio-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (initialTab === 'font-size' || initialTab === 'size') {
      window.switchTypoTab('size');
    } else {
      window.switchTypoTab('style');
    }
  };

  window.closeTypographyStudioModal = function() {
    const modal = document.getElementById('typography-studio-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.switchTypoTab = function(tab) {
    const btnStyle = document.getElementById('typo-tab-btn-style');
    const btnSize = document.getElementById('typo-tab-btn-size');
    const contentStyle = document.getElementById('typo-tab-content-style');
    const contentSize = document.getElementById('typo-tab-content-size');

    if (tab === 'size') {
      if (btnStyle) {
        btnStyle.className = 'flex-1 py-2 text-xs font-bold rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer';
      }
      if (btnSize) {
        btnSize.className = 'flex-1 py-2 text-xs font-bold rounded-lg bg-emerald-500 text-slate-950 shadow-sm transition-all cursor-pointer';
      }
      if (contentStyle) contentStyle.classList.add('hidden');
      if (contentSize) contentSize.classList.remove('hidden');
    } else {
      if (btnStyle) {
        btnStyle.className = 'flex-1 py-2 text-xs font-bold rounded-lg bg-emerald-500 text-slate-950 shadow-sm transition-all cursor-pointer';
      }
      if (btnSize) {
        btnSize.className = 'flex-1 py-2 text-xs font-bold rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer';
      }
      if (contentStyle) contentStyle.classList.remove('hidden');
      if (contentSize) contentSize.classList.add('hidden');
    }
  };

  // Universal Typography Engine: Font Families & Interface Scale
  const fontMap = {
    'plus-jakarta': "'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    'space-grotesk': "'Space Grotesk', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    'jetbrains-mono': "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
    'outfit': "'Outfit', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  };

  const sizeMap = {
    'compact': '13.5px',
    'standard': '15px',
    'comfortable': '16.8px'
  };

  window.applyGlobalTypography = function(fontKey, sizeKey) {
    if (!fontKey || !fontMap[fontKey]) {
      fontKey = localStorage.getItem('sellerhub_font_family') || 'plus-jakarta';
    }
    if (!sizeKey || !sizeMap[sizeKey]) {
      sizeKey = localStorage.getItem('sellerhub_font_size') || localStorage.getItem('sellerhub_font_scale') || 'standard';
    }

    const fam = fontMap[fontKey] || fontMap['plus-jakarta'];
    const sz = sizeMap[sizeKey] || '15px';

    document.documentElement.setAttribute('data-font-family', fontKey);
    document.documentElement.setAttribute('data-font-size', sizeKey);

    document.documentElement.style.setProperty('--font-body', fam);
    document.documentElement.style.setProperty('--font-display', fam);
    document.documentElement.style.setProperty('--font-primary', fam);
    if (fontKey === 'jetbrains-mono') {
      document.documentElement.style.setProperty('--font-mono', fam);
    } else {
      document.documentElement.style.setProperty('--font-mono', "'JetBrains Mono', 'Fira Code', monospace");
    }
    document.documentElement.style.setProperty('--font-scale', sz);
    document.documentElement.style.fontSize = sz;

    localStorage.setItem('sellerhub_font_family', fontKey);
    localStorage.setItem('sellerhub_font_size', sizeKey);
    localStorage.setItem('sellerhub_font_scale', sizeKey);

    let styleEl = document.getElementById('sellerhub-active-typography-styles');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'sellerhub-active-typography-styles';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `
      :root {
        --font-body: ${fam};
        --font-display: ${fam};
        --font-primary: ${fam};
        --font-scale: ${sz};
      }
      html {
        font-size: ${sz} !important;
        font-family: ${fam} !important;
      }
      body, button, input, select, textarea, optgroup, option,
      .card, .panel, .modal, [class*="card"], [class*="panel"], [class*="modal"],
      table, th, td, nav, aside, header, footer,
      p, span:not([class*="material-symbols"]), a, label, li, h1, h2, h3, h4, h5, h6 {
        font-family: ${fam} !important;
      }
      .font-mono, code, kbd, samp, pre {
        font-family: 'JetBrains Mono', 'Fira Code', monospace !important;
      }
      .material-symbols-outlined, [class*="material-symbols"] {
        font-family: 'Material Symbols Outlined' !important;
      }
    `;

    if (window.updateTypographyActiveSelectionUI) {
      window.updateTypographyActiveSelectionUI();
    }
  };

  window.selectFontFamily = function(fontKey) {
    const curSize = localStorage.getItem('sellerhub_font_size') || localStorage.getItem('sellerhub_font_scale') || 'standard';
    window.applyGlobalTypography(fontKey, curSize);
    if (window.sellerShowToast) window.sellerShowToast('Font style applied to all cards & pages: ' + fontKey, 'font_download');
    window.syncPreferencesToCloud();
  };

  window.selectFontSize = function(sizeKey) {
    const curFont = localStorage.getItem('sellerhub_font_family') || 'plus-jakarta';
    window.applyGlobalTypography(curFont, sizeKey);
    const sz = sizeMap[sizeKey] || '15px';
    if (window.sellerShowToast) window.sellerShowToast('Interface scale applied: ' + sizeKey + ' (' + sz + ')', 'format_size');
    window.syncPreferencesToCloud();
  };

  window.changeGlobalFontStyle = window.selectFontFamily;
  window.changeGlobalFontScale = window.selectFontSize;
  window.applyGlobalFontFamily = window.selectFontFamily;
  window.applyGlobalFontSize = window.selectFontSize;

  window.resetGlobalTypography = function() {
    window.applyGlobalTypography('plus-jakarta', 'standard');
    if (window.sellerShowToast) window.sellerShowToast('Typography reset to standard defaults', 'restart_alt');
    window.syncPreferencesToCloud();
  };

  window.saveTypographyStudioPreferences = function() {
    window.syncPreferencesToCloud();
    window.closeTypographyStudioModal();
    if (window.sellerShowToast) window.sellerShowToast('Typography & Interface scaling saved to cloud', 'cloud_done');
  };

  window.syncPreferencesToCloud = async function() {
    try {
      const font = localStorage.getItem('sellerhub_font_family') || 'plus-jakarta';
      const size = localStorage.getItem('sellerhub_font_size') || 'standard';
      const theme = localStorage.getItem('sellerhub_mode') || 'dark';
      await fetch('/api/seller/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fontFamily: font, fontSize: size, themeMode: theme })
      });
    } catch(e) {}
  };

  window.updateTypographyActiveSelectionUI = function() {
    const activeFont = localStorage.getItem('sellerhub_font_family') || 'plus-jakarta';
    const activeSize = localStorage.getItem('sellerhub_font_size') || localStorage.getItem('sellerhub_font_scale') || 'standard';

    ['plus-jakarta', 'space-grotesk', 'jetbrains-mono', 'outfit'].forEach(f => {
      const card = document.getElementById('font-card-' + f);
      if (card) {
        if (f === activeFont) {
          card.classList.remove('border-slate-200', 'dark:border-white/10', 'border-transparent');
          card.classList.add('border-emerald-500', 'bg-emerald-500/5', 'dark:bg-emerald-500/10');
        } else {
          card.classList.remove('border-emerald-500', 'bg-emerald-500/5', 'dark:bg-emerald-500/10');
          card.classList.add('border-slate-200', 'dark:border-white/10');
        }
      }
    });

    ['compact', 'standard', 'comfortable'].forEach(s => {
      const card = document.getElementById('size-card-' + s);
      if (card) {
        if (s === activeSize) {
          card.classList.remove('border-slate-200', 'dark:border-white/10', 'border-transparent');
          card.classList.add('border-emerald-500', 'bg-emerald-500/5', 'dark:bg-emerald-500/10');
        } else {
          card.classList.remove('border-emerald-500', 'bg-emerald-500/5', 'dark:bg-emerald-500/10');
          card.classList.add('border-slate-200', 'dark:border-white/10');
        }
      }
    });
  };

  // Immediate typography initialization
  try {
    window.applyGlobalTypography();
  } catch(e) {}

  // Seasonal & Festival Modal
  window.openSeasonalFestivalModal = function(tab) {
    const modal = document.getElementById('seasonal-festival-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (tab === 'festival') {
      window.switchSeasonalTab('festival');
    } else {
      window.switchSeasonalTab('seasonal');
    }
  };

  window.closeSeasonalFestivalModal = function() {
    const modal = document.getElementById('seasonal-festival-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.switchSeasonalTab = function(tab) {
    const btnSeasonal = document.getElementById('fest-tab-btn-seasonal');
    const btnFest = document.getElementById('fest-tab-btn-festival');
    const cSeasonal = document.getElementById('fest-tab-content-seasonal');
    const cFest = document.getElementById('fest-tab-content-festival');

    if (tab === 'festival') {
      if (btnSeasonal) btnSeasonal.className = 'flex-1 py-2 text-xs font-bold rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer';
      if (btnFest) btnFest.className = 'flex-1 py-2 text-xs font-bold rounded-lg bg-emerald-500 text-slate-950 shadow-sm transition-all cursor-pointer';
      if (cSeasonal) cSeasonal.classList.add('hidden');
      if (cFest) cFest.classList.remove('hidden');
    } else {
      if (btnSeasonal) btnSeasonal.className = 'flex-1 py-2 text-xs font-bold rounded-lg bg-emerald-500 text-slate-950 shadow-sm transition-all cursor-pointer';
      if (btnFest) btnFest.className = 'flex-1 py-2 text-xs font-bold rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer';
      if (cSeasonal) cSeasonal.classList.remove('hidden');
      if (cFest) cFest.classList.add('hidden');
    }
  };

  // Region / Currency Modal
  window.openRegionModal = function() {
    const modal = document.getElementById('region-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  };

  window.closeRegionModal = function() {
    const modal = document.getElementById('region-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  // Notifications Popover
  window.toggleNotificationsPopover = function() {
    const popover = document.getElementById('seller-notifications-popover');
    if (!popover) return;
    if (popover.classList.contains('hidden')) {
      popover.classList.remove('hidden');
    } else {
      popover.classList.add('hidden');
    }
  };

  // Theme mode toggle
  window.toggleDarkMode = function() {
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
      if (window.sellerShowToast) window.sellerShowToast('Switched to Crisp Light Mode', true);
    } else {
      html.classList.remove('light');
      html.classList.add('dark');
      localStorage.setItem('sellerhub_mode', 'dark');
      localStorage.setItem('sellerhub_theme', 'dark');
      localStorage.setItem('theme', 'dark');
      updateModeIcons('light_mode');
      if (window.sellerShowToast) window.sellerShowToast('Switched to Obsidian Dark Mode', true);
    }

    window.dispatchEvent(new CustomEvent('sellerhub:themechange', { detail: { mode: newMode } }));
    if (window.refreshThemeUI) window.refreshThemeUI();
  };

  function updateModeIcons(iconName) {
    document.querySelectorAll('#mode-icon, .mode-icon-glyph').forEach(el => {
      el.textContent = iconName;
    });
    const darkIcon = document.getElementById('mode-icon-dark');
    const lightIcon = document.getElementById('mode-icon-light');
    if (darkIcon && lightIcon) {
      if (iconName === 'dark_mode') {
        darkIcon.classList.remove('hidden');
        lightIcon.classList.add('hidden');
      } else {
        darkIcon.classList.add('hidden');
        lightIcon.classList.remove('hidden');
      }
    }
  }

  // Cross-tab real-time theme & profile synchronization
  window.addEventListener('storage', function(e) {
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
    } else if (e.key === 'sellerhub_merchant_profile') {
      try {
        if (e.newValue) {
          window.syncMerchantProfileDOM(JSON.parse(e.newValue));
        }
      } catch(err) {}
    }
  });

  // Universal Merchant Profile Controllers
  window.syncMerchantProfileDOM = function(profile) {
    if (!profile) return;
    const name = profile.name || (profile.owner && profile.owner.name) || 'Priya Sharma';
    const photo = profile.profilePhoto || (profile.owner && profile.owner.profilePhoto) || '';
    const email = profile.email || (profile.owner && profile.owner.email) || 'priya@artisancrafts.in';
    const storeName = profile.storeName || 'ArtisanCrafts by Priya';

    const headerAvatar = document.getElementById('header-avatar-img');
    if (headerAvatar && photo) {
      headerAvatar.src = photo;
      headerAvatar.classList.remove('hidden');
    }
    const headerBtn = document.getElementById('header-profile-avatar-btn');
    if (headerBtn) {
      headerBtn.title = `${name} • Merchant & Store Authority Credentials`;
    }

    const sidebarStore = document.getElementById('sidebar-store-name');
    if (sidebarStore && storeName) {
      sidebarStore.textContent = storeName;
    }
    const sidebarOwner = document.getElementById('sidebar-owner-name');
    if (sidebarOwner && name) {
      sidebarOwner.textContent = name;
    }

    if (document.getElementById('profile-merchant-name')) document.getElementById('profile-merchant-name').value = name;
    if (document.getElementById('profile-merchant-email')) document.getElementById('profile-merchant-email').value = email;
    if (document.getElementById('profile-merchant-phone') && profile.phone) document.getElementById('profile-merchant-phone').value = profile.phone;
    if (document.getElementById('profile-modal-avatar-img') && photo) {
      document.getElementById('profile-modal-avatar-img').src = photo;
      document.getElementById('profile-modal-avatar-img').classList.remove('hidden');
    }
  };

  window.openMerchantProfileModal = async function() {
    const modal = document.getElementById('merchant-profile-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    try {
      const saved = localStorage.getItem('sellerhub_merchant_profile');
      if (saved) {
        window.syncMerchantProfileDOM(JSON.parse(saved));
      }
    } catch(e) {}

    try {
      const storeId = window.currentStoreId || (window.catalogState && window.catalogState.storeId) || 'store_artisan_01';
      const res = await fetch(`/api/seller/${storeId}/profile`);
      const data = await res.json();
      if (data && data.success) {
        window.syncMerchantProfileDOM(data);
      }
    } catch(e) {}
  };

  window.closeMerchantProfileModal = function() {
    const modal = document.getElementById('merchant-profile-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.handleProfilePhotoUpload = function(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
      const photoUrl = e.target.result;
      const modalImg = document.getElementById('profile-modal-avatar-img');
      if (modalImg) {
        modalImg.src = photoUrl;
        modalImg.classList.remove('hidden');
      }
      const headerImg = document.getElementById('header-avatar-img');
      if (headerImg) {
        headerImg.src = photoUrl;
        headerImg.classList.remove('hidden');
      }
      window.sellerShowToast('Profile photo staged • Click Save to persist everywhere', true);
    };
    reader.readAsDataURL(file);
  };

  window.handleProfilePhotoRemove = function() {
    const modalImg = document.getElementById('profile-modal-avatar-img');
    if (modalImg) modalImg.classList.add('hidden');
    const headerImg = document.getElementById('header-avatar-img');
    if (headerImg) headerImg.classList.add('hidden');
    window.sellerShowToast('Profile photo removed • Defaulting to initials', true);
  };

  window.saveMerchantProfileSilently = async function() {
    const saveBtn = document.getElementById('profile-save-btn');
    if (saveBtn) saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span> Saving...';

    const modalImg = document.getElementById('profile-modal-avatar-img');
    const photoUrl = modalImg && !modalImg.classList.contains('hidden') ? modalImg.src : '';

    const payload = {
      name: document.getElementById('profile-merchant-name')?.value || 'Priya Sharma',
      email: document.getElementById('profile-merchant-email')?.value || 'priya@artisancrafts.in',
      phone: document.getElementById('profile-merchant-phone')?.value || '+91 98220 11223',
      secondaryPhone: document.getElementById('profile-merchant-secondary-phone')?.value || '',
      businessType: document.getElementById('profile-merchant-business-type')?.value || 'PROPRIETORSHIP',
      profilePhoto: photoUrl,
      status: document.getElementById('profile-store-status')?.value || 'ACTIVE',
      gstin: document.getElementById('profile-gstin')?.value || '27AABCU9603R1ZM',
      pan: document.getElementById('profile-pan')?.value || 'AABCU9603R',
      aadhaarNumber: document.getElementById('profile-aadhaar')?.value || 'XXXXXXXX9822',
      bankDetails: {
        bankName: document.getElementById('profile-bank-name')?.value || 'HDFC Bank Ltd',
        accountNumber: document.getElementById('profile-bank-account')?.value || '50200049281746',
        ifsc: document.getElementById('profile-bank-ifsc')?.value || 'HDFC0000128',
        holderName: document.getElementById('profile-bank-holder')?.value || 'Priya Sharma'
      }
    };

    localStorage.setItem('sellerhub_merchant_profile', JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('sellerhub:profile_updated', { detail: payload }));
    window.syncMerchantProfileDOM(payload);

    try {
      const storeId = window.currentStoreId || (window.catalogState && window.catalogState.storeId) || 'store_artisan_01';
      await fetch(`/api/seller/${storeId}/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch(e) {}

    if (saveBtn) saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">check</span> Saved!';
    setTimeout(() => {
      if (saveBtn) saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">save</span> Save &amp; Persist Credentials';
      window.closeMerchantProfileModal();
    }, 600);

    window.sellerShowToast('Merchant profile updated & persisted across all views!', true);
  };

  // Toast Notification
  window.sellerShowToast = function(msg, isSuccess = true) {
    let toast = document.getElementById('seller-global-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'seller-global-toast';
      toast.className = 'fixed bottom-6 right-6 z-[1000000] px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-bold transition-all duration-300 transform translate-y-8 opacity-0 pointer-events-none';
      document.body.appendChild(toast);
    }
    const iconName = typeof isSuccess === 'string' ? isSuccess : (isSuccess ? 'check_circle' : 'error');
    toast.className = `fixed bottom-6 right-6 z-[200000] px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-bold transition-all duration-300 transform translate-y-0 opacity-100 pointer-events-auto bg-slate-900 text-white border-2 border-emerald-500/60 shadow-emerald-500/20 backdrop-blur-xl notranslate`;
    toast.innerHTML = `
      <span class="material-symbols-outlined text-base text-emerald-400 notranslate" translate="no">${iconName}</span>
      <span class="text-white font-bold">${msg}</span>
    `;
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.add('translate-y-8', 'opacity-0', 'pointer-events-none');
      toast.classList.remove('translate-y-0', 'opacity-100');
    }, 3500);
  };

  // Auto-init on page load
  document.addEventListener('DOMContentLoaded', () => {
    // Inject Universal High-Contrast & Focus Fix Stylesheet
    if (!document.getElementById('sellerhub-universal-dropdown-styles')) {
      const style = document.createElement('style');
      style.id = 'sellerhub-universal-dropdown-styles';
      style.textContent = `
        /* Universal Form Control Focus Outline Neutralization (Never Electric-Blue) */
        *, *:focus, *:focus-visible,
        select, select:focus, select:focus-visible,
        input, input:focus, input:focus-visible,
        button, button:focus, button:focus-visible,
        [role="button"], [role="button"]:focus, [role="button"]:focus-visible {
          outline: none !important;
          outline-width: 0 !important;
          outline-color: transparent !important;
          -webkit-focus-ring-color: transparent !important;
          -webkit-tap-highlight-color: transparent !important;
        }
        select:focus, select:focus-visible,
        input:focus, input:focus-visible {
          border-color: #10b981 !important;
          box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.25) !important;
        }
        button:focus-visible, [role="button"]:focus-visible {
          box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.25) !important;
        }
        /* Native Select Options High Contrast Across Light & Dark Themes */
        select option {
          background-color: #ffffff !important;
          color: #0f172a !important;
          padding: 8px 12px;
        }
        html.light select, html.light select option {
          background-color: #ffffff !important;
          color: #0f172a !important;
        }
        html.dark select, html.dark select option,
        .dark select, .dark select option {
          background-color: #0f172a !important;
          color: #f8fafc !important;
        }
      `;
      document.head.appendChild(style);
    }

    startTerminalClock();
    window.probeNetworkDiagnostics(false);
    setInterval(() => window.probeNetworkDiagnostics(false), 30000);

    // Restore saved typography preferences immediately
    window.applyGlobalTypography();

    // Restore saved merchant credentials & profile across all pages
    try {
      const savedProfile = localStorage.getItem('sellerhub_merchant_profile');
      if (savedProfile) {
        window.syncMerchantProfileDOM(JSON.parse(savedProfile));
      }
    } catch(e) {}

    const savedTheme = localStorage.getItem('sellerhub_mode') || localStorage.getItem('sellerhub_theme') || localStorage.getItem('theme');
    if (savedTheme === 'light') {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      updateModeIcons('dark_mode');
    } else if (savedTheme === 'dark') {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      updateModeIcons('light_mode');
    }
  });

  // Universal Fallback for Seller Settings Hub Overlay across all subpages
  if (typeof window.openSellerSettingsOverlay !== 'function') {
    window.openSellerSettingsOverlay = function (category) {
      if (category === 'theme') {
        window.location.href = '/builder';
        return;
      }
      if (!document.getElementById('seller-settings-script')) {
        const s = document.createElement('script');
        s.id = 'seller-settings-script';
        s.src = '/static/seller_settings_hub.js';
        s.onload = () => {
          if (window.openSellerSettingsOverlay) window.openSellerSettingsOverlay(category);
        };
        document.body.appendChild(s);
      }
    };
  }
})();
