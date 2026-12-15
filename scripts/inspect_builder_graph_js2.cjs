const fs = require('fs');

const b = fs.readFileSync('scripts/build_seller_orders_refined.cjs', 'utf8');

const s = b.indexOf('window.setGraphPreset =');
console.log('window.setGraphPreset = at:', s);
if (s !== -1) {
  console.log(b.slice(s - 50, s + 1500));
}

