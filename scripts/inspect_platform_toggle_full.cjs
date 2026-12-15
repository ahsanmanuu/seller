const fs = require('fs');

const pt = fs.readFileSync('stitch-designs/platform_theme.js', 'utf8');

const s = pt.indexOf('window.toggleDarkMode =');
console.log('toggleDarkMode snippet:');
console.log(pt.slice(s - 50, s + 700));

