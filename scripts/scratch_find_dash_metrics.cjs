const fs = require('fs');
const c = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const lines = c.split('\n');
lines.forEach((l, i) => {
  if (l.includes('GMV') || l.includes('Today') && l.includes('Orders') || l.includes('grid-cols-4') || l.includes('grid-cols-1 md:grid-cols-4') || l.includes('grid-cols-1 md:grid-cols-3')) {
    if (i > 400 && i < 800) console.log(i + 1, l.trim());
  }
});

