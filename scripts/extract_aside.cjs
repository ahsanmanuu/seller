const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const asideStart = d.indexOf('<aside');
const asideEnd = d.indexOf('</aside>');
const asideHtml = d.slice(asideStart, asideEnd + 8);

console.log('Sidebar full length:', asideHtml.length);
fs.writeFileSync('scripts/master_aside_sample.html', asideHtml, 'utf8');
console.log('Saved to scripts/master_aside_sample.html');

