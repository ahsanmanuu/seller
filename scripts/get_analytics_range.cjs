const fs = require('fs');

const r = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');

const s = r.indexOf('sellerRouter.get("/:storeId/orders/analytics"');
const e = r.indexOf('sellerRouter.get("/:storeId/gst-export"', s);

console.log('Analytics route line count:', r.slice(s, e).split('\n').length);
console.log('Start index:', s, 'End index:', e);

