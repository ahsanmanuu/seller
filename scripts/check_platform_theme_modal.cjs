const fs = require('fs');

const js = fs.readFileSync('stitch-designs/platform_theme.js', 'utf8');
console.log('Contains toggleFaq:', js.includes('toggleFaq'));
console.log('Contains STORES_CATALOG:', js.includes('STORES_CATALOG'));
console.log('Contains openStoreAnalyticsModal:', js.includes('openStoreAnalyticsModal'));

const lines = js.split('\n');
lines.forEach((l, i) => {
  if (l.includes('openStoreAnalyticsModal') || l.includes('toggleFaq')) {
    console.log((i+1) + ': ' + l.trim());
  }
});

