const https = require('https');

https.get('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200', res => {
  console.log('Google Fonts status:', res.statusCode);
}).on('error', err => {
  console.log('Google Fonts error:', err.message);
});

