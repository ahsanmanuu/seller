const fs = require('fs');
const lines = fs.readFileSync('src/tests/verify.ts', 'utf8').split('\n');
lines.forEach((l, i) => {
  if (l.includes('18')) console.log(i + 1, l);
});

