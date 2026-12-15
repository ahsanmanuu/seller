const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const matches = d.match(/toggleDarkMode[\s\S]{1,300}/gi) || [];
console.log('toggleDarkMode matches in dashboard:');
console.log(matches);

