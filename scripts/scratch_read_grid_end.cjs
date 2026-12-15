const fs = require('fs');
const c = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const idx = c.indexOf('Post-Purchase Fulfillment');
const gridStart = c.indexOf('<div class="grid grid-cols-1 md:grid-cols-3 gap-4">', idx);
const gridEnd = c.indexOf('</div>\n    </div>', gridStart);
console.log(c.substring(gridEnd - 200, gridEnd + 300));

