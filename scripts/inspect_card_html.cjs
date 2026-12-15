const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const s = o.indexOf('id="velocity-svg"');
if (s !== -1) {
  const cardStart = o.lastIndexOf('<div class="rounded-3xl', s);
  const cardEnd = o.indexOf('</section>', s);
  console.log('Graph Card HTML (full):');
  console.log(o.slice(cardStart, s + 1000));
}

