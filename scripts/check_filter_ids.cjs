const fs = require('fs');
const s = fs.readFileSync('scripts/build_advanced_orders_page.cjs', 'utf8');
const matches = s.match(/id="filter-[^"]+"/g) || [];
console.log('Filter IDs:', matches);

