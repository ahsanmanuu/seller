const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');
const lines = c.split('\n');
console.log(lines.slice(1410, 1460).join('\n'));

