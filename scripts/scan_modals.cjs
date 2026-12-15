const fs = require('fs');
const path = require('path');

function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const found = [];

  lines.forEach((line, idx) => {
    // Check for traffic light patterns or 3 dots
    if (
      line.includes('bg-rose-500') ||
      line.includes('bg-red-500') ||
      line.includes('Traffic Light') ||
      line.includes('traffic-light') ||
      line.includes('macos-traffic-lights') ||
      line.includes('•••')
    ) {
      found.push({ line: idx + 1, text: line.trim() });
    }
  });

  return found;
}

const dir = 'stitch-designs';
fs.readdirSync(dir).forEach(file => {
  if (file.endsWith('.html') || file.endsWith('.js')) {
    const res = scanFile(path.join(dir, file));
    if (res.length > 0) {
      console.log(`\n=== ${file} (${res.length} matches) ===`);
      res.slice(0, 15).forEach(m => console.log(`  L${m.line}: ${m.text.slice(0, 120)}`));
    }
  }
});

