const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const s = o.indexOf('id="velocity-svg"');
console.log('--- 3500 to 1500 chars before velocity-svg ---');
console.log(o.slice(s - 3500, s - 1500));

