const fs = require('fs');

const o = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

const cardStart = o.indexOf('id="order-velocity-graph-card"');
if (cardStart !== -1) {
  const openDiv = o.lastIndexOf('<div', cardStart);
  console.log('Graph Card HTML (first 1500 chars):');
  console.log(o.slice(openDiv, openDiv + 2500));
}

// Find graph render JS function
const jsMatch = o.match(/function\s+[a-zA-Z0-9_]*render[a-zA-Z0-9_]*Graph[a-zA-Z0-9_]*[\s\S]*?\{/gi) ||
                o.match(/function\s+[a-zA-Z0-9_]*[vV]elocity[a-zA-Z0-9_]*[\s\S]*?\{/gi) ||
                o.match(/velocity-svg[\s\S]{1,500}/gi);
console.log('JS matches:');
console.log(jsMatch);

