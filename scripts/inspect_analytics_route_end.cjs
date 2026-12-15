const fs = require('fs');

const r = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');

const s = r.indexOf('/orders/analytics');
const endS = r.indexOf('sellerRouter.get("/:storeId/orders/regions', s);
console.log('Rest of analytics route:');
console.log(r.slice(s + 2000, endS));

