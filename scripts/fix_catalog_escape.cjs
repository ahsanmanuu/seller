const fs = require('fs');

let code = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');

// Replace unescaped ${isLowStock with \${isLowStock
code = code.replace(
  '${isLowStock ? \'<button onclick="window.quickRestockProduct(\\\'',
  '\\${isLowStock ? \'<button onclick="window.quickRestockProduct(\\\''
);

fs.writeFileSync('scripts/build_seller_catalog.cjs', code, 'utf8');
console.log('Escaped \\${isLowStock in build_seller_catalog.cjs');

