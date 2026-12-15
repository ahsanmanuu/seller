const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const start = s.indexOf('<header');
const end = s.indexOf('</header>');
console.log(s.slice(start, end + 9));

