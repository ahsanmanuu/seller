const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../stitch-designs/seller_dashboard.html');
const html = fs.readFileSync(filePath, 'utf8');

console.log('File size:', html.length);
const asideStart = html.indexOf('<aside class="fixed top-0 left-0');
const asideEnd = html.indexOf('</aside>', asideStart) + 8;
console.log('Aside range:', asideStart, asideEnd);

const headerStart = html.indexOf('<!-- MASTER PARENT STICKY HEADER -->');
const headerEnd = html.indexOf('</header>', headerStart) + 9;
console.log('Header range:', headerStart, headerEnd);

