const fs = require('fs');
const c = fs.readFileSync('src/db/database.ts', 'utf8');
console.log('ODR-2024-8859 in database.ts:', c.includes('ODR-2024-8859'));
console.log('ODR-2024-8860 in database.ts:', c.includes('ODR-2024-8860'));

