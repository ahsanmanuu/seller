const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');
const idx = s.indexOf('orders-calendar-view');
console.log(s.slice(idx + 1000, idx + 2500));
