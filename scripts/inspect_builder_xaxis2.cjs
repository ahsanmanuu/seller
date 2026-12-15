const fs = require('fs');

const b = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');

const s = b.indexOf('id="graph-x-axis"');
console.log('graph-x-axis at:', s);
if (s !== -1) {
  console.log(b.slice(s - 100, s + 500));
}

