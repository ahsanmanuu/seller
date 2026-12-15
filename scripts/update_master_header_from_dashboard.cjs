const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const headerStart = d.indexOf('<header');
const headerEnd = d.indexOf('</header>', headerStart);
const dashboardHeader = d.slice(headerStart, headerEnd + 9);

fs.writeFileSync('stitch-designs/master_partials/master_header.html', dashboardHeader, 'utf8');
console.log('Saved exact master_header.html from dashboard (len:', dashboardHeader.length, ')');

