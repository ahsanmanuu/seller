const fs = require('fs');

const theme = fs.readFileSync('stitch-designs/theme_studio.html', 'utf8');
const themeMainStart = theme.indexOf('<main');
console.log('Theme from main onwards (up to 3000 chars):');
console.log(theme.slice(themeMainStart, themeMainStart + 3000));

