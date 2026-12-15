const fs = require('fs');
const c = fs.readFileSync('src/db/productSeedData.ts', 'utf8');
const lines = c.split('\n');
console.log(lines.slice(0, 50).join('\n'));

