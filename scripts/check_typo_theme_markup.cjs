const fs = require('fs');

['stitch-designs/seller_typography.html', 'stitch-designs/theme_studio.html'].forEach(file => {
  const s = fs.readFileSync(file, 'utf8');
  console.log(`=== ${file} ===`);
  const hIdx = s.indexOf('<header');
  const hEnd = s.indexOf('</header>');
  console.log('Header length:', hEnd - hIdx);
  const fIdx = s.indexOf('<footer');
  console.log('Footer index:', fIdx);
});

