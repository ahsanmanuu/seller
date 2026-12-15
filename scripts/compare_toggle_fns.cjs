const fs = require('fs');

const mc = fs.readFileSync('stitch-designs/master_common.js', 'utf8');
const pt = fs.readFileSync('stitch-designs/platform_theme.js', 'utf8');

console.log('--- toggleDarkMode in master_common.js ---');
const s1 = mc.indexOf('toggleDarkMode');
if (s1 !== -1) console.log(mc.slice(s1 - 50, s1 + 450));

console.log('--- toggleDarkMode in platform_theme.js ---');
const s2 = pt.indexOf('toggleDarkMode');
if (s2 !== -1) console.log(pt.slice(s2 - 50, s2 + 450));

