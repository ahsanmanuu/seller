const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const s = d.indexOf('window.openTypographyStudioModal =');
if (s !== -1) {
  console.log('Definition of openTypographyStudioModal:');
  console.log(d.slice(s, s + 600));
} else {
  console.log('Not defined with window.openTypographyStudioModal =');
  const allTypo = d.match(/[^\n]*openTypographyStudioModal[^\n]*/g);
  console.log(allTypo);
}

