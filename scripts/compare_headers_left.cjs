const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

function getHeader(html) {
  const start = html.indexOf('<header');
  const end = html.indexOf('</header>', start);
  return html.slice(start, end + 9);
}

const hD = getHeader(d);
const hO = getHeader(o);

console.log('--- Dashboard Left Section (first 1000 chars) ---');
console.log(hD.slice(0, 1000));
console.log('--- Orders Left Section (first 1000 chars) ---');
console.log(hO.slice(0, 1000));

