const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');
const idx = c.indexOf('id="catalog-sort-select"');
console.log(c.substring(idx - 100, idx + 300));

