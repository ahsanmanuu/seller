const fs = require('fs');
const c = fs.readFileSync('src/server.ts', 'utf8');
const lines = c.split('\n');
lines.forEach((l, i) => {
  if (l.includes('seller') || l.includes('sellerRouter')) console.log(i + 1, l);
});

