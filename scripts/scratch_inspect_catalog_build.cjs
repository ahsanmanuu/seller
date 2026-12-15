const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');
const lines = c.split('\n');
console.log('Lines in build_seller_catalog.cjs:', lines.length);
lines.forEach((l, i) => {
  if (l.includes('tab-count-') || l.includes('Low Stock') || l.includes('Quick Actions')) {
    console.log(i + 1, l.trim());
  }
});

