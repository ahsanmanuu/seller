const fs = require('fs');
let code = fs.readFileSync('src/db/database.ts', 'utf8');

code = code.replace(
  'if (prod.status === "OUT_OF_STOCK" && prod.stockQuantity > prod.lowStockThreshold) {',
  'if (prod.status === "OUT_OF_STOCK" && (prod.stockQuantity ?? 0) > (prod.lowStockThreshold ?? 5)) {'
);

code = code.replace(
  'if (prod.status === "OUT_OF_STOCK" && prod.stockQuantity > prod.lowStockThreshold) {',
  'if (prod.status === "OUT_OF_STOCK" && (prod.stockQuantity ?? 0) > (prod.lowStockThreshold ?? 5)) {'
);

code = code.replace(
  'return this.products.filter(p => p.storeId === storeId && (p.stockQuantity <= (p.lowStockThreshold || 5) || p.status === "OUT_OF_STOCK"));',
  'return this.products.filter(p => p.storeId === storeId && ((p.stockQuantity ?? 0) <= (p.lowStockThreshold ?? 5) || p.status === "OUT_OF_STOCK"));'
);

fs.writeFileSync('src/db/database.ts', code, 'utf8');
console.log('Updated database.ts nullish coalescing!');

