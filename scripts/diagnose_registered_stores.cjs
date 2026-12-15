const fs = require('fs');
const vm = require('vm');

const file = 'd:/sellerhub/stitch-designs/registered_stores.html';
const content = fs.readFileSync(file, 'utf8');

console.log('Inspecting:', file);
console.log('File size:', content.length, 'bytes');

// Check for unclosed HTML tags or malformed structures
const tagsToCheck = ['div', 'section', 'main', 'header', 'footer', 'script', 'style', 'nav'];
tagsToCheck.forEach(tag => {
  const openCount = (content.match(new RegExp('<' + tag + '(\\s|>|$)', 'gi')) || []).length;
  const closeCount = (content.match(new RegExp('</' + tag + '>', 'gi')) || []).length;
  console.log(`Tag <${tag}>: open=${openCount}, close=${closeCount}, diff=${openCount - closeCount}`);
});

// Check inline scripts
const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
let match;
let idx = 0;
while ((match = scriptRegex.exec(content)) !== null) {
  idx++;
  const scriptTag = match[0];
  const srcMatch = scriptTag.match(/src=["']([^"']+)["']/i);
  if (srcMatch) {
    console.log(`Script #${idx}: external -> ${srcMatch[1]}`);
  } else {
    const code = match[1].trim();
    if (code) {
      try {
        new vm.Script(code);
        console.log(`Script #${idx}: VALID syntax (${code.length} chars)`);
      } catch (err) {
        console.error(`Script #${idx}: SYNTAX ERROR -> ${err.message}`);
      }
    }
  }
}

