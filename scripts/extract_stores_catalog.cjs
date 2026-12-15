const fs = require('fs');

const html = fs.readFileSync('stitch-designs/registered_stores.html', 'utf8');
const lines = html.split('\n');
const start = lines.findIndex(l => l.includes('const STORES_CATALOG = ['));
const end = lines.findIndex(l => l.includes('let DYNAMIC_CATEGORIES = ['));
console.log('STORES_CATALOG lines:', start, 'to', end);

const storesJsonCode = lines.slice(start, end).join('\n');
fs.writeFileSync('scripts/extracted_stores_catalog.js', storesJsonCode + '\nmodule.exports = STORES_CATALOG;');
console.log('Saved extracted_stores_catalog.js');

