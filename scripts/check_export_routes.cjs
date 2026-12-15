const fs = require('fs');
const s = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');

const idx = s.indexOf('export');
console.log('Matches for export in sellerRoutes.ts:');
let pos = 0;
while ((pos = s.indexOf('export', pos)) !== -1) {
  console.log(s.slice(pos - 20, pos + 60).replace(/\n/g, ' '));
  pos += 60;
  if (pos > 1000) break;
}

