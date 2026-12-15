const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');
const idx = s.indexOf('orders-table-view');
console.log(s.slice(idx, idx + 1200));

