const fs = require('fs');

const html = fs.readFileSync('stitch-designs/registered_stores.html', 'utf8');
const lines = html.split('\n');
console.log('--- Lines 434 to 550 ---');
lines.slice(433, 550).forEach((l, i) => console.log((434 + i) + ': ' + l));

