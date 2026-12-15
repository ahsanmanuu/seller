const fs = require('fs');
const c = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const lines = c.split('\n');
console.log(lines.slice(300, 450).join('\n'));

