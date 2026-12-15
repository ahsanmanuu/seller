const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');
const idx = c.indexOf('SHIPPING COST');
console.log(c.substring(idx - 50, idx + 800));

