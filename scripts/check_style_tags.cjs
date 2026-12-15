const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');
const st = (s.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || [])[0] || '';
console.log(st.slice(2500, 4500));
