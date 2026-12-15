const fs = require('fs');
const path = require('path');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

// 1. Extract Header
const headerStart = d.indexOf('<header');
const headerEnd = d.indexOf('</header>', headerStart);
const header = d.slice(headerStart, headerEnd + 9);

// 2. Extract Footer
const footerStart = d.indexOf('<footer');
const footerEnd = d.indexOf('</footer>', footerStart);
const footer = d.slice(footerStart, footerEnd + 9);

// Ensure directory exists
const dir = path.join('stitch-designs', 'master_partials');
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

fs.writeFileSync(path.join(dir, 'master_header.html'), header, 'utf8');
fs.writeFileSync(path.join(dir, 'master_footer.html'), footer, 'utf8');

console.log('Saved master_header.html (len:', header.length, ') and master_footer.html (len:', footer.length, ')');

