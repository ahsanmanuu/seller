const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const s = o.indexOf('id="velocity-svg"');
console.log('Position of velocity-svg:', s);
if (s !== -1) {
  console.log(o.slice(Math.max(0, s - 800), Math.min(o.length, s + 800)));
}

