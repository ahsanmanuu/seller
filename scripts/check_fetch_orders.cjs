const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');
const idx = s.indexOf('window.fetchOrdersSilently =');
console.log(s.slice(idx, idx + 600));

