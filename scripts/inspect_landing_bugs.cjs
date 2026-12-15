const fs = require('fs');

const content = fs.readFileSync('stitch-designs/landing_page.html', 'utf8');
const lines = content.split('\n');

console.log('--- 1. Checking toggleFaq definition ---');
lines.forEach((l, i) => {
  if (l.includes('toggleFaq') || l.includes('function toggleFaq')) {
    console.log((i+1) + ': ' + l);
  }
});

console.log('\n--- 2. Checking Calculator Slider in HTML ---');
const calcIdx = lines.findIndex(l => l.includes('id="calculator"'));
lines.slice(calcIdx, calcIdx + 45).forEach((l, i) => {
  if (l.includes('<input') || l.includes('slider') || l.includes('id=')) {
    console.log((calcIdx + i + 1) + ': ' + l);
  }
});

console.log('\n--- 3. Checking toggleBillingCycle definition ---');
lines.forEach((l, i) => {
  if (l.includes('toggleBillingCycle') || l.includes('function toggleBillingCycle')) {
    console.log((i+1) + ': ' + l);
  }
});

console.log('\n--- 4. Checking toggleDarkMode and body background ---');
lines.forEach((l, i) => {
  if (l.includes('toggleDarkMode') || l.includes('body class=') || l.includes('theme-bg-page')) {
    console.log((i+1) + ': ' + l);
  }
});

