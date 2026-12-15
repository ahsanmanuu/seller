const fs = require('fs');

const html = fs.readFileSync('stitch-designs/registered_stores.html', 'utf8');
const lines = html.split('\n');
console.log('--- Lines 311 to 432 ---');
lines.slice(310, 433).forEach((l, i) => console.log((311 + i) + ': ' + l));

