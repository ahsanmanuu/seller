const fs = require('fs');
let f = fs.readFileSync(process.argv[2], 'utf8');
f = f.replace(/'\/api\//g, "'/");
fs.writeFileSync(process.argv[2], f);
console.log('done');
