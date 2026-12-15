const fs = require('fs');
const c = fs.readFileSync('scripts/capture_customer_and_orders_sort_proof.cjs', 'utf8');
console.log(c.substring(0, 800));

