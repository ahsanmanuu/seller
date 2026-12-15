const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync('stitch-designs/seller_catalog.html', 'utf8');
const scriptMatches = [...html.matchAll(/<script[\s\S]*?>([\s\S]*?)<\/script>/gi)];
const script7 = scriptMatches[6][1];
try {
  new vm.Script(script7, { filename: 'script7.js' });
} catch (e) {
  console.log(e.stack);
}

