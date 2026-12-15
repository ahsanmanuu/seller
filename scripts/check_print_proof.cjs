const fs = require('fs');
const c = fs.readFileSync('scripts/capture_orders_print_modal_proof.cjs', 'utf8');
console.log(c.substring(0, 1000));

