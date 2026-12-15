const fs = require('fs');

console.log('Patching build_seller_orders_refined.cjs with smooth chart, snug padding, full horizons and adaptive X-axis...');

let b = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');

// 1. Locate Card 1 HTML
const card1Start = b.indexOf('<!-- Card 1: 7-Day / 14-Day Velocity Graph');
const card1End = b.indexOf('<!-- Card 2: Multi-Courier Speed & SLA Benchmark', card1Start);

if (card1Start === -1 || card1End === -1) {
  console.error('Could not locate Card 1 in build_seller_orders_refined.cjs');
  process.exit(1);
}

const newCard1Html = `<!-- Card 1: Velocity Graph with Mini Calendar, Full 1Y–6Y Horizons & Sorter -->
      <div id="order-velocity-graph-card" class="lg:col-span-7 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-white/[0.08] shadow-xs space-y-2.5">
        
        <!-- Row 1: Title, Range Badge, and Legend -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <h3 class="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white font-display truncate">Order Velocity &amp; Fulfillment Flow</h3>
            <span id="graph-range-badge" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 whitespace-nowrap">7 Days</span>
          </div>

          <!-- Compact Inline Legend -->
          <div class="flex items-center gap-3 text-[10px] font-mono">
            <span class="flex items-center gap-1 text-emerald-500"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Orders</span>
            <span class="flex items-center gap-1 text-cyan-400"><span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span> Dispatched</span>
            <span class="flex items-center gap-1 text-indigo-400"><span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span> Delivered</span>
          </div>
        </div>

        <!-- Row 2: Horizon Presets Bar + Specific Date Period + Sorter -->
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-white/5">
          
          <!-- Preset Chips: 7D, 14D, 30D, 3M, 6M, 1Y, 2Y, 3Y, 5Y, 6Y -->
          <div class="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5" id="graph-presets-strip">
            <button data-preset="7d" onclick="window.setGraphPreset('7d')" class="graph-preset-btn active px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-emerald-500 text-slate-950 shadow-xs transition-all cursor-pointer">7D</button>
            <button data-preset="14d" onclick="window.setGraphPreset('14d')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">14D</button>
            <button data-preset="30d" onclick="window.setGraphPreset('30d')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">30D</button>
            <button data-preset="3m" onclick="window.setGraphPreset('3m')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">3M</button>
            <button data-preset="6m" onclick="window.setGraphPreset('6m')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">6M</button>
            <button data-preset="1y" onclick="window.setGraphPreset('1y')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">1Y</button>
            <button data-preset="2y" onclick="window.setGraphPreset('2y')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">2Y</button>
            <button data-preset="3y" onclick="window.setGraphPreset('3y')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">3Y</button>
            <button data-preset="5y" onclick="window.setGraphPreset('5y')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">5Y</button>
            <button data-preset="6y" onclick="window.setGraphPreset('6y')" class="graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer">6Y</button>
          </div>

          <!-- Specific Date Selection Period Popover & Sorter -->
          <div class="flex items-center gap-1.5 ml-auto">
            
            <div class="relative">
              <button onclick="window.toggleGraphCalendarPopover()" id="btn-graph-calendar" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-[11px] font-mono font-medium flex items-center gap-1 cursor-pointer shadow-xs" title="Select custom date range or timeline horizon">
                <span class="material-symbols-outlined text-xs text-emerald-500 notranslate" translate="no">date_range</span>
                <span id="graph-calendar-label">Date Period ▾</span>
              </button>

              <!-- Floating Mini Calendar Dropdown Popover with Specific Date Period Inputs -->
              <div id="graph-calendar-popover" class="hidden absolute top-full right-0 mt-2 w-80 bg-white dark:bg-[#0d131f] rounded-2xl border-2 border-slate-200 dark:border-white/10 shadow-2xl p-3.5 space-y-3 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs">
                <div class="flex items-center justify-between pb-1.5 border-b border-slate-200 dark:border-white/5">
                  <span class="font-bold text-slate-800 dark:text-white text-xs flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">timeline</span>
                    Timeline Horizon &amp; Custom Period
                  </span>
                  <button onclick="window.toggleGraphCalendarPopover()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer">✕</button>
                </div>

                <!-- Multi-Year Horizon Grid -->
                <div class="space-y-1">
                  <span class="text-[10px] font-bold uppercase text-slate-400 font-mono">Select Preset Horizon</span>
                  <div class="grid grid-cols-5 gap-1 text-[10px] font-mono text-center">
                    <button onclick="window.setGraphPreset('7d'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">7D</button>
                    <button onclick="window.setGraphPreset('14d'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">14D</button>
                    <button onclick="window.setGraphPreset('30d'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">30D</button>
                    <button onclick="window.setGraphPreset('3m'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">3M</button>
                    <button onclick="window.setGraphPreset('6m'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">6M</button>
                    <button onclick="window.setGraphPreset('1y'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">1Y</button>
                    <button onclick="window.setGraphPreset('2y'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">2Y</button>
                    <button onclick="window.setGraphPreset('3y'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">3Y</button>
                    <button onclick="window.setGraphPreset('5y'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">5Y</button>
                    <button onclick="window.setGraphPreset('6y'); window.toggleGraphCalendarPopover();" class="p-1 rounded bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/20 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-white/5 cursor-pointer">6Y</button>
                  </div>
                </div>

                <!-- Specific Date Period Inputs -->
                <div class="space-y-2 pt-2 border-t border-slate-200 dark:border-white/5">
                  <span class="text-[10px] font-bold uppercase text-slate-400 font-mono block">Specific Date Period</span>
                  <div class="grid grid-cols-2 gap-2">
                    <div>
                      <label class="text-[9px] text-slate-400 block mb-0.5">Start Date</label>
                      <input type="date" id="graph-custom-start" class="w-full text-xs p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500" value="2025-10-31">
                    </div>
                    <div>
                      <label class="text-[9px] text-slate-400 block mb-0.5">End Date</label>
                      <input type="date" id="graph-custom-end" class="w-full text-xs p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500" value="2026-10-31">
                    </div>
                  </div>
                  <button onclick="window.applyCustomGraphRange()" class="w-full py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 shadow-xs">
                    <span class="material-symbols-outlined text-sm notranslate" translate="no">check</span>
                    <span>Apply Date Period</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Graph Sorter Dropdown (Small Scrollable Window) -->
            <select id="graph-sort-select" onchange="window.handleGraphSortChange(this.value)" class="py-1 px-2 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 text-[11px] font-mono font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer">
              <option value="date">Sort: Date (Asc)</option>
              <option value="volume">Sort: Peak Volume</option>
              <option value="sla">Sort: Best Doorstep SLA</option>
            </select>

          </div>
        </div>

        <!-- Snug Edge-to-Edge SVG Line/Area Spline -->
        <div class="h-60 sm:h-64 w-full relative pt-1 -mx-0.5">
          <svg id="velocity-svg" viewBox="0 0 600 180" class="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#10b981" stop-opacity="0.32"/>
                <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
              </linearGradient>
              <linearGradient id="cyanGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.22"/>
                <stop offset="100%" stop-color="#06b6d4" stop-opacity="0.0"/>
              </linearGradient>
            </defs>

            <!-- Subtle Grid Lines -->
            <line x1="0" y1="35" x2="600" y2="35" stroke="rgba(148, 163, 184, 0.08)" stroke-dasharray="3,3"/>
            <line x1="0" y1="80" x2="600" y2="80" stroke="rgba(148, 163, 184, 0.08)" stroke-dasharray="3,3"/>
            <line x1="0" y1="125" x2="600" y2="125" stroke="rgba(148, 163, 184, 0.08)" stroke-dasharray="3,3"/>
            <line x1="0" y1="170" x2="600" y2="170" stroke="rgba(148, 163, 184, 0.12)"/>

            <!-- Smooth Area Shading -->
            <path id="svg-orders-area" d="" fill="url(#emeraldGrad)"/>
            <path id="svg-dispatched-area" d="" fill="url(#cyanGrad)"/>

            <!-- Smooth Cubic Bezier Splines -->
            <path id="svg-orders-line" d="" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path id="svg-dispatched-line" d="" fill="none" stroke="#06b6d4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path id="svg-delivered-line" d="" fill="none" stroke="#6366f1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>

        <!-- Adaptive Non-Merging Date Labels on X-Axis -->
        <div id="graph-x-axis" class="relative w-full h-5 overflow-visible font-mono text-[10px] text-slate-500 dark:text-slate-400 mt-1">
          <!-- Populated dynamically with mathematically centered non-colliding ticks -->
        </div>
      </div>
      
      `;

// Replace Card 1 HTML
b = b.slice(0, card1Start) + newCard1Html + b.slice(card1End);

// Also adjust Card 2 container padding to match
b = b.replace(
  '<!-- Card 2: Multi-Courier Speed & SLA Benchmark -->\n      <div class="lg:col-span-5 p-5 rounded-3xl',
  '<!-- Card 2: Multi-Courier Speed & SLA Benchmark -->\n      <div class="lg:col-span-5 p-3.5 sm:p-4 rounded-2xl'
);

// 2. Locate Graph JS
const jsStart = b.indexOf('let currentGraphPreset');
const jsEnd = b.indexOf('// Bulk Manifest & AWB triggers', jsStart);

if (jsStart === -1 || jsEnd === -1) {
  console.error('Could not locate Graph JS in build_seller_orders_refined.cjs');
  process.exit(1);
}

const newGraphJs = `let currentGraphPreset = '7d';
  let currentGraphSort = 'date';
  let currentCustomStart = '';
  let currentCustomEnd = '';

  window.setGraphPreset = async function(preset) {
    currentGraphPreset = preset;
    currentCustomStart = '';
    currentCustomEnd = '';
    await fetchGraphVelocity();
  };

  window.applyCustomGraphRange = async function() {
    const sInput = document.getElementById('graph-custom-start');
    const eInput = document.getElementById('graph-custom-end');
    if (!sInput || !eInput || !sInput.value || !eInput.value) {
      window.sellerShowToast('Please select both start and end dates', false);
      return;
    }
    currentGraphPreset = 'custom';
    currentCustomStart = sInput.value;
    currentCustomEnd = eInput.value;
    window.toggleGraphCalendarPopover();
    await fetchGraphVelocity();
  };

  window.handleGraphSortChange = async function(sortBy) {
    currentGraphSort = sortBy;
    await fetchGraphVelocity();
  };

  async function fetchGraphVelocity() {
    try {
      let url = '/api/seller/' + currentStoreId + '/orders/analytics?sortBy=' + currentGraphSort;
      if (currentGraphPreset === 'custom' && currentCustomStart && currentCustomEnd) {
        url += '&startDate=' + currentCustomStart + '&endDate=' + currentCustomEnd;
      } else {
        url += '&preset=' + currentGraphPreset;
      }
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.velocitySeries)) {
        // Update range badge and popover button label
        const badge = document.getElementById('graph-range-badge');
        const calLabel = document.getElementById('graph-calendar-label');
        if (badge) badge.textContent = data.rangeLabel || currentGraphPreset.toUpperCase();
        if (calLabel) calLabel.textContent = (data.rangeLabel ? data.rangeLabel.split('(')[0].trim() : currentGraphPreset.toUpperCase()) + ' ▾';

        // Update active class on preset buttons strip
        document.querySelectorAll('.graph-preset-btn').forEach(btn => {
          if (btn.getAttribute('data-preset') === currentGraphPreset) {
            btn.className = 'graph-preset-btn active px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-emerald-500 text-slate-950 shadow-xs transition-all cursor-pointer';
          } else {
            btn.className = 'graph-preset-btn px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer';
          }
        });

        renderGraphSeries(data.velocitySeries);
      }
    } catch(e) {
      console.warn('Graph velocity fetch error:', e);
    }
  }

  // Catmull-Rom to Cubic Bezier Spline Interpolator
  function getSmoothCubicSpline(points, tension = 0.2) {
    if (!points || points.length === 0) return '';
    if (points.length === 1) return 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
    if (points.length === 2) {
      return 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1) + ' L ' + points[1].x.toFixed(1) + ' ' + points[1].y.toFixed(1);
    }
    let path = 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i === 0 ? 0 : i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;

      const cp1x = p1.x + (p2.x - p0.x) * tension;
      const cp1y = p1.y + (p2.y - p0.y) * tension;
      const cp2x = p2.x - (p3.x - p1.x) * tension;
      const cp2y = p2.y - (p3.y - p1.y) * tension;

      path += ' C ' + cp1x.toFixed(1) + ' ' + cp1y.toFixed(1) + ', ' + cp2x.toFixed(1) + ' ' + cp2y.toFixed(1) + ', ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
    }
    return path;
  }

  function renderGraphSeries(series) {
    if (!series || series.length === 0) return;

    // 1. Adaptive Non-Merging X-Axis Labels (Sampled to 6-8 evenly spaced ticks)
    const xAxis = document.getElementById('graph-x-axis');
    if (xAxis) {
      const count = series.length;
      let indicesToShow = [];

      if (count <= 8) {
        indicesToShow = series.map((_, i) => i);
      } else {
        const targetCount = 7;
        const step = (count - 1) / (targetCount - 1);
        const set = new Set();
        for (let i = 0; i < targetCount; i++) {
          set.add(Math.min(count - 1, Math.round(i * step)));
        }
        set.add(0);
        set.add(count - 1);
        indicesToShow = Array.from(set).sort((a, b) => a - b);
      }

      xAxis.innerHTML = indicesToShow.map((idx) => {
        const s = series[idx];
        const xPercent = ((idx / (count - 1)) * 100).toFixed(2);
        const isLast = idx === count - 1;
        const isFirst = idx === 0;

        let transform = 'translateX(-50%)';
        if (isFirst) transform = 'translateX(0)';
        else if (isLast) transform = 'translateX(-100%)';

        const highlightClass = isLast ? 'text-emerald-500 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium';

        return '<span style="position: absolute; left: ' + xPercent + '%; transform: ' + transform + '; white-space: nowrap;" class="' + highlightClass + '">' + s.label + '</span>';
      }).join('');
    }

    // 2. Smooth Cubic Bezier Curves Calculation (SVG viewBox: 0 0 600 180)
    const svgWidth = 600;
    const svgHeight = 180;
    const topPad = 25;
    const bottomPad = 25;
    const availHeight = svgHeight - topPad - bottomPad; // 130px

    const maxVal = Math.max(...series.map(s => Math.max(s.orders, s.dispatched, s.delivered)), 20);
    const stepX = svgWidth / Math.max(series.length - 1, 1);

    const ordersPoints = series.map((s, i) => ({
      x: i * stepX,
      y: topPad + availHeight * (1 - (s.orders / maxVal))
    }));

    const dispatchedPoints = series.map((s, i) => ({
      x: i * stepX,
      y: topPad + availHeight * (1 - (s.dispatched / maxVal))
    }));

    const deliveredPoints = series.map((s, i) => ({
      x: i * stepX,
      y: topPad + availHeight * (1 - (s.delivered / maxVal))
    }));

    // Generate smooth bezier splines
    const ordersLine = getSmoothCubicSpline(ordersPoints, 0.2);
    const ordersArea = ordersLine + ' L 600 170 L 0 170 Z';

    const dispatchedLine = getSmoothCubicSpline(dispatchedPoints, 0.2);
    const dispatchedArea = dispatchedLine + ' L 600 170 L 0 170 Z';

    const deliveredLine = getSmoothCubicSpline(deliveredPoints, 0.2);

    document.getElementById('svg-orders-line')?.setAttribute('d', ordersLine);
    document.getElementById('svg-orders-area')?.setAttribute('d', ordersArea);
    document.getElementById('svg-dispatched-line')?.setAttribute('d', dispatchedLine);
    document.getElementById('svg-dispatched-area')?.setAttribute('d', dispatchedArea);
    document.getElementById('svg-delivered-line')?.setAttribute('d', deliveredLine);
  }

  `;

b = b.slice(0, jsStart) + newGraphJs + b.slice(jsEnd);

fs.writeFileSync('scripts/build_seller_orders_refined.cjs', b, 'utf8');
console.log('Successfully updated scripts/build_seller_orders_refined.cjs');

