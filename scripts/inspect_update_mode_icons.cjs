const fs = require('fs');

const pt = fs.readFileSync('stitch-designs/platform_theme.js', 'utf8');

const s = pt.indexOf('function updateModeIcons');
console.log('updateModeIcons snippet:');
console.log(pt.slice(s - 50, s + 500));

