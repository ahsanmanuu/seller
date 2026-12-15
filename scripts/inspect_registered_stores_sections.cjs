const fs = require('fs');

const html = fs.readFileSync('stitch-designs/registered_stores.html', 'utf8');
const lines = html.split('\n');
console.log('Total lines:', lines.length);
lines.forEach((l, i) => {
  if (l.includes('<section') || l.includes('</section') || l.includes('<header') || l.includes('</header') || l.includes('<footer') || l.includes('</footer') || l.includes('id="faq"')) {
    console.log((i+1) + ': ' + l.trim());
  }
});

