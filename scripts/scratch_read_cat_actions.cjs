const fs = require('fs');
const c = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');
const idx = c.indexOf('<!-- Quick Actions -->');
if (idx === -1) {
  const idx2 = c.indexOf('<td class="py-3 px-3 text-right">');
  console.log(c.substring(idx2, idx2 + 800));
} else {
  console.log(c.substring(idx, idx + 800));
}

