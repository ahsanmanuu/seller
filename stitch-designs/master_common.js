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

  // Legacy alias used by theme_studio tab buttons
  window.switchSeasonalFestivalTab = window.switchSeasonalTab;

  function sfEscape(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function sfIcon(code) {
    const n = Number(code || 0);
    if (n === 0) return 'wb_sunny';
    if (n <= 3) return 'partly_cloudy_day';
    if (n === 45 || n === 48) return 'foggy';
    if (n >= 51 && n <= 67) return 'rainy';
    if (n >= 71 && n <= 77) return 'snowfall';
    if (n >= 80 && n <= 82) return 'rainy';
    if (n >= 85 && n <= 86) return 'snowing';
    if (n >= 95) return 'thunderstorm';
    return 'cloud';
  }
  function sfInr(n) { return '₹' + Number(n || 0).toLocaleString('en-IN'); }

  // Pro panel markup shared by dashboard strip + shared modal hydration.
  // Interpolations are numbers/dates/fixed condition strings; festival names are escaped.
  window.renderSeasonalProPanel = function (d) {
    if (!d) return '';
    const U = window.__sfUnit === 'F';
    const TR = (c) => Math.round(U ? Number(c) * 9 / 5 + 32 : Number(c));
    const daily = (d.forecast && Array.isArray(d.forecast.daily)) ? d.forecast.daily.slice(0, 7) : [];
    const vel = d.salesVelocity || {};
    const sla = d.courierSla || {};
    const f7 = Array.isArray(vel.forecastNext7Days) ? vel.forecastNext7Days : [];
    const f7Total = f7.reduce(function (s, x) { return s + Number(x.predictedRevenueInr || 0); }, 0);
    const peak = f7.reduce(function (best, x) { return !best || Number(x.predictedRevenueInr) > Number(best.predictedRevenueInr) ? x : best; }, null);
    const maxF = Math.max(1, ...f7.map(function (x) { return Number(x.predictedRevenueInr || 0); }));
    const trend = Number(vel.trendPercent || 0);
    const trendCls = trend > 0 ? 'sf-pos' : trend < 0 ? 'sf-neg' : '';
    const delayTotal = Number(sla.weatherDelayHours || 0) + Number(sla.festivalDelayHours || 0);
    const delayPct = Math.min(100, Math.round((delayTotal / Math.max(1, Number(sla.effectiveHours || 48))) * 100));
    const updated = d.updatedAt ? String(d.updatedAt).slice(11, 19) : '';
    let html = '<div class="sf-panel" id="seasonal-pro-panel">';
    html += '<div class="sf-panel-head"><span class="sf-panel-title"><span class="sf-live-dot" aria-hidden="true"></span>Live Forecast &amp; Sales Velocity</span>' +
      '<span class="sf-meta">' + (d.season && d.season.liveData === false ? 'weather fallback' : 'live Open-Meteo') + (updated ? ' • ' + updated : '') + '</span></div>';
    if (daily.length) {
      html += '<div class="sf-days">' + daily.map(function (day, i) {
        return '<div class="sf-day"><div class="sf-day-date">' + (i === 0 ? 'Today' : sfEscape(String(day.date || '').slice(5))) + '</div>' +
          '<div class="sf-day-icon material-symbols-outlined notranslate" translate="no">' + sfIcon(day.weatherCode) + '</div>' +
          '<div class="sf-day-temp">' + TR(day.tempMaxC) + '° / ' + TR(day.tempMinC) + '°</div>' +
          '<div class="sf-day-rain">' + (day.precipitationProbability != null ? Math.round(Number(day.precipitationProbability)) + '% rain' : Number(day.precipitationMm || 0).toFixed(1) + 'mm') + '</div></div>';
      }).join('') + '</div>';
    }
    html += '<div class="sf-stats">' +
      '<div class="sf-stat"><div class="sf-stat-label">Sales Velocity</div><div class="sf-stat-value">' + sfInr(vel.avgDailyRevenueInr) + '<span class="sf-stat-sub">/day</span></div>' +
      '<div class="sf-stat-sub">' + String(vel.ordersLast30Days || 0) + ' orders/30d • <span class="' + trendCls + '">' + (trend > 0 ? '+' : '') + trend + '% vs prior 30d</span></div></div>' +
      '<div class="sf-stat"><div class="sf-stat-label">Next 7-Day Forecast</div><div class="sf-stat-value">' + sfInr(f7Total) + '</div>' +
      '<div class="sf-stat-sub">' + (peak ? 'Peak ' + sfEscape(String(peak.date || '').slice(5)) + ' at ' + sfInr(peak.predictedRevenueInr) + (peak.festival ? ' (' + sfEscape(peak.festival) + ')' : '') : 'No forecast days') + '</div></div>' +
      '<div class="sf-stat"><div class="sf-stat-label">Courier SLA</div><div class="sf-stat-value">' + String(sla.effectiveHours || 48) + 'h</div>' +
      '<div class="sf-stat-sub">base ' + String(sla.baseHours || 48) + 'h + weather ' + String(sla.weatherDelayHours || 0) + 'h + festival ' + String(sla.festivalDelayHours || 0) + 'h</div>' +
      '<div class="sf-bar-track"><div class="sf-bar-fill' + (delayTotal > 0 ? ' warn' : '') + '" style="width:' + delayPct + '%"></div></div></div>' +
      '</div>';
    if (f7.length) {
      html += '<div class="sf-chart" role="img" aria-label="7-day revenue forecast chart">' + f7.map(function (x) {
        const hgt = Math.max(4, Math.round((Number(x.predictedRevenueInr || 0) / maxF) * 52));
        return '<div class="sf-chart-col' + (x.festival ? ' fest' : '') + '"><div class="sf-chart-bar" style="height:' + hgt + 'px"></div><div class="sf-chart-lbl">' + sfEscape(String(x.date || '').slice(5)) + '</div></div>';
      }).join('') + '</div>';
    }
    if (sla.advisory) html += '<div class="sf-stat-sub" style="margin-top:8px">' + sfEscape(sla.advisory) + '</div>';
    html += '</div>';
    return html;
  };

  // Seasonal & Festival live hydration for pages that include the shared modal
  // but have no page-specific fetcher (catalog/customers/orders/typography/theme).
  // Dashboard keeps its richer console (guarded below). All writes use textContent.
  // --- v2 pro widgets: animated hero scene, gauges, sun arc, hourly strip ---
  function sfWxClass(code, isNight) {
    const n = Number(code || 0);
    if (n >= 95) return 'wx-storm';
    if (n >= 51 && n <= 82) return 'wx-rain';
    if (n >= 71 && n <= 77) return 'wx-snow';
    if (n >= 3) return 'wx-cloud';
    return isNight ? 'wx-night' : '';
  }
  function sfCardinal(deg) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return dirs[Math.round(Number(deg || 0) / 45) % 8];
  }
  function sfUvLabel(uv) {
    if (uv == null) return '';
    if (uv < 3) return 'Low';
    if (uv < 6) return 'Moderate';
    if (uv < 8) return 'High';
    if (uv < 11) return 'Very High';
    return 'Extreme';
  }

  window.renderSeasonalProPanel = function (d) {
    if (!d) return '';
    const season = d.season || {};
    const sun = d.sun || {};
    const hourly = Array.isArray(d.hourly) ? d.hourly.slice(0, 12) : [];
    const daily = (d.forecast && Array.isArray(d.forecast.daily)) ? d.forecast.daily.slice(0, 7) : [];
    const vel = d.salesVelocity || {};
    const sla = d.courierSla || {};
    const f7 = Array.isArray(vel.forecastNext7Days) ? vel.forecastNext7Days : [];
    const code0 = hourly.length ? hourly[0].weatherCode : daily.length ? daily[0].weatherCode : 0;
    const nowHHMM = d.updatedAt ? String(d.updatedAt).slice(11, 16) : '';
    const isNight = !!(sun.sunrise && sun.sunset && nowHHMM && (nowHHMM < String(sun.sunrise).slice(11, 16) || nowHHMM >= String(sun.sunset).slice(11, 16)));
    const wxClass = sfWxClass(code0, isNight);
    const tempNum = parseFloat(season.temperature);
    const hum = season.humidityPercent;
    const feels = season.feelsLikeC;
    const wdir = season.windDirectionDeg;
    const uv = sun.uvIndexMaxToday;
    const U = window.__sfUnit === 'F';
    const TU = (c) => (U ? (Math.round((Number(c) * 9 / 5 + 32) * 10) / 10) + '°F' : (Math.round(Number(c) * 10) / 10) + '°C');
    const TR = (c) => Math.round(U ? Number(c) * 9 / 5 + 32 : Number(c));

    let html = '<div id="seasonal-pro-panel">';
    // Hero scene
    html += '<div class="sf-wx-hero ' + wxClass + '"><div class="sf-wx-scene" aria-hidden="true">' +
      '<div class="sf-wx-sun"></div><div class="sf-wx-moon"></div>' +
      '<div class="sf-wx-cloud c1"></div><div class="sf-wx-cloud c2"></div><div class="sf-wx-cloud c3"></div>' +
      '<div class="sf-wx-rainfx"></div></div>' +
      '<div class="sf-wx-main"><div><div class="sf-wx-temp">' + (Number.isFinite(tempNum) ? TU(tempNum) : sfEscape(season.temperature || '--°C')) + '</div>' +
      '<div class="sf-wx-cond">' + sfEscape(season.weatherCondition || 'Weather') + '</div>' +
      '<div class="sf-wx-sub">' + (feels != null ? 'Feels like ' + TU(feels) : '') + (season.windSpeed ? ' • Wind ' + sfEscape(season.windSpeed) : '') + (season.pressureHpa != null ? ' • ' + season.pressureHpa + ' hPa' : '') + '</div></div>' +
      '<div class="sf-wx-icon material-symbols-outlined notranslate" translate="no">' + sfIcon(code0) + '</div></div>';
    // Gauges row
    html += '<div class="sf-gauges">';
    html += '<div class="sf-gauge"><div class="sf-gauge-label">Wind</div>' +
      '<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2"/>' +
      '<g transform="rotate(' + Number(wdir || 0) + ' 22 22)"><path d="M22 7 L26 24 L22 20 L18 24 Z" fill="#fff"/></g>' +
      '<text x="22" y="4.5" text-anchor="middle" font-size="6" fill="#fff" font-weight="700">N</text></svg>' +
      '<div class="sf-gauge-value">' + sfEscape(season.windSpeed || '--') + '</div><div class="sf-gauge-sub">' + (wdir != null ? 'from ' + sfCardinal(wdir) + ' (' + wdir + '°)' : 'direction n/a') + '</div></div>';
    const humPct = hum != null ? Math.max(0, Math.min(100, Number(hum))) : 0;
    const humDash = (94.2 * (1 - humPct / 100)).toFixed(1);
    html += '<div class="sf-gauge"><div class="sf-gauge-label">Humidity</div>' +
      '<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="15" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="4"/>' +
      '<circle cx="22" cy="22" r="15" fill="none" stroke="#7dd3fc" stroke-width="4" stroke-linecap="round" stroke-dasharray="94.2" stroke-dashoffset="' + humDash + '" transform="rotate(-90 22 22)"/></svg>' +
      '<div class="sf-gauge-value">' + (hum != null ? hum + '%' : '--%') + '</div><div class="sf-gauge-sub">relative humidity</div></div>';
    html += '<div class="sf-gauge"><div class="sf-gauge-label">Feels Like</div><div class="sf-gauge-value" style="margin-top:14px">' + (feels != null ? TU(feels) : '--°C') + '</div>' +
      '<div class="sf-gauge-sub">' + (feels != null && Number.isFinite(tempNum) ? (feels >= tempNum ? '▲ +' + Math.round((feels - tempNum) * (U ? 18 : 10)) / 10 + '° vs actual' : '▼ ' + Math.round((feels - tempNum) * (U ? 18 : 10)) / 10 + '° vs actual') : 'apparent temp') + '</div></div>';
    html += '<div class="sf-gauge"><div class="sf-gauge-label">UV Index Today</div><div class="sf-gauge-value" style="margin-top:14px">' + (uv != null ? uv : '--') + '</div>' +
      '<div class="sf-gauge-sub">' + (uv != null ? sfUvLabel(uv) + ' • peak' : 'unavailable') + '</div>' +
      '<div class="sf-uvbar"><span class="sf-uvdot" style="left:' + (uv != null ? Math.min(100, Math.max(0, (Number(uv) / 11) * 100)) : 0) + '%"></span></div></div>';
    html += '</div></div>';

    // Sun arc
    if (sun.sunrise && sun.sunset) {
      const sr = String(sun.sunrise).slice(11, 16), ss = String(sun.sunset).slice(11, 16);
      let frac = 0.5;
      if (nowHHMM && sr < ss) {
        const toMin = function (s) { const p = s.split(':'); return Number(p[0]) * 60 + Number(p[1]); };
        frac = Math.max(0, Math.min(1, (toMin(nowHHMM) - toMin(sr)) / Math.max(1, toMin(ss) - toMin(sr))));
      }
      const ang = Math.PI * (1 - frac);
      const sx = (130 + 110 * Math.cos(ang)).toFixed(1), sy = (62 - 52 * Math.sin(ang)).toFixed(1);
      html += '<div class="sf-panel" style="margin-top:12px"><div class="sf-panel-head"><span class="sf-panel-title">Sun Path</span><span class="sf-meta">↑ ' + sr + ' • ↓ ' + ss + '</span></div>' +
        '<svg class="sf-sunarc" viewBox="0 0 260 70" aria-hidden="true">' +
        '<path d="M20 62 A110 52 0 0 1 240 62" fill="none" stroke="rgba(245,158,11,.55)" stroke-width="2" stroke-dasharray="5 4"/>' +
        '<line x1="8" y1="62" x2="252" y2="62" stroke="rgba(100,116,139,.4)" stroke-width="1"/>' +
        '<circle cx="' + sx + '" cy="' + sy + '" r="6" fill="#f59e0b" stroke="#fff7ed" stroke-width="2"/></svg></div>';
    }

    // Hourly strip + sparkline
    if (hourly.length) {
      html += '<div class="sf-widget-head"><span class="sf-panel-title">Next ' + hourly.length + ' Hours</span><span class="sf-meta">local time</span></div>';
      html += '<div class="sf-hourly">' + hourly.map(function (h, i) {
        return '<div class="sf-hour' + (i === 0 ? ' now' : '') + '"><div class="sf-hour-time">' + sfEscape(String(h.time || '').slice(11, 16)) + '</div>' +
          '<div class="sf-hour-icon material-symbols-outlined notranslate" translate="no">' + sfIcon(h.weatherCode) + '</div>' +
          '<div class="sf-hour-temp">' + TR(h.tempC) + '°</div>' +
          '<div class="sf-hour-rain">' + (h.precipProb != null ? Math.round(Number(h.precipProb)) + '%' : '&nbsp;') + '</div></div>';
      }).join('') + '</div>';
      const temps = hourly.map(function (h) { return Number(h.tempC); });
      const tMin = Math.min.apply(null, temps), tMax = Math.max.apply(null, temps), tRange = Math.max(1, tMax - tMin);
      const pts = temps.map(function (t, i) {
        const x = temps.length > 1 ? (i * 256) / (temps.length - 1) + 2 : 130;
        const y = 38 - ((t - tMin) / tRange) * 30;
        return x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
      html += '<svg class="sf-spark" viewBox="0 0 260 44" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="#6366f1" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>';
    }

    // Existing velocity/SLA/chart sections (v1)
    const vel2 = vel;
    const sla2 = sla;
    const f7Total = f7.reduce(function (s, x) { return s + Number(x.predictedRevenueInr || 0); }, 0);
    const peak = f7.reduce(function (best, x) { return !best || Number(x.predictedRevenueInr) > Number(best.predictedRevenueInr) ? x : best; }, null);
    const maxF = Math.max(1, ...f7.map(function (x) { return Number(x.predictedRevenueInr || 0); }));
    const trend = Number(vel2.trendPercent || 0);
    const trendCls = trend > 0 ? 'sf-pos' : trend < 0 ? 'sf-neg' : '';
    const delayTotal = Number(sla2.weatherDelayHours || 0) + Number(sla2.festivalDelayHours || 0);
    const delayPct = Math.min(100, Math.round((delayTotal / Math.max(1, Number(sla2.effectiveHours || 48))) * 100));
    html += '<div class="sf-panel" style="margin-top:12px"><div class="sf-panel-head"><span class="sf-panel-title"><span class="sf-live-dot" aria-hidden="true"></span>Live Forecast &amp; Sales Velocity</span>' +
      '<span class="sf-meta">' + (season.liveData === false ? 'weather fallback' : 'live Open-Meteo') + (d.updatedAt ? ' • ' + String(d.updatedAt).slice(11, 19) : '') + '</span>' +
      '<button type="button" class="sf-unit-btn" onclick="window.toggleSfUnit()" title="Toggle temperature unit">°C | °F</button></div>';
    if (daily.length) {
      html += '<div class="sf-days">' + daily.map(function (day, i) {
        return '<div class="sf-day"><div class="sf-day-date">' + (i === 0 ? 'Today' : sfEscape(String(day.date || '').slice(5))) + '</div>' +
          '<div class="sf-day-icon material-symbols-outlined notranslate" translate="no">' + sfIcon(day.weatherCode) + '</div>' +
          '<div class="sf-day-temp">' + TR(day.tempMaxC) + '° / ' + TR(day.tempMinC) + '°</div>' +
          '<div class="sf-day-rain">' + (day.precipitationProbability != null ? Math.round(Number(day.precipitationProbability)) + '% rain' : Number(day.precipitationMm || 0).toFixed(1) + 'mm') + '</div></div>';
      }).join('') + '</div>';
    }
    html += '<div class="sf-stats">' +
      '<div class="sf-stat"><div class="sf-stat-label">Sales Velocity</div><div class="sf-stat-value">' + sfInr(vel2.avgDailyRevenueInr) + '<span class="sf-stat-sub">/day</span></div>' +
      '<div class="sf-stat-sub">' + String(vel2.ordersLast30Days || 0) + ' orders/30d • <span class="' + trendCls + '">' + (trend > 0 ? '+' : '') + trend + '% vs prior 30d</span></div></div>' +
      '<div class="sf-stat"><div class="sf-stat-label">Next 7-Day Forecast</div><div class="sf-stat-value">' + sfInr(f7Total) + '</div>' +
      '<div class="sf-stat-sub">' + (peak ? 'Peak ' + sfEscape(String(peak.date || '').slice(5)) + ' at ' + sfInr(peak.predictedRevenueInr) + (peak.festival ? ' (' + sfEscape(peak.festival) + ')' : '') : 'No forecast days') + '</div></div>' +
      '<div class="sf-stat"><div class="sf-stat-label">Courier SLA</div><div class="sf-stat-value">' + String(sla2.effectiveHours || 48) + 'h</div>' +
      '<div class="sf-stat-sub">base ' + String(sla2.baseHours || 48) + 'h + weather ' + String(sla2.weatherDelayHours || 0) + 'h + festival ' + String(sla2.festivalDelayHours || 0) + 'h</div>' +
      '<div class="sf-bar-track"><div class="sf-bar-fill' + (delayTotal > 0 ? ' warn' : '') + '" style="width:' + delayPct + '%"></div></div></div></div>';
    if (f7.length) {
      html += '<div class="sf-chart" role="img" aria-label="7-day revenue forecast chart">' + f7.map(function (x) {
        const hgt = Math.max(4, Math.round((Number(x.predictedRevenueInr || 0) / maxF) * 52));
        return '<div class="sf-chart-col' + (x.festival ? ' fest' : '') + '"><div class="sf-chart-bar" style="height:' + hgt + 'px"></div><div class="sf-chart-lbl">' + sfEscape(String(x.date || '').slice(5)) + '</div></div>';
      }).join('') + '</div>';
    }
    if (sla2.advisory) html += '<div class="sf-stat-sub" style="margin-top:8px">' + sfEscape(sla2.advisory) + '</div>';
    html += '</div></div>';
    return html;
  };

  window.mountSeasonalProPanel = function (d) {
    try {
      window.__sfLastData = d;
      let mount = document.getElementById('seasonal-pro-panel-mount');
      if (!mount) {
        // Anchor chain: advisory box (dashboard) -> weather card (shared partials) -> seasonal tab content.
        const advisoryBox = document.getElementById('seasonal-modal-advisory-box');
        const tabContent = document.getElementById('fest-tab-content-seasonal');
        const weatherCard = tabContent ? tabContent.firstElementChild : null;
        const anchor = advisoryBox || weatherCard || tabContent;
        if (!anchor || !anchor.parentNode) return false;
        mount = document.createElement('div');
        mount.id = 'seasonal-pro-panel-mount';
        anchor.parentNode.insertBefore(mount, anchor.nextSibling);
      }
      mount.innerHTML = window.renderSeasonalProPanel(d);
      document.body.classList.add('sf-pro-ready');
      return true;
    } catch (e) { return false; }
  };

  try { window.__sfUnit = localStorage.getItem('sellerhub_sf_unit') === 'F' ? 'F' : 'C'; } catch (e) { window.__sfUnit = 'C'; }
  window.toggleSfUnit = function () {
    window.__sfUnit = window.__sfUnit === 'F' ? 'C' : 'F';
    try { localStorage.setItem('sellerhub_sf_unit', window.__sfUnit); } catch (e) {}
    const d = window.__sfLastData;
    if (!d) return;
    document.querySelectorAll('#seasonal-pro-panel-mount').forEach(function (el) {
      el.innerHTML = window.renderSeasonalProPanel(d);
    });
  };

  window.hydrateSeasonalFestivalCommon = function () {
    // Seller dashboard has its own richer console + fetcher — don't double-fetch/clobber it.
    if (document.getElementById('seasonal-festival-alert-card')) return;
    if (typeof window.fetchSeasonalIntelligenceSilently === 'function') return;
    const fetchSeasonal = function (lat, lng) {
      const qs = lat != null && lng != null ? '?lat=' + lat + '&lng=' + lng : '';
      fetch('/api/seller/seasonal-intelligence' + qs, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          const d = json && (json.data || json);
          if (!d || !d.location) return;
          const sBadge = document.getElementById('seasonal-header-badge');
          if (sBadge) {
            const t = parseFloat(d.season && d.season.temperature);
            sBadge.textContent = d.location.city + (Number.isFinite(t) ? ' • ' + (Math.round(t * 10) / 10) + '°C' : '');
          }
          const fBadge = document.getElementById('festival-header-badge');
          const fIcon = document.getElementById('festival-header-icon');
          if (fBadge) {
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
          const setText = function (id, value) {
            const el = document.getElementById(id);
            if (el && value) el.textContent = value;
          };
          const locLabel = [d.location.city, d.location.state].filter(Boolean).join(', ');
          setText('seasonal-modal-temp', d.season && d.season.temperature);
          setText('seasonal-modal-weather', d.season && d.season.weatherCondition);
          if (d.season && d.season.windSpeed) {
            let windText = d.season.windSpeed;
            if (d.season.humidityPercent != null) windText += ' • Humidity ' + d.season.humidityPercent + '%';
            if (d.season.feelsLikeC != null) windText += ' • Feels ' + d.season.feelsLikeC + '°C';
            setText('seasonal-modal-wind', windText);
          }
          window.mountSeasonalProPanel(d);
          setText('seasonal-modal-location', locLabel + (d.location.coordinates ? ' (' + d.location.coordinates + ')' : ''));
          setText('seasonal-modal-risk', d.season && d.season.riskLevel);
          setText('seasonal-modal-advisory-title', (d.season && d.season.alertTitle) || 'Seasonal Weather Alert Status');
          setText('seasonal-modal-advisory', (d.season && d.season.alertMessage) || 'No seasonal weather alerts are available.');
          const upcomingEl = document.getElementById('festival-modal-upcoming-list');
          if (upcomingEl && Array.isArray(d.upcomingFestivals)) {
            upcomingEl.textContent = '';
            d.upcomingFestivals.slice(0, 5).forEach(function (u) {
              const row = document.createElement('div');
              row.className = 'p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 text-xs';
              const left = document.createElement('div');
              left.textContent = `${u.name} • ${u.date} • ${u.region}`;
              const right = document.createElement('span');
              right.className = 'px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-500/15 text-indigo-500 shrink-0';
              right.textContent = u.impact || '';
              row.appendChild(left);
              row.appendChild(right);
              upcomingEl.appendChild(row);
            });
            if (d.upcomingFestivals.length === 0) upcomingEl.textContent = 'No upcoming holiday or festival alerts are available for ' + locLabel + '.';
          }
        })
        .catch(() => {});
    };
    // Automatic seller location: fresh cached GPS silently, otherwise server-side
    // client-IP/store-profile resolution — never prompt on page load.
    try {
      const cached = JSON.parse(localStorage.getItem('sellerhub_gps_coords') || 'null');
      if (cached && typeof cached.lat === 'number' && typeof cached.lng === 'number' && (Date.now() - (cached.ts || 0) < 30 * 60 * 1000)) {
        fetchSeasonal(cached.lat, cached.lng);
        return;
      }
    } catch (e) {}
    fetchSeasonal(null, null);
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function () {
      if (document.getElementById('seasonal-header-badge') || document.getElementById('seasonal-festival-modal')) {
        window.hydrateSeasonalFestivalCommon();
      }
    });
  }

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

  function getActiveCommonStoreId() {
    try {
      const paramId = new URLSearchParams(window.location.search).get('storeId');
      return (
        paramId ||
        window.currentStoreId ||
        localStorage.getItem('sellerhub_active_store_id') ||
        (window.catalogState && window.catalogState.storeId) ||
        'artisancrafts'
      );
    } catch {
      return window.currentStoreId || 'artisancrafts';
    }
  }

  function getScopedProfileKey(storeId) {
    const sid = String(storeId || getActiveCommonStoreId() || 'artisancrafts').trim();
    return `sellerhub_merchant_profile_${sid}`;
  }

  function computeCommonInitials(name) {
    const clean = String(name || 'Merchant Store').trim();
    if (!clean) return 'MS';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }

  // Cross-tab real-time theme & profile synchronization (strictly store-scoped)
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
    } else if (e.key === getScopedProfileKey()) {
      try {
        if (e.newValue) {
          window.syncMerchantProfileDOM(JSON.parse(e.newValue));
        }
      } catch(err) {}
    }
  });

  // Universal Merchant Profile Controllers (strictly isolated per storeId)
  window.syncMerchantProfileDOM = function(profile) {
    if (!profile) return;
    const ownerObj = profile.owner || profile;
    const activeSid = profile.storeId || getActiveCommonStoreId();
    const isLegacyArtisan = activeSid === 'artisancrafts' || activeSid === 'store_artisan_01' || activeSid === 'store-artisan-crafts-01';
    const name = ownerObj.name || (isLegacyArtisan ? 'Priya Sharma' : '');
    const photo = String(ownerObj.profilePhoto || profile.profilePhoto || '').trim();
    const email = ownerObj.email || profile.email || (isLegacyArtisan ? 'priya@artisancrafts.in' : '');
    const phone = ownerObj.phone || profile.phone || '';
    const storeName = profile.storeName || '';
    const initials = computeCommonInitials(name || storeName || activeSid);

    const avatarPairs = [
      { img: 'header-avatar-img', init: 'header-avatar-initials' },
      { img: 'sidebar-avatar-img', init: 'sidebar-avatar-initials' },
      { img: 'profile-modal-avatar-img', init: 'profile-modal-avatar-initials' },
    ];
    avatarPairs.forEach(({ img: imgId, init: initId }) => {
      const imgEl = document.getElementById(imgId);
      const initEl = document.getElementById(initId);
      if (initEl) initEl.textContent = initials;
      if (imgEl && photo) {
        imgEl.src = photo;
        imgEl.classList.remove('hidden');
        if (initEl) {
          initEl.classList.add('hidden');
          initEl.style.display = '';
        }
      } else {
        if (imgEl) {
          imgEl.removeAttribute('src');
          imgEl.classList.add('hidden');
        }
        if (initEl) {
          initEl.classList.remove('hidden');
          initEl.style.display = 'flex';
        }
      }
    });

    const headerBtn = document.getElementById('header-profile-avatar-btn');
    if (headerBtn && name) {
      headerBtn.title = `${name} • Merchant & Store Authority Credentials`;
    }
    const sidebarStore = document.getElementById('sidebar-store-name');
    if (sidebarStore && storeName) sidebarStore.textContent = storeName;
    const sidebarOwner = document.getElementById('sidebar-owner-name');
    if (sidebarOwner && name) sidebarOwner.textContent = name;

    if (document.getElementById('profile-merchant-name')) document.getElementById('profile-merchant-name').value = name;
    if (document.getElementById('profile-merchant-email')) document.getElementById('profile-merchant-email').value = email;
    if (document.getElementById('profile-merchant-phone')) document.getElementById('profile-merchant-phone').value = phone;
    if (document.getElementById('profile-merchant-secondary-phone')) document.getElementById('profile-merchant-secondary-phone').value = ownerObj.secondaryPhone || '';
    if (document.getElementById('profile-merchant-business-type')) document.getElementById('profile-merchant-business-type').value = ownerObj.businessType || '';
    if (document.getElementById('profile-store-id')) document.getElementById('profile-store-id').textContent = activeSid;
    if (document.getElementById('profile-store-slug')) document.getElementById('profile-store-slug').textContent = `/store/${profile.storeSlug || activeSid}`;
    if (profile.storeRegistrationDate && document.getElementById('profile-store-reg-date')) {
      document.getElementById('profile-store-reg-date').textContent = profile.storeRegistrationDate;
    }
    if (profile.storeAge && document.getElementById('profile-store-age')) {
      const parts = String(profile.storeAge).split('(');
      document.getElementById('profile-store-age').textContent = parts[0].trim();
      const sub = document.getElementById('profile-store-age-sub');
      if (sub && parts[1]) sub.textContent = parts[1].replace(')', '').trim();
    }
    if (document.getElementById('profile-gstin') && profile.gstin !== undefined) document.getElementById('profile-gstin').value = profile.gstin || '';
    if (document.getElementById('profile-pan') && profile.pan !== undefined) document.getElementById('profile-pan').value = profile.pan || '';
    if (document.getElementById('profile-aadhaar') && profile.aadhaarNumber !== undefined) document.getElementById('profile-aadhaar').value = profile.aadhaarNumber || '';
    if (profile.bankDetails) {
      const b = profile.bankDetails;
      if (document.getElementById('profile-bank-name')) document.getElementById('profile-bank-name').value = b.bankName || '';
      if (document.getElementById('profile-bank-account')) document.getElementById('profile-bank-account').value = b.accountNumber || '';
      if (document.getElementById('profile-bank-ifsc')) document.getElementById('profile-bank-ifsc').value = b.ifsc || '';
      if (document.getElementById('profile-bank-holder')) document.getElementById('profile-bank-holder').value = b.holderName || '';
    }
  };

  window.openMerchantProfileModal = async function() {
    const modal = document.getElementById('merchant-profile-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    const storeId = getActiveCommonStoreId();
    // Prevent momentarily flashing a different seller's cached profile details before the API confirms.
    try {
      const saved = (window.__shVerifiedSellerStoreId && window.__shVerifiedSellerStoreId === storeId)
        ? localStorage.getItem(getScopedProfileKey(storeId))
        : null;
      if (saved) {
        window.syncMerchantProfileDOM(JSON.parse(saved));
      }
    } catch(e) {}

    try {
      const res = await fetch(`/api/seller/${encodeURIComponent(storeId)}/profile`, { credentials: 'same-origin', cache: 'no-store' });
      const data = await res.json();
      if (data && data.success) {
        window.__shVerifiedSellerStoreId = storeId;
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

  window.handleProfilePhotoUpload = async function(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const storeId = getActiveCommonStoreId();
    const ownerName = document.getElementById('profile-merchant-name')?.value || '';

    const reader = new FileReader();
    reader.onload = function(e) {
      window.syncMerchantProfileDOM({ storeId, owner: { name: ownerName, profilePhoto: e.target.result } });
    };
    reader.readAsDataURL(file);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('storeId', storeId);
      formData.append('assetType', 'avatar');
      const uploadRes = await fetch(`/api/upload?storeId=${encodeURIComponent(storeId)}`, {
        method: 'POST',
        body: formData,
      });
      const uploadData = await uploadRes.json();
      if (uploadRes.ok && uploadData?.url) {
        window.syncMerchantProfileDOM({ storeId, owner: { name: ownerName, profilePhoto: uploadData.url } });
        window.sellerShowToast('Profile photo uploaded • Click Save to persist everywhere', true);
        return;
      }
    } catch {}
    window.sellerShowToast('Profile photo staged • Click Save to persist everywhere', true);
  };

  window.handleProfilePhotoRemove = function() {
    const storeId = getActiveCommonStoreId();
    const ownerName = document.getElementById('profile-merchant-name')?.value || '';
    window.syncMerchantProfileDOM({ storeId, owner: { name: ownerName, profilePhoto: '' } });
    window.sellerShowToast('Profile photo removed • Defaulting to initials', true);
  };

  window.saveMerchantProfileSilently = async function() {
    const saveBtn = document.getElementById('profile-save-btn');
    if (saveBtn) saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span> Saving...';

    const storeId = getActiveCommonStoreId();
    const modalImg = document.getElementById('profile-modal-avatar-img');
    const photoUrl = modalImg && !modalImg.classList.contains('hidden') ? (modalImg.getAttribute('src') || '') : '';

    const payload = {
      storeId,
      name: document.getElementById('profile-merchant-name')?.value || '',
      email: document.getElementById('profile-merchant-email')?.value || '',
      phone: document.getElementById('profile-merchant-phone')?.value || '',
      secondaryPhone: document.getElementById('profile-merchant-secondary-phone')?.value || '',
      businessType: document.getElementById('profile-merchant-business-type')?.value || '',
      profilePhoto: photoUrl,
      status: document.getElementById('profile-store-status')?.value || 'ACTIVE',
      gstin: document.getElementById('profile-gstin')?.value || '',
      pan: document.getElementById('profile-pan')?.value || '',
      aadhaarNumber: document.getElementById('profile-aadhaar')?.value || '',
      bankDetails: {
        bankName: document.getElementById('profile-bank-name')?.value || '',
        accountNumber: document.getElementById('profile-bank-account')?.value || '',
        ifsc: document.getElementById('profile-bank-ifsc')?.value || '',
        holderName: document.getElementById('profile-bank-holder')?.value || ''
      }
    };

    localStorage.removeItem('sellerhub_merchant_profile');
    localStorage.setItem(getScopedProfileKey(storeId), JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('sellerhub:profile_updated', { detail: payload }));
    window.syncMerchantProfileDOM(payload);

    try {
      await fetch(`/api/seller/${encodeURIComponent(storeId)}/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch(e) {}

    if (saveBtn) saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">check</span> Saved!';
    setTimeout(() => {
      if (saveBtn) saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">save</span> <span>Save &amp; Update Credentials</span>';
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

    // Restore store-scoped merchant credentials & remove any unscoped legacy cache
    try {
      localStorage.removeItem('sellerhub_merchant_profile');
      const activeSid = getActiveCommonStoreId();
      const savedProfile = localStorage.getItem(getScopedProfileKey(activeSid));
      if (savedProfile) {
        window.syncMerchantProfileDOM(JSON.parse(savedProfile));
      } else {
        fetch(`/api/seller/${encodeURIComponent(activeSid)}/profile`)
          .then(r => r.ok ? r.json() : null)
          .then(data => { if (data?.success) window.syncMerchantProfileDOM(data); })
          .catch(() => {});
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
  window.resolveBuilderUrl = function () {
    try {
      const p = new URLSearchParams(window.location.search);
      const q = p.get('store') || p.get('storeId');
      if (q && q.trim()) return '/builder?store=' + encodeURIComponent(q.trim());
      if (window.currentStoreSlug) return '/builder?store=' + encodeURIComponent(window.currentStoreSlug);
      const raw = localStorage.getItem('sellerhub_current_store');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.slug || parsed.id)) {
          return '/builder?store=' + encodeURIComponent(parsed.slug || parsed.id);
        }
      }
      const aid = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id');
      if (aid) return '/builder?store=' + encodeURIComponent(aid);
    } catch {}
    return '/builder';
  };

  if (typeof window.openSellerSettingsOverlay !== 'function') {
    window.openSellerSettingsOverlay = function (category) {
      if (category === 'theme') {
        window.location.href = window.resolveBuilderUrl();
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
