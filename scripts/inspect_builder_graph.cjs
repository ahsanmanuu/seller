const fs = require('fs');

const b = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');

const s = b.indexOf('id="velocity-svg"');
console.log('velocity-svg in build_seller_orders_refined.cjs:', s);
if (s !== -1) {
  console.log('--- 1000 before to 1000 after ---');
  console.log(b.slice(s - 1000, s + 1000));
}

