const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'stitch-designs', 'seller_dashboard.html');
let html = fs.readFileSync(filePath, 'utf8');

// 1. Omnibar search placeholder cleanup (no duplicate [⌘K])
html = html.replace(
  'placeholder="Search orders (#SH-8841), products, couriers, or AWB... [⌘K]"',
  'placeholder="Search orders (#SH-8841), products, couriers, or AWB..."'
);

// 2. Wrap Today Sales in dynamic currency container
html = html.replace(
  '<div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight">₹84,250</div>',
  '<div id="kpi-today-sales-val" class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight"><span class="currency-symbol">₹</span>84,250</div>'
);

// 3. Wrap Savings in dynamic currency container
html = html.replace(
  '₹18,400 saved today',
  '<span id="kpi-savings-val"><span class="currency-symbol">₹</span>18,400 saved today</span>'
);

// 4. Update applyRegion in client script to convert all currency fields
const oldApplyRegion = `  // Calculate & update product sales GMV card
  const gmvEl = document.getElementById('op-product-sales-gmv');
  if (gmvEl) {
    const inrValue = 101322;
    const converted = Math.round(inrValue * rate);
    gmvEl.innerHTML = \`<span class="currency-symbol">\${symbol}</span>\${converted.toLocaleString()}\`;
  }`;

const newApplyRegion = `  // Calculate & update product sales GMV card
  const gmvEl = document.getElementById('op-product-sales-gmv');
  if (gmvEl) {
    const inrValue = 101322;
    const converted = Math.round(inrValue * rate);
    gmvEl.innerHTML = \`<span class="currency-symbol">\${symbol}</span>\${converted.toLocaleString()}\`;
  }

  // Calculate & update Today Sales GMV
  const salesEl = document.getElementById('kpi-today-sales-val');
  if (salesEl) {
    const converted = Math.round(84250 * rate);
    salesEl.innerHTML = \`<span class="currency-symbol">\${symbol}</span>\${converted.toLocaleString()}\`;
  }

  // Calculate & update Savings
  const savingsEl = document.getElementById('kpi-savings-val');
  if (savingsEl) {
    const converted = Math.round(18400 * rate);
    savingsEl.innerHTML = \`<span class="currency-symbol">\${symbol}</span>\${converted.toLocaleString()} saved today\`;
  }`;

if (html.includes(oldApplyRegion)) {
  html = html.replace(oldApplyRegion, newApplyRegion);
  console.log('Replaced applyRegion currency update logic successfully');
} else {
  console.log('oldApplyRegion not found verbatim');
}

fs.writeFileSync(filePath, html, 'utf8');
console.log('Polished seller_dashboard.html successfully.');

