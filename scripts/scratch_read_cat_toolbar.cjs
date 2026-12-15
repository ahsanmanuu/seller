const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');
const idx = c.indexOf('id="catalog-filter-toolbar"');
console.log(c.substring(idx - 150, idx + 300));

