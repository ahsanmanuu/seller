const fs = require('fs');
const content = fs.readFileSync('stitch-designs/master_common.js', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('font') || l.includes('Font') || l.includes('typography') || l.includes('Typography')) {
    console.log((i+1) + ': ' + l.trim());
  }
});

