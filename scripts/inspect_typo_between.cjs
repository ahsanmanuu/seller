const fs = require('fs');

const typo = fs.readFileSync('stitch-designs/seller_typography.html', 'utf8');
const asideEnd = typo.indexOf('</aside>');
const mainStart = typo.indexOf('<main');

console.log('Between asideEnd and mainStart:');
console.log(typo.slice(asideEnd + 8, mainStart));

