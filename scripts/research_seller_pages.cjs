const fs = require('fs');
const s = fs.readFileSync('src/server.ts', 'utf8');
const lines = s.split('\n');
lines.forEach((l, idx) => {
  if (l.includes('/seller') || l.includes('seller_')) {
    console.log(`Line ${idx + 1}: ${l.trim()}`);
  }
});

