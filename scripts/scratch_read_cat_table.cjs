const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');
const idx = c.indexOf('function renderCatalogTable');
console.log(c.substring(idx, idx + 1000));

