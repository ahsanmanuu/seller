const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');
const lines = c.split('\n');
lines.forEach((l, i) => {
  if (l.includes('text-right') && l.includes('<td')) {
    console.log(i + 1, l);
  }
});

