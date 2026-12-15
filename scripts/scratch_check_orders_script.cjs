const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');
console.log('Build script length:', c.length);
// Check where html is written
console.log('Output path check:', c.includes('seller_orders.html'));

