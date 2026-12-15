const fs = require('fs');

const content = fs.readFileSync('stitch-designs/landing_page.html', 'utf8');

const regex = /onclick=["']([^"']+)["']/g;
let m;
const list = [];
while ((m = regex.exec(content)) !== null) {
  list.push(m[1]);
}
console.log('Total onclicks:', list.length);
const checkoutRelated = list.filter(x => x.toLowerCase().includes('cart') || x.toLowerCase().includes('checkout'));
console.log('Checkout/Cart onclicks:', [...new Set(checkoutRelated)]);

// Also check all elements with id containing checkout or cart
const idRegex = /id=["']([^"']*(?:checkout|cart)[^"']*)["']/gi;
const ids = [];
while ((m = idRegex.exec(content)) !== null) {
  ids.push(m[1]);
}
console.log('IDs containing checkout or cart:', [...new Set(ids)]);

