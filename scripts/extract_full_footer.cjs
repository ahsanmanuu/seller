const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const fIdx = s.indexOf('<footer');
const fEnd = s.indexOf('</footer>');
console.log(s.slice(fIdx, fEnd + 9));

