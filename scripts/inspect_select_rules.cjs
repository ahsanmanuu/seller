const fs = require('fs');

const css = fs.readFileSync('stitch-designs/platform_theme.css', 'utf8');

const s = css.indexOf('select');
while (s !== -1) {
  const next = css.indexOf('select', s + 1);
  console.log('Snippet around select:');
  console.log(css.slice(Math.max(0, s - 50), Math.min(css.length, s + 200)));
  break;
}

