const fs = require('fs');

const content = fs.readFileSync('stitch-designs/landing_page.html', 'utf8');
const lines = content.split('\n');

console.log('--- Checking Section IDs in landing_page.html ---');
lines.forEach((l, i) => {
  if (l.includes('<section') || l.includes('id="')) {
    const idMatch = l.match(/id=["']([^"']+)["']/);
    const sectionMatch = l.includes('<section');
    if (sectionMatch || idMatch) {
      console.log((i+1) + ': ' + l.trim().slice(0, 100));
    }
  }
});

