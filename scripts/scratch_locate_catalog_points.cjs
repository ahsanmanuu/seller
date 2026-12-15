const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');

console.log('catalog-sort-select index:', c.indexOf('catalog-sort-select'));
console.log('renderCatalogTable index:', c.indexOf('renderCatalogTable'));
console.log('filter-toolbar index:', c.indexOf('catalog-filter-toolbar'));

