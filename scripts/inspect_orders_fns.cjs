const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const s = o.lastIndexOf('<script>');
const e = o.lastIndexOf('</script>');

console.log('Script in seller_orders.html length:', e - s);
// Let's check functions defined in window.*
const windowFns = o.slice(s, e).match(/window\.[a-zA-Z0-9_]+\s*=/g);
console.log('Window functions in seller_orders.html:');
console.log(windowFns);

