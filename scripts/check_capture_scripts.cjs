const fs = require('fs');
fs.readdirSync('scripts').filter(f => f.includes('capture')).forEach(f => console.log(f));

