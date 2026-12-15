const fs = require('fs');

const pt = fs.readFileSync('stitch-designs/platform_theme.js', 'utf8');
console.log('platform_theme.js length:', pt.length);

// Find localStorage calls in platform_theme.js
const storageMatches = pt.match(/localStorage\.[a-zA-Z0-9_]+\([^\)]*\)/g);
console.log('localStorage calls in platform_theme.js:');
console.log(storageMatches);

// Find how toggleDarkMode or setTheme is defined
const themeFns = pt.match(/function\s+[a-zA-Z0-9_]*theme[a-zA-Z0-9_]*|window\.[a-zA-Z0-9_]*theme[a-zA-Z0-9_]*/gi);
console.log('Theme functions in platform_theme.js:');
console.log(themeFns);

