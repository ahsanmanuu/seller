const fs = require('fs');

const pt = fs.readFileSync('stitch-designs/platform_theme.js', 'utf8');

const s = pt.indexOf('toggleDarkMode');
console.log('toggleDarkMode in platform_theme.js:', s);
if (s !== -1) {
  console.log(pt.slice(s - 50, s + 600));
}

