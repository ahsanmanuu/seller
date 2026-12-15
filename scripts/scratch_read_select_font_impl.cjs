const fs = require('fs');
const c = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const lines = c.split('\n');
console.log(lines.slice(3215, 3280).join('\n'));

