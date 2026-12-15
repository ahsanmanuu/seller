const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, 'build_seller_customers.cjs');
let content = fs.readFileSync(file, 'utf8');

// Replace corrupted rupee symbol
content = content.replaceAll('â‚¹', '₹');
content = content.replaceAll('â€¢', '•');
content = content.replaceAll('ðŸ‘¥', '👥');
content = content.replaceAll('ðŸ”„', '🔄');
content = content.replaceAll('ðŸ›’', '🛒');
content = content.replaceAll('ðŸ›¡ï¸', '🛡️');
content = content.replaceAll('ðŸ“', '📍');
content = content.replaceAll('ðŸ› ï¸', '🛍️');

// Update z-index for drawer and backdrop
content = content.replace('z-50 transition-opacity', 'z-[60] transition-opacity');
content = content.replace('z-50 transform translate-x-full', 'z-[70] transform translate-x-full');

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed encoding and drawer z-index in build_seller_customers.cjs!');

