const fs = require('fs');

const content = fs.readFileSync('stitch-designs/universal_translator.js', 'utf8');
const match = content.match(/const CLIENT_DICTIONARY = (\{[\s\S]*?\n\s*\});/);

if (match) {
  const dict = JSON.parse(match[1]);
  const supKeys = ['hi', 'bn', 'te', 'ta', 'mr', 'gu', 'kn', 'ml', 'pa', 'ur', 'es', 'fr', 'de', 'ar', 'ja', 'zh-CN', 'pt', 'it', 'ru', 'ko'];
  const totalKeys = Object.keys(dict).length;
  console.log(`Total dictionary keys: ${totalKeys}`);

  supKeys.forEach(k => {
    let count = 0;
    Object.values(dict).forEach(entry => {
      if (entry[k] && entry[k].trim()) count++;
    });
    console.log(`Language ${k.padEnd(6)} has ${count} / ${totalKeys} translated keys`);
  });
} else {
  console.log('Match not found');
}
