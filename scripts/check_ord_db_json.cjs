const fs = require('fs');
const c = fs.readFileSync('data/db.json', 'utf8');
console.log('ODR-2024-8859 in db.json:', c.includes('ODR-2024-8859'));

