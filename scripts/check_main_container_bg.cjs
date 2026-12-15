const fs = require('fs');

const files = [
  'stitch-designs/seller_dashboard.html',
  'stitch-designs/seller_orders.html',
  'stitch-designs/seller_typography.html',
  'stitch-designs/theme_studio.html'
];

files.forEach(f => {
  const c = fs.readFileSync(f, 'utf8');
  const m = c.match(/<div class="ml-64[^\"]*"/);
  console.log(f, m ? m[0] : 'not found');
});

