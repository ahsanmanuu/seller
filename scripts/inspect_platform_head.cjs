const fs = require('fs');

const pt = fs.readFileSync('stitch-designs/platform_theme.js', 'utf8');

console.log('--- Lines 1 to 60 of platform_theme.js ---');
console.log(pt.slice(0, 1500));

