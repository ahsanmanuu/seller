const fs = require('fs');

let code = fs.readFileSync('scripts/build_seller_customers.cjs', 'utf8');

// Replace customer-sort-select with strict display:none
code = code.replace(
  '<select id="customer-sort-select" onchange="window.handleSortChange(this.value)" class="absolute inset-0 w-full h-full opacity-0 pointer-events-none" aria-hidden="true" tabindex="-1">',
  '<select id="customer-sort-select" onchange="window.handleSortChange(this.value)" class="hidden" style="display: none !important; visibility: hidden !important; width: 0 !important; height: 0 !important; opacity: 0 !important; pointer-events: none !important;" aria-hidden="true" tabindex="-1">'
);

fs.writeFileSync('scripts/build_seller_customers.cjs', code, 'utf8');
console.log('Patched customer-sort-select in build_seller_customers.cjs');

