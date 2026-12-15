const fs = require('fs');

const content = fs.readFileSync('stitch-designs/exclusive_features.html', 'utf8');
const lines = content.split('\n');
const navIdx = lines.findIndex(l => l.includes('<nav'));
console.log('exclusive_features navIdx:', navIdx);
lines.slice(navIdx, navIdx + 30).forEach((l, i) => console.log((navIdx + i + 1) + ': ' + l));

