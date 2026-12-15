const fs = require('fs');

const files = fs.readdirSync('stitch-designs').filter(f => f.endsWith('.html'));
files.forEach(f => {
  const c = fs.readFileSync('stitch-designs/' + f, 'utf8');
  const matches = c.match(/<a[^>]*href=["'][^"']*(stores|themes|registered)[^"']*["'][^>]*>[\s\S]*?<\/a>/gi);
  if (matches) {
    console.log(f, 'has', matches.length, 'matches:');
    matches.forEach(m => console.log('   ->', m.replace(/\s+/g, ' ').slice(0, 150)));
  }
});
