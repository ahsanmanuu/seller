const fs = require('fs');

const css = fs.readFileSync('stitch-designs/platform_theme.css', 'utf8');
console.log('platform_theme.css length:', css.length);

// Check if select or option rules exist
const hasSelect = css.includes('select');
console.log('Has select rules in platform_theme.css?', hasSelect);

// Check if light mode rules exist
const hasLight = css.includes('html.light') || css.includes('.light');
console.log('Has html.light rules in platform_theme.css?', hasLight);

