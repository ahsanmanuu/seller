const fs = require('fs');
const s = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');
const idx = s.indexOf('gst-export');
console.log(s.slice(idx - 50, idx + 600));

