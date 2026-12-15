const fs = require('fs');
const files = fs.readdirSync('stitch-designs').filter(f => f.endsWith('.html'));

files.forEach(f => {
  const content = fs.readFileSync('stitch-designs/' + f, 'utf8');
  const hasModal = content.includes('openLiveStoresModal()');
  const hasDirectLink = content.includes('href="/store/artisancrafts"');
  console.log(`${f.padEnd(28)} -> ModalTrigger: ${hasModal}, DirectLink: ${hasDirectLink}`);
});

