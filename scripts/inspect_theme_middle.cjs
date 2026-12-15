const fs = require('fs');

const theme = fs.readFileSync('stitch-designs/theme_studio.html', 'utf8');
const headerEnd = theme.indexOf('</header>');
const mainStart = theme.indexOf('<main');
console.log('Between header and main in theme_studio.html:');
console.log(theme.slice(headerEnd + 9, mainStart));

