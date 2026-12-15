const fs = require('fs');
const c = fs.readFileSync('src/db/database.ts', 'utf8');
const re = /"orderStatus":\s*"([^"]+)"/g;
let m;
const counts = {};
while ((m = re.exec(c)) !== null) {
  counts[m[1]] = (counts[m[1]] || 0) + 1;
}
console.log('Order status counts:', counts);

