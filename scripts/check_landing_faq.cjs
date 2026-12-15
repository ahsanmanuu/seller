const fs = require('fs');

const html = fs.readFileSync('stitch-designs/landing_page.html', 'utf8');
const lines = html.split('\n');
const faqIdx = lines.findIndex(l => l.includes('id="faq"'));
console.log('FAQ index in landing_page.html:', faqIdx);
lines.slice(faqIdx - 5, faqIdx + 60).forEach((l, i) => console.log((faqIdx - 5 + i + 1) + ': ' + l));

