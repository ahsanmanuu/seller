const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const startHeader = s.indexOf('<header');
const endHeader = s.indexOf('</header>');
console.log('=== SELLER DASHBOARD HEADER ===');
console.log(s.slice(startHeader, endHeader + 9));

const startFooter = s.indexOf('<footer');
const endFooter = s.indexOf('</footer>');
console.log('=== SELLER DASHBOARD FOOTER (FIRST 2000 chars) ===');
console.log(s.slice(startFooter, Math.min(startFooter + 2000, endFooter + 9)));

