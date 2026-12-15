const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const idx = s.indexOf('toggleDarkMode');
const second = s.indexOf('toggleDarkMode', idx + 20);
console.log('Second occurrence of toggleDarkMode:');
console.log(s.slice(second - 30, second + 300).replace(/\n/g, ' '));
