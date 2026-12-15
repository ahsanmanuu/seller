const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

// Check main container and aside
const asideMatch = s.match(/<aside[^>]*class="([^"]*)"/);
console.log('Aside classes:', asideMatch ? asideMatch[1] : 'none');

const bodyMatch = s.match(/<body[^>]*class="([^"]*)"/);
console.log('Body classes:', bodyMatch ? bodyMatch[1] : 'none');

const htmlMatch = s.match(/<html[^>]*class="([^"]*)"/);
console.log('HTML classes:', htmlMatch ? htmlMatch[1] : 'none');

// Check if any element has inline background color or dark styles
const darkBgMatches = (s.match(/style="[^"]*background[^"]*"/gi) || []).slice(0, 10);
console.log('Inline style backgrounds:', darkBgMatches);

