const fs = require('fs');
function searchStr(dir, target) {
  for (const f of fs.readdirSync(dir)) {
    const full = dir + '/' + f;
    if (f === 'node_modules' || f === '.git' || f === 'dist') continue;
    if (fs.statSync(full).isDirectory()) searchStr(full, target);
    else if (/\.(ts|js|cjs)$/.test(f)) {
      const c = fs.readFileSync(full, 'utf8');
      if (c.includes(target)) {
        console.log(full, 'contains:', target);
      }
    }
  }
}
searchStr('src', '18');
searchStr('scripts', '18 orders');

