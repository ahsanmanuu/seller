const fs = require('fs');
const c = fs.readFileSync('src/db/database.ts', 'utf8');
const pLines = c.split('\n');
console.log('Database size:', pLines.length);
// Find products seeded in database.ts
const prods = c.match(/"id":\s*"(prod_[^"]+)"/g);
console.log('Product IDs in database.ts:', prods);

