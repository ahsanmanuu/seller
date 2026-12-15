const http = require('http');

http.get('http://127.0.0.1:3000/seller/orders', res => {
  let d = ''; res.on('data', c => d += c);
  res.on('end', () => {
    console.log('Orders page length:', d.length);
    console.log('Includes table-sort-trigger-btn:', d.includes('table-sort-trigger-btn'));
  });
});

