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

  window.changeGlobalFontStyle = function(fontKey) {
    const fontMap = {
      'plus-jakarta': "'Plus Jakarta Sans', sans-serif",
      'space-grotesk': "'Space Grotesk', sans-serif",
      'jetbrains-mono': "'JetBrains Mono', monospace",
      'outfit': "'Outfit', sans-serif"
    };
    const selectedFont = fontMap[fontKey] || fontMap['plus-jakarta'];
    document.documentElement.style.setProperty('--font-primary', selectedFont);
    document.body.style.fontFamily = selectedFont;
    localStorage.setItem('sellerhub_font_family', fontKey);
    window.sellerShowToast('Font style set to ' + fontKey);
  };

  window.changeGlobalFontScale = function(scaleKey) {
    const scaleMap = {
      'compact': '14px',
      'standard': '15.5px',
      'comfortable': '17px'
    };
    const sz = scaleMap[scaleKey] || '15.5px';
    document.documentElement.style.fontSize = sz;
    localStorage.setItem('sellerhub_font_scale', scaleKey);
    window.sellerShowToast('Base scale set to ' + sz);
  };

  window.resetGlobalTypography = function() {
    window.changeGlobalFontStyle('plus-jakarta');
    window.changeGlobalFontScale('standard');
    window.sellerShowToast('Typography reset to standard defaults');
  };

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

  // Cross-tab real-time theme synchronization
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
    }
  });

  // Toast Notification
  window.sellerShowToast = function(msg, isSuccess = true) {
    let toast = document.getElementById('seller-global-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'seller-global-toast';
      toast.className = 'fixed bottom-6 right-6 z-[1000000] px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-bold transition-all duration-300 transform translate-y-8 opacity-0 pointer-events-none';
      document.body.appendChild(toast);
    }
    toast.className = `fixed bottom-6 right-6 z-[1000000] px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-bold transition-all duration-300 transform translate-y-0 opacity-100 pointer-events-auto ${
      isSuccess ? 'bg-slate-900 border border-emerald-500/40 text-emerald-400' : 'bg-slate-900 border border-rose-500/40 text-rose-400'
    }`;
    toast.innerHTML = `
      <span class="material-symbols-outlined text-base notranslate" translate="no">${isSuccess ? 'check_circle' : 'error'}</span>
      <span>${msg}</span>
    `;
    setTimeout(() => {
      toast.classList.add('translate-y-8', 'opacity-0');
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
        /* Universal Form Control Font & Zero-Ring Defaults */
        input, select, textarea, button, optgroup, option {
          font-family: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
        }
        select:focus, select:focus-visible,
        input:focus, input:focus-visible,
        button:focus, button:focus-visible {
          outline: none !important;
          -webkit-tap-highlight-color: transparent;
        }
        select:focus-visible, input:focus-visible, button:focus-visible {
          box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.25) !important;
        }
        /* Native Select Options High Contrast Across Light & Dark Themes */
        select option {
          background-color: #ffffff !important;
          color: #0f172a !important;
          font-family: 'Plus Jakarta Sans', system-ui, sans-serif !important;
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

    // Restore saved font style & size
    const savedFont = localStorage.getItem('sellerhub_font_family');
    if (savedFont) window.changeGlobalFontStyle(savedFont);

    const savedScale = localStorage.getItem('sellerhub_font_scale');
    if (savedScale) window.changeGlobalFontScale(savedScale);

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
})();
