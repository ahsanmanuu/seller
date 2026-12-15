const fs = require('fs');
const c = fs.readFileSync('src/db/schema.ts', 'utf8');
const lines = c.split('\n');
lines.forEach((l, i) => {
  if (l.includes('CancelOrderPayload') || l.includes('supplierInfo') || l.includes('cancellationDetails')) {
    console.log(i + 1, l);
  }
});

