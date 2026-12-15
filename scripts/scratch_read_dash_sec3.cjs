const fs = require('fs');
const c = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const lines = c.split('\n');
console.log(lines.slice(975, 1020).join('\n'));

