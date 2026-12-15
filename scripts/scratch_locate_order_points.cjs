const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');

console.log('5 summary metric cards grid at:', c.indexOf('5 Summary Metric Cards'));
console.log('Operational tab pills at:', c.indexOf('order-tab-btn'));
console.log('End of body before </body> at:', c.lastIndexOf('</body>'));
console.log('table-sort-select at:', c.indexOf('id="table-sort-select"'));

