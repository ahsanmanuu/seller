const fs = require('fs');
const c = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const idx = c.indexOf('id="typography-studio-modal"');
console.log('typography-studio-modal in seller_dashboard.html at:', idx);
if (idx !== -1) {
  console.log(c.substring(idx - 100, idx + 2000));
}

