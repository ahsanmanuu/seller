const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const s = d.indexOf('openTypographyStudioModal');
if (s !== -1) {
  console.log('Snippet around openTypographyStudioModal:');
  console.log(d.slice(s - 50, s + 600));
}

