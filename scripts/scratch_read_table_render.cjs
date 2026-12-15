const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');
const lines = c.split('\n');
console.log(lines.slice(2329, 2410).join('\n'));

