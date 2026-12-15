const fs = require('fs');
const path = require('path');

const files = fs.readdirSync('stitch-designs').filter(f => f.endsWith('.html'));
const strings = new Set();

files.forEach(f => {
  const content = fs.readFileSync(path.join('stitch-designs', f), 'utf8');
  // Strip script, style, svg, comments
  let clean = content.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  clean = clean.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
  clean = clean.replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, '');
  clean = clean.replace(/<!--[\s\S]*?-->/g, '');

  // Extract all text between tags
  const matches = clean.match(/>([^<]+)</g) || [];
  matches.forEach(m => {
    let t = m.slice(1, -1).trim();
    if (t && t.length > 1 && !/^\d+[\d\s.,$₹£€%+-]*$/.test(t) && !t.includes('{') && !t.includes('}') && !t.startsWith('var ') && !t.startsWith('const ')) {
      // Exclude material icon names if alone
      if (!t.match(/^[a-z_]{2,30}$/) || ['home', 'features', 'themes', 'cart', 'free', 'publish'].includes(t.toLowerCase())) {
        strings.add(t);
      }
    }
  });
});

console.log('Total unique translatable strings across whole platform:', strings.size);

