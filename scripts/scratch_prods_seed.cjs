const fs = require('fs');
const c = fs.readFileSync('src/db/productSeedData.ts', 'utf8');
console.log(c.substring(0, 500));
