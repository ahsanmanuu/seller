const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const idx = o.indexOf('Customer: A to Z');
const s = o.lastIndexOf('<select', idx);
const e = o.indexOf('</select>', idx);

console.log('Select element:');
console.log(o.slice(s, e + 9));

