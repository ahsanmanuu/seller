const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const s = o.indexOf('function renderGraphSeries');
console.log('=== renderGraphSeries (1500 chars) ===');
console.log(o.slice(s, s + 2000));

const gIndex = o.indexOf('Order Velocity & Omnichannel Dispatch Trends');
const cardOpen = o.lastIndexOf('<div', gIndex);
console.log('=== Graph Card Container ===');
console.log(o.slice(cardOpen, cardOpen + 2500));

