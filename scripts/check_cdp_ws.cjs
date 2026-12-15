const fs = require('fs');
const c = fs.readFileSync('scripts/capture_customer_and_orders_sort_proof.cjs', 'utf8');
const lines = c.split('\n');
console.log(lines.slice(0, 45).join('\n'));

