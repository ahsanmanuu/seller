const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const s = o.indexOf('id="main-nav"');
const asideEnd = o.indexOf('</aside>');
console.log('After aside in seller_orders.html:');
console.log(o.slice(asideEnd, asideEnd + 400));

