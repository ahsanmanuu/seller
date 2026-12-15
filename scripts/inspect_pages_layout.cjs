const fs = require('fs');

const typo = fs.readFileSync('stitch-designs/seller_typography.html', 'utf8');
const typoMain = typo.match(/<main[^>]*>/);
console.log('Typo main:', typoMain ? typoMain[0] : 'None');

const theme = fs.readFileSync('stitch-designs/theme_studio.html', 'utf8');
const themeMain = theme.match(/<main[^>]*>/);
console.log('Theme main:', themeMain ? themeMain[0] : 'None');

// Check container wrapper
const typoBody = typo.indexOf('<body');
console.log('Typo body class:', typo.slice(typoBody, typoBody + 200).match(/<body[^>]*>/)[0]);

const themeBody = theme.indexOf('<body');
console.log('Theme body class:', theme.slice(themeBody, themeBody + 200).match(/<body[^>]*>/)[0]);

