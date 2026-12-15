const fs = require('fs');
const c = fs.readFileSync('src/db/schema.ts', 'utf8');
const lines = c.split('\n');
console.log(lines.slice(lines.length - 80).join('\n'));

