const fs = require('fs');
const http = require('http');

http.get('http://127.0.0.1:3000/seller/orders', res => {
  let d = ''; res.on('data', c => d += c);
  res.on('end', () => {
    console.log('Status:', res.statusCode);
    console.log('table-sort-trigger-btn found:', d.includes('table-sort-trigger-btn'));
    if (!d.includes('table-sort-trigger-btn')) {
      console.log('Title in HTML:', d.match(/<title>([^<]+)<\/title>/));
      console.log('First 500 chars:', d.substring(0, 500));
    }
  });
});

