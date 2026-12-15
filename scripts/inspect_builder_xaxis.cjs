const fs = require('fs');

const b = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');

const s = b.indexOf('id="velocity-svg"');
console.log(b.slice(s + 800, s + 1800));

