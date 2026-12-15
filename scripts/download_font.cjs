const https = require('https');
const fs = require('fs');
const path = require('path');

const fontsDir = path.join('stitch-designs', 'fonts');
if (!fs.existsSync(fontsDir)) fs.mkdirSync(fontsDir, { recursive: true });

// 1. Fetch CSS to get latest woff2 URL
https.get('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200', {
  headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
}, res => {
  let css = '';
  res.on('data', chunk => css += chunk);
  res.on('end', () => {
    const match = css.match(/src:\s*url\((https:\/\/fonts\.gstatic\.com\/[^\)]+)\)/);
    if (!match) {
      console.error('Could not find woff2 URL in CSS');
      return;
    }
    const fontUrl = match[1];
    console.log('Downloading font from:', fontUrl);

    https.get(fontUrl, fontRes => {
      const fileStream = fs.createWriteStream(path.join(fontsDir, 'material-symbols-outlined.woff2'));
      fontRes.pipe(fileStream);
      fileStream.on('finish', () => {
        fileStream.close();
        const stat = fs.statSync(path.join(fontsDir, 'material-symbols-outlined.woff2'));
        console.log('Saved material-symbols-outlined.woff2, size:', stat.size, 'bytes');
      });
    }).on('error', err => console.error('Font download error:', err));
  });
}).on('error', err => console.error('CSS download error:', err));

