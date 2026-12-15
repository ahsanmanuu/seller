const fs = require('fs');
const c = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const lines = c.split('\n');
lines.forEach((l, i) => {
  if (l.includes('selectFontFamily') || l.includes('changeGlobalFont')) {
    console.log(i + 1, l.trim());
  }
});

