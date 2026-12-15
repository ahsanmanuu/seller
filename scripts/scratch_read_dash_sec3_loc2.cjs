const fs = require('fs');
const c = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const idx = c.indexOf('Post-Purchase Fulfillment');
console.log('Found at:', idx);
if (idx !== -1) {
  console.log(c.substring(idx - 100, idx + 800));
}

