const fs = require('fs');
let f = fs.readFileSync(process.argv[2], 'utf8');
const lines = f.split('\n');
let found = false;
lines.forEach((l, i) => {
  if (l.includes("/api/")) {
    console.log((i+1) + ': ' + l.trim());
    found = true;
  }
});
if (!found) console.log('No /api/ paths found');
