const fs = require('fs');
const html = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const idx = html.indexOf('merchant-profile-modal');
const line = html.slice(0, idx).split('\n').length;
console.log('merchant-profile-modal is at line:', line);

