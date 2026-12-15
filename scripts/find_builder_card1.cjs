const fs = require('fs');

const b = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');

const s = b.indexOf('<!-- Card 1: 7-Day / 14-Day Velocity Graph');
const e = b.indexOf('<!-- Card 2: Multi-Courier Speed & SLA Benchmark', s);

console.log('Card 1 HTML length:', e - s);
console.log('Start index:', s, 'End index:', e);
console.log(b.slice(s, s + 300));

