const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');
const t = fs.readFileSync('stitch-designs/seller_typography.html', 'utf8');
const s = fs.readFileSync('stitch-designs/theme_studio.html', 'utf8');

function getHeader(html) {
  const start = html.indexOf('<header');
  const end = html.indexOf('</header>', start);
  return start !== -1 && end !== -1 ? html.slice(start, end + 9) : '';
}

const hD = getHeader(d);
const hO = getHeader(o);
const hT = getHeader(t);
const hS = getHeader(s);

console.log('Header lengths:');
console.log('  seller_dashboard.html :', hD.length);
console.log('  seller_orders.html    :', hO.length);
console.log('  seller_typography.html:', hT.length);
console.log('  theme_studio.html     :', hS.length);

console.log('hD === hO:', hD === hO);
console.log('hD === hT:', hD === hT);
console.log('hD === hS:', hD === hS);

if (hD !== hO) {
  console.log('Difference between Dashboard and Orders headers:');
  for (let i = 0; i < Math.max(hD.length, hO.length); i++) {
    if (hD[i] !== hO[i]) {
      console.log('Diff at index', i);
      console.log('Dashboard:', JSON.stringify(hD.slice(i, i + 80)));
      console.log('Orders   :', JSON.stringify(hO.slice(i, i + 80)));
      break;
    }
  }
}

