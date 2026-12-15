const fs = require('fs');
const s = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');
const idx = s.indexOf('orders/regions');
const end = s.indexOf('});', idx);
console.log(s.slice(end - 100, end + 300));
