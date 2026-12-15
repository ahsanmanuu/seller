const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');
const idx = c.indexOf('id="tab-count-all"');
console.log(c.substring(idx - 300, idx + 1200));

