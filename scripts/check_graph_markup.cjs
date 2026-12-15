const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');
const idx = s.indexOf('Order Velocity');
console.log(s.slice(idx - 100, idx + 1200));

