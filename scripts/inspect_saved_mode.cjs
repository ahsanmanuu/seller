const fs = require('fs');

const pt = fs.readFileSync('stitch-designs/platform_theme.js', 'utf8');

const s = pt.indexOf('const savedMode');
console.log('Snippet around savedMode:');
console.log(pt.slice(s - 100, s + 300));

