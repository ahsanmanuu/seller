const fs = require('fs');
const s = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');
const idx = s.indexOf('orders/analytics');
console.log(s.slice(idx + 800, idx + 1800));
