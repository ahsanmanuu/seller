const fs = require('fs');
const { execFileSync } = require('child_process');

// We have the screenshot registered_stores_card_no_collapse.png
// Let's inspect the exact HTML of the card in registered_stores.html and what the browser renders!
const html = fs.readFileSync('stitch-designs/registered_stores.html', 'utf8');

// Find store_kinetic_02 in STORES_CATALOG
const match = html.match(/id:\s*['"]store_kinetic_02['"][\s\S]*?feedback:\s*\{([\s\S]*?)\}/);
console.log('Kinetic feedback definition:', match ? match[1] : 'not found');

