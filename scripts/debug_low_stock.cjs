const http = require('http');

http.get('http://127.0.0.1:3000/api/seller/catalog/low-stock', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('Status code:', res.statusCode);
    console.log('Headers:', res.headers);
    console.log('Raw body:', data);
  });
}).on('error', console.error);

