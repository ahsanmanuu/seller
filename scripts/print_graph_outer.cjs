const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const s = o.indexOf('id="velocity-svg"');
console.log('--- 5500 to 3500 chars before velocity-svg ---');
console.log(o.slice(s - 5500, s - 3500));

