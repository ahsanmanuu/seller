const fs = require('fs');

const js = fs.readFileSync('stitch-designs/platform_theme.js', 'utf8');
const lines = js.split('\n');

console.log('--- updateSavingsCalc in platform_theme.js ---');
lines.forEach((l, i) => {
  if (l.includes('updateSavingsCalc') || l.includes('sales-slider') || l.includes('gmv-slider')) {
    console.log((i+1) + ': ' + l);
  }
});

console.log('\n--- toggleDarkMode in platform_theme.js ---');
lines.forEach((l, i) => {
  if (l.includes('toggleDarkMode') || l.includes('sellerhub_mode')) {
    console.log((i+1) + ': ' + l);
  }
});

