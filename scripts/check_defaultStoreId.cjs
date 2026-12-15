const fs = require('fs');
const c = fs.readFileSync('src/db/database.ts', 'utf8');
const lines = c.split('\n');
console.log(lines.slice(1725, 1740).join('\n'));

