const fs = require('fs');
const c = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const lines = c.split('\n');
console.log('Total lines in seller_dashboard.html:', lines.length);
lines.forEach((l, i) => {
  if (l.includes('grid') || l.includes('Operational') || l.includes('Reliability') || l.includes('Orders') || l.includes('Low Stock') || l.includes('Cancelled')) {
    if (i < 300) console.log(i + 1, l.trim());
  }
});

