const fs = require('fs');

['stitch-designs/seller_orders.html', 'stitch-designs/seller_dashboard.html'].forEach(f => {
  if (!fs.existsSync(f)) return;
  const c = fs.readFileSync(f, 'utf8');
  console.log('=== File:', f, '===');
  const ids = c.match(/id="[^"]*(chart|graph|velocity)[^"]*"/gi);
  console.log('Matching IDs:', ids);
});

