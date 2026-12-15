const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');
const asideStart = o.indexOf('<aside');
const asideEnd = o.indexOf('</aside>');
const aside = o.slice(asideStart, asideEnd + 8);

const ordersLink = aside.match(/<a href="\/seller\/orders"[^>]*>/);
console.log('Orders link in seller_orders.html:');
console.log(ordersLink ? ordersLink[0] : 'Not found');

const dashLink = aside.match(/<a href="\/seller"[^>]*>/);
console.log('Dashboard link in seller_orders.html:');
console.log(dashLink ? dashLink[0] : 'Not found');

