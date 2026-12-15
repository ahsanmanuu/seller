const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');
const idx = s.indexOf('window.selectCalendarDate =');
console.log(s.slice(idx + 300, idx + 800));
