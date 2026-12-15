const fs = require('fs');

const html = fs.readFileSync('stitch-designs/registered_stores.html', 'utf8');
const lines = html.split('\n');
const start = lines.findIndex(l => l.includes('const STORES_CATALOG = ['));
let end = -1;
for (let i = start; i < lines.length; i++) {
  if (lines[i].trim() === '];') {
    end = i;
    break;
  }
}
console.log('STORES_CATALOG array is lines', start + 1, 'to', end + 1);
const arrayCode = lines.slice(start, end + 1).join('\n');
fs.writeFileSync('scripts/extracted_stores_catalog.cjs', arrayCode + '\nmodule.exports = STORES_CATALOG;');

const cat = require('./extracted_stores_catalog.cjs');
console.log('Stores count:', cat.length);
cat.forEach((s, idx) => console.log(`${idx + 1}. [${s.id}] ${s.name} (${s.category})`));

