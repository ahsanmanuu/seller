const fs = require('fs');
const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const bodyMatch = d.match(/<body[^>]*>/);
console.log('Dashboard body tag:', bodyMatch ? bodyMatch[0] : 'None');

const asideMatch = d.match(/<aside[^>]*>/);
console.log('Dashboard aside tag:', asideMatch ? asideMatch[0] : 'None');

const mainMatch = d.match(/<main[^>]*>/);
console.log('Dashboard main tag:', mainMatch ? mainMatch[0] : 'None');

// Check the wrapping div between aside and main
const asideEnd = d.indexOf('</aside>');
console.log('After aside:', d.slice(asideEnd, asideEnd + 400));

