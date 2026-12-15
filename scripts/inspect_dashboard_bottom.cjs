const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const footerEnd = d.indexOf('</footer>');
const bodyEnd = d.indexOf('</body>');

const bottomSection = d.slice(footerEnd + 9, bodyEnd);
console.log('Bottom section length:', bottomSection.length);

// Let's list the top-level element IDs in this bottom section
const idMatches = bottomSection.match(/id="([^"]+)"/g);
console.log('IDs in bottom section:', idMatches);

