const fs = require('fs');

const pt = fs.readFileSync('stitch-designs/platform_theme.js', 'utf8');

const s = pt.indexOf('sellerhub_mode');
console.log(pt.slice(s - 200, s + 600));

