const fs = require('fs');

const b = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');

const s = b.indexOf('Card 2: Multi-Courier Speed & SLA Benchmark');
console.log('Card 2 at:', s);
if (s !== -1) {
  console.log(b.slice(s - 100, s + 1200));
}

