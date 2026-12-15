const fs = require('fs');

const typo = fs.readFileSync('stitch-designs/seller_typography.html', 'utf8');
const typoMainStart = typo.indexOf('<main');
const typoMainEnd = typo.indexOf('</main>');
console.log('Typo main length:', typoMainEnd - typoMainStart);

const theme = fs.readFileSync('stitch-designs/theme_studio.html', 'utf8');
const themeMainStart = theme.indexOf('<main');
const themeMainEnd = theme.indexOf('</main>');
console.log('Theme main length:', themeMainEnd - themeMainStart);

