const fs = require('fs');
const c = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');
const lines = c.split('\n');
lines.forEach((l, i) => {
  if (l.includes('/catalog/:id') || l.includes('/:storeId/catalog/:id')) {
    console.log(i + 1, l);
  }
});

