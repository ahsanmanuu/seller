const fs = require('fs');

const html = fs.readFileSync('stitch-designs/registered_stores.html', 'utf8');
const lines = html.split('\n');
lines.slice(235, 275).forEach((l, i) => console.log((236 + i) + ': ' + l));

