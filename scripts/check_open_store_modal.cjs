const fs = require('fs');

const js = fs.readFileSync('stitch-designs/platform_theme.js', 'utf8');
const lines = js.split('\n');
lines.slice(2094, 2130).forEach((l, i) => console.log((2095 + i) + ': ' + l));

