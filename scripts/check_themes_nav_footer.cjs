const fs = require('fs');

const content = fs.readFileSync('stitch-designs/themes_showcase.html', 'utf8');
const lines = content.split('\n');

const navIdx = lines.findIndex(l => l.includes('<nav'));
console.log('Nav lines:');
lines.slice(navIdx, navIdx + 30).forEach((l, i) => console.log((navIdx + i + 1) + ': ' + l));

const footerIdx = lines.findIndex(l => l.includes('<footer'));
console.log('\nFooter lines:');
lines.slice(footerIdx, footerIdx + 60).forEach((l, i) => console.log((footerIdx + i + 1) + ': ' + l));

