const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const s = o.indexOf('id="velocity-svg"');
console.log('--- 1500 chars before velocity-svg ---');
console.log(o.slice(s - 1500, s));
console.log('--- 1200 chars after velocity-svg ---');
console.log(o.slice(s, s + 1200));

