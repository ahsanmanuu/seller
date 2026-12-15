const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const matches = o.match(/toggleDarkMode[\s\S]{1,400}/gi) || [];
console.log('toggleDarkMode matches in orders:');
console.log(matches);

