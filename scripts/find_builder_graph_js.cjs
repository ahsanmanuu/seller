const fs = require('fs');

const b = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');

const s = b.indexOf('let currentGraphPreset');
const e = b.indexOf('// Bulk Manifest & AWB triggers', s);

console.log('Graph JS length:', e - s);
console.log('Start index:', s, 'End index:', e);
console.log(b.slice(s, s + 300));

