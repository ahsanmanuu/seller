const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

// Find font buttons in footer or header
const footerStart = d.indexOf('<footer');
const footerEnd = d.indexOf('</footer>', footerStart);
const footer = d.slice(footerStart, footerEnd + 9);

const fontClicks = footer.match(/onclick="[^"]*"/g);
console.log('Footer onclicks:');
console.log(fontClicks);

