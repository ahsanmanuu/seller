const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');
const lines = c.split('\n');
console.log('Lines in build_seller_orders_refined.cjs:', lines.length);
// Find metrics cards section
lines.forEach((l, i) => {
  if (l.includes('Total Orders') || l.includes('grid-cols-2') || l.includes('tab-count-')) {
    console.log(i + 1, l.trim());
  }
});

