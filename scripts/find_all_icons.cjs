const fs = require('fs');
const path = require('path');

const files = fs.readdirSync('stitch-designs').filter(f => f.endsWith('.html') || f.endsWith('.js'));
const iconSet = new Set();

files.forEach(f => {
  const content = fs.readFileSync(path.join('stitch-designs', f), 'utf8');
  const matches = content.match(/class="[^"]*material-symbols-outlined[^"]*"[^>]*>([^<]+)<\/span>/g) || [];
  matches.forEach(m => {
    const textMatch = m.match(/>([^<]+)<\/span>/);
    if (textMatch) {
      iconSet.add(textMatch[1].trim());
    }
  });
});

console.log('Total unique icons used in the app:', iconSet.size);
console.log(Array.from(iconSet).sort());

