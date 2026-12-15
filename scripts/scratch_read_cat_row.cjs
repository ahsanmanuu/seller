const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');
const idx = c.indexOf('tbody.innerHTML = products.map(p => {');
console.log(c.substring(idx, idx + 1400));

