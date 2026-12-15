const fs = require('fs');
const s = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');
const idx = s.indexOf('orders/regions');
const end = s.indexOf('res.json({', idx);
const routeEnd = s.indexOf('});', end);
console.log(s.slice(routeEnd - 50, routeEnd + 150));

