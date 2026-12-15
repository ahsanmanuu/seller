const fs = require('fs');
const path = require('path');

function searchWoff(dir, maxDepth = 4, depth = 0) {
  if (depth > maxDepth) return;
  try {
    const list = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of list) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory() && ent.name !== '.git') {
        searchWoff(full, maxDepth, depth + 1);
      } else if (ent.isFile() && (ent.name.endsWith('.woff2') || ent.name.endsWith('.woff') || ent.name.endsWith('.ttf'))) {
        console.log(full);
      }
    }
  } catch (e) {}
}

console.log('Searching node_modules...');
searchWoff('node_modules');

