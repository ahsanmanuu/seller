const fs = require('fs');
const content = fs.readFileSync('d:/sellerhub/scripts/build_seller_orders_refined.cjs', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('\\r\\n') || l.includes('\\n')) {
    console.log((i+1) + ': ' + l.trim());
  }
});

