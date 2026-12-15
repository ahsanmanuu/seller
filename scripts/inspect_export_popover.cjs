const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const s = o.indexOf('id="export-dropdown-popover"');
if (s !== -1) {
  console.log('Export dropdown popover:');
  console.log(o.slice(s - 50, s + 1000));
}

