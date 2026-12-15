const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const matches = s.match(/id="[^"]*(typography|font|currency|modal)[^"]*"/gi) || [];
console.log('Matching IDs in seller_dashboard.html:', matches);

