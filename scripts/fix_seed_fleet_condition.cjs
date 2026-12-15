const fs = require('fs');
let code = fs.readFileSync('src/db/database.ts', 'utf8');

code = code.replace(
  'const existing = this.orders.filter(o => o.storeId === defaultStoreId);\n    if (existing.length >= 18) return false;',
  'const existing = this.orders.filter(o => o.storeId === defaultStoreId);\n    if (existing.length >= 20 && existing.some(o => o.orderStatus === "CANCELLED")) return false;'
);

fs.writeFileSync('src/db/database.ts', code, 'utf8');
console.log('Fixed existing.length check in seedOrdersFleet!');

