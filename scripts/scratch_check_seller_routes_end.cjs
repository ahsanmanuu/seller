const fs = require('fs');
const c = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');
const lines = c.split('\n');
console.log(lines.slice(lines.length - 30).join('\n'));

