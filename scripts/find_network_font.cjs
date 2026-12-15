const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const s = d.indexOf('network-diagnostics-modal');
if (s !== -1) {
  console.log('Snippet around network-diagnostics-modal in dashboard:');
  console.log(d.slice(Math.max(0, s - 300), Math.min(d.length, s + 300)));
}

// Find occurrences of font scale or font style
const fontFns = d.match(/function\s+[a-zA-Z0-9_]*font[a-zA-Z0-9_]*/gi);
console.log('Font functions:', fontFns);

// Find how network modal is opened
const netMatches = d.match(/onclick="[^"]*network[^"]*"/gi);
console.log('Network onclicks:', netMatches);

