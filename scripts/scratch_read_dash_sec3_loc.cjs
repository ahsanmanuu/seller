const fs = require('fs');
const c = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const idx = c.indexOf('Post-Purchase Fulfillment & Warranty Vault');
console.log(c.substring(idx - 100, idx + 800));

