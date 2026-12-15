const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');
const lines = s.split('\n');
lines.forEach((l, idx) => {
  if (l.includes('#090d16') || l.includes('9, 13, 22') || l.includes('seller-dashboard-body')) {
    console.log(`Line ${idx+1}: ${l}`);
  }
});

