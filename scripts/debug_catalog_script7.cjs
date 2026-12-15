const fs = require('fs');
const html = fs.readFileSync('stitch-designs/seller_catalog.html', 'utf8');
const scriptMatches = [...html.matchAll(/<script[\s\S]*?>([\s\S]*?)<\/script>/gi)];
const script7 = scriptMatches[6][1];
const lines = script7.split('\n');

for (let i = 1; i <= lines.length; i++) {
  try {
    new Function(lines.slice(0, i).join('\n'));
  } catch (err) {
    if (!err.message.includes('Unexpected end of input') && !err.message.includes('missing ) after argument list')) {
      console.log('Error around line', i, ':', err.message);
      console.log('Lines around:', lines.slice(Math.max(0, i - 5), i + 5).join('\n'));
      break;
    }
  }
}

