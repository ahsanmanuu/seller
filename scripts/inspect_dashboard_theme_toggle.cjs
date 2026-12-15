const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const s = d.indexOf('toggleDarkMode');
if (s !== -1) {
  console.log('Snippet around toggleDarkMode in dashboard:');
  console.log(d.slice(s - 50, s + 600));
}

const themeStorage = d.match(/localStorage\.[a-zA-Z0-9_]+\([^)]*\)/g) || [];
console.log('localStorage in dashboard:');
console.log(themeStorage.filter(s => s.includes('theme') || s.includes('mode')));

