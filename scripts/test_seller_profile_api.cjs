const http = require('http');

function getProfile() {
  http.get('http://127.0.0.1:3000/api/seller/store_artisan_01/profile', (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      console.log('Status:', res.statusCode);
      const json = JSON.parse(data);
      console.log('Profile response:', JSON.stringify(json, null, 2));
    });
  }).on('error', err => {
    console.error('Error fetching profile:', err.message);
  });
}

getProfile();

