const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const scriptTags = d.match(/<script[\s\S]*?<\/script>/gi);
const mainScript = scriptTags[4];

// Search for major section comments in mainScript
const sectionMatches = mainScript.match(/\/\/\s*[0-9]+[a-zA-Z\.\s\-:]+/g);
console.log('Main script sections:');
console.log(sectionMatches);

