const fs = require('fs');

const r = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');

const s = r.indexOf('/orders/analytics');
if (s !== -1) {
  console.log('Analytics route definition (first 2500 chars):');
  console.log(r.slice(s, s + 2500));
}

