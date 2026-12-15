const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, '..', 'stitch-designs', 'visual_editor.js');
const raw = fs.readFileSync(targetPath, 'utf8');
const lines = raw.split(/\r?\n/);

console.log('Original lines:', lines.length);
const cleanLines = lines.slice(0, 5250);

cleanLines[3023] = "          { id: 'default_currency', label: 'Default Storefront Currency', type: 'select', options: [{ value: 'INR \u20B9', label: 'INR (\u20B9 Indian Rupee)' }, { value: 'USD $', label: 'USD ($ US Dollar)' }, { value: 'EUR \u20AC', label: 'EUR (\u20AC Euro)' }, { value: 'GBP \u00A3', label: 'GBP (\u00A3 British Pound)' }, { value: 'AED \u062F.\u0625', label: 'AED (\u062F.\u0625 UAE Dirham)' }, { value: 'SGD S$', label: 'SGD (S$ Singapore Dollar)' }], default: 'INR \u20B9' },";

const fixedContent = cleanLines.join('\n');
fs.writeFileSync(targetPath, fixedContent, 'utf8');
console.log('Successfully wrote fixed visual_editor.js with lines:', cleanLines.length);

