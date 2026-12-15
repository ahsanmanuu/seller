const fs = require('fs');
const c = fs.readFileSync('src/db/schema.ts', 'utf8');
const lines = c.split('\n');
console.log('--- Lines 360 to 380 ---');
console.log(lines.slice(359, 380).join('\n'));
console.log('--- Lines 460 to 505 ---');
console.log(lines.slice(459, 505).join('\n'));

