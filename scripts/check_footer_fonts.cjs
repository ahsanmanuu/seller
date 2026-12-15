const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const fIdx = s.indexOf('Appearance & Typography Engine');
console.log(s.slice(fIdx, fIdx + 1200));

