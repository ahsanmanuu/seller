const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');
const lines = c.split('\n');
lines.forEach((l, i) => {
  if (l.includes('function renderOrderRow') || l.includes('renderOrdersTable') || l.includes('openOrderDrawer')) {
    console.log(i + 1, l.trim());
  }
});

