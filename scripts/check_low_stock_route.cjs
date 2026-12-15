const fs = require('fs');
const c = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');
const idx = c.indexOf('function processGetLowStock');
console.log(c.substring(idx, idx + 600));

