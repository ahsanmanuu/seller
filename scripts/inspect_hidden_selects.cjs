const fs = require('fs');

['stitch-designs/seller_orders.html', 'stitch-designs/seller_customers.html', 'scripts/build_seller_orders_refined.cjs', 'scripts/build_seller_customers.cjs'].forEach(f => {
  if (!fs.existsSync(f)) return;
  const c = fs.readFileSync(f, 'utf8');
  console.log('=== ' + f + ' ===');
  // Check hidden select
  ['table-sort-select', 'customer-sort-select'].forEach(id => {
    const idx = c.indexOf(id);
    if (idx !== -1) {
      console.log('Found ' + id + ':');
      console.log(c.substring(idx - 50, idx + 200));
    }
  });
});

