const fs = require('fs');
const html = fs.readFileSync('stitch-designs/landing_page.html', 'utf8');
const scriptMatches = html.match(/<script>([\s\S]*?)<\/script>/gi);
let errs = 0;
scriptMatches.forEach((s, idx) => {
  const code = s.replace(/<\/?script>/gi, '');
  try {
    new Function(code);
  } catch(e) {
    console.error('Script error in tag #' + idx + ':', e.message);
    errs++;
  }
});
if (errs === 0) console.log('All scripts parsed with 0 syntax errors!');

