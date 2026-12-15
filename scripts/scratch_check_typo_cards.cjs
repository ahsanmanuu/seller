const fs = require('fs');
const c = fs.readFileSync('stitch-designs/seller_typography.html', 'utf8');
const lines = c.split('\n');
lines.forEach((l, i) => {
  if (l.includes('font-card-') || l.includes('size-card-') || l.includes('scale-card-')) {
    console.log(i + 1, l.trim());
  }
});

